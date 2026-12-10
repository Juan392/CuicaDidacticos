function notFoundHandler(req, res) {
  return res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });
  }

  if (err && err.statusCode) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { detalles: err.details } : {})
    });
  }

  // Códigos estándar de error de PostgreSQL
  if (err && err.code) {
    switch (err.code) {
      case '23505':
        return res.status(409).json({
          error: 'Ya existe un registro con los mismos datos únicos.'
        });
      case '23503':
        return res.status(409).json({
          error: 'No se puede completar la operación porque el registro está relacionado con otros datos o la referencia no existe.'
        });
      case '22P02':
      case '23502':
      case '23514':
        return res.status(400).json({
          error: 'Datos inválidos o fuera de los valores permitidos por la base de datos.'
        });
      default:
        break;
    }
  }

  console.error('[Error]', err);
  return res.status(500).json({
    error: 'Error interno del servidor.'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
