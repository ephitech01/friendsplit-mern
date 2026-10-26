import { formatMoney } from '../utils/currency';

export default function BillSummary({ summary, currency }) {
  if (!summary) {
    return null;
  }

  const attendedSummaries = summary.summaries.filter((person) => person.attended);

  const totals = attendedSummaries.reduce(
    (acc, person) => ({
      personal: acc.personal + person.personal,
      shared: acc.shared + person.shared,
      total: acc.total + person.responsibility,
      paid: acc.paid + person.paid,
    }),
    { personal: 0, shared: 0, total: 0, paid: 0 }
  );

  const absentNames = summary.summaries
    .filter((person) => !person.attended)
    .map((person) => person.name);

  return (
    <section className="card">
      <div className="card-head">
        <h2>Live summary</h2>
        <p className="card-sub">What every attendee owes, paid and still owes.</p>
      </div>

      {attendedSummaries.length === 0 ? (
        <p className="empty">Nobody is on this bill yet.</p>
      ) : (
        <div className="summary-list">
          {attendedSummaries.map((person) => (
            <div key={person.participant} className="summary-item">
              <span className="avatar">{person.name.slice(0, 1).toUpperCase()}</span>

              <div className="summary-body">
                <div className="summary-top">
                  <strong>{person.name}</strong>
                  {person.roundedUp > 0 ? (
                    <span className="tag tag-rounding">+{person.roundedUp} rounding</span>
                  ) : null}
                  {person.net > 0 ? (
                    <span className="pill pill-positive">gets {formatMoney(person.net, currency)}</span>
                  ) : null}
                  {person.net < 0 ? (
                    <span className="pill pill-negative">owes {formatMoney(-person.net, currency)}</span>
                  ) : null}
                  {person.net === 0 ? <span className="pill pill-settled">settled</span> : null}
                </div>

                <dl className="summary-grid">
                  <div>
                    <dt>Personal</dt>
                    <dd>{formatMoney(person.personal, currency)}</dd>
                  </div>
                  <div>
                    <dt>Shared</dt>
                    <dd>{formatMoney(person.shared, currency)}</dd>
                  </div>
                  <div>
                    <dt>Total</dt>
                    <dd>{formatMoney(person.responsibility, currency)}</dd>
                  </div>
                  <div>
                    <dt>Paid</dt>
                    <dd>{formatMoney(person.paid, currency)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="summary-foot">
        <div>
          <span>Personal</span>
          <strong>{formatMoney(totals.personal, currency)}</strong>
        </div>
        <div>
          <span>Shared</span>
          <strong>{formatMoney(totals.shared, currency)}</strong>
        </div>
        <div>
          <span>Total</span>
          <strong>{formatMoney(totals.total, currency)}</strong>
        </div>
        <div>
          <span>Paid</span>
          <strong>{formatMoney(totals.paid, currency)}</strong>
        </div>
        <div>
          <span>Open</span>
          {summary.residual === 0 ? (
            <span className="pill pill-settled">balanced</span>
          ) : (
            <strong className="text-negative">{formatMoney(Math.abs(summary.residual), currency)}</strong>
          )}
        </div>
      </div>

      {absentNames.length > 0 ? (
        <p className="hint">Not charged (absent): {absentNames.join(', ')}</p>
      ) : null}
    </section>
  );
}
