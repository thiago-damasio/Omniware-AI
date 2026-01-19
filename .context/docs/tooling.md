# Omniware AI - Tooling & Productivity

## Visão Geral

Este documento descreve as ferramentas, configurações e workflows de produtividade para desenvolvimento do Omniware AI.

## IDE Configuration

### VS Code

#### Extensions Recomendadas

```json
// .vscode/extensions.json
{
  "recommendations": [
    // TypeScript & JavaScript
    "esbenp.prettier-vscode",
    "dbaeumer.vscode-eslint",
    "ms-vscode.vscode-typescript-next",
    
    // NestJS & Prisma
    "prisma.prisma",
    "ashinzekene.nestjs",
    
    // Git
    "eamodio.gitlens",
    "github.vscode-pull-request-github",
    
    // Productivity
    "christian-kohler.path-intellisense",
    "mikestead.dotenv",
    "streetsidesoftware.code-spell-checker",
    "streetsidesoftware.code-spell-checker-portuguese-brazilian",
    
    // API Testing
    "humao.rest-client",
    "rangav.vscode-thunder-client",
    
    // Docker & K8s
    "ms-azuretools.vscode-docker",
    "ms-kubernetes-tools.vscode-kubernetes-tools"
  ]
}
```

#### Settings

```json
// .vscode/settings.json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit",
    "source.organizeImports": "explicit"
  },
  
  "typescript.preferences.importModuleSpecifier": "relative",
  "typescript.updateImportsOnFileMove.enabled": "always",
  
  "[typescript]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  },
  "[json]": {
    "editor.defaultFormatter": "esbenp.prettier-vscode"
  },
  "[prisma]": {
    "editor.defaultFormatter": "Prisma.prisma"
  },
  
  "files.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/.turbo": true
  },
  
  "search.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/coverage": true
  }
}
```

#### Debug Config

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug NestJS",
      "runtimeExecutable": "pnpm",
      "runtimeArgs": ["run", "start:debug"],
      "cwd": "${workspaceFolder}/apps/api",
      "console": "integratedTerminal",
      "restart": true,
      "skipFiles": ["<node_internals>/**"]
    },
    {
      "type": "node",
      "request": "launch",
      "name": "Debug Tests",
      "program": "${workspaceFolder}/node_modules/.bin/jest",
      "args": [
        "--runInBand",
        "--config", "${workspaceFolder}/jest.config.js",
        "${relativeFile}"
      ],
      "console": "integratedTerminal"
    },
    {
      "type": "node",
      "request": "attach",
      "name": "Attach to NestJS",
      "port": 9229,
      "restart": true
    }
  ]
}
```

## CLI Tools

### pnpm Scripts

```json
// package.json (root)
{
  "scripts": {
    // Development
    "dev": "turbo run dev",
    "dev:api": "turbo run dev --filter=api",
    
    // Build
    "build": "turbo run build",
    "build:api": "turbo run build --filter=api",
    
    // Testing
    "test": "turbo run test",
    "test:unit": "turbo run test:unit",
    "test:integration": "turbo run test:integration",
    "test:e2e": "turbo run test:e2e",
    "test:cov": "turbo run test:cov",
    "test:watch": "turbo run test:watch",
    
    // Quality
    "lint": "turbo run lint",
    "lint:fix": "turbo run lint -- --fix",
    "format": "prettier --write \"**/*.{ts,tsx,md,json}\"",
    "typecheck": "turbo run typecheck",
    
    // Database
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:migrate:deploy": "prisma migrate deploy",
    "db:reset": "prisma migrate reset",
    "db:seed": "prisma db seed",
    "db:studio": "prisma studio",
    
    // Docker
    "docker:up": "docker compose -f infrastructure/docker/docker-compose.dev.yml up -d",
    "docker:down": "docker compose -f infrastructure/docker/docker-compose.dev.yml down",
    "docker:logs": "docker compose -f infrastructure/docker/docker-compose.dev.yml logs -f",
    
    // Utilities
    "clean": "turbo run clean && rm -rf node_modules",
    "prepare": "husky install"
  }
}
```

### Turborepo Config

```json
// turbo.json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env.*local"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "test": {
      "dependsOn": ["build"],
      "outputs": ["coverage/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {
      "outputs": []
    },
    "typecheck": {
      "outputs": []
    }
  }
}
```

### Custom CLI Scripts

```bash
# scripts/setup.sh - Setup inicial do ambiente
#!/bin/bash
set -e

echo "📦 Installing dependencies..."
pnpm install

echo "🐳 Starting Docker containers..."
docker compose -f infrastructure/docker/docker-compose.dev.yml up -d

echo "⏳ Waiting for PostgreSQL..."
until docker compose exec postgres pg_isready -U omniware; do sleep 1; done

echo "🔄 Running migrations..."
pnpm db:migrate

echo "✅ Setup complete!"
```

```bash
# scripts/reset-dev.sh - Reset do ambiente dev
#!/bin/bash
set -e

echo "🔄 Resetting development environment..."

docker compose -f infrastructure/docker/docker-compose.dev.yml down -v
docker compose -f infrastructure/docker/docker-compose.dev.yml up -d

sleep 5

pnpm db:migrate
pnpm db:seed

