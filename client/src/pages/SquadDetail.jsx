import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

export default function SquadDetail() {
  const { squadId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [squad, setSquad] = useState(null);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadSquad();
  }, [squadId]);

  async function loadSquad() {
    setLoading(true);
    try {
      const [squadResponse, billsResponse] = await Promise.all([
        api.get(`/squads/${squadId}`),
        api.get(`/squads/${squadId}/bills`),
      ]);
      setSquad(squadResponse.data.squad);
      setBills(billsResponse.data.bills);
    } catch (loadError) {
      setError(apiErrorMessage(loadError, 'Could not load that squad.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleAddMember(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await api.post(`/squads/${squadId}/members`, { email: newMemberEmail });
      setSquad(response.data.squad);
      setNewMemberEmail('');
    } catch (addError) {
      setError(apiErrorMessage(addError, 'Could not add that member.'));
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(memberId) {
    setError('');
    try {
      const response = await api.delete(`/squads/${squadId}/members/${memberId}`);
      setSquad(response.data.squad);
    } catch (removeError) {
      setError(apiErrorMessage(removeError, 'Could not remove that member.'));
    }
  }

  async function handleCreateBill() {
    setError('');
    setBusy(true);
    try {
      const response = await api.post(`/squads/${squadId}/bills`, {
        title: `Bill on ${new Date().toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}`,
        currency: 'ETB',
      });
      navigate(`/squads/${squadId}/bills/${response.data.bill.id}`);
    } catch (createError) {
      setError(apiErrorMessage(createError, 'Could not create a bill.'));
      setBusy(false);
    }
  }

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
        
      </div>
    );
  }

  if (!squad) {
    return (
      <div className="page">
        <div className="notice notice-error">{error || 'Squad not found.'}</div>
        <Link to="/squads" className="btn btn-ghost">
          Back to squads
        </Link>
      </div>
    );
  }

  const isOwner = squad.myRole === 'owner';

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{squad.name}</h1>
          <p className="card-sub">
            {squad.members.length} member{squad.members.length === 1 ? '' : 's'}
            {squad.joinCode ? (
              <>
                {' '}
                · join code <strong>{squad.joinCode}</strong>
              </>
            ) : null}
          </p>
        </div>
        <div className="row-actions">
          <Link to={`/squads/${squadId}/history`} className="btn btn-ghost">
            Bill history
          </Link>
          <button type="button" className="btn btn-primary" onClick={handleCreateBill} disabled={busy}>
            New bill
          </button>
        </div>
      </div>

      {error ? <div className="notice notice-error">{error}</div> : null}

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <h2>Bills</h2>
            <p className="card-sub">Newest first. Every bill in this squad is private to the squad.</p>
          </div>

          {bills.length === 0 ? (
            <p className="empty">No bills yet. Create the first one.</p>
          ) : (
            <div className="bill-list">
              {bills.map((bill) => (
                <Link
                  key={bill.id}
                  to={`/squads/${squadId}/bills/${bill.id}`}
                  className="bill-row"
                >
                  <div>
                    <strong>{bill.title}</strong>
                    <div className="hint">
                      {new Date(bill.date).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {bill.itemCount} item{bill.itemCount === 1 ? '' : 's'} ·{' '}
                      {bill.participantCount} going
                    </div>
                  </div>
                  <span className="tag tag-individual">{bill.currency}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="column-side">
          <section className="card">
            <div className="card-head">
              <h2>Members</h2>
            </div>
            <p className="card-sub">Only these people can see this squad and its bills.</p>

            <div className="member-list">
              {squad.members.map((member) => (
                <div key={member.id} className="member-row">
                  <span className="avatar">{member.name.slice(0, 1).toUpperCase()}</span>
                  <div className="member-info">
                    <strong>{member.name}</strong>
                    <span className="hint">{member.email}</span>
                  </div>
                  {member.role === 'owner' ? (
                    <span className="tag tag-shared">owner</span>
                  ) : isOwner ? (
                    <button
                      type="button"
                      className="icon-btn"
                      title="Remove from squad"
                      onClick={() => handleRemoveMember(member.id)}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
{/* 
            {isOwner ? (
              <form onSubmit={handleAddMember} className="stack add-member-form">
                <label className="field">
                  <span>Add someone by email</span>
                  <input
                    type="email"
                    value={newMemberEmail}
                    onChange={(event) => setNewMemberEmail(event.target.value)}
                    placeholder="friend@example.com"
                    required
                  />
                </label>
                <button type="submit" className="btn btn-small" disabled={busy}>
                  Add to squad
                </button>
              </form>
            ) : null} */}
          </section>

          {isOwner ? (
            <section className="card">
              <div className="card-head">
                <h2>Share the squad</h2>
              </div>
              <p className="card-sub">
                Send this code and the squad password. Anyone with both can join.
              </p>
              <div className="share-code">{squad.joinCode}</div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
