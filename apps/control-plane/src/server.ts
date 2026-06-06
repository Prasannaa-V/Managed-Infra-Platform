import express, { Request, Response, NextFunction, Express } from 'express';
import cors from 'cors';
import crypto from 'crypto';
import AWS from 'aws-sdk';
import { createClient, RedisClientType } from 'redis';
import rateLimit from 'express-rate-limit';
import * as promClient from 'prom-client';
import {
  logger,
  AppError,
  NotFoundError,
  ValidationError,
  generateProjectId,
  generateBuildId,
  generateDeploymentId,
  generateId,
} from '@mip/utils';
import { requireAuth } from './middleware/auth';
import { registerHandler, loginHandler, meHandler } from './handlers/auth';
import {
  getProjectById,
  getProjectsByUserId,
  createProject,
  deleteProject,
  createBuild,
  createDeployment,
  getDeploymentsByProjectId,
  query,
  tryInsertIdempotencyKey,
  getEnvironmentVariables,
  setEnvironmentVariables,
  deleteEnvironmentVariable,
  getEnvironmentVariablesByProjectId,
  getDeploymentById,
} from '@mip/db';
import { ApiResponse, CreateProjectRequest, Project } from '@mip/types';
import { config } from './config';

export const app: Express = express();

// ── Prometheus Metrics Setup ───────────────────────────────────────────
const metricsRegistry = new promClient.Registry();
promClient.collectDefaultMetrics({ register: metricsRegistry, prefix: 'mip_node_' });

export const metrics = {
  buildsTotal: new promClient.Counter({
    name: 'mip_builds_total',
    help: 'Total number of deployment builds triggered',
    labelNames: ['status'] as const,
    registers: [metricsRegistry],
  }),
  buildDuration: new promClient.Histogram({
    name: 'mip_build_duration_seconds',
    help: 'Histogram of build job duration in seconds',
    buckets: [5, 15, 30, 60, 120, 300, 600],
    registers: [metricsRegistry],
  }),
  activeDeployments: new promClient.Gauge({
    name: 'mip_active_deployments',
    help: 'Number of currently active (healthy) deployments',
    registers: [metricsRegistry],
  }),
  httpRequestDuration: new promClient.Histogram({
    name: 'mip_http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status_code'] as const,
    buckets: [0.005, 0.01, 0.05, 0.1, 0.5, 1, 2],
    registers: [metricsRegistry],
  }),
  apiRequestsTotal: new promClient.Counter({
    name: 'mip_api_requests_total',
    help: 'Total number of API requests',
    labelNames: ['method', 'route', 'status_code'] as const,
    registers: [metricsRegistry],
  }),
};

let redisClient: RedisClientType | null = null;

async function getRedisClient(): Promise<RedisClientType> {
  if (!redisClient) {
    redisClient = createClient({ url: config.redisUrl });
    redisClient.on('error', (error) => logger.error('Redis client error', error));
    await redisClient.connect();
  }

  return redisClient;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

function mapProjectRow(row: any): Project {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    slug: row.slug,
    gitHubInstallationId: row.github_installation_id,
    repositoryName: row.repository_name,
    repositoryUrl: row.repository_url,
    defaultBranch: row.default_branch,
    buildCommand: row.build_command,
    outputDirectory: row.output_directory,
    framework: row.framework,
    deploymentType: row.deployment_type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDeploymentRow(row: any) {
  return {
    id: row.id,
    buildId: row.build_id,
    projectId: row.project_id,
    state: row.state,
    currentOrigin: row.current_origin,
    previousOrigin: row.previous_origin,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Extracts the authenticated user's ID from the JWT payload attached by requireAuth.
 */
function getRequestUserId(req: Request): string {
  if (req.user?.userId) {
    return req.user.userId;
  }
  // Fallback for backward-compat during transition — remove once all clients use JWT
  const headerValue = req.header('x-user-id')?.trim();
  return headerValue || 'dev-user';
}

// Rate limiters
const authRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' } },
});

const apiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' } },
});

// Middleware
app.use(
  express.json({
    verify: (req: Request, _res, buf: Buffer) => {
      (req as any).rawBody = buf;
    },
  })
);

