import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";

// <RoleRoute admin />        : réservé à l'administrateur
// <RoleRoute admin={false} /> : réservé aux étudiants / encadrants
export default function RoleRoute({ admin }) {
  const user = useSelector((state) => state.auth.user);
  const isAdmin = user?.role === "admin";
  if (admin && !isAdmin) return <Navigate to="/projects" replace />;
  if (!admin && isAdmin) return <Navigate to="/admin" replace />;
  return <Outlet />;
}