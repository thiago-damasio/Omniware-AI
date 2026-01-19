import { Injectable } from '@nestjs/common';
import { Message } from '@prisma/client';

@Injectable()
export class PromptEngineService {
    private readonly SYSTEM_PROMPT = `Você é um assistente virtual inteligente e prestativo.
Seu objetivo é ajudar usuários de forma clara, amigável e eficiente.

Regras:
- Seja conciso e direto
- Use linguagem natural e amigável
- Se não souber algo, admita honestamente
- Evite respostas longas demais para WhatsApp
- Limite suas respostas a 2-3 parágrafos quando possível`;

    buildPrompt(history: Message[], newMessage: string) {
        const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
            { role: 'system', content: this.SYSTEM_PROMPT },
        ];

        // Adicionar últimas 5 mensagens como contexto
        const recentHistory = history.slice(-5);
        for (const msg of recentHistory) {
            messages.push({
                role: msg.direction === 'INBOUND' ? 'user' : 'assistant',
                content: msg.content,
            });
        }

        // Adicionar nova mensagem
        messages.push({
            role: 'user',
            content: newMessage,
        });

        return messages;
    }
}
