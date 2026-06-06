import Dockerode from 'dockerode';
import { mkdir, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { logger } from '@mip/utils';
import { config } from './config';

export interface BuildContainerOptions {
  repositoryUrl: string;
  commitSha: string;
  branch: string;
  buildCommand: string;
  outputDirectory: string;
  environmentVariables: Record<string, string>;
  secrets: Record<string, string>;
}

export interface BuildContainerResult {
  containerId: string;
  exitCode: number;
  logs: string;
}

export class DockerClient {
  private docker: Dockerode;

  constructor() {
    this.docker = new Dockerode(this.resolveDockerOptions());
  }

  private resolveDockerOptions(): Dockerode.DockerOptions {
    if (config.dockerHost.startsWith('unix://')) {
      return { socketPath: config.dockerHost.replace('unix://', '') };
    }

    const url = new URL(config.dockerHost);
    return {
      host: url.hostname,
      port: Number(url.port) || 2375,
      protocol: url.protocol.replace(':', '') as 'http' | 'https',
    };
  }

  private createBuildScript(): string {
    return [
      'set -eu',
      'apk add --no-cache git python3 make g++ >/dev/null',
      'corepack enable >/dev/null 2>&1 || true',
      'rm -rf /workspace/source /workspace/output',
      'mkdir -p /workspace/source /workspace/output',
      'git clone "$REPOSITORY_URL" /workspace/source',
      'cd /workspace/source',
      'if [ -n "${COMMIT_SHA:-}" ]; then git checkout "$COMMIT_SHA"; fi',
      'if [ -f package.json ]; then if [ -f pnpm-lock.yaml ]; then corepack pnpm install --frozen-lockfile; elif [ -f package-lock.json ]; then npm ci; elif [ -f yarn.lock ]; then corepack yarn install --frozen-lockfile; else npm install; fi; else echo "No package.json found; skipping dependency install"; fi',
      'sh -lc "$BUILD_COMMAND"',
      'if [ -d "$OUTPUT_DIRECTORY" ]; then cp -R "$OUTPUT_DIRECTORY"/. /workspace/output/; elif [ -f "$OUTPUT_DIRECTORY" ]; then cp "$OUTPUT_DIRECTORY" /workspace/output/; else echo "Missing output directory: $OUTPUT_DIRECTORY" >&2; exit 1; fi',
    ].join(' && ');
  }

  async runBuildContainer(options: BuildContainerOptions): Promise<BuildContainerResult> {
    await this.ensureImage('node:20-alpine');

    const container = await this.docker.createContainer({
      Image: 'node:20-alpine',
      Tty: false,
      WorkingDir: '/workspace',
      Env: [
        `REPOSITORY_URL=${options.repositoryUrl}`,
        `COMMIT_SHA=${options.commitSha}`,
        `BRANCH=${options.branch}`,
        `BUILD_COMMAND=${options.buildCommand}`,
        `OUTPUT_DIRECTORY=${options.outputDirectory}`,
        ...Object.entries(options.environmentVariables).map(([key, value]) => `${key}=${value}`),
        ...Object.entries(options.secrets).map(([key, value]) => `${key}=${value}`),
      ],
      Cmd: ['sh', '-lc', this.createBuildScript()],
      HostConfig: {
        AutoRemove: false,
        NetworkMode: 'host',
      },
    });

    try {
      await container.start();

      const waitResult = await container.wait();
      const logs = await this.collectContainerLogs(container.id);

      return {
        containerId: container.id,
        exitCode: waitResult.StatusCode ?? 0,
        logs,
      };
    } catch (error) {
      logger.error('Build container failed to start or run', error instanceof Error ? error : undefined);
      const logs = await this.collectContainerLogs(container.id).catch(() => '');

      return {
        containerId: container.id,
        exitCode: 1,
        logs,
      };
    }
  }

  private async ensureImage(image: string): Promise<void> {
    try {
      await this.docker.getImage(image).inspect();
      return;
    } catch {
      // Pull below.
    }

    await new Promise<void>((resolve, reject) => {
      this.docker.pull(image, (error: Error | null, stream: any) => {
        if (error || !stream) {
          reject(error || new Error(`Failed to pull image ${image}`));
          return;
        }

        this.docker.modem.followProgress(stream, (progressError: Error | null) => {
          if (progressError) {
            reject(progressError);
            return;
          }

          resolve();
        });
      });
    });
  }

  async collectContainerLogs(containerId: string): Promise<string> {
    const container = this.docker.getContainer(containerId);
    const logs = await container.logs({ stdout: true, stderr: true, follow: false });
    return Buffer.isBuffer(logs) ? this.decodeDockerLogs(logs) : String(logs);
  }

  private decodeDockerLogs(buffer: Buffer): string {
    if (buffer.length < 8 || buffer[1] !== 0 || buffer[2] !== 0 || buffer[3] !== 0) {
      return buffer.toString('utf8');
    }

    const chunks: string[] = [];
    let offset = 0;

    while (offset + 8 <= buffer.length) {
      const frameLength = buffer.readUInt32BE(offset + 4);
      offset += 8;

      if (offset + frameLength > buffer.length) {
        break;
      }

      const frame = buffer.subarray(offset, offset + frameLength).toString('utf8').trimEnd();
      if (frame) {
        chunks.push(frame);
      }

      offset += frameLength;
    }

    if (offset < buffer.length) {
      const trailing = buffer.subarray(offset).toString('utf8').trimEnd();
      if (trailing) {
        chunks.push(trailing);
      }
    }

    return chunks.join('\n');
  }

  async copyPathFromContainer(containerId: string, sourcePath: string, destinationPath: string): Promise<void> {
    const container = this.docker.getContainer(containerId);
    const archiveStream = await container.getArchive({ path: sourcePath });

    await mkdir(destinationPath, { recursive: true });

    await new Promise<void>((resolve, reject) => {
      const extractor = spawn('tar', ['-xf', '-', '-C', destinationPath], {
        stdio: ['pipe', 'inherit', 'inherit'],
      });

      archiveStream.pipe(extractor.stdin!);

      extractor.on('close', (code) => {
        if (code === 0) {
          resolve();
          return;
        }

        reject(new Error(`Failed to extract archive from container ${containerId}`));
      });

      extractor.on('error', reject);
      archiveStream.on('error', reject);
    });
  }

  async removeContainer(containerId: string): Promise<void> {
    const container = this.docker.getContainer(containerId);
    await container.remove({ force: true });
  }

  async cleanupDirectory(pathToRemove: string): Promise<void> {
    await rm(pathToRemove, { recursive: true, force: true });
  }

  async startRuntimeContainer(options: {
    deploymentId: string;
    environmentVariables: Record<string, string>;
    secrets: Record<string, string>;
  }): Promise<string> {
    await this.ensureImage('node:20-alpine');

    const name = `mip-runtime-${options.deploymentId}`;
    await this.stopRuntimeContainer(options.deploymentId);

    const hostDir = path.join(config.hostScratchDir || '/app/scratch', 'runtimes', options.deploymentId, 'output');

    logger.info('Creating runtime container', { name, hostDir });

    const container = await this.docker.createContainer({
      name,
      Image: 'node:20-alpine',
      WorkingDir: '/app',
      Cmd: ['sh', '-c', 'npm start || node index.js || node dist/index.js || node server.js'],
      Env: [
        'PORT=3000',
        ...Object.entries(options.environmentVariables).map(([k, v]) => `${k}=${v}`),
        ...Object.entries(options.secrets).map(([k, v]) => `${k}=${v}`),
      ],
      HostConfig: {
        Binds: [`${hostDir}:/app`],
        PortBindings: {
          '3000/tcp': [{ HostPort: '' }],
        },
        NetworkMode: 'default',
        ExtraHosts: ['host.docker.internal:host-gateway'],
      },
    });

    await container.start();

    // Wait 2 seconds to verify container didn't crash immediately
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const state = await container.inspect();
    if (!state.State.Running) {
      const logs = await this.collectContainerLogs(container.id).catch(() => '');
      await container.remove({ force: true }).catch(() => undefined);
      throw new Error(`Runtime container failed to start. Logs:\n${logs}`);
    }

    const hostPort = state.NetworkSettings.Ports['3000/tcp']?.[0]?.HostPort;
    if (!hostPort) {
      throw new Error('Runtime container started, but failed to bind host port.');
    }

    logger.info('Runtime container started successfully', { name, hostPort });
    return hostPort;
  }

  async stopRuntimeContainer(deploymentId: string): Promise<void> {
    const name = `mip-runtime-${deploymentId}`;
    logger.info('Stopping runtime container if exists', { name });
    try {
      const container = this.docker.getContainer(name);
      await container.stop({ t: 5 }).catch(() => undefined);
      await container.remove({ force: true }).catch(() => undefined);
    } catch (err) {
      // ignore not found
    }
  }
}
