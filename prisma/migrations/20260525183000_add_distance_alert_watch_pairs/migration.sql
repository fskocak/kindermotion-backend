CREATE TABLE "distance_alert_watch_pairs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "classroom_id" UUID NOT NULL,
    "first_student_id" UUID NOT NULL,
    "second_student_id" UUID NOT NULL,
    "threshold_px" INTEGER NOT NULL DEFAULT 120,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "distance_alert_watch_pairs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "distance_alert_watch_pairs_classroom_id_key" ON "distance_alert_watch_pairs"("classroom_id");
CREATE INDEX "idx_distance_alert_watch_pairs_first_student_id" ON "distance_alert_watch_pairs"("first_student_id");
CREATE INDEX "idx_distance_alert_watch_pairs_second_student_id" ON "distance_alert_watch_pairs"("second_student_id");
CREATE INDEX "idx_distance_alert_watch_pairs_is_active" ON "distance_alert_watch_pairs"("is_active");

ALTER TABLE "distance_alert_watch_pairs"
ADD CONSTRAINT "distance_alert_watch_pairs_classroom_id_fkey"
FOREIGN KEY ("classroom_id") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "distance_alert_watch_pairs"
ADD CONSTRAINT "distance_alert_watch_pairs_first_student_id_fkey"
FOREIGN KEY ("first_student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE "distance_alert_watch_pairs"
ADD CONSTRAINT "distance_alert_watch_pairs_second_student_id_fkey"
FOREIGN KEY ("second_student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
