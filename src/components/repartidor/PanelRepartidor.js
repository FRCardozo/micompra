import React, { useState } from "react";
import { Package, MapPin, DollarSign, User, Menu, X } from "lucide-react";

import PedidosDisponibles from "./PedidosDisponibles";
import MandadosDisponibles from "./MandadosDisponibles";
import EntregasActivas from "./EntregasActivas";
import GananciasRepartidor from "./GananciasRepartidor";
import PerfilRepartidor from "./PerfilRepartidor";

export default function PanelRepartidor() {
  const [vistaActual, setVistaActual] = useState("disponibles");
  const [menuAbierto, setMenuAbierto] = useState(false);

  const renderVista = () => {
    switch (vistaActual) {
      case "disponibles":
        return <PedidosDisponibles />;
      case "mandados":
        return <MandadosDisponibles />;
      case "activas":
        return <EntregasActivas />;
      case "ganancias":
        return <GananciasRepartidor />;
      case "perfil":
        return <PerfilRepartidor />;
      default:
        return <PedidosDisponibles />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-4 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Package className="w-8 h-8" />
            <div>
              <h1 className="text-xl font-bold">Panel Repartidor</h1>
              <p className="text-sm text-green-100">MiCompra</p>
            </div>
          </div>

          <button
            onClick={() => setMenuAbierto(!menuAbierto)}
            className="lg:hidden p-2 hover:bg-green-700 rounded-lg"
          >
            {menuAbierto ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar */}
          <div className={`${menuAbierto ? "block" : "hidden"} lg:block lg:w-64 space-y-2`}>
            <button
              onClick={() => {
                setVistaActual("disponibles");
                setMenuAbierto(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                vistaActual === "disponibles"
                  ? "bg-green-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <Package className="w-5 h-5" />
              <span className="font-medium">Pedidos Disponibles</span>
            </button>

            <button
              onClick={() => {
                setVistaActual("mandados");
                setMenuAbierto(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                vistaActual === "mandados"
                  ? "bg-green-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <MapPin className="w-5 h-5" />
              <span className="font-medium">Mandados Disponibles</span>
            </button>

            <button
              onClick={() => {
                setVistaActual("activas");
                setMenuAbierto(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                vistaActual === "activas"
                  ? "bg-green-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <MapPin className="w-5 h-5" />
              <span className="font-medium">Entregas Activas</span>
            </button>

            <button
              onClick={() => {
                setVistaActual("ganancias");
                setMenuAbierto(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                vistaActual === "ganancias"
                  ? "bg-green-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <DollarSign className="w-5 h-5" />
              <span className="font-medium">Ganancias</span>
            </button>

            <button
              onClick={() => {
                setVistaActual("perfil");
                setMenuAbierto(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                vistaActual === "perfil"
                  ? "bg-green-600 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <User className="w-5 h-5" />
              <span className="font-medium">Mi Perfil</span>
            </button>
          </div>

          {/* Contenido Principal */}
          <div className="flex-1">{renderVista()}</div>
        </div>
      </div>
    </div>
  );
}
