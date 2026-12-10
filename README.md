# Sistema de Materiales Didácticos — Tecnológico Cuicalli

Plataforma web responsiva **Full-Stack** (HTML5, CSS3, JavaScript puro + Node.js/Express + PostgreSQL/Supabase) para la compra, consulta y administración de materiales didácticos del **Tecnológico Cuicalli**.

---

## Características Principales

### Roles y Reglas de Negocio
| Rol | Permisos y Funcionalidad |
| :--- | :--- |
| **Visitante (sin sesión)** | Visualiza el catálogo público (`nombre`, `descripcion`, `precio_base`, `stock`, `proveedor`), busca materiales y consulta detalles. **Bloqueado** para ver ofertas de temporada y comprar. |
| **Estudiante (`ESTUDIANTE`)** | Visualiza **ofertas de temporada vigentes**, agrega materiales al carrito, compra con descuento automático por oferta vigente y consulta su historial (`Mis pedidos`). |
| **Docente (`DOCENTE`)** | Compra materiales con **descuento institucional automático** calculado en el backend (`15%` por defecto, configurable con `DOCENTE_DISCOUNT_PERCENT`) y consulta su historial. |
| **Administrador (`ADMIN`)** | Panel administrativo responsivo para gestionar **Productos**, **Proveedores** (`ESCUELA` y `EXTERNO`), **Ofertas de temporada** y estados de **Pedidos** (cancelar un pedido restaura el inventario automáticamente). |

### Stack Tecnológico
- **Frontend (`public/`):** HTML5 semántico, CSS3 responsivo (Flexbox, CSS Grid, Media Queries a `900px` y `680px`, paleta `#123c8c` / `#0a2463` / `#F87C63`, tipografía `Inter`) y JavaScript modular nativo (`fetch` API), basado en el prototipo de Figma Make.
- **Backend (`src/`):** Node.js + Express (`helmet`, `cors`, manejo centralizado de errores PostgreSQL).
- **Seguridad:** Contraseñas hasheadas con `bcrypt` (10 rondas), sesiones stateless con `jsonwebtoken` (JWT) y middlewares `authenticateToken` + `authorizeRoles`.
- **Base de Datos (`database/`):** PostgreSQL (compatible con **Supabase**, **Neon**, **Render** y PostgreSQL local) con transacciones atómicas (`BEGIN ... FOR UPDATE ... COMMIT`) para control de stock.
- **Pruebas (`tests/`):** Suite automatizada con `node:test` y `supertest` (`13` pruebas de integración).

---

## Modelo Relacional de Base de Datos

```mermaid
erDiagram
    usuarios ||--o{ pedidos : realiza
    proveedores ||--o{ productos : suministra
    productos ||--o{ ofertas_temporada : tiene
    pedidos ||--|{ detalle_pedido : contiene
    productos ||--o{ detalle_pedido : incluido_en

    usuarios {
        varchar_8 id_usuario PK "hex 8 chars"
        varchar nombre
        varchar correo UK
        varchar password_hash
        varchar rol "ESTUDIANTE | DOCENTE | ADMIN"
        boolean activo
        timestamptz creado_en
    }
    proveedores {
        varchar_8 id_proveedor PK "hex 8 chars"
        varchar nombre
        varchar contacto
        varchar tipo "ESCUELA | EXTERNO"
        boolean activo
    }
    productos {
        varchar_8 id_producto PK "hex 8 chars"
        varchar nombre
        text descripcion
        numeric precio_base
        integer stock
        text imagen_url
        varchar_8 id_proveedor FK
    }
    ofertas_temporada {
        varchar_8 id_oferta PK "hex 8 chars"
        varchar_8 id_producto FK
        numeric porcentaje_descuento
        date fecha_inicio
        date fecha_fin
        boolean activa
    }
    pedidos {
        varchar_8 id_pedido PK "hex 8 chars"
        varchar_8 id_usuario FK
        timestamptz fecha
        numeric subtotal
        numeric descuento_aplicado
        numeric total
        varchar estado "PENDIENTE | CONFIRMADO | ENTREGADO | CANCELADO"
    }
    detalle_pedido {
        varchar_8 id_detalle PK "hex 8 chars"
        varchar_8 id_pedido FK
        varchar_8 id_producto FK
        integer cantidad
        numeric precio_unitario
    }
```

