import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import TopBar from './components/TopBar.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Squads from './pages/Squads.jsx';
import SquadDetail from './pages/SquadDetail.jsx';
import BillDetail from './pages/BillDetail.jsx';
import BillHistory from './pages/BillHistory.jsx';

// Everything behind the sign-in wall.
function Protected({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="page-loading">Loading…</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  const { user } = useAuth();

  return (
    <ToastProvider>
      <div className="app">
        {user ? <TopBar /> : null}

        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route
            path="/squads"
            element={
              <Protected>
                <Squads />
              </Protected>
            }
          />
          <Route
            path="/squads/:squadId"
            element={
              <Protected>
                <SquadDetail />
              </Protected>
            }
          />
          <Route
            path="/squads/:squadId/bills/:billId"
            element={
              <Protected>
                <BillDetail />
              </Protected>
            }
          />
          <Route
            path="/squads/:squadId/history"
            element={
              <Protected>
                <BillHistory />
              </Protected>
            }
          />

          <Route path="/" element={<Navigate to="/squads" replace />} />
          <Route path="*" element={<Navigate to="/squads" replace />} />
        </Routes>
      </div>
    </ToastProvider>
  );
}
