CREATE TABLE "monitoring_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "classroom_id" UUID NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "distance_alerts_enabled" BOOLEAN NOT NULL DEFAULT true,
    "motion_summary_enabled" BOOLEAN NOT NULL DEFAULT true,
    "recording_enabled" BOOLEAN NOT NULL DEFAULT true,
    "snapshot_enabled" BOOLEAN NOT NULL DEFAULT true,
    "proximity_threshold_cm" INTEGER NOT NULL,
    "updated_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monitoring_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "monitoring_configs_classroom_id_key" ON "monitoring_configs"("classroom_id");
CREATE INDEX "idx_monitoring_configs_updated_at" ON "monitoring_configs"("updated_at" DESC);

ALTER TABLE "monitoring_configs"
ADD CONSTRAINT "monitoring_configs_classroom_id_fkey"
FOREIGN KEY ("classroom_id") REFERENCES "classes"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;