---

## Estructura del Proyecto

```text
tec-cuicalli/
├── database/
│   ├── schema.sql           # Creación de las 6 tablas, restricciones CHECK, FK e índices
│   └── seed.sql             # Datos semilla idempotentes (usuarios bcrypt, proveedores, productos, ofertas)
├── scripts/
│   ├── init-db.js           # Ejecuta schema.sql y seed.sql sobre DATABASE_URL
│   └── test-db.js           # Verifica conexión, tablas existentes y conteos reales
├── src/
│   ├── config/
│   │   ├── env.js           # Carga y validación de variables de entorno
│   │   └── db.js            # Pool pg optimizado para Supabase/Neon/Render (SSL + pooler IPv4)
│   ├── middlewares/
│   │   ├── auth.js          # Verificación de JWT y control de roles
│   │   └── errorHandler.js  # Manejo centralizado de errores HTTP y códigos PostgreSQL
│   ├── controllers/         # Lógica de negocio (auth, productos, ofertas, proveedores, pedidos, usuarios)
│   ├── routes/              # Rutas Express organizadas por recurso
│   ├── utils/
│   │   └── validators.js    # Validaciones de entrada y redondeo monetario
│   └── app.js               # Punto de entrada del servidor Express + archivos estáticos
├── public/
│   ├── assets/              # Logo oficial y fotografías de productos (.webp)
│   ├── js/
│   │   ├── api.js           # Cliente fetch API y gestión de sesión JWT
│   │   └── app.js           # Vistas interactivas (Catálogo, Login, Estudiante, Docente, Historial, Admin)
│   ├── index.html           # Documento HTML5
│   └── styles.css           # Estilos responsivos basados en el prototipo de Figma
├── tests/
│   └── api.test.js          # Suite automatizada (13 pruebas)
├── .env.example
├── .gitignore
└── package.json
```

---

## Instalación y Uso Local

### 1. Instalar dependencias
```bash
npm install
```
*(En PowerShell de Windows con scripts restringidos usa `npm.cmd install`).*

### 2. Configurar variables de entorno
Crea `.env` a partir de `.env.example`:
```bash
cp .env.example .env
```

Variables disponibles:
```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres
DB_SSL=true
JWT_SECRET=clave_secreta_larga_y_aleatoria
JWT_EXPIRES_IN=8h
DOCENTE_DISCOUNT_PERCENT=15
CORS_ORIGIN=*
```

> **Tip para Supabase y Render:** Utiliza siempre la URI del **Session pooler** (puerto `5432`, IPv4) en lugar de la conexión directa (`db.*.supabase.co`, que es solo IPv6).

### 3. Inicializar y verificar la base de datos
```bash
npm run db:init
npm run db:test
```

### 4. Iniciar el servidor
```bash
npm run dev
```
Abre `http://localhost:3000` en tu navegador.

---

## Credenciales de Prueba (`database/seed.sql`)

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| `ADMIN` | `admin@cuicalli.edu.mx` | `Admin123!` |
| `ESTUDIANTE` | `estudiante@cuicalli.edu.mx` | `Estudiante123!` |
| `DOCENTE` | `docente@cuicalli.edu.mx` | `Docente123!` |

---

## Referencia de la API REST

