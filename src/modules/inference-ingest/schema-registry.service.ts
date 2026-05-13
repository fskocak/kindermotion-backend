import { Injectable } from '@nestjs/common';
import Ajv2020 from 'ajv/dist/2020';
import type { ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  INFERENCE_EVENT_SCHEMA_FILES,
  SUPPORTED_INFERENCE_EVENT_TYPES,
  type InferenceEventType,
} from './constants/inference-event-types.constant';
import { InferenceIngestError } from './errors/inference-ingest.error';

type JsonObject = Record<string, unknown>;

type SchemaDocument = JsonObject & {
  $id?: string;
};

@Injectable()
export class SchemaRegistryService {
  private readonly schemaBasePath = this.resolveSchemaBasePath();
  private readonly ajv = new Ajv2020({
    allErrors: true,
    allowUnionTypes: true,
    strict: true,
  });
  private readonly validators = new Map<InferenceEventType, ValidateFunction>();

  constructor() {
    addFormats(this.ajv);
    this.registerBaseSchemas();
    this.registerEventSchemas();
  }

  isSupportedEventType(value: string): value is InferenceEventType {
    return SUPPORTED_INFERENCE_EVENT_TYPES.includes(
      value as InferenceEventType,
    );
  }

  getValidator(
    eventType: string,
    eventVersion: string,
  ): ValidateFunction<unknown> {
    if (eventVersion !== 'v1') {
      throw InferenceIngestError.badRequest(
        `Unsupported eventVersion: ${eventVersion}`,
      );
    }

    if (!this.isSupportedEventType(eventType)) {
      throw InferenceIngestError.badRequest(
        `Unsupported eventType: ${eventType}`,
      );
    }

    const validator = this.validators.get(eventType);

    if (!validator) {
      throw InferenceIngestError.badRequest(
        `Schema validator not found for eventType: ${eventType}`,
      );
    }

    return validator;
  }

  private registerBaseSchemas() {
    const baseSchemaFiles = [
      'common.schema.json',
      'event-envelope.schema.json',
    ];

    for (const fileName of baseSchemaFiles) {
      const schema = this.readSchemaDocument(fileName);
      this.ajv.addSchema(schema);
    }
  }

  private registerEventSchemas() {
    for (const eventType of SUPPORTED_INFERENCE_EVENT_TYPES) {
      const schema = this.readSchemaDocument(
        INFERENCE_EVENT_SCHEMA_FILES[eventType],
      );
      const validator = this.ajv.compile(schema);
      this.validators.set(eventType, validator);
    }
  }

  private readSchemaDocument(fileName: string): SchemaDocument {
    const filePath = path.join(this.schemaBasePath, fileName);
    const fileContents = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(fileContents) as unknown;

    if (!this.isJsonObject(parsed)) {
      throw new Error(`Schema file must contain a JSON object: ${filePath}`);
    }

    return parsed;
  }

  private isJsonObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private resolveSchemaBasePath() {
    const candidatePaths = [
      path.resolve(process.cwd(), 'contracts/events/v1'),
      path.resolve(__dirname, '../../../contracts/events/v1'),
      path.resolve(__dirname, '../../../../contracts/events/v1'),
    ];

    for (const candidatePath of candidatePaths) {
      if (fs.existsSync(candidatePath)) {
        return candidatePath;
      }
    }

    throw new Error(
      `Inference event schema directory not found. Checked: ${candidatePaths.join(
        ', ',
      )}`,
    );
  }
}
