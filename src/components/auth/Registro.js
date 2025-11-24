import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Link } from 'react-router-dom';

export default function Registro() {
  const { registro } = useAuth();
  const [form, setForm] = useState({
    nombre: '',
    telefono: '',
    email: '',
    password: '',
    tipo_usuario: 'cliente',
    municipio_id: null,
  });

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      await registro(form);
      alert('Registro exitoso. Ahora inicia sesión.');
    } catch (err) {
      alert(err.message || 'Error al registrar');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white w-full max-w-md p-6 rounded-xl shadow"
      >
        <h1 className="text-2xl font-bold mb-4">Registro</h1>

        <input
          className="w-full border rounded-lg px-3 py-2 mb-3"
          placeholder="Nombre completo"
          name="nombre"
          onChange={onChange}
          required
        />
        <input
          className="w-full border rounded-lg px-3 py-2 mb-3"
          placeholder="Teléfono"
          name="telefono"
          onChange={onChange}
        />
        <input
          className="w-full border rounded-lg px-3 py-2 mb-3"
          placeholder="Email"
          name="email"
          type="email"
          onChange={onChange}
          required
        />
        <input
          className="w-full border rounded-lg px-3 py-2 mb-3"
          placeholder="Contraseña"
          name="password"
          type="password"
          onChange={onChange}
          required
        />

        <label className="block text-sm font-medium mb-1">Tipo de usuario</label>
        <select
          className="w-full border rounded-lg px-3 py-2 mb-4"
          name="tipo_usuario"
          onChange={onChange}
          value={form.tipo_usuario}
        >
          <option value="cliente">Cliente</option>
          <option value="tienda">Tienda</option>
          <option value="repartidor">Repartidor</option>
        </select>

        {/* municipio_id lo conectamos luego con selector real */}
        <input type="hidden" name="municipio_id" value={form.municipio_id || ''} />

        <button className="w-full bg-green-600 text-white py-2 rounded-lg font-semibold">
          Crear cuenta
        </button>

        <p className="text-sm text-gray-600 mt-3">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-green-700 font-semibold">
            Inicia sesión
          </Link>
        </p>
      </form>
    </div>
  );
}
