import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsArray, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { DatabaseService } from '../../database/database.service';
import { LoginDto, RefreshDto, RegisterDto, VerifyMfaDto } from './auth.dto';
import { AuthService } from './auth.service';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @IsOptional()
  @IsIn(['en', 'hi', 'mr'])
  preferredLanguage?: 'en' | 'hi' | 'mr';
}

export class CreateItineraryDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsArray()
  items!: unknown[];
}

@ApiTags('Auth')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('refresh')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  logout(@Req() req: { user: { userId: string } }) {
    return this.auth.logout(req.user.userId);
  }

  @Post('mfa/setup')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  setupMfa(@Req() req: { user: { userId: string } }) {
    return this.auth.setupMfa(req.user.userId);
  }

  @Post('mfa/verify')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  enableMfa(@Req() req: { user: { userId: string } }, @Body() dto: VerifyMfaDto) {
    return this.auth.enableMfa(req.user.userId, dto.code);
  }
}

@ApiTags('Me (DPDP & Saved Data)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/me')
export class MeController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async getProfile(@Req() req: { user: { userId: string } }) {
    const [userRes, savedRes, consentsRes, bookingsRes, itinerariesRes] = await Promise.all([
      this.db.query(
        `SELECT id, email, full_name, preferred_language, created_at FROM users WHERE id = $1 AND deleted_at IS NULL`,
        [req.user.userId],
      ),
      this.db.query(
        `SELECT d.id, d.slug, d.name_en, d.category, d.zone
         FROM saved_places sp
         INNER JOIN destinations d ON d.id = sp.destination_id
         WHERE sp.user_id = $1`,
        [req.user.userId],
      ),
      this.db.query(
        `SELECT id, purpose, granted, policy_version, granted_at, withdrawn_at
         FROM consents WHERE user_id = $1 ORDER BY granted_at DESC`,
        [req.user.userId],
      ),
      this.db.query(
        `SELECT b.id, b.status, b.amount_inr, b.created_at, a.name_en AS accommodation_name
         FROM bookings b
         LEFT JOIN accommodations a ON a.id = b.accommodation_id
         WHERE b.user_id = $1 ORDER BY b.created_at DESC`,
        [req.user.userId],
      ),
      this.db.query(
        `SELECT id, title, items_json, created_at, updated_at
         FROM itineraries WHERE user_id = $1 ORDER BY created_at DESC`,
        [req.user.userId],
      ),
    ]);
    return {
      profile: userRes.rows[0] ?? null,
      savedPlaces: savedRes.rows,
      consents: consentsRes.rows,
      bookings: bookingsRes.rows,
      itineraries: itinerariesRes.rows,
    };
  }

  @Patch()
  async updateProfile(
    @Req() req: { user: { userId: string } },
    @Body() dto: UpdateProfileDto,
  ) {
    const res = await this.db.query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           preferred_language = COALESCE($2, preferred_language),
           updated_at = NOW()
       WHERE id = $3 AND deleted_at IS NULL
       RETURNING id, email, full_name, preferred_language`,
      [dto.fullName?.trim() ?? null, dto.preferredLanguage ?? null, req.user.userId],
    );
    return { profile: res.rows[0] ?? null };
  }

  @Get('itineraries')
  async listItineraries(@Req() req: { user: { userId: string } }) {
    const res = await this.db.query(
      `SELECT id, title, items_json, created_at, updated_at
       FROM itineraries WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.userId],
    );
    return { items: res.rows };
  }

  @Post('itineraries')
  async createItinerary(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateItineraryDto,
  ) {
    const res = await this.db.query(
      `INSERT INTO itineraries (user_id, title, items_json)
       VALUES ($1, $2, $3::jsonb)
       RETURNING id, title, items_json, created_at`,
      [req.user.userId, dto.title.trim(), JSON.stringify(dto.items)],
    );
    return res.rows[0];
  }

  @Delete('itineraries/:id')
  async deleteItinerary(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    await this.db.query(
      `DELETE FROM itineraries WHERE id = $1 AND user_id = $2`,
      [id, req.user.userId],
    );
    return { deleted: true };
  }

  @Post('saved-places')
  async savePlace(
    @Req() req: { user: { userId: string } },
    @Body() body: { destinationId: string },
  ) {
    await this.db.query(
      `INSERT INTO saved_places (user_id, destination_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [req.user.userId, body.destinationId],
    );
    return { saved: true };
  }

  @Delete('saved-places/:destinationId')
  async removeSavedPlace(
    @Req() req: { user: { userId: string } },
    @Param('destinationId') destinationId: string,
  ) {
    await this.db.query(
      `DELETE FROM saved_places WHERE user_id = $1 AND destination_id = $2`,
      [req.user.userId, destinationId],
    );
    return { removed: true };
  }

  @Delete('consents')
  async withdrawConsent(@Req() req: { user: { userId: string } }) {
    await this.db.query(
      `UPDATE consents SET granted = false, withdrawn_at = NOW() WHERE user_id = $1 AND withdrawn_at IS NULL`,
      [req.user.userId],
    );
    return { consentWithdrawn: true };
  }

  @Delete()
  async deleteAccount(@Req() req: { user: { userId: string } }) {
    await this.db.query(
      `UPDATE users
       SET deleted_at = NOW(), is_active = false, refresh_token_hash = NULL,
           full_name = 'Deleted User', email = CONCAT('deleted_', id, '@redacted.local')
       WHERE id = $1`,
      [req.user.userId],
    );
    await this.db.query(`DELETE FROM saved_places WHERE user_id = $1`, [req.user.userId]);
    await this.db.query(`DELETE FROM itineraries WHERE user_id = $1`, [req.user.userId]);
    return { accountDeleted: true };
  }
}