### Salud y Autenticación
| Método | Endpoint | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Público | Verifica estado del servidor, BD y porcentaje de descuento docente. |
| `POST` | `/api/auth/login` | Público | Valida credenciales (`bcrypt`) y retorna JWT + rol del usuario. |
| `POST` | `/api/auth/register` | Público | Registra una nueva cuenta con rol `ESTUDIANTE`. |
| `GET` | `/api/auth/me` | Autenticado | Devuelve el perfil del usuario autenticado. |

### Catálogo de Materiales (`/api/productos`)
| Método | Endpoint | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/productos` | Público | Lista el catálogo (soporta `?q=` y `?id_proveedor=`). |
| `GET` | `/api/productos/:id` | Público | Detalle de un material específico. |
| `POST` | `/api/productos` | `ADMIN` | Crea un nuevo material asociado a un proveedor activo. |
| `PUT` | `/api/productos/:id` | `ADMIN` | Actualiza precio, stock, descripción, imagen o proveedor. |
| `DELETE` | `/api/productos/:id` | `ADMIN` | Elimina un material (protegido si tiene pedidos asociados). |

### Ofertas de Temporada (`/api/ofertas`)
| Método | Endpoint | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ofertas` | `ESTUDIANTE`, `ADMIN` | Devuelve ofertas vigentes (`ADMIN` puede usar `?todas=true`). |
| `POST` | `/api/ofertas` | `ADMIN` | Crea una oferta de temporada. |
| `PUT` | `/api/ofertas/:id` | `ADMIN` | Edita porcentaje, vigencia o estado `activa`. |
| `DELETE` | `/api/ofertas/:id` | `ADMIN` | Elimina una oferta. |

### Proveedores (`/api/proveedores`)
| Método | Endpoint | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/proveedores` | `ADMIN` | Lista proveedores `ESCUELA` y `EXTERNO` (`?tipo=`, `?activo=`). |
| `POST` | `/api/proveedores` | `ADMIN` | Registra un proveedor interno o externo. |
| `PUT` | `/api/proveedores/:id` | `ADMIN` | Actualiza datos o estado `activo`. |
| `DELETE` | `/api/proveedores/:id` | `ADMIN` | Elimina el proveedor o lo desactiva si tiene productos ligados. |

### Pedidos (`/api/pedidos`) y Usuarios (`/api/usuarios`)
| Método | Endpoint | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/pedidos` | `ESTUDIANTE`, `DOCENTE` | Procesa compra atómica con descuento por oferta (`ESTUDIANTE`) o institucional (`DOCENTE`). |
| `GET` | `/api/pedidos/mios` | `ESTUDIANTE`, `DOCENTE` | Historial de pedidos con sus detalles del usuario autenticado. |
| `GET` | `/api/pedidos` | `ADMIN` | Lista global de pedidos (`?estado=`, `?id_usuario=`). |
| `PATCH` | `/api/pedidos/:id/estado` | `ADMIN` | Cambia estado (`PENDIENTE`, `CONFIRMADO`, `ENTREGADO`, `CANCELADO`; cancelar restaura stock). |
| `GET` | `/api/usuarios` | `ADMIN` | Lista usuarios registrados (sin `password_hash`). |
| `POST` | `/api/usuarios` | `ADMIN` | Da de alta cuentas `ESTUDIANTE`, `DOCENTE` o `ADMIN`. |
| `PATCH` | `/api/usuarios/:id/activo` | `ADMIN` | Activa o desactiva una cuenta. |

---

## Pruebas Automatizadas

```bash
npm test
```

## Despliegue en Render

1. Crea un **Web Service** en Render conectado a este repositorio de GitHub.
2. Configura:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Agrega las variables de entorno en Render:
   - `NODE_ENV=production`
   - `DATABASE_URL` *(URI del Session pooler de Supabase)*
   - `DB_SSL=true`
   - `JWT_SECRET` *(clave segura de al menos 32 caracteres)*
   - `DOCENTE_DISCOUNT_PERCENT=15`
   - `CORS_ORIGIN=https://<tu-servicio>.onrender.com`
