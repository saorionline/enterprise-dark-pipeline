// ============================================================
// Entry Point
// Boots NestJS with ValidationPipe enforcing DTO contracts,
// CORS scoped to the React visualizer, and graceful shutdown.
// ============================================================

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  app.enableCors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' });

  // Reject any payload field not declared in the DTO — no extra surface area
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Graceful shutdown: drain in-flight pipeline workers before exiting
  app.enableShutdownHooks();

  const port = process.env.PORT || 3001;
  await app.listen(port);
  logger.log(`Pipeline engine running at http://localhost:${port}`);
}

bootstrap();
