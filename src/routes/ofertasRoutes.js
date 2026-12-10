const express = require('express');
const ofertasController = require('../controllers/ofertasController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

// Bloqueado a visitantes; solo ESTUDIANTE y ADMIN consultan ofertas
router.get('/', authenticateToken, authorizeRoles('ESTUDIANTE', 'ADMIN'), ofertasController.listOfertas);

// Administración exclusiva de ADMIN
router.post('/', authenticateToken, authorizeRoles('ADMIN'), ofertasController.createOferta);
router.put('/:id', authenticateToken, authorizeRoles('ADMIN'), ofertasController.updateOferta);
router.delete('/:id', authenticateToken, authorizeRoles('ADMIN'), ofertasController.deleteOferta);

module.exports = router;
