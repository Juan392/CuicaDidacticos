const VALID_ROLES = ['ESTUDIANTE', 'DOCENTE', 'ADMIN'];
const VALID_PROVIDER_TYPES = ['ESCUELA', 'EXTERNO'];
const VALID_ORDER_STATES = ['PENDIENTE', 'CONFIRMADO', 'ENTREGADO', 'CANCELADO'];

function createHttpError(statusCode, message, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (details) err.details = details;
  return err;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidEmail(value) {
  if (typeof value !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function parseHexId(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  if (!/^[0-9a-f]{8}$/.test(trimmed)) return null;
  return trimmed;
}

function parsePositiveInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function parseNonNegativeInt(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) return null;
  return num;
}

function parseNonNegativeNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return roundMoney(num);
}

function parseDiscountPercent(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 100) return null;
  return roundMoney(num);
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function roundMoney(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

module.exports = {
  VALID_ROLES,
  VALID_PROVIDER_TYPES,
  VALID_ORDER_STATES,
  createHttpError,
  isNonEmptyString,
  isValidEmail,
  parseHexId,
  parsePositiveInt,
  parseNonNegativeInt,
  parseNonNegativeNumber,
  parseDiscountPercent,
  isValidDateString,
  roundMoney
};