app.use(
  cors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-id'],
  })
);

// Request logging + Prometheus HTTP metrics
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const end = metrics.httpRequestDuration.startTimer();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const route = req.route?.path || req.path;
    const labels = { method: req.method, route, status_code: String(res.statusCode) };
    end(labels);
    metrics.apiRequestsTotal.inc(labels);
    logger.info(`${req.method} ${req.path}`, { statusCode: res.statusCode, duration });
  });
  next();
});

// Health check
app.get('/health', async (req: Request, res: Response) => {
  const healthStatus = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      postgres: 'unknown',
      redis: 'unknown',
      minio: 'unknown',
    },
  };

  let isHealthy = true;

  // 1. Check Postgres
  try {
    await query('SELECT 1');
    healthStatus.services.postgres = 'healthy';
  } catch (err) {
    logger.error('Postgres health check failed', err as any);
    healthStatus.services.postgres = 'unhealthy';
    isHealthy = false;
  }

  // 2. Check Redis
  try {
    const redis = await getRedisClient();
    await redis.ping();
    healthStatus.services.redis = 'healthy';
  } catch (err) {
    logger.error('Redis health check failed', err as any);
    healthStatus.services.redis = 'unhealthy';
    isHealthy = false;
  }

  // 3. Check MinIO
  try {
    const s3 = new AWS.S3({
      endpoint: new AWS.Endpoint(config.minioEndpoint),
      accessKeyId: config.minioAccessKey,
      secretAccessKey: config.minioSecretKey,
      s3ForcePathStyle: true,
      signatureVersion: 'v4',
    });
    await s3.listBuckets().promise();
    healthStatus.services.minio = 'healthy';
  } catch (err) {
    logger.error('MinIO health check failed', err as any);
    healthStatus.services.minio = 'unhealthy';
    isHealthy = false;
  }

  if (!isHealthy) {
    healthStatus.status = 'error';
    return res.status(500).json(healthStatus);
  }

  return res.json(healthStatus);
});

// Prometheus metrics scrape endpoint (public — for internal Prometheus only)
app.get('/metrics', async (_req: Request, res: Response) => {
  try {
    // Refresh active deployments gauge from DB on each scrape
    const result = await query(
      `SELECT COUNT(*) FROM deployment_targets WHERE is_active = TRUE`
    );
    metrics.activeDeployments.set(parseInt(result.rows[0].count, 10) || 0);
    res.set('Content-Type', metricsRegistry.contentType);
    res.end(await metricsRegistry.metrics());
  } catch (err) {
    res.status(500).end();
  }
});


// ── Auth routes (public, rate-limited) ───────────────────────────────────────
app.post('/api/auth/register', authRateLimit, registerHandler);
app.post('/api/auth/login', authRateLimit, loginHandler);
app.get('/api/auth/me', requireAuth, meHandler);

// ── Apply general API rate limit to all /api/* routes ─────────────────────────
app.use('/api', apiRateLimit);

// SSE stream for build logs (historical + live)
app.get('/api/builds/:buildId/logs/stream', async (req: Request, res: Response, next: NextFunction) => {
  const { buildId } = req.params;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  function sendEvent(event: string, data: any) {
    try {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch (e) {
      // ignore
    }
  }

  // Send historical logs
  (async () => {
    try {
      const rows = await query(
        `SELECT chunk, stream, timestamp FROM deployment_logs WHERE build_id = $1 ORDER BY timestamp ASC LIMIT 1000`,
        [buildId]
      );

      for (const row of rows.rows) {
        sendEvent('log', { chunk: row.chunk, stream: row.stream, timestamp: row.timestamp });
      }
    } catch (err) {
      logger.warn('Failed to fetch historical logs for SSE', err as any);
    }
  })();

  // Subscribe to Redis channel for live logs
  const sub = createClient({ url: config.redisUrl });
  sub.on('error', (e) => logger.warn('Redis SSE subscriber error', e));

  await sub.connect();
  await sub.subscribe(`deployment_logs:${buildId}`, (message) => {
    try {
      const payload = JSON.parse(message);
      sendEvent('log', payload);
    } catch (e) {
      sendEvent('log', { chunk: message, stream: 'stdout', timestamp: new Date().toISOString() });
    }
  });

  // Cleanup on client disconnect
  req.on('close', async () => {
    try {
      await sub.unsubscribe(`deployment_logs:${buildId}`);
    } catch (e) {
      /* ignore */
    }
    try {
      await sub.disconnect();
    } catch (e) {
      /* ignore */
    }
  });
});

app.get('/api/projects', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getRequestUserId(req);
    const rows = await getProjectsByUserId(userId);
    res.json({ success: true, data: rows.map(mapProjectRow) } as ApiResponse<Project[]>);
  } catch (error) {
    next(error);
  }
});

