import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { DatabaseService } from '../../database/database.service';

export class AssistantQueryDto {
  @IsString()
  @MinLength(2)
  query!: string;

  @IsOptional()
  @IsIn(['en', 'hi', 'mr'])
  language?: 'en' | 'hi' | 'mr';
}

export class CreateBookingDto {
  @IsString()
  accommodationId!: string;

  @IsInt()
  @Min(1)
  nights!: number;
}

@ApiTags('R3 AI Assistant & Bookings')
@Controller('api/v1')
export class AssistantController {
  constructor(private readonly db: DatabaseService) {}

  @Post('assistant/query')
  async askAssistant(@Body() dto: AssistantQueryDto) {
    const q = dto.query.trim();
    const lower = q.toLowerCase();

    // PRD Module J Acceptance Criteria: Emergency queries show verified contacts first without waiting
    const emergencyKeywords = [
      'emergency', 'police', 'ambulance', 'hospital', 'help', 'lost', 'missing', 'fire', '112', '108', 'accident',
    ];
    if (emergencyKeywords.some((kw) => lower.includes(kw))) {
      const em = await this.db.query(
        `SELECT name_en, facility_type, phone_number, address, source_name
         FROM emergency_facilities ORDER BY CASE facility_type WHEN 'national_emergency' THEN 1 WHEN 'ambulance' THEN 2 ELSE 3 END`,
      );
      return {
        mode: 'emergency_escalation',
        answer:
          'For immediate assistance, call 112 (National Emergency) or 108 (Ambulance) directly. Verified emergency contacts are listed below.',
        emergencyContacts: em.rows,
        sources: ['Government of India / Nashik City Police'],
      };
    }

    // Ground transport & destination answers strictly in verified DB records (never invent schedules)
    const like = `%${q}%`;
    const [dests, routes] = await Promise.all([
      this.db.query(
        `SELECT name_en, name_hi, name_mr, category, zone, address, operational_status, source_name, timings_json
         FROM destinations
         WHERE verification_status = 'verified'
           AND (name_en ILIKE $1 OR zone ILIKE $1 OR category ILIKE $1 OR description_en ILIKE $1)
         LIMIT 3`,
        [like],
      ),
      this.db.query(
        `SELECT route_code, name_en, origin_name, destination_name, first_service, last_service, fare_inr, source_name
         FROM transport_routes
         WHERE route_code ILIKE $1 OR name_en ILIKE $1 OR origin_name ILIKE $1 OR destination_name ILIKE $1
         LIMIT 3`,
        [like],
      ),
    ]);

    if (dests.rows.length === 0 && routes.rows.length === 0) {
      return {
        mode: 'unverified_fallback',
        answer:
          'No verified destination or transport schedule matched your query. Please check the Explore Map or Transport directory rather than relying on unverified estimates.',
        sources: [],
        results: { destinations: [], routes: [] },
      };
    }

    const sources = Array.from(
      new Set([
        ...dests.rows.map((d) => String(d.source_name ?? '')),
        ...routes.rows.map((r) => String(r.source_name ?? '')),
      ].filter(Boolean)),
    );

    return {
      mode: 'verified_knowledge',
      answer: `Found ${dests.rows.length} verified destination(s) and ${routes.rows.length} published transport route(s) matching "${q}".`,
      sources,
      results: {
        destinations: dests.rows,
        routes: routes.rows,
      },
    };
  }

  @Post('bookings')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async createBooking(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateBookingDto,
  ) {
    const stay = await this.db.query<{ price_min_inr: number | null }>(
      `SELECT price_min_inr FROM accommodations WHERE id = $1 AND verification_status = 'verified'`,
      [dto.accommodationId],
    );
    const rate = stay.rows[0]?.price_min_inr ?? 500;
    const total = rate * dto.nights;

    const res = await this.db.query<{ id: string; status: string }>(
      `INSERT INTO bookings (user_id, accommodation_id, status, amount_inr)
       VALUES ($1, $2, 'confirmed_reference', $3) RETURNING id, status`,
      [req.user.userId, dto.accommodationId, total],
    );
    return {
      bookingId: res.rows[0].id,
      status: res.rows[0].status,
      amountInr: total,
    };
  }

  @Delete('bookings/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async cancelBooking(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    await this.db.query(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND user_id = $2`,
      [id, req.user.userId],
    );
    return { bookingId: id, status: 'cancelled' };
  }

  @Get('analytics/summary')
  async analyticsSummary() {
    const [dests, routes, users, bookings, reports] = await Promise.all([
      this.db.query(`SELECT COUNT(*)::int AS cnt FROM destinations WHERE verification_status = 'verified'`),
      this.db.query(`SELECT COUNT(*)::int AS cnt FROM transport_routes`),
      this.db.query(`SELECT COUNT(*)::int AS cnt FROM users WHERE deleted_at IS NULL`),
      this.db.query(`SELECT COUNT(*)::int AS cnt FROM bookings WHERE status <> 'cancelled'`),
      this.db.query(`SELECT COUNT(*)::int AS cnt FROM community_reports WHERE status = 'pending'`),
    ]);
    return {
      verifiedDestinations: dests.rows[0].cnt,
      publishedRoutes: routes.rows[0].cnt,
      activeUsers: users.rows[0].cnt,
      activeBookings: bookings.rows[0].cnt,
      pendingCommunityReports: reports.rows[0].cnt,
    };
  }
}
