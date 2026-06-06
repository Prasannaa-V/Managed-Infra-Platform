import 'dotenv/config';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  apiPort: parseInt(process.env.API_PORT || '3000', 10),
  apiHostname: process.env.API_HOSTNAME || '0.0.0.0',
  enableTls: process.env.ENABLE_TLS === 'true',

  databaseUrl: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/mip_dev',

  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  githubAppId: process.env.GITHUB_APP_ID || '',
  githubAppPrivateKey: process.env.GITHUB_APP_PRIVATE_KEY || '',
  githubAppWebhookSecret: process.env.GITHUB_APP_WEBHOOK_SECRET || '',

  minioEndpoint: process.env.MINIO_ENDPOINT || 'http://localhost:9000',
  minioAccessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  minioSecretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
  minioBucket: process.env.MINIO_BUCKET || 'artifacts',
  minioRegion: process.env.MINIO_REGION || 'us-east-1',

  masterKey: process.env.MASTER_KEY || 'default-dev-key-change-in-production',
  jwtSecret: process.env.JWT_SECRET || 'mip-dev-jwt-secret-change-in-prod',

  logLevel: process.env.LOG_LEVEL || 'info',
};
