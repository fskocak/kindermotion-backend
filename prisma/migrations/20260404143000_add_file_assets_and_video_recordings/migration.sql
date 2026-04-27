CREATE TABLE "file_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID,
    "asset_type" TEXT NOT NULL,
    "storage_provider" TEXT NOT NULL,
    "bucket" TEXT,
    "object_key" TEXT NOT NULL,
    "content_type" TEXT,
    "size_bytes" INTEGER,
    "checksum_sha256" TEXT,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "video_recordings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "recording_key" TEXT NOT NULL,
    "classroom_id" UUID NOT NULL,
    "camera_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "ended_at" TIMESTAMPTZ(6) NOT NULL,
    "duration_ms" INTEGER,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "video_recordings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "snapshot_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "snapshot_key" TEXT NOT NULL,
    "classroom_id" UUID NOT NULL,
    "camera_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "captured_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "snapshot_assets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "file_assets_event_id_key" ON "file_assets"("event_id");
CREATE INDEX "idx_file_assets_asset_type" ON "file_assets"("asset_type");
CREATE INDEX "idx_file_assets_created_at" ON "file_assets"("created_at" DESC);
CREATE INDEX "idx_file_assets_status" ON "file_assets"("status");

CREATE UNIQUE INDEX "video_recordings_event_id_key" ON "video_recordings"("event_id");
CREATE UNIQUE INDEX "video_recordings_recording_key_key" ON "video_recordings"("recording_key");
CREATE UNIQUE INDEX "video_recordings_file_asset_id_key" ON "video_recordings"("file_asset_id");
CREATE INDEX "idx_video_recordings_camera_id" ON "video_recordings"("camera_id");
CREATE INDEX "idx_video_recordings_classroom_id" ON "video_recordings"("classroom_id");
CREATE INDEX "idx_video_recordings_created_at" ON "video_recordings"("created_at" DESC);
CREATE INDEX "idx_video_recordings_status" ON "video_recordings"("status");

CREATE UNIQUE INDEX "snapshot_assets_event_id_key" ON "snapshot_assets"("event_id");
CREATE UNIQUE INDEX "snapshot_assets_snapshot_key_key" ON "snapshot_assets"("snapshot_key");
CREATE UNIQUE INDEX "snapshot_assets_file_asset_id_key" ON "snapshot_assets"("file_asset_id");
CREATE INDEX "idx_snapshot_assets_camera_id" ON "snapshot_assets"("camera_id");
CREATE INDEX "idx_snapshot_assets_classroom_id" ON "snapshot_assets"("classroom_id");
CREATE INDEX "idx_snapshot_assets_created_at" ON "snapshot_assets"("created_at" DESC);

ALTER TABLE "video_recordings"
ADD CONSTRAINT "video_recordings_classroom_id_fkey"
FOREIGN KEY ("classroom_id") REFERENCES "classes"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;

ALTER TABLE "video_recordings"
ADD CONSTRAINT "video_recordings_file_asset_id_fkey"
FOREIGN KEY ("file_asset_id") REFERENCES "file_assets"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;

ALTER TABLE "snapshot_assets"
ADD CONSTRAINT "snapshot_assets_classroom_id_fkey"
FOREIGN KEY ("classroom_id") REFERENCES "classes"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;

ALTER TABLE "snapshot_assets"
ADD CONSTRAINT "snapshot_assets_file_asset_id_fkey"
FOREIGN KEY ("file_asset_id") REFERENCES "file_assets"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;
