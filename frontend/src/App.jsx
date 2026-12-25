import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import LoadingState from "./components/Feedback/LoadingState";
import ProtectedRoute from "./components/ProtectedRoute";
import Acceso from "./pages/Acceso";
import Actividad from "./pages/Actividad";
import AdminUsuarios from "./pages/AdminUsuarios";
import Cuenta from "./pages/Cuenta";
import Dashboard from "./pages/Dashboard";
import DetalleEntrenamiento from "./pages/DetalleEntrenamiento";
import Ejercicios from "./pages/Ejercicios";
import Historial from "./pages/Historial";
import NoEncontrado from "./pages/NoEncontrado";
import Planes from "./pages/Planes";
import Rutinas from "./pages/Rutinas";
import Verificar from "./pages/Verificar";
import Recuperar from "./pages/Recuperar";
import Restablecer from "./pages/Restablecer";

// Progreso incluye Chart.js: se carga solo cuando se visita.
const Progreso = lazy(() => import("./pages/Progreso"));

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/acceso" element={<Acceso />} />
      <Route path="/verificar" element={<Verificar />} />
      <Route path="/recuperar" element={<Recuperar />} />
      <Route path="/restablecer" element={<Restablecer />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/cuenta" element={<Cuenta />} />
        <Route path="/" element={<Dashboard />} />
        <Route path="/actividad" element={<Actividad />} />
        <Route path="/actividad/historial" element={<Historial />} />
        <Route path="/actividad/:id" element={<DetalleEntrenamiento />} />
        <Route path="/ejercicios" element={<Ejercicios />} />
        <Route path="/rutinas" element={<Rutinas />} />
        <Route path="/planes" element={<Planes />} />
        <Route
          path="/progreso"
          element={
            <Suspense fallback={<LoadingState message="Cargando métricas..." />}>
              <Progreso />
            </Suspense>
          }
        />
        <Route path="*" element={<NoEncontrado />} />
      </Route>
      <Route element={<ProtectedRoute requiredRole="admin" />}>
        <Route path="/admin/usuarios" element={<AdminUsuarios />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
