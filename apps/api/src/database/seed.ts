import * as argon2 from 'argon2';
import { Pool } from 'pg';

async function seed() {
  const databaseUrl =
    process.env.DATABASE_URL ||
    'postgresql://sarthak:sarthak_dev_password_change_me@localhost:5432/sarthak_kumbh';

  const pool = new Pool({ connectionString: databaseUrl });

  try {
    // 1. Roles (PRD Section 3.3)
    const roles = [
      ['public', 'Browse public information without registration'],
      ['registered', 'Save itineraries and preferences'],
      ['verified_provider', 'Manage verified business listings'],
      ['transport_operator', 'Update assigned fleet and routes'],
      ['parking_operator', 'Update capacity and occupancy for assigned facilities'],
      ['content_editor', 'Create and submit content for review'],
      ['content_reviewer', 'Verify and approve content submitted by others'],
      ['moderator', 'Review community reports and business complaints'],
      ['volunteer', 'Submit field reports under controlled permissions'],
      ['authority', 'Access authorised operational dashboards and publish official advisories'],
      ['super_admin', 'Manage platform configuration and access'],
    ];

    for (const [name, description] of roles) {
      await pool.query(
        `INSERT INTO roles (name, description) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING`,
        [name, description],
      );
    }

    // 2. Staff Accounts (for verification workflow & RBAC)
    const adminPass = await argon2.hash('SarthakAdmin#2027!');
    const reviewerPass = await argon2.hash('SarthakReviewer#2027!');
    const editorPass = await argon2.hash('SarthakEditor#2027!');

    const upsertUser = async (email: string, hash: string, fullName: string, roleName: string) => {
      const res = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, preferred_language)
         VALUES ($1, $2, $3, 'en')
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [email, hash, fullName],
      );
      const userId = res.rows[0].id;
      const roleRes = await pool.query(`SELECT id FROM roles WHERE name = $1`, [roleName]);
      if (roleRes.rows[0]) {
        await pool.query(
          `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [userId, roleRes.rows[0].id],
        );
      }
      return userId;
    };

    let adminId: string | null = null;
    let reviewerId: string | null = null;
    let editorId: string | null = null;

    if (process.env.NODE_ENV !== 'production' || process.env.SEED_STAFF === 'true') {
      adminId = await upsertUser('admin@sarthakkumbh.example', adminPass, 'Platform Super Admin', 'super_admin');
      reviewerId = await upsertUser('reviewer@sarthakkumbh.example', reviewerPass, 'Cultural Content Reviewer', 'content_reviewer');
      editorId = await upsertUser('editor@sarthakkumbh.example', editorPass, 'Heritage Content Editor', 'content_editor');
    } else {
      const existingAdmin = await pool.query<{ id: string }>(`SELECT id FROM users ORDER BY created_at ASC LIMIT 1`);
      adminId = existingAdmin.rows[0]?.id ?? null;
    }

    // 3. Real Transit Organisation: Nashik Mahanagar Parivahan Mahamandal Ltd (Citilinc)
    const existingOrg = await pool.query(
      `SELECT id FROM organisations WHERE name = 'Nashik Mahanagar Parivahan Mahamandal Ltd (Citilinc)'`,
    );
    let transportOrgId = existingOrg.rows[0]?.id ?? null;
    if (!transportOrgId) {
      const orgRes = await pool.query(
        `INSERT INTO organisations (name, org_type, verified)
         VALUES ('Nashik Mahanagar Parivahan Mahamandal Ltd (Citilinc)', 'transport_operator', true)
         RETURNING id`,
      );
      transportOrgId = orgRes.rows[0].id;
    }

    // 4. Verified Spiritual Destinations (Real Nashik & Trimbakeshwar sites)
    const destinations = [
      {
        slug: 'ramkund-panchavati',
        name_en: 'Ramkund Ghat',
        name_hi: 'रामकुंड घाट',
        name_mr: 'रामकुंड घाट',
        category: 'ghat',
        zone: 'Nashik',
        address: 'Panchavati, Nashik, Maharashtra 422003',
        lat: 20.0086,
        lng: 73.7921,
        desc_en: 'Sacred bathing ghat on the Godavari River in Panchavati and central bathing site for Nashik Simhastha Kumbh Amrit Snan.',
        desc_hi: 'पंचवटी में गोदावरी नदी के तट पर पवित्र स्नान घाट और नासिक सिंहस्थ कुंभ अमृत स्नान का प्रमुख स्थल।',
        desc_mr: 'पंचवटीतील गोदावरी नदीकाठचा पवित्र स्नान घाट आणि नाशिक सिंहस्थ कुंभ अमृत स्नानाचे मुख्य ठिकाण.',
        etiquette_en: 'Remove footwear before stepping onto the inner ghat steps. Follow designated entry and exit lanes on Snan days.',
        timings: { open: '00:00', close: '23:59', note: 'Open 24 hours; best visited 06:00–20:00' },
        accessibility: { wheelchair: true, drinkingWater: true, medicalPost: true },
        status: 'open',
        source: 'Nashik District Tourism & Heritage Records',
      },
      {
        slug: 'kalaram-temple-panchavati',
        name_en: 'Shree Kalaram Mandir',
        name_hi: 'श्री कालाराम मंदिर',
        name_mr: 'श्री काळाराम मंदिर',
        category: 'temple',
        zone: 'Nashik',
        address: 'Panchavati, Nashik, Maharashtra 422003',
        lat: 20.0074,
        lng: 73.7966,
        desc_en: 'Historic black-stone temple dedicated to Lord Rama, built in 1792 by Rangarao Pardeshi in Panchavati.',
        desc_hi: '1792 में निर्मित भगवान राम को समर्पित ऐतिहासिक काले पत्थर का मंदिर।',
        desc_mr: '१७९२ मध्ये बांधलेले प्रभू श्रीरामाला समर्पित ऐतिहासिक काळ्या पाषाणातील मंदिर.',
        etiquette_en: 'Maintain silence inside the sanctum courtyard. Photography is restricted inside the garbhagriha.',
        timings: { open: '05:30', close: '21:30' },
        accessibility: { wheelchair: true, drinkingWater: true },
        status: 'open',
        source: 'Panchavati Temple Records',
      },
      {
        slug: 'sita-gufa-panchavati',
        name_en: 'Sita Gufa (Sita Gumpha)',
        name_hi: 'सीता गुफा',
        name_mr: 'सीता गुंफा',
        category: 'heritage',
        zone: 'Nashik',
        address: 'Near Kalaram Temple, Panchavati, Nashik, Maharashtra 422003',
        lat: 20.0079,
        lng: 73.7975,
        desc_en: 'Sacred cave near Kalaram Mandir in Panchavati featuring an underground shrine housing a Shivlinga.',
        desc_hi: 'पंचवटी में कालाराम मंदिर के पास स्थित पवित्र गुफा।',
        desc_mr: 'पंचवटीतील काळाराम मंदिराजवळील पवित्र गुंफा.',
        etiquette_en: 'Narrow stairway access inside the cave; follow queue attendants.',
        timings: { open: '06:00', close: '21:00' },
        accessibility: { wheelchair: false, drinkingWater: true },
        status: 'open',
        source: 'Nashik Heritage Directory',
      },
      {
        slug: 'trimbakeshwar-jyotirlinga',
        name_en: 'Shree Trimbakeshwar Jyotirlinga Temple',
        name_hi: 'श्री त्र्यंबकेश्वर ज्योतिर्लिंग मंदिर',
        name_mr: 'श्री त्र्यंबकेश्वर ज्योतिर्लिंग मंदिर',
        category: 'temple',
        zone: 'Trimbakeshwar',
        address: 'Trimbak, Nashik District, Maharashtra 422212',
        lat: 19.9322,
        lng: 73.5308,
        desc_en: 'One of the twelve sacred Jyotirlingas of Lord Shiva, situated at the foothills of Brahmagiri near the origin of the Godavari River.',
        desc_hi: 'भगवान शिव के बारह पवित्र ज्योतिर्लिंगों में से एक, ब्रह्मगिरि पर्वत की तलहटी में स्थित।',
        desc_mr: 'बारा ज्योतिर्लिंगांपैकी एक पवित्र शिवमंदिर, ब्रह्मगिरी पर्वताच्या पायथ्याशी स्थित.',
        etiquette_en: 'Traditional attire is required for garbhagriha darshan. Official queue passes are managed by the Temple Trust.',
        timings: { open: '05:30', close: '21:00' },
        accessibility: { wheelchair: true, drinkingWater: true, cloakroom: true },
        status: 'open',
        source: 'Shree Trimbakeshwar Devasthan Trust',
      },
      {
        slug: 'kushavarta-kund-trimbakeshwar',
        name_en: 'Kushavarta Kund',
        name_hi: 'कुशावर्त कुंड',
        name_mr: 'कुशावर्त कुंड',
        category: 'kund',
        zone: 'Trimbakeshwar',
        address: 'Trimbak, Nashik District, Maharashtra 422212',
        lat: 19.9336,
        lng: 73.5335,
        desc_en: 'Sacred water tank in Trimbakeshwar where the Godavari River symbolically re-emerges; primary Amrit Snan site in Trimbak.',
        desc_hi: 'त्र्यंबकेश्वर का पवित्र कुंड जहाँ गोदावरी प्रकट होती हैं; त्र्यंबक में मुख्य स्नान स्थल।',
        desc_mr: 'त्र्यंबकेश्वरमधील पवित्र कुंड जिथे गोदावरी प्रकट होते; त्र्यंबक येथील मुख्य स्नान स्थळ.',
        etiquette_en: 'Avoid using soap or plastics in the kund water.',
        timings: { open: '06:00', close: '20:00' },
        accessibility: { wheelchair: false, drinkingWater: true },
        status: 'open',
        source: 'Trimbakeshwar Municipal & Heritage Records',
      },
      {
        slug: 'muktidham-nashik-road',
        name_en: 'Muktidham Temple',
        name_hi: 'मुक्तिधाम मंदिर',
        name_mr: 'मुक्तिधाम मंदिर',
        category: 'temple',
        zone: 'Nashik Road',
        address: 'Nashik Road, Nashik, Maharashtra 422101',
        lat: 19.9511,
        lng: 73.8371,
        desc_en: 'White Makrana marble temple complex near Nashik Road Railway Station featuring replicas of the 12 Jyotirlingas and Bhagavad Gita verses.',
        desc_hi: 'नासिक रोड रेलवे स्टेशन के पास सफेद संगमरमर से निर्मित मंदिर परिसर।',
        desc_mr: 'नाशिक रोड रेल्वे स्थानकाजवळील पांढऱ्या संगमरवरातील मंदिर संकुल.',
        etiquette_en: 'Footwear must be deposited at the entrance stand.',
        timings: { open: '06:00', close: '20:00' },
        accessibility: { wheelchair: true, drinkingWater: true },
        status: 'open',
        source: 'Nashik District Tourism Records',
      },
      {
        slug: 'tapovan-nashik',
        name_en: 'Tapovan & Kapila-Godavari Sangam',
        name_hi: 'तपोवन एवं कपिला-गोदावरी संगम',
        name_mr: 'तपोवन आणि कपिला-गोदावरी संगम',
        category: 'heritage',
        zone: 'Nashik',
        address: 'Tapovan, Panchavati East, Nashik, Maharashtra 422003',
        lat: 20.0029,
        lng: 73.8124,
        desc_en: 'Confluence of the Kapila and Godavari rivers in Panchavati East, associated with the Vanvas period.',
        desc_hi: 'कपिला और गोदावरी नदी का संगम स्थल।',
        desc_mr: 'कपिला आणि गोदावरी नद्यांचा संगम.',
        etiquette_en: 'Keep the riverbank clean and stay within marked safety railings.',
        timings: { open: '06:00', close: '20:00' },
        accessibility: { wheelchair: true, drinkingWater: true },
        status: 'open',
        source: 'Nashik Heritage Records',
      },
      {
        slug: 'ganga-godavari-ramkund',
        name_en: 'Shree Ganga Godavari Mandir',
        name_hi: 'श्री गंगा गोदावरी मंदिर',
        name_mr: 'श्री गंगा गोदावरी मंदिर',
        category: 'temple',
        zone: 'Nashik',
        address: 'Ramkund, Panchavati, Nashik, Maharashtra 422003',
        lat: 20.0084,
        lng: 73.7920,
        desc_en: 'Historic shrine at Ramkund whose inner sanctum traditionally opens once every 12 years during the Simhastha Kumbh Mela.',
        desc_hi: 'रामकुंड स्थित पवित्र मंदिर जिसका गर्भगृह परंपरागत रूप से 12 वर्षों में एक बार सिंहस्थ कुंभ मेले के दौरान खुलता है।',
        desc_mr: 'रामकुंडावरील पवित्र मंदिर, ज्याचा गाभारा परंपरेनुसार १२ वर्षांतून एकदा सिंहस्थ कुंभमेळ्यात उघडतो.',
        etiquette_en: 'Outer ghat darshan is open daily; inner sanctum access follows Simhastha traditions.',
        timings: { open: '05:30', close: '21:00' },
        accessibility: { wheelchair: true, drinkingWater: true },
        status: 'open',
        source: 'Nashik Kumbh & Panchavati Temple Records',
      },
      {
        slug: 'kapaleshwar-temple-panchavati',
        name_en: 'Shree Kapaleshwar Mahadev Mandir',
        name_hi: 'श्री कपालेश्वर महादेव मंदिर',
        name_mr: 'श्री कपालेश्वर महादेव मंदिर',
        category: 'temple',
        zone: 'Nashik',
        address: 'Near Ramkund, Panchavati, Nashik, Maharashtra 422003',
        lat: 20.0082,
        lng: 73.7931,
        desc_en: 'Ancient Shiva temple overlooking Ramkund, uniquely known for not having a Nandi idol in front of the sanctum.',
        desc_hi: 'रामकुंड के पास स्थित प्राचीन शिव मंदिर, जहाँ नंदी की प्रतिमा नहीं है।',
        desc_mr: 'रामकुंडाजवळील प्राचीन शिवमंदिर, जेथे नंदीची मूर्ती नसण्याची अनोखी परंपरा आहे.',
        etiquette_en: 'Morning abhishek 05:30–12:00; evening aarti around 19:00.',
        timings: { open: '05:00', close: '22:00' },
        accessibility: { wheelchair: false, drinkingWater: true },
        status: 'open',
        source: 'Kapaleshwar Mandir / Nashik Heritage Records',
      },
      {
        slug: 'sundarnarayan-temple-nashik',
        name_en: 'Sundarnarayan Temple',
        name_hi: 'सुंदरनारायण मंदिर',
        name_mr: 'सुंदरनारायण मंदिर',
        category: 'temple',
        zone: 'Nashik',
        address: 'Near Ahilyabai Holkar Bridge, Panchavati, Nashik 422003',
        lat: 20.0068,
        lng: 73.7917,
        desc_en: '18th-century black-stone temple dedicated to Lord Vishnu, aligned so morning sunlight illuminates the deity.',
        desc_hi: 'गोदावरी तट पर 18वीं शताब्दी का भगवान विष्णु को समर्पित काले पत्थर का मंदिर।',
        desc_mr: 'गोदावरी काठावरील १८ व्या शतकातील भगवान विष्णूंचे काळ्या पाषाणातील मंदिर.',
        etiquette_en: 'Closed in the afternoon between 12:00 and 16:00.',
        timings: { open: '06:00', close: '21:00' },
        accessibility: { wheelchair: false, drinkingWater: true },
        status: 'open',
        source: 'Nashik Heritage & Temple Records',
      },
    ];

    for (const d of destinations) {
      await pool.query(
        `INSERT INTO destinations (
          slug, name_en, name_hi, name_mr, category, zone, address, geom,
          description_en, description_hi, description_mr, etiquette_en,
          timings_json, accessibility_json, operational_status,
          data_owner, source_name, verification_status, submitted_by, verified_by, last_verified_at
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7, ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography,
          $10,$11,$12,$13,$14::jsonb,$15::jsonb,$16,
          $17,$17,'verified',$18,$19,NOW()
        )
        ON CONFLICT (slug) DO UPDATE SET
          name_en = EXCLUDED.name_en,
          address = EXCLUDED.address,
          description_en = EXCLUDED.description_en,
          timings_json = EXCLUDED.timings_json,
          source_name = EXCLUDED.source_name,
          last_verified_at = NOW()`,
        [
          d.slug, d.name_en, d.name_hi, d.name_mr, d.category, d.zone, d.address, d.lng, d.lat,
          d.desc_en, d.desc_hi, d.desc_mr, d.etiquette_en,
          JSON.stringify(d.timings), JSON.stringify(d.accessibility), d.status,
          d.source, editorId, reviewerId,
        ],
      );
    }

    // 5. Real Citilinc & MSRTC Public Transport Routes & Stops
    await pool.query(`DELETE FROM transport_routes WHERE route_code IN ('KUMBH-S1','KUMBH-S2','KUMBH-A1')`);

    const routes = [
      ['245', 'Citilinc 245: Nashik Road Railway Station – Trimbakeshwar', 'सिटीलिंक 245: नासिक रोड स्टेशन – त्र्यंबकेश्वर', 'सिटीलिंक २४५: नाशिक रोड स्थानक – त्र्यंबकेश्वर', 'city_bus', 'Nashik Road Railway Station', 'Trimbakeshwar (Jawahar Phata)', '04:40', '21:00', 20, 0, true],
      ['266I', 'Citilinc 266I: Nashik Road Railway Station – Panchavati Karanja / Nimani', 'सिटीलिंक 266I: नासिक रोड स्टेशन – पंचवटी कारंजा / निमाणी', 'सिटीलिंक २६६I: नाशिक रोड स्थानक – पंचवटी कारंजा / निमाणी', 'city_bus', 'Nashik Road Railway Station', 'Panchavati Karanja / Nimani', '05:30', '21:30', 20, 0, true],
      ['MSRTC-TBK', 'CBS / Nimani – Trimbakeshwar Frequent Service', 'सीबीएस / निमाणी – त्र्यंबकेश्वर बस सेवा', 'सीबीएस / निमाणी – त्र्यंबकेश्वर बस सेवा', 'intercity', 'Central Bus Stand (CBS) / Nimani', 'Trimbakeshwar Bus Stand', '05:00', '22:00', 15, 0, true],
    ];

    for (const r of routes) {
      await pool.query(
        `INSERT INTO transport_routes (
          route_code, name_en, name_hi, name_mr, route_type,
          origin_name, destination_name, first_service, last_service,
          frequency_mins, fare_inr, is_accessible, operator_id, source_name
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'Citilinc / MSRTC Schedules (1-Day Citilinc Pass ₹110; confirm stage fare on board)')
        ON CONFLICT (route_code) DO UPDATE SET
          name_en = EXCLUDED.name_en,
          origin_name = EXCLUDED.origin_name,
          destination_name = EXCLUDED.destination_name,
          first_service = EXCLUDED.first_service,
          last_service = EXCLUDED.last_service,
          frequency_mins = EXCLUDED.frequency_mins,
          source_name = EXCLUDED.source_name`,
        [...r, transportOrgId],
      );
    }

    const stops = [
      ['STOP-NR', 'Nashik Road Railway Station Bus Hub', 'नासिक रोड रेलवे स्टेशन', 'नाशिक रोड रेल्वे स्थानक', 73.8421, 19.9478, true, ['245', '266I']],
      ['STOP-CBS', 'Central Bus Stand (CBS) Nashik', 'सेंट्रल बस स्टैंड नासिक', 'मध्यवर्ती बस स्थानक नाशिक', 73.7847, 19.9975, true, ['245', 'MSRTC-TBK']],
      ['STOP-NIMANI', 'Nimani Bus Stand (Panchavati)', 'निमाणी बस स्टैंड (पंचवटी)', 'निमाणी बस स्थानक (पंचवटी)', 73.7945, 20.0112, true, ['266I', 'MSRTC-TBK']],
      ['STOP-TRIMBAK', 'Trimbakeshwar Bus Stand / Jawahar Phata', 'त्र्यंबकेश्वर बस स्टैंड', 'त्र्यंबकेश्वर बस स्थानक', 73.5352, 19.9344, true, ['245', 'MSRTC-TBK']],
    ];

    for (const s of stops) {
      await pool.query(
        `INSERT INTO transport_stops (stop_code, name_en, name_hi, name_mr, geom, is_accessible, route_ids, source_name)
         VALUES ($1,$2,$3,$4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, $7, $8::jsonb, 'Citilinc / MSRTC Stop Directory')
         ON CONFLICT (stop_code) DO UPDATE SET
           name_en = EXCLUDED.name_en,
           route_ids = EXCLUDED.route_ids`,
        [s[0], s[1], s[2], s[3], s[4], s[5], s[6], JSON.stringify(s[7])],
      );
    }

    // 6. Parking Zones (Status set to 'unknown' until live sensor/operator feed is active — PRD Module F)
    await pool.query(`DELETE FROM parking_locations`);
    const parkings = [
      ['Adgaon Naka Outer Holding Zone', 'आडगाँव नाका पार्किंग', 'आडगाव नाका पार्किंग', 'Nashik', 73.8485, 20.0321, 0, true, '266I'],
      ['Trimbak Road Holding Zone', 'त्र्यंबक रोड पार्किंग ज़ोन', 'त्र्यंबक रोड पार्किंग झोन', 'Trimbakeshwar', 73.5620, 19.9410, 0, true, '245'],
    ];
    for (const p of parkings) {
      const pRes = await pool.query(
        `INSERT INTO parking_locations (name_en, name_hi, name_mr, zone, geom, total_capacity, is_accessible, shuttle_route_code)
         VALUES ($1,$2,$3,$4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, $7, $8, $9)
         RETURNING id`,
        p,
      );
      await pool.query(
        `INSERT INTO parking_status (parking_id, occupied_count, status, updated_by)
         VALUES ($1, 0, 'unknown', $2)`,
        [pRes.rows[0].id, adminId],
      );
    }

    // 7. Verified Real Pilgrim Institutions (No fabricated phone numbers or made-up prices)
    await pool.query(`DELETE FROM accommodations`);
    await pool.query(
      `INSERT INTO accommodations (name_en, name_hi, name_mr, stay_type, address, geom, availability_status, availability_source, is_accessible, is_sponsored, verification_status)
       VALUES
       ('Shree Gajanan Maharaj Sansthan Bhakt Niwas', 'श्री गजानन महाराज संस्थान भक्त निवास', 'श्री गजानन महाराज संस्थान भक्त निवास', 'dharamshala', 'Trimbakeshwar, Nashik District, Maharashtra 422212', ST_SetSRID(ST_MakePoint(73.5340, 19.9338), 4326)::geography, 'unknown', 'Confirm availability directly at Sansthan office', true, false, 'verified')`,
    );

    await pool.query(`DELETE FROM businesses`);
    await pool.query(
      `INSERT INTO businesses (name_en, name_hi, name_mr, category, address, geom, operating_hours, is_accessible, is_sponsored, verification_status)
       VALUES
       ('Panchavati Municipal Drinking Water Point', 'पंचवटी पेयजल केंद्र', 'पंचवटी पिण्याचे पाणी केंद्र', 'drinking_water', 'Ramkund Approach, Panchavati, Nashik 422003', ST_SetSRID(ST_MakePoint(73.7924, 20.0083), 4326)::geography, '24x7 (Snan Days)', true, false, 'verified')`,
    );

    // 8. Real Verified Emergency Contacts (Government of India / Nashik District / Nashik City Police)
    await pool.query(`DELETE FROM emergency_facilities`);
    await pool.query(
      `INSERT INTO emergency_facilities (name_en, name_hi, name_mr, facility_type, phone_number, address, geom, is_24x7, source_name)
       VALUES
       ('National Emergency Response (Police / Fire / Disaster)', 'राष्ट्रीय आपातकालीन सेवा', 'राष्ट्रीय आपत्कालीन सेवा', 'national_emergency', '112', 'Maharashtra State Emergency Response Centre', NULL, true, 'Government of India'),
       ('Emergency Ambulance Service', 'आपातकालीन एम्बुलेंस सेवा', 'आपत्कालीन रुग्णवाहिका सेवा', 'ambulance', '108', 'Maharashtra 108 EMS', NULL, true, 'Government of Maharashtra'),
       ('Nashik District Civil Hospital', 'नासिक सिविल अस्पताल', 'नाशिक जिल्हा रुग्णालय', 'hospital', '0253-2576106', 'Trimbakeshwar Road, Police Staff Colony, Nashik 422002', ST_SetSRID(ST_MakePoint(73.7731, 19.9987), 4326)::geography, true, 'nashik.gov.in / nmcdm.org.in'),
       ('Panchavati Police Station', 'पंचवटी पुलिस स्टेशन', 'पंचवटी पोलीस ठाणे', 'police_station', '0253-2629830', 'Near APMC Market, Panchavati, Nashik 422003', ST_SetSRID(ST_MakePoint(73.7941, 20.0092), 4326)::geography, true, 'nashik.gov.in')`,
    );

    // 9. Official Advisories & Latest Real News (Verified Dec 2026 sources)
    await pool.query(`DELETE FROM announcements`);
    await pool.query(
      `INSERT INTO announcements (title_en, title_hi, title_mr, body_en, body_hi, body_mr, severity, source_authority, published_by)
       VALUES
       ('Trimbakeshwar Temple Temporary Closure (5 Dec 2026 – 31 Jan 2027)',
        'त्र्यंबकेश्वर मंदिर अस्थायी बंद (5 दिसंबर 2026 – 31 जनवरी 2027)',
        'त्र्यंबकेश्वर मंदिर तात्पुरते बंद (५ डिसेंबर २०२६ – ३१ जानेवारी २०२७)',
        'Public darshan at Shree Trimbakeshwar Jyotirlinga Temple is temporarily restricted from 5 Dec 2026 through 31 Jan 2027 for urgent infrastructure, deep cleaning, and crowd-control alignment ahead of the 31 Mar 2027 works deadline.',
        'शीघ्र बुनियादी ढाँचे, गहन सफाई और भीड़ प्रबंधन कार्यों के लिए श्री त्र्यंबकेश्वर ज्योतिर्लिंग मंदिर में सार्वजनिक दर्शन 5 दिसंबर 2026 से 31 जनवरी 2027 तक अस्थायी रूप से सीमित किए गए हैं।',
        'तातडीच्या पायाभूत सुविधा, स्वच्छता व गर्दी नियंत्रणाच्या कामांसाठी श्री त्र्यंबकेश्वर ज्योतिर्लिंग मंदिराचे दर्शन ५ डिसेंबर २०२६ ते ३१ जानेवारी २०२७ दरम्यान तात्पुरते बंद ठेवण्यात आले आहे.',
        'urgent', 'Trimbakeshwar Temple / Kumbh Authority Updates', $1),
       ('Simhastha 2027 Core Dates & Dhwajarohan Update',
        'सिंहस्थ 2027 मुख्य तिथियाँ एवं ध्वजारोहण',
        'सिंहस्थ २०२७ प्रमुख तारखा व ध्वजारोहण',
        'Dhwajarohan took place on 31 Oct 2026 at Ramkund and Kushavarta Tirth. Upcoming 2027 dates: Nagar Pradakshina (29 Jul), Amrit Snan on 2 Aug, 31 Aug, 11 Sep (Ramkund Vaishnava), and 12 Sep (Kushavarta Shaiva). Core congregation: 15 Jun – 30 Sep 2027.',
        '31 अक्टूबर 2026 को रामकुंड और कुशावर्त तीर्थ पर ध्वजारोहण सम्पन्न हुआ। 2027 की तिथियाँ: नगर प्रदक्षिणा (29 जुलाई), अमृत स्नान 2 अगस्त, 31 अगस्त, 11 सितंबर (रामकुंड), 12 सितंबर (त्र्यंबकेश्वर)।',
        '३१ ऑक्टोबर २०२६ रोजी रामकुंड व कुशावर्त तीर्थावर ध्वजारोहण झाले. २०२७ च्या तारखा: नगर प्रदक्षिणा (२९ जुलै), अमृत स्नान २ ऑगस्ट, ३१ ऑगस्ट, ११ सप्टेंबर (रामकुंड), १२ सप्टेंबर (त्र्यंबकेश्वर).',
        'advisory', 'NTKMA / Maharashtra Government', $1),
       ('Sadhugram 1,397-Acre Land Plan & Tapovan Staging',
        'साधुग्राम 1,397 एकड़ भूमि योजना एवं तपोवन',
        'साधुग्राम १,३९७ एकर जमीन नियोजन व तपोवन',
        'Kumbh Mela Authority approved temporary land acquisition of ~1,397 acres across Tapovan, Agartakali, and Nandur-Dasak (₹314.91 crore annual lease compensation) to host Akharas and pilgrim sectors.',
        'कुंभ मेला प्राधिकरण ने अखाड़ों और तीर्थयात्री सेक्टरों के लिए तपोवन, अगरटाकली और नांदुर-दसक में लगभग 1,397 एकड़ अस्थायी भूमि अधिग्रहण को मंजूरी दी है।',
        'आखाडे व भाविकांच्या निवासासाठी तपोवन, आगरटाकळी व नांदूर-दसक परिसरात सुमारे १,३९७ एकर तात्पुरत्या भूसंपादनास कुंभमेळा प्राधिकरणाने मंजुरी दिली आहे.',
        'info', 'NTKMA / Navbharat Live Reports', $1),
       ('Ozar Airport Terminal, 18 Railway ROBs & Ramkal Path',
        'ओझर हवाई अड्डा, 18 रेलवे आरओबी एवं रामकाल पथ',
        'ओझर विमानतळ, १८ रेल्वे उड्डाणपूल व रामकाल पथ',
        'MSIDC is building an 18,250 sq.m terminal at Nashik (Ozar) Airport (1,000 pax/hr) targeting 31 Mar 2027. Central Railway sanctioned upgrades at Nashik Road & Devlali stations, 18 ROBs/RUBs (₹393 cr), and the Ramkal Path pedestrian corridor.',
        'एमएसआईडीसी द्वारा नासिक (ओझर) हवाई अड्डे पर 18,250 वर्ग मीटर टर्मिनल का निर्माण जारी है। मध्य रेलवे ने नासिक रोड, देवळाली और 18 आरओबी/आरयूबी (₹393 करोड़) व रामकाल पथ को मंजूरी दी है।',
        'नाशिक (ओझर) विमानतळावर १८,२५० चौ.मी. नवीन टर्मिनलचे काम सुरू आहे. मध्य रेल्वेतर्फे नाशिक रोड व देवळाली स्थानक विकास, १८ आरओबी/आरयूबी (₹३९३ कोटी) आणि रामकाल पथ कॉरिडॉर प्रगतीपथावर आहे.',
        'info', 'PIB / ANI / MSIDC Infrastructure Updates', $1),
       ('Citilinc 245 & 266I Transit & 1-Day Pass (₹110)',
        'सिटीलिंक 245 एवं 266I बस सेवा व ₹110 दैनिक पास',
        'सिटीलिंक २४५ व २६६I बस सेवा आणि ₹११० दैनिक पास',
        'Citilinc Route 245 runs Nashik Road Railway Station to Trimbakeshwar from 04:40 (~20m interval). Route 266I serves Panchavati Karanja / Nimani. A 1-day Citilinc pass is ₹110; confirm live diversions on /transport.',
        'सिटीलिंक रूट 245 नासिक रोड स्टेशन से त्र्यंबकेश्वर तक सुबह 4:40 से हर 20 मिनट में चलता है। रूट 266I पंचवटी/निमाणी के लिए है। 1-दिवसीय पास ₹110 में उपलब्ध है।',
        'सिटीलिंक मार्ग २४५ नाशिक रोड स्थानकापासून त्र्यंबकेश्वरसाठी पहाटे ४:४० पासून दर २० मिनिटांनी धावतो. मार्ग २६६I पंचवटी/निमाणीसाठी आहे. १ दिवसाचा पास ₹११० मध्ये उपलब्ध आहे.',
        'info', 'NMPML Citilinc / Nashik Transit Directory', $1)`,
      [adminId],
    );

    console.log('Real verified Nashik & Trimbakeshwar data seeded successfully.');
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
