import AWS from 'aws-sdk';
import { BuildJobPayload } from '@mip/types';
import { logger } from '@mip/utils';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, readdir, stat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { config } from './config';
import { DockerClient } from './docker-client';

export interface BuildResult {
  objectKey: string;
  size: number;
  logs: string;
}

export class Builder {
  public docker: DockerClient;
  private s3: AWS.S3;

  constructor() {
    this.docker = new DockerClient();
    const endpoint = new AWS.Endpoint(config.minioEndpoint);
    this.s3 = new AWS.S3({
      endpoint,
      accessKeyId: config.minioAccessKey,
      secretAccessKey: config.minioSecretKey,
      s3ForcePathStyle: true,
      signatureVersion: 'v4',
    });
  }

  async build(payload: BuildJobPayload): Promise<BuildResult> {
    logger.info('Starting build', {
      buildId: payload.buildId,
      deploymentId: payload.deploymentId,
      projectId: payload.projectId,
      repository: payload.repositoryUrl,
    });

    try {
      await this.s3.headBucket({ Bucket: config.minioBucket }).promise();
    } catch {
      await this.s3.createBucket({ Bucket: config.minioBucket }).promise();
    }

    const workspaceRoot = await mkdtemp(path.join(os.tmpdir(), 'mip-build-'));
    const extractedRoot = path.join(workspaceRoot, 'artifacts');

    await mkdir(extractedRoot, { recursive: true });

    let containerId = '';
    let logs = '';

    try {
      const buildExecution = await this.docker.runBuildContainer({
        repositoryUrl: payload.repositoryUrl,
        commitSha: payload.commitSha,
        branch: payload.branch,
        buildCommand: payload.buildCommand || 'npm run build',
        outputDirectory: payload.outputDirectory || 'dist',
        environmentVariables: payload.environmentVariables,
        secrets: payload.secrets,
      });

      containerId = buildExecution.containerId;
      logs = buildExecution.logs;

      if (buildExecution.exitCode !== 0) {
        const error = new Error(`Build container exited with code ${buildExecution.exitCode}`) as Error & {
          logs?: string;
        };
        error.logs = logs;
        throw error;
      }

      await this.docker.copyPathFromContainer(containerId, '/workspace/output', extractedRoot);

      const uploadedKey = await this.uploadArtifactsFromDirectory(
        payload.deploymentId,
        extractedRoot,
        config.minioBucket
      );

      logger.info('Build completed', { buildId: payload.buildId, containerId });
      return {
        objectKey: uploadedKey,
        size: await this.directorySize(extractedRoot),
        logs,
      };
    } catch (error) {
      const normalizedError = error instanceof Error ? error : new Error('Build failed');
      const errorWithLogs = normalizedError as Error & { logs?: string };

      if (!errorWithLogs.logs && logs) {
        errorWithLogs.logs = logs;
      }

      throw normalizedError;
    } finally {
      if (containerId) {
        await this.docker.removeContainer(containerId).catch((error) => {
          logger.warn('Failed to remove build container', error as Error);
        });
      }

      await this.docker.cleanupDirectory(workspaceRoot).catch(() => undefined);
    }
  }

  private async uploadArtifactsFromDirectory(
    deploymentId: string,
    directoryPath: string,
    bucket: string
  ): Promise<string> {
    const files = await this.collectFiles(directoryPath);
    if (files.length === 0) {
      throw new Error(`No build artifacts found in ${directoryPath}`);
    }

    let entryObjectKey = '';

    for (const filePath of files) {
      const relativePath = path.relative(directoryPath, filePath).split(path.sep).join('/');
      const objectKey = `deployments/${deploymentId}/${relativePath}`;
      const body = await readFile(filePath);
      const contentType = this.getContentType(relativePath);

      await this.s3
        .putObject({
          Bucket: bucket,
          Key: objectKey,
          Body: body,
          ContentType: contentType,
        })
        .promise();

      if (!entryObjectKey && relativePath.endsWith('index.html')) {
        entryObjectKey = objectKey;
      }
    }

    if (!entryObjectKey) {
      entryObjectKey = `deployments/${deploymentId}/${path.basename(files[0])}`;
    }

    return entryObjectKey;
  }

  private async collectFiles(directoryPath: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await readdir(directoryPath, { withFileTypes: true });

    for (const entry of entries) {
      const resolvedPath = path.join(directoryPath, entry.name);
      if (entry.isDirectory()) {
        const nestedFiles = await this.collectFiles(resolvedPath);
        files.push(...nestedFiles);
        continue;
      }

      if (entry.isFile()) {
        files.push(resolvedPath);
      }
    }

    return files;
  }

  private async directorySize(directoryPath: string): Promise<number> {
    const files = await this.collectFiles(directoryPath);
    let totalSize = 0;

    for (const filePath of files) {
      const stats = await stat(filePath);
      totalSize += stats.size;
    }

    return totalSize;
  }

  async downloadArtifactsToDirectory(
    deploymentId: string,
    directoryPath: string,
    bucket: string = config.minioBucket
  ): Promise<void> {
    logger.info('Downloading artifacts from object storage', { deploymentId, directoryPath });

    const prefix = `deployments/${deploymentId}/`;
    let continuationToken: string | undefined = undefined;
    let hasMore = true;
    let totalFiles = 0;

    while (hasMore) {
      const response = await this.s3
        .listObjectsV2({
          Bucket: bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        })
        .promise();

      if (response.Contents && response.Contents.length > 0) {
        for (const obj of response.Contents) {
          if (!obj.Key) continue;
          const relativePath = obj.Key.slice(prefix.length);
          const filePath = path.join(directoryPath, relativePath);

          await mkdir(path.dirname(filePath), { recursive: true });
          const data = await this.s3.getObject({ Bucket: bucket, Key: obj.Key }).promise();

          if (data.Body) {
            await writeFile(filePath, data.Body as Buffer);
            totalFiles++;
          }
        }
      }

      if (response.IsTruncated) {
        continuationToken = response.NextContinuationToken;
      } else {
        hasMore = false;
      }
    }

    logger.info('Downloaded all artifacts', { deploymentId, totalFiles });
  }

  private getContentType(fileName: string): string {
    if (fileName.endsWith('.html')) return 'text/html; charset=utf-8';
    if (fileName.endsWith('.css')) return 'text/css; charset=utf-8';
    if (fileName.endsWith('.js')) return 'application/javascript; charset=utf-8';
    if (fileName.endsWith('.json')) return 'application/json; charset=utf-8';
    if (fileName.endsWith('.svg')) return 'image/svg+xml';
    if (fileName.endsWith('.png')) return 'image/png';
    if (fileName.endsWith('.jpg') || fileName.endsWith('.jpeg')) return 'image/jpeg';
    return 'application/octet-stream';
  }
}
