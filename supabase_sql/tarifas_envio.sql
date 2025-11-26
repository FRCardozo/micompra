-- Tabla de tarifas para domicilios y tramos intermunicipales

CREATE TABLE IF NOT EXISTS public.tarifas_envio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_origen_id uuid REFERENCES public.municipios(id),
  municipio_destino_id uuid REFERENCES public.municipios(id),
  tipo_servicio text NOT NULL, 
  -- 'intra', 'inter_tienda_a_punto_taxi', 'inter_taxi', 'inter_mototaxi_directo'
  rango_km_min numeric(6,2) DEFAULT 0,
  rango_km_max numeric(6,2), -- null = sin tope
  tarifa_base integer NOT NULL,          -- en pesos
  negociable boolean DEFAULT false,
  activo boolean DEFAULT true,
  creado_en timestamp with time zone DEFAULT now()
);

-- Tarifas intramunicipales base para todos los municipios (puedes luego especificar por municipio)

INSERT INTO public.tarifas_envio (
  municipio_origen_id,
  municipio_destino_id,
  tipo_servicio,
  rango_km_min,
  rango_km_max,
  tarifa_base,
  negociable
)
SELECT 
  m.id,
  m.id,
  'intra',
  0,
  1.0,
  1500,
  false
FROM public.municipios m
ON CONFLICT DO NOTHING;

INSERT INTO public.tarifas_envio (
  municipio_origen_id,
  municipio_destino_id,
  tipo_servicio,
  rango_km_min,
  rango_km_max,
  tarifa_base,
  negociable
)
SELECT 
  m.id,
  m.id,
  'intra',
  1.0,
  2.5,
  2000,
  false
FROM public.municipios m
ON CONFLICT DO NOTHING;

INSERT INTO public.tarifas_envio (
  municipio_origen_id,
  municipio_destino_id,
  tipo_servicio,
  rango_km_min,
  rango_km_max,
  tarifa_base,
  negociable
)
SELECT 
  m.id,
  m.id,
  'intra',
  2.5,
  NULL,
  3000,
  true      -- negociable
FROM public.municipios m
ON CONFLICT DO NOTHING;
