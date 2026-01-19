import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';

async function testConfigSerice() {
    const app = await NestFactory.create(AppModule);
    const configService = app.get(ConfigService);

    console.log('Testing ConfigService...');
    console.log('tenant.defaultId:', configService.get<string>('tenant.defaultId'));
    console.log('DEFAULT_TENANT_ID env:', process.env.DEFAULT_TENANT_ID);

    await app.close();
}

testConfigSerice();
