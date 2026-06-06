import {
  appendDeploymentLog,
  query,
  updateBuildCompletion,
  updateBuildState,
  updateDeploymentOrigin,
  updateDeploymentState,
  getEnvironmentVariables,
} from '@mip/db';
import type { BuildJobPayload } from '@mip/types';
import { generateArtifactId, generateId, logger } from '@mip/utils';
import { createClient, RedisClientType } from 'redis';
import { config } from './config';
import { Builder } from './builder';

interface BuildQueueJob extends BuildJobPayload {
  type: 'build';
  attempt?: number;  // 1-indexed, added on first enqueue
}

export class QueueConsumer {
  private isRunning = false;
  private redisClient: RedisClientType;
  private builder: Builder;

  constructor() {
    this.redisClient = createClient({ url: config.redisUrl });
    this.builder = new Builder();
  }

  async start(): Promise<void> {
    this.isRunning = true;
    this.redisClient.on('error', (error) => logger.error('Worker redis client error', error));
    await this.redisClient.connect();
    logger.info('Queue consumer started');

    // Main event loop
    // 1. Poll Redis for jobs
    // 2. Dequeue and process jobs
    // 3. Handle retries and failures
    // 4. Update status in database

    while (this.isRunning) {
      await this.consumeJobs();
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    await this.redisClient.disconnect();
    logger.info('Queue consumer stopped');
  }

  private async consumeJobs(): Promise<void> {
    const response = await this.redisClient.brPop('build_jobs', 1);
    if (!response?.element) {
      return;
    }

    const rawJob = JSON.parse(response.element) as any;
    if (rawJob.type === 'rollback') {
      await this.handleRollbackJob(rawJob);
      return;
    }

    if (rawJob.type !== 'build') {
      logger.warn('Unknown job type skipped', { type: rawJob.type });
      return;
    }

    const job = rawJob as BuildQueueJob;

    // Ensure attempt counter is set
    job.attempt = (job.attempt ?? 0) + 1;

    try {
      logger.info('Processing build job', {
        buildId: job.buildId,
        deploymentId: job.deploymentId,
        projectId: job.projectId,
      });

      await updateBuildState(job.buildId, 'preparing');
      await updateDeploymentState(job.deploymentId, 'preparing');
      await this.publishLog(job.buildId, `[MIP] 🔧 Build started (attempt ${job.attempt}/3) — cloning repository...`);

      await updateBuildState(job.buildId, 'building');
      await updateDeploymentState(job.deploymentId, 'building');
      await this.publishLog(job.buildId, `[MIP] 📦 Running build command: ${job.buildCommand}`);
      const buildResult = await this.builder.build(job);
      await this.publishLog(job.buildId, `[MIP] ✅ Build succeeded — artifact size: ${(buildResult.size / 1024).toFixed(1)} KB`);

      if (buildResult.logs) {
        await appendDeploymentLog({
          buildId: job.buildId,
          chunk: buildResult.logs,
          stream: 'stdout',
        });

        // publish logs to Redis pub/sub for real-time streaming
        try {
          await this.redisClient.publish(
            `deployment_logs:${job.buildId}`,
            JSON.stringify({ chunk: buildResult.logs, stream: 'stdout', timestamp: new Date().toISOString() })
          );
        } catch (pubErr) {
          logger.warn('Failed to publish build logs to Redis', pubErr as any);
        }
      }

      await updateBuildState(job.buildId, 'uploading');
      await updateDeploymentState(job.deploymentId, 'uploading');
      await this.publishLog(job.buildId, `[MIP] ☁️  Uploading artifact to object storage...`);
      await query(
        `INSERT INTO artifacts (id, build_id, deployment_id, artifact_type, storage_key, size)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          generateArtifactId(),
          job.buildId,
          job.deploymentId,
          job.deploymentType === 'node_runtime' ? 'node_runtime' : 'static',
          buildResult.objectKey,
          buildResult.size,
        ]
      );

      await updateBuildState(job.buildId, 'routing');
      await updateDeploymentState(job.deploymentId, 'routing');
      await this.publishLog(job.buildId, `[MIP] 🌐 Configuring routing and activating deployment...`);

      let currentOrigin = `s3://${config.minioBucket}/${buildResult.objectKey}`;

      if (job.deploymentType === 'node_runtime') {
        await this.publishLog(job.buildId, `[MIP] 🚀 Starting Node.js runtime container...`);
        const runtimeDir = `/app/scratch/runtimes/${job.deploymentId}`;
        await this.builder.downloadArtifactsToDirectory(job.deploymentId, runtimeDir);
        const hostPort = await this.builder.docker.startRuntimeContainer({
          deploymentId: job.deploymentId,
          environmentVariables: job.environmentVariables || {},
          secrets: job.secrets || {},
        });
        currentOrigin = `http://host.docker.internal:${hostPort}`;

        // Stop previous active container to reclaim resources
        try {
          const activeTarget = await query(
            `SELECT deployment_id FROM deployment_targets WHERE project_id = $1 AND is_active = TRUE LIMIT 1`,
            [job.projectId]
          );
          const oldDeploymentId = activeTarget.rows[0]?.deployment_id;
          if (oldDeploymentId && oldDeploymentId !== job.deploymentId) {
            await this.builder.docker.stopRuntimeContainer(oldDeploymentId);
            const oldRuntimeDir = `/app/scratch/runtimes/${oldDeploymentId}`;
            await this.builder.docker.cleanupDirectory(oldRuntimeDir).catch(() => undefined);
          }
        } catch (stopErr) {
          logger.warn('Failed to stop old runtime container', stopErr as any);
        }
      }

      await updateDeploymentOrigin(
        job.deploymentId,
        currentOrigin
      );

      const projectResult = await query('SELECT slug FROM projects WHERE id = $1', [job.projectId]);
      const projectSlug = projectResult.rows[0]?.slug || job.projectId;
      const defaultDomain = `${projectSlug}.localhost`;
      await query('DELETE FROM deployment_targets WHERE domain = $1', [defaultDomain]);
      await query(
        `INSERT INTO deployment_targets (id, project_id, domain, deployment_id, is_active)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [generateId(), job.projectId, defaultDomain, job.deploymentId]
      );

      // Invalidate Edge Router cache instantly
      await this.redisClient.publish('router_invalidation', JSON.stringify({ domain: defaultDomain }));

      await updateBuildCompletion(job.buildId, 'healthy');
      await updateDeploymentState(job.deploymentId, 'healthy');
      await this.publishLog(job.buildId, `[MIP] 🎉 Deployment is live!`);

      logger.info('Build job completed', {
        buildId: job.buildId,
        deploymentId: job.deploymentId,
      });
    } catch (error) {
      const normalizedError = error instanceof Error ? error : new Error('Unknown error');
      logger.error('Build job failed', normalizedError);
      const errorWithLogs = normalizedError as Error & { logs?: string };

      if (errorWithLogs.logs) {
        await appendDeploymentLog({
          buildId: job.buildId,
          chunk: errorWithLogs.logs,
          stream: 'stderr',
        })
          .catch((logError: unknown) => logger.warn('Failed to persist build logs', logError as Error));

        await this.publishLog(job.buildId, errorWithLogs.logs, 'stderr');
      }

      const MAX_ATTEMPTS = 3;
      if ((job.attempt ?? 1) < MAX_ATTEMPTS) {
        // Exponential backoff retry: 1s, 2s, 4s
        const delayMs = Math.pow(2, (job.attempt ?? 1) - 1) * 1000;
        logger.warn(`Build job failed, retrying in ${delayMs}ms (attempt ${job.attempt}/${MAX_ATTEMPTS})`, {
          buildId: job.buildId,
          error: normalizedError.message,
        });
        await this.publishLog(job.buildId, `[MIP] ⚠️  Build failed (attempt ${job.attempt}/${MAX_ATTEMPTS}). Retrying in ${delayMs / 1000}s...`, 'stderr');
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        // Re-enqueue with incremented attempt count
        await this.redisClient.lPush('build_jobs', JSON.stringify({ ...job }));
      } else {
        // Max retries exhausted — send to dead-letter queue
        await this.sendToDeadLetterQueue(job, normalizedError);
        await this.publishLog(job.buildId, `[MIP] ❌ Build failed after ${MAX_ATTEMPTS} attempts. Check dead-letter queue.`, 'stderr');
        await updateBuildCompletion(job.buildId, 'failed', normalizedError.message);
        await updateDeploymentState(job.deploymentId, 'failed');
      }
    }
  }

  private async handleRollbackJob(job: any): Promise<void> {
    try {
      logger.info('Processing rollback job', {
        projectId: job.projectId,
        deploymentId: job.deploymentId,
      });

      const deploymentResult = await query('SELECT * FROM deployments WHERE id = $1', [job.deploymentId]);
      const deployment = deploymentResult.rows[0];
      if (!deployment) {
        throw new Error(`Deployment not found: ${job.deploymentId}`);
      }

      const projectResult = await query('SELECT * FROM projects WHERE id = $1', [job.projectId]);
      const project = projectResult.rows[0];
      if (!project) {
        throw new Error(`Project not found: ${job.projectId}`);
      }

      const projectSlug = project.slug || project.id;
      const defaultDomain = `${projectSlug}.localhost`;

      let currentOrigin = deployment.current_origin;

      if (project.deployment_type === 'node_runtime') {
        const runtimeDir = `/app/scratch/runtimes/${job.deploymentId}`;
        await this.builder.downloadArtifactsToDirectory(job.deploymentId, runtimeDir);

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

        const hostPort = await this.builder.docker.startRuntimeContainer({
          deploymentId: job.deploymentId,
          environmentVariables,
          secrets,
        });
        currentOrigin = `http://host.docker.internal:${hostPort}`;

        // Stop the previous active container
        try {
          const activeTarget = await query(
            `SELECT deployment_id FROM deployment_targets WHERE project_id = $1 AND is_active = TRUE LIMIT 1`,
            [job.projectId]
          );
          const oldDeploymentId = activeTarget.rows[0]?.deployment_id;
          if (oldDeploymentId && oldDeploymentId !== job.deploymentId) {
            await this.builder.docker.stopRuntimeContainer(oldDeploymentId);
            const oldRuntimeDir = `/app/scratch/runtimes/${oldDeploymentId}`;
            await this.builder.docker.cleanupDirectory(oldRuntimeDir).catch(() => undefined);
          }
        } catch (stopErr) {
          logger.warn('Failed to stop old container during rollback', stopErr as any);
        }
      }

      if (currentOrigin !== deployment.current_origin) {
        await updateDeploymentOrigin(job.deploymentId, currentOrigin);
      }

      await query('DELETE FROM deployment_targets WHERE domain = $1', [defaultDomain]);
      await query(
        `INSERT INTO deployment_targets (id, project_id, domain, deployment_id, is_active)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [generateId(), job.projectId, defaultDomain, job.deploymentId]
      );

      await this.redisClient.publish('router_invalidation', JSON.stringify({ domain: defaultDomain }));

      logger.info('Rollback job completed successfully', {
        projectId: job.projectId,
        deploymentId: job.deploymentId,
      });
    } catch (error) {
      logger.error('Rollback job failed', error instanceof Error ? error : new Error('Unknown error'));
    }
  }
  /**
   * Publishes a log line to Redis pub/sub for real-time SSE streaming.
   * Also persists to the deployment_logs table.
   */
  private async publishLog(buildId: string, message: string, stream: 'stdout' | 'stderr' = 'stdout'): Promise<void> {
    const timestamp = new Date().toISOString();
    const payload = { chunk: message + '\n', stream, timestamp };
    try {
      await this.redisClient.publish(`deployment_logs:${buildId}`, JSON.stringify(payload));
    } catch (err) {
      logger.warn('Failed to publish log to Redis', err as any);
    }
    try {
      await appendDeploymentLog({ buildId, chunk: message + '\n', stream });
    } catch (err) {
      logger.warn('Failed to persist log to DB', err as any);
    }
  }

  /**
   * Sends a failed job to the build_jobs:failed dead-letter queue with full context.
   */
  private async sendToDeadLetterQueue(job: BuildQueueJob, error: Error): Promise<void> {
    const dlqEntry = {
      ...job,
      failedAt: new Date().toISOString(),
      errorMessage: error.message,
      errorStack: error.stack,
    };
    try {
      await this.redisClient.lPush('build_jobs:failed', JSON.stringify(dlqEntry));
      logger.warn('Job sent to dead-letter queue', {
        buildId: job.buildId,
        deploymentId: job.deploymentId,
        error: error.message,
      });
    } catch (dlqErr) {
      logger.error('Failed to write to dead-letter queue', dlqErr as any);
    }
  }
}
