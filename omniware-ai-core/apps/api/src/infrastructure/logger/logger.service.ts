import { Injectable, LoggerService as NestLoggerService, Scope } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import pino, { Logger } from 'pino';

@Injectable({ scope: Scope.TRANSIENT })
export class LoggerService implements NestLoggerService {
  private logger: Logger;
  private context?: string;

  constructor(private configService: ConfigService) {
    const isDev = this.configService.get('NODE_ENV') !== 'production';
    const logLevel = this.configService.get('observability.logLevel', 'info');

    this.logger = pino({
      level: logLevel,
      transport: isDev
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
      base: {
        service: 'omniware-api',
        version: this.configService.get('app.version', '0.1.0'),
      },
    });
  }

  setContext(context: string) {
    this.context = context;
  }

  log(message: string, context?: string, ...optionalParams: unknown[]) {
    this.logger.info(
      {
        context: context || this.context,
        ...this.extractMetadata(optionalParams),
      },
      message,
    );
  }

  error(message: string, trace?: string, context?: string, ...optionalParams: unknown[]) {
    this.logger.error(
      {
        context: context || this.context,
        trace,
        ...this.extractMetadata(optionalParams),
      },
      message,
    );
  }

  warn(message: string, context?: string, ...optionalParams: unknown[]) {
    this.logger.warn(
      {
        context: context || this.context,
        ...this.extractMetadata(optionalParams),
      },
      message,
    );
  }

  debug(message: string, context?: string, ...optionalParams: unknown[]) {
    this.logger.debug(
      {
        context: context || this.context,
        ...this.extractMetadata(optionalParams),
      },
      message,
    );
  }

  verbose(message: string, context?: string, ...optionalParams: unknown[]) {
    this.logger.trace(
      {
        context: context || this.context,
        ...this.extractMetadata(optionalParams),
      },
      message,
    );
  }

  // Structured logging for conversations
  logConversation(data: {
    conversationId: string;
    tenantId: string;
    channel: string;
    event: string;
    latencyMs?: number;
    tokenUsage?: { input: number; output: number };
    metadata?: Record<string, unknown>;
  }) {
    this.logger.info(
      {
        type: 'conversation',
        ...data,
      },
      `Conversation event: ${data.event}`,
    );
  }

  // Structured logging for LLM calls
  logLlmCall(data: {
    provider: string;
    model: string;
    latencyMs: number;
    tokenUsage: { input: number; output: number };
    cost?: number;
    success: boolean;
    error?: string;
  }) {
    this.logger.info(
      {
        type: 'llm_call',
        ...data,
      },
      `LLM call to ${data.provider}/${data.model}`,
    );
  }

  private extractMetadata(params: unknown[]): Record<string, unknown> {
    if (params.length === 0) return {};
    if (params.length === 1 && typeof params[0] === 'object') {
      return params[0] as Record<string, unknown>;
    }
    return { extra: params };
  }
}
