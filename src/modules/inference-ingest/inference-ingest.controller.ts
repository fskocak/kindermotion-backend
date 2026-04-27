import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import type { IngestResult } from './interfaces/ingest-result.interface';
import { InferenceIngestService } from './inference-ingest.service';

@Controller('internal/inference/events')
export class InferenceIngestController {
  constructor(
    private readonly inferenceIngestService: InferenceIngestService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async ingestEvent(@Body() body: unknown): Promise<IngestResult> {
    return this.inferenceIngestService.ingestEvent(body);
  }
}
