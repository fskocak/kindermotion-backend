CREATE TABLE "inference_sources" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source_key" TEXT NOT NULL,
    "classroom_id" UUID NOT NULL,
    "camera_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inference_sources_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "inference_sources_source_key_key" ON "inference_sources"("source_key");
CREATE INDEX "idx_inference_sources_camera_id" ON "inference_sources"("camera_id");
CREATE INDEX "idx_inference_sources_classroom_id" ON "inference_sources"("classroom_id");

ALTER TABLE "inference_sources"
ADD CONSTRAINT "inference_sources_classroom_id_fkey"
FOREIGN KEY ("classroom_id") REFERENCES "classes"("id")
ON DELETE CASCADE
ON UPDATE NO ACTION;
