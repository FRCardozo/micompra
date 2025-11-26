-- ============================================
-- 02 - TABLAS OPERATIVAS + TARIFAS + MÉTRICAS
-- ============================================
-- Ejecuta esto DESPUÉS del script 01.
-- Trabajamos siempre en el schema "public".

-- Asegurarnos de tener generación de UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================
-- 1) TIENDAS ALIADAS
-- ==============================
CREATE TABLE IF NOT EXISTS public.tiendas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  descripcion TEXT,
  telefono TEXT,
  direccion TEXT NOT NULL,
  municipio_id UUID NOT NULL REFERENCES public.municipios(id) ON DELETE RESTRICT,
  tipo_tienda TEXT DEFAULT 'aliado', -- ej: 'aliado', 'd1', 'farmacia', etc.
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  acepta_efectivo BOOLEAN NOT NULL DEFAULT TRUE,
  acepta_transferencia BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger para actualizar actualizado_en
CREATE OR REPLACE FUNCTION public.set_timestamp_tiendas()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tiendas_set_timestamp ON public.tiendas;
CREATE TRIGGER trg_tiendas_set_timestamp
BEFORE UPDATE ON public.tiendas
FOR EACH ROW
EXECUTE FUNCTION public.set_timestamp_tiendas();

-- ==============================
-- 2) NIVELES DE REPARTIDOR
--    (confianza / permisos)
-- ==============================
CREATE TABLE IF NOT EXISTS public.niveles_repartidor (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,              -- Ej: "Bronce", "Plata", "Oro"
  descripcion TEXT,
  nivel_orden INT NOT NULL,          -- 1,2,3... (entre más alto, más confianza)
  -- Tope máximo de compra en EFECTIVO que puede gestionar (valor de producto), por pedido
  max_compra_efectivo_por_pedido NUMERIC(12,2) NOT NULL DEFAULT 0,
  -- Tope total de valor de compras en efectivo que puede manejar al día
  max_compra_efectivo_diaria NUMERIC(12,2) NOT NULL DEFAULT 0,
  -- Si puede manejar pagos en efectivo en general
  permite_efectivo BOOLEAN NOT NULL DEFAULT FALSE,
  -- Si puede hacer "mandados" tipo Picker (encargos personalizados)
  permite_mandados BOOLEAN NOT NULL DEFAULT FALSE,
  -- Si puede hacer viajes intermunicipales
  permite_intermunicipal BOOLEAN NOT NULL DEFAULT FALSE,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- Ligamos repartidores a estos niveles (si no existe la columna, la creamos)
ALTER TABLE public.repartidores
  ADD COLUMN IF NOT EXISTS nivel_id INT REFERENCES public.niveles_repartidor(id);

-- Semilla básica de niveles (ajustable luego desde panel admin)
INSERT INTO public.niveles_repartidor (nombre, descripcion, nivel_orden,
                                      max_compra_efectivo_por_pedido,
                                      max_compra_efectivo_diaria,
                                      permite_efectivo,
                                      permite_mandados,
                                      permite_intermunicipal)
SELECT * FROM (
  VALUES
    ('Nivel 1 - Básico',
     'Repartidor nuevo. Solo carreras normales, sin compra con efectivo.',
     1, 0, 0, FALSE, FALSE, FALSE),
    ('Nivel 2 - Confianza Media',
     'Puede manejar compras en efectivo pequeñas.',
     2, 80000, 200000, TRUE, FALSE, FALSE),
    ('Nivel 3 - Alta Confianza',
     'Puede manejar compras en efectivo más grandes, mandados y algunos intermunicipales.',
     3, 150000, 400000, TRUE, TRUE, TRUE)
) AS seed(nombre, descripcion, nivel_orden,
          max_compra_efectivo_por_pedido,
          max_compra_efectivo_diaria,
          permite_efectivo,
          permite_mandados,
          permite_intermunicipal)
WHERE NOT EXISTS (
  SELECT 1 FROM public.niveles_repartidor
);

-- ==============================
-- 3) TARIFAS INTRAMUNICIPALES
--    (por municipio y rango de km)
-- ==============================
CREATE TABLE IF NOT EXISTS public.tarifas_municipales (
  id SERIAL PRIMARY KEY,
  municipio_id UUID NOT NULL REFERENCES public.municipios(id) ON DELETE RESTRICT,
  km_min NUMERIC(6,2) NOT NULL,     -- inclusive
  km_max NUMERIC(6,2),             -- puede ser NULL para "en adelante"
  tarifa NUMERIC(12,2) NOT NULL,
  negociable BOOLEAN NOT NULL DEFAULT FALSE,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para búsquedas rápidas por municipio y rango de distancia
CREATE INDEX IF NOT EXISTS idx_tarifas_municipales_municipio
  ON public.tarifas_municipales (municipio_id);

-- *** IMPORTANTE ***
-- Distancias definidas por ti:
--   < 1 km    = 1.500 (no negociable)
--   1 – 2.5km = 2.000 (no negociable)
--   > 2.5 km  = 3.000 (negociable)
--
-- Vamos a crear una función de semilla que intente buscar los municipios
-- 'Sincé' y 'Galeras'. Si existen, inserta esas tarifas base.

DO $$
DECLARE
  since_id UUID;
  galeras_id UUID;
BEGIN
  SELECT id INTO since_id FROM public.municipios WHERE nombre ILIKE 'Sincé' LIMIT 1;
  SELECT id INTO galeras_id FROM public.municipios WHERE nombre ILIKE 'Galeras' LIMIT 1;

  -- Si existen, insertamos tarifas solo si aún no hay registros para ese municipio
  IF since_id IS NOT NULL AND
     NOT EXISTS (SELECT 1 FROM public.tarifas_municipales WHERE municipio_id = since_id) THEN
    INSERT INTO public.tarifas_municipales (municipio_id, km_min, km_max, tarifa, negociable)
    VALUES 
      (since_id, 0.00, 0.99, 1500, FALSE),
      (since_id, 1.00, 2.50, 2000, FALSE),
      (since_id, 2.51, NULL, 3000, TRUE);
  END IF;

  IF galeras_id IS NOT NULL AND
     NOT EXISTS (SELECT 1 FROM public.tarifas_municipales WHERE municipio_id = galeras_id) THEN
    INSERT INTO public.tarifas_municipales (municipio_id, km_min, km_max, tarifa, negociable)
    VALUES 
      (galeras_id, 0.00, 0.99, 1500, FALSE),
      (galeras_id, 1.00, 2.50, 2000, FALSE),
      (galeras_id, 2.51, NULL, 3000, TRUE);
  END IF;
END;
$$;

-- ==============================
-- 4) TARIFAS INTERMUNICIPALES /
--    RUTAS ENTRE MUNICIPIOS
-- ==============================
CREATE TABLE IF NOT EXISTS public.rutas_intermunicipales (
  id SERIAL PRIMARY KEY,
  origen_id UUID NOT NULL REFERENCES public.municipios(id) ON DELETE RESTRICT,
  destino_id UUID NOT NULL REFERENCES public.municipios(id) ON DELETE RESTRICT,
  tipo_transporte TEXT NOT NULL,           -- 'taxi', 'mototaxi'
  tramo TEXT NOT NULL,                     -- 'tienda_a_punto_taxi', 'punto_taxi_a_punto_aliado_destino', 'directo_mototaxi'
  tarifa_min NUMERIC(12,2) NOT NULL,
  tarifa_max NUMERIC(12,2) NOT NULL,
  negociable BOOLEAN NOT NULL DEFAULT TRUE,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rutas_intermunicipales_origen_destino
  ON public.rutas_intermunicipales (origen_id, destino_id);

-- Semilla básica para la ruta Sincé <-> Galeras (ajustable en panel admin)
DO $$
DECLARE
  since_id UUID;
  galeras_id UUID;
BEGIN
  SELECT id INTO since_id FROM public.municipios WHERE nombre ILIKE 'Sincé' LIMIT 1;
  SELECT id INTO galeras_id FROM public.municipios WHERE nombre ILIKE 'Galeras' LIMIT 1;

  IF since_id IS NOT NULL AND galeras_id IS NOT NULL AND
     NOT EXISTS (
       SELECT 1 FROM public.rutas_intermunicipales 
       WHERE origen_id = since_id AND destino_id = galeras_id
     ) THEN
     
    -- 1) Repartidor local lleva de tienda aliada al punto de taxis (tramo corto)
    INSERT INTO public.rutas_intermunicipales
      (origen_id, destino_id, tipo_transporte, tramo, tarifa_min, tarifa_max, negociable)
    VALUES
      (since_id, galeras_id, 'repartidor_local', 'tienda_a_punto_taxi', 1500, 2000, FALSE);

    -- 2) Taxi hace tramo intermunicipal entre Sincé y Galeras (hasta punto aliado en destino)
    INSERT INTO public.rutas_intermunicipales
      (origen_id, destino_id, tipo_transporte, tramo, tarifa_min, tarifa_max, negociable)
    VALUES
      (since_id, galeras_id, 'taxi', 'punto_taxi_a_punto_aliado_destino', 4000, 6000, TRUE);

    -- 3) Mototaxi directo tienda-origen -> domicilio final en destino (sin pasar por punto taxi)
    INSERT INTO public.rutas_intermunicipales
      (origen_id, destino_id, tipo_transporte, tramo, tarifa_min, tarifa_max, negociable)
    VALUES
      (since_id, galeras_id, 'mototaxi', 'directo_mototaxi', 6000, 10000, TRUE);

  END IF;
