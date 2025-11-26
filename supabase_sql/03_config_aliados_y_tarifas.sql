-- 03_config_aliados_y_tarifas.sql
-- Ajustes de configuración por aliado (tienda/restaurante/D1, etc.)

ALTER TABLE public.tiendas
  ADD COLUMN IF NOT EXISTS modo_cobro text CHECK (modo_cobro IN ('comision', 'suscripcion', 'gratis')) DEFAULT 'gratis',
  ADD COLUMN IF NOT EXISTS porcentaje_comision numeric(5,2) DEFAULT 0,       -- ej: 5.00 = 5%
  ADD COLUMN IF NOT EXISTS plan_suscripcion text,                             -- 'basico','pro','full'
  ADD COLUMN IF NOT EXISTS usa_domiciliarios_propios boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS usa_repartidores_plataforma boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS permite_contraentrega boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS permite_pago_digital boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS permite_efectivo boolean DEFAULT false;
