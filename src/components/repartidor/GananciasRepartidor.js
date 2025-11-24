import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import { DollarSign, TrendingUp, Package, MapPin, Calendar } from "lucide-react";

export default function GananciasRepartidor() {
  const { usuario, wallet } = useAuth();
  const [estadisticas, setEstadisticas] = useState({
    totalEntregas: 0,
    totalGanancias: 0,
    pedidosCompletados: 0,
    mandadosCompletados: 0,
    promedioCalificacion: 0,
  });
  const [transacciones, setTransacciones] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (usuario) cargarDatos();
  }, [usuario]);

  const cargarDatos = async () => {
    try {
      setCargando(true);

      const { data: repartidorData } = await supabase
        .from("repartidores")
        .select("*")
        .eq("usuario_id", usuario.id)
        .single();

      const { count: pedidosCount } = await supabase
        .from("pedidos")
        .select("*", { count: "exact", head: true })
        .eq("repartidor_id", usuario.id)
        .eq("estado", "entregado");

      const { count: mandadosCount } = await supabase
        .from("mandados")
        .select("*", { count: "exact", head: true })
        .eq("repartidor_id", usuario.id)
        .eq("estado", "entregado");

      const { data: transaccionesData } = await supabase
        .from("transacciones_wallet")
        .select("*")
        .eq("wallet_id", wallet?.id)
        .order("created_at", { ascending: false })
        .limit(20);

      setEstadisticas({
        totalEntregas: repartidorData?.total_entregas || 0,
        totalGanancias: repartidorData?.total_ganancias || 0,
        pedidosCompletados: pedidosCount || 0,
        mandadosCompletados: mandadosCount || 0,
        promedioCalificacion: usuario.calificacion_promedio || 0,
      });

      setTransacciones(transaccionesData || []);
    } catch (err) {
      console.error(err);
      alert("Error cargando ganancias");
    } finally {
      setCargando(false);
    }
  };

  const tipoLabel = {
    ingreso_pedido: "Ingreso por Pedido",
    ingreso_mandado: "Ingreso por Mandado",
    retiro: "Retiro",
    reembolso: "Reembolso",
  };

  const tipoColor = (tipo) => {
    if (tipo?.includes("ingreso")) return "text-green-600";
    if (tipo === "retiro") return "text-red-600";
    return "text-gray-600";
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto" />
          <p className="mt-4 text-gray-600">Cargando ganancias...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Mis Ganancias</h2>
        <p className="text-gray-600">Resumen de ingresos y entregas</p>
      </div>

      {/* Estadísticas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-lg shadow-sm p-6 text-white">
          <DollarSign className="w-8 h-8 opacity-80 mb-2" />
          <p className="text-3xl font-bold">
            ${wallet?.saldo_disponible?.toLocaleString() || 0}
          </p>
          <p className="text-sm text-green-100 mt-1">Saldo Disponible</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <TrendingUp className="w-8 h-8 text-blue-600 mb-2" />
          <p className="text-3xl font-bold text-gray-800">
            ${estadisticas.totalGanancias?.toLocaleString()}
          </p>
          <p className="text-sm text-gray-600 mt-1">Ganancias Totales</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <Package className="w-8 h-8 text-purple-600 mb-2" />
          <p className="text-3xl font-bold text-gray-800">
            {estadisticas.pedidosCompletados}
          </p>
          <p className="text-sm text-gray-600 mt-1">Pedidos Completados</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <MapPin className="w-8 h-8 text-orange-600 mb-2" />
          <p className="text-3xl font-bold text-gray-800">
            {estadisticas.mandadosCompletados}
          </p>
          <p className="text-sm text-gray-600 mt-1">Mandados Completados</p>
        </div>
      </div>

      {/* Historial */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">
          Historial de Transacciones
        </h3>

        {transacciones.length === 0 ? (
          <div className="text-center py-8">
            <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600">No hay transacciones aún</p>
          </div>
        ) : (
          <div className="space-y-3">
            {transacciones.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
              >
                <div className="flex-1">
                  <p className="font-medium text-gray-800">
                    {tipoLabel[t.tipo] || t.tipo}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(t.created_at).toLocaleString("es-CO")}
                  </p>
                </div>

                <div className="text-right ml-4">
                  <p className={`text-lg font-bold ${tipoColor(t.tipo)}`}>
                    {t.tipo?.includes("ingreso") ? "+" : "-"}$
                    {t.monto?.toLocaleString()}
                  </p>
                  <span className="text-xs px-2 py-1 rounded-full bg-gray-200 text-gray-700">
                    {t.estado}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Retiro */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-bold text-gray-800 mb-4">
          Retirar Ganancias
        </h3>
        <p className="text-gray-600 mb-4">
          Puedes retirar tu saldo disponible a tu cuenta bancaria
        </p>
        <button
          disabled={!wallet?.saldo_disponible || wallet.saldo_disponible <= 0}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
        >
          Solicitar Retiro
        </button>
      </div>
    </div>
  );
}
