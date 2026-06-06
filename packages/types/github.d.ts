export interface GitHubApp {
    id: number;
    name: string;
    privateKey: string;
    webhookSecret: string;
}
export interface GitHubInstallation {
    id: number;
    userId: string;
    installationId: number;
    appId: number;
    repositories: string[];
    permissions: {
        contents: 'read' | 'write';
        metadata: 'read';
        webhooks: 'write';
    };
    createdAt: Date;
    updatedAt: Date;
}
export interface GitHubRepository {
    id: number;
    name: string;
    fullName: string;
    owner: string;
    url: string;
    isPrivate: boolean;
    defaultBranch: string;
}
export interface GitHubWebhookPayload {
    action?: string;
    ref?: string;
    before?: string;
    after?: string;
    repository?: GitHubRepository;
    pusher?: {
        name: string;
        email: string;
    };
    commits?: Array<{
        id: string;
        message: string;
        author: {
            name: string;
            email: string;
        };
    }>;
    installation?: {
        id: number;
    };
}
//# sourceMappingURL=github.d.ts.map