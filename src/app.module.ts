import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import * as Joi from 'joi';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { TeacherModule } from './teacher/teacher.module';
import { ClassesModule } from './classes/classes.module';
import { InferenceIngestModule } from './modules/inference-ingest/inference-ingest.module';
import { StudentsModule } from './students/students.module';
import { TeachersModule } from './teachers/teachers.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),
        DATABASE_URL: Joi.string().required(),
        PORT: Joi.number().port().default(3001),
        FRONTEND_ORIGIN: Joi.string().default('http://localhost:3000'),
        TRUST_PROXY: Joi.boolean().default(false),
        THROTTLE_TTL_MS: Joi.number().integer().min(1000).default(60_000),
        THROTTLE_LIMIT: Joi.number().integer().min(1).default(100),
        THROTTLE_BLOCK_DURATION_MS: Joi.number()
          .integer()
          .min(1000)
          .default(60_000),
        ACCESS_TOKEN_SECRET: Joi.string().min(32).required(),
        ACCESS_TOKEN_TTL: Joi.string().default('15m'),
        BCRYPT_SALT_ROUNDS: Joi.number().integer().min(10).max(14).default(12),
        AWS_REGION: Joi.string().optional(),
        AWS_ACCESS_KEY_ID: Joi.string().optional(),
        AWS_SECRET_ACCESS_KEY: Joi.string().optional(),
        AWS_SESSION_TOKEN: Joi.string().optional(),
        AWS_S3_ENDPOINT_URL: Joi.string().uri().optional(),
        AWS_S3_PUBLIC_ENDPOINT_URL: Joi.string().uri().optional(),
        AWS_S3_FORCE_PATH_STYLE: Joi.boolean().default(false),
        AWS_S3_PRESIGN_TTL_SECONDS: Joi.number()
          .integer()
          .min(60)
          .max(3600)
          .default(300),
        LOCAL_ASSET_BASE_URL: Joi.string().uri().optional(),
        TRAINING_SERVICE_BASE_URL: Joi.string()
          .uri()
          .default('http://localhost:8001'),
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        errorMessage: 'Too many requests, please try again later.',
        setHeaders: true,
        throttlers: [
          {
            name: 'default',
            ttl: configService.getOrThrow<number>('THROTTLE_TTL_MS'),
            limit: configService.getOrThrow<number>('THROTTLE_LIMIT'),
            blockDuration: configService.getOrThrow<number>(
              'THROTTLE_BLOCK_DURATION_MS',
            ),
          },
        ],
      }),
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    AdminModule,
    TeacherModule,
    ClassesModule,
    InferenceIngestModule,
    StudentsModule,
    TeachersModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
