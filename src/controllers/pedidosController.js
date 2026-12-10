const db = require('../config/db');
const env = require('../config/env');
const {
  VALID_ORDER_STATES,
  createHttpError,
  parseHexId,
  parsePositiveInt,
  roundMoney
} = require('../utils/validators');

function normalizeOrderItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw createHttpError(400, 'Debes enviar una lista no vacía en "items" con { id_producto, cantidad }.');
  }

  const aggregated = new Map();
  for (const item of rawItems) {
    const idProducto = parseHexId(item && item.id_producto);
    const cantidad = parsePositiveInt(item && item.cantidad);
    if (!idProducto || !cantidad) {
      throw createHttpError(400, 'Cada elemento de "items" requiere id_producto (hexadecimal de 8 caracteres) y cantidad (entero positivo).');
    }
    aggregated.set(idProducto, (aggregated.get(idProducto) || 0) + cantidad);
  }

  return Array.from(aggregated.entries()).map(([id_producto, cantidad]) => ({
    id_producto,
    cantidad
  }));
}

async function createPedido(req, res, next) {
  let items;
  try {
    items = normalizeOrderItems(req.body && req.body.items);
  } catch (err) {
    return next(err);
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const productIds = items.map((i) => i.id_producto);
    const productsResult = await client.query(
      `SELECT id_producto, nombre, precio_base::float8 AS precio_base, stock
       FROM productos
       WHERE id_producto = ANY($1::text[])
       ORDER BY id_producto ASC
       FOR UPDATE`,
      [productIds]
    );

    const productMap = new Map(productsResult.rows.map((p) => [p.id_producto, p]));

    for (const item of items) {
      const product = productMap.get(item.id_producto);
      if (!product) {
        throw createHttpError(404, `El producto con ID ${item.id_producto} no existe.`);
      }
      if (product.stock < item.cantidad) {
        throw createHttpError(
          409,
          `Stock insuficiente para "${product.nombre}". Disponible: ${product.stock}, solicitado: ${item.cantidad}.`
        );
      }
    }

    // Buscar ofertas vigentes solo si el comprador es ESTUDIANTE
    const offerDiscountByProduct = new Map();
    if (req.user.rol === 'ESTUDIANTE') {
      const offersResult = await client.query(
        `SELECT id_producto, MAX(porcentaje_descuento)::float8 AS porcentaje_descuento
         FROM ofertas_temporada
         WHERE id_producto = ANY($1::text[])
           AND activa = TRUE
           AND CURRENT_DATE BETWEEN fecha_inicio AND fecha_fin
         GROUP BY id_producto`,
        [productIds]
      );
      for (const row of offersResult.rows) {
        offerDiscountByProduct.set(row.id_producto, Number(row.porcentaje_descuento));
      }
    }

    let subtotal = 0;
    let total = 0;
    const preparedDetails = [];

    for (const item of items) {
      const product = productMap.get(item.id_producto);
      const precioBase = roundMoney(product.precio_base);
      const baseLine = roundMoney(precioBase * item.cantidad);
      subtotal = roundMoney(subtotal + baseLine);

      let precioUnitario = precioBase;
      if (req.user.rol === 'ESTUDIANTE') {
        const ofertaPct = offerDiscountByProduct.get(item.id_producto) || 0;
        if (ofertaPct > 0) {
          precioUnitario = roundMoney(precioBase * (1 - ofertaPct / 100));
        }
        total = roundMoney(total + roundMoney(precioUnitario * item.cantidad));
      }

      preparedDetails.push({
        id_producto: item.id_producto,
        producto_nombre: product.nombre,
        cantidad: item.cantidad,
        precio_base: precioBase,
        precio_unitario: precioUnitario
      });
    }

    let descuentoAplicado = 0;
    let tipoDescuento = 'NINGUNO';
    let porcentajeInstitucional = null;

    if (req.user.rol === 'DOCENTE') {
      porcentajeInstitucional = env.docenteDiscountPercent;
      descuentoAplicado = roundMoney(subtotal * (porcentajeInstitucional / 100));
      total = roundMoney(subtotal - descuentoAplicado);
      tipoDescuento = 'INSTITUCIONAL_DOCENTE';
    } else if (req.user.rol === 'ESTUDIANTE') {
      descuentoAplicado = roundMoney(subtotal - total);
      if (descuentoAplicado > 0) {
        tipoDescuento = 'OFERTA_TEMPORADA';
      }
    }

    const pedidoResult = await client.query(
      `INSERT INTO pedidos (id_usuario, subtotal, descuento_aplicado, total, estado)
       VALUES ($1, $2, $3, $4, 'CONFIRMADO')
       RETURNING
         id_pedido,
         id_usuario,
         fecha,
         subtotal::float8 AS subtotal,
         descuento_aplicado::float8 AS descuento_aplicado,
         total::float8 AS total,
         estado`,
      [req.user.id_usuario, subtotal, descuentoAplicado, total]
    );

    const pedido = pedidoResult.rows[0];
    const detallesInsertados = [];

    for (const det of preparedDetails) {
      const detResult = await client.query(
        `INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)
         RETURNING id_detalle, id_pedido, id_producto, cantidad, precio_unitario::float8 AS precio_unitario`,
        [pedido.id_pedido, det.id_producto, det.cantidad, det.precio_unitario]
      );

      await client.query(
        'UPDATE productos SET stock = stock - $1 WHERE id_producto = $2',
        [det.cantidad, det.id_producto]
      );

      detallesInsertados.push({
        ...detResult.rows[0],
        producto_nombre: det.producto_nombre
      });
    }

    await client.query('COMMIT');

    return res.status(201).json({
      pedido: {
        ...pedido,
        detalles: detallesInsertados
      },
      resumen_descuento: {
        rol: req.user.rol,
        tipo_descuento: tipoDescuento,
        ...(porcentajeInstitucional !== null ? { porcentaje_institucional: porcentajeInstitucional } : {})
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

async function listMisPedidos(req, res, next) {
  try {
    const result = await db.query(
      `SELECT
         pe.id_pedido,
         pe.id_usuario,
         pe.fecha,
         pe.subtotal::float8 AS subtotal,
         pe.descuento_aplicado::float8 AS descuento_aplicado,
         pe.total::float8 AS total,
         pe.estado,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'id_detalle', dp.id_detalle,
               'id_producto', dp.id_producto,
               'producto_nombre', pr.nombre,
               'cantidad', dp.cantidad,
               'precio_unitario', dp.precio_unitario::float8
             )
             ORDER BY dp.id_detalle ASC
           ) FILTER (WHERE dp.id_detalle IS NOT NULL),
           '[]'::json
         ) AS detalles
       FROM pedidos pe
       LEFT JOIN detalle_pedido dp ON dp.id_pedido = pe.id_pedido
       LEFT JOIN productos pr ON pr.id_producto = dp.id_producto
       WHERE pe.id_usuario = $1
       GROUP BY pe.id_pedido
       ORDER BY pe.fecha DESC, pe.id_pedido DESC`,
      [req.user.id_usuario]
    );

    return res.status(200).json({ pedidos: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function listAllPedidos(req, res, next) {
  try {
    const conditions = [];
    const params = [];

    if (req.query.estado !== undefined && req.query.estado !== '') {
      const estado = String(req.query.estado).trim().toUpperCase();
      if (!VALID_ORDER_STATES.includes(estado)) {
        return res.status(400).json({
          error: `estado inválido. Valores permitidos: ${VALID_ORDER_STATES.join(', ')}.`
        });
      }
      params.push(estado);
      conditions.push(`pe.estado = $${params.length}`);
    }

    if (req.query.id_usuario !== undefined && req.query.id_usuario !== '') {
      const idUsuario = parseHexId(req.query.id_usuario);
      if (!idUsuario) {
        return res.status(400).json({ error: 'id_usuario debe ser un ID hexadecimal válido de 8 caracteres.' });
      }
      params.push(idUsuario);
      conditions.push(`pe.id_usuario = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT
         pe.id_pedido,
         pe.id_usuario,
         u.nombre AS usuario_nombre,
         u.correo AS usuario_correo,
         u.rol AS usuario_rol,
         pe.fecha,
         pe.subtotal::float8 AS subtotal,
         pe.descuento_aplicado::float8 AS descuento_aplicado,
         pe.total::float8 AS total,
         pe.estado,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'id_detalle', dp.id_detalle,
               'id_producto', dp.id_producto,
               'producto_nombre', pr.nombre,
               'cantidad', dp.cantidad,
               'precio_unitario', dp.precio_unitario::float8
             )
             ORDER BY dp.id_detalle ASC
           ) FILTER (WHERE dp.id_detalle IS NOT NULL),
           '[]'::json
         ) AS detalles
       FROM pedidos pe
       JOIN usuarios u ON u.id_usuario = pe.id_usuario
       LEFT JOIN detalle_pedido dp ON dp.id_pedido = pe.id_pedido
       LEFT JOIN productos pr ON pr.id_producto = dp.id_producto
       ${whereClause}
       GROUP BY pe.id_pedido, u.nombre, u.correo, u.rol
       ORDER BY pe.fecha DESC, pe.id_pedido DESC`,
      params
    );

    return res.status(200).json({ pedidos: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function updateEstadoPedido(req, res, next) {
  const id = parseHexId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'ID de pedido inválido (debe ser hexadecimal de 8 caracteres).' });
  }

  const nuevoEstado = typeof (req.body && req.body.estado) === 'string'
    ? req.body.estado.trim().toUpperCase()
    : '';

  if (!VALID_ORDER_STATES.includes(nuevoEstado)) {
    return res.status(400).json({
      error: `estado inválido. Valores permitidos: ${VALID_ORDER_STATES.join(', ')}.`
    });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const currentResult = await client.query(
      'SELECT id_pedido, estado FROM pedidos WHERE id_pedido = $1 FOR UPDATE',
      [id]
    );

    if (currentResult.rows.length === 0) {
      throw createHttpError(404, 'Pedido no encontrado.');
    }

    const estadoActual = currentResult.rows[0].estado;

    if (estadoActual === 'CANCELADO' && nuevoEstado !== 'CANCELADO') {
      throw createHttpError(409, 'No se puede reactivar un pedido ya cancelado.');
    }

    // Si pasa a CANCELADO por primera vez, restaurar inventario de los productos
    if (estadoActual !== 'CANCELADO' && nuevoEstado === 'CANCELADO') {
      const detallesResult = await client.query(
        'SELECT id_producto, cantidad FROM detalle_pedido WHERE id_pedido = $1',
        [id]
      );

      for (const det of detallesResult.rows) {
        await client.query(
          'UPDATE productos SET stock = stock + $1 WHERE id_producto = $2',
          [det.cantidad, det.id_producto]
        );
      }
    }

    const updated = await client.query(
      `UPDATE pedidos
       SET estado = $1
       WHERE id_pedido = $2
       RETURNING
         id_pedido,
         id_usuario,
         fecha,
         subtotal::float8 AS subtotal,
         descuento_aplicado::float8 AS descuento_aplicado,
         total::float8 AS total,
         estado`,
      [nuevoEstado, id]
    );

    await client.query('COMMIT');
    return res.status(200).json({ pedido: updated.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  createPedido,
  listMisPedidos,
  listAllPedidos,
  updateEstadoPedido
};