app.get('/api/projects/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await getProjectById(req.params.id);
    if (!row) {
      throw new NotFoundError('Project', req.params.id);
    }

    res.json({ success: true, data: mapProjectRow(row) } as ApiResponse<Project>);
  } catch (error) {
    next(error);
  }
});

app.post('/api/projects', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = req.body as Partial<CreateProjectRequest>;
    const userId = getRequestUserId(req);

    if (!body.name || !body.repositoryUrl) {
      throw new ValidationError('name and repositoryUrl are required');
    }

    const projectId = generateProjectId();
    const repositoryName = body.repositoryUrl.split('/').pop()?.replace('.git', '') || body.name;

    await query(
      `INSERT INTO users (id, github_id, username, email)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [userId, null, `dev-${userId}`, `${userId}@local.dev`]
    );

    const row = await createProject({
      id: projectId,
      userId,
      name: body.name,
      slug: slugify(body.name),
      gitHubInstallationId: null as any,
      repositoryName,
      repositoryUrl: body.repositoryUrl,
      defaultBranch: body.defaultBranch || 'main',
      buildCommand: body.buildCommand || 'npm run build',
      outputDirectory: body.outputDirectory || 'dist',
      framework: (body.framework as any) || 'custom',
      deploymentType: (body.deploymentType as any) || 'static',
    } as any);

    res.status(201).json({ success: true, data: mapProjectRow(row) } as ApiResponse<Project>);
  } catch (error) {
    next(error);
  }
});

app.patch('/api/projects/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updates = req.body as Partial<Project>;
    const allowedMap: Record<string, string> = {
      name: 'name',
      slug: 'slug',
      repositoryName: 'repository_name',
      repositoryUrl: 'repository_url',
      defaultBranch: 'default_branch',
      buildCommand: 'build_command',
      outputDirectory: 'output_directory',
      framework: 'framework',
      deploymentType: 'deployment_type',
    };

    const entries = Object.entries(updates).filter(([key, value]) => allowedMap[key] && value != null);
    if (entries.length === 0) {
      throw new ValidationError('No valid fields to update');
    }

    const setClause = entries.map(([key], i) => `${allowedMap[key]} = $${i + 2}`).join(', ');
    const values = entries.map(([, value]) => value);
    const result = await query(
      `UPDATE projects
       SET ${setClause}, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [req.params.id, ...values]
    );

    if (!result.rows[0]) {
      throw new NotFoundError('Project', req.params.id);
    }

    res.json({ success: true, data: mapProjectRow(result.rows[0]) } as ApiResponse<Project>);
  } catch (error) {
    next(error);
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await deleteProject(req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.get('/api/projects/:id/deployments', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deployments = await getDeploymentsByProjectId(req.params.id, 20);
    const activeTarget = await query(
      `SELECT deployment_id FROM deployment_targets WHERE project_id = $1 AND is_active = TRUE LIMIT 1`,
      [req.params.id]
    );
    const activeDeploymentId = activeTarget.rows[0]?.deployment_id;

    const data = deployments.map((row: any) => ({
      ...mapDeploymentRow(row),
      isActive: row.id === activeDeploymentId,
    }));

    res.json({ success: true, data } as ApiResponse<any[]>);
  } catch (error) {
    next(error);
  }
});

