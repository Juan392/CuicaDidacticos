-- ============================================================================
-- Datos de Prueba (Seed) - Sistema de Materiales Didácticos (Tec. Cuicalli)
-- ============================================================================
-- Credenciales de prueba (contraseñas hasheadas con bcrypt, 10 rondas):
--   ADMIN:      admin@cuicalli.edu.mx       / Admin123!
--   ESTUDIANTE: estudiante@cuicalli.edu.mx  / Estudiante123!
--   DOCENTE:    docente@cuicalli.edu.mx     / Docente123!
-- ============================================================================

-- 1. Usuarios iniciales
INSERT INTO usuarios (nombre, correo, password_hash, rol, activo)
VALUES
    ('Administración Cuicalli', 'admin@cuicalli.edu.mx', '$2b$10$91aBPgvjiBuydXYKYlAz6Opi5hfT2DVFJmh9TNdMuttFjDkkWXo/K', 'ADMIN', TRUE),
    ('Sofía Hernández Ramírez', 'estudiante@cuicalli.edu.mx', '$2b$10$OqAKjB8JwInbzwx2JYA1IemTdXB92ERvToXeUcsHoeM1EVTILHq3W', 'ESTUDIANTE', TRUE),
    ('Mtro. Carlos Mendoza López', 'docente@cuicalli.edu.mx', '$2b$10$4XeXO7YpEHUd291fI0l3ieUFtcUW4yR2.ABw3O2TXKZ.VHjU.mjo6', 'DOCENTE', TRUE)
ON CONFLICT (correo) DO NOTHING;

-- 2. Proveedores (ESCUELA y EXTERNO)
INSERT INTO proveedores (nombre, contacto, tipo, activo)
SELECT v.nombre, v.contacto, v.tipo, TRUE
FROM (
    VALUES
        ('Imprenta Institucional Tec. Cuicalli', 'imprenta@cuicalli.edu.mx | Ext. 104', 'ESCUELA'),
        ('Laboratorio de Electrónica y Robótica Cuicalli', 'lab.electronica@cuicalli.edu.mx | Edificio B', 'ESCUELA'),
        ('Papelería y Suministros Didácticos del Valle', 'ventas@suministrosdelvalle.mx | 55-4120-8890', 'EXTERNO'),
        ('Editorial Académica Mexicana', 'pedidos@editorialacademica.mx | 55-3301-4421', 'EXTERNO')
) AS v(nombre, contacto, tipo)
WHERE NOT EXISTS (
    SELECT 1 FROM proveedores p WHERE p.nombre = v.nombre
);

-- 3. Productos (Materiales Didácticos)
INSERT INTO productos (nombre, descripcion, precio_base, stock, imagen_url, id_proveedor)
SELECT
    v.nombre,
    v.descripcion,
    v.precio_base,
    v.stock,
    v.imagen_url,
    p.id_proveedor
FROM (
    VALUES
        (
            'Manual de Prácticas de Programación Web',
            'Guía impresa oficial del Tecnológico Cuicalli con ejercicios de HTML5, CSS3, JavaScript y Node.js.',
            180.00,
            45,
            '/assets/products/writing-set.webp',
            'Imprenta Institucional Tec. Cuicalli'
        ),
        (
            'Cuaderno de Ingeniería Cuadriculado A4',
            'Cuaderno institucional de 120 hojas cuadriculadas con portada plastificada y tabla de fórmulas.',
            95.00,
            80,
            '/assets/products/notebook.webp',
            'Imprenta Institucional Tec. Cuicalli'
        ),
        (
            'Kit Básico de Protoboard y Sensores',
            'Incluye protoboard de 830 puntos, jumpers macho-macho, resistencias, LEDs y módulo sensor ultrasónico.',
            340.00,
            25,
            '/assets/products/calculator.webp',
            'Laboratorio de Electrónica y Robótica Cuicalli'
        ),
        (
            'Bata Blanca de Laboratorio con Escudo',
            'Bata de algodón 100% con escudo bordado del Tecnológico Cuicalli, ideal para prácticas de química y física.',
            420.00,
            30,
            '/assets/products/laboratory-kit.webp',
            'Papelería y Suministros Didácticos del Valle'
        ),
        (
            'Juego Geométrico Profesional de Aluminio',
            'Estuche con escuadras de 45° y 60°, transportador y regla graduada de 30 cm en aluminio anodizado.',
            215.00,
            40,
            '/assets/products/drawing-kit.webp',
            'Papelería y Suministros Didácticos del Valle'
        ),
        (
            'Libro: Fundamentos de Bases de Datos Relacionales',
            'Texto académico con modelado entidad-relación, normalización y SQL práctico en PostgreSQL.',
            520.00,
            20,
            '/assets/products/backpack.webp',
            'Editorial Académica Mexicana'
        )
) AS v(nombre, descripcion, precio_base, stock, imagen_url, proveedor_nombre)
JOIN proveedores p ON p.nombre = v.proveedor_nombre
WHERE NOT EXISTS (
    SELECT 1 FROM productos pr WHERE pr.nombre = v.nombre
);

-- 4. Ofertas de Temporada (2 vigentes y 1 vencida para probar filtrado)
INSERT INTO ofertas_temporada (id_producto, porcentaje_descuento, fecha_inicio, fecha_fin, activa)
SELECT
    pr.id_producto,
    v.porcentaje_descuento,
    v.fecha_inicio,
    v.fecha_fin,
    v.activa
FROM (
    VALUES
        (
            'Manual de Prácticas de Programación Web',
            20.00,
            (CURRENT_DATE - INTERVAL '5 days')::DATE,
            (CURRENT_DATE + INTERVAL '30 days')::DATE,
            TRUE
        ),
        (
            'Kit Básico de Protoboard y Sensores',
            15.00,
            (CURRENT_DATE - INTERVAL '2 days')::DATE,
            (CURRENT_DATE + INTERVAL '45 days')::DATE,
            TRUE
        ),
        (
            'Juego Geométrico Profesional de Aluminio',
            10.00,
            (CURRENT_DATE - INTERVAL '60 days')::DATE,
            (CURRENT_DATE - INTERVAL '10 days')::DATE,
            FALSE
        )
) AS v(producto_nombre, porcentaje_descuento, fecha_inicio, fecha_fin, activa)
JOIN productos pr ON pr.nombre = v.producto_nombre
WHERE NOT EXISTS (
    SELECT 1
    FROM ofertas_temporada o
    WHERE o.id_producto = pr.id_producto
      AND o.porcentaje_descuento = v.porcentaje_descuento
);
