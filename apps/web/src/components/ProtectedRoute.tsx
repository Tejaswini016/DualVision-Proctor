import { Navigate } from "react-router-dom";

export function ProtectedRoute({ children, roles }: { children: JSX.Element; roles?: string[] }) {
  const token = localStorage.getItem("dualvision_token");
  const user = JSON.parse(localStorage.getItem("dualvision_user") ?? "{}") as { role?: string };
  if (!token) return <Navigate to="/login" replace />;
  if (roles && (!user.role || !roles.includes(user.role))) return <Navigate to="/candidate" replace />;
  return children;
}
