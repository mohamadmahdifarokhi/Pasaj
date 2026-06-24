import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { SanitizationPipe } from './utils/sanitization.pipe';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable cookie parser
  app.use(cookieParser());

  // Enable CORS for frontend
  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  });

  // Global sanitization pipe — runs BEFORE validation to strip XSS payloads
  app.useGlobalPipes(new SanitizationPipe());

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );

  // API prefix
  app.setGlobalPrefix('api');

  // Serve uploaded files statically at /api/uploads/
  const expressStatic = require('express').static;
  const fs = require('fs');
  const uploadDir = process.env.UPLOAD_DIR || '/app/uploads';
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  app.use('/api/uploads', expressStatic(uploadDir, { maxAge: '7d', immutable: true }));

  const port = process.env.PORT || 4000;
  await app.listen(port);

  console.log(`🚀 Backend server running on http://localhost:${port}`);
}

void bootstrap();
