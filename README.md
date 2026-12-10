# Sistema de Materiales Didácticos — Tecnológico Cuicalli

Plataforma web (API REST + PostgreSQL) para la gestión y venta de materiales didácticos del **Tecnológico Cuicalli**.

> **Estado actual:** **Fase 1 (Backend y Base de Datos) completada.** La carpeta `public/` está preparada para la **Fase 2 (Frontend)** a la espera del prototipo de Figma.

---

## Requisitos Previos

- **Node.js** 18 o superior (probado en Node.js v22)
- **PostgreSQL** local o en la nube (**Supabase**, **Neon** o **Render PostgreSQL**)

---

## Instalación y Configuración Local

1. Instala las dependencias:
   ```powershell
   npm.cmd install
   ```
2. Crea tu archivo `.env` a partir de `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Configura `DATABASE_URL` y `JWT_SECRET` en `.env`:
   - **PostgreSQL local:** `DB_SSL=false`
   - **Supabase / Neon / Render:** `DB_SSL=true`
4. Crea las tablas y carga los datos de prueba:
   ```powershell
   npm.cmd run db:init
   ```
   *(Alternativamente puedes ejecutar `database/schema.sql` y `database/seed.sql` directamente en el SQL Editor de Supabase/Neon o con `psql`).*
5. Inicia el servidor:
   ```powershell
   npm.cmd run dev
   ```
   Verifica en: `GET http://localhost:3000/api/health`

---

## Credenciales de Prueba (`database/seed.sql`)

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| `ADMIN` | `admin@cuicalli.edu.mx` | `Admin123!` |
| `ESTUDIANTE` | `estudiante@cuicalli.edu.mx` | `Estudiante123!` |
| `DOCENTE` | `docente@cuicalli.edu.mx` | `Docente123!` |

---

## Endpoints de la API REST

### Salud y Autenticación
- `GET /api/health` *(Público)* — Verifica servidor y conexión a PostgreSQL.
- `POST /api/auth/login` *(Público)* — Inicia sesión y retorna JWT + rol.
- `POST /api/auth/register` *(Público)* — Registra una nueva cuenta `ESTUDIANTE`.
- `GET /api/auth/me` *(Autenticado)* — Perfil del usuario actual.

### Catálogo de Materiales (`/api/productos`)
- `GET /api/productos` *(Público)* — Lista materiales (filtros opcionales `?q=` y `?id_proveedor=`).
- `GET /api/productos/:id` *(Público)* — Detalle de un material.
- `POST /api/productos` *(ADMIN)* — Crea un nuevo material.
- `PUT /api/productos/:id` *(ADMIN)* — Actualiza datos, precio o stock.
- `DELETE /api/productos/:id` *(ADMIN)* — Elimina un material.

### Ofertas de Temporada (`/api/ofertas`)
- `GET /api/ofertas` *(ESTUDIANTE, ADMIN)* — Ofertas vigentes (bloqueado a visitantes y docentes; `ADMIN` puede agregar `?todas=true`).
- `POST /api/ofertas` *(ADMIN)* — Crea una oferta de temporada.
- `PUT /api/ofertas/:id` *(ADMIN)* — Actualiza porcentaje, fechas o estado `activa`.
- `DELETE /api/ofertas/:id` *(ADMIN)* — Elimina una oferta.

### Proveedores (`/api/proveedores`)
- `GET /api/proveedores` *(ADMIN)* — Lista proveedores `ESCUELA` y `EXTERNO` (`?tipo=`, `?activo=`).
- `POST /api/proveedores` *(ADMIN)* — Registra un proveedor.
- `PUT /api/proveedores/:id` *(ADMIN)* — Actualiza datos o estado `activo`.
- `DELETE /api/proveedores/:id` *(ADMIN)* — Elimina el proveedor (o lo desactiva si tiene productos asociados).

### Pedidos (`/api/pedidos`)
- `POST /api/pedidos` *(ESTUDIANTE, DOCENTE)* — Procesa una compra transaccional (`{ items: [{ id_producto, cantidad }] }`):
  - **`ESTUDIANTE`:** Aplica automáticamente ofertas de temporada vigentes por producto.
  - **`DOCENTE`:** Aplica automáticamente el descuento institucional (`DOCENTE_DISCOUNT_PERCENT`, 15% por defecto) sobre el subtotal.
- `GET /api/pedidos/mios` *(ESTUDIANTE, DOCENTE)* — Historial de pedidos del usuario autenticado.
- `GET /api/pedidos` *(ADMIN)* — Lista global de pedidos (`?estado=`, `?id_usuario=`).
- `PATCH /api/pedidos/:id/estado` *(ADMIN)* — Actualiza estado (`PENDIENTE`, `CONFIRMADO`, `ENTREGADO`, `CANCELADO`; cancelar restaura stock automáticamente).

### Usuarios (`/api/usuarios`)
- `GET /api/usuarios` *(ADMIN)* — Lista cuentas sin exponer hashes.
- `POST /api/usuarios` *(ADMIN)* — Crea usuarios de cualquier rol (`ESTUDIANTE`, `DOCENTE`, `ADMIN`).
- `PATCH /api/usuarios/:id/activo` *(ADMIN)* — Activa o desactiva una cuenta.

---

## Pruebas Automatizadas

```powershell
npm.cmd test
```

## Despliegue en Render

- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Variables de entorno requeridas:** `NODE_ENV=production`, `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET`, `DOCENTE_DISCOUNT_PERCENT=15`, `CORS_ORIGIN`.
