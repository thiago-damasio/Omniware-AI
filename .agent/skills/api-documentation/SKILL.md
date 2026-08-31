---
name: api-documentation
description: Gera e mantém documentação de API com Swagger/OpenAPI. Use quando criar endpoints, documentar APIs, ou garantir que a documentação está atualizada.
---

# API Documentation - Omniware AI

## Quando Usar
- Criando novos endpoints
- Documentando APIs existentes
- Revisando documentação
- Gerando SDKs/clients

## Setup Swagger

O projeto usa `@nestjs/swagger` para documentação automática.

### Configuração (main.ts)

```typescript
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const config = new DocumentBuilder()
  .setTitle('Omniware AI API')
  .setDescription('API de IA Conversacional Multi-Canal')
  .setVersion('1.0')
  .addBearerAuth()
  .addTag('auth', 'Autenticação e autorização')
  .addTag('conversations', 'Gerenciamento de conversas')
  .addTag('channels', 'Canais de comunicação')
  .addTag('skills', 'Skills e integrações')
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('docs', app, document);
```

**Acesso**: `http://localhost:3000/docs`

## Decorators de Documentação

### Controller

```typescript
import { ApiTags, ApiBearerAuth, ApiExtraModels } from '@nestjs/swagger';

@ApiTags('conversations')
@ApiBearerAuth()
@ApiExtraModels(ConversationResponseDto, MessageResponseDto)
@Controller('conversations')
export class ConversationController {
  // ...
}
```

### Endpoints

```typescript
import {
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';

@Get(':id')
@ApiOperation({
  summary: 'Get conversation by ID',
  description: 'Retrieves a conversation with its messages and metadata.',
})
@ApiParam({
  name: 'id',
  description: 'Conversation UUID',
  example: '123e4567-e89b-12d3-a456-426614174000',
})
@ApiQuery({
  name: 'includeMessages',
  required: false,
  type: Boolean,
  description: 'Include message history',
})
@ApiResponse({
  status: 200,
  description: 'Conversation found',
  type: ConversationResponseDto,
})
@ApiResponse({
  status: 404,
  description: 'Conversation not found',
})
async findOne(
  @Param('id') id: string,
  @Query('includeMessages') includeMessages?: boolean,
): Promise<ConversationResponseDto> {
  return this.conversationService.findOne(id, includeMessages);
}

@Post()
@ApiOperation({ summary: 'Create new conversation' })
@ApiBody({ type: CreateConversationDto })
@ApiResponse({
  status: 201,
  description: 'Conversation created successfully',
  type: ConversationResponseDto,
})
@ApiResponse({
  status: 400,
  description: 'Invalid input data',
})
async create(
  @Body() dto: CreateConversationDto,
): Promise<ConversationResponseDto> {
  return this.conversationService.create(dto);
}
```

