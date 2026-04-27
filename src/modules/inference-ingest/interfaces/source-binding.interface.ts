export interface InferenceSourceBinding {
  sourceKey: string;
  classroomId: string;
  cameraId: string;
  isActive: boolean;
}

export interface SourceBoundEventIdentity {
  source: string;
  classroomId: string;
  cameraId: string;
}
