import Login from "../components/auth/Login";
import Registro from "../components/auth/Registro";

import PanelCliente from "../components/cliente/PanelCliente";
import PanelRepartidor from "../components/repartidor/PanelRepartidor";
// import PanelTienda from "../components/tienda/PanelTienda";
// import PanelAdmin from "../components/admin/PanelAdmin";

export const publicRoutes = [
  { path: "/login", element: <Login /> },
  { path: "/registro", element: <Registro /> },
];

export const privateRoutes = [
  { path: "/cliente", element: <PanelCliente />, roles: ["cliente"] },
  { path: "/repartidor", element: <PanelRepartidor />, roles: ["repartidor"] },
  // { path: "/tienda", element: <PanelTienda />, roles: ["tienda"] },
  // { path: "/admin", element: <PanelAdmin />, roles: ["admin"] },
];
