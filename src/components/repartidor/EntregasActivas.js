import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import { Package, MapPin, Phone, CheckCircle } from "lucide-react";

export default function EntregasActivas() {
  const { usuario } = useAuth();
  const [pedidos, setPedidos] = useState([]);
  const [mandados, setMandados] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (usuario) cargarEntregas();
  }, [usuario]);

  const cargarEntregas = async () => {
    try {
      setCargando(true);

      const { data: pedidosData, error: pedidosError } = await supabase
        .from("pedidos")
        .select(
          `
          *,
          tiendas (nombre, direccion, telefono),
          usuarios!pedidos_cliente_id_fkey (nombre, telefono)
        `
        )
        .eq("repartidor_id", usuario.id)
        .in("estado", ["en_camino"])
        .order("created_at", { ascending: false });

      if (pedidosError) throw pedidosError;

      const { data: mandadosData, error: mandadosError } = await supabase
        .from("mandados")
        .select(`*, usuarios!mandados_cliente_id_fkey (nombre, telefono)`)
        .eq("repartidor_id", usuario.id)
        .in("estado", ["aceptado", "en_recogida", "recogido", "en_entrega"])
        .order("created_at", { ascending: false });

      if (mandadosError) throw mandadosError;

      setPedidos(pedidosData || []);
      setMandados(mandadosData || []);
    } catch (err) {
      console.error(err);
      alert("Error cargando entregas");
    } finally {
      setCargando(false);
    }
  };

  const completarPedido = async (pedidoId) => {
    try {
      const { error } = await supabase
        .from("pedidos")
        .update({
          estado: "entregado",
          fecha_entrega: new Date().toISOString(),
        })
        .eq("id", pedidoId);

      if (error) throw error;
      alert("Pedido completado");
      cargarEntregas();
    } catch (err) {
      console.error(err);
      alert("No se pudo completar");
    }
  };

  const actualizarEstadoMandado = async (mandadoId, nuevoEstado) => {
    try {
      const updates = { estado: nuevoEstado };

      if (nuevoEstado === "recogido") updates.fecha_recogida = new Date().toISOString();
      if (nuevoEstado === "entregado") updates.fecha_entrega = new Date().toISOString();

      const { error } = await supabase.from("mandados").update(updates).eq("id", mandadoId);

      if (error) throw error;
      alert("Estado actualizado");
      cargarEntregas();
    } catch (err) {
      console.error(err);
      alert("No se pudo actualizar");
    }
  };

  const flujo = {
    aceptado: "en_recogida",
    en_recogida: "recogido",
    recogido: "en_entrega",
    en_entrega: "entregado",
  };

  const labels = {
    aceptado: "Ir a Recoger",
    en_recogida: "Marcar como Recogido",
    recogido: "Iniciar Entrega",
    en_entrega: "Completar Entrega",
  };

  const estadoLabel = {
    aceptado: "Aceptado",
    en_recogida: "En Recogida",
    recogido: "Recogido",
    en_entrega: "En Entrega",
    entregado: "Entregado",
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto" />
          <p className="mt-4 text-gray-600">Cargando entregas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Entregas Activas</h2>
        <p className="text-gray-600">Tus pedidos y mandados en curso</p>
      </div>

      {pedidos.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-800">Pedidos en Camino</h3>
          {pedidos.map((pedido) => (
            <div key={pedido.id} className="bg-white rounded-lg shadow-sm p-6">
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-3 py-1 rounded-full">
                En Camino
              </span>

              <h3 className="text-lg font-bold text-gray-800 mt-2">
                #{pedido.numero_pedido}
              </h3>

              <div className="space-y-3 my-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-gray-700">Entregar en:</p>
                    <p className="text-sm text-gray-600">{pedido.direccion_entrega}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-gray-400" />
                  <p className="text-sm text-gray-600">
                    {pedido.usuarios?.nombre} - {pedido.usuarios?.telefono}
                  </p>
                </div>
              </div>

              <button
                onClick={() => completarPedido(pedido.id)}
                className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-5 h-5" />
                Marcar como Entregado
              </button>
            </div>
          ))}
        </div>
      )}

      {mandados.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-800">Mandados en Curso</h3>
          {mandados.map((mandado) => (
            <div key={mandado.id} className="bg-white rounded-lg shadow-sm p-6">
              <span className="bg-orange-100 text-orange-800 text-xs font-semibold px-3 py-1 rounded-full">
                {estadoLabel[mandado.estado]}
              </span>

              <h3 className="text-lg font-bold text-gray-800 mt-2">
                #{mandado.numero_mandado}
              </h3>

              <div className="space-y-3 my-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-blue-500 mt-0.5" />
                  <p className="text-sm text-gray-600">{mandado.direccion_recogida}</p>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-green-500 mt-0.5" />
                  <p className="text-sm text-gray-600">{mandado.direccion_entrega}</p>
                </div>

                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-gray-400" />
                  <p className="text-sm text-gray-600">
                    {mandado.usuarios?.nombre} - {mandado.usuarios?.telefono}
                  </p>
                </div>
              </div>

              {mandado.estado !== "entregado" && (
                <button
                  onClick={() =>
                    actualizarEstadoMandado(mandado.id, flujo[mandado.estado])
                  }
                  className="w-full bg-orange-600 text-white py-3 rounded-lg font-semibold hover:bg-orange-700"
                >
                  {labels[mandado.estado]}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {pedidos.length === 0 && mandados.length === 0 && (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-800 mb-2">
            No tienes entregas activas
          </h3>
          <p className="text-gray-600">Acepta pedidos o mandados para comenzar</p>
        </div>
      )}
    </div>
  );
}
