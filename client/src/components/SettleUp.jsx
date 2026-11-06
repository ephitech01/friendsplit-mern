import { formatMoney } from '../utils/currency';
import { useToast } from '../context/ToastContext';

export default function SettleUp({ summary, currency, currentUserId, onToggleTransfer }) {
  const { addToast } = useToast();
  if (!summary) {
    return null;
  }

  const nameOf = (participantId) => {
    const person = summary.summaries.find(
      (entry) => String(entry.participant) === String(participantId)
    );
    return person ? person.name : 'Someone';
  };

  const settledCount = summary.transfers.filter((transfer) => transfer.status === 'paid').length;

  function handleCopyTransfers() {
    const transferText = summary.transfers
      .map((transfer) => {
        const fromName = nameOf(transfer.from);
        const toName = nameOf(transfer.to);
        const amount = formatMoney(transfer.amount, currency);
        const status = transfer.status === 'paid' ? '✓ paid' : 'pending';
        return `${fromName} → ${toName}: ${amount} (${status})`;
      })
      .join('\n');

    navigator.clipboard.writeText(transferText).then(() => {
      addToast('Transfers copied to clipboard!', 'success');
    }).catch(() => {
      addToast('Failed to copy transfers', 'error');
    });
  }

  return (
    <section className="card">
      <div className="card-head">
        <div className="card-head-top">
          <h2>Settle up</h2>
          {summary.transfers.length > 0 && (
            <button
              type="button"
              className="btn-copy"
              onClick={handleCopyTransfers}
              title="Copy transfers to clipboard"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
              Copy
            </button>
          )}
        </div>
        <p className="card-sub">
          {summary.transfers.length === 0
            ? 'Nothing to transfer yet.'
            : `${summary.transfers.length} transfer${
                summary.transfers.length === 1 ? '' : 's'
              } — the minimum practical number.`}
        </p>
      </div>

      {summary.transfers.length === 0 ? (
        <p className="empty">Nothing to transfer yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {summary.transfers.map((transfer) => {
                const isReceiver = String(transfer.to) === String(currentUserId);
                return (
                  <tr key={transfer.id}>
                    <td>{nameOf(transfer.from)}</td>
                    <td>{nameOf(transfer.to)}</td>
                    <td className="num">{formatMoney(transfer.amount, currency)}</td>
                    <td>
                      {isReceiver ? (
                        <button
                          type="button"
                          className={`pill ${
                            transfer.status === 'paid' ? 'pill-positive' : 'pill-pending'
                          } pill-button`}
                          onClick={() =>
                            onToggleTransfer(
                              transfer.id,
                              transfer.status === 'paid' ? 'pending' : 'paid'
                            )
                          }
                        >
                          {transfer.status === 'paid' ? '✓ paid' : 'pending'}
                        </button>
                      ) : (
                        <span
                          className={`pill ${
                            transfer.status === 'paid' ? 'pill-positive' : 'pill-pending'
                          }`}
                          title={`Only ${nameOf(transfer.to)} can confirm this transfer`}
                        >
                          {transfer.status === 'paid' ? '✓ paid' : `waiting for ${nameOf(transfer.to)}`}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {summary.transfers.length > 0 ? (
        <p className="hint">
          {settledCount} of {summary.transfers.length} settled.
        </p>
      ) : null}

      {summary.residual !== 0 ? (
        <p className="hint hint-warn">
          Balances do not settle yet — {formatMoney(Math.abs(summary.residual), currency)} is still
          open. Record the missing payment or attribute the remainder below.
        </p>
      ) : null}
    </section>
  );
}
