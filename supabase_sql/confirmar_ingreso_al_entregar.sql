-- ============================================
-- Confirmar ingreso al ENTREGAR PEDIDO
-- ============================================

CREATE OR REPLACE FUNCTION public.confirmar_ingreso_repartidor_por_pedido()
RETURNS trigger AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric;
BEGIN
  -- Solo cuando cambia a 'entregado'
  IF TG_OP = 'UPDATE'
     AND NEW.estado = 'entregado'
     AND OLD.estado IS DISTINCT FROM NEW.estado
     AND NEW.repartidor_id IS NOT NULL THEN

    v_monto := COALESCE(NEW.tarifa_envio_final, 0);

    -- Buscar wallet del repartidor
    SELECT id
    INTO v_wallet_id
    FROM public.wallets
    WHERE usuario_id = NEW.repartidor_id
    LIMIT 1;

    IF v_wallet_id IS NULL THEN
      -- Si no hay wallet algo está mal, pero no rompemos.
      RETURN NEW;
    END IF;

    -- Marcar transacción como completada
    UPDATE public.transacciones_wallet
    SET estado = 'completado'
    WHERE wallet_id = v_wallet_id
      AND tipo = 'ingreso_pedido'
      AND pedido_id = NEW.id;

    -- Mover de pendiente → disponible
    UPDATE public.wallets
    SET saldo_pendiente  = GREATEST(saldo_pendiente - v_monto, 0),
        saldo_disponible = saldo_disponible + v_monto
    WHERE id = v_wallet_id;

    -- Actualizar estadísticas del repartidor
    UPDATE public.repartidores
    SET total_entregas  = total_entregas + 1,
        total_ganancias = total_ganancias + v_monto
    WHERE usuario_id = NEW.repartidor_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_confirmar_ingreso_repartidor_pedido ON public.pedidos;

CREATE TRIGGER trg_confirmar_ingreso_repartidor_pedido
AFTER UPDATE OF estado ON public.pedidos
FOR EACH ROW
EXECUTE FUNCTION public.confirmar_ingreso_repartidor_por_pedido();
