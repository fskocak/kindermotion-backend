import { Logger, type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { Express } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';

function configureTrustProxy(app: INestApplication, trustProxy: boolean) {
  const expressApp = app.getHttpAdapter().getInstance() as Express;
  expressApp.disable('x-powered-by');

  if (trustProxy) {
    expressApp.set('trust proxy', true);
  }
}

function configureCors(app: INestApplication, frontendOrigin: string) {
  const origins = frontendOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origins.length > 1 ? origins : origins[0],
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
}

function configureValidation(app: INestApplication, isProduction: boolean) {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      transform: true,
      disableErrorMessages: isProduction,
      stopAtFirstError: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      validationError: {
        target: false,
        value: false,
      },
    }),
  );
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  const logger = new Logger('Bootstrap');
  const configService = app.get(ConfigService);
  const port = configService.getOrThrow<number>('PORT');
  const frontendOrigin = configService.getOrThrow<string>('FRONTEND_ORIGIN');
  const trustProxy = configService.get<boolean>('TRUST_PROXY', false);
  const isProduction =
    configService.get<string>('NODE_ENV', 'development') === 'production';

  configureTrustProxy(app, trustProxy);
  app.use(
    helmet({
      crossOriginResourcePolicy: false,
    }),
  );
  configureCors(app, frontendOrigin);
  configureValidation(app, isProduction);
  app.enableShutdownHooks();

  await app.listen(port, '0.0.0.0');

  logger.log(`KinderMotion backend listening on port ${port}`);
  logger.log('Health check available at /health');
}

void bootstrap();