app.post('/api/projects/:id/deployments', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) {
      throw new NotFoundError('Project', req.params.id);
    }

    const body = req.body as Partial<{ branch: string; commitSha: string }>;
    const branch = body.branch?.trim() || project.default_branch || 'main';
    const commitSha = body.commitSha?.trim() || '';

    const build = await createBuild({
      id: generateBuildId(),
      projectId: project.id,
      commitSha,
      commitMessage: `Manual deploy from ${branch}`,
      branch,
      state: 'queued',
    });

    const deployment = await createDeployment({
      id: generateDeploymentId(),
      buildId: build.id,
      projectId: project.id,
      state: 'queued',
    });

    const dbEnvVars = await getEnvironmentVariables(project.id);
    const environmentVariables: Record<string, string> = {};
    const secrets: Record<string, string> = {};
    for (const v of dbEnvVars) {
      if (v.is_secret) {
        secrets[v.key] = v.value;
      } else {
        environmentVariables[v.key] = v.value;
      }
    }

    const client = await getRedisClient();
    await client.lPush(
      'build_jobs',
      JSON.stringify({
        type: 'build',
        buildId: build.id,
        deploymentId: deployment.id,
        projectId: project.id,
        repositoryUrl: project.repository_url,
        commitSha,
        branch,
        buildCommand: project.build_command || 'npm run build',
        outputDirectory: project.output_directory || 'dist',
        framework: project.framework || 'custom',
        deploymentType: project.deployment_type || 'static',
        environmentVariables,
        secrets,
      })
    );

    res.status(202).json({
      success: true,
      data: {
        projectId: project.id,
        buildId: build.id,
        deploymentId: deployment.id,
        status: 'queued',
      },
    } as ApiResponse<any>);
  } catch (error) {
    next(error);
  }
});

app.post(
  '/api/webhooks/github',
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const eventType = req.header('x-github-event');
    if (eventType !== 'push') {
      return res.status(202).json({
        success: true,
        data: { ignored: true, reason: 'Only push event is handled currently' },
      } as ApiResponse<any>);
    }

      // Verify signature if configured
      try {
        const secret = config.githubAppWebhookSecret;
        if (secret) {
          const signature = (req.header('x-hub-signature-256') || req.header('x-hub-signature') || '').trim();
          if (!signature) {
            return res.status(401).json({ success: false, error: { code: 'INVALID_SIGNATURE', message: 'Missing signature header' } });
          }

          const raw = (req as any).rawBody ?? Buffer.from(JSON.stringify(req.body || {}));
          const hmac = crypto.createHmac('sha256', secret).update(raw).digest('hex');
          const expected = `sha256=${hmac}`;

          const sigBuf = Buffer.from(signature, 'utf8');
          const expBuf = Buffer.from(expected, 'utf8');
          if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return res.status(401).json({ success: false, error: { code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature' } });
          }
        }
      } catch (sigErr) {
        logger.warn('Webhook signature verification failed', sigErr as any);
        return res.status(401).json({ success: false, error: { code: 'INVALID_SIGNATURE', message: 'Signature verification error' } });
      }

      // Idempotency: use GitHub delivery id to dedupe
      try {
        const deliveryId = req.header('x-github-delivery') || '';
        if (deliveryId) {
          const key = `github:${deliveryId}`;
          const inserted = await tryInsertIdempotencyKey(key, null, 'github_push', null, null);
          if (!inserted) {
            return res.status(202).json({ success: true, data: { ignored: true, reason: 'Duplicate event' } } as ApiResponse<any>);
          }
        }
      } catch (idemErr) {
        logger.warn('Idempotency check failed', idemErr as any);
      }

    const repositoryUrl = req.body?.repository?.html_url as string | undefined;
    const commitSha = req.body?.after as string | undefined;
    const commitMessage = req.body?.head_commit?.message || 'No commit message';
    const branchRef = req.body?.ref as string | undefined;
    const branch = branchRef?.replace('refs/heads/', '') || 'main';

    if (!repositoryUrl || !commitSha) {
      throw new ValidationError('Invalid push payload: repository.html_url and after are required');
    }

    const projectResult = await query('SELECT * FROM projects WHERE repository_url = $1 LIMIT 1', [
      repositoryUrl,
    ]);
    const project = projectResult.rows[0];

    if (!project) {
      return res.status(202).json({
        success: true,
        data: { ignored: true, reason: 'No project found for repository', repositoryUrl },
      } as ApiResponse<any>);
    }

    const build = await createBuild({
      id: generateBuildId(),
      projectId: project.id,
      commitSha,
      commitMessage,
      branch,
      state: 'queued',
    });

    const deployment = await createDeployment({
      id: generateDeploymentId(),
      buildId: build.id,
      projectId: project.id,
      state: 'queued',
    });

    const dbEnvVars = await getEnvironmentVariables(project.id);
    const environmentVariables: Record<string, string> = {};
    const secrets: Record<string, string> = {};
    for (const v of dbEnvVars) {
      if (v.is_secret) {
        secrets[v.key] = v.value;
      } else {
        environmentVariables[v.key] = v.value;
      }
    }

    const client = await getRedisClient();
    await client.lPush(
      'build_jobs',
      JSON.stringify({
        type: 'build',
        buildId: build.id,
        deploymentId: deployment.id,
        projectId: project.id,
        repositoryUrl: project.repository_url,
        commitSha,
        branch,
        buildCommand: project.build_command || 'npm run build',
        outputDirectory: project.output_directory || 'dist',
        framework: project.framework || 'custom',
        deploymentType: project.deployment_type || 'static',
        environmentVariables,
        secrets,
      })
    );

    res.status(202).json({
      success: true,
      data: {
        projectId: project.id,
        buildId: build.id,
        deploymentId: deployment.id,
        status: 'queued',
      },
    } as ApiResponse<any>);
  } catch (error) {
    next(error);
  }
});

