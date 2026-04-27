import { Test, TestingModule } from '@nestjs/testing';
import { HealthService } from './health.service';
import { PrismaService } from '../prisma/prisma.service';

describe('HealthService', () => {
  let service: HealthService;
  let prismaService: { checkConnection: jest.Mock };

  beforeEach(async () => {
    prismaService = {
      checkConnection: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  it('returns ok when database is reachable', async () => {
    prismaService.checkConnection.mockResolvedValue({ status: 'up' });

    await expect(service.getStatus()).resolves.toMatchObject({
      status: 'ok',
      services: {
        database: {
          status: 'up',
        },
      },
    });
  });

  it('returns error when database is unreachable', async () => {
    prismaService.checkConnection.mockResolvedValue({
      status: 'down',
      error: 'Database connection failed',
    });

    await expect(service.getStatus()).resolves.toMatchObject({
      status: 'error',
      services: {
        database: {
          status: 'down',
          error: 'Database connection failed',
        },
      },
    });
  });
});
