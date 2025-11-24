import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { publicRoutes, privateRoutes } from "../app/routes";
import ProtectedRoute from "../app/ProtectedRoute";

export default function AppRouter() {
  return (
    <Routes>
      {/* Rutas públicas */}
      {publicRoutes.map((r) => (
        <Route key={r.path} path={r.path} element={r.element} />
      ))}

      {/* Rutas privadas protegidas por rol */}
      {privateRoutes.map((r) => (
        <Route
          key={r.path}
          path={r.path}
          element={
            <ProtectedRoute allowedRoles={r.roles}>
              {r.element}
            </ProtectedRoute>
          }
        />
      ))}

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
