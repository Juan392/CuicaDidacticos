const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');

async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({
        error: 'Acceso no autorizado. Debes iniciar sesión y enviar un token Bearer válido.'
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      return res.status(401).json({
        error: 'Token inválido o expirado. Inicia sesión nuevamente.'
      });
    }

    const result = await db.query(
      'SELECT id_usuario, nombre, correo, rol, activo FROM usuarios WHERE id_usuario = $1',
      [payload.id_usuario]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Usuario no encontrado.' });
    }

    const usuario = result.rows[0];
    if (!usuario.activo) {
      return res.status(403).json({ error: 'La cuenta de usuario se encuentra desactivada.' });
    }

    req.user = {
      id_usuario: usuario.id_usuario,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Autenticación requerida.' });
    }

    if (!allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({
        error: `Acceso denegado. Esta operación requiere uno de los siguientes roles: ${allowedRoles.join(', ')}.`
      });
    }

    return next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles
};
