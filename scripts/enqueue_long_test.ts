import 'dotenv/config';
import { createClient } from 'redis';
import { createProject, createBuild, createDeployment } from '@mip/db';
import { generateProjectId, generateBuildId, generateDeploymentId } from '@mip/utils';

async function main() {
  const projectId = generateProjectId();
  const buildId = generateBuildId();
  const deploymentId = generateDeploymentId();

  await createProject({
    id: projectId,
    userId: 'dev-user',
    name: 'long-test-project',
    slug: `long-test-${projectId}`,
    gitHubInstallationId: null as any,
    repositoryName: 'Hello-World',
    repositoryUrl: 'https://github.com/octocat/Hello-World.git',
    defaultBranch: 'master',
    buildCommand: 'for i in 1 5; do echo "LOG_LINE:$i"; sleep 1; done; mkdir -p dist && printf "<html><body>ok</body></html>" > dist/index.html',
    outputDirectory: 'dist',
    framework: 'custom',
    deploymentType: 'static',
  } as any);

  await createBuild({ id: buildId, projectId, commitSha: '', commitMessage: 'long test', branch: 'master', state: 'queued' });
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
    buildCommand: 'for i in 1 5; do echo "LOG_LINE:$i"; sleep 1; done; mkdir -p dist && printf "<html><body>ok</body></html>" > dist/index.html',
    outputDirectory: 'dist',
    framework: 'custom',
    deploymentType: 'static',
    environmentVariables: {},
    secrets: {},
  };

  await client.lPush('build_jobs', JSON.stringify(job));
  console.log('Queued long build job', buildId);
  await client.disconnect();
  console.log(`Tail logs: curl -N http://localhost:3000/api/builds/${buildId}/logs/stream`);
}

main().catch((e) => { console.error(e); process.exit(1); });
