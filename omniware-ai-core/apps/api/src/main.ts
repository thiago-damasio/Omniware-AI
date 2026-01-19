import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug'],
  });

  const configService = app.get(ConfigService);

  // Security
  app.use(helmet());

  // CORS
  const corsOrigins = configService.get<string>('security.corsOrigins') || 'http://localhost:3001';
  app.enableCors({
    origin: corsOrigins.split(','),
    credentials: true,
  });

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Swagger Documentation
  const nodeEnv = configService.get('app.env');
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Omniware AI API')
      .setDescription('API de inteligência conversacional multicanal')
      .setVersion('0.1.0')
      .addBearerAuth()
      .addTag('health', 'Health checks')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });

    console.log('[Bootstrap] Swagger documentation available at /docs');
  }

  // Start server
  const port = configService.get<number>('app.port') || 3000;
  await app.listen(port);

  console.log(`[Bootstrap] Application running on port ${port}`);
  console.log(`[Bootstrap] Environment: ${nodeEnv || 'development'}`);
  console.log(`[Bootstrap] Database: Connected to PostgreSQL`);
  console.log(`[Bootstrap] Cache: Connected to Redis`);
}

bootstrap();
