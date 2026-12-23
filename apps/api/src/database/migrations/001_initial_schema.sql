-- SARTHAK कुंभ — Initial PostGIS Database Schema (PRD Section 6.4)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Organisations (operators, authorities, agencies)
CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  org_type VARCHAR(50) NOT NULL CHECK (org_type IN ('authority', 'transport_operator', 'parking_operator', 'temple_trust', 'service_provider', 'ngo')),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(40),
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users & RBAC Roles (PRD Section 3.3)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  preferred_language VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'mr')),
  organisation_id UUID REFERENCES organisations(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  refresh_token_hash TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, role_id)
);

-- 3. DPDP Consents (PRD Section 9.1 & 9.2)
CREATE TABLE IF NOT EXISTS consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose VARCHAR(100) NOT NULL,
  granted BOOLEAN NOT NULL,
  policy_version VARCHAR(30) NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  withdrawn_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_consents_user ON consents(user_id);

-- 4. Verifications (PRD Section 10.1 — Editor cannot approve own entry)
CREATE TABLE IF NOT EXISTS verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID NOT NULL,
  classification VARCHAR(30) NOT NULL CHECK (classification IN ('public_verified', 'operator_verified', 'official', 'community_reported', 'predicted')),
  source_name VARCHAR(200) NOT NULL,
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired')),
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_editor_not_self_approver CHECK (submitted_by IS NULL OR verified_by IS NULL OR submitted_by <> verified_by)
);
CREATE INDEX IF NOT EXISTS idx_verifications_entity ON verifications(entity_type, entity_id);

-- 5. Spiritual Destinations (Temples, Ghats, Heritage Sites — PRD Module B)
CREATE TABLE IF NOT EXISTS destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(150) UNIQUE NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  category VARCHAR(40) NOT NULL CHECK (category IN ('temple', 'ghat', 'heritage', 'ashram', 'kund')),
  zone VARCHAR(60) NOT NULL DEFAULT 'Nashik',
  address TEXT NOT NULL,
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  description_en TEXT NOT NULL,
  description_hi TEXT,
  description_mr TEXT,
  etiquette_en TEXT,
  timings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  accessibility_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  images_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  operational_status VARCHAR(20) NOT NULL DEFAULT 'unknown' CHECK (operational_status IN ('open', 'restricted', 'closed', 'unknown')),
  data_owner VARCHAR(200) NOT NULL,
  source_name VARCHAR(200) NOT NULL,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('verified', 'pending', 'unverified')),
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_destinations_geom ON destinations USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_destinations_category ON destinations(category, operational_status);

-- 6. Geotagged Public Transport (PRD Module D)
CREATE TABLE IF NOT EXISTS transport_routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_code VARCHAR(40) UNIQUE NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  route_type VARCHAR(40) NOT NULL CHECK (route_type IN ('city_bus', 'kumbh_shuttle', 'intercity', 'accessible_shuttle')),
  origin_name VARCHAR(150) NOT NULL,
  destination_name VARCHAR(150) NOT NULL,
  first_service TIME NOT NULL,
  last_service TIME NOT NULL,
  frequency_mins INT,
  fare_inr INT NOT NULL DEFAULT 0,
  is_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  operator_id UUID REFERENCES organisations(id) ON DELETE SET NULL,
  source_name VARCHAR(200) NOT NULL,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transport_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stop_code VARCHAR(40) UNIQUE NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  is_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  route_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_name VARCHAR(200) NOT NULL,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transport_stops_geom ON transport_stops USING GIST (geom);

CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number VARCHAR(40) UNIQUE NOT NULL,
  route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
  operator_id UUID REFERENCES organisations(id) ON DELETE SET NULL,
  vehicle_type VARCHAR(30) NOT NULL DEFAULT 'bus',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  device_identifier VARCHAR(100) UNIQUE NOT NULL,
  token_hash TEXT NOT NULL,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicle_positions (
  id BIGSERIAL PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  route_id UUID REFERENCES transport_routes(id) ON DELETE SET NULL,
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  speed_kmh NUMERIC(5,2),
  heading_deg NUMERIC(5,2),
  service_status VARCHAR(30) NOT NULL DEFAULT 'in_service',
  recorded_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vehicle_positions_vehicle_time ON vehicle_positions(vehicle_id, recorded_at DESC);

-- 7. Smart Traffic Management (PRD Module E)
CREATE TABLE IF NOT EXISTS road_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  zone VARCHAR(60) NOT NULL DEFAULT 'Nashik',
  geom GEOGRAPHY(LineString, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_road_segments_geom ON road_segments USING GIST (geom);

CREATE TABLE IF NOT EXISTS traffic_observations (
  id BIGSERIAL PRIMARY KEY,
  segment_id UUID NOT NULL REFERENCES road_segments(id) ON DELETE CASCADE,
  congestion_level VARCHAR(20) NOT NULL CHECK (congestion_level IN ('normal', 'slow', 'heavy', 'severe', 'no_data')),
  source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('authority', 'operator', 'estimated', 'community')),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS road_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('vehicle_issue', 'road_obstruction', 'environmental', 'transport_disruption', 'pedestrian_concern', 'emergency_access', 'official_closure', 'diversion')),
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status VARCHAR(20) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'rejected', 'duplicate', 'open', 'acknowledged', 'resolved')),
  source_classification VARCHAR(30) NOT NULL CHECK (source_classification IN ('official', 'verified_reporter', 'community_reported')),
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  description TEXT NOT NULL,
  assigned_agency VARCHAR(150),
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_road_events_geom ON road_events USING GIST (geom);

