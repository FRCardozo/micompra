import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import { MapPin, DollarSign, Package, MessageSquare } from "lucide-react";

export default function MandadosDisponibles() {
  const { usuario } = useAuth();
  const [mandados, setMandados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mandadoSeleccionado, setMandadoSeleccionado] = useState(null);
  const [montoNegociado, setMontoNegociado] = useState("");
  const [mensajeNegociacion, setMensajeNegociacion] = useState("");

  useEffect(() => {
    if (usuario) cargarMandados();
  }, [usuario]);

  const cargarMandados = async () => {
    try {
      setCargando(true);
      const { data, error } = await supabase
        .from("mandados")
        .select(
          `
          *,
          usuarios!mandados_cliente_id_fkey (nombre, telefono)
        `
        )
        .eq("municipio_id", usuario.municipio_id)
        .eq("estado", "pendiente")
        .is("repartidor_id", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setMandados(data || []);
    } catch (err) {
      console.error(err);
      alert("Error cargando mandados");
    } finally {
      setCargando(false);
    }
  };

  const aceptarMandado = async (mandadoId, tarifaFinal) => {
    try {
      const { error } = await supabase
        .from("mandados")
        .update({
          repartidor_id: usuario.id,
          estado: "aceptado",
          tarifa_final: tarifaFinal,
          fecha_aceptacion: new Date().toISOString(),
        })
        .eq("id", mandadoId);

      if (error) throw error;
      alert("Mandado aceptado");
      cargarMandados();
      setMandadoSeleccionado(null);
    } catch (err) {
      console.error(err);
      alert("No se pudo aceptar");
    }
  };

  const enviarNegociacion = async () => {
    if (!montoNegociado || parseFloat(montoNegociado) <= 0) {
      alert("Ingresa un monto válido");
      return;
    }

    try {
      const { error } = await supabase.from("negociaciones_mandado").insert({
        mandado_id: mandadoSeleccionado.id,
        usuario_id: usuario.id,
        tipo_usuario: "repartidor",
        monto_propuesto: parseFloat(montoNegociado),
        mensaje: mensajeNegociacion,
      });

      if (error) throw error;

      alert("Propuesta enviada");
      setMandadoSeleccionado(null);
      setMontoNegociado("");
      setMensajeNegociacion("");
    } catch (err) {
      console.error(err);
      alert("Error enviando negociación");
    }
  };

  const getTipoMandadoLabel = (tipo) => {
    const tipos = {
      compra_rapida: "Compra Rápida",
      recoger_encomienda: "Recoger Encomienda",
      documento: "Documento",
      pago_recibo: "Pago de Recibo",
      otro: "Otro",
    };
    return tipos[tipo] || tipo;
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto" />
          <p className="mt-4 text-gray-600">Cargando mandados...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Mandados Disponibles</h2>
        <p className="text-gray-600">Mandados pendientes en tu municipio</p>
      </div>

      {mandados.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-12 text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-800 mb-2">
            No hay mandados disponibles
          </h3>
          <p className="text-gray-600">Los nuevos mandados aparecerán aquí</p>
        </div>
      ) : (
        mandados.map((mandado) => (
          <div key={mandado.id} className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <span className="bg-orange-100 text-orange-800 text-xs font-semibold px-3 py-1 rounded-full">
                  {getTipoMandadoLabel(mandado.tipo_mandado)}
                </span>
                <h3 className="text-lg font-bold text-gray-800 mt-2">
                  #{mandado.numero_mandado}
                </h3>
                <p className="text-sm text-gray-600">{mandado.descripcion}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-green-600">
                  ${mandado.tarifa_base?.toLocaleString()}
                </p>
                <p className="text-sm text-gray-500">Tarifa base</p>
              </div>
            </div>

            <div className="space-y-3 mb-4">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-blue-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Recoger en:</p>
                  <p className="text-sm text-gray-600">{mandado.direccion_recogida}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-green-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Entregar en:</p>
                  <p className="text-sm text-gray-600">{mandado.direccion_entrega}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <DollarSign className="w-5 h-5 text-gray-400" />
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Distancia:</p>
                    <p className="text-sm text-gray-600">
                      {mandado.distancia_km?.toFixed(1)} km
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700">Cliente:</p>
                    <p className="text-sm text-gray-600">{mandado.usuarios?.nombre}</p>
                  </div>
                </div>
              </div>
            </div>

            {mandado.notas && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <p className="text-sm font-medium text-blue-800 mb-1">Notas:</p>
                <p className="text-sm text-blue-700">{mandado.notas}</p>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => aceptarMandado(mandado.id, mandado.tarifa_base)}
                className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700"
              >
                Aceptar Tarifa Base
              </button>

              <button
                onClick={() => setMandadoSeleccionado(mandado)}
                className="flex-1 bg-orange-600 text-white py-3 rounded-lg font-semibold hover:bg-orange-700 flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-5 h-5" />
                Negociar
              </button>
            </div>
          </div>
        ))
      )}

      {/* Modal */}
      {mandadoSeleccionado && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Negociar Tarifa</h3>

            <p className="text-sm text-gray-600 mb-2">
              Tarifa base: ${mandadoSeleccionado.tarifa_base?.toLocaleString()}
            </p>
            <p className="text-sm text-gray-600 mb-4">{mandadoSeleccionado.descripcion}</p>

            <div className="space-y-4">
              <input
                type="number"
                value={montoNegociado}
                onChange={(e) => setMontoNegociado(e.target.value)}
                placeholder="Ej: 8000"
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
              />

              <textarea
                value={mensajeNegociacion}
                onChange={(e) => setMensajeNegociacion(e.target.value)}
                placeholder="Explica tu propuesta..."
                rows={3}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={() => {
                  setMandadoSeleccionado(null);
                  setMontoNegociado("");
                  setMensajeNegociacion("");
                }}
                className="flex-1 px-4 py-2 border rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={enviarNegociacion}
                className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg"
              >
                Enviar Propuesta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
