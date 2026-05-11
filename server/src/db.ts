import pg from 'pg';
import { assertDb, config } from './config.js';

assertDb();

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 20,
});
