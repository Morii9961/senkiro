-- National rail catalogue of SENKIRO (P4-S1) for PostgreSQL with PostGIS 3.
-- Sources: 国土数値情報（鉄道データ）N02-25 and （行政区域データ）N03-2026, CC BY 4.0.
-- Coordinates are JGD2011 longitude/latitude stored as SRID 4326, as in the rest of SENKIRO.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS japan_rail;

-- One row per loaded edition, so a reader can tell which data it sees and whom to credit.
CREATE TABLE IF NOT EXISTS japan_rail.dataset (
  version text PRIMARY KEY,
  attribution text NOT NULL,
  license text NOT NULL
);

CREATE TABLE IF NOT EXISTS japan_rail.municipality (
  code char(5) PRIMARY KEY,
  prefecture_code char(2) NOT NULL,
  name_ja text NOT NULL,
  designated_city_ja text,
  district_ja text,
  subprefecture_ja text,
  -- Simplified to about 7 m; not a legal boundary.
  border geometry (MultiPolygon, 4326) NOT NULL,
  CHECK (left(code, 2) = prefecture_code)
);

CREATE TABLE IF NOT EXISTS japan_rail.operator (
  id text PRIMARY KEY,
  name_ja text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS japan_rail.line (
  id text PRIMARY KEY,
  name_ja text NOT NULL,
  operator_id text NOT NULL REFERENCES japan_rail.operator (id),
  -- N02_002 事業者種別 and N02_001 鉄道区分; more than one when the source mixes them.
  operator_types smallint[] NOT NULL,
  railway_types smallint[] NOT NULL,
  geom geometry (MultiLineString, 4326) NOT NULL,
  UNIQUE (operator_id, name_ja)
);

CREATE TABLE IF NOT EXISTS japan_rail.station (
  id text PRIMARY KEY,
  name_ja text NOT NULL,
  operator_id text NOT NULL REFERENCES japan_rail.operator (id),
  station_codes char(6)[] NOT NULL,
  group_codes char(6)[] NOT NULL,
  -- NULL when another municipality lies within 50 m of the point.
  municipality_code char(5) REFERENCES japan_rail.municipality (code),
  prefecture_code char(2),
  geom geometry (Point, 4326) NOT NULL
);

CREATE TABLE IF NOT EXISTS japan_rail.station_line (
  station_id text NOT NULL REFERENCES japan_rail.station (id),
  line_id text NOT NULL REFERENCES japan_rail.line (id),
  PRIMARY KEY (station_id, line_id)
);

CREATE INDEX IF NOT EXISTS municipality_border_idx ON japan_rail.municipality USING gist (border);
CREATE INDEX IF NOT EXISTS line_geom_idx ON japan_rail.line USING gist (geom);
CREATE INDEX IF NOT EXISTS station_geom_idx ON japan_rail.station USING gist (geom);
CREATE INDEX IF NOT EXISTS station_geog_idx ON japan_rail.station USING gist ((geom::geography));
CREATE INDEX IF NOT EXISTS station_municipality_idx ON japan_rail.station (municipality_code);
CREATE INDEX IF NOT EXISTS station_line_line_idx ON japan_rail.station_line (line_id);
