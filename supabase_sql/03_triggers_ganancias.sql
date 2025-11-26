-- ============================================
-- 03_triggers_ganancias.sql
-- Manejo de saldo_pendiente / saldo_disponible
-- y transacciones de wallet para repartidores
-- ============================================

-- 1) TABLA DE TRANSACCIONES DEL WALLET
-- (Si ya la creaste antes y tiene esta estructura, no pasa nada grave;
-- si te da error de "already exists", avísame y la ajustamos.
-- Lo normal es que aquí se cree por primera vez.)

CREATE TABLE IF NOT EXISTS public.transacciones_wallet (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id       uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  tipo            text NOT NULL,   -- 'ingreso_pedido', 'ingreso_mandado', 'retiro', 'reembolso', etc.
  monto           numeric(12,2) NOT NULL CHECK (monto >= 0),
  descripcion     text,
  referencia_tipo text,            -- 'pedido' | 'mandado' | null
  referencia_id   uuid,
  estado          text NOT NULL DEFAULT 'completado', -- 'pendiente' | 'completado' | 'cancelado'
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Asegurar que wallets tenga los campos esperados (si ya existen, esto fallará;
-- si te da error, simplemente ignora este bloque o coméntalo).
ALTER TABLE public.wallets
  ADD COLUMN IF NOT EXISTS saldo_disponible numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS saldo_pendiente  numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_recargado  numeric(12,2) NOT NULL DEFAULT 0;

-- Asegurar campos en repartidores (igual, si ya existen no pasa nada).
ALTER TABLE public.repartidores
  ADD COLUMN IF NOT EXISTS total_entregas  integer      NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_ganancias numeric(12,2) NOT NULL DEFAULT 0;


-- ============================================
-- 2) FUNCIONES Y TRIGGERS PARA PEDIDOS
-- ============================================

-- Cuando el pedido pasa a EN_CAMINO -> saldo_pendiente += tarifa_envio_final
CREATE OR REPLACE FUNCTION public.fn_pedido_en_camino_wallet()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric(12,2);
BEGIN
  -- Solo nos interesa cuando el pedido pasa a 'en_camino'
  IF TG_OP = 'UPDATE'
     AND NEW.estado = 'en_camino'
     AND (OLD.estado IS DISTINCT FROM NEW.estado)
     AND NEW.repartidor_id IS NOT NULL THEN

    v_monto := COALESCE(NEW.tarifa_envio_final, 0);

    IF v_monto > 0 THEN
      SELECT id INTO v_wallet_id
      FROM public.wallets
      WHERE usuario_id = NEW.repartidor_id
      LIMIT 1;

      IF v_wallet_id IS NOT NULL THEN
        -- Aumentar saldo pendiente
        UPDATE public.wallets
        SET saldo_pendiente = saldo_pendiente + v_monto
        WHERE id = v_wallet_id;

        -- Registrar transacción pendiente
        INSERT INTO public.transacciones_wallet (
          wallet_id, tipo, monto, descripcion,
          referencia_tipo, referencia_id, estado
        )
        VALUES (
          v_wallet_id,
          'ingreso_pedido',
          v_monto,
          'Ganancia pendiente por pedido #' || COALESCE(NEW.numero_pedido::text, NEW.id::text),
          'pedido',
          NEW.id,
          'pendiente'
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger: se dispara después de UPDATE en pedidos
DROP TRIGGER IF EXISTS trg_pedido_en_camino_wallet ON public.pedidos;
CREATE TRIGGER trg_pedido_en_camino_wallet
AFTER UPDATE ON public.pedidos
FOR EACH ROW
EXECUTE FUNCTION public.fn_pedido_en_camino_wallet();


-- Cuando el pedido pasa a ENTREGADO -> saldo_pendiente -= monto, saldo_disponible += monto
CREATE OR REPLACE FUNCTION public.fn_pedido_entregado_wallet()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric(12,2);
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.estado = 'entregado'
     AND (OLD.estado IS DISTINCT FROM NEW.estado)
     AND NEW.repartidor_id IS NOT NULL THEN

    v_monto := COALESCE(NEW.tarifa_envio_final, 0);

    IF v_monto > 0 THEN
      SELECT id INTO v_wallet_id
      FROM public.wallets
      WHERE usuario_id = NEW.repartidor_id
      LIMIT 1;

      IF v_wallet_id IS NOT NULL THEN
        -- Mover de pendiente a disponible
        UPDATE public.wallets
        SET
          saldo_pendiente  = GREATEST(saldo_pendiente - v_monto, 0),
          saldo_disponible = saldo_disponible + v_monto
        WHERE id = v_wallet_id;

        -- Registrar transacción completada
        INSERT INTO public.transacciones_wallet (
          wallet_id, tipo, monto, descripcion,
          referencia_tipo, referencia_id, estado
        )
        VALUES (
          v_wallet_id,
          'ingreso_pedido',
          v_monto,
          'Pedido entregado #' || COALESCE(NEW.numero_pedido::text, NEW.id::text),
          'pedido',
          NEW.id,
          'completado'
        );

        -- Actualizar estadísticas del repartidor
        UPDATE public.repartidores
        SET
          total_entregas  = total_entregas + 1,
          total_ganancias = total_ganancias + v_monto
        WHERE usuario_id = NEW.repartidor_id;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pedido_entregado_wallet ON public.pedidos;
CREATE TRIGGER trg_pedido_entregado_wallet
AFTER UPDATE ON public.pedidos
FOR EACH ROW
EXECUTE FUNCTION public.fn_pedido_entregado_wallet();


-- ============================================
-- 3) FUNCIONES Y TRIGGERS PARA MANDADOS
-- ============================================

