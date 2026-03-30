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