import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  const signOut = () => {
    const wasAdmin = user?.role === 'admin';
    logout();
    navigate(wasAdmin ? '/admin/login' : '/login');
  };

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to={user?.role === 'admin' ? '/admin/inventory' : '/'} className="wordmark">
          slice<em>.</em>
          {user?.role === 'admin' && <span className="badge">studio</span>}
        </Link>
        <nav>
          {user?.role === 'user' && (
            <>
              <NavLink to="/" end>menu</NavLink>
              <NavLink to="/build">build your own</NavLink>
            </>
          )}
          {user?.role === 'admin' && (
            <>
              <NavLink to="/admin/inventory">inventory</NavLink>
              <NavLink to="/admin/orders">orders</NavLink>
            </>
          )}
        </nav>
        <div className="nav-right">
          {user?.role === 'user' && (
            <NavLink to="/summary" className="bag">bag ({count})</NavLink>
          )}
          {user ? (
            <button className="textbtn" onClick={signOut}>sign out</button>
          ) : (
            <>
              <NavLink to="/login">sign in</NavLink>
              <NavLink to="/register" className="btn small">join</NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
