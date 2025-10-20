import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './modules/app.module';
import { json, urlencoded } from 'express';
import { join } from 'node:path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {});
  const config = app.get(ConfigService);
  // Enable CORS for API and static assets (HLS .m3u8/.ts)
  const WEB_ORIGIN =
    config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
  app.enableCors({
    origin: (origin, cb) => {
      // Allow same-origin and dev web origin
      if (!origin || origin === WEB_ORIGIN) return cb(null, true);
      // Allow localhost origins (useful in dev across ports)
      if (/^http:\/\/localhost:\d+$/.test(origin)) return cb(null, true);
      return cb(null, false);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Origin',
      'Range',
      'Accept',
      'Content-Type',
      'Authorization',
    ],
    exposedHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges'],
    credentials: false,
  });
  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ extended: true, limit: '50mb' }));
  // Serve video assets (thumbnails, HLS, etc.)
  app.useStaticAssets(join(process.cwd(), 'storage', 'videos'), {
    prefix: '/assets',
    setHeaders: (res) => {
      res.setHeader('Access-Control-Allow-Origin', WEB_ORIGIN);
      res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Origin,Range,Accept,Content-Type,Authorization'
      );
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Length,Content-Range,Accept-Ranges'
      );
    },
  });
  const port = Number(config.get<number>('PORT')) || 4000;
  // Swagger setup
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Video Content Platform API')
    .setDescription('API documentation for the VCP NestJS server')
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);
  await app.listen(port);
  console.log(`APIs running on http://localhost:${port}`);
  console.log(`Swagger docs: http://localhost:${port}/docs`);
}
bootstrap();
