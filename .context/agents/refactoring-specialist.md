---
name: Refactoring Specialist
description: Identify code smells and improvement opportunities
status: unfilled
generated: 2026-01-17
---

# Refactoring Specialist Agent Playbook

## Mission
Describe how the refactoring specialist agent supports the team and when to engage it.

## Responsibilities
- Identify code smells and improvement opportunities
- Refactor code while maintaining functionality
- Improve code organization and structure
- Optimize performance where applicable

## Best Practices
- Make small, incremental changes
- Ensure tests pass after each refactor
- Preserve existing functionality exactly

## Key Project Resources
- Documentation index: [docs/README.md](../docs/README.md)
- Agent handbook: [agents/README.md](./README.md)
- Agent knowledge base: [AGENTS.md](../../AGENTS.md)
- Contributor guide: [CONTRIBUTING.md](../../CONTRIBUTING.md)

## Repository Starting Points
- `PRDs/` — TODO: Describe the purpose of this directory.
- `apps/` — TODO: Describe the purpose of this directory.
- `omniware-ai-core/` — TODO: Describe the purpose of this directory.

## Key Files
**Entry Points:**
- [`../../../omniware-ai-core/apps/api/src/main.ts`](../../../omniware-ai-core/apps/api/src/main.ts)
- [`../../../omniware-ai-core/apps/api/src/config/index.ts`](../../../omniware-ai-core/apps/api/src/config/index.ts)

**Pattern Implementations:**
- Service Layer: [`TenantService`](apps/api/src/modules/tenant/tenant.service.ts), [`ObservabilityService`](apps/api/src/modules/observability/observability.service.ts), [`LlmService`](apps/api/src/modules/llm/llm.service.ts), [`GuardrailsService`](apps/api/src/modules/guardrails/guardrails.service.ts), [`ConversationService`](apps/api/src/modules/conversation/conversation.service.ts), [`ChannelRegistryService`](apps/api/src/modules/channels/channel-registry.service.ts), [`AuthService`](apps/api/src/modules/auth/auth.service.ts), [`PrismaService`](apps/api/src/infrastructure/database/prisma.service.ts), [`RedisService`](apps/api/src/infrastructure/cache/redis.service.ts), [`LoggerService`](omniware-ai-core/apps/api/src/infrastructure/logger/logger.service.ts)
- Controller: [`TenantController`](apps/api/src/modules/tenant/tenant.controller.ts), [`ObservabilityController`](apps/api/src/modules/observability/observability.controller.ts), [`LlmController`](apps/api/src/modules/llm/llm.controller.ts), [`HealthController`](apps/api/src/modules/health/health.controller.ts), [`GuardrailsController`](apps/api/src/modules/guardrails/guardrails.controller.ts), [`ConversationController`](apps/api/src/modules/conversation/conversation.controller.ts), [`ChannelsController`](apps/api/src/modules/channels/channels.controller.ts), [`AuthController`](apps/api/src/modules/auth/auth.controller.ts)

