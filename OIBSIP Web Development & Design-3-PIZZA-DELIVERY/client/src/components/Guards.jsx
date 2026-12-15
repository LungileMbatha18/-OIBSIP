import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function Splash() {
  return <div className="center muted" style={{ padding: 80 }}>Loading…</div>;
}

/** Customer-only area. Admins are sent to their own panel; strangers to the login page. */
export function UserRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (user.role === 'admin') return <Navigate to="/admin/inventory" replace />;
  return <Outlet />;
}

/** Admin-only area. Unauthenticated visitors go to the separate admin login. */
export function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (!user || user.role !== 'admin') return <Navigate to="/admin/login" replace />;
  return <Outlet />;
}

/** Login/register pages: bounce signed-in people to their home. */
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Splash />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin/inventory' : '/'} replace />;
  return <Outlet />;
}