END;
$$;

-- ==============================
-- 5) PEDIDOS (tipo Rappi / Uber Eats)
-- ==============================
CREATE TABLE IF NOT EXISTS public.pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_pedido BIGSERIAL UNIQUE,            -- número legible
  cliente_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  tienda_id UUID NOT NULL REFERENCES public.tiendas(id) ON DELETE RESTRICT,
  municipio_id UUID NOT NULL REFERENCES public.municipios(id) ON DELETE RESTRICT,
  estado TEXT NOT NULL DEFAULT 'pendiente',  -- 'pendiente','preparando','listo_recoger','en_camino','entregado','cancelado'
  repartidor_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
  
  -- Info económica básica
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,           -- valor productos
  costo_envio NUMERIC(12,2) NOT NULL DEFAULT 0,        -- costo calculado por plataforma
  tarifa_envio_final NUMERIC(12,2) NOT NULL DEFAULT 0, -- lo que gana el repartidor por envío (o base para repartir)
  total NUMERIC(12,2) NOT NULL DEFAULT 0,              -- subtotal + costo_envio (o más cargos)
  
  -- Método de pago
  tipo_pago TEXT NOT NULL DEFAULT 'transferencia',     -- 'efectivo','transferencia'
  pago_confirmado BOOLEAN NOT NULL DEFAULT FALSE,
  
  -- Distancia y tiempos
  distancia_km NUMERIC(6,2),
  tiempo_estimado INT,           -- en minutos
  fecha_recogida TIMESTAMPTZ,
  fecha_entrega TIMESTAMPTZ,
  
  -- Dirección de entrega
  direccion_entrega TEXT NOT NULL,
  latitud_entrega NUMERIC(10,6),
  longitud_entrega NUMERIC(10,6),
  
  -- Notas
  notas TEXT,
  
  -- Auditoría
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON public.pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_municipio_estado ON public.pedidos(municipio_id, estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_repartidor_estado ON public.pedidos(repartidor_id, estado);

-- Trigger timestamp para pedidos
CREATE OR REPLACE FUNCTION public.set_timestamp_pedidos()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_pedidos_set_timestamp ON public.pedidos;
CREATE TRIGGER trg_pedidos_set_timestamp
BEFORE UPDATE ON public.pedidos
FOR EACH ROW
EXECUTE FUNCTION public.set_timestamp_pedidos();

-- ==============================
-- 6) MANDADOS (tipo Picker / encargos)
-- ==============================
CREATE TABLE IF NOT EXISTS public.mandados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_mandado BIGSERIAL UNIQUE,
  cliente_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  municipio_id UUID NOT NULL REFERENCES public.municipios(id) ON DELETE RESTRICT,
  estado TEXT NOT NULL DEFAULT 'pendiente',  -- 'pendiente','aceptado','en_recogida','recogido','en_entrega','entregado','cancelado'
  repartidor_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
  
  descripcion TEXT NOT NULL,                 -- qué hay que hacer / comprar
  tipo_mandado TEXT NOT NULL DEFAULT 'otro', -- 'compra_rapida','recoger_encomienda','documento','pago_recibo','otro'
  notas TEXT,
  
  -- Tarifa
  tarifa_base NUMERIC(12,2) NOT NULL DEFAULT 0,
  tarifa_final NUMERIC(12,2),               -- valor negociado final
  
  -- Direcciones
  direccion_recogida TEXT,
  direccion_entrega TEXT,
  distancia_km NUMERIC(6,2),
  
  -- Fechas de flujo
  fecha_aceptacion TIMESTAMPTZ,
  fecha_recogida TIMESTAMPTZ,
  fecha_entrega TIMESTAMPTZ,
  
  -- Auditoría
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mandados_municipio_estado ON public.mandados(municipio_id, estado);
CREATE INDEX IF NOT EXISTS idx_mandados_repartidor_estado ON public.mandados(repartidor_id, estado);