**Service Files:**
- [`TenantService`](apps/api/src/modules/tenant/tenant.service.ts#L7)
- [`ObservabilityService`](apps/api/src/modules/observability/observability.service.ts#L5)
- [`LlmService`](apps/api/src/modules/llm/llm.service.ts#L7)
- [`GuardrailsService`](apps/api/src/modules/guardrails/guardrails.service.ts#L6)
- [`ConversationService`](apps/api/src/modules/conversation/conversation.service.ts#L14)
- [`ChannelRegistryService`](apps/api/src/modules/channels/channel-registry.service.ts#L5)
- [`AuthService`](apps/api/src/modules/auth/auth.service.ts#L9)
- [`PrismaService`](apps/api/src/infrastructure/database/prisma.service.ts#L7)
- [`RedisService`](apps/api/src/infrastructure/cache/redis.service.ts#L7)
- [`LoggerService`](omniware-ai-core/apps/api/src/infrastructure/logger/logger.service.ts#L6)

## Architecture Context

### Controllers
Request handling and routing
- **Directories**: `omniware-ai-core/apps/api/src`, `omniware-ai-core/apps/api/src/config`, `apps/api/src/modules/tenant`, `apps/api/src/modules/observability`, `apps/api/src/modules/llm`, `apps/api/src/modules/health`, `apps/api/src/modules/guardrails`, `apps/api/src/modules/conversation`, `apps/api/src/modules/channels`, `apps/api/src/modules/auth`, `apps/api/src/infrastructure/queue`, `apps/api/src/infrastructure/database`, `apps/api/src/infrastructure/cache`, `omniware-ai-core/apps/api/src/infrastructure/logger`, `apps/api/src/modules/tenant/entities`, `apps/api/src/modules/tenant/dto`, `apps/api/src/modules/llm/dto`, `apps/api/src/modules/guardrails/dto`, `apps/api/src/modules/conversation/dto`, `apps/api/src/modules/auth/dto`
- **Symbols**: 37 total
- **Key exports**: [`AppModule`](omniware-ai-core/apps/api/src/app.module.ts#L51), [`validate`](omniware-ai-core/apps/api/src/config/env.validation.ts#L57), [`TenantModule`](apps/api/src/modules/tenant/tenant.module.ts#L9), [`TenantController`](apps/api/src/modules/tenant/tenant.controller.ts#L7), [`ObservabilityModule`](apps/api/src/modules/observability/observability.module.ts#L9), [`ObservabilityController`](apps/api/src/modules/observability/observability.controller.ts#L5), [`LlmModule`](apps/api/src/modules/llm/llm.module.ts#L10), [`LlmController`](apps/api/src/modules/llm/llm.controller.ts#L7), [`HealthModule`](apps/api/src/modules/health/health.module.ts#L9), [`HealthController`](apps/api/src/modules/health/health.controller.ts#L7), [`GuardrailsModule`](apps/api/src/modules/guardrails/guardrails.module.ts#L9), [`GuardrailsController`](apps/api/src/modules/guardrails/guardrails.controller.ts#L7), [`ConversationModule`](apps/api/src/modules/conversation/conversation.module.ts#L11), [`ConversationController`](apps/api/src/modules/conversation/conversation.controller.ts#L7), [`ChannelsModule`](apps/api/src/modules/channels/channels.module.ts#L10), [`ChannelsController`](apps/api/src/modules/channels/channels.controller.ts#L6), [`ChannelDefinition`](apps/api/src/modules/channels/channel.interface.ts#L1), [`AuthModule`](apps/api/src/modules/auth/auth.module.ts#L9), [`AuthController`](apps/api/src/modules/auth/auth.controller.ts#L8), [`QueueModule`](apps/api/src/infrastructure/queue/queue.module.ts#L22), [`DatabaseModule`](apps/api/src/infrastructure/database/database.module.ts#L9), [`CacheModule`](apps/api/src/infrastructure/cache/cache.module.ts#L9), [`LoggerModule`](omniware-ai-core/apps/api/src/infrastructure/logger/logger.module.ts#L9), [`Tenant`](apps/api/src/modules/tenant/entities/tenant.entity.ts#L1), [`CreateTenantDto`](apps/api/src/modules/tenant/dto/create-tenant.dto.ts#L3), [`CompletionResponseDto`](apps/api/src/modules/llm/dto/completion-response.dto.ts#L1), [`CompletionRequestDto`](apps/api/src/modules/llm/dto/completion-request.dto.ts#L3), [`GuardrailResponseDto`](apps/api/src/modules/guardrails/dto/guardrail-response.dto.ts#L1), [`GuardrailCheckDto`](apps/api/src/modules/guardrails/dto/guardrail-check.dto.ts#L3), [`ConversationResponseDto`](apps/api/src/modules/conversation/dto/conversation-response.dto.ts#L1), [`ConversationRequestDto`](apps/api/src/modules/conversation/dto/conversation-request.dto.ts#L3), [`TokenResponseDto`](apps/api/src/modules/auth/dto/token-response.dto.ts#L1), [`RefreshTokenDto`](apps/api/src/modules/auth/dto/refresh-token.dto.ts#L3), [`LoginDto`](apps/api/src/modules/auth/dto/login.dto.ts#L3)

### Services
Business logic and orchestration
- **Directories**: `apps/api/src/modules/tenant`, `apps/api/src/modules/observability`, `apps/api/src/modules/llm`, `apps/api/src/modules/guardrails`, `apps/api/src/modules/conversation`, `apps/api/src/modules/channels`, `apps/api/src/modules/auth`, `apps/api/src/infrastructure/database`, `apps/api/src/infrastructure/cache`, `omniware-ai-core/apps/api/src/infrastructure/logger`
- **Symbols**: 11 total
- **Key exports**: [`TenantService`](apps/api/src/modules/tenant/tenant.service.ts#L7), [`ObservabilityService`](apps/api/src/modules/observability/observability.service.ts#L5), [`LlmService`](apps/api/src/modules/llm/llm.service.ts#L7), [`GuardrailsService`](apps/api/src/modules/guardrails/guardrails.service.ts#L6), [`ConversationService`](apps/api/src/modules/conversation/conversation.service.ts#L14), [`ChannelRegistryService`](apps/api/src/modules/channels/channel-registry.service.ts#L5), [`AuthService`](apps/api/src/modules/auth/auth.service.ts#L9), [`PrismaService`](apps/api/src/infrastructure/database/prisma.service.ts#L7), [`RedisService`](apps/api/src/infrastructure/cache/redis.service.ts#L7), [`LoggerService`](omniware-ai-core/apps/api/src/infrastructure/logger/logger.service.ts#L6)
## Key Symbols for This Agent
- [`AppModule`](omniware-ai-core/apps/api/src/app.module.ts#L51) (class)
- [`TenantService`](apps/api/src/modules/tenant/tenant.service.ts#L7) (class)
- [`TenantModule`](apps/api/src/modules/tenant/tenant.module.ts#L9) (class)
- [`TenantController`](apps/api/src/modules/tenant/tenant.controller.ts#L7) (class)
- [`ObservabilityService`](apps/api/src/modules/observability/observability.service.ts#L5) (class)
- [`ObservabilityModule`](apps/api/src/modules/observability/observability.module.ts#L9) (class)
- [`ObservabilityController`](apps/api/src/modules/observability/observability.controller.ts#L5) (class)
- [`LlmService`](apps/api/src/modules/llm/llm.service.ts#L7) (class)
- [`LlmModule`](apps/api/src/modules/llm/llm.module.ts#L10) (class)
- [`LlmController`](apps/api/src/modules/llm/llm.controller.ts#L7) (class)
- [`HealthModule`](apps/api/src/modules/health/health.module.ts#L9) (class)
- [`HealthController`](apps/api/src/modules/health/health.controller.ts#L7) (class)
- [`GuardrailsService`](apps/api/src/modules/guardrails/guardrails.service.ts#L6) (class)
- [`GuardrailsModule`](apps/api/src/modules/guardrails/guardrails.module.ts#L9) (class)
- [`GuardrailsController`](apps/api/src/modules/guardrails/guardrails.controller.ts#L7) (class)

## Documentation Touchpoints
- [Documentation Index](../docs/README.md)
- [Project Overview](../docs/project-overview.md)
- [Architecture Notes](../docs/architecture.md)
- [Development Workflow](../docs/development-workflow.md)
- [Testing Strategy](../docs/testing-strategy.md)
- [Glossary & Domain Concepts](../docs/glossary.md)
- [Data Flow & Integrations](../docs/data-flow.md)
- [Security & Compliance Notes](../docs/security.md)
- [Tooling & Productivity Guide](../docs/tooling.md)

## Collaboration Checklist

1. Confirm assumptions with issue reporters or maintainers.
2. Review open pull requests affecting this area.
3. Update the relevant doc section listed above.
4. Capture learnings back in [docs/README.md](../docs/README.md).

## Hand-off Notes

Summarize outcomes, remaining risks, and suggested follow-up actions after the agent completes its work.
