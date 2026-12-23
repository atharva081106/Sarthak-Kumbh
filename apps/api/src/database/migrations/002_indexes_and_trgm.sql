-- Migration 002: pg_trgm search indexes and missing performance indexes
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_destinations_name_trgm ON destinations USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_routes_name_trgm ON transport_routes USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_accommodations_name_trgm ON accommodations USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_businesses_name_trgm ON businesses USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_bookings_user_created ON bookings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_itineraries_user ON itineraries(user_id, created_at DESC);
