import { Pool, PoolClient, QueryResult } from 'pg';
import dotenv from 'dotenv';
import { logger } from '../utils/logger';

dotenv.config();

// Database configuration
const poolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'clinic_db',
  user: process.env.DB_USER || 'clinic_user',
  password: process.env.DB_PASSWORD || 'clinic_password',
  max: 20, // Maximum number of clients in the pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
};

// Create connection pool
const pool = new Pool(poolConfig);

// Pool error handling
pool.on('error', (err: Error) => {
  logger.error('Unexpected error on idle client', err);
  process.exit(-1);
});

pool.on('connect', () => {
  logger.info('New client connected to database');
});

pool.on('remove', () => {
  logger.info('Client removed from pool');
});

/**
 * Initialize database connection
 */
export async function initializeDatabase(): Promise<void> {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    logger.info(`Database connected at: ${result.rows[0].now}`);
    client.release();
  } catch (error) {
    logger.error('Failed to connect to database:', error);
    throw error;
  }
}

/**
 * Execute a query
 */
export async function query<T = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  
  try {
    const result = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    
    if (duration > 1000) {
      logger.warn(`Slow query (${duration}ms): ${text}`);
    }
    
    return result;
  } catch (error) {
    logger.error('Query error:', { text, params, error });
    throw error;
  }
}

/**
 * Get a client from the pool (for transactions)
 */
export async function getClient(): Promise<PoolClient> {
  return await pool.connect();
}

/**
 * Execute a transaction
 */
export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Check if user has permission
 */
export async function checkUserPermission(
  userId: number,
  permissionName: string
): Promise<boolean> {
  try {
    const result = await query<{ user_has_permission: boolean }>(
      'SELECT user_has_permission($1, $2) as user_has_permission',
      [userId, permissionName]
    );
    return result.rows[0]?.user_has_permission || false;
  } catch (error) {
    logger.error('Error checking permission:', error);
    return false;
  }
}

/**
 * Get user permissions
 */
export async function getUserPermissions(userId: number): Promise<string[]> {
  try {
    const result = await query<{ permission_name: string }>(
      `SELECT DISTINCT p.name as permission_name
       FROM v_user_permissions vup
       WHERE vup.user_id = $1 AND vup.has_permission = true`,
      [userId]
    );
    return result.rows.map(row => row.permission_name);
  } catch (error) {
    logger.error('Error getting user permissions:', error);
    return [];
  }
}

/**
 * Clean expired sessions
 */
export async function cleanExpiredSessions(): Promise<number> {
  try {
    const result = await query<{ clean_expired_sessions: number }>(
      'SELECT clean_expired_sessions() as clean_expired_sessions'
    );
    return result.rows[0]?.clean_expired_sessions || 0;
  } catch (error) {
    logger.error('Error cleaning expired sessions:', error);
    return 0;
  }
}

/**
 * Calculate daily statistics
 */
export async function calculateDailyStats(date: string) {
  try {
    const result = await query(
      'SELECT * FROM calculate_daily_stats($1)',
      [date]
    );
    return result.rows[0];
  } catch (error) {
    logger.error('Error calculating daily stats:', error);
    throw error;
  }
}

/**
 * Close the database pool
 */
export async function closeDatabase(): Promise<void> {
  await pool.end();
  logger.info('Database pool closed');
}

// Export the pool for direct access if needed
export { pool };

export default {
  query,
  getClient,
  transaction,
  initializeDatabase,
  closeDatabase,
  checkUserPermission,
  getUserPermissions,
  cleanExpiredSessions,
  calculateDailyStats
};
