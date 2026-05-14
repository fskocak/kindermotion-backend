import type { TeacherAssetAccessView } from './teacher-asset-access-view.interface';

export interface TeacherRecordingAssetView {
  id: string;
  assetType: string;
  status: string;
  contentType: string | null;
}

export interface TeacherSnapshotView {
  id: string;
  status: string;
  capturedAt: Date;
  createdAt: Date;
  asset: TeacherRecordingAssetView;
  access: TeacherAssetAccessView | null;
}

export interface TeacherMlTrackMappingView {
  id: string;
  trackId: number;
  studentId: string;
}

export interface TeacherMlProcessingJobView {
  id: string;
  status: string;
  runId: string | null;
  trackIds: number[];
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
  processedVideoAsset: TeacherRecordingAssetView | null;
  reportAsset: TeacherRecordingAssetView | null;
  predictionCsvAsset: TeacherRecordingAssetView | null;
  mappings: TeacherMlTrackMappingView[];
}

export interface TeacherRecordingView {
  id: string;
  classroomId: string;
  cameraId: string;
  status: string;
  startedAt: Date;
  endedAt: Date;
  durationMs: number | null;
  createdAt: Date;
  updatedAt: Date;
  assetStatus: string;
  asset: TeacherRecordingAssetView;
  snapshot: TeacherSnapshotView | null;
  mlJob: TeacherMlProcessingJobView | null;
  access: TeacherAssetAccessView | null;
}
