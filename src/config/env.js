const dotenv = require('dotenv');

dotenv.config();

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

function parsePercent(value, fallback = 15) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return fallback;
  }
  return parsed;
}

const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  dbSsl: parseBoolean(process.env.DB_SSL, process.env.NODE_ENV === 'production'),
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_tec_cuicalli_cambiar_en_produccion',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  docenteDiscountPercent: parsePercent(process.env.DOCENTE_DISCOUNT_PERCENT, 15),
  corsOrigin: process.env.CORS_ORIGIN || '*'
};

if (env.nodeEnv === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
  throw new Error('JWT_SECRET debe estar configurado con al menos 16 caracteres en producción.');
}

module.exports = env;
