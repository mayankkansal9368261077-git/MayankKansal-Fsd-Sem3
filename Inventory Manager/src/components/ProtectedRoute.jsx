import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, sessionExpired } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const target = sessionExpired ? '/login?expired=1' : '/login';
    return <Navigate to={target} state={{ from: location }} replace />;
  }

  return children;
}
