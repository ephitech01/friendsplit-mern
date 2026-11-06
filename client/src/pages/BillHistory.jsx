import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { apiErrorMessage } from '../api/client';
import { formatMoney } from '../utils/currency';

export default function BillHistory() {
  const { squadId } = useParams();
  const [months, setMonths] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadHistory();
  }, [squadId]);

  async function loadHistory() {
    setLoading(true);
    try {
      const response = await api.get(`/squads/${squadId}/history`);
      setMonths(response.data.history);
    } catch (loadError) {
      setError(apiErrorMessage(loadError, 'Could not load the bill history.'));
    } finally {
      setLoading(false);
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

  const allBills = months.flatMap((month) =>
    month.days.flatMap((day) =>
      day.bills.map((bill) => ({ ...bill, dateLabel: day.label, currency: day.bills[0]?.currency || 'ETB' }))
    )
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <Link to={`/squads/${squadId}`} className="back-link">
            ← Back to squad
          </Link>
          <h1>Bill history</h1>
          <p className="card-sub">All bills in this squad</p>
        </div>
      </div>

      {error ? <div className="notice notice-error">{error}</div> : null}

      {allBills.length === 0 ? (
        <p className="empty">No bills recorded yet.</p>
      ) : (
        <div className="card">
          {allBills.map((bill) => (
            <Link
              key={bill.id}
              to={`/squads/${squadId}/bills/${bill.id}`}
              className="bill-row history-bill"
            >
              <div>
                <strong>{bill.title}</strong>
                <div className="hint">
                  {bill.dateLabel} · {formatMoney(bill.total, bill.currency)}
                </div>
              </div>
              <span className={`pill ${bill.settled ? 'pill-positive' : 'pill-pending'}`}>
                {bill.settled ? '✓ Settled' : 'Open'}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
