import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PrismaService.name);

    async onModuleInit() {
        try {
            await this.$connect();
            this.logger.log('✅ Prisma connected to PostgreSQL');
        } catch (error: any) {
            this.logger.error(`❌ Failed to connect to database: ${error?.message}`, error?.stack);
            throw error;
        }
    }

    async onModuleDestroy() {
        await this.$disconnect();
        this.logger.log('Prisma disconnected from database');
    }

    // Helper method for clean shutdown
    async enableShutdownHooks(app: any) {
        this.$on('beforeExit' as never, async () => {
            await app.close();
        });
    }
}
