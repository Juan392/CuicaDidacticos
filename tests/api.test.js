const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const request = require('supertest');

// Configuración determinística para pruebas
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_tec_cuicalli_2026_seguro';
process.env.DOCENTE_DISCOUNT_PERCENT = '15';

const db = require('../src/config/db');
const app = require('../src/app');

// Extraer los hashes reales desde database/seed.sql para validarlos mediante /api/auth/login
const seedSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'seed.sql'), 'utf8');
const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');

function extractHashForEmail(email) {
  const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`'${escaped}'\\s*,\\s*'([^']+)'`);
  const match = seedSql.match(regex);
  if (!match) throw new Error(`No se encontró hash en seed.sql para ${email}`);
  return match[1];
}

function todayOffset(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function createInMemoryStore() {
  return {
    nextId: { usuarios: 4, proveedores: 3, productos: 4, ofertas: 3, pedidos: 1, detalles: 1 },
    usuarios: [
      {
        id_usuario: 1,
        nombre: 'Administración Cuicalli',
        correo: 'admin@cuicalli.edu.mx',
        password_hash: extractHashForEmail('admin@cuicalli.edu.mx'),
        rol: 'ADMIN',
        activo: true,
        creado_en: new Date().toISOString()
      },
      {
        id_usuario: 2,
        nombre: 'Sofía Hernández Ramírez',
        correo: 'estudiante@cuicalli.edu.mx',
        password_hash: extractHashForEmail('estudiante@cuicalli.edu.mx'),
        rol: 'ESTUDIANTE',
        activo: true,
        creado_en: new Date().toISOString()
      },
      {
        id_usuario: 3,
        nombre: 'Mtro. Carlos Mendoza López',
        correo: 'docente@cuicalli.edu.mx',
        password_hash: extractHashForEmail('docente@cuicalli.edu.mx'),
        rol: 'DOCENTE',
        activo: true,
        creado_en: new Date().toISOString()
      }
    ],
    proveedores: [
      {
        id_proveedor: 1,
        nombre: 'Imprenta Institucional Tec. Cuicalli',
        contacto: 'imprenta@cuicalli.edu.mx',
        tipo: 'ESCUELA',
        activo: true
      },
      {
        id_proveedor: 2,
        nombre: 'Papelería del Valle',
        contacto: 'ventas@valle.mx',
        tipo: 'EXTERNO',
        activo: true
      }
    ],
    productos: [
      {
        id_producto: 1,
        nombre: 'Manual de Programación Web',
        descripcion: 'Guía oficial',
        precio_base: 200,
        stock: 10,
        imagen_url: '/img/manual.png',
        id_proveedor: 1
      },
      {
        id_producto: 2,
        nombre: 'Kit de Electrónica',
        descripcion: 'Protoboard y sensores',
        precio_base: 400,
        stock: 5,
        imagen_url: '/img/kit.png',
        id_proveedor: 1
      },
      {
        id_producto: 3,
        nombre: 'Juego Geométrico',
        descripcion: 'Escuadras de aluminio',
        precio_base: 100,
        stock: 20,
        imagen_url: '/img/geo.png',
        id_proveedor: 2
      }
    ],
    ofertas_temporada: [
      {
        id_oferta: 1,
        id_producto: 1,
        porcentaje_descuento: 20,
        fecha_inicio: todayOffset(-5),
        fecha_fin: todayOffset(20),
        activa: true
      },
      {
        id_oferta: 2,
        id_producto: 3,
        porcentaje_descuento: 10,
        fecha_inicio: todayOffset(-40),
        fecha_fin: todayOffset(-10),
        activa: false
      }
    ],
    pedidos: [],
    detalle_pedido: []
  };
}

let store = createInMemoryStore();

function isOfferActiveToday(o) {
  const today = todayOffset(0);
  return o.activa === true && o.fecha_inicio <= today && today <= o.fecha_fin;
}

function executeQuery(currentStore, sql, params = []) {
  const q = sql.replace(/\s+/g, ' ').trim();

  if (q === 'SELECT 1 AS ok') {
    return { rows: [{ ok: 1 }] };
  }

  // --- USUARIOS ---
  if (q.startsWith('SELECT id_usuario, nombre, correo, password_hash, rol, activo FROM usuarios WHERE LOWER(correo) = LOWER($1)')) {
    const email = String(params[0]).toLowerCase();
    return { rows: currentStore.usuarios.filter((u) => u.correo.toLowerCase() === email) };
  }
  if (q.startsWith('SELECT id_usuario, nombre, correo, rol, activo FROM usuarios WHERE id_usuario = $1')) {
    const id = Number(params[0]);
    return { rows: currentStore.usuarios.filter((u) => u.id_usuario === id) };
  }
  if (q.startsWith('SELECT id_usuario FROM usuarios WHERE LOWER(correo) = LOWER($1)')) {
    const email = String(params[0]).toLowerCase();
    return { rows: currentStore.usuarios.filter((u) => u.correo.toLowerCase() === email).map((u) => ({ id_usuario: u.id_usuario })) };
  }
  if (q.startsWith('INSERT INTO usuarios (nombre, correo, password_hash, rol, activo) VALUES ($1, $2, $3, \'ESTUDIANTE\', TRUE)')) {
    const row = {
      id_usuario: currentStore.nextId.usuarios++,
      nombre: params[0],
      correo: params[1],
      password_hash: params[2],
      rol: 'ESTUDIANTE',
      activo: true,
      creado_en: new Date().toISOString()
    };
    currentStore.usuarios.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('INSERT INTO usuarios (nombre, correo, password_hash, rol, activo) VALUES ($1, $2, $3, $4, $5)')) {
    const row = {
      id_usuario: currentStore.nextId.usuarios++,
      nombre: params[0],
      correo: params[1],
      password_hash: params[2],
      rol: params[3],
      activo: params[4],
      creado_en: new Date().toISOString()
    };
    currentStore.usuarios.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('SELECT id_usuario, nombre, correo, rol, activo, creado_en FROM usuarios')) {
    return { rows: currentStore.usuarios.map(({ password_hash, ...rest }) => rest) };
  }
  if (q.startsWith('UPDATE usuarios SET activo = $1 WHERE id_usuario = $2')) {
    const user = currentStore.usuarios.find((u) => u.id_usuario === Number(params[1]));
    if (!user) return { rows: [] };
    user.activo = params[0];
    const { password_hash, ...rest } = user;
    return { rows: [rest] };
  }

  // --- PROVEEDORES ---
  if (q.startsWith('SELECT id_proveedor, nombre, contacto, tipo, activo FROM proveedores')) {
    let rows = [...currentStore.proveedores];
    if (q.includes('tipo = $1') && params[0]) {
      rows = rows.filter((p) => p.tipo === params[0]);
    }
    return { rows };
  }
  if (q.startsWith('SELECT id_proveedor, activo FROM proveedores WHERE id_proveedor = $1')) {
    return { rows: currentStore.proveedores.filter((p) => p.id_proveedor === Number(params[0])) };
  }
  if (q.startsWith('SELECT id_proveedor FROM proveedores WHERE id_proveedor = $1')) {
    return { rows: currentStore.proveedores.filter((p) => p.id_proveedor === Number(params[0])) };
  }
  if (q.startsWith('SELECT * FROM proveedores WHERE id_proveedor = $1')) {
    return { rows: currentStore.proveedores.filter((p) => p.id_proveedor === Number(params[0])) };
  }
  if (q.startsWith('INSERT INTO proveedores (nombre, contacto, tipo, activo)')) {
    const row = {
      id_proveedor: currentStore.nextId.proveedores++,
      nombre: params[0],
      contacto: params[1],
      tipo: params[2],
      activo: params[3]
    };
    currentStore.proveedores.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('UPDATE proveedores SET nombre = $1')) {
    const prov = currentStore.proveedores.find((p) => p.id_proveedor === Number(params[4]));
    if (!prov) return { rows: [] };
    prov.nombre = params[0];
    prov.contacto = params[1];
    prov.tipo = params[2];
    prov.activo = params[3];
    return { rows: [prov] };
  }
  if (q.startsWith('SELECT COUNT(*)::int AS total FROM productos WHERE id_proveedor = $1')) {
    const total = currentStore.productos.filter((p) => p.id_proveedor === Number(params[0])).length;
    return { rows: [{ total }] };
  }
  if (q.startsWith('UPDATE proveedores SET activo = FALSE WHERE id_proveedor = $1')) {
    const prov = currentStore.proveedores.find((p) => p.id_proveedor === Number(params[0]));
    if (!prov) return { rows: [] };
    prov.activo = false;
    return { rows: [prov] };
  }
  if (q.startsWith('DELETE FROM proveedores WHERE id_proveedor = $1')) {
    currentStore.proveedores = currentStore.proveedores.filter((p) => p.id_proveedor !== Number(params[0]));
    return { rows: [] };
  }

  // --- PRODUCTOS ---
  if (q.startsWith('SELECT p.id_producto, p.nombre, p.descripcion, p.precio_base::float8 AS precio_base, p.stock, p.imagen_url, p.id_proveedor, pr.nombre AS proveedor_nombre, pr.tipo AS proveedor_tipo FROM productos p JOIN proveedores pr')) {
    let rows = currentStore.productos.map((p) => {
      const prov = currentStore.proveedores.find((pr) => pr.id_proveedor === p.id_proveedor);
      return {
        ...p,
        proveedor_nombre: prov ? prov.nombre : '',
        proveedor_tipo: prov ? prov.tipo : ''
      };
    });
    if (q.includes('WHERE p.id_producto = $1')) {
      rows = rows.filter((r) => r.id_producto === Number(params[0]));
    } else if (q.includes('ILIKE')) {
      const term = String(params[0]).replace(/%/g, '').toLowerCase();
      rows = rows.filter((r) => r.nombre.toLowerCase().includes(term) || (r.descripcion || '').toLowerCase().includes(term));
    }
    return { rows };
  }
  if (q.startsWith('SELECT * FROM productos WHERE id_producto = $1')) {
    return { rows: currentStore.productos.filter((p) => p.id_producto === Number(params[0])) };
  }
  if (q.startsWith('SELECT id_producto FROM productos WHERE id_producto = $1')) {
    return { rows: currentStore.productos.filter((p) => p.id_producto === Number(params[0])) };
  }
  if (q.startsWith('SELECT id_producto, nombre, precio_base::float8 AS precio_base, stock FROM productos WHERE id_producto = ANY($1::int[])')) {
    const ids = new Set(params[0].map(Number));
    return { rows: currentStore.productos.filter((p) => ids.has(p.id_producto)).map((p) => ({ ...p })) };
  }
  if (q.startsWith('INSERT INTO productos (nombre, descripcion, precio_base, stock, imagen_url, id_proveedor)')) {
    const row = {
      id_producto: currentStore.nextId.productos++,
      nombre: params[0],
      descripcion: params[1],
      precio_base: Number(params[2]),
      stock: Number(params[3]),
      imagen_url: params[4],
      id_proveedor: Number(params[5])
    };
    currentStore.productos.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('UPDATE productos SET nombre = $1')) {
    const prod = currentStore.productos.find((p) => p.id_producto === Number(params[6]));
    if (!prod) return { rows: [] };
    prod.nombre = params[0];
    prod.descripcion = params[1];
    prod.precio_base = Number(params[2]);
    prod.stock = Number(params[3]);
    prod.imagen_url = params[4];
    prod.id_proveedor = Number(params[5]);
    return { rows: [prod] };
  }
  if (q.startsWith('UPDATE productos SET stock = stock - $1 WHERE id_producto = $2')) {
    const prod = currentStore.productos.find((p) => p.id_producto === Number(params[1]));
    if (prod) prod.stock -= Number(params[0]);
    return { rows: [] };
  }
  if (q.startsWith('UPDATE productos SET stock = stock + $1 WHERE id_producto = $2')) {
    const prod = currentStore.productos.find((p) => p.id_producto === Number(params[1]));
    if (prod) prod.stock += Number(params[0]);
    return { rows: [] };
  }
  if (q.startsWith('DELETE FROM productos WHERE id_producto = $1')) {
    const idx = currentStore.productos.findIndex((p) => p.id_producto === Number(params[0]));
    if (idx === -1) return { rows: [] };
    const [removed] = currentStore.productos.splice(idx, 1);
    return { rows: [{ id_producto: removed.id_producto }] };
  }

  // --- OFERTAS ---
  if (q.startsWith('SELECT o.id_oferta, o.id_producto, o.porcentaje_descuento::float8')) {
    const onlyActive = q.includes('WHERE o.activa = TRUE');
    const rows = currentStore.ofertas_temporada
      .filter((o) => (!onlyActive || isOfferActiveToday(o)))
      .map((o) => {
        const prod = currentStore.productos.find((p) => p.id_producto === o.id_producto);
        const precioOferta = Math.round(prod.precio_base * (1 - o.porcentaje_descuento / 100) * 100) / 100;
        return {
          ...o,
          vigente: isOfferActiveToday(o),
          producto_nombre: prod.nombre,
          producto_descripcion: prod.descripcion,
          precio_base: prod.precio_base,
          precio_oferta: precioOferta,
          stock: prod.stock,
          imagen_url: prod.imagen_url
        };
      });
    return { rows };
  }
  if (q.startsWith('SELECT id_producto, MAX(porcentaje_descuento)::float8 AS porcentaje_descuento FROM ofertas_temporada')) {
    const ids = new Set(params[0].map(Number));
    const best = new Map();
    for (const o of currentStore.ofertas_temporada) {
      if (ids.has(o.id_producto) && isOfferActiveToday(o)) {
        const prev = best.get(o.id_producto) || 0;
        if (o.porcentaje_descuento > prev) best.set(o.id_producto, o.porcentaje_descuento);
      }
    }
    return {
      rows: Array.from(best.entries()).map(([id_producto, porcentaje_descuento]) => ({
        id_producto,
        porcentaje_descuento
      }))
    };
  }
  if (q.startsWith('INSERT INTO ofertas_temporada')) {
    const row = {
      id_oferta: currentStore.nextId.ofertas++,
      id_producto: Number(params[0]),
      porcentaje_descuento: Number(params[1]),
      fecha_inicio: params[2],
      fecha_fin: params[3],
      activa: params[4]
    };
    currentStore.ofertas_temporada.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('SELECT id_oferta, id_producto, porcentaje_descuento, TO_CHAR(fecha_inicio')) {
    return { rows: currentStore.ofertas_temporada.filter((o) => o.id_oferta === Number(params[0])) };
  }
  if (q.startsWith('UPDATE ofertas_temporada SET porcentaje_descuento = $1')) {
    const o = currentStore.ofertas_temporada.find((item) => item.id_oferta === Number(params[4]));
    if (!o) return { rows: [] };
    o.porcentaje_descuento = Number(params[0]);
    o.fecha_inicio = params[1];
    o.fecha_fin = params[2];
    o.activa = params[3];
    return { rows: [o] };
  }
  if (q.startsWith('DELETE FROM ofertas_temporada WHERE id_oferta = $1')) {
    const idx = currentStore.ofertas_temporada.findIndex((o) => o.id_oferta === Number(params[0]));
    if (idx === -1) return { rows: [] };
    const [removed] = currentStore.ofertas_temporada.splice(idx, 1);
    return { rows: [{ id_oferta: removed.id_oferta }] };
  }

  // --- PEDIDOS Y DETALLE_PEDIDO ---
  if (q.startsWith('INSERT INTO pedidos (id_usuario, subtotal, descuento_aplicado, total, estado)')) {
    const row = {
      id_pedido: currentStore.nextId.pedidos++,
      id_usuario: Number(params[0]),
      fecha: new Date().toISOString(),
      subtotal: Number(params[1]),
      descuento_aplicado: Number(params[2]),
      total: Number(params[3]),
      estado: 'CONFIRMADO'
    };
    currentStore.pedidos.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('INSERT INTO detalle_pedido (id_pedido, id_producto, cantidad, precio_unitario)')) {
    const row = {
      id_detalle: currentStore.nextId.detalles++,
      id_pedido: Number(params[0]),
      id_producto: Number(params[1]),
      cantidad: Number(params[2]),
      precio_unitario: Number(params[3])
    };
    currentStore.detalle_pedido.push(row);
    return { rows: [row] };
  }
  if (q.startsWith('SELECT pe.id_pedido, pe.id_usuario, pe.fecha, pe.subtotal::float8')) {
    const userId = Number(params[0]);
    const rows = currentStore.pedidos
      .filter((pe) => pe.id_usuario === userId)
      .map((pe) => ({
        ...pe,
        detalles: currentStore.detalle_pedido
          .filter((dp) => dp.id_pedido === pe.id_pedido)
          .map((dp) => {
            const pr = currentStore.productos.find((p) => p.id_producto === dp.id_producto);
            return { ...dp, producto_nombre: pr ? pr.nombre : '' };
          })
      }));
    return { rows };
  }
  if (q.startsWith('SELECT pe.id_pedido, pe.id_usuario, u.nombre AS usuario_nombre')) {
    const rows = currentStore.pedidos.map((pe) => {
      const u = currentStore.usuarios.find((usr) => usr.id_usuario === pe.id_usuario);
      return {
        ...pe,
        usuario_nombre: u.nombre,
        usuario_correo: u.correo,
        usuario_rol: u.rol,
        detalles: currentStore.detalle_pedido.filter((dp) => dp.id_pedido === pe.id_pedido)
      };
    });
    return { rows };
  }
  if (q.startsWith('SELECT id_pedido, estado FROM pedidos WHERE id_pedido = $1 FOR UPDATE')) {
    return { rows: currentStore.pedidos.filter((pe) => pe.id_pedido === Number(params[0])) };
  }
  if (q.startsWith('SELECT id_producto, cantidad FROM detalle_pedido WHERE id_pedido = $1')) {
    return { rows: currentStore.detalle_pedido.filter((dp) => dp.id_pedido === Number(params[0])) };
  }
  if (q.startsWith('UPDATE pedidos SET estado = $1 WHERE id_pedido = $2')) {
    const pe = currentStore.pedidos.find((p) => p.id_pedido === Number(params[1]));
    if (!pe) return { rows: [] };
    pe.estado = params[0];
    return { rows: [pe] };
  }

  throw new Error(`Consulta SQL no contemplada en stub de prueba: ${q}`);
}

// Inyectar stub transaccional en db.query y db.getClient
db.query = async (sql, params) => executeQuery(store, sql, params);
db.getClient = async () => {
  let snapshot = null;
  return {
    async query(sql, params) {
      const trimmed = sql.trim().toUpperCase();
      if (trimmed === 'BEGIN') {
        snapshot = structuredClone(store);
        return { rows: [] };
      }
      if (trimmed === 'COMMIT') {
        snapshot = null;
        return { rows: [] };
      }
      if (trimmed === 'ROLLBACK') {
        if (snapshot) {
          store = snapshot;
          snapshot = null;
        }
        return { rows: [] };
      }
      return executeQuery(store, sql, params);
    },
    release() {}
  };
};

describe('API REST - Sistema de Materiales Didácticos (Tec. Cuicalli)', () => {
  let adminToken;
  let estudianteToken;
  let docenteToken;

  before(async () => {
    store = createInMemoryStore();
  });

  it('valida que schema.sql define las 6 tablas requeridas', () => {
    const requiredTables = [
      'usuarios',
      'proveedores',
      'productos',
      'ofertas_temporada',
      'pedidos',
      'detalle_pedido'
    ];
    for (const table of requiredTables) {
      assert.match(schemaSql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
    }
  });

  it('db.buildPoolConfig activa SSL y normaliza sslmode para URLs de Supabase', () => {
    const cfg = db.buildPoolConfig({
      databaseUrl: 'postgresql://postgres.ref:secret@aws-0-us-west-1.pooler.supabase.com:5432/postgres?sslmode=require',
      dbSsl: false
    });
    assert.deepEqual(cfg.ssl, { rejectUnauthorized: false });
    assert.equal(
      cfg.connectionString,
      'postgresql://postgres.ref:secret@aws-0-us-west-1.pooler.supabase.com:5432/postgres'
    );
  });

  it('GET /api/health responde 200 con estado conectado', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.db, 'connected');
    assert.equal(res.body.descuento_docente_porcentaje, 15);
  });

  it('Visitante sin sesión puede ver el catálogo público pero NO ofertas, proveedores ni pedidos', async () => {
    const catalog = await request(app).get('/api/productos');
    assert.equal(catalog.status, 200);
    assert.equal(catalog.body.productos.length, 3);

    const detail = await request(app).get('/api/productos/1');
    assert.equal(detail.status, 200);
    assert.equal(detail.body.producto.nombre, 'Manual de Programación Web');

    const ofertas = await request(app).get('/api/ofertas');
    assert.equal(ofertas.status, 401);

    const proveedores = await request(app).get('/api/proveedores');
    assert.equal(proveedores.status, 401);

    const pedidos = await request(app).post('/api/pedidos').send({ items: [{ id_producto: 1, cantidad: 1 }] });
    assert.equal(pedidos.status, 401);
  });

  it('POST /api/auth/login valida credenciales reales del seed y rechaza contraseñas incorrectas', async () => {
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'admin@cuicalli.edu.mx', password: 'WrongPassword' });
    assert.equal(bad.status, 401);

    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'admin@cuicalli.edu.mx', password: 'Admin123!' });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.rol, 'ADMIN');
    assert.ok(adminRes.body.token);
    adminToken = adminRes.body.token;

    const estRes = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'estudiante@cuicalli.edu.mx', password: 'Estudiante123!' });
    assert.equal(estRes.status, 200);
    assert.equal(estRes.body.rol, 'ESTUDIANTE');
    estudianteToken = estRes.body.token;

    const docRes = await request(app)
      .post('/api/auth/login')
      .send({ correo: 'docente@cuicalli.edu.mx', password: 'Docente123!' });
    assert.equal(docRes.status, 200);
    assert.equal(docRes.body.rol, 'DOCENTE');
    docenteToken = docRes.body.token;
  });

  it('POST /api/auth/register crea nuevo ESTUDIANTE y rechaza correo duplicado', async () => {
    const created = await request(app)
      .post('/api/auth/register')
      .send({
        nombre: 'Luis Nuevo',
        correo: 'luis.nuevo@cuicalli.edu.mx',
        password: 'Password123!'
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.rol, 'ESTUDIANTE');
    assert.ok(created.body.token);

    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({
        nombre: 'Luis Duplicado',
        correo: 'luis.nuevo@cuicalli.edu.mx',
        password: 'Password123!'
      });
    assert.equal(duplicate.status, 409);
  });

  it('Control de roles en /api/ofertas y /api/proveedores', async () => {
    // ESTUDIANTE ve solo ofertas vigentes (1 de 2)
    const estOfertas = await request(app)
      .get('/api/ofertas')
      .set('Authorization', `Bearer ${estudianteToken}`);
    assert.equal(estOfertas.status, 200);
    assert.equal(estOfertas.body.ofertas.length, 1);
    assert.equal(estOfertas.body.ofertas[0].precio_oferta, 160);

    // DOCENTE no tiene permiso en /api/ofertas (especificación: ESTUDIANTE, ADMIN)
    const docOfertas = await request(app)
      .get('/api/ofertas')
      .set('Authorization', `Bearer ${docenteToken}`);
    assert.equal(docOfertas.status, 403);

    // ADMIN puede ver todas con ?todas=true
    const adminOfertas = await request(app)
      .get('/api/ofertas?todas=true')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminOfertas.status, 200);
    assert.equal(adminOfertas.body.ofertas.length, 2);

    // ESTUDIANTE bloqueado en /api/proveedores
    const estProv = await request(app)
      .get('/api/proveedores')
      .set('Authorization', `Bearer ${estudianteToken}`);
    assert.equal(estProv.status, 403);

    // ADMIN lista y crea proveedores ESCUELA y EXTERNO
    const provList = await request(app)
      .get('/api/proveedores')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(provList.status, 200);
    assert.equal(provList.body.proveedores.length, 2);

    const provCreate = await request(app)
      .post('/api/proveedores')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Editorial Norte', contacto: 'ventas@norte.mx', tipo: 'EXTERNO' });
    assert.equal(provCreate.status, 201);
    assert.equal(provCreate.body.proveedor.tipo, 'EXTERNO');
  });

  it('ADMIN puede crear y actualizar productos y ofertas', async () => {
    const newProd = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: 'Calculadora Científica',
        descripcion: 'Modelo técnico',
        precio_base: 300,
        stock: 15,
        id_proveedor: 2
      });
    assert.equal(newProd.status, 201);
    const createdId = newProd.body.producto.id_producto;

    const updatedProd = await request(app)
      .put(`/api/productos/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ precio_base: 280, stock: 12 });
    assert.equal(updatedProd.status, 200);
    assert.equal(updatedProd.body.producto.precio_base, 280);
    assert.equal(updatedProd.body.producto.stock, 12);

    const newOffer = await request(app)
      .post('/api/ofertas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        id_producto: createdId,
        porcentaje_descuento: 10,
        fecha_inicio: todayOffset(0),
        fecha_fin: todayOffset(10)
      });
    assert.equal(newOffer.status, 201);
  });

  it('POST /api/pedidos aplica oferta vigente para ESTUDIANTE y descuenta stock', async () => {
    // Producto 1: precio_base=200, oferta vigente=20% -> precio_unitario=160
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${estudianteToken}`)
      .send({ items: [{ id_producto: 1, cantidad: 2 }] });

    assert.equal(res.status, 201);
    assert.equal(res.body.pedido.subtotal, 400);
    assert.equal(res.body.pedido.descuento_aplicado, 80);
    assert.equal(res.body.pedido.total, 320);
    assert.equal(res.body.resumen_descuento.tipo_descuento, 'OFERTA_TEMPORADA');

    const prodAfter = await request(app).get('/api/productos/1');
    assert.equal(prodAfter.body.producto.stock, 8);
  });

  it('POST /api/pedidos aplica descuento institucional (15%) automático para DOCENTE', async () => {
    // Producto 2: precio_base=400 x 2 = 800 -> 15% descuento = 120 -> total = 680
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${docenteToken}`)
      .send({ items: [{ id_producto: 2, cantidad: 2 }] });

    assert.equal(res.status, 201);
    assert.equal(res.body.pedido.subtotal, 800);
    assert.equal(res.body.pedido.descuento_aplicado, 120);
    assert.equal(res.body.pedido.total, 680);
    assert.equal(res.body.resumen_descuento.tipo_descuento, 'INSTITUCIONAL_DOCENTE');
    assert.equal(res.body.resumen_descuento.porcentaje_institucional, 15);

    const prodAfter = await request(app).get('/api/productos/2');
    assert.equal(prodAfter.body.producto.stock, 3);
  });

  it('POST /api/pedidos rechaza stock insuficiente (409) y hace ROLLBACK', async () => {
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${estudianteToken}`)
      .send({
        items: [
          { id_producto: 1, cantidad: 1 },
          { id_producto: 2, cantidad: 99 } // supera stock disponible (3)
        ]
      });

    assert.equal(res.status, 409);

    // El stock de producto 1 no debió modificarse (sigue en 8)
    const prod1 = await request(app).get('/api/productos/1');
    assert.equal(prod1.body.producto.stock, 8);
  });

  it('GET /api/pedidos/mios devuelve solo pedidos del usuario autenticado y cancelar restaura stock', async () => {
    const estHistory = await request(app)
      .get('/api/pedidos/mios')
      .set('Authorization', `Bearer ${estudianteToken}`);
    assert.equal(estHistory.status, 200);
    assert.equal(estHistory.body.pedidos.length, 1);
    assert.equal(estHistory.body.pedidos[0].total, 320);

    const docHistory = await request(app)
      .get('/api/pedidos/mios')
      .set('Authorization', `Bearer ${docenteToken}`);
    assert.equal(docHistory.status, 200);
    assert.equal(docHistory.body.pedidos.length, 1);
    const docentePedidoId = docHistory.body.pedidos[0].id_pedido;

    // ADMIN cancela el pedido del docente -> stock del producto 2 vuelve de 3 a 5
    const cancelRes = await request(app)
      .patch(`/api/pedidos/${docentePedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'CANCELADO' });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.pedido.estado, 'CANCELADO');

    const prod2After = await request(app).get('/api/productos/2');
    assert.equal(prod2After.body.producto.stock, 5);
  });

  it('Express sirve el frontend estático en public/ y todos los assets .webp de Figma Make', async () => {
    const paths = [
      '/',
      '/styles.css',
      '/js/api.js',
      '/js/app.js',
      '/assets/cuicalli-logo.webp',
      '/assets/products/notebook.webp',
      '/assets/products/calculator.webp',
      '/assets/products/drawing-kit.webp',
      '/assets/products/backpack.webp',
      '/assets/products/laboratory-kit.webp',
      '/assets/products/writing-set.webp'
    ];
    for (const p of paths) {
      const res = await request(app).get(p);
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
      assert.ok(res.headers['content-length'] !== '0', `Expected non-empty body for ${p}`);
    }
  });
});
