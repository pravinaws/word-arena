import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config();

import { NestFactory } from '@nestjs/core';
import { Logger, RequestMethod } from '@nestjs/common';
import * as express from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: (origin, callback) => {
      // Allow same-origin, mobile apps, localhost, LAN (192.168.x.x / 10.x.x.x), or configured CORS_ORIGIN
      if (!origin) return callback(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i.test(origin)) {
        return callback(null, true);
      }
      if (!process.env.CORS_ORIGIN || process.env.CORS_ORIGIN === '*') {
        return callback(null, true);
      }
      const allowed = process.env.CORS_ORIGIN.split(',').map((s) => s.trim());
      return callback(null, allowed.includes(origin));
    },
    credentials: true,
  });

  // Security headers for API & game protection
  app.use((_req: any, res: any, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: 'health', method: RequestMethod.GET }],
  });

  // Serve built React Web & Android Simulator UI on the same production domain (e.g. https://zypword.com)
  const webDistDir = path.resolve(__dirname, '../../web/dist');
  if (fs.existsSync(webDistDir)) {
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.use(express.static(webDistDir));
    expressApp.get(/^(?!\/api\/|\/health|\/socket\.io).*/, (_req: any, res: any) => {
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
    Logger.log(`Serving ZypWord frontend from ${webDistDir}`, 'Bootstrap');
  }

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`ZypWord backend running on http://localhost:${port}`, 'Bootstrap');
  Logger.log(`Health check: http://localhost:${port}/health`, 'Bootstrap');
}

bootstrap();
