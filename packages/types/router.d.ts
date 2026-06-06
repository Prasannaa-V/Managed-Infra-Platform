export interface RoutingEntry {
    hostname: string;
    projectId: string;
    deploymentId: string;
    artifactType: 'static' | 'node_runtime';
    origin: string;
    tlsCertificateId?: string;
    healthy: boolean;
    lastHealthCheck: Date;
}
export interface RoutingTable {
    entries: RoutingEntry[];
    version: number;
    updatedAt: Date;
}
//# sourceMappingURL=router.d.ts.map