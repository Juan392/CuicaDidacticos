const fs = require('fs');
const path = require('path');
const db = require('../src/config/db');

async function runSqlFile(filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  await db.pool.query(sql);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const reset = args.has('--reset');
  const schemaOnly = args.has('--schema-only');
  const seedOnly = args.has('--seed-only');

  const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
  const seedPath = path.join(__dirname, '..', 'database', 'seed.sql');

  try {
    if (reset) {
      console.log('Eliminando tablas existentes (--reset)...');
      await db.pool.query(
        'DROP TABLE IF EXISTS detalle_pedido, pedidos, ofertas_temporada, productos, proveedores, usuarios CASCADE;'
      );
    }

    if (!seedOnly) {
      console.log('Ejecutando database/schema.sql...');
      await runSqlFile(schemaPath);
      console.log('Esquema creado/verificado correctamente.');
    }

    if (!schemaOnly) {
      console.log('Ejecutando database/seed.sql...');
      await runSqlFile(seedPath);
      console.log('Datos de prueba cargados correctamente.');
    }
  } catch (err) {
    console.error('Error al inicializar la base de datos:', err.message);
    process.exitCode = 1;
  } finally {
    await db.pool.end();
  }
}

main();