### DTOs

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConversationDto {
  @ApiProperty({
    description: 'External user identifier from channel',
    example: '5511999999999',
  })
  @IsString()
  @IsNotEmpty()
  externalUserId: string;

  @ApiProperty({
    description: 'Channel type',
    enum: ChannelType,
    example: ChannelType.WHATSAPP,
  })
  @IsEnum(ChannelType)
  channel: ChannelType;

  @ApiPropertyOptional({
    description: 'Initial context metadata',
    example: { source: 'website', campaign: 'summer2024' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class ConversationResponseDto {
  @ApiProperty({
    description: 'Conversation unique identifier',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  id: string;

  @ApiProperty({
    description: 'Conversation status',
    enum: ConversationStatus,
  })
  status: ConversationStatus;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-01-15T10:30:00Z',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    description: 'List of messages',
    type: [MessageResponseDto],
  })
  messages?: MessageResponseDto[];
}
```

### Enums

```typescript
export enum ChannelType {
  WHATSAPP = 'whatsapp',
  WEBCHAT = 'webchat',
  INSTAGRAM = 'instagram',
}

// Documentar enum separadamente se necessário
@ApiExtraModels()
export class ChannelTypeDoc {
  @ApiProperty({
    enum: ChannelType,
    description: 'Supported communication channels',
    examples: {
      whatsapp: { value: 'whatsapp', description: 'WhatsApp Business API' },
      webchat: { value: 'webchat', description: 'Web chat widget' },
      instagram: { value: 'instagram', description: 'Instagram Direct' },
    },
  })
  type: ChannelType;
}
```

### Pagination

```typescript
export class PaginatedResponseDto<T> {
  @ApiProperty({ description: 'Array of items' })
  data: T[];

  @ApiProperty({
    description: 'Pagination metadata',
    example: {
      total: 100,
      page: 1,
      limit: 20,
      totalPages: 5,
    },
  })
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Uso no controller
@Get()
@ApiOperation({ summary: 'List conversations with pagination' })
@ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
@ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
@ApiResponse({
  status: 200,
  description: 'Paginated list of conversations',
  schema: {
    allOf: [
      { $ref: getSchemaPath(PaginatedResponseDto) },
      {
        properties: {
          data: {
            type: 'array',
            items: { $ref: getSchemaPath(ConversationResponseDto) },
          },
        },
      },
    ],
  },
})
async findAll(
  @Query('page') page = 1,
  @Query('limit') limit = 20,
): Promise<PaginatedResponseDto<ConversationResponseDto>> {
  return this.conversationService.findAll(page, limit);
}
```

### Errors

```typescript
// Classe de erro padrão
export class ApiErrorDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({ example: ['email must be a valid email'] })
  message: string | string[];

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  timestamp: string;

  @ApiProperty({ example: '/api/v1/users' })
  path: string;
}

// Uso consistente em responses
@ApiResponse({
  status: 400,
  description: 'Validation error',
  type: ApiErrorDto,
})
@ApiResponse({
  status: 401,
  description: 'Unauthorized - Invalid or missing token',
  type: ApiErrorDto,
})
@ApiResponse({
  status: 403,
  description: 'Forbidden - Insufficient permissions',
  type: ApiErrorDto,
})
@ApiResponse({
  status: 404,
  description: 'Resource not found',
  type: ApiErrorDto,
})
@ApiResponse({
  status: 500,
  description: 'Internal server error',
  type: ApiErrorDto,
})
```

## Webhooks

```typescript
@Controller('webhooks')
@ApiTags('webhooks')
export class WebhookController {
  @Post('whatsapp')
  @ApiOperation({
    summary: 'WhatsApp webhook endpoint',
    description: `
      Receives messages from WhatsApp Business API.

      **Signature Verification**: All requests are verified using X-Hub-Signature-256 header.

      **Payload Types**:
      - \`messages\`: Incoming messages from users
      - \`statuses\`: Message delivery status updates
    `,
  })
  @ApiHeader({
    name: 'X-Hub-Signature-256',
    description: 'HMAC SHA256 signature for payload verification',
    required: true,
  })
  @ApiBody({
    description: 'WhatsApp webhook payload',
    schema: {
      type: 'object',
      properties: {
        object: { type: 'string', example: 'whatsapp_business_account' },
        entry: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              changes: { type: 'array' },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  @ApiResponse({ status: 401, description: 'Invalid signature' })
  async handleWhatsApp(@Body() payload: unknown, @Req() req: Request) {
    // ...
  }
}
```

## Geração de OpenAPI JSON

```bash
# Gerar spec em JSON
curl http://localhost:3000/docs-json > openapi.json

# Gerar spec em YAML
curl http://localhost:3000/docs-yaml > openapi.yaml
```

### Uso programático

```typescript
// scripts/generate-openapi.ts
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from '../src/app.module';
import * as fs from 'fs';

async function generateOpenApiSpec() {
  const app = await NestFactory.create(AppModule);

  const config = new DocumentBuilder()
    .setTitle('Omniware AI API')
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  fs.writeFileSync('./openapi.json', JSON.stringify(document, null, 2));
  fs.writeFileSync('./openapi.yaml', /* convert to yaml */);

  await app.close();
}

generateOpenApiSpec();
```

## Boas Práticas

### 1. Descrições Claras

```typescript
// ❌ ERRADO: Descrição genérica
@ApiOperation({ summary: 'Get data' })

// ✅ CORRETO: Descrição específica
@ApiOperation({
  summary: 'Get conversation by ID',
  description: 'Retrieves a single conversation including message history and metadata. Requires conversation to belong to authenticated tenant.',
})
```

### 2. Exemplos Realistas

```typescript
// ❌ ERRADO: Exemplos genéricos
@ApiProperty({ example: 'string' })

// ✅ CORRETO: Exemplos realistas
@ApiProperty({
  example: 'conv_2024011510300001',
  description: 'Unique conversation identifier',
})
```

### 3. Documentar Todos os Status Codes

```typescript
@ApiResponse({ status: 200, description: 'Success' })
@ApiResponse({ status: 400, description: 'Validation failed' })
@ApiResponse({ status: 401, description: 'Token invalid/expired' })
@ApiResponse({ status: 403, description: 'Insufficient permissions' })
@ApiResponse({ status: 404, description: 'Resource not found' })
@ApiResponse({ status: 429, description: 'Rate limit exceeded' })
@ApiResponse({ status: 500, description: 'Internal error' })
```

### 4. Agrupar por Tags

```typescript
// Usar tags consistentes
@ApiTags('auth')           // Autenticação
@ApiTags('users')          // Gerenciamento de usuários
@ApiTags('conversations')  // Conversas
@ApiTags('channels')       // Canais
@ApiTags('skills')         // Skills
@ApiTags('webhooks')       // Webhooks
@ApiTags('admin')          // Endpoints administrativos
```

### 5. Versionamento

```typescript
// URL versioning
@Controller('v1/conversations')

// Header versioning
@ApiHeader({
  name: 'X-API-Version',
  description: 'API version',
  required: false,
  schema: { default: '1' },
})
```

## Checklist de Documentação

- [ ] Todos os endpoints têm @ApiOperation?
- [ ] @ApiParam para path parameters?
- [ ] @ApiQuery para query parameters?
- [ ] @ApiBody para request body?
- [ ] @ApiResponse para todos os status codes?
- [ ] DTOs têm @ApiProperty em todos os campos?
- [ ] Exemplos são realistas?
- [ ] Descrições são claras e úteis?
- [ ] Enums documentados?
- [ ] Autenticação indicada (@ApiBearerAuth)?
- [ ] Tags organizadas logicamente?
