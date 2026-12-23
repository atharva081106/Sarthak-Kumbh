import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { IsIn, IsInt, IsNumber, IsString, Min, MinLength } from 'class-validator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RedisService } from '../../common/redis/redis.service';
import { DatabaseService } from '../../database/database.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export class CreateDestinationDto {
  @IsString()
  slug!: string;

  @IsString()
  @MinLength(2)
  nameEn!: string;

  @IsIn(['temple', 'ghat', 'heritage', 'ashram', 'kund'])
  category!: string;

  @IsString()
  zone!: string;

  @IsString()
  address!: string;

  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsString()
  descriptionEn!: string;

  @IsString()
  dataOwner!: string;

  @IsString()
  sourceName!: string;
}

export class CreateAnnouncementDto {
  @IsString()
  @MinLength(3)
  titleEn!: string;

  @IsString()
  @MinLength(5)
  bodyEn!: string;

  @IsIn(['info', 'advisory', 'urgent'])
  severity!: 'info' | 'advisory' | 'urgent';

  @IsString()
  sourceAuthority!: string;
}

export class CreateRoadEventDto {
  @IsString()
  @MinLength(3)
  title!: string;

  @IsIn(['official_closure', 'diversion', 'road_obstruction', 'transport_disruption'])
  category!: string;

  @IsIn(['low', 'medium', 'high', 'critical'])
  severity!: string;

  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;

  @IsString()
  description!: string;
}

export class UpdateParkingStatusDto {
  @IsInt()
  @Min(0)
  occupiedCount!: number;

  @IsIn(['open', 'filling_fast', 'full', 'closed'])
  status!: string;
}

export class ModerateReportDto {
  @IsIn(['reviewed', 'resolved', 'dismissed'])
  status!: string;
}

export class UpdateRoadEventStatusDto {
  @IsIn(['acknowledged', 'resolved', 'rejected'])
  status!: string;
}

export class ProvisionDeviceDto {
  @IsString()
  vehicleId!: string;

  @IsString()
  @MinLength(3)
  deviceIdentifier!: string;
}

