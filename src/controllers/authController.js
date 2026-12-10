const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const { isNonEmptyString, isValidEmail } = require('../utils/validators');

const BCRYPT_ROUNDS = 10;

function signToken(usuario) {
  return jwt.sign(
    {
      id_usuario: usuario.id_usuario,
      correo: usuario.correo,
      rol: usuario.rol
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function login(req, res, next) {
  try {
    const { correo, password } = req.body || {};

    if (!isValidEmail(correo) || !isNonEmptyString(password)) {
      return res.status(400).json({
        error: 'Debes proporcionar un correo válido y una contraseña.'
      });
    }

    const result = await db.query(
      `SELECT id_usuario, nombre, correo, password_hash, rol, activo
       FROM usuarios
       WHERE LOWER(correo) = LOWER($1)`,
      [correo.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const usuario = result.rows[0];

    if (!usuario.activo) {
      return res.status(403).json({
        error: 'La cuenta se encuentra desactivada. Contacta al administrador.'
      });
    }

    const passwordMatches = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const token = signToken(usuario);

    return res.status(200).json({
      token,
      rol: usuario.rol,
      usuario: {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function register(req, res, next) {
  try {
    const { nombre, correo, password } = req.body || {};

    if (!isNonEmptyString(nombre) || nombre.trim().length < 2) {
      return res.status(400).json({ error: 'El nombre es obligatorio (mínimo 2 caracteres).' });
    }

    if (!isValidEmail(correo)) {
      return res.status(400).json({ error: 'El correo electrónico no es válido.' });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        error: 'La contraseña es obligatoria y debe tener al menos 6 caracteres.'
      });
    }

    const normalizedEmail = correo.trim().toLowerCase();
    const existing = await db.query(
      'SELECT id_usuario FROM usuarios WHERE LOWER(correo) = LOWER($1)',
      [normalizedEmail]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // El registro público siempre crea cuentas con rol ESTUDIANTE
    const inserted = await db.query(
      `INSERT INTO usuarios (nombre, correo, password_hash, rol, activo)
       VALUES ($1, $2, $3, 'ESTUDIANTE', TRUE)
       RETURNING id_usuario, nombre, correo, rol, activo, creado_en`,
      [nombre.trim(), normalizedEmail, passwordHash]
    );

    const usuario = inserted.rows[0];
    const token = signToken(usuario);

    return res.status(201).json({
      token,
      rol: usuario.rol,
      usuario: {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol,
        creado_en: usuario.creado_en
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return res.status(200).json({ usuario: req.user });
}

module.exports = {
  login,
  register,
  me
};
