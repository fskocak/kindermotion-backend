import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { TeachersService } from './teachers.service';

describe('TeachersService', () => {
  let service: TeachersService;
  let prismaService: {
    teachers: {
      findMany: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaService = {
      teachers: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeachersService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<TeachersService>(TeachersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('searches teacher names with Turkish case variants', async () => {
    prismaService.teachers.findMany.mockResolvedValue([
      {
        id: 'teacher-1',
        email: 'eren@kindermotion.com',
        full_name: 'İlayda Eren',
        created_at: new Date('2026-05-12T20:44:00.000Z'),
      },
    ]);
    prismaService.teachers.count.mockResolvedValue(1);

    await service.listTeachers({
      page: 1,
      limit: 10,
      search: 'ilayda',
    });

    expect(prismaService.teachers.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            {
              full_name: {
                contains: 'İLAYDA',
                mode: 'insensitive',
              },
            },
          ]),
        }),
      }),
    );
  });
});
