import 'dotenv/config';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',

  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  databaseUrl: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/mip_dev',

  dockerHost: process.env.DOCKER_HOST || 'unix:///var/run/docker.sock',

  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || '4', 10),
  buildTimeoutMs: parseInt(process.env.BUILD_TIMEOUT_MS || '600000', 10),

  minioEndpoint: process.env.MINIO_ENDPOINT || 'http://localhost:9000',
  minioAccessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  minioSecretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
  minioBucket: process.env.MINIO_BUCKET || 'artifacts',

  logLevel: process.env.LOG_LEVEL || 'info',
  hostScratchDir: process.env.HOST_SCRATCH_DIR || '',
};
