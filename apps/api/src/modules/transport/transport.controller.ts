import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as argon2 from 'argon2';
import { IsDateString, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { RedisService } from '../../common/redis/redis.service';
import { DatabaseService } from '../../database/database.service';

export class IngestPositionDto {
  @IsString()
  deviceIdentifier!: string;

  @IsNumber()
  @Min(19.0)
  @Max(21.0)
  lat!: number;

  @IsNumber()
  @Min(72.5)
  @Max(75.0)
  lng!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(140)
  speedKmh?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(360)
  headingDeg?: number;

  @IsDateString()
  recordedAt!: string;
}

@ApiTags('Transport')
@Controller('api/v1')
export class TransportController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Get('routes')
  async listRoutes() {
    const cached = await this.redis.getJson('transport:routes');
    if (cached) return cached;

    const res = await this.db.query(
      `SELECT id, route_code, name_en, name_hi, name_mr, route_type,
              origin_name, destination_name, first_service, last_service,
              frequency_mins, fare_inr, is_accessible, source_name, last_verified_at
       FROM transport_routes ORDER BY route_code ASC`,
    );
    const data = { items: res.rows, count: res.rows.length };
    await this.redis.setJson('transport:routes', data, 300);
    return data;
  }

  @Get('stops')
  async listStops() {
    const cached = await this.redis.getJson('transport:stops');
    if (cached) return cached;

    const res = await this.db.query(
      `SELECT id, stop_code, name_en, name_hi, name_mr,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
              is_accessible, route_ids, source_name, last_verified_at
       FROM transport_stops ORDER BY name_en ASC`,
    );
    const data = { items: res.rows, count: res.rows.length };
    await this.redis.setJson('transport:stops', data, 300);
    return data;
  }

  @Get('vehicles/live')
  async liveVehicles() {
    // PRD Module D2: label stale after 90s, remove after 5 minutes
    const res = await this.db.query(
      `SELECT DISTINCT ON (vp.vehicle_id)
         v.id AS vehicle_id, v.registration_number, tr.route_code,
         ST_Y(vp.geom::geometry) AS lat, ST_X(vp.geom::geometry) AS lng,
         vp.speed_kmh, vp.heading_deg, vp.service_status, vp.recorded_at,
         CASE
           WHEN vp.recorded_at < NOW() - INTERVAL '90 seconds' THEN true
           ELSE false
         END AS is_stale
       FROM vehicle_positions vp
       INNER JOIN vehicles v ON v.id = vp.vehicle_id
       LEFT JOIN transport_routes tr ON tr.id = vp.route_id
       WHERE vp.recorded_at >= NOW() - INTERVAL '5 minutes'
       ORDER BY vp.vehicle_id, vp.recorded_at DESC`,
    );
    return { items: res.rows, count: res.rows.length };
  }

  @Get('routes/:routeCode/arrivals')
  async routeArrivals(@Param('routeCode') routeCode: string) {
    const routeRes = await this.db.query<{
      id: string;
      route_code: string;
      name_en: string;
      first_service: string;
      last_service: string;
      frequency_mins: number | null;
      source_name: string;
    }>(
      `SELECT id, route_code, name_en, first_service, last_service, frequency_mins, source_name
       FROM transport_routes WHERE UPPER(route_code) = UPPER($1)`,
      [routeCode],
    );
    const route = routeRes.rows[0];
    if (!route) {
      throw new NotFoundException('Transport route not found');
    }

    const liveRes = await this.db.query(
      `SELECT DISTINCT ON (vp.vehicle_id)
         v.registration_number, vp.speed_kmh, vp.recorded_at
       FROM vehicle_positions vp
       INNER JOIN vehicles v ON v.id = vp.vehicle_id
       WHERE vp.route_id = $1 AND vp.recorded_at >= NOW() - INTERVAL '5 minutes'
       ORDER BY vp.vehicle_id, vp.recorded_at DESC`,
      [route.id],
    );

    if (liveRes.rows.length > 0) {
      return {
        routeCode: route.route_code,
        estimationMode: 'live_gps',
        activeVehicles: liveRes.rows,
        source: route.source_name,
      };
    }

    // PRD Module D3: When real-time data is unavailable, show published schedule labelled as scheduled
    return {
      routeCode: route.route_code,
      estimationMode: 'scheduled',
      firstService: route.first_service,
      lastService: route.last_service,
      frequencyMins: route.frequency_mins,
      note: 'Real-time GPS unavailable; showing published schedule.',
      source: route.source_name,
    };
  }

  @Post('vehicles/positions')
  async ingestPosition(
    @Headers('x-device-token') deviceToken: string | undefined,
    @Body() dto: IngestPositionDto,
  ) {
    if (!deviceToken) {
      throw new UnauthorizedException('Device token required');
    }
    const devRes = await this.db.query<{
      id: string;
      vehicle_id: string;
      token_hash: string;
      is_revoked: boolean;
      route_id: string | null;
    }>(
      `SELECT d.id, d.vehicle_id, d.token_hash, d.is_revoked, v.route_id
       FROM devices d
       INNER JOIN vehicles v ON v.id = d.vehicle_id
       WHERE d.device_identifier = $1`,
      [dto.deviceIdentifier],
    );
    const device = devRes.rows[0];
    if (!device || device.is_revoked) {
      throw new UnauthorizedException('Unregistered or revoked device');
    }
    const valid = await argon2.verify(device.token_hash, deviceToken);
    if (!valid) {
      throw new UnauthorizedException('Invalid device credential');
    }

    const recordedTime = new Date(dto.recordedAt).getTime();
    if (Date.now() - recordedTime > 5 * 60 * 1000) {
      throw new BadRequestException('Rejected stale GPS timestamp (>5 minutes old)');
    }

    await this.db.query(
      `INSERT INTO vehicle_positions (vehicle_id, route_id, geom, speed_kmh, heading_deg, recorded_at)
       VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6, $7)`,
      [
        device.vehicle_id,
        device.route_id,
        dto.lng,
        dto.lat,
        dto.speedKmh ?? null,
        dto.headingDeg ?? null,
        dto.recordedAt,
      ],
    );
    await this.db.query(`UPDATE devices SET last_seen_at = NOW() WHERE id = $1`, [device.id]);

    return { accepted: true };
  }
}
