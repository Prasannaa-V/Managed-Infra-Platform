export interface Project {
    id: string;
    name: string;
    slug: string;
    userId: string;
    gitHubInstallationId: number;
    repositoryName: string;
    repositoryUrl: string;
    defaultBranch: string;
    buildCommand: string;
    outputDirectory: string;
    framework: 'next' | 'react' | 'vue' | 'svelte' | 'angular' | 'node' | 'custom';
    deploymentType: 'static' | 'node_runtime' | 'hybrid';
    createdAt: Date;
    updatedAt: Date;
}
export interface Domain {
    id: string;
    projectId: string;
    domain: string;
    isCustom: boolean;
    verified: boolean;
    tlsCertificate?: string;
    tlsPrivateKey?: string;
    createdAt: Date;
    updatedAt: Date;
}
export interface EnvironmentVariable {
    id: string;
    projectId: string;
    key: string;
    value: string;
    isSecret: boolean;
    createdAt: Date;
}
export interface DeploymentTarget {
    id: string;
    projectId: string;
    domain: string;
    deploymentId: string;
    isActive: boolean;
    createdAt: Date;
}
//# sourceMappingURL=project.d.ts.map