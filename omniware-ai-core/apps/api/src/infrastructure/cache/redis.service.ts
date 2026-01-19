import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService extends Redis implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);

    constructor(configService: ConfigService) {
        const host = configService.get<string>('redis.host') || 'localhost';
        const port = configService.get<number>('redis.port') || 6379;
        const password = configService.get<string>('redis.password');
        const db = configService.get<number>('redis.db') || 0;

        super({
            host,
            port,
            password,
            db,
            retryStrategy(times) {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
            maxRetriesPerRequest: 3,
        });
    }

    async onModuleInit() {
        this.on('connect', () => {
            this.logger.log('✅ Redis connected');
        });

        this.on('ready', () => {
            this.logger.log('Redis ready to accept commands');
        });

        this.on('error', (err: any) => {
            this.logger.error(`Redis error: ${err?.message || 'Unknown error'}`);
        });

        this.on('reconnecting', () => {
            this.logger.warn('Redis reconnecting...');
        });
    }

    async onModuleDestroy() {
        await this.quit();
        this.logger.log('Redis disconnected');
    }
}
