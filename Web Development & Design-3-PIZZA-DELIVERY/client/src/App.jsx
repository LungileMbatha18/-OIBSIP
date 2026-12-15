import { Navigate, Route, Routes } from 'react-router-dom';
import Marquee from './components/Marquee.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import { AdminRoute, GuestRoute, UserRoute } from './components/Guards.jsx';
import Register from './pages/Register.jsx';
import Login from './pages/Login.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Builder from './pages/Builder.jsx';
import Summary from './pages/Summary.jsx';
import AdminLogin from './pages/admin/AdminLogin.jsx';
import AdminInventory from './pages/admin/AdminInventory.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';

export default function App() {
  return (
    <>
      <Marquee />
      <Navbar />
      <main className="container">
        <Routes>
          {/* Public pages reachable by link (emails) */}
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            {/* Deliberately not linked from anywhere in the customer UI */}
            <Route path="/admin/login" element={<AdminLogin />} />
          </Route>

          <Route element={<UserRoute />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/build" element={<Builder />} />
            <Route path="/summary" element={<Summary />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<Navigate to="/admin/inventory" replace />} />
            <Route path="/admin/inventory" element={<AdminInventory />} />
            <Route path="/admin/orders" element={<AdminOrders />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
