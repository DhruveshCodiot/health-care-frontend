-- =============================================================================
-- Appointment pain mapping (body map) - PostgreSQL 13+
--
-- Hand-off for the API team: the frontend sends / reads these fields through the
-- existing appointments endpoints (see ../appointment-pain-areas.md).
--
-- ASSUMPTION: appointments.id is UUID. If your key is another type (bigint, text...),
-- change appointment_pain_areas.appointment_id to match before running.
--
-- Body part codes are shared with the frontend config
-- (src/components/appointment/BodyPainSelector/bodyParts.config.js). Never rename a code;
-- add new ones with a follow-up migration.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Reference list of body regions (keeps codes consistent with the UI)
-- ---------------------------------------------------------------------------
CREATE TABLE body_parts (
  code        varchar(40)  PRIMARY KEY,
  name        varchar(80)  NOT NULL,
  side        varchar(14)  NOT NULL CHECK (side IN ('left', 'right', 'center', 'not_applicable')),
  body_group  varchar(10)  NOT NULL CHECK (body_group IN ('head', 'upper', 'lower')),
  views       text[]       NOT NULL CHECK (views <@ ARRAY['front', 'back']::text[] AND cardinality(views) > 0),
  sort_order  smallint     NOT NULL
);

INSERT INTO body_parts (code, name, side, body_group, views, sort_order)
SELECT code, name, side, body_group, views, row_number() OVER () AS sort_order
FROM (VALUES
  ('head', 'Head', 'center', 'head', ARRAY['front','back']),
  ('forehead', 'Forehead', 'center', 'head', ARRAY['front']),
  ('face', 'Face', 'center', 'head', ARRAY['front']),
  ('right_ear', 'Ear - Right', 'right', 'head', ARRAY['front','back']),
  ('left_ear', 'Ear - Left', 'left', 'head', ARRAY['front','back']),
  ('neck', 'Neck', 'center', 'head', ARRAY['front','back']),
  ('right_shoulder', 'Shoulder - Right', 'right', 'head', ARRAY['front','back']),
  ('left_shoulder', 'Shoulder - Left', 'left', 'head', ARRAY['front','back']),
  ('chest', 'Chest', 'center', 'upper', ARRAY['front']),
  ('upper_back', 'Upper Back', 'center', 'upper', ARRAY['back']),
  ('right_arm', 'Arm - Right', 'right', 'upper', ARRAY['front','back']),
  ('left_arm', 'Arm - Left', 'left', 'upper', ARRAY['front','back']),
  ('right_elbow', 'Elbow - Right', 'right', 'upper', ARRAY['front','back']),
  ('left_elbow', 'Elbow - Left', 'left', 'upper', ARRAY['front','back']),
  ('abdomen', 'Abdomen', 'center', 'upper', ARRAY['front']),
  ('lower_back', 'Lower Back', 'center', 'upper', ARRAY['back']),
  ('right_forearm', 'Forearm - Right', 'right', 'upper', ARRAY['front','back']),
  ('left_forearm', 'Forearm - Left', 'left', 'upper', ARRAY['front','back']),
  ('lumbar', 'Lumbar', 'center', 'upper', ARRAY['back']),
  ('right_wrist', 'Wrist - Right', 'right', 'upper', ARRAY['front','back']),
  ('left_wrist', 'Wrist - Left', 'left', 'upper', ARRAY['front','back']),
  ('right_hand', 'Hand - Right', 'right', 'upper', ARRAY['front','back']),
  ('left_hand', 'Hand - Left', 'left', 'upper', ARRAY['front','back']),
  ('right_fingers', 'Fingers - Right', 'right', 'upper', ARRAY['front','back']),
  ('left_fingers', 'Fingers - Left', 'left', 'upper', ARRAY['front','back']),
  ('pelvis', 'Pelvis', 'center', 'upper', ARRAY['front']),
  ('right_hip', 'Hip - Right', 'right', 'lower', ARRAY['front','back']),
  ('left_hip', 'Hip - Left', 'left', 'lower', ARRAY['front','back']),
  ('right_thigh', 'Thigh - Right', 'right', 'lower', ARRAY['front','back']),
  ('left_thigh', 'Thigh - Left', 'left', 'lower', ARRAY['front','back']),
  ('right_knee', 'Knee - Right', 'right', 'lower', ARRAY['front','back']),
  ('left_knee', 'Knee - Left', 'left', 'lower', ARRAY['front','back']),
  ('right_shin', 'Shin - Right', 'right', 'lower', ARRAY['front']),
  ('left_shin', 'Shin - Left', 'left', 'lower', ARRAY['front']),
  ('right_calf', 'Calf - Right', 'right', 'lower', ARRAY['back']),
  ('left_calf', 'Calf - Left', 'left', 'lower', ARRAY['back']),
  ('right_ankle', 'Ankle - Right', 'right', 'lower', ARRAY['front','back']),
  ('left_ankle', 'Ankle - Left', 'left', 'lower', ARRAY['front','back']),
  ('right_foot', 'Foot - Right', 'right', 'lower', ARRAY['front','back']),
  ('left_foot', 'Foot - Left', 'left', 'lower', ARRAY['front','back']),
  ('right_toes', 'Toes - Right', 'right', 'lower', ARRAY['front']),
  ('left_toes', 'Toes - Left', 'left', 'lower', ARRAY['front'])
) AS seed(code, name, side, body_group, views);

