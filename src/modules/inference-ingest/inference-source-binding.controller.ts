import { Controller, Get, Param } from '@nestjs/common';
import type { InferenceSourceBinding } from './interfaces/source-binding.interface';
import { InferenceSourceBindingService } from './inference-source-binding.service';

@Controller('internal/inference/source-binding')
export class InferenceSourceBindingController {
  constructor(
    private readonly inferenceSourceBindingService: InferenceSourceBindingService,
  ) {}

  @Get(':sourceKey')
  getSourceBinding(
    @Param('sourceKey') sourceKey: string,
  ): Promise<InferenceSourceBinding> {
    return this.inferenceSourceBindingService.getSourceBindingByKey(sourceKey);
  }
}
