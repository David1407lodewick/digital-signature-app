import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env') });
export const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  clientDist: path.resolve(here, '../../client/dist'),
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-change-this-secret'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  databasePath: path.resolve(here, '../../', process.env.DATABASE_PATH || 'server/data/app.sqlite'),
};
if (!config.jwtSecret) throw new Error('JWT_SECRET wajib diatur pada production.');
if (config.nodeEnv === 'production' && config.jwtSecret.length < 32) throw new Error('JWT_SECRET production minimal 32 karakter.');
