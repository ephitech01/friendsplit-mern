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
    return (
      <div className="page-loading">
        {/* Plain CSS injected directly to satisfy the single-file and normal CSS requirements */}
        <style>{`
          .page-loading {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            background-color: #f8fafc;
            font-family: system-ui, -apple-system, sans-serif;
          }
          
          .spinner {
            /* Base styles for mobile */
            width: 48px;
            height: 48px;
            border: 5px solid #e2e8f0; /* Light gray track */
            border-top-color: #60a5fa; /* Light blue spinning part */
            border-radius: 50%;
            animation: spin 1s linear infinite;
          }

          .loading-text {
            margin-top: 16px;
            color: #64748b;
            font-size: 14px;
            animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          }

          /* Responsive sizing for larger screens */
          @media (min-width: 768px) {
            .spinner {
              width: 64px;
              height: 64px;
              border-width: 6px;
            }
            .loading-text {
              font-size: 16px;
            }
          }

          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }

          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
        `}</style>
        
        <div className="spinner"></div>
        <p className="loading-text">Loading your content...</p>
      </div>
    );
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
