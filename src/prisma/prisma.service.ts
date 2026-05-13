import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(configService: ConfigService) {
    const connectionString = configService.getOrThrow<string>('DATABASE_URL');
    const schema =
      configService.get<string>('DATABASE_SCHEMA') ?? 'kindermotion';

    super({
      adapter: new PrismaPg({ connectionString }, { schema }),
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  async checkConnection() {
    try {
      await this.$queryRaw`SELECT 1`;

      return {
        status: 'up' as const,
      };
    } catch {
      return {
        status: 'down' as const,
        error: 'Database connection failed',
      };
    }
  }
}
