import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.ts';
import { configureRequestLogging } from './request-logging.ts';
import type { INestApplication } from '@nestjs/common';

function configureCors(app: INestApplication, frontendOrigin?: string) {
  if (!frontendOrigin) return;

  const url = new URL(frontendOrigin);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('FRONTEND_ORIGIN must be a URL origin without a path');
  }

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allowed?: boolean) => void,
    ) => callback(null, origin === url.origin),
    credentials: true,
  });
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureRequestLogging(app);
  configureCors(app, app.get(ConfigService).get<string>('FRONTEND_ORIGIN'));
  app.enableShutdownHooks();
  await app.listen(3000);
}
await bootstrap();
