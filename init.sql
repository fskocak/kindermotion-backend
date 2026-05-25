CREATE SCHEMA IF NOT EXISTS kindermotion;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS kindermotion.admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kindermotion.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kindermotion.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  teacher_id uuid NOT NULL REFERENCES kindermotion.teachers(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_classes_teacher_id
ON kindermotion.classes(teacher_id);

CREATE TABLE IF NOT EXISTS kindermotion.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  allergies text,
  conditions text,
  medications text,
  medical_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_students_class_id
ON kindermotion.students(class_id);

CREATE TABLE IF NOT EXISTS kindermotion.admin_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES kindermotion.admins(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  entity_id uuid,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_logs_created_at
ON kindermotion.admin_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_logs_admin_id
ON kindermotion.admin_logs(admin_id);

CREATE TABLE IF NOT EXISTS kindermotion.teacher_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid REFERENCES kindermotion.teachers(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  entity_id uuid,
  details text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teacher_logs_created_at
ON kindermotion.teacher_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_teacher_logs_teacher_id
ON kindermotion.teacher_logs(teacher_id);

CREATE TABLE IF NOT EXISTS kindermotion.distance_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid UNIQUE NOT NULL,
  candidate_key text UNIQUE NOT NULL,
  classroom_id uuid NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  camera_id uuid NOT NULL,
  severity text NOT NULL,
  metric_type text NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  distance_score double precision,
  duration_ms integer,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_distance_alerts_camera_id
ON kindermotion.distance_alerts(camera_id);

CREATE INDEX IF NOT EXISTS idx_distance_alerts_classroom_id
ON kindermotion.distance_alerts(classroom_id);

CREATE INDEX IF NOT EXISTS idx_distance_alerts_created_at
ON kindermotion.distance_alerts(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_distance_alerts_status
ON kindermotion.distance_alerts(status);

CREATE TABLE IF NOT EXISTS kindermotion.file_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid UNIQUE,
  asset_type text NOT NULL,
  storage_provider text NOT NULL,
  bucket text,
  object_key text NOT NULL,
  content_type text,
  size_bytes integer,
  checksum_sha256 text,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_file_assets_asset_type
ON kindermotion.file_assets(asset_type);

CREATE INDEX IF NOT EXISTS idx_file_assets_created_at
ON kindermotion.file_assets(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_file_assets_status
ON kindermotion.file_assets(status);

CREATE TABLE IF NOT EXISTS kindermotion.video_recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid UNIQUE NOT NULL,
  recording_key text UNIQUE NOT NULL,
  classroom_id uuid NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  camera_id uuid NOT NULL,
  file_asset_id uuid UNIQUE NOT NULL REFERENCES kindermotion.file_assets(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  duration_ms integer,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_video_recordings_camera_id
ON kindermotion.video_recordings(camera_id);

CREATE INDEX IF NOT EXISTS idx_video_recordings_classroom_id
ON kindermotion.video_recordings(classroom_id);

CREATE INDEX IF NOT EXISTS idx_video_recordings_created_at
ON kindermotion.video_recordings(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_video_recordings_status
ON kindermotion.video_recordings(status);

CREATE TABLE IF NOT EXISTS kindermotion.snapshot_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid UNIQUE NOT NULL,
  snapshot_key text UNIQUE NOT NULL,
  classroom_id uuid NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  camera_id uuid NOT NULL,
  file_asset_id uuid UNIQUE NOT NULL REFERENCES kindermotion.file_assets(id) ON DELETE CASCADE,
  captured_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_snapshot_assets_camera_id
ON kindermotion.snapshot_assets(camera_id);

CREATE INDEX IF NOT EXISTS idx_snapshot_assets_classroom_id
ON kindermotion.snapshot_assets(classroom_id);

CREATE INDEX IF NOT EXISTS idx_snapshot_assets_created_at
ON kindermotion.snapshot_assets(created_at DESC);

CREATE TABLE IF NOT EXISTS kindermotion.inference_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_key text UNIQUE NOT NULL,
  classroom_id uuid NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  camera_id uuid NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inference_sources_camera_id
ON kindermotion.inference_sources(camera_id);

CREATE INDEX IF NOT EXISTS idx_inference_sources_classroom_id
ON kindermotion.inference_sources(classroom_id);

CREATE TABLE IF NOT EXISTS kindermotion.monitoring_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid UNIQUE NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  is_enabled boolean NOT NULL DEFAULT true,
  distance_alerts_enabled boolean NOT NULL DEFAULT true,
  motion_summary_enabled boolean NOT NULL DEFAULT true,
  recording_enabled boolean NOT NULL DEFAULT true,
  snapshot_enabled boolean NOT NULL DEFAULT true,
  proximity_threshold_cm integer NOT NULL,
  updated_by_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_monitoring_configs_updated_at
ON kindermotion.monitoring_configs(updated_at DESC);

CREATE TABLE IF NOT EXISTS kindermotion.ml_processing_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recording_id uuid UNIQUE NOT NULL REFERENCES kindermotion.video_recordings(id) ON DELETE CASCADE,
  classroom_id uuid NOT NULL REFERENCES kindermotion.classes(id) ON DELETE CASCADE,
  status text NOT NULL,
  run_id text,
  track_ids jsonb,
  error_message text,
  processed_video_asset_id uuid UNIQUE REFERENCES kindermotion.file_assets(id) ON DELETE SET NULL,
  report_asset_id uuid UNIQUE REFERENCES kindermotion.file_assets(id) ON DELETE SET NULL,
  prediction_csv_asset_id uuid UNIQUE REFERENCES kindermotion.file_assets(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ml_processing_jobs_classroom_id
ON kindermotion.ml_processing_jobs(classroom_id);

CREATE INDEX IF NOT EXISTS idx_ml_processing_jobs_created_at
ON kindermotion.ml_processing_jobs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ml_processing_jobs_status
ON kindermotion.ml_processing_jobs(status);

CREATE TABLE IF NOT EXISTS kindermotion.ml_track_student_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES kindermotion.ml_processing_jobs(id) ON DELETE CASCADE,
  track_id integer NOT NULL,
  student_id uuid NOT NULL REFERENCES kindermotion.students(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_ml_track_student_mappings_job_track UNIQUE (job_id, track_id),
  CONSTRAINT uq_ml_track_student_mappings_job_student UNIQUE (job_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_ml_track_student_mappings_student_id
ON kindermotion.ml_track_student_mappings(student_id);

CREATE OR REPLACE FUNCTION kindermotion.purge_only_logs(days_to_keep integer)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  DELETE FROM kindermotion.admin_logs
  WHERE created_at < now() - make_interval(days => days_to_keep);

  DELETE FROM kindermotion.teacher_logs
  WHERE created_at < now() - make_interval(days => days_to_keep);
END;
$$;
