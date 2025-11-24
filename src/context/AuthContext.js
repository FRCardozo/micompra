// src/context/AuthContext.js
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cargarPerfil = useCallback(async (userId) => {
    try {
      // 1) Traer perfil desde tabla usuarios
      const { data: perfil, error: perfilError } = await supabase
        .from("usuarios")
        .select("*")
        .eq("id", userId)
        .single();

      if (perfilError) throw perfilError;

      setUsuario(perfil);

      // 2) Traer wallet si existe
      const { data: walletData, error: walletError } = await supabase
        .from("wallets")
        .select("*")
        .eq("usuario_id", userId)
        .single();

      // si no existe wallet todavía, no lo tratamos como error fatal
      if (walletError) {
        setWallet(null);
      } else {
        setWallet(walletData || null);
      }
    } catch (err) {
      console.error("Error cargando perfil/wallet:", err);
      setUsuario(null);
      setWallet(null);
    }
  }, []);

  useEffect(() => {
    // 1) Revisar sesión actual al cargar app
    const init = async () => {
      setCargando(true);
      const { data } = await supabase.auth.getSession();
      const sessionUser = data?.session?.user || null;

      if (sessionUser) {
        await cargarPerfil(sessionUser.id);
      } else {
        setUsuario(null);
        setWallet(null);
      }

      setCargando(false);
    };

    init();

    // 2) Escuchar cambios de auth (login/logout)
    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setCargando(true);
        const sessionUser = session?.user || null;

        if (sessionUser) {
          await cargarPerfil(sessionUser.id);
        } else {
          setUsuario(null);
          setWallet(null);
        }

        setCargando(false);
      }
    );

    return () => listener?.subscription?.unsubscribe();
  }, [cargarPerfil]);

  const login = async (email, password) => {
    setCargando(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setCargando(false);

    if (error) throw error;
    return data;
  };

  const registro = async (payload) => {
    // payload: {email,password,nombre,telefono,tipo_usuario,municipio_id}
    setCargando(true);

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
    });

    if (signUpError) {
      setCargando(false);
      throw signUpError;
    }

    const authUserId = signUpData.user.id;

    const { error: insertError } = await supabase.from("usuarios").insert({
      id: authUserId,
      email: payload.email,
      nombre: payload.nombre,
      telefono: payload.telefono,
      tipo_usuario: payload.tipo_usuario,
      municipio_id: payload.municipio_id,
      activo: true,
      verificado: false,
      calificacion_promedio: 0,
      total_calificaciones: 0,
    });

    setCargando(false);

    if (insertError) throw insertError;

    return signUpData;
  };

  const logout = async () => {
    setCargando(true);
    await supabase.auth.signOut();
    setUsuario(null);
    setWallet(null);
    setCargando(false);
  };

  const value = {
    usuario,
    wallet,
    cargando,
    login,
    registro,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
