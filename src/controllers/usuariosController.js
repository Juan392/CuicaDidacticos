const bcrypt = require('bcrypt');
const db = require('../config/db');
const {
  VALID_ROLES,
  isNonEmptyString,
  isValidEmail,
  parseHexId
} = require('../utils/validators');

const BCRYPT_ROUNDS = 10;

async function listUsuarios(req, res, next) {
  try {
    const result = await db.query(
      `SELECT id_usuario, nombre, correo, rol, activo, creado_en
       FROM usuarios
       ORDER BY id_usuario ASC`
    );
    return res.status(200).json({ usuarios: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function createUsuario(req, res, next) {
  try {
    const { nombre, correo, password, rol, activo = true } = req.body || {};

    if (!isNonEmptyString(nombre) || nombre.trim().length < 2) {
      return res.status(400).json({ error: 'El nombre es obligatorio (mínimo 2 caracteres).' });
    }

    if (!isValidEmail(correo)) {
      return res.status(400).json({ error: 'El correo electrónico no es válido.' });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    const normalizedRole = typeof rol === 'string' ? rol.trim().toUpperCase() : '';
    if (!VALID_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        error: `rol inválido. Valores permitidos: ${VALID_ROLES.join(', ')}.`
      });
    }

    if (typeof activo !== 'boolean') {
      return res.status(400).json({ error: 'activo debe ser un valor booleano.' });
    }

    const normalizedEmail = correo.trim().toLowerCase();
    const existing = await db.query(
      'SELECT id_usuario FROM usuarios WHERE LOWER(correo) = LOWER($1)',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo.' });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const inserted = await db.query(
      `INSERT INTO usuarios (nombre, correo, password_hash, rol, activo)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_usuario, nombre, correo, rol, activo, creado_en`,
      [nombre.trim(), normalizedEmail, passwordHash, normalizedRole, activo]
    );

    return res.status(201).json({ usuario: inserted.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function toggleActivoUsuario(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de usuario inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const { activo } = req.body || {};
    if (typeof activo !== 'boolean') {
      return res.status(400).json({ error: 'activo debe ser un valor booleano.' });
    }

    if (id === req.user.id_usuario && activo === false) {
      return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta de administrador.' });
    }

    const updated = await db.query(
      `UPDATE usuarios
       SET activo = $1
       WHERE id_usuario = $2
       RETURNING id_usuario, nombre, correo, rol, activo, creado_en`,
      [activo, id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    return res.status(200).json({ usuario: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsuarios,
  createUsuario,
  toggleActivoUsuario
};
