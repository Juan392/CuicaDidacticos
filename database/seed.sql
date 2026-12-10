-- ============================================================================
-- Datos de Prueba (Seed) - Sistema de Materiales Didácticos (Tec. Cuicalli)
-- IDs en formato hexadecimal de 8 caracteres (^[0-9a-f]{8}$)
-- ============================================================================
-- Credenciales de prueba (contraseñas hasheadas con bcrypt, 10 rondas):
--   ADMIN:      admin@cuicalli.edu.mx       / Admin123!
--   ESTUDIANTE: estudiante@cuicalli.edu.mx  / Estudiante123!
--   DOCENTE:    docente@cuicalli.edu.mx     / Docente123!
-- ============================================================================

-- 1. Usuarios iniciales
INSERT INTO usuarios (id_usuario, nombre, correo, password_hash, rol, activo)
VALUES
    ('a1000001', 'Administración Cuicalli', 'admin@cuicalli.edu.mx', '$2b$10$91aBPgvjiBuydXYKYlAz6Opi5hfT2DVFJmh9TNdMuttFjDkkWXo/K', 'ADMIN', TRUE),
    ('e2000001', 'Sofía Hernández Ramírez', 'estudiante@cuicalli.edu.mx', '$2b$10$OqAKjB8JwInbzwx2JYA1IemTdXB92ERvToXeUcsHoeM1EVTILHq3W', 'ESTUDIANTE', TRUE),
    ('d3000001', 'Mtro. Carlos Mendoza López', 'docente@cuicalli.edu.mx', '$2b$10$4XeXO7YpEHUd291fI0l3ieUFtcUW4yR2.ABw3O2TXKZ.VHjU.mjo6', 'DOCENTE', TRUE)
ON CONFLICT (correo) DO NOTHING;

-- 2. Proveedores (ESCUELA y EXTERNO)
INSERT INTO proveedores (id_proveedor, nombre, contacto, tipo, activo)
VALUES
    ('f1000001', 'Imprenta Institucional Tec. Cuicalli', 'imprenta@cuicalli.edu.mx | Ext. 104', 'ESCUELA', TRUE),
    ('f1000002', 'Laboratorio de Electrónica y Robótica Cuicalli', 'lab.electronica@cuicalli.edu.mx | Edificio B', 'ESCUELA', TRUE),
    ('f2000001', 'Papelería y Suministros Didácticos del Valle', 'ventas@suministrosdelvalle.mx | 55-4120-8890', 'EXTERNO', TRUE),
    ('f2000002', 'Editorial Académica Mexicana', 'pedidos@editorialacademica.mx | 55-3301-4421', 'EXTERNO', TRUE)
ON CONFLICT (id_proveedor) DO NOTHING;

-- 3. Productos (Materiales Didácticos alineados 1:1 con las imágenes del catálogo)
INSERT INTO productos (id_producto, nombre, descripcion, precio_base, stock, imagen_url, id_proveedor)
VALUES
    (
        'c10a0001',
        'Cuaderno Institucional Cuicalli',
        'Cuaderno institucional cuadriculado A4 de 120 hojas con espiral metálica, portada oficial del Tecnológico Cuicalli y tabla de fórmulas.',
        86.00,
        42,
        '/assets/products/notebook.webp',
        'f1000001'
    ),
    (
        'c10a0002',
        'Calculadora Científica',
        'Calculadora científica con pantalla natural, funciones trigonométricas, estadísticas y cálculo matricial para materias de ingeniería.',
        349.00,
        18,
        '/assets/products/calculator.webp',
        'f2000001'
    ),
    (
        'c10a0003',
        'Kit de Dibujo Técnico',
        'Estuche profesional con escuadras de 45° y 60°, compás de precisión, transportador y regla graduada de 30 cm.',
        215.00,
        25,
        '/assets/products/drawing-kit.webp',
        'f1000001'
    ),
    (
        'c10a0004',
        'Mochila Escolar Cuicalli',
        'Mochila ergonómica resistente al agua con compartimento acolchado para laptop de 15.6 pulgadas y bolsillos organizadores.',
        579.00,
        12,
        '/assets/products/backpack.webp',
        'f2000001'
    ),
    (
        'c10a0005',
        'Kit de Laboratorio',
        'Equipo práctico de ciencias con lentes de seguridad, cristalería graduada básica, guantes y estuche protector.',
        430.00,
        9,
        '/assets/products/laboratory-kit.webp',
        'f1000002'
    ),
    (
        'c10a0006',
        'Set de Escritura',
        'Estuche académico con bolígrafos de tinta gel, lápices técnicos HB/2B, marcatextos, goma de precisión y sacapuntas metálico.',
        95.00,
        53,
        '/assets/products/writing-set.webp',
        'f2000002'
    )
ON CONFLICT (id_producto) DO NOTHING;

-- 4. Ofertas de Temporada (2 vigentes y 1 vencida para probar filtrado)
INSERT INTO ofertas_temporada (id_oferta, id_producto, porcentaje_descuento, fecha_inicio, fecha_fin, activa)
VALUES
    (
        '0f000001',
        'c10a0001',
        20.00,
        (CURRENT_DATE - INTERVAL '5 days')::DATE,
        (CURRENT_DATE + INTERVAL '30 days')::DATE,
        TRUE
    ),
    (
        '0f000002',
        'c10a0005',
        15.00,
        (CURRENT_DATE - INTERVAL '2 days')::DATE,
        (CURRENT_DATE + INTERVAL '45 days')::DATE,
        TRUE
    ),
    (
        '0f000003',
        'c10a0003',
        10.00,
        (CURRENT_DATE - INTERVAL '60 days')::DATE,
        (CURRENT_DATE - INTERVAL '10 days')::DATE,
        FALSE
    )
ON CONFLICT (id_oferta) DO NOTHING;
