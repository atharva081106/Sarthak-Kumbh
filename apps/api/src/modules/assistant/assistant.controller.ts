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

    // 2. Amrit Snan / Simhastha Dates / Parvani / Akhada queries
    const scheduleKeywords = [
      'snan', 'shahi', 'amrit', 'parvani', 'date', 'schedule', 'when', '2027', '2026', '2028',
      'akhada', 'akhara', 'sadhugram', 'simhastha', 'dhwajarohan', 'gaman',
    ];
    if (scheduleKeywords.some((kw) => lower.includes(kw))) {
      const anns = await this.db.query(
        `SELECT title_en, body_en, source_authority FROM announcements ORDER BY published_at DESC LIMIT 3`,
      );
      return {
        mode: 'verified_knowledge',
        answer:
          'Nashik–Trimbakeshwar Simhastha Kumbh runs from Dhwajarohan (31 Oct 2026) to Gaman (24 Jul 2028). Principal Amrit Snan dates: 2 Aug 2027 (Ashadh Somvati Amavasya), 31 Aug 2027 (Shravan Amavasya), 11 Sep 2027 (Vaishnava Akharas at Ramkund), and 12 Sep 2027 (Shaiva Akharas at Kushavarta Kund). Tapovan in Panchavati serves as the Sadhugram staging ground.',
        sources: ['NTKMA / Nashik Simhastha Schedule', 'Nashik Municipal Corporation'],
        results: { destinations: [], routes: [], announcements: anns.rows ?? [] },
      };
    }

    // 3. Parking, Stay, Dharamshala, Water & Facility queries
    const serviceKeywords = ['parking', 'park', 'stay', 'hotel', 'dharamshala', 'bhakt niwas', 'water', 'food', 'toilet'];
    if (serviceKeywords.some((kw) => lower.includes(kw))) {
      const [parkRes, stayRes, bizRes] = await Promise.all([
        this.db.query(`SELECT name_en, zone, shuttle_route_code FROM parking_locations LIMIT 5`),
        this.db.query(`SELECT name_en, stay_type, address, availability_source FROM accommodations WHERE verification_status = 'verified' LIMIT 5`),
        this.db.query(`SELECT name_en, category, address, operating_hours FROM businesses WHERE verification_status = 'verified' LIMIT 5`),
      ]);
      const pList = (parkRes?.rows ?? []).map((p) => `${p.name_en} (${p.zone}${p.shuttle_route_code ? `, Shuttle ${p.shuttle_route_code}` : ''})`);
      const sList = (stayRes?.rows ?? []).map((s) => `${s.name_en} — ${s.address}`);
      const bList = (bizRes?.rows ?? []).map((b) => `${b.name_en} (${b.operating_hours || 'Verified'})`);
      const parts = [
        pList.length ? `Outer Parking: ${pList.join('; ')}.` : '',
        sList.length ? `Verified Stays: ${sList.join('; ')}.` : '',
        bList.length ? `Drinking Water & Facilities: ${bList.join('; ')}.` : '',
      ].filter(Boolean);
      return {
        mode: 'verified_knowledge',
        answer: parts.join(' ') || 'Check the Services directory for verified parking holding zones, dharamshalas, and drinking water points.',
        sources: ['SARTHAK Verified Services Directory'],
        results: { destinations: [], routes: [] },
      };
    }

    // 4. Tokenized search across verified destinations & published transport routes
    const stopWords = new Set(['what', 'when', 'where', 'which', 'how', 'tell', 'about', 'from', 'the', 'and', 'for', 'near', 'with', 'timings', 'timing', 'route', 'bus', 'temple', 'ghat', 'nashik', 'kumbh', 'is', 'are', 'to', 'in', 'of', 'a']);
    const tokens = lower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopWords.has(t));
    const searchPatterns = (tokens.length > 0 ? tokens.slice(0, 4) : [q]).map((t) => `%${t}%`);

    const [dests, routes] = await Promise.all([
      this.db.query(
        `SELECT slug, name_en, name_hi, name_mr, category, zone, address, operational_status, source_name, timings_json, description_en
         FROM destinations
         WHERE verification_status = 'verified'
           AND (name_en ILIKE ANY($1) OR zone ILIKE ANY($1) OR category ILIKE ANY($1) OR description_en ILIKE ANY($1))
         LIMIT 4`,
        [searchPatterns],
      ),
      this.db.query(
        `SELECT route_code, name_en, origin_name, destination_name, first_service, last_service, frequency_mins, fare_inr, source_name
         FROM transport_routes
         WHERE route_code ILIKE ANY($1) OR name_en ILIKE ANY($1) OR origin_name ILIKE ANY($1) OR destination_name ILIKE ANY($1)
         LIMIT 4`,
        [searchPatterns],
      ),
    ]);

    if (dests.rows.length === 0 && routes.rows.length === 0) {
      return {
        mode: 'unverified_fallback',
        answer:
          'No verified destination or transport schedule matched your query. Try asking about Amrit Snan dates, Ramkund, Kalaram, Trimbakeshwar, Citilinc 245/266I, parking, or emergency 112/108.',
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

    const summaryParts: string[] = [];
    if (dests.rows.length > 0) {
      const top = dests.rows[0];
      const timings = top.timings_json as { open?: string; close?: string } | undefined;
      summaryParts.push(
        `${top.name_en} (${top.zone}): ${top.description_en}${timings?.open ? ` Open ${timings.open}–${timings.close}.` : ''}`,
      );
    }
    if (routes.rows.length > 0) {
      const r = routes.rows[0];
      summaryParts.push(
        `Transit ${r.route_code}: ${r.origin_name} to ${r.destination_name} (${String(r.first_service).slice(0, 5)}–${String(r.last_service).slice(0, 5)}${r.frequency_mins ? `, every ${r.frequency_mins}m` : ''}).`,
      );
    }

    return {
      mode: 'verified_knowledge',
      answer: summaryParts.join(' '),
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