-- Cuando el mandado pasa a ACEPTADO -> saldo_pendiente += tarifa_final
CREATE OR REPLACE FUNCTION public.fn_mandado_aceptado_wallet()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric(12,2);
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.estado = 'aceptado'
     AND (OLD.estado IS DISTINCT FROM NEW.estado)
     AND NEW.repartidor_id IS NOT NULL THEN

    v_monto := COALESCE(NEW.tarifa_final, NEW.tarifa_base, 0);

    IF v_monto > 0 THEN
      SELECT id INTO v_wallet_id
      FROM public.wallets
      WHERE usuario_id = NEW.repartidor_id
      LIMIT 1;

      IF v_wallet_id IS NOT NULL THEN
        UPDATE public.wallets
        SET saldo_pendiente = saldo_pendiente + v_monto
        WHERE id = v_wallet_id;

        INSERT INTO public.transacciones_wallet (
          wallet_id, tipo, monto, descripcion,
          referencia_tipo, referencia_id, estado
        )
        VALUES (
          v_wallet_id,
          'ingreso_mandado',
          v_monto,
          'Ganancia pendiente por mandado #' || COALESCE(NEW.numero_mandado::text, NEW.id::text),
          'mandado',
          NEW.id,
          'pendiente'
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mandado_aceptado_wallet ON public.mandados;
CREATE TRIGGER trg_mandado_aceptado_wallet
AFTER UPDATE ON public.mandados
FOR EACH ROW
EXECUTE FUNCTION public.fn_mandado_aceptado_wallet();


-- Cuando el mandado pasa a ENTREGADO -> saldo_pendiente -= monto, saldo_disponible += monto
CREATE OR REPLACE FUNCTION public.fn_mandado_entregado_wallet()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric(12,2);
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.estado = 'entregado'
     AND (OLD.estado IS DISTINCT FROM NEW.estado)
     AND NEW.repartidor_id IS NOT NULL THEN

    v_monto := COALESCE(NEW.tarifa_final, NEW.tarifa_base, 0);

    IF v_monto > 0 THEN
      SELECT id INTO v_wallet_id
      FROM public.wallets
      WHERE usuario_id = NEW.repartidor_id
      LIMIT 1;

      IF v_wallet_id IS NOT NULL THEN
        UPDATE public.wallets
        SET
          saldo_pendiente  = GREATEST(saldo_pendiente - v_monto, 0),
          saldo_disponible = saldo_disponible + v_monto
        WHERE id = v_wallet_id;

        INSERT INTO public.transacciones_wallet (
          wallet_id, tipo, monto, descripcion,
          referencia_tipo, referencia_id, estado
        )
        VALUES (
          v_wallet_id,
          'ingreso_mandado',
          v_monto,
          'Mandado entregado #' || COALESCE(NEW.numero_mandado::text, NEW.id::text),
          'mandado',
          NEW.id,
          'completado'
        );

        UPDATE public.repartidores
        SET
          total_entregas  = total_entregas + 1,
          total_ganancias = total_ganancias + v_monto
        WHERE usuario_id = NEW.repartidor_id;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mandado_entregado_wallet ON public.mandados;
CREATE TRIGGER trg_mandado_entregado_wallet
AFTER UPDATE ON public.mandados
FOR EACH ROW
EXECUTE FUNCTION public.fn_mandado_entregado_wallet();
