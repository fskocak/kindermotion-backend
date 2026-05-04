CREATE TABLE "ml_processing_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "recording_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "run_id" TEXT,
    "track_ids" JSONB,
    "error_message" TEXT,
    "processed_video_asset_id" UUID,
    "report_asset_id" UUID,
    "prediction_csv_asset_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ml_processing_jobs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ml_track_student_mappings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "job_id" UUID NOT NULL,
    "track_id" INTEGER NOT NULL,
    "student_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ml_track_student_mappings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ml_processing_jobs_recording_id_key" ON "ml_processing_jobs"("recording_id");
CREATE UNIQUE INDEX "ml_processing_jobs_processed_video_asset_id_key" ON "ml_processing_jobs"("processed_video_asset_id");
CREATE UNIQUE INDEX "ml_processing_jobs_report_asset_id_key" ON "ml_processing_jobs"("report_asset_id");
CREATE UNIQUE INDEX "ml_processing_jobs_prediction_csv_asset_id_key" ON "ml_processing_jobs"("prediction_csv_asset_id");
CREATE INDEX "idx_ml_processing_jobs_classroom_id" ON "ml_processing_jobs"("classroom_id");
CREATE INDEX "idx_ml_processing_jobs_created_at" ON "ml_processing_jobs"("created_at" DESC);
CREATE INDEX "idx_ml_processing_jobs_status" ON "ml_processing_jobs"("status");
CREATE UNIQUE INDEX "uq_ml_track_student_mappings_job_track" ON "ml_track_student_mappings"("job_id", "track_id");
CREATE UNIQUE INDEX "uq_ml_track_student_mappings_job_student" ON "ml_track_student_mappings"("job_id", "student_id");
CREATE INDEX "idx_ml_track_student_mappings_student_id" ON "ml_track_student_mappings"("student_id");

ALTER TABLE "ml_processing_jobs" ADD CONSTRAINT "ml_processing_jobs_recording_id_fkey" FOREIGN KEY ("recording_id") REFERENCES "video_recordings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ml_processing_jobs" ADD CONSTRAINT "ml_processing_jobs_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ml_processing_jobs" ADD CONSTRAINT "ml_processing_jobs_processed_video_asset_id_fkey" FOREIGN KEY ("processed_video_asset_id") REFERENCES "file_assets"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "ml_processing_jobs" ADD CONSTRAINT "ml_processing_jobs_report_asset_id_fkey" FOREIGN KEY ("report_asset_id") REFERENCES "file_assets"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "ml_processing_jobs" ADD CONSTRAINT "ml_processing_jobs_prediction_csv_asset_id_fkey" FOREIGN KEY ("prediction_csv_asset_id") REFERENCES "file_assets"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "ml_track_student_mappings" ADD CONSTRAINT "ml_track_student_mappings_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "ml_processing_jobs"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "ml_track_student_mappings" ADD CONSTRAINT "ml_track_student_mappings_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
