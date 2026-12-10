const db = require('../config/db');
const {
  VALID_PROVIDER_TYPES,
  isNonEmptyString,
  parseHexId
} = require('../utils/validators');

async function listProveedores(req, res, next) {
  try {
    const conditions = [];
    const params = [];

    if (req.query.tipo !== undefined && req.query.tipo !== '') {
      const tipo = String(req.query.tipo).trim().toUpperCase();
      if (!VALID_PROVIDER_TYPES.includes(tipo)) {
        return res.status(400).json({
          error: `tipo inválido. Valores permitidos: ${VALID_PROVIDER_TYPES.join(', ')}.`
        });
      }
      params.push(tipo);
      conditions.push(`tipo = $${params.length}`);
    }

    if (req.query.activo !== undefined && req.query.activo !== '') {
      const raw = String(req.query.activo).trim().toLowerCase();
      if (raw !== 'true' && raw !== 'false') {
        return res.status(400).json({ error: 'activo debe ser true o false.' });
      }
      params.push(raw === 'true');
      conditions.push(`activo = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT id_proveedor, nombre, contacto, tipo, activo
       FROM proveedores
       ${whereClause}
       ORDER BY tipo ASC, nombre ASC`,
      params
    );

    return res.status(200).json({ proveedores: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function createProveedor(req, res, next) {
  try {
    const { nombre, contacto, tipo, activo = true } = req.body || {};

    if (!isNonEmptyString(nombre)) {
      return res.status(400).json({ error: 'El nombre del proveedor es obligatorio.' });
    }

    if (!isNonEmptyString(contacto)) {
      return res.status(400).json({ error: 'El contacto del proveedor es obligatorio.' });
    }

    const normalizedTipo = typeof tipo === 'string' ? tipo.trim().toUpperCase() : '';
    if (!VALID_PROVIDER_TYPES.includes(normalizedTipo)) {
      return res.status(400).json({
        error: `El tipo de proveedor debe ser uno de: ${VALID_PROVIDER_TYPES.join(', ')}.`
      });
    }

    if (typeof activo !== 'boolean') {
      return res.status(400).json({ error: 'activo debe ser un valor booleano.' });
    }

    const inserted = await db.query(
      `INSERT INTO proveedores (nombre, contacto, tipo, activo)
       VALUES ($1, $2, $3, $4)
       RETURNING id_proveedor, nombre, contacto, tipo, activo`,
      [nombre.trim(), contacto.trim(), normalizedTipo, activo]
    );

    return res.status(201).json({ proveedor: inserted.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function updateProveedor(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de proveedor inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const existingResult = await db.query(
      'SELECT * FROM proveedores WHERE id_proveedor = $1',
      [id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Proveedor no encontrado.' });
    }

    const current = existingResult.rows[0];
    const body = req.body || {};

    let nextNombre = current.nombre;
    if (body.nombre !== undefined) {
      if (!isNonEmptyString(body.nombre)) {
        return res.status(400).json({ error: 'El nombre del proveedor no puede estar vacío.' });
      }
      nextNombre = body.nombre.trim();
    }

    let nextContacto = current.contacto;
    if (body.contacto !== undefined) {
      if (!isNonEmptyString(body.contacto)) {
        return res.status(400).json({ error: 'El contacto del proveedor no puede estar vacío.' });
      }
      nextContacto = body.contacto.trim();
    }

    let nextTipo = current.tipo;
    if (body.tipo !== undefined) {
      const normalizedTipo = typeof body.tipo === 'string' ? body.tipo.trim().toUpperCase() : '';
      if (!VALID_PROVIDER_TYPES.includes(normalizedTipo)) {
        return res.status(400).json({
          error: `El tipo de proveedor debe ser uno de: ${VALID_PROVIDER_TYPES.join(', ')}.`
        });
      }
      nextTipo = normalizedTipo;
    }

    let nextActivo = current.activo;
    if (body.activo !== undefined) {
      if (typeof body.activo !== 'boolean') {
        return res.status(400).json({ error: 'activo debe ser un valor booleano.' });
      }
      nextActivo = body.activo;
    }

    const updated = await db.query(
      `UPDATE proveedores
       SET nombre = $1, contacto = $2, tipo = $3, activo = $4
       WHERE id_proveedor = $5
       RETURNING id_proveedor, nombre, contacto, tipo, activo`,
      [nextNombre, nextContacto, nextTipo, nextActivo, id]
    );

    return res.status(200).json({ proveedor: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function deleteProveedor(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de proveedor inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const existingResult = await db.query(
      'SELECT id_proveedor FROM proveedores WHERE id_proveedor = $1',
      [id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Proveedor no encontrado.' });
    }

    const prodCount = await db.query(
      'SELECT COUNT(*)::int AS total FROM productos WHERE id_proveedor = $1',
      [id]
    );

    if (prodCount.rows[0].total > 0) {
      const deactivated = await db.query(
        `UPDATE proveedores
         SET activo = FALSE
         WHERE id_proveedor = $1
         RETURNING id_proveedor, nombre, contacto, tipo, activo`,
        [id]
      );
      return res.status(200).json({
        mensaje: 'El proveedor tiene productos asociados, por lo que fue desactivado en lugar de eliminarse.',
        desactivado: true,
        proveedor: deactivated.rows[0]
      });
    }

    await db.query('DELETE FROM proveedores WHERE id_proveedor = $1', [id]);
    return res.status(200).json({
      mensaje: 'Proveedor eliminado correctamente.',
      desactivado: false,
      id_proveedor: id
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProveedores,
  createProveedor,
  updateProveedor,
  deleteProveedor
};
