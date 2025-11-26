------------
Este primer archivo crea:

- Municipios
- Usuarios (clientes, tiendas, repartidores, admin)
- Wallets
- Categorías
- Cadenas de tiendas
- Tiendas
- Productos
- Repartidores

📌 NO incluye todavía pedidos, mandados, tarifas, ni triggers.
Eso llegará en 02, 03, 04…

-------------

------------------------------------------------------------
-- 01 - SCHEMA BÁSICO MiCompra
-- Crea la estructura mínima para iniciar la plataforma
-- Autor: ChatGPT (para tu sistema MiCompra)
------------------------------------------------------------

-- 🔹 Limpiar tablas si ya existen (opcional)
drop table if exists productos cascade;
drop table if exists tiendas cascade;
drop table if exists cadenas_tiendas cascade;
drop table if exists categorias_productos cascade;
drop table if exists repartidores cascade;
drop table if exists usuarios cascade;
drop table if exists wallets cascade;
drop table if exists municipios cascade;

------------------------------------------------------------
-- 🔹 Tabla: Municipios
------------------------------------------------------------
create table municipios (
    id uuid primary key default gen_random_uuid(),
    nombre text not null,
    departamento text not null,
    tiene_cobertura boolean default false,
    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Usuarios
-- cliente | tienda | repartidor | admin
------------------------------------------------------------
create table usuarios (
    id uuid primary key,              -- mismo ID del auth.user
    email text not null unique,
    nombre text not null,
    telefono text,
    tipo_usuario text not null check (
        tipo_usuario in ('cliente','tienda','repartidor','admin')
    ),
    municipio_id uuid references municipios(id),
    activo boolean default true,
    verificado boolean default false,

    -- métricas internas
    calificacion_promedio numeric default 0,
    total_calificaciones int default 0,

    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Wallets
-- Cada usuario tiene un monedero interno
------------------------------------------------------------
create table wallets (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios(id),
    saldo numeric default 0,
    saldo_pendiente numeric default 0,
    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Categorías de productos
------------------------------------------------------------
create table categorias_productos (
    id uuid primary key default gen_random_uuid(),
    nombre text not null,
    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Cadenas de tiendas (D1, Ara, Éxito…)
------------------------------------------------------------
create table cadenas_tiendas (
    id uuid primary key default gen_random_uuid(),
    nombre text not null unique,
    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Tiendas (sucursales)
------------------------------------------------------------
create table tiendas (
    id uuid primary key default gen_random_uuid(),
    cadena_id uuid references cadenas_tiendas(id),
    nombre text not null,
    direccion text,
    lat numeric, 
    lng numeric,
    municipio_id uuid references municipios(id),

    creada_por uuid references usuarios(id), -- usuario tipo tienda o admin

    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Productos por tienda
------------------------------------------------------------
create table productos (
    id uuid primary key default gen_random_uuid(),
    tienda_id uuid not null references tiendas(id) on delete cascade,
    categoria_id uuid references categorias_productos(id),
    nombre text not null,
    precio numeric not null,
    stock int default 0,
    imagen_url text,
    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla: Repartidores (info adicional)
------------------------------------------------------------
create table repartidores (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios(id) on delete cascade,

    nivel_confianza int default 1,    -- 1 a 5
    modo_pago_efectivo boolean default false,
    modo_intermunicipal boolean default false,

    lat numeric,
    lng numeric,

    disponible boolean default false,

    created_at timestamp default now()
);

------------------------------------------------------------
-- 🔹 Tabla donde se registran los movimientos financieros
------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.movimientos_wallet (
    id BIGSERIAL PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES public.usuarios(id),
    monto_entrada NUMERIC(12,2) DEFAULT 0,
    monto_salida NUMERIC(12,2) DEFAULT 0,
    saldo_final NUMERIC(12,2) NOT NULL,
    descripcion TEXT,
    tipo_movimiento TEXT CHECK (tipo_movimiento IN ('pedido', 'mandado', 'ajuste')),
    referencia_id BIGINT, -- id del pedido o mandado
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


------------------------------------------------------------
-- FIN DEL ARCHIVO 01
------------------------------------------------------------