// Environment variables
app.get('/api/projects/:id/env', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) {
      throw new NotFoundError('Project', req.params.id);
    }
    const variables = await getEnvironmentVariables(project.id);
    res.json({
      success: true,
      data: variables.map((row: any) => ({
        id: row.id,
        key: row.key,
        value: row.value,
        isSecret: row.is_secret,
        createdAt: row.created_at,
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/projects/:id/env', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) {
      throw new NotFoundError('Project', req.params.id);
    }
    const { variables } = req.body as { variables: { key: string; value: string; isSecret?: boolean }[] };
    if (!Array.isArray(variables)) {
      throw new ValidationError('variables must be an array');
    }
    await setEnvironmentVariables(
      project.id,
      variables.map((v) => ({
        key: v.key,
        value: v.value,
        isSecret: !!v.isSecret,
      }))
    );
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/projects/:id/env/:key', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) {
      throw new NotFoundError('Project', req.params.id);
    }
    await deleteEnvironmentVariable(project.id, req.params.key);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Rollback deployment
app.post('/api/projects/:id/rollback', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) {
      throw new NotFoundError('Project', req.params.id);
    }
    const { deploymentId } = req.body as { deploymentId: string };
    if (!deploymentId) {
      throw new ValidationError('deploymentId is required');
    }
    const deployment = await getDeploymentById(deploymentId);
    if (!deployment || deployment.project_id !== project.id) {
      throw new NotFoundError('Deployment', deploymentId);
    }
    if (deployment.state !== 'healthy') {
      throw new ValidationError(`Cannot rollback to deployment in state: ${deployment.state}`);
    }

    const client = await getRedisClient();
    await client.lPush(
      'build_jobs',
      JSON.stringify({
        type: 'rollback',
        projectId: project.id,
        deploymentId: deployment.id,
      })
    );

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Check if domain is active (for dynamic on-demand TLS)
app.get('/api/domains/check', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const domain = req.query.domain as string;
    if (!domain) {
      throw new ValidationError('domain query parameter is required');
    }

    const result = await query(
      'SELECT 1 FROM deployment_targets WHERE domain = $1 AND is_active = TRUE LIMIT 1',
      [domain]
    );

    if (result.rows.length === 0) {
      return res.status(404).send('Not Found');
    }

    return res.status(200).send('OK');
  } catch (error) {
    next(error);
  }
});

// Error handling middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  logger.error('Request error', err);

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    } as ApiResponse<null>);
  }

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    },
  } as ApiResponse<null>);
});

export default app;