echo "✅ Development environment reset!"
```

## Linting & Formatting

### ESLint Configuration

```javascript
// .eslintrc.js
module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: 'tsconfig.json',
    tsconfigRootDir: __dirname,
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint/eslint-plugin'],
  extends: [
    'plugin:@typescript-eslint/recommended',
    'plugin:prettier/recommended',
  ],
  root: true,
  env: {
    node: true,
    jest: true,
  },
  ignorePatterns: ['.eslintrc.js', 'dist', 'node_modules'],
  rules: {
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'no-console': ['warn', { allow: ['warn', 'error'] }],
  },
};
```

### Prettier Configuration

```json
// .prettierrc
{
  "singleQuote": true,
  "trailingComma": "all",
  "tabWidth": 2,
  "semi": true,
  "printWidth": 100,
  "bracketSpacing": true,
  "arrowParens": "always",
  "endOfLine": "lf"
}
```

```
// .prettierignore
dist
node_modules
coverage
*.md
pnpm-lock.yaml
```

## Git Hooks

### Husky + lint-staged

```json
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --write"
    ],
    "*.{json,md,yaml,yml}": [
      "prettier --write"
    ]
  }
}
```

```bash
# .husky/pre-commit
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

pnpm lint-staged
```

```bash
# .husky/commit-msg
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

npx --no -- commitlint --edit ${1}
```

### Commitlint

```javascript
// commitlint.config.js
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'docs',
        'style',
        'refactor',
        'perf',
        'test',
        'chore',
        'revert',
        'build',
        'ci',
      ],
    ],
    'scope-case': [2, 'always', 'kebab-case'],
    'subject-case': [
      2,
      'never',
      ['sentence-case', 'start-case', 'pascal-case', 'upper-case'],
    ],
  },
};
```

## API Testing

### REST Client (VS Code)

```http
# api.http

### Variables
@baseUrl = http://localhost:3000/api/v1
@token = {{$dotenv %TOKEN}}

### Login
# @name login
POST {{baseUrl}}/auth/login
Content-Type: application/json

{
  "email": "admin@test.com",
  "password": "password123"
}

### Set token from login response
@authToken = {{login.response.body.accessToken}}

### Get Conversations
GET {{baseUrl}}/conversations
Authorization: Bearer {{authToken}}

### Send Message
POST {{baseUrl}}/conversations/message
Authorization: Bearer {{authToken}}
Content-Type: application/json

{
  "sessionId": "session-uuid",
  "message": "Olá, preciso de ajuda",
  "channel": "webchat"
}

### LLM Completion
POST {{baseUrl}}/llm/completion
Authorization: Bearer {{authToken}}
Content-Type: application/json

{
  "messages": [
    {"role": "user", "content": "Hello"}
  ],
  "model": "gpt-4o"
}
```

## Monitoring & Debugging

### Local Observability Stack

```yaml
# docker-compose.dev.yml (excerpt)
services:
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3030:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - ./infrastructure/grafana/provisioning:/etc/grafana/provisioning
      
  loki:
    image: grafana/loki:latest
    ports:
      - "3100:3100"
      
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./infrastructure/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
```

### Log Viewer (pino-pretty)

```bash
# Logs formatados em desenvolvimento
pnpm dev 2>&1 | pnpm pino-pretty

# Ou adicione no package.json
"dev:pretty": "pnpm dev 2>&1 | pnpm pino-pretty"
```

### Prisma Studio

```bash
# UI para explorar banco de dados
pnpm db:studio
# Abre http://localhost:5555
```

## Documentation

### TypeDoc (API Reference)

```json
// typedoc.json
{
  "entryPoints": ["./src"],
  "entryPointStrategy": "expand",
  "out": "docs/api",
  "exclude": ["**/*.spec.ts", "**/node_modules/**"],
  "excludePrivate": true,
  "excludeProtected": true
}
```

### Swagger (OpenAPI)

```typescript
// main.ts
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

const config = new DocumentBuilder()
  .setTitle('Omniware AI API')
  .setDescription('API documentation for Omniware AI platform')
  .setVersion('1.0')
  .addBearerAuth()
  .addTag('auth')
  .addTag('conversations')
  .addTag('llm')
  .build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('api/docs', app, document);
```

## Automation Workflows

### GitHub Workflows Reference

| Workflow | Trigger | Ações |
|----------|---------|-------|
| `ci.yml` | PR, push main/develop | Lint, test, build |
| `release.yml` | Push tag v* | Build, push Docker, deploy |
| `security.yml` | Schedule (diário) | Trivy scan, dependency audit |

### Local Automation

```bash
# Alias úteis para ~/.bashrc ou ~/.zshrc

# Omniware shortcuts
alias ow='cd ~/projects/omniware-ai'
alias owd='cd ~/projects/omniware-ai && pnpm dev'
alias owt='cd ~/projects/omniware-ai && pnpm test'
alias owl='cd ~/projects/omniware-ai && pnpm lint:fix'
alias owdu='cd ~/projects/omniware-ai && docker compose -f infrastructure/docker/docker-compose.dev.yml up -d'
alias owdd='cd ~/projects/omniware-ai && docker compose -f infrastructure/docker/docker-compose.dev.yml down'

# Git shortcuts for conventional commits
alias gcf='git commit -m "feat:'
alias gcx='git commit -m "fix:'
alias gcd='git commit -m "docs:'
alias gcr='git commit -m "refactor:'
alias gct='git commit -m "test:'
alias gcc='git commit -m "chore:'
```

## Useful Links

### External Documentation

- [NestJS Docs](https://docs.nestjs.com/)
- [Prisma Docs](https://www.prisma.io/docs)
- [Turborepo Docs](https://turbo.build/repo/docs)
- [pnpm Docs](https://pnpm.io/)

### Internal Resources

- [Architecture Decision Records](/Tech%20Decisions%20-%20ADR.md)
- [Project Structure](/Project%20Structure.md)
- [PRD Master](/PRD%20Master.md)

---
*Última atualização: Janeiro 2026*
