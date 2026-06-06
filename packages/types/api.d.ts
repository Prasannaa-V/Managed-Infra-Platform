export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
    };
}
export interface CreateProjectRequest {
    name: string;
    repositoryUrl: string;
    installationId: number;
    defaultBranch: string;
    buildCommand: string;
    outputDirectory: string;
    framework: string;
    deploymentType: 'static' | 'node_runtime';
}
export interface CreateDeploymentRequest {
    projectId: string;
    commitSha: string;
    branch: string;
}
export interface CreateDomainRequest {
    projectId: string;
    domain: string;
    isCustom: boolean;
}
export interface SetEnvironmentVariablesRequest {
    projectId: string;
    variables: Array<{
        key: string;
        value: string;
        isSecret: boolean;
    }>;
}
//# sourceMappingURL=api.d.ts.map