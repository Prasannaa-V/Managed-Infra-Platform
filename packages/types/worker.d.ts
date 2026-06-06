export interface WorkerJob {
    id: string;
    buildId: string;
    projectId: string;
    type: 'build' | 'cleanup';
    status: 'pending' | 'running' | 'completed' | 'failed' | 'canceled';
    payload: BuildJobPayload;
    retries: number;
    maxRetries: number;
    createdAt: Date;
    startedAt?: Date;
    completedAt?: Date;
}
export interface BuildJobPayload {
    buildId: string;
    deploymentId: string;
    projectId: string;
    repositoryUrl: string;
    commitSha: string;
    branch: string;
    buildCommand: string;
    outputDirectory: string;
    framework: string;
    deploymentType: 'static' | 'node_runtime';
    environmentVariables: Record<string, string>;
    secrets: Record<string, string>;
}
export interface WorkerStatus {
    workerId: string;
    hostname: string;
    status: 'healthy' | 'busy' | 'unhealthy';
    activeJobs: number;
    maxConcurrency: number;
    lastHeartbeat: Date;
    dockerInfo: {
        version: string;
        osType: string;
    };
}
//# sourceMappingURL=worker.d.ts.map