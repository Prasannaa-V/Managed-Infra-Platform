import AWS from 'aws-sdk';
import express from 'express';
import http from 'http';
import { createClient } from 'redis';
import { logger } from '@mip/utils';
import { HostnameResolver } from './hostname-resolver';
import { config } from './config';

const app = express();
const resolver = new HostnameResolver();

// Subscribe to Redis cache invalidation
(async () => {
  try {
    const subscriber = createClient({ url: config.redisUrl });
    subscriber.on('error', (err) => logger.error('Router redis subscriber error', err));
    await subscriber.connect();
    await subscriber.subscribe('router_invalidation', (message) => {
      try {
        const { domain } = JSON.parse(message);
        if (domain) {
          logger.info('Invalidating resolver cache for domain', { domain });
          resolver.clearCache(domain);
        }
      } catch (e) {
        logger.warn('Failed to parse router invalidation message', { message });
      }
    });
    logger.info('Router cache invalidation subscriber initialized');
  } catch (err) {
    logger.error('Failed to initialize router invalidation subscriber', err as any);
  }
})();
const s3 = new AWS.S3({
  endpoint: new AWS.Endpoint(config.minioEndpoint),
  accessKeyId: config.minioAccessKey,
  secretAccessKey: config.minioSecretKey,
  s3ForcePathStyle: true,
  signatureVersion: 'v4',
});

function parseS3Origin(origin: string): { bucket: string; key: string } | null {
  if (!origin.startsWith('s3://')) {
    return null;
  }

  const withoutScheme = origin.slice('s3://'.length);
  const firstSlash = withoutScheme.indexOf('/');
  if (firstSlash <= 0 || firstSlash === withoutScheme.length - 1) {
    return null;
  }

  return {
    bucket: withoutScheme.slice(0, firstSlash),
    key: withoutScheme.slice(firstSlash + 1),
  };
}

app.use((req, res, next) => {
  logger.debug('Incoming request', {
    method: req.method,
    hostname: req.hostname,
    path: req.path,
  });
  next();
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

function proxyRequest(req: express.Request, res: express.Response, targetUrl: string): void {
  const parsedTarget = new URL(targetUrl);
  const proxyReq = http.request(
    {
      hostname: parsedTarget.hostname,
      port: parsedTarget.port,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        host: parsedTarget.host,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    logger.error('Proxy request failed', err);
    res.status(502).json({ error: 'Bad Gateway' });
  });

  req.pipe(proxyReq);
}

app.all('*', async (req, res) => {
  const hostname = req.hostname;
  const entry = await resolver.resolve(hostname);

  if (!entry) {
    logger.warn('Hostname not found', { hostname });
    return res.status(404).json({ error: 'Not found' });
  }

  // Route to origin based on artifact type
  logger.info('Routing to origin', { hostname, origin: entry.origin, type: entry.artifactType });

  if (entry.artifactType === 'node_runtime') {
    return proxyRequest(req, res, entry.origin);
  }

  const parsed = parseS3Origin(entry.origin);
  if (!parsed) {
    return res.status(502).json({ error: 'Unsupported origin format' });
  }

  try {
    const object = await s3
      .getObject({
        Bucket: parsed.bucket,
        Key: parsed.key,
      })
      .promise();

    const body = object.Body as Buffer | Uint8Array | string | undefined;
    if (!body) {
      return res.status(404).json({ error: 'Artifact not found' });
    }

    if (Buffer.isBuffer(body)) {
      res.setHeader('Content-Type', object.ContentType || 'text/html; charset=utf-8');
      return res.send(body);
    }

    if (typeof body === 'string') {
      res.setHeader('Content-Type', object.ContentType || 'text/html; charset=utf-8');
      return res.send(body);
    }

    const buffer = Buffer.from(body);
    res.setHeader('Content-Type', object.ContentType || 'text/html; charset=utf-8');
    return res.send(buffer);
  } catch (error) {
    logger.error('Failed to fetch artifact from object storage', error as Error);
    return res.status(502).json({ error: 'Artifact fetch failed' });
  }
});

const server = app.listen(config.routerPort, () => {
  logger.info('Router listening', { port: config.routerPort });
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down');
  server.close(() => process.exit(0));
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down');
  server.close(() => process.exit(0));
});
