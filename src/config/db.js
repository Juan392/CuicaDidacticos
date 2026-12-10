const { Pool } = require('pg');
const env = require('./env');

function isCloudManagedHost(rawUrl) {
  if (!rawUrl) return false;
  try {
    const { hostname } = new URL(rawUrl);
    return (
      hostname.endsWith('.supabase.co') ||
      hostname.endsWith('.supabase.com') ||
      hostname.endsWith('.neon.tech') ||
      hostname.endsWith('.render.com')
    );
  } catch {
    return false;
  }
}

function normalizeConnectionString(rawUrl, useSsl) {
  if (!rawUrl || !useSsl) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    // Evita que pg-connection-string trate sslmode=require como verify-full
    // cuando ya gestionamos SSL explícitamente con rejectUnauthorized: false.
    parsed.searchParams.delete('sslmode');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function buildPoolConfig(customEnv = env) {
  const autoSsl = isCloudManagedHost(customEnv.databaseUrl);
  const useSsl = Boolean(customEnv.dbSsl || autoSsl);
  const ssl = useSsl ? { rejectUnauthorized: false } : false;

  const baseOptions = {
    max: Number(process.env.DB_POOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl
  };

  if (customEnv.databaseUrl) {
    return {
      ...baseOptions,
      connectionString: normalizeConnectionString(customEnv.databaseUrl, useSsl)
    };
  }

  return {
    ...baseOptions,
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT) || 5432,
    database: process.env.PGDATABASE || 'tec_cuicalli',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || ''
  };
}

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  console.error('Error inesperado en cliente inactivo de PostgreSQL:', err.message);
});

const db = {
  pool,
  buildPoolConfig,
  normalizeConnectionString,
  isCloudManagedHost,
  query(text, params) {
    return pool.query(text, params);
  },
  getClient() {
    return pool.connect();
  }
};

module.exports = db;
