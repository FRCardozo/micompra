import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Link } from 'react-router-dom';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
    } catch (err) {
      alert(err.message || 'Error al iniciar sesión');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white w-full max-w-md p-6 rounded-xl shadow"
      >
        <h1 className="text-2xl font-bold mb-4">Iniciar sesión</h1>

        <label className="block text-sm font-medium mb-1">Email</label>
        <input
          className="w-full border rounded-lg px-3 py-2 mb-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
        />

        <label className="block text-sm font-medium mb-1">Contraseña</label>
        <input
          className="w-full border rounded-lg px-3 py-2 mb-4"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          required
        />

        <button className="w-full bg-green-600 text-white py-2 rounded-lg font-semibold">
          Entrar
        </button>

        <p className="text-sm text-gray-600 mt-3">
          ¿No tienes cuenta?{' '}
          <Link to="/registro" className="text-green-700 font-semibold">
            Regístrate
          </Link>
        </p>
      </form>
    </div>
  );
}