-- 8. Parking Management (PRD Module F)
CREATE TABLE IF NOT EXISTS parking_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  zone VARCHAR(60) NOT NULL DEFAULT 'Nashik',
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  total_capacity INT NOT NULL DEFAULT 0,
  permitted_categories JSONB NOT NULL DEFAULT '["two_wheeler","four_wheeler"]'::jsonb,
  is_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  shuttle_route_code VARCHAR(40),
  operator_id UUID REFERENCES organisations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_parking_geom ON parking_locations USING GIST (geom);

CREATE TABLE IF NOT EXISTS parking_status (
  id BIGSERIAL PRIMARY KEY,
  parking_id UUID NOT NULL REFERENCES parking_locations(id) ON DELETE CASCADE,
  occupied_count INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL CHECK (status IN ('open', 'filling_fast', 'full', 'closed', 'unknown')),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_parking_status_latest ON parking_status(parking_id, updated_at DESC);

-- 9. Accommodation & Food / Local Businesses (PRD Modules G & H)
CREATE TABLE IF NOT EXISTS accommodations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  stay_type VARCHAR(40) NOT NULL CHECK (stay_type IN ('hotel', 'dharamshala', 'ashram', 'homestay', 'tent_camp')),
  address TEXT NOT NULL,
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  price_min_inr INT,
  price_max_inr INT,
  availability_status VARCHAR(30) NOT NULL DEFAULT 'unknown' CHECK (availability_status IN ('available', 'limited', 'full', 'unknown')),
  availability_source VARCHAR(150) NOT NULL,
  availability_updated_at TIMESTAMPTZ,
  contact_phone VARCHAR(40),
  is_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_accommodations_geom ON accommodations USING GIST (geom);

CREATE TABLE IF NOT EXISTS businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  category VARCHAR(40) NOT NULL CHECK (category IN ('bhojanalaya', 'prasad', 'restaurant', 'drinking_water', 'grocery', 'handicraft', 'medical_store')),
  address TEXT NOT NULL,
  geom GEOGRAPHY(Point, 4326) NOT NULL,
  price_range VARCHAR(30),
  operating_hours VARCHAR(100),
  is_accessible BOOLEAN NOT NULL DEFAULT FALSE,
  is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_businesses_geom ON businesses USING GIST (geom);

-- 10. Official Announcements & Emergency Facilities (PRD Modules A & I)
CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en VARCHAR(250) NOT NULL,
  title_hi VARCHAR(250),
  title_mr VARCHAR(250),
  body_en TEXT NOT NULL,
  body_hi TEXT,
  body_mr TEXT,
  severity VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'advisory', 'urgent')),
  source_authority VARCHAR(200) NOT NULL,
  published_by UUID REFERENCES users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS emergency_facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en VARCHAR(200) NOT NULL,
  name_hi VARCHAR(200),
  name_mr VARCHAR(200),
  facility_type VARCHAR(40) NOT NULL CHECK (facility_type IN ('national_emergency', 'ambulance', 'police_station', 'hospital', 'first_aid', 'lost_found_desk')),
  phone_number VARCHAR(40) NOT NULL,
  address TEXT NOT NULL,
  geom GEOGRAPHY(Point, 4326),
  is_24x7 BOOLEAN NOT NULL DEFAULT TRUE,
  source_name VARCHAR(200) NOT NULL,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Saved Places, Itineraries, Community Reports, Lost & Found (Restricted), Bookings & Audit Logs
CREATE TABLE IF NOT EXISTS saved_places (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, destination_id)
);

CREATE TABLE IF NOT EXISTS itineraries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type VARCHAR(40) NOT NULL CHECK (report_type IN ('listing_issue', 'crowd_obstruction', 'facility_feedback')),
  target_id UUID,
  description TEXT NOT NULL,
  geom GEOGRAPHY(Point, 4326),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Restricted: Never publicly listed; auto-purged after retention period (PRD Module I)
CREATE TABLE IF NOT EXISTS lost_found_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_kind VARCHAR(20) NOT NULL CHECK (report_kind IN ('missing_person', 'found_person', 'lost_item')),
  is_minor BOOLEAN NOT NULL DEFAULT FALSE,
  subject_description TEXT NOT NULL,
  last_seen_location TEXT NOT NULL,
  contact_phone VARCHAR(40) NOT NULL,
  routed_to_agency VARCHAR(150) NOT NULL DEFAULT 'Nashik Police Kumbh Helpdesk',
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'forwarded', 'closed')),
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  retain_until TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(50),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  accommodation_id UUID REFERENCES accommodations(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending_r3',
  amount_inr INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
