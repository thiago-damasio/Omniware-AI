import { Injectable, Logger } from '@nestjs/common';
import { SessionService } from '../../session/session.service';
import { LLMService } from '../../llm/llm.service';
import { SkillRegistryService } from '../../skills/skill-registry.service';
import { SkillExecutorService } from '../../skills/skill-executor.service';
import { GuardrailsService } from '../../guardrails/guardrails.service';
import { KnowledgeService } from '../../knowledge/knowledge.service';


export interface NormalizedMessage {
    channelId: string;
    externalId: string; // phone number/user id
    content: string;
    contentType: 'TEXT';
}

@Injectable()
export class OrchestratorService {
    private readonly logger = new Logger(OrchestratorService.name);

    constructor(
        private sessionService: SessionService,
        private llmService: LLMService,
        private skillRegistry: SkillRegistryService,
        private skillExecutor: SkillExecutorService,
        private guardrails: GuardrailsService,
        private knowledge: KnowledgeService,
    ) { }

    async processInboundMessage(message: NormalizedMessage): Promise<string> {
        const startTime = Date.now();

        try {
            this.logger.log(`Processing inbound message from ${message.channelId}:${message.externalId}`);

            // 0. Guardrails: Inbound safety check
            const safetyCheck = await this.guardrails.processInbound(message.content);
            if (!safetyCheck.safe) {
                this.logger.warn(`Message blocked by guardrails: ${safetyCheck.reason}`);
                return 'Desculpe, sua mensagem contém conteúdo que não podemos processar.';
            }

            // 1. Get or create session
            const session = await this.sessionService.findOrCreateConversation(
                message.channelId,
                message.externalId,
            );

            this.logger.debug(`Session ID: ${session.id}`);

            // 2. Save inbound message
            await this.sessionService.saveMessage({
                conversationId: session.id,
                direction: 'INBOUND',
                content: message.content,
            });

            // 3. Get conversation history (last 5 messages for context)
            const history = await this.sessionService.getRecentMessages(session.id, 5);

            // 4. Get available skills for this tenant
            const skills = await this.skillRegistry.getActiveSkills(session.tenantId);
            const tools = skills.map((skill: any) => ({
                type: 'function',
                function: {
                    name: skill.name,
                    description: skill.description,
                    parameters: (skill.config as any)?.parametersSchema || {
                        type: 'object',
                        properties: {},
                        required: [],
                    },
                },
            }));

            // Add built-in knowledge search tool
            tools.push({
                type: 'function',
                function: {
                    name: 'search_knowledge',
                    description: 'Search the internal knowledge base for company specific information, policies, or technical documentation.',
                    parameters: {
                        type: 'object',
                        properties: {
                            query: {
                                type: 'string',
                                description: 'The search query or keyword',
                            },
                        },
                        required: ['query'],
                    },
                },
            } as any);

            // 5. Generate AI response (might include tool calls)
            let llmResponse = await this.llmService.generateResponse(
                history,
                message.content,
                tools.length > 0 ? tools : undefined,
            );

            // 6. Handle tool calls if any
            if (llmResponse.toolCalls && llmResponse.toolCalls.length > 0) {
                this.logger.log(`LLM requested ${llmResponse.toolCalls.length} tool calls`);

                for (const toolCall of llmResponse.toolCalls) {
                    const skillName = toolCall.function.name;
                    const skillArgs = JSON.parse(toolCall.function.arguments);

                    let result: any;

                    if (skillName === 'search_knowledge') {
                        this.logger.log(`Executing built-in search_knowledge: ${skillArgs.query}`);
                        result = await this.knowledge.search({
                            tenantId: session.tenantId,
                            query: skillArgs.query,
                        });
                    } else {
                        const skill = skills.find(s => s.name === skillName);
                        if (skill) {
                            result = await this.skillExecutor.executeSkill(skill, skillArgs);
                        }
                    }

                    if (result !== undefined) {
                        // Second call to LLM to summarize results
                        const updatedHistory = [
                            ...history,
                            { role: 'user', content: message.content } as any,
                            { role: 'assistant', content: null, tool_calls: [toolCall] } as any,
                            { role: 'tool', tool_call_id: toolCall.id, name: skillName, content: JSON.stringify(result) } as any
                        ];

                        llmResponse = await this.llmService.generateResponse(
                            updatedHistory,
                            'Resuma o resultado acima para o usuário em português de forma concisa.',
                            undefined
                        );
                    }
                }

            }

            // 7. Guardrails: Outbound PII masking
            const maskedContent = await this.guardrails.processOutbound(llmResponse.content);

            // 8. Save outbound message
            await this.sessionService.saveMessage({
                conversationId: session.id,
                direction: 'OUTBOUND',
                content: maskedContent,
                metadata: {
                    tokensIn: llmResponse.tokensIn,
                    tokensOut: llmResponse.tokensOut,
                    model: llmResponse.model,
                },
            });

            const latency = Date.now() - startTime;
            this.logger.log(`Message processed successfully in ${latency}ms`);

            return maskedContent;
        } catch (error: any) {
            this.logger.error('Critical error in Orchestrator', error.stack);

            // Fallback response to the user
            return 'Desculpe, estou com dificuldades técnicas no momento. Por favor, tente novamente em alguns instantes.';
        }
    }
}
