import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'express';
import { AppModule } from './../src/app.module';
import { HealthController } from './../src/health/health.controller';
import { PrismaService } from './../src/prisma/prisma.service';

describe('HealthController wiring (e2e)', () => {
  let controller: HealthController;
  let prismaService: { checkConnection: jest.Mock };

  beforeEach(async () => {
    prismaService = {
      checkConnection: jest.fn().mockResolvedValue({ status: 'up' }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaService)
      .compile();

    controller = moduleFixture.get<HealthController>(HealthController);
  });

  it('/health wiring returns a healthy payload', async () => {
    const response = {
      status: jest.fn(),
    } as unknown as Response;

    await expect(controller.getHealth(response)).resolves.toMatchObject({
      status: 'ok',
      services: {
        database: {
          status: 'up',
        },
      },
    });

    expect(response.status).toHaveBeenCalledWith(200);
  });
});
