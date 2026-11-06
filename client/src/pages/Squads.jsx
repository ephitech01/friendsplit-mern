import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function Squads() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [squads, setSquads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [squadName, setSquadName] = useState('');
  const [squadPassword, setSquadPassword] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadSquads();
  }, []);

  async function loadSquads() {
    try {
      const response = await api.get('/squads');
      setSquads(response.data.squads);
    } catch (loadError) {
      setError(apiErrorMessage(loadError, 'Could not load your squads.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateSquad(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await api.post('/squads', { name: squadName, password: squadPassword });
      setSquadName('');
      setSquadPassword('');
      navigate(`/squads/${response.data.squad.id}`);
    } catch (createError) {
      setError(apiErrorMessage(createError, 'Could not create the squad.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinSquad(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await api.post('/squads/join', { joinCode, password: joinPassword });
      setJoinCode('');
      setJoinPassword('');
      navigate(`/squads/${response.data.squad.id}`);
    } catch (joinError) {
      setError(apiErrorMessage(joinError, 'Could not join that squad.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Your squads</h1>
          <p className="card-sub">
            Signed in as {user ? user.name : ''}. Only the squads you belong to are visible here.
          </p>
        </div>
      </div>

      {error ? <div className="notice notice-error">{error}</div> : null}
      {notice ? <div className="notice notice-ok">{notice}</div> : null}

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <h2>Your squads</h2>
          </div>

          {loading ? (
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
        
      </div>
          ) : squads.length === 0 ? (
            <p className="empty">
              No squads yet. Create one on the right, or join one with a code.
            </p>
          ) : (
            <div className="squad-list">
              {squads.map((squad) => (
                <Link key={squad.id} to={`/squads/${squad.id}`} className="squad-row">
                  <div>
                    <strong>{squad.name}</strong>
                    <div className="hint">
                      {squad.memberCount} member{squad.memberCount === 1 ? '' : 's'} ·{' '}
                      {squad.billCount} bill{squad.billCount === 1 ? '' : 's'}
                      {squad.joinCode ? ` · code ${squad.joinCode}` : ''}
                    </div>
                  </div>
                  <span className={`tag ${squad.myRole === 'owner' ? 'tag-shared' : 'tag-individual'}`}>
                    {squad.myRole === 'owner' ? 'owner' : 'member'}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="column-side">
          <section className="card">
            <div className="card-head">
              <h2>Create a squad</h2>
            </div>
            <p className="card-sub">
              You pick a password. Share the code and the password with the crew, and they can join.
            </p>
            <form onSubmit={handleCreateSquad} className="stack">
              <label className="field">
                <span>Squad name</span>
                <input
                  type="text"
                  value={squadName}
                  onChange={(event) => setSquadName(event.target.value)}
                  placeholder="Weekend crew"
                  required
                />
              </label>
              <label className="field">
                <span>Squad password</span>
                <input
                  type="password"
                  value={squadPassword}
                  onChange={(event) => setSquadPassword(event.target.value)}
                  placeholder="At least 4 characters"
                  required
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Create squad
              </button>
            </form>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Join a squad</h2>
            </div>
            <p className="card-sub">Ask the owner for the code and the password.</p>
            <form onSubmit={handleJoinSquad} className="stack">
              <label className="field">
                <span>Squad code</span>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  placeholder="AB12CD"
                  required
                />
              </label>
              <label className="field">
                <span>Squad password</span>
                <input
                  type="password"
                  value={joinPassword}
                  onChange={(event) => setJoinPassword(event.target.value)}
                  placeholder="The password you were given"
                  required
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Join squad
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
