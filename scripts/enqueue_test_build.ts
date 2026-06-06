import 'dotenv/config';
import { createClient } from 'redis';
import {
  createProject,
  createBuild,
  createDeployment,
  query,
} from '@mip/db';
import { generateProjectId, generateBuildId, generateDeploymentId } from '@mip/utils';

async function main() {
  const projectId = generateProjectId();
  const buildId = generateBuildId();
  const deploymentId = generateDeploymentId();

  console.log('Creating project', projectId);
  await createProject({
    id: projectId,
    userId: 'dev-user',
    name: 'test-project',
    slug: `test-${projectId}`,
    gitHubInstallationId: null as any,
    repositoryName: 'Hello-World',
    repositoryUrl: 'https://github.com/octocat/Hello-World.git',
    defaultBranch: 'master',
    buildCommand: 'mkdir -p dist && printf "<!doctype html><html><body>runtime ok</body></html>" > dist/index.html',
    outputDirectory: 'dist',
    framework: 'custom',
    deploymentType: 'static',
  } as any);

  console.log('Creating build', buildId);
  await createBuild({ id: buildId, projectId, commitSha: '', commitMessage: 'test', branch: 'master', state: 'queued' });

  console.log('Creating deployment', deploymentId);
  await createDeployment({ id: deploymentId, buildId, projectId, state: 'queued' });

  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  const client = createClient({ url: redisUrl });
  client.on('error', (e) => console.error('redis error', e));
  await client.connect();

  const job = {
    type: 'build',
    buildId,
    deploymentId,
    projectId,
    repositoryUrl: 'https://github.com/octocat/Hello-World.git',
    commitSha: '',
    branch: 'master',
    buildCommand: 'mkdir -p dist && printf "<!doctype html><html><body>runtime ok</body></html>" > dist/index.html',
    outputDirectory: 'dist',
    framework: 'custom',
    deploymentType: 'static',
    environmentVariables: {},
    secrets: {},
  };

  await client.lPush('build_jobs', JSON.stringify(job));
  console.log('Queued build job', buildId);
  await client.disconnect();

  console.log('Now you can tail logs with:');
  console.log(`curl -N http://localhost:3000/api/builds/${buildId}/logs/stream`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
