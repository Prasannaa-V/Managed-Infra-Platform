import 'dotenv/config';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  routerPort: parseInt(process.env.ROUTER_PORT || '8000', 10),
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/mip_dev',
  minioEndpoint: process.env.MINIO_ENDPOINT || 'http://localhost:9000',
  minioAccessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  minioSecretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
  minioBucket: process.env.MINIO_BUCKET || 'artifacts',
  tlsCertPath: process.env.ROUTER_TLS_CERT_PATH,
  tlsKeyPath: process.env.ROUTER_TLS_KEY_PATH,
  logLevel: process.env.LOG_LEVEL || 'info',
};
