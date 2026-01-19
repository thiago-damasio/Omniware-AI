export default () => ({
  // Application
  app: {
    name: process.env.APP_NAME || 'Omniware AI',
    version: process.env.APP_VERSION || '0.1.0',
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '3000', 10),
    apiPrefix: process.env.API_PREFIX || '/api/v1',
  },

  // Database
  database: {
    url: process.env.DATABASE_URL,
  },

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },

  // JWT Authentication
  jwt: {
    secret: process.env.JWT_SECRET,
    accessTokenTtl: process.env.JWT_ACCESS_TOKEN_TTL || '15m',
    refreshTokenTtl: process.env.JWT_REFRESH_TOKEN_TTL || '7d',
  },

  // LLM Providers
  llm: {
    default: {
      provider: process.env.DEFAULT_LLM_PROVIDER || 'openai',
      model: process.env.DEFAULT_LLM_MODEL || 'gpt-4o',
      temperature: parseFloat(process.env.DEFAULT_LLM_TEMPERATURE || '0.7'),
      maxTokens: parseInt(process.env.DEFAULT_LLM_MAX_TOKENS || '4096', 10),
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      orgId: process.env.OPENAI_ORG_ID,
    },
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY,
    },
    google: {
      apiKey: process.env.GOOGLE_AI_API_KEY,
    },
  },

  // WhatsApp
  whatsapp: {
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v18.0',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,
    accessToken: process.env.WHATSAPP_TOKEN,
    webhookVerifyToken: process.env.WHATSAPP_VERIFY_TOKEN,
    appSecret: process.env.WHATSAPP_APP_SECRET,
  },

  // Observability
  observability: {
    logLevel: process.env.LOG_LEVEL || 'debug',
    logFormat: process.env.LOG_FORMAT || 'pretty',
    otel: {
      enabled: process.env.OTEL_ENABLED === 'true',
      endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
      serviceName: process.env.OTEL_SERVICE_NAME || 'omniware-api',
    },
  },

  // Security
  security: {
    corsOrigins: process.env.CORS_ORIGINS || 'http://localhost:3001',
    rateLimitTtl: parseInt(process.env.RATE_LIMIT_TTL || '60', 10),
    rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    encryptionKey: process.env.ENCRYPTION_KEY,
  },

  // Feature Flags
  features: {
    voiceEnabled: process.env.FEATURE_VOICE_ENABLED === 'true',
    multichannelEnabled: process.env.FEATURE_MULTICHANNEL_ENABLED === 'true',
    skillsEnabled: process.env.FEATURE_SKILLS_ENABLED === 'true',
    knowledgeEnabled: process.env.FEATURE_KNOWLEDGE_ENABLED === 'true',
  },

  // Tenant
  tenant: {
    defaultId: process.env.DEFAULT_TENANT_ID || 'default-tenant',
  },
});
