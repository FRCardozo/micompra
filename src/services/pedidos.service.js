import { supabase } from '../lib/supabase';

export const pedidosService = {
  async getDisponiblesByMunicipio(municipioId) {
    const { data, error } = await supabase
      .from('pedidos')
      .select(`
        *,
        tiendas (nombre, direccion, telefono),
        usuarios!pedidos_cliente_id_fkey (nombre, telefono)
      `)
      .eq('municipio_id', municipioId)
      .eq('estado', 'listo_recoger')
      .is('repartidor_id', null)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async aceptarPedido({ pedidoId, repartidorId }) {
    const { error } = await supabase
      .from('pedidos')
      .update({
        repartidor_id: repartidorId,
        estado: 'en_camino',
        fecha_recogida: new Date().toISOString(),
      })
      .eq('id', pedidoId);

    if (error) throw error;
    return true;
  },

  async marcarEntregado(pedidoId) {
    const { error } = await supabase
      .from('pedidos')
      .update({
        estado: 'entregado',
        fecha_entrega: new Date().toISOString(),
      })
      .eq('id', pedidoId);

    if (error) throw error;
    return true;
  },
};
