const db = require('../src/config/db');
const env = require('../src/config/env');

const EXPECTED_TABLES = [
  'usuarios',
  'proveedores',
  'productos',
  'ofertas_temporada',
  'pedidos',
  'detalle_pedido'
];

async function main() {
  if (!env.databaseUrl && !process.env.PGHOST) {
    console.error('ERROR: No se encontró DATABASE_URL en tu archivo .env.');
    console.error('Pega tu URI del Session Pooler de Supabase en .env y vuelve a intentar.');
    process.exit(1);
  }

  if (
    env.databaseUrl.includes('[YOUR-PASSWORD]') ||
    env.databaseUrl.includes('[YOUR-DATABASE-PASSWORD]') ||
    env.databaseUrl.includes('<TU_PASSWORD>')
  ) {
    console.error('ERROR: Aún falta reemplazar la contraseña de ejemplo en DATABASE_URL dentro de .env.');
    process.exit(1);
  }

  try {
    console.log('Probando conexión a PostgreSQL...');
    const info = await db.query(
      'SELECT current_database() AS db, current_user AS usuario, version() AS version'
    );
    const { db: dbName, usuario, version } = info.rows[0];
    console.log(`Conexión exitosa -> BD: ${dbName} | Usuario: ${usuario}`);
    console.log(`Motor: ${version.split(',')[0]}`);

    const tablesRes = await db.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    );

    const existing = new Set(tablesRes.rows.map((r) => r.table_name));
    const missing = EXPECTED_TABLES.filter((t) => !existing.has(t));

    if (missing.length > 0) {
      console.log('\nFaltan tablas por crear:', missing.join(', '));
      console.log('Ejecuta: npm.cmd run db:init');
      process.exitCode = 1;
      return;
    }

    console.log('\nEstado de las 6 tablas requeridas:');
    for (const table of EXPECTED_TABLES) {
      const countRes = await db.query(`SELECT COUNT(*)::int AS total FROM ${table}`);
      console.log(`  - ${table.padEnd(20)} -> ${countRes.rows[0].total} registro(s)`);
    }

    console.log('\nTodo listo: la base de datos en Supabase está conectada y verificada.');
  } catch (err) {
    console.error('\nError al conectar con PostgreSQL:', err.message);

    if (err.code === 'ENOTFOUND' || err.code === 'ENETUNREACH') {
      console.error('Sugerencia: En Supabase usa la URI del "Session pooler" (host *.pooler.supabase.com, IPv4) en lugar de la conexión directa IPv6.');
    } else if (err.code === '28P01') {
      console.error('Sugerencia: Contraseña o usuario incorrectos. Recuerda que en el Session Pooler el usuario es postgres.<tu_project_ref>.');
    } else if (err.message && err.message.toLowerCase().includes('certificate')) {
      console.error('Sugerencia: Verifica que DB_SSL=true esté configurado en .env.');
    }

    process.exitCode = 1;
  } finally {
    await db.pool.end();
  }
}

main();