-- ---------------------------------------------------------------------------
-- 2. Pain details on the appointment (all optional)
-- ---------------------------------------------------------------------------
ALTER TABLE appointments
  ADD COLUMN body_gender      varchar(6)  NULL CHECK (body_gender IN ('male', 'female')),
  ADD COLUMN pain_description text        NULL CHECK (char_length(pain_description) <= 1000),
  ADD COLUMN pain_severity    varchar(10) NULL CHECK (pain_severity IN ('mild', 'moderate', 'severe')),
  ADD COLUMN pain_duration    varchar(16) NULL CHECK (pain_duration IN (
    'under_1_day', '1_3_days', '4_7_days', '1_4_weeks', '1_3_months', 'over_3_months')),
  ADD COLUMN pain_type        varchar(12) NULL CHECK (pain_type IN (
    'sharp', 'dull', 'burning', 'throbbing', 'stabbing', 'shooting', 'tingling', 'stiffness', 'cramping'));

-- ---------------------------------------------------------------------------
-- 3. Selected pain areas: many per appointment, one row per body part
-- ---------------------------------------------------------------------------
CREATE TABLE appointment_pain_areas (
  id              uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id  uuid         NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
  body_part_code  varchar(40)  NOT NULL REFERENCES body_parts (code) ON UPDATE RESTRICT ON DELETE RESTRICT,
  -- denormalised for reports / exports; the API derives it from body_parts, never from the client
  body_part_name  varchar(80)  NOT NULL,
  body_view       varchar(5)   NOT NULL CHECK (body_view IN ('front', 'back')),
  side            varchar(14)  NOT NULL CHECK (side IN ('left', 'right', 'center', 'not_applicable')),
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT appointment_pain_areas_unique_part UNIQUE (appointment_id, body_part_code)
);

CREATE INDEX appointment_pain_areas_appointment_idx ON appointment_pain_areas (appointment_id);
CREATE INDEX appointment_pain_areas_body_part_idx   ON appointment_pain_areas (body_part_code);

-- keep updated_at current
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER appointment_pain_areas_updated_at
  BEFORE UPDATE ON appointment_pain_areas
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- =============================================================================
-- Rollback
-- =============================================================================
-- BEGIN;
-- DROP TRIGGER IF EXISTS appointment_pain_areas_updated_at ON appointment_pain_areas;
-- DROP TABLE IF EXISTS appointment_pain_areas;
-- ALTER TABLE appointments
--   DROP COLUMN IF EXISTS body_gender,
--   DROP COLUMN IF EXISTS pain_description,
--   DROP COLUMN IF EXISTS pain_severity,
--   DROP COLUMN IF EXISTS pain_duration,
--   DROP COLUMN IF EXISTS pain_type;
-- DROP TABLE IF EXISTS body_parts;
-- COMMIT;
-- (set_updated_at() is left in place in case other tables use it.)
