import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
    log: ['query', 'info', 'warn', 'error'],
});

async function testConversationCreate() {
    try {
        console.log('Testing Prisma conversation creation...');
        console.log('Using tenant ID:', 'default-tenant');

        const conversation = await prisma.conversation.create({
            data: {
                tenantId: 'default-tenant',
                channelId: 'whatsapp',
                externalId: '5511999999999',
                status: 'ACTIVE',
            },
        });

        console.log('✅ Success! Conversation created:', conversation);
    } catch (error: any) {
        console.error('❌ Error:', error.message);
        console.error('Full error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

testConversationCreate();
