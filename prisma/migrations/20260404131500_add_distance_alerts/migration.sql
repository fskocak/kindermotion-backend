CREATE TABLE "distance_alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL,
    "candidate_key" TEXT NOT NULL,
    "classroom_id" UUID NOT NULL,
    "camera_id" UUID NOT NULL,
    "severity" TEXT NOT NULL,
    "metric_type" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "ended_at" TIMESTAMPTZ(6) NOT NULL,
    "distance_score" DOUBLE PRECISION,
    "duration_ms" INTEGER,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "distance_alerts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "distance_alerts_event_id_key" ON "distance_alerts"("event_id");
CREATE UNIQUE INDEX "distance_alerts_candidate_key_key" ON "distance_alerts"("candidate_key");
CREATE INDEX "idx_distance_alerts_camera_id" ON "distance_alerts"("camera_id");
CREATE INDEX "idx_distance_alerts_classroom_id" ON "distance_alerts"("classroom_id");
CREATE INDEX "idx_distance_alerts_created_at" ON "distance_alerts"("created_at" DESC);
CREATE INDEX "idx_distance_alerts_status" ON "distance_alerts"("status");

ALTER TABLE "distance_alerts"
ADD CONSTRAINT "distance_alerts_classroom_id_fkey"
FOREIGN KEY ("classroom_id") REFERENCES "classes"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;
