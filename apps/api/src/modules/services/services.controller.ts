import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { RedisService } from '../../common/redis/redis.service';
import { DatabaseService } from '../../database/database.service';

export class CreateCommunityReportDto {
  @IsIn(['listing_issue', 'crowd_obstruction', 'facility_feedback'])
  reportType!: string;

  @IsOptional()
  @IsString()
  targetId?: string;

  @IsString()
  @MinLength(5)
  description!: string;

  @IsOptional()
  @IsNumber()
  @Min(19.0)
  @Max(21.0)
  lat?: number;

  @IsOptional()
  @IsNumber()
  @Min(72.5)
  @Max(75.0)
  lng?: number;
}

export class CreateLostFoundDto {
  @IsIn(['missing_person', 'found_person', 'lost_item'])
  reportKind!: string;

  @IsBoolean()
  isMinor!: boolean;

  @IsString()
  @MinLength(5)
  subjectDescription!: string;

  @IsString()
  @MinLength(3)
  lastSeenLocation!: string;

  @IsString()
  @MinLength(7)
  contactPhone!: string;
}

@ApiTags('Public Services & Information')
@Controller('api/v1')
export class ServicesController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Get('parking')
  async listParking() {
    const res = await this.db.query(
      `SELECT pl.id, pl.name_en, pl.name_hi, pl.name_mr, pl.zone,
              ST_Y(pl.geom::geometry) AS lat, ST_X(pl.geom::geometry) AS lng,
              pl.total_capacity, pl.permitted_categories, pl.is_accessible, pl.shuttle_route_code,
              COALESCE(ps.occupied_count, 0) AS occupied_count,
              CASE
                WHEN ps.updated_at IS NULL OR ps.updated_at < NOW() - INTERVAL '30 minutes' THEN 'unknown'
                ELSE ps.status
              END AS status,
              ps.updated_at AS last_updated_at
       FROM parking_locations pl
       LEFT JOIN LATERAL (
         SELECT occupied_count, status, updated_at
         FROM parking_status
         WHERE parking_id = pl.id
         ORDER BY updated_at DESC LIMIT 1
       ) ps ON true
       ORDER BY pl.name_en ASC`,
    );
    return { items: res.rows, count: res.rows.length };
  }

  @Get('accommodations')
  async listAccommodations(@Query('type') stayType?: string) {
    const params: unknown[] = [];
    let filter = `verification_status = 'verified'`;
    if (stayType) {
      params.push(stayType);
      filter += ` AND stay_type = $1`;
    }
    const res = await this.db.query(
      `SELECT id, name_en, name_hi, name_mr, stay_type, address,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
              price_min_inr, price_max_inr, availability_status,
              availability_source, availability_updated_at,
              contact_phone, is_accessible, is_sponsored
       FROM accommodations WHERE ${filter} ORDER BY is_sponsored ASC, name_en ASC`,
      params,
    );
    return { items: res.rows, count: res.rows.length };
  }

  @Get('businesses')
  async listBusinesses(@Query('category') category?: string) {
    const params: unknown[] = [];
    let filter = `verification_status = 'verified'`;
    if (category) {
      params.push(category);
      filter += ` AND category = $1`;
    }
    const res = await this.db.query(
      `SELECT id, name_en, name_hi, name_mr, category, address,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
              price_range, operating_hours, is_accessible, is_sponsored
       FROM businesses WHERE ${filter} ORDER BY is_sponsored ASC, name_en ASC`,
      params,
    );
    return { items: res.rows, count: res.rows.length };
  }

  @Get('announcements')
  async listAnnouncements() {
    const cached = await this.redis.getJson('public:announcements');
    if (cached) return cached;

    const res = await this.db.query(
      `SELECT id, title_en, title_hi, title_mr, body_en, body_hi, body_mr,
              severity, source_authority, published_at, expires_at
       FROM announcements
       WHERE is_active = true AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY published_at DESC LIMIT 30`,
    );
    const data = { items: res.rows, count: res.rows.length };
    await this.redis.setJson('public:announcements', data, 60);
    return data;
  }

  @Get('emergency')
  async listEmergency() {
    const cached = await this.redis.getJson('public:emergency');
    if (cached) return cached;

    const res = await this.db.query(
      `SELECT id, name_en, name_hi, name_mr, facility_type, phone_number, address,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
              is_24x7, source_name, last_verified_at
       FROM emergency_facilities
       ORDER BY CASE facility_type WHEN 'national_emergency' THEN 1 WHEN 'ambulance' THEN 2 ELSE 3 END`,
    );
    const data = { items: res.rows, count: res.rows.length };
    await this.redis.setJson('public:emergency', data, 600);
    return data;
  }

  @Get('traffic')
  async listTraffic() {
    const res = await this.db.query(
      `SELECT rs.id, rs.name, rs.zone,
              COALESCE(to_latest.congestion_level, 'no_data') AS congestion_level,
              COALESCE(to_latest.source_type, 'estimated') AS source_type,
              to_latest.observed_at
       FROM road_segments rs
       LEFT JOIN LATERAL (
         SELECT congestion_level, source_type, observed_at
         FROM traffic_observations
         WHERE segment_id = rs.id
         ORDER BY observed_at DESC LIMIT 1
       ) to_latest ON true`,
    );
    return { items: res.rows, count: res.rows.length };
  }

  @Get('road-events')
  async listRoadEvents() {
    const res = await this.db.query(
      `SELECT id, title, category, severity, status, source_classification,
              ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
              description, assigned_agency, reported_at
       FROM road_events
       WHERE status IN ('open', 'acknowledged')
       ORDER BY reported_at DESC`,
    );
    return { items: res.rows, count: res.rows.length };
  }

  @Get('nearby')
  async nearby(
    @Query('lat') latStr?: string,
    @Query('lng') lngStr?: string,
  ) {
    const lat = Number(latStr ?? 20.0086);
    const lng = Number(lngStr ?? 73.7921);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return { items: [] };
    }

    const res = await this.db.query(
      `SELECT * FROM (
         SELECT 'destination' AS kind, name_en, name_hi, name_mr, category AS sub_type, address,
                ROUND(ST_Distance(geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography))::int AS distance_m
         FROM destinations WHERE verification_status = 'verified'
         UNION ALL
         SELECT 'stop' AS kind, name_en, name_hi, name_mr, stop_code AS sub_type, 'Public Transport Stop' AS address,
                ROUND(ST_Distance(geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography))::int AS distance_m
         FROM transport_stops
         UNION ALL
         SELECT 'emergency' AS kind, name_en, name_hi, name_mr, facility_type AS sub_type, CONCAT(address, ' · ', phone_number) AS address,
                ROUND(ST_Distance(geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography))::int AS distance_m
         FROM emergency_facilities WHERE geom IS NOT NULL
         UNION ALL
         SELECT 'water_food' AS kind, name_en, name_hi, name_mr, category AS sub_type, address,
                ROUND(ST_Distance(geom, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography))::int AS distance_m
         FROM businesses WHERE verification_status = 'verified' AND geom IS NOT NULL
       ) combined
       ORDER BY distance_m ASC
       LIMIT 8`,
      [lat, lng],
    );

    return {
      origin: { lat, lng },
      items: res.rows.map((r) => ({
        ...r,
        walk_mins: Math.max(1, Math.ceil(Number(r.distance_m) / 75)),
      })),
    };
  }

  @Get('weather')
  async getWeather() {
    const cached = await this.redis.getJson('public:weather');
    if (cached) return cached;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=20.0086&longitude=73.7921&current_weather=true',
        { signal: controller.signal },
      );
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as {
          current_weather?: { temperature: number; windspeed: number; weathercode: number; time: string };
        };
        if (json.current_weather) {
          const payload = {
            location: 'Nashik (Panchavati)',
            temperatureC: json.current_weather.temperature,
            windKmh: json.current_weather.windspeed,
            observedAt: json.current_weather.time,
            source: 'Open-Meteo',
          };
          await this.redis.setJson('public:weather', payload, 900);
          return payload;
        }
      }
    } catch {
      // Graceful fallback when offline
    }

    return {
      location: 'Nashik (Panchavati)',
      temperatureC: null,
      windKmh: null,
      observedAt: null,
      source: 'Unavailable (Offline)',
    };
  }

  @Get('search')
  async crossSearch(@Query('q') q = '') {
    const term = q.trim();
    if (term.length < 2) {
      return { destinations: [], routes: [], businesses: [], accommodations: [] };
    }
    const like = `%${term}%`;
    const [destinations, routes, businesses, accommodations] = await Promise.all([
      this.db.query(
        `SELECT id, slug, name_en, name_hi, name_mr, category, zone
         FROM destinations
         WHERE verification_status = 'verified'
           AND (name_en ILIKE $1 OR name_hi ILIKE $1 OR name_mr ILIKE $1 OR zone ILIKE $1)
         LIMIT 10`,
        [like],
      ),
      this.db.query(
        `SELECT id, route_code, name_en, origin_name, destination_name, fare_inr
         FROM transport_routes
         WHERE route_code ILIKE $1 OR name_en ILIKE $1 OR origin_name ILIKE $1 OR destination_name ILIKE $1
         LIMIT 10`,
        [like],
      ),
      this.db.query(
        `SELECT id, name_en, category, address, is_sponsored
         FROM businesses
         WHERE verification_status = 'verified' AND (name_en ILIKE $1 OR category ILIKE $1)
         LIMIT 10`,
        [like],
      ),
      this.db.query(
        `SELECT id, name_en, stay_type, address, availability_status, is_sponsored
         FROM accommodations
         WHERE verification_status = 'verified' AND (name_en ILIKE $1 OR address ILIKE $1)
         LIMIT 10`,
        [like],
      ),
    ]);

    return {
      destinations: destinations.rows,
      routes: routes.rows,
      businesses: businesses.rows,
      accommodations: accommodations.rows,
    };
  }

  @Post('reports/community')
  async submitCommunityReport(@Body() dto: CreateCommunityReportDto) {
    const geomExpr =
      dto.lat !== undefined && dto.lng !== undefined
        ? `ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography`
        : `NULL`;
    const params: unknown[] = [dto.reportType, dto.targetId ?? null, dto.description];
    if (dto.lat !== undefined && dto.lng !== undefined) {
      params.push(dto.lng, dto.lat);
    }

    const res = await this.db.query<{ id: string }>(
      `INSERT INTO community_reports (report_type, target_id, description, geom)
       VALUES ($1, $2, $3, ${geomExpr}) RETURNING id`,
      params,
    );
    return { reportId: res.rows[0].id, status: 'pending_moderation' };
  }

  @Post('reports/lost-found')
  async submitLostFound(@Body() dto: CreateLostFoundDto) {
    // PRD Module I: Never publicly listed; routed directly to police/official helpdesk
    const res = await this.db.query<{ id: string }>(
      `INSERT INTO lost_found_reports (report_kind, is_minor, subject_description, last_seen_location, contact_phone)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [dto.reportKind, dto.isMinor, dto.subjectDescription, dto.lastSeenLocation, dto.contactPhone],
    );
    return {
      referenceId: res.rows[0].id,
      routedTo: 'Nashik Police Kumbh Helpdesk',
      note: 'Report is restricted and never publicly listed.',
    };
  }
}
