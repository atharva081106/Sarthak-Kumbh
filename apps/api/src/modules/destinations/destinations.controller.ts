import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { RedisService } from '../../common/redis/redis.service';
import { DatabaseService } from '../../database/database.service';

@ApiTags('Destinations')
@Controller('api/v1/destinations')
export class DestinationsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'zone', required: false })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'format', required: false, enum: ['json', 'geojson'] })
  async list(
    @Query('category') category?: string,
    @Query('zone') zone?: string,
    @Query('q') q?: string,
    @Query('format') format?: string,
  ) {
    const cacheKey = `destinations:${category || 'all'}:${zone || 'all'}:${q || ''}:${format || 'json'}`;
    const cached = await this.redis.getJson(cacheKey);
    if (cached) return cached;

    const conditions: string[] = [`verification_status = 'verified'`];
    const params: unknown[] = [];

    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (zone) {
      params.push(zone);
      conditions.push(`LOWER(zone) = LOWER($${params.length})`);
    }
    if (q) {
      params.push(`%${q.trim()}%`);
      conditions.push(
        `(name_en ILIKE $${params.length} OR name_hi ILIKE $${params.length} OR name_mr ILIKE $${params.length} OR address ILIKE $${params.length})`,
      );
    }

    const res = await this.db.query(
      `SELECT
         id, slug, name_en, name_hi, name_mr, category, zone, address,
         ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
         description_en, description_hi, description_mr, etiquette_en,
         timings_json, accessibility_json, operational_status,
         data_owner, source_name, verification_status, last_verified_at
       FROM destinations
       WHERE ${conditions.join(' AND ')}
       ORDER BY name_en ASC`,
      params,
    );

    const result =
      format === 'geojson'
        ? {
            type: 'FeatureCollection',
            features: res.rows.map((r) => ({
              type: 'Feature',
              geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
              properties: { ...r },
            })),
          }
        : { items: res.rows, count: res.rows.length };

    await this.redis.setJson(cacheKey, result, 120);
    return result;
  }

  @Get(':slug')
  async getOne(@Param('slug') slug: string) {
    const res = await this.db.query(
      `SELECT
         id, slug, name_en, name_hi, name_mr, category, zone, address,
         ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lng,
         description_en, description_hi, description_mr, etiquette_en,
         timings_json, accessibility_json, operational_status,
         data_owner, source_name, verification_status, last_verified_at
       FROM destinations WHERE slug = $1 AND verification_status = 'verified'`,
      [slug],
    );
    if (!res.rows[0]) {
      throw new NotFoundException('Destination not found');
    }
    return res.rows[0];
  }
}