@ApiTags('Admin & Content Verification')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/admin')
export class AdminController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly realtime: RealtimeGateway,
  ) {}

  @Get('pending-destinations')
  @Roles('content_editor', 'content_reviewer', 'authority')
  async pendingDestinations() {
    const res = await this.db.query(
      `SELECT id, slug, name_en, category, zone, verification_status, submitted_by, created_at
       FROM destinations WHERE verification_status = 'pending' ORDER BY created_at DESC`,
    );
    return { items: res.rows };
  }

  @Post('destinations')
  @Roles('content_editor', 'content_reviewer')
  async submitDestination(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateDestinationDto,
  ) {
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO destinations (
         slug, name_en, category, zone, address,
         geom, description_en, data_owner, source_name,
         verification_status, submitted_by
       ) VALUES ($1,$2,$3,$4,$5, ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography, $8,$9,$10,'pending',$11)
       RETURNING id`,
      [
        dto.slug,
        dto.nameEn,
        dto.category,
        dto.zone,
        dto.address,
        dto.lng,
        dto.lat,
        dto.descriptionEn,
        dto.dataOwner,
        dto.sourceName,
        req.user.userId,
      ],
    );
    await this.db.query(
      `INSERT INTO verifications (entity_type, entity_id, classification, source_name, submitted_by, status)
       VALUES ('destination', $1, 'public_verified', $2, $3, 'pending')`,
      [res.rows[0].id, dto.sourceName, req.user.userId],
    );
    await this.logAudit(req.user.userId, 'submit_destination', 'destination', res.rows[0].id);
    return { id: res.rows[0].id, verificationStatus: 'pending' };
  }

  @Post('destinations/:id/approve')
  @Roles('content_reviewer')
  async approveDestination(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    const existing = await this.db.query<{ submitted_by: string | null }>(
      `SELECT submitted_by FROM destinations WHERE id = $1`,
      [id],
    );
    if (!existing.rows[0]) {
      throw new NotFoundException('Destination not found');
    }
    // PRD Section 3.3: An editor cannot approve their own entry
    if (existing.rows[0].submitted_by === req.user.userId) {
      throw new ForbiddenException('An editor cannot approve their own submission');
    }

    await this.db.query(
      `UPDATE destinations
       SET verification_status = 'verified', verified_by = $1, last_verified_at = NOW(), operational_status = 'open'
       WHERE id = $2`,
      [req.user.userId, id],
    );
    await this.db.query(
      `UPDATE verifications
       SET status = 'approved', verified_by = $1, verified_at = NOW()
       WHERE entity_type = 'destination' AND entity_id = $2`,
      [req.user.userId, id],
    );
    await this.redis.del('destinations:all:all::json');
    await this.logAudit(req.user.userId, 'approve_destination', 'destination', id);
    return { id, verificationStatus: 'verified' };
  }

  @Post('announcements')
  @Roles('authority')
  async publishAnnouncement(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateAnnouncementDto,
  ) {
    const res = await this.db.query(
      `INSERT INTO announcements (title_en, body_en, severity, source_authority, published_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title_en, body_en, severity, source_authority, published_at`,
      [dto.titleEn, dto.bodyEn, dto.severity, dto.sourceAuthority, req.user.userId],
    );
    const created = res.rows[0];
    await this.redis.del('public:announcements');
    this.realtime.broadcastAnnouncement(created);
    await this.logAudit(req.user.userId, 'publish_announcement', 'announcement', created.id);
    return created;
  }

  @Get('audit-logs')
  @Roles('authority', 'super_admin')
  async listAuditLogs() {
    const res = await this.db.query(
      `SELECT id, actor_id, action, entity_type, entity_id, metadata, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT 100`,
    );
    return { items: res.rows };
  }

  @Post('road-events')
  @Roles('authority')
  async publishRoadEvent(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreateRoadEventDto,
  ) {
    const res = await this.db.query(
      `INSERT INTO road_events (
         title, category, severity, status, source_classification,
         geom, description, assigned_agency, reported_by, approved_by
       ) VALUES ($1,$2,$3,'open','official', ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, 'Nashik Traffic Police', $7, $7)
       RETURNING id, title, category, severity, status, reported_at`,
      [dto.title, dto.category, dto.severity, dto.lng, dto.lat, dto.description, req.user.userId],
    );
    this.realtime.broadcastRoadEvent(res.rows[0]);
    await this.logAudit(req.user.userId, 'publish_road_event', 'road_event', res.rows[0].id);
    return res.rows[0];
  }

  @Post('parking/:id/status')
  @Roles('parking_operator', 'authority')
  async updateParkingStatus(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateParkingStatusDto,
  ) {
    await this.db.query(
      `INSERT INTO parking_status (parking_id, occupied_count, status, updated_by)
       VALUES ($1, $2, $3, $4)`,
      [id, dto.occupiedCount, dto.status, req.user.userId],
    );
    await this.logAudit(req.user.userId, 'update_parking_status', 'parking', id);
    return { parkingId: id, status: dto.status, occupiedCount: dto.occupiedCount };
  }

  @Get('community-reports')
  @Roles('moderator', 'authority')
  async listCommunityReports() {
    const res = await this.db.query(
      `SELECT id, report_type, description, status, created_at
       FROM community_reports ORDER BY created_at DESC LIMIT 50`,
    );
    return { items: res.rows };
  }

  @Patch('community-reports/:id')
  @Roles('moderator', 'authority')
  async moderateCommunityReport(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: ModerateReportDto,
  ) {
    await this.db.query(
      `UPDATE community_reports SET status = $1 WHERE id = $2`,
      [dto.status, id],
    );
    await this.logAudit(req.user.userId, 'moderate_community_report', 'community_report', id);
    return { id, status: dto.status };
  }

  @Patch('road-events/:id')
  @Roles('authority')
  async updateRoadEventStatus(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() dto: UpdateRoadEventStatusDto,
  ) {
    const res = await this.db.query(
      `UPDATE road_events
       SET status = $1,
           resolved_at = CASE WHEN $1 = 'resolved' THEN NOW() ELSE resolved_at END
       WHERE id = $2
       RETURNING id, title, status, resolved_at`,
      [dto.status, id],
    );
    if (!res.rows[0]) throw new NotFoundException('Road event not found');
    this.realtime.broadcastRoadEvent(res.rows[0]);
    await this.logAudit(req.user.userId, 'update_road_event', 'road_event', id);
    return res.rows[0];
  }

  @Get('devices')
  @Roles('transport_operator', 'super_admin')
  async listDevices() {
    const res = await this.db.query(
      `SELECT d.id, d.device_identifier, d.is_revoked, d.last_seen_at, v.registration_number
       FROM devices d
       INNER JOIN vehicles v ON v.id = d.vehicle_id
       ORDER BY d.created_at DESC`,
    );
    return { items: res.rows };
  }

  @Post('devices')
  @Roles('transport_operator', 'super_admin')
  async provisionDevice(
    @Req() req: { user: { userId: string } },
    @Body() dto: ProvisionDeviceDto,
  ) {
    const rawToken = randomBytes(24).toString('hex');
    const tokenHash = await argon2.hash(rawToken, { type: argon2.argon2id });
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO devices (vehicle_id, device_identifier, token_hash)
       VALUES ($1, $2, $3) RETURNING id`,
      [dto.vehicleId, dto.deviceIdentifier, tokenHash],
    );
    await this.logAudit(req.user.userId, 'provision_device', 'device', res.rows[0].id);
    return { id: res.rows[0].id, deviceIdentifier: dto.deviceIdentifier, deviceToken: rawToken };
  }

  @Post('devices/:id/revoke')
  @Roles('transport_operator', 'super_admin')
  async revokeDevice(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    await this.db.query(`UPDATE devices SET is_revoked = true WHERE id = $1`, [id]);
    await this.logAudit(req.user.userId, 'revoke_device', 'device', id);
    return { id, isRevoked: true };
  }

  @Delete('lost-found/purge')
  @Roles('authority', 'super_admin')
  async purgeExpiredLostFound(@Req() req: { user: { userId: string } }) {
    const res = await this.db.query(
      `DELETE FROM lost_found_reports WHERE retain_until < NOW() RETURNING id`,
    );
    await this.logAudit(req.user.userId, 'purge_lost_found', 'lost_found', String(res.rowCount ?? 0));
    return { purgedCount: res.rowCount ?? 0 };
  }

  private async logAudit(actorId: string, action: string, entityType: string, entityId: string) {
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)`,
      [actorId, action, entityType, entityId],
    );
  }
}
