import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import { Package, MapPin, DollarSign, Clock, Store } from "lucide-react";

export default function PedidosDisponibles() {
  const { usuario } = useAuth();
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (usuario) cargarPedidos();
  }, [usuario]);

  const cargarPedidos = async () => {
    try {
      setCargando(true);

      const { data, error } = await supabase
        .from("pedidos")
        .select(
          `
          *,
          tiendas (nombre, direccion, telefono),
          usuarios!pedidos_cliente_id_fkey (nombre, telefono)
        `
        )
        .eq("municipio_id", usuario.municipio_id)
        .eq("estado", "listo_recoger")
        .is("repartidor_id", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPedidos(data || []);
    } catch (err) {
      console.error(err);
      alert("Error cargando pedidos");
    } finally {
      setCargando(false);
    }
  };

  const aceptarPedido = async (pedidoId) => {
    try {
      const { error } = await supabase
        .from("pedidos")
        .update({
          repartidor_id: usuario.id,
          estado: "en_camino",
          fecha_recogida: new Date().toISOString(),
        })
        .eq("id", pedidoId);

      if (error) throw error;

      alert("Pedido aceptado");
      cargarPedidos();
    } catch (err) {
      console.error(err);
      alert("No se pudo aceptar");
    }
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto" />
          <p className="mt-4 text-gray-600">Cargando pedidos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Pedidos Disponibles</h2>
        <p className="text-gray-600">Pedidos listos para recoger en tu municipio</p>
      </div>

      {pedidos.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-800 mb-2">
            No hay pedidos disponibles
          </h3>
          <p className="text-gray-600">Los nuevos pedidos aparecerán aquí</p>
        </div>
      ) : (
        pedidos.map((pedido) => (
          <div key={pedido.id} className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <span className="bg-green-100 text-green-800 text-xs font-semibold px-3 py-1 rounded-full">
                  Listo para recoger
                </span>
                <h3 className="text-lg font-bold text-gray-800 mt-2">
                  {pedido.tiendas?.nombre}
                </h3>
                <p className="text-sm text-gray-500">#{pedido.numero_pedido}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-green-600">
                  ${pedido.tarifa_envio_final?.toLocaleString()}
                </p>
                <p className="text-sm text-gray-500">Ganancia</p>
              </div>
            </div>

            <div className="space-y-3 mb-4">
              <div className="flex items-start gap-3">
                <Store className="w-5 h-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Recoger en:</p>
                  <p className="text-sm text-gray-600">{pedido.tiendas?.direccion}</p>
                  <p className="text-sm text-gray-500">{pedido.tiendas?.telefono}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Entregar en:</p>
                  <p className="text-sm text-gray-600">{pedido.direccion_entrega}</p>
                  <p className="text-sm text-gray-500">
                    {pedido.usuarios?.nombre} - {pedido.usuarios?.telefono}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <DollarSign className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Total pedido:</p>
                  <p className="text-sm text-gray-600">
                    ${pedido.total?.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Tiempo estimado:</p>
                  <p className="text-sm text-gray-600">
                    {pedido.tiempo_estimado || 30} min
                  </p>
                </div>
              </div>
            </div>

            {pedido.notas && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                <p className="text-sm font-medium text-yellow-800 mb-1">Notas:</p>
                <p className="text-sm text-yellow-700">{pedido.notas}</p>
              </div>
            )}

            <button
              onClick={() => aceptarPedido(pedido.id)}
              className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700"
            >
              Aceptar Pedido
            </button>
          </div>
        ))
      )}
    </div>
  );
}
