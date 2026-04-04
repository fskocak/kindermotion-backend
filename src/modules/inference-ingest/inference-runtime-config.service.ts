import { Injectable } from '@nestjs/common';
import { MonitoringConfigsService } from '../../monitoring-configs/monitoring-configs.service';
import type { InferenceRuntimeConfig } from './interfaces/runtime-config.interface';
import { InferenceSourceBindingService } from './inference-source-binding.service';

@Injectable()
export class InferenceRuntimeConfigService {
  constructor(
    private readonly inferenceSourceBindingService: InferenceSourceBindingService,
    private readonly monitoringConfigsService: MonitoringConfigsService,
  ) {}

  async getRuntimeConfigBySourceKey(
    sourceKey: string,
  ): Promise<InferenceRuntimeConfig> {
    const binding = await this.inferenceSourceBindingService.getSourceBindingByKey(
      sourceKey,
    );
    const monitoringConfig =
      await this.monitoringConfigsService.getMonitoringConfigByClassroomId(
        binding.classroomId,
      );

    return {
      ...binding,
      monitoringConfig,
    };
  }
}
