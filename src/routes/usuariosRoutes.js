const express = require('express');
const usuariosController = require('../controllers/usuariosController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('ADMIN'));

router.get('/', usuariosController.listUsuarios);
router.post('/', usuariosController.createUsuario);
router.patch('/:id/activo', usuariosController.toggleActivoUsuario);

module.exports = router;
