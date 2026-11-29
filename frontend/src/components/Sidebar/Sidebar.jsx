import { NavLink } from "react-router-dom";
import {
  Activity,
  CalendarRange,
  ChartNoAxesColumnIncreasing,
  Dumbbell,
  History,
  LayoutDashboard,
  Library,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";
import "./Sidebar.css";

const LINKS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/actividad", label: "Registrar", icon: Activity, end: true },
  { to: "/actividad/historial", label: "Historial", icon: History },
  { to: "/ejercicios", label: "Ejercicios", icon: Dumbbell },
  { to: "/rutinas", label: "Rutinas", icon: Library },
  { to: "/planes", label: "Planes", icon: CalendarRange },
  { to: "/progreso", label: "Mi progreso", icon: ChartNoAxesColumnIncreasing },
  { to: "/cuenta", label: "Mi cuenta", icon: UserRound },
];

function Sidebar() {
  const { isAdmin } = useAuth();

  return (
    <nav className="sidebar" aria-label="Navegación principal">
      {LINKS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} title={label}>
          <Icon size={18} /> {label}
        </NavLink>
      ))}

      {isAdmin && (
        <NavLink to="/admin/usuarios" title="Usuarios">
          <ShieldCheck size={18} /> Usuarios
        </NavLink>
      )}
    </nav>
  );
}

export default Sidebar;
