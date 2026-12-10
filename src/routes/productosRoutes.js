const express = require('express');
const productosController = require('../controllers/productosController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

// Acceso público (visitantes sin sesión pueden ver el catálogo)
router.get('/', productosController.listProductos);
router.get('/:id', productosController.getProductoById);

// Gestión exclusiva de ADMIN
router.post('/', authenticateToken, authorizeRoles('ADMIN'), productosController.createProducto);
router.put('/:id', authenticateToken, authorizeRoles('ADMIN'), productosController.updateProducto);
router.delete('/:id', authenticateToken, authorizeRoles('ADMIN'), productosController.deleteProducto);

module.exports = router;
