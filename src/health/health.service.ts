import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prismaService: PrismaService) {}

  async getStatus() {
    const database = await this.prismaService.checkConnection();
    const isHealthy = database.status === 'up';

    return {
      status: isHealthy ? 'ok' : 'error',
      timestamp: new Date().toISOString(),
      uptime: Number(process.uptime().toFixed(2)),
      services: {
        database,
      },
    };
  }
}
