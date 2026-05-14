import { ConflictException, NotFoundException } from '@nestjs/common';
import { CreateInferenceSourceDto } from './dto/create-inference-source.dto';
import { GetInferenceSourcesQueryDto } from './dto/get-inference-sources-query.dto';
import { UpdateInferenceSourceDto } from './dto/update-inference-source.dto';
import { InferenceSourceBindingService } from './inference-source-binding.service';

describe('InferenceSourceBindingService', () => {
  let prismaService: {
    inference_sources: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let classesService: {
    getClassById: jest.Mock;
  };
  let service: InferenceSourceBindingService;

  beforeEach(() => {
    prismaService = {
      inference_sources: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    classesService = {
      getClassById: jest.fn(),
    };
    service = new InferenceSourceBindingService(
      prismaService as never,
      classesService as never,
    );
  });

  it('creates an inference source for a valid classroom', async () => {
    const dto: CreateInferenceSourceDto = {
      sourceKey: 'training-service.stub',
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      isActive: true,
    };

    classesService.getClassById.mockResolvedValue({ id: dto.classroomId });
    prismaService.inference_sources.create.mockResolvedValue({
      id: 'source-1',
      source_key: dto.sourceKey,
      classroom_id: dto.classroomId,
      camera_id: dto.cameraId,
      is_active: true,
      created_at: new Date('2026-04-04T15:00:00.000Z'),
      updated_at: new Date('2026-04-04T15:00:00.000Z'),
    });

    await expect(service.createInferenceSource(dto)).resolves.toMatchObject({
      id: 'source-1',
      sourceKey: dto.sourceKey,
      classroomId: dto.classroomId,
      cameraId: dto.cameraId,
      isActive: true,
    });
  });

  it('rejects duplicate source keys with a controlled conflict', async () => {
    const dto: CreateInferenceSourceDto = {
      sourceKey: 'training-service.stub',
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      isActive: true,
    };

    classesService.getClassById.mockResolvedValue({ id: dto.classroomId });
    prismaService.inference_sources.create.mockRejectedValue({ code: 'P2002' });

    await expect(service.createInferenceSource(dto)).rejects.toThrow(
      new ConflictException(
        'Inference source with this sourceKey already exists',
      ),
    );
  });

  it('lists inference sources with optional filters', async () => {
    const query: GetInferenceSourcesQueryDto = {
      isActive: true,
      sourceKey: 'training-service.stub',
    };

    prismaService.inference_sources.findMany.mockResolvedValue([
      {
        id: 'source-1',
        source_key: 'training-service.stub',
        classroom_id: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
        camera_id: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
        is_active: true,
        created_at: new Date('2026-04-04T15:00:00.000Z'),
        updated_at: new Date('2026-04-04T15:05:00.000Z'),
      },
    ]);

    await expect(service.listInferenceSources(query)).resolves.toHaveLength(1);
    expect(prismaService.inference_sources.findMany).toHaveBeenCalledWith({
      where: {
        is_active: true,
        source_key: 'training-service.stub',
      },
      orderBy: {
        created_at: 'desc',
      },
      select: expect.any(Object),
    });
  });

  it('updates an inference source and returns the updated binding fields', async () => {
    const updateDto: UpdateInferenceSourceDto = {
      classroomId: '0d3e9d8e-7b8b-493f-a614-3619547927fa',
      cameraId: '2465eff2-167e-480c-8fec-3ef0aaf51da7',
      isActive: false,
    };

    prismaService.inference_sources.findUnique.mockResolvedValueOnce({
      id: 'source-1',
      source_key: 'training-service.stub',
      classroom_id: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      camera_id: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      is_active: true,
      created_at: new Date('2026-04-04T15:00:00.000Z'),
      updated_at: new Date('2026-04-04T15:00:00.000Z'),
    });
    classesService.getClassById.mockResolvedValue({
      id: updateDto.classroomId,
    });
    prismaService.inference_sources.update.mockResolvedValue({
      id: 'source-1',
      source_key: 'training-service.stub',
      classroom_id: updateDto.classroomId,
      camera_id: updateDto.cameraId,
      is_active: false,
      created_at: new Date('2026-04-04T15:00:00.000Z'),
      updated_at: new Date('2026-04-04T15:10:00.000Z'),
    });

    await expect(
      service.updateInferenceSource('source-1', updateDto),
    ).resolves.toMatchObject({
      id: 'source-1',
      classroomId: updateDto.classroomId,
      cameraId: updateDto.cameraId,
      isActive: false,
      updatedAt: new Date('2026-04-04T15:10:00.000Z'),
    });
  });

  it('fails with not found for invalid classroom ids', async () => {
    const dto: CreateInferenceSourceDto = {
      sourceKey: 'training-service.stub',
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      isActive: true,
    };

    classesService.getClassById.mockRejectedValue(
      new NotFoundException('Class not found'),
    );

    await expect(service.createInferenceSource(dto)).rejects.toThrow(
      new NotFoundException('Class not found'),
    );
  });

  it('returns a binding for a valid source key', async () => {
    prismaService.inference_sources.findUnique.mockResolvedValue({
      id: 'source-1',
      source_key: 'training-service.stub',
      classroom_id: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      camera_id: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      is_active: true,
      created_at: new Date('2026-04-04T15:00:00.000Z'),
      updated_at: new Date('2026-04-04T15:00:00.000Z'),
    });

    await expect(
      service.getSourceBindingByKey('training-service.stub'),
    ).resolves.toEqual({
      sourceKey: 'training-service.stub',
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      isActive: true,
    });
  });

  it('throws not found for an unknown source key', async () => {
    prismaService.inference_sources.findUnique.mockResolvedValue(null);

    await expect(
      service.getSourceBindingByKey('missing-source'),
    ).rejects.toThrow(
      new NotFoundException('Inference source binding not found'),
    );
  });

  it('returns inactive bindings without failing the lookup endpoint path', async () => {
    prismaService.inference_sources.findUnique.mockResolvedValue({
      id: 'source-1',
      source_key: 'training-service.stub',
      classroom_id: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      camera_id: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      is_active: false,
      created_at: new Date('2026-04-04T15:00:00.000Z'),
      updated_at: new Date('2026-04-04T15:00:00.000Z'),
    });

    await expect(
      service.getSourceBindingByKey('training-service.stub'),
    ).resolves.toEqual({
      sourceKey: 'training-service.stub',
      classroomId: '7a4d4eb4-bc13-4c39-a1dc-e4ab62b91c21',
      cameraId: '9f6e28fb-bf2d-4e87-a28a-fbdbba0f7b11',
      isActive: false,
    });
  });
});
