import type { MonitoringConfigView } from '../../../monitoring-configs/interfaces/monitoring-config.interface';

export interface InferenceRuntimeConfig {
  sourceKey: string;
  cameraId: string;
  classroomId: string;
  isActive: boolean;
  monitoringConfig: MonitoringConfigView;
}
