import { SchemaRegistryService } from './schema-registry.service';
import { INFERENCE_EVENT_TYPES } from './constants/inference-event-types.constant';
import { InferenceIngestError } from './errors/inference-ingest.error';

describe('SchemaRegistryService', () => {
  let service: SchemaRegistryService;

  beforeEach(() => {
    service = new SchemaRegistryService();
  });

  it('returns a validator for a supported event type', () => {
    const validator = service.getValidator(
      INFERENCE_EVENT_TYPES.cameraHealthChanged,
      'v1',
    );

    expect(typeof validator).toBe('function');
  });

  it('throws for an unsupported event type', () => {
    expect(() => service.getValidator('unsupported.event', 'v1')).toThrow(
      InferenceIngestError,
    );
  });
});
