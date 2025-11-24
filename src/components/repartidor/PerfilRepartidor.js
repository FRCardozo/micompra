import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import {
  User,
  Phone,
  Mail,
  MapPin,
  Bike,
  Star,
  CheckCircle,
  XCircle,
} from "lucide-react";

export default function PerfilRepartidor() {
  const { usuario, logout } = useAuth();
  const [repartidor, setRepartidor] = useState(null);
  const [disponible, setDisponible] = useState(false);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (usuario) cargarPerfil();
  }, [usuario]);

  const cargarPerfil = async () => {
    try {
      setCargando(true);

      const { data, error } = await supabase
        .from("repartidores")
        .select(`*, municipios (nombre, departamento)`)
        .eq("usuario_id", usuario.id)
        .single();

      if (error) throw error;
      setRepartidor(data);
      setDisponible(data.disponible);
    } catch (err) {
      console.error(err);
      alert("Error cargando perfil");
    } finally {
      setCargando(false);
    }
  };

  const toggleDisponibilidad = async () => {
    try {
      const nuevoEstado = !disponible;

      const { error } = await supabase
        .from("repartidores")
        .update({ disponible: nuevoEstado })
        .eq("usuario_id", usuario.id);

      if (error) throw error;

      setDisponible(nuevoEstado);
      alert(nuevoEstado ? "Ahora estás disponible" : "Ahora no estás disponible");
    } catch (err) {
      console.error(err);
      alert("Error cambiando disponibilidad");
    }
  };

  const tipoVehiculo = {
    bicicleta: "Bicicleta",
    moto: "Motocicleta",
    carro: "Automóvil",
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto" />
          <p className="mt-4 text-gray-600">Cargando perfil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Mi Perfil</h2>
        <p className="text-gray-600">Información personal y configuración</p>
      </div>

      {/* Disponibilidad */}
      <div
        className={`rounded-lg shadow-sm p-6 ${
          disponible
            ? "bg-green-50 border-2 border-green-500"
            : "bg-gray-50 border-2 border-gray-300"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {disponible ? (
              <CheckCircle className="w-8 h-8 text-green-600" />
            ) : (
              <XCircle className="w-8 h-8 text-gray-400" />
            )}
            <div>
              <h3 className="text-lg font-bold text-gray-800">
                {disponible ? "Disponible" : "No disponible"}
              </h3>
              <p className="text-sm text-gray-600">
                {disponible
                  ? "Recibirás pedidos nuevos"
                  : "No recibirás pedidos"}
              </p>
            </div>
          </div>

          <button
            onClick={toggleDisponibilidad}
            className={`px-6 py-3 rounded-lg font-semibold ${
              disponible
                ? "bg-gray-600 text-white hover:bg-gray-700"
                : "bg-green-600 text-white hover:bg-green-700"
            }`}
          >
            {disponible ? "Marcar No Disponible" : "Marcar Disponible"}
          </button>
        </div>
      </div>

      {/* Info personal */}
      <div className="bg-white rounded-lg shadow-sm p-6 space-y-4">
        <h3 className="text-lg font-bold text-gray-800">Información Personal</h3>

        <div className="flex items-center gap-3">
          <User className="w-5 h-5 text-gray-400" />
          <div>
            <p className="text-sm text-gray-600">Nombre</p>
            <p className="font-medium text-gray-800">{usuario.nombre}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Mail className="w-5 h-5 text-gray-400" />
          <div>
            <p className="text-sm text-gray-600">Email</p>
            <p className="font-medium text-gray-800">{usuario.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Phone className="w-5 h-5 text-gray-400" />
          <div>
            <p className="text-sm text-gray-600">Teléfono</p>
            <p className="font-medium text-gray-800">
              {usuario.telefono || "No registrado"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <MapPin className="w-5 h-5 text-gray-400" />
          <div>
            <p className="text-sm text-gray-600">Municipio</p>
            <p className="font-medium text-gray-800">
              {repartidor?.municipios?.nombre},{" "}
              {repartidor?.municipios?.departamento}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Star className="w-5 h-5 text-yellow-500" />
          <div>
            <p className="text-sm text-gray-600">Calificación</p>
            <p className="font-medium text-gray-800">
              {usuario.calificacion_promedio?.toFixed(1)} ⭐ (
              {usuario.total_calificaciones} calificaciones)
            </p>
          </div>
        </div>
      </div>

      {/* Vehículo */}
      <div className="bg-white rounded-lg shadow-sm p-6 space-y-3">
        <h3 className="text-lg font-bold text-gray-800">Vehículo</h3>

        <div className="flex items-center gap-3">
          <Bike className="w-5 h-5 text-gray-400" />
          <p className="text-gray-800 font-medium">
            {tipoVehiculo[repartidor?.tipo_vehiculo] || "Sin vehículo"}
          </p>
        </div>

        {repartidor?.placa_vehiculo && (
          <p className="text-sm text-gray-700">Placa: {repartidor.placa_vehiculo}</p>
        )}

        <p className="text-sm text-gray-700">
          Documento: {repartidor?.documento_identidad}
        </p>
      </div>

      {/* Cerrar sesión */}
      <button
        onClick={logout}
        className="w-full bg-red-600 text-white py-3 rounded-lg font-semibold hover:bg-red-700"
      >
        Cerrar Sesión
      </button>
    </div>
  );
}
