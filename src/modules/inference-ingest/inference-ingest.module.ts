import { Module } from '@nestjs/common';
import { ClassesModule } from '../../classes/classes.module';
import { MonitoringConfigsModule } from '../../monitoring-configs/monitoring-configs.module';
import { DistanceAlertHandlerService } from './distance-alert-handler.service';
import { InferenceIngestController } from './inference-ingest.controller';
import { InferenceRuntimeConfigController } from './inference-runtime-config.controller';
import { InferenceRuntimeConfigService } from './inference-runtime-config.service';
import { InferenceSourceBindingController } from './inference-source-binding.controller';
import { InferenceSourceBindingService } from './inference-source-binding.service';
import { InferenceIngestService } from './inference-ingest.service';
import { RecordingCompletedHandlerService } from './recording-completed-handler.service';
import { SchemaRegistryService } from './schema-registry.service';
import { SemanticValidationService } from './semantic-validation.service';
import { SnapshotReadyHandlerService } from './snapshot-ready-handler.service';

@Module({
  imports: [ClassesModule, MonitoringConfigsModule],
  controllers: [
    InferenceIngestController,
    InferenceRuntimeConfigController,
    InferenceSourceBindingController,
  ],
  providers: [
    DistanceAlertHandlerService,
    InferenceIngestService,
    InferenceRuntimeConfigService,
    InferenceSourceBindingService,
    RecordingCompletedHandlerService,
    SchemaRegistryService,
    SemanticValidationService,
    SnapshotReadyHandlerService,
  ],
  exports: [
    InferenceIngestService,
    InferenceSourceBindingService,
    SchemaRegistryService,
  ],
})
export class InferenceIngestModule {}
