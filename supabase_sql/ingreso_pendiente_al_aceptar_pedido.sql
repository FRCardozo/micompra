-- ============================================
-- Registrar ingreso pendiente al aceptar PEDIDO
-- ============================================

CREATE OR REPLACE FUNCTION public.registrar_ingreso_repartidor_por_pedido()
RETURNS trigger AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric;
BEGIN
  -- Solo nos interesa cuando:
  -- 1) Hay repartidor asignado
  -- 2) El estado pasa a 'en_camino'
  -- 3) Antes NO tenía repartidor o el estado era distinto
  IF TG_OP = 'UPDATE'
     AND NEW.repartidor_id IS NOT NULL
     AND NEW.estado = 'en_camino'
     AND (OLD.repartidor_id IS DISTINCT FROM NEW.repartidor_id
          OR OLD.estado IS DISTINCT FROM NEW.estado) THEN

    v_monto := COALESCE(NEW.tarifa_envio_final, 0);

    -- Asegurar wallet
    SELECT id
    INTO v_wallet_id
    FROM public.wallets
    WHERE usuario_id = NEW.repartidor_id
    LIMIT 1;

    IF v_wallet_id IS NULL THEN
      INSERT INTO public.wallets (usuario_id, saldo_disponible, saldo_pendiente, total_recargado)
      VALUES (NEW.repartidor_id, 0, 0, 0)
      RETURNING id INTO v_wallet_id;
    END IF;

    -- Crear transacción pendiente
    INSERT INTO public.transacciones_wallet (
      wallet_id,
      tipo,
      monto,
      descripcion,
      estado,
      pedido_id
    )
    VALUES (
      v_wallet_id,
      'ingreso_pedido',
      v_monto,
      'Ingreso por pedido #' || NEW.numero_pedido,
      'pendiente',
      NEW.id
    );

    -- Sumar a saldo pendiente
    UPDATE public.wallets
    SET saldo_pendiente = saldo_pendiente + v_monto
    WHERE id = v_wallet_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger asociado al update de pedidos
DROP TRIGGER IF EXISTS trg_registrar_ingreso_repartidor_pedido ON public.pedidos;

CREATE TRIGGER trg_registrar_ingreso_repartidor_pedido
AFTER UPDATE OF repartidor_id, estado ON public.pedidos
FOR EACH ROW
EXECUTE FUNCTION public.registrar_ingreso_repartidor_por_pedido();
