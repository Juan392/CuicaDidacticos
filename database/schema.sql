-- ============================================================================
-- Sistema de Materiales Didácticos - Tecnológico Cuicalli
-- Motor: PostgreSQL (compatible con Supabase, Neon, Render y PostgreSQL local)
-- IDs: Hexadecimales de 8 caracteres (^[0-9a-f]{8}$) generados automáticamente
-- ============================================================================

CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario    VARCHAR(8)   PRIMARY KEY DEFAULT SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)
                               CHECK (id_usuario ~ '^[0-9a-f]{8}$'),
    nombre        VARCHAR(120) NOT NULL,
    correo        VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol           VARCHAR(20)  NOT NULL CHECK (rol IN ('ESTUDIANTE', 'DOCENTE', 'ADMIN')),
    activo        BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proveedores (
    id_proveedor  VARCHAR(8)   PRIMARY KEY DEFAULT SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)
                               CHECK (id_proveedor ~ '^[0-9a-f]{8}$'),
    nombre        VARCHAR(150) NOT NULL,
    contacto      VARCHAR(200) NOT NULL,
    tipo          VARCHAR(20)  NOT NULL CHECK (tipo IN ('ESCUELA', 'EXTERNO')),
    activo        BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS productos (
    id_producto   VARCHAR(8)     PRIMARY KEY DEFAULT SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)
                                 CHECK (id_producto ~ '^[0-9a-f]{8}$'),
    nombre        VARCHAR(150)   NOT NULL,
    descripcion   TEXT,
    precio_base   NUMERIC(10, 2) NOT NULL CHECK (precio_base >= 0),
    stock         INTEGER        NOT NULL DEFAULT 0 CHECK (stock >= 0),
    imagen_url    TEXT,
    id_proveedor  VARCHAR(8)     NOT NULL REFERENCES proveedores(id_proveedor)
                                 ON UPDATE CASCADE
                                 ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS ofertas_temporada (
    id_oferta            VARCHAR(8)    PRIMARY KEY DEFAULT SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)
                                       CHECK (id_oferta ~ '^[0-9a-f]{8}$'),
    id_producto          VARCHAR(8)    NOT NULL REFERENCES productos(id_producto)
                                       ON UPDATE CASCADE
                                       ON DELETE CASCADE,
    porcentaje_descuento NUMERIC(5, 2) NOT NULL CHECK (porcentaje_descuento > 0 AND porcentaje_descuento <= 100),
    fecha_inicio         DATE          NOT NULL,
    fecha_fin            DATE          NOT NULL,
    activa               BOOLEAN       NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_ofertas_fechas CHECK (fecha_fin >= fecha_inicio)
);

CREATE TABLE IF NOT EXISTS pedidos (
    id_pedido          VARCHAR(8)     PRIMARY KEY DEFAULT SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)
                                      CHECK (id_pedido ~ '^[0-9a-f]{8}$'),
    id_usuario         VARCHAR(8)     NOT NULL REFERENCES usuarios(id_usuario)
                                      ON UPDATE CASCADE
                                      ON DELETE RESTRICT,
    fecha              TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    subtotal           NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    descuento_aplicado NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (descuento_aplicado >= 0),
    total              NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
    estado             VARCHAR(30)    NOT NULL DEFAULT 'CONFIRMADO'
                                      CHECK (estado IN ('PENDIENTE', 'CONFIRMADO', 'ENTREGADO', 'CANCELADO'))
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
    id_detalle      VARCHAR(8)     PRIMARY KEY DEFAULT SUBSTR(REPLACE(gen_random_uuid()::text, '-', ''), 1, 8)
                                   CHECK (id_detalle ~ '^[0-9a-f]{8}$'),
    id_pedido       VARCHAR(8)     NOT NULL REFERENCES pedidos(id_pedido)
                                   ON UPDATE CASCADE
                                   ON DELETE CASCADE,
    id_producto     VARCHAR(8)     NOT NULL REFERENCES productos(id_producto)
                                   ON UPDATE CASCADE
                                   ON DELETE RESTRICT,
    cantidad        INTEGER        NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10, 2) NOT NULL CHECK (precio_unitario >= 0)
);

-- Índices para acelerar consultas frecuentes y llaves foráneas
CREATE INDEX IF NOT EXISTS idx_productos_proveedor     ON productos (id_proveedor);
CREATE INDEX IF NOT EXISTS idx_ofertas_producto        ON ofertas_temporada (id_producto);
CREATE INDEX IF NOT EXISTS idx_ofertas_vigencia        ON ofertas_temporada (activa, fecha_inicio, fecha_fin);
CREATE INDEX IF NOT EXISTS idx_pedidos_usuario         ON pedidos (id_usuario, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_detalle_pedido_pedido   ON detalle_pedido (id_pedido);
CREATE INDEX IF NOT EXISTS idx_detalle_pedido_producto ON detalle_pedido (id_producto);
