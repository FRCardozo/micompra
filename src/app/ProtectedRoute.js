import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { usuario, cargando } = useAuth();

  if (cargando) {
    return (
      <div className="w-full h-screen flex items-center justify-center">
        <p className="text-gray-600">Cargando...</p>
      </div>
    );
  }

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(usuario.tipo_usuario)) {
    return <Navigate to={`/${usuario.tipo_usuario}`} replace />;
  }

  return children;
}
