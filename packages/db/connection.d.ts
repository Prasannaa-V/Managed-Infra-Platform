import pg from 'pg';
export declare function query(text: string, params?: any[]): Promise<any>;
export declare function getClient(): Promise<pg.PoolClient>;
export declare function transaction<T>(callback: (client: pg.PoolClient) => Promise<T>): Promise<T>;
export declare function disconnect(): Promise<void>;
//# sourceMappingURL=connection.d.ts.map