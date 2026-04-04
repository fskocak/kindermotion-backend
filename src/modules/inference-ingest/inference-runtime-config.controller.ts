import { Controller, Get, Param } from '@nestjs/common';
import type { InferenceRuntimeConfig } from './interfaces/runtime-config.interface';
import { InferenceRuntimeConfigService } from './inference-runtime-config.service';

@Controller('internal/inference/runtime-config')
export class InferenceRuntimeConfigController {
  constructor(
    private readonly inferenceRuntimeConfigService: InferenceRuntimeConfigService,
  ) {}

  @Get(':sourceKey')
  getRuntimeConfig(
    @Param('sourceKey') sourceKey: string,
  ): Promise<InferenceRuntimeConfig> {
    return this.inferenceRuntimeConfigService.getRuntimeConfigBySourceKey(
      sourceKey,
    );
  }
}
