import { logger } from '@mip/utils';
import { query } from '@mip/db';
import { RoutingEntry } from '@mip/types';

export class HostnameResolver {
  private cache: Map<string, RoutingEntry> = new Map();
  private cacheExpiry: Map<string, number> = new Map();

  async resolve(hostname: string): Promise<RoutingEntry | null> {
    const now = Date.now();
    const expiry = this.cacheExpiry.get(hostname);

    if (expiry && now < expiry) {
      return this.cache.get(hostname) || null;
    }

    logger.debug('Resolving hostname', { hostname });

    const result = await query(
      `SELECT dt.domain, dt.project_id, dt.deployment_id, d.current_origin, p.deployment_type
       FROM deployment_targets dt
       JOIN deployments d ON d.id = dt.deployment_id
       JOIN projects p ON p.id = dt.project_id
       WHERE dt.domain = $1
         AND dt.is_active = TRUE
         AND d.state = 'healthy'
       LIMIT 1`,
      [hostname]
    );

    const row = result.rows[0];
    if (!row || !row.current_origin) {
      return null;
    }

    const entry: RoutingEntry = {
      hostname: row.domain,
      projectId: row.project_id,
      deploymentId: row.deployment_id,
      artifactType: (row.deployment_type as 'static' | 'node_runtime') || 'static',
      origin: row.current_origin,
      healthy: true,
      lastHealthCheck: new Date(),
    };

    this.setCache(hostname, entry);
    return entry;
  }

  setCache(hostname: string, entry: RoutingEntry, ttlMs: number = 60000): void {
    this.cache.set(hostname, entry);
    this.cacheExpiry.set(hostname, Date.now() + ttlMs);
  }

  clearCache(hostname?: string): void {
    if (hostname) {
      this.cache.delete(hostname);
      this.cacheExpiry.delete(hostname);
    } else {
      this.cache.clear();
      this.cacheExpiry.clear();
    }
  }
}
