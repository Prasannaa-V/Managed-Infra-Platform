export type DeploymentState = 'queued' | 'preparing' | 'building' | 'uploading' | 'routing' | 'healthy' | 'failed' | 'canceled' | 'rolled_back';
export interface Build {
    id: string;
    projectId: string;
    commitSha: string;
    commitMessage: string;
    branch: string;
    state: DeploymentState;
    startedAt?: Date;
    completedAt?: Date;
    errorMessage?: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface Artifact {
    id: string;
    buildId: string;
    deploymentId: string;
    artifactType: 'static' | 'node_runtime' | 'docker';
    storageKey: string;
    size: number;
    createdAt: Date;
}
export interface Deployment {
    id: string;
    buildId: string;
    projectId: string;
    state: DeploymentState;
    currentOrigin?: string;
    previousOrigin?: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface DeploymentLog {
    id: string;
    buildId: string;
    chunk: string;
    timestamp: Date;
    stream: 'stdout' | 'stderr';
}
//# sourceMappingURL=deployment.d.ts.map