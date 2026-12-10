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

-- 3. Productos (Materiales Didácticos alineados 1:1 con las imágenes del catálogo)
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
            'Cuaderno Institucional Cuicalli',
            'Cuaderno institucional cuadriculado A4 de 120 hojas con espiral metálica, portada oficial del Tecnológico Cuicalli y tabla de fórmulas.',
            86.00,
            42,
            '/assets/products/notebook.webp',
            'Imprenta Institucional Tec. Cuicalli'
        ),
        (
            'Calculadora Científica',
            'Calculadora científica con pantalla natural, funciones trigonométricas, estadísticas y cálculo matricial para materias de ingeniería.',
            349.00,
            18,
            '/assets/products/calculator.webp',
            'Papelería y Suministros Didácticos del Valle'
        ),
        (
            'Kit de Dibujo Técnico',
            'Estuche profesional con escuadras de 45° y 60°, compás de precisión, transportador y regla graduada de 30 cm.',
            215.00,
            25,
            '/assets/products/drawing-kit.webp',
            'Imprenta Institucional Tec. Cuicalli'
        ),
        (
            'Mochila Escolar Cuicalli',
            'Mochila ergonómica resistente al agua con compartimento acolchado para laptop de 15.6 pulgadas y bolsillos organizadores.',
            579.00,
            12,
            '/assets/products/backpack.webp',
            'Papelería y Suministros Didácticos del Valle'
        ),
        (
            'Kit de Laboratorio',
            'Equipo práctico de ciencias con lentes de seguridad, cristalería graduada básica, guantes y estuche protector.',
            430.00,
            9,
            '/assets/products/laboratory-kit.webp',
            'Laboratorio de Electrónica y Robótica Cuicalli'
        ),
        (
            'Set de Escritura',
            'Estuche académico con bolígrafos de tinta gel, lápices técnicos HB/2B, marcatextos, goma de precisión y sacapuntas metálico.',
            95.00,
            53,
            '/assets/products/writing-set.webp',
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
            'Cuaderno Institucional Cuicalli',
            20.00,
            (CURRENT_DATE - INTERVAL '5 days')::DATE,
            (CURRENT_DATE + INTERVAL '30 days')::DATE,
            TRUE
        ),
        (
            'Kit de Laboratorio',
            15.00,
            (CURRENT_DATE - INTERVAL '2 days')::DATE,
            (CURRENT_DATE + INTERVAL '45 days')::DATE,
            TRUE
        ),
        (
            'Kit de Dibujo Técnico',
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
