const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const env = require('./config/env');
const db = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./routes/authRoutes');
const productosRoutes = require('./routes/productosRoutes');
const ofertasRoutes = require('./routes/ofertasRoutes');
const proveedoresRoutes = require('./routes/proveedoresRoutes');
const pedidosRoutes = require('./routes/pedidosRoutes');
const usuariosRoutes = require('./routes/usuariosRoutes');

const app = express();

// Seguridad y configuración base (listo para Render + HTTPS)
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

// Archivos estáticos del frontend (Fase 2 - pendiente de enlace de Figma)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Verificación de estado y conectividad con PostgreSQL
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1 AS ok');
    return res.status(200).json({
      ok: true,
      servicio: 'API Materiales Didácticos - Tecnológico Cuicalli',
      db: 'connected',
      descuento_docente_porcentaje: env.docenteDiscountPercent
    });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      servicio: 'API Materiales Didácticos - Tecnológico Cuicalli',
      db: 'disconnected',
      error: err.message
    });
  }
});

// Rutas de la API REST
app.use('/api/auth', authRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/ofertas', ofertasRoutes);
app.use('/api/proveedores', proveedoresRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/usuarios', usuariosRoutes);

// Manejo de rutas inexistentes y errores centralizados
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`Servidor Tec. Cuicalli escuchando en http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

module.exports = app;
