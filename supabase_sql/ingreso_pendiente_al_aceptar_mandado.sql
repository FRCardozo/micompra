-- ============================================
-- Registrar ingreso pendiente al aceptar MANDADO
-- ============================================

CREATE OR REPLACE FUNCTION public.registrar_ingreso_repartidor_por_mandado()
RETURNS trigger AS $$
DECLARE
  v_wallet_id uuid;
  v_monto numeric;
BEGIN
  -- Cuando pasa de 'pendiente' a 'aceptado' y se asigna repartidor
  IF TG_OP = 'UPDATE'
     AND NEW.repartidor_id IS NOT NULL
     AND NEW.estado = 'aceptado'
     AND OLD.estado = 'pendiente' THEN

    v_monto := COALESCE(NEW.tarifa_final, NEW.tarifa_base, 0);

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
      mandado_id
    )
    VALUES (
      v_wallet_id,
      'ingreso_mandado',
      v_monto,
      'Ingreso por mandado #' || NEW.numero_mandado,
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

DROP TRIGGER IF EXISTS trg_registrar_ingreso_repartidor_mandado ON public.mandados;

CREATE TRIGGER trg_registrar_ingreso_repartidor_mandado
AFTER UPDATE OF repartidor_id, estado ON public.mandados
FOR EACH ROW
EXECUTE FUNCTION public.registrar_ingreso_repartidor_por_mandado();