-- Trigger timestamp mandados
CREATE OR REPLACE FUNCTION public.set_timestamp_mandados()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_mandados_set_timestamp ON public.mandados;
CREATE TRIGGER trg_mandados_set_timestamp
BEFORE UPDATE ON public.mandados
FOR EACH ROW
EXECUTE FUNCTION public.set_timestamp_mandados();

-- ==============================
-- 7) NEGOCIACIONES DE MANDADOS
--    (cliente <-> repartidor)
-- ==============================
CREATE TABLE IF NOT EXISTS public.negociaciones_mandado (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mandado_id UUID NOT NULL REFERENCES public.mandados(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  tipo_usuario TEXT NOT NULL,           -- 'cliente','repartidor','admin'
  monto_propuesto NUMERIC(12,2) NOT NULL,
  mensaje TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_negociaciones_mandado_mandado
  ON public.negociaciones_mandado(mandado_id);

-- ==============================
-- 8) TRANSACCIONES DE WALLET
-- ==============================
CREATE TABLE IF NOT EXISTS public.transacciones_wallet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,   -- 'ingreso_pedido','ingreso_mandado','retiro','reembolso'
  monto NUMERIC(12,2) NOT NULL,
  descripcion TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente',  -- 'pendiente','completado','cancelado'
  metadata JSONB,                            -- para guardar info adicional
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transacciones_wallet_wallet
  ON public.transacciones_wallet(wallet_id);

-- ==============================
-- 9) MÉTRICAS DE BÚSQUEDAS
--    (qué buscan los clientes)
-- ==============================
CREATE TABLE IF NOT EXISTS public.busquedas_clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
  municipio_id UUID REFERENCES public.municipios(id) ON DELETE SET NULL,
  termino TEXT NOT NULL,
  tipo_busqueda TEXT,         -- 'producto','tienda','categoria','general'
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_busquedas_termino
  ON public.busquedas_clientes USING GIN (to_tsvector('spanish', termino));

CREATE INDEX IF NOT EXISTS idx_busquedas_fecha
  ON public.busquedas_clientes (creado_en);
