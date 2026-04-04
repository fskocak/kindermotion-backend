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
  access: TeacherAssetAccessView | null;
}
