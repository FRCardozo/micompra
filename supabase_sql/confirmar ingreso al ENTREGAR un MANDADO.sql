-- ============================================
-- Confirmar ingreso al ENTREGAR MANDADO
-- ============================================

CREATE OR REPLACE FUNCTION public.confirmar_ingreso_repartidor_por_mandado()
RETURNS trigger AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.estado = 'entregado'
     AND OLD.estado IS DISTINCT FROM NEW.estado
     AND NEW.repartidor_id IS NOT NULL THEN

    v_monto := COALESCE(NEW.tarifa_final, NEW.tarifa_base, 0);

    -- Buscar wallet
    SELECT id
    INTO v_wallet_id
    FROM public.wallets
    WHERE usuario_id = NEW.repartidor_id
    LIMIT 1;

    IF v_wallet_id IS NULL THEN
      RETURN NEW;
    END IF;

    -- Marcar transacción como completada
    UPDATE public.transacciones_wallet
    SET estado = 'completado'
    WHERE wallet_id = v_wallet_id
      AND tipo = 'ingreso_mandado'
      AND mandado_id = NEW.id;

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

DROP TRIGGER IF EXISTS trg_confirmar_ingreso_repartidor_mandado ON public.mandados;

CREATE TRIGGER trg_confirmar_ingreso_repartidor_mandado
AFTER UPDATE OF estado ON public.mandados
FOR EACH ROW
EXECUTE FUNCTION public.confirmar_ingreso_repartidor_por_mandado();
