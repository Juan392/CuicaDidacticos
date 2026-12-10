const db = require('../config/db');
const {
  parseHexId,
  parseDiscountPercent,
  isValidDateString
} = require('../utils/validators');

async function listOfertas(req, res, next) {
  try {
    const includeAll = req.user.rol === 'ADMIN' && String(req.query.todas).toLowerCase() === 'true';

    const whereClause = includeAll
      ? ''
      : 'WHERE o.activa = TRUE AND CURRENT_DATE BETWEEN o.fecha_inicio AND o.fecha_fin';

    const result = await db.query(
      `SELECT
         o.id_oferta,
         o.id_producto,
         o.porcentaje_descuento::float8 AS porcentaje_descuento,
         TO_CHAR(o.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
         TO_CHAR(o.fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
         o.activa,
         (o.activa = TRUE AND CURRENT_DATE BETWEEN o.fecha_inicio AND o.fecha_fin) AS vigente,
         p.nombre AS producto_nombre,
         p.descripcion AS producto_descripcion,
         p.precio_base::float8 AS precio_base,
         ROUND(p.precio_base * (1 - o.porcentaje_descuento / 100.0), 2)::float8 AS precio_oferta,
         p.stock,
         p.imagen_url
       FROM ofertas_temporada o
       JOIN productos p ON p.id_producto = o.id_producto
       ${whereClause}
       ORDER BY o.fecha_fin ASC, o.id_oferta ASC`
    );

    return res.status(200).json({ ofertas: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function createOferta(req, res, next) {
  try {
    const {
      id_producto,
      porcentaje_descuento,
      fecha_inicio,
      fecha_fin,
      activa = true
    } = req.body || {};

    const parsedProductId = parseHexId(id_producto);
    if (!parsedProductId) {
      return res.status(400).json({ error: 'id_producto debe ser un ID hexadecimal válido de 8 caracteres.' });
    }

    const parsedDiscount = parseDiscountPercent(porcentaje_descuento);
    if (parsedDiscount === null) {
      return res.status(400).json({
        error: 'porcentaje_descuento debe ser un número mayor que 0 y menor o igual a 100.'
      });
    }

    if (!isValidDateString(fecha_inicio) || !isValidDateString(fecha_fin)) {
      return res.status(400).json({
        error: 'fecha_inicio y fecha_fin deben tener el formato válido YYYY-MM-DD.'
      });
    }

    if (fecha_fin < fecha_inicio) {
      return res.status(400).json({
        error: 'fecha_fin no puede ser anterior a fecha_inicio.'
      });
    }

    if (typeof activa !== 'boolean') {
      return res.status(400).json({ error: 'activa debe ser un valor booleano.' });
    }

    const prodResult = await db.query(
      'SELECT id_producto FROM productos WHERE id_producto = $1',
      [parsedProductId]
    );
    if (prodResult.rows.length === 0) {
      return res.status(404).json({ error: 'El producto asociado a la oferta no existe.' });
    }

    const inserted = await db.query(
      `INSERT INTO ofertas_temporada (id_producto, porcentaje_descuento, fecha_inicio, fecha_fin, activa)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id_oferta,
         id_producto,
         porcentaje_descuento::float8 AS porcentaje_descuento,
         TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
         TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
         activa`,
      [parsedProductId, parsedDiscount, fecha_inicio, fecha_fin, activa]
    );

    return res.status(201).json({ oferta: inserted.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function updateOferta(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de oferta inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const existingResult = await db.query(
      `SELECT
         id_oferta,
         id_producto,
         porcentaje_descuento,
         TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
         TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
         activa
       FROM ofertas_temporada
       WHERE id_oferta = $1`,
      [id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta de temporada no encontrada.' });
    }

    const current = existingResult.rows[0];
    const body = req.body || {};

    let nextDiscount = Number(current.porcentaje_descuento);
    if (body.porcentaje_descuento !== undefined) {
      const parsedDiscount = parseDiscountPercent(body.porcentaje_descuento);
      if (parsedDiscount === null) {
        return res.status(400).json({
          error: 'porcentaje_descuento debe ser un número mayor que 0 y menor o igual a 100.'
        });
      }
      nextDiscount = parsedDiscount;
    }

    let nextFechaInicio = current.fecha_inicio;
    if (body.fecha_inicio !== undefined) {
      if (!isValidDateString(body.fecha_inicio)) {
        return res.status(400).json({ error: 'fecha_inicio debe tener el formato YYYY-MM-DD.' });
      }
      nextFechaInicio = body.fecha_inicio;
    }

    let nextFechaFin = current.fecha_fin;
    if (body.fecha_fin !== undefined) {
      if (!isValidDateString(body.fecha_fin)) {
        return res.status(400).json({ error: 'fecha_fin debe tener el formato YYYY-MM-DD.' });
      }
      nextFechaFin = body.fecha_fin;
    }

    if (nextFechaFin < nextFechaInicio) {
      return res.status(400).json({
        error: 'fecha_fin no puede ser anterior a fecha_inicio.'
      });
    }

    let nextActiva = current.activa;
    if (body.activa !== undefined) {
      if (typeof body.activa !== 'boolean') {
        return res.status(400).json({ error: 'activa debe ser un valor booleano.' });
      }
      nextActiva = body.activa;
    }

    const updated = await db.query(
      `UPDATE ofertas_temporada
       SET porcentaje_descuento = $1,
           fecha_inicio = $2,
           fecha_fin = $3,
           activa = $4
       WHERE id_oferta = $5
       RETURNING
         id_oferta,
         id_producto,
         porcentaje_descuento::float8 AS porcentaje_descuento,
         TO_CHAR(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
         TO_CHAR(fecha_fin, 'YYYY-MM-DD') AS fecha_fin,
         activa`,
      [nextDiscount, nextFechaInicio, nextFechaFin, nextActiva, id]
    );

    return res.status(200).json({ oferta: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function deleteOferta(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de oferta inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const deleted = await db.query(
      'DELETE FROM ofertas_temporada WHERE id_oferta = $1 RETURNING id_oferta',
      [id]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Oferta de temporada no encontrada.' });
    }

    return res.status(200).json({
      mensaje: 'Oferta eliminada correctamente.',
      id_oferta: deleted.rows[0].id_oferta
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listOfertas,
  createOferta,
  updateOferta,
  deleteOferta
};
