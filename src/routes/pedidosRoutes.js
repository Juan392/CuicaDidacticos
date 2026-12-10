const express = require('express');
const pedidosController = require('../controllers/pedidosController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

// Compras e historial propio (ESTUDIANTE y DOCENTE)
router.post('/', authenticateToken, authorizeRoles('ESTUDIANTE', 'DOCENTE'), pedidosController.createPedido);
router.get('/mios', authenticateToken, authorizeRoles('ESTUDIANTE', 'DOCENTE'), pedidosController.listMisPedidos);

// Gestión global de pedidos (ADMIN)
router.get('/', authenticateToken, authorizeRoles('ADMIN'), pedidosController.listAllPedidos);
router.patch('/:id/estado', authenticateToken, authorizeRoles('ADMIN'), pedidosController.updateEstadoPedido);

module.exports = router;
