const db = require('../config/db');
const {
  isNonEmptyString,
  parseHexId,
  parseNonNegativeInt,
  parseNonNegativeNumber
} = require('../utils/validators');

async function listProductos(req, res, next) {
  try {
    const conditions = [];
    const params = [];

    if (isNonEmptyString(req.query.q)) {
      params.push(`%${req.query.q.trim()}%`);
      conditions.push(`(p.nombre ILIKE $${params.length} OR COALESCE(p.descripcion, '') ILIKE $${params.length})`);
    }

    if (req.query.id_proveedor !== undefined && req.query.id_proveedor !== '') {
      const idProveedor = parseHexId(req.query.id_proveedor);
      if (!idProveedor) {
        return res.status(400).json({ error: 'id_proveedor debe ser un ID hexadecimal válido de 8 caracteres.' });
      }
      params.push(idProveedor);
      conditions.push(`p.id_proveedor = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT
         p.id_producto,
         p.nombre,
         p.descripcion,
         p.precio_base::float8 AS precio_base,
         p.stock,
         p.imagen_url,
         p.id_proveedor,
         pr.nombre AS proveedor_nombre,
         pr.tipo AS proveedor_tipo
       FROM productos p
       JOIN proveedores pr ON pr.id_proveedor = p.id_proveedor
       ${whereClause}
       ORDER BY p.id_producto ASC`,
      params
    );

    return res.status(200).json({ productos: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function getProductoById(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de producto inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const result = await db.query(
      `SELECT
         p.id_producto,
         p.nombre,
         p.descripcion,
         p.precio_base::float8 AS precio_base,
         p.stock,
         p.imagen_url,
         p.id_proveedor,
         pr.nombre AS proveedor_nombre,
         pr.tipo AS proveedor_tipo
       FROM productos p
       JOIN proveedores pr ON pr.id_proveedor = p.id_proveedor
       WHERE p.id_producto = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Material didáctico no encontrado.' });
    }

    return res.status(200).json({ producto: result.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function createProducto(req, res, next) {
  try {
    const {
      nombre,
      descripcion = '',
      precio_base,
      stock = 0,
      imagen_url = null,
      id_proveedor
    } = req.body || {};

    if (!isNonEmptyString(nombre)) {
      return res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
    }

    const parsedPrice = parseNonNegativeNumber(precio_base);
    if (parsedPrice === null) {
      return res.status(400).json({ error: 'precio_base debe ser un número mayor o igual a 0.' });
    }

    const parsedStock = parseNonNegativeInt(stock);
    if (parsedStock === null) {
      return res.status(400).json({ error: 'stock debe ser un número entero mayor o igual a 0.' });
    }

    const parsedProveedorId = parseHexId(id_proveedor);
    if (!parsedProveedorId) {
      return res.status(400).json({ error: 'id_proveedor debe ser un ID hexadecimal válido de 8 caracteres.' });
    }

    const provResult = await db.query(
      'SELECT id_proveedor, activo FROM proveedores WHERE id_proveedor = $1',
      [parsedProveedorId]
    );

    if (provResult.rows.length === 0) {
      return res.status(400).json({ error: 'El proveedor especificado no existe.' });
    }

    if (!provResult.rows[0].activo) {
      return res.status(400).json({ error: 'El proveedor especificado está inactivo.' });
    }

    const inserted = await db.query(
      `INSERT INTO productos (nombre, descripcion, precio_base, stock, imagen_url, id_proveedor)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id_producto, nombre, descripcion, precio_base::float8 AS precio_base, stock, imagen_url, id_proveedor`,
      [
        nombre.trim(),
        typeof descripcion === 'string' ? descripcion.trim() : '',
        parsedPrice,
        parsedStock,
        isNonEmptyString(imagen_url) ? imagen_url.trim() : null,
        parsedProveedorId
      ]
    );

    return res.status(201).json({ producto: inserted.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function updateProducto(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de producto inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const existingResult = await db.query(
      'SELECT * FROM productos WHERE id_producto = $1',
      [id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: 'Material didáctico no encontrado.' });
    }

    const current = existingResult.rows[0];
    const body = req.body || {};

    let nextNombre = current.nombre;
    if (body.nombre !== undefined) {
      if (!isNonEmptyString(body.nombre)) {
        return res.status(400).json({ error: 'El nombre del producto no puede estar vacío.' });
      }
      nextNombre = body.nombre.trim();
    }

    let nextDescripcion = current.descripcion;
    if (body.descripcion !== undefined) {
      nextDescripcion = typeof body.descripcion === 'string' ? body.descripcion.trim() : '';
    }

    let nextPrecio = Number(current.precio_base);
    if (body.precio_base !== undefined) {
      const parsedPrice = parseNonNegativeNumber(body.precio_base);
      if (parsedPrice === null) {
        return res.status(400).json({ error: 'precio_base debe ser un número mayor o igual a 0.' });
      }
      nextPrecio = parsedPrice;
    }

    let nextStock = current.stock;
    if (body.stock !== undefined) {
      const parsedStock = parseNonNegativeInt(body.stock);
      if (parsedStock === null) {
        return res.status(400).json({ error: 'stock debe ser un número entero mayor o igual a 0.' });
      }
      nextStock = parsedStock;
    }

    let nextImagen = current.imagen_url;
    if (body.imagen_url !== undefined) {
      nextImagen = isNonEmptyString(body.imagen_url) ? body.imagen_url.trim() : null;
    }

    let nextProveedorId = current.id_proveedor;
    if (body.id_proveedor !== undefined) {
      const parsedProveedorId = parseHexId(body.id_proveedor);
      if (!parsedProveedorId) {
        return res.status(400).json({ error: 'id_proveedor debe ser un ID hexadecimal válido de 8 caracteres.' });
      }
      const provResult = await db.query(
        'SELECT id_proveedor FROM proveedores WHERE id_proveedor = $1',
        [parsedProveedorId]
      );
      if (provResult.rows.length === 0) {
        return res.status(400).json({ error: 'El proveedor especificado no existe.' });
      }
      nextProveedorId = parsedProveedorId;
    }

    const updated = await db.query(
      `UPDATE productos
       SET nombre = $1,
           descripcion = $2,
           precio_base = $3,
           stock = $4,
           imagen_url = $5,
           id_proveedor = $6
       WHERE id_producto = $7
       RETURNING id_producto, nombre, descripcion, precio_base::float8 AS precio_base, stock, imagen_url, id_proveedor`,
      [nextNombre, nextDescripcion, nextPrecio, nextStock, nextImagen, nextProveedorId, id]
    );

    return res.status(200).json({ producto: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function deleteProducto(req, res, next) {
  try {
    const id = parseHexId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'ID de producto inválido (debe ser hexadecimal de 8 caracteres).' });
    }

    const deleted = await db.query(
      'DELETE FROM productos WHERE id_producto = $1 RETURNING id_producto',
      [id]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Material didáctico no encontrado.' });
    }

    return res.status(200).json({
      mensaje: 'Material didáctico eliminado correctamente.',
      id_producto: deleted.rows[0].id_producto
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProductos,
  getProductoById,
  createProducto,
  updateProducto,
  deleteProducto
};
