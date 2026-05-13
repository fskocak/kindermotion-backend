import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ClassesService } from '../../classes/classes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInferenceSourceDto } from './dto/create-inference-source.dto';
import { GetInferenceSourcesQueryDto } from './dto/get-inference-sources-query.dto';
import { UpdateInferenceSourceDto } from './dto/update-inference-source.dto';
import type { InferenceIngestErrorDetail } from './errors/inference-ingest.error';
import type { InferenceSourceView } from './interfaces/inference-source.interface';
import type {
  InferenceSourceBinding,
  SourceBoundEventIdentity,
} from './interfaces/source-binding.interface';

type InferenceSourceRecord = {
  id: string;
  source_key: string;
  classroom_id: string;
  camera_id: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
};

@Injectable()
export class InferenceSourceBindingService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly classesService: ClassesService,
  ) {}

  async createInferenceSource(
    createInferenceSourceDto: CreateInferenceSourceDto,
  ): Promise<InferenceSourceView> {
    await this.classesService.getClassById(
      createInferenceSourceDto.classroomId,
    );

    try {
      const inferenceSource = await this.prismaService.inference_sources.create(
        {
          data: {
            source_key: createInferenceSourceDto.sourceKey,
            classroom_id: createInferenceSourceDto.classroomId,
            camera_id: createInferenceSourceDto.cameraId,
            is_active: createInferenceSourceDto.isActive,
          },
          select: this.inferenceSourceSelect,
        },
      );

      return this.mapInferenceSource(inferenceSource);
    } catch (error: unknown) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          'Inference source with this sourceKey already exists',
        );
      }

      throw error;
    }
  }

  async listInferenceSources(
    query: GetInferenceSourcesQueryDto,
  ): Promise<InferenceSourceView[]> {
    const inferenceSources =
      await this.prismaService.inference_sources.findMany({
        where: this.buildInferenceSourcesWhere(query),
        orderBy: {
          created_at: 'desc',
        },
        select: this.inferenceSourceSelect,
      });

    return inferenceSources.map((inferenceSource) =>
      this.mapInferenceSource(inferenceSource),
    );
  }

  async getInferenceSourceById(id: string): Promise<InferenceSourceView> {
    const inferenceSource =
      await this.prismaService.inference_sources.findUnique({
        where: {
          id,
        },
        select: this.inferenceSourceSelect,
      });

    if (!inferenceSource) {
      throw new NotFoundException('Inference source binding not found');
    }

    return this.mapInferenceSource(inferenceSource);
  }

  async updateInferenceSource(
    id: string,
    updateInferenceSourceDto: UpdateInferenceSourceDto,
  ): Promise<InferenceSourceView> {
    await this.getInferenceSourceById(id);

    if (updateInferenceSourceDto.classroomId !== undefined) {
      await this.classesService.getClassById(
        updateInferenceSourceDto.classroomId,
      );
    }

    const updatedInferenceSource =
      await this.prismaService.inference_sources.update({
        where: {
          id,
        },
        data: {
          ...(updateInferenceSourceDto.classroomId !== undefined
            ? { classroom_id: updateInferenceSourceDto.classroomId }
            : {}),
          ...(updateInferenceSourceDto.cameraId !== undefined
            ? { camera_id: updateInferenceSourceDto.cameraId }
            : {}),
          ...(updateInferenceSourceDto.isActive !== undefined
            ? { is_active: updateInferenceSourceDto.isActive }
            : {}),
        },
        select: this.inferenceSourceSelect,
      });

    return this.mapInferenceSource(updatedInferenceSource);
  }

  async getSourceBindingByKey(
    sourceKey: string,
  ): Promise<InferenceSourceBinding> {
    const binding = await this.prismaService.inference_sources.findUnique({
      where: {
        source_key: sourceKey,
      },
      select: this.inferenceSourceSelect,
    });

    if (!binding) {
      throw new NotFoundException('Inference source binding not found');
    }

    return this.mapBinding(binding);
  }

  async validateEventBinding(
    identity: SourceBoundEventIdentity,
  ): Promise<InferenceIngestErrorDetail[]> {
    const binding = await this.prismaService.inference_sources.findUnique({
      where: {
        source_key: identity.source,
      },
      select: this.inferenceSourceSelect,
    });

    if (!binding) {
      return [
        {
          path: '/source',
          message: `Unknown source binding: ${identity.source}`,
        },
      ];
    }

    const details: InferenceIngestErrorDetail[] = [];

    if (!binding.is_active) {
      details.push({
        path: '/source',
        message: `Source binding is inactive: ${identity.source}`,
      });
    }

    if (binding.classroom_id !== identity.classroomId) {
      details.push({
        path: '/classroomId',
        message: 'classroomId does not match source binding',
      });
    }

    if (binding.camera_id !== identity.cameraId) {
      details.push({
        path: '/cameraId',
        message: 'cameraId does not match source binding',
      });
    }

    return details;
  }

  private buildInferenceSourcesWhere(
    query: GetInferenceSourcesQueryDto,
  ): Prisma.inference_sourcesWhereInput {
    return {
      ...(query.isActive !== undefined ? { is_active: query.isActive } : {}),
      ...(query.sourceKey ? { source_key: query.sourceKey } : {}),
    };
  }

  private mapInferenceSource(
    inferenceSource: InferenceSourceRecord,
  ): InferenceSourceView {
    return {
      id: inferenceSource.id,
      sourceKey: inferenceSource.source_key,
      classroomId: inferenceSource.classroom_id,
      cameraId: inferenceSource.camera_id,
      isActive: inferenceSource.is_active,
      createdAt: inferenceSource.created_at,
      updatedAt: inferenceSource.updated_at,
    };
  }

  private mapBinding(binding: InferenceSourceRecord): InferenceSourceBinding {
    return {
      sourceKey: binding.source_key,
      classroomId: binding.classroom_id,
      cameraId: binding.camera_id,
      isActive: binding.is_active,
    };
  }

  private isUniqueConstraintError(error: unknown): error is { code: string } {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    );
  }

  private readonly inferenceSourceSelect = {
    id: true,
    source_key: true,
    classroom_id: true,
    camera_id: true,
    is_active: true,
    created_at: true,
    updated_at: true,
  } satisfies Prisma.inference_sourcesSelect;
}
