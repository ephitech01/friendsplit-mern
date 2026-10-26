import { formatMoney } from '../utils/currency';

export default function ChecksPanel({ summary, currency, participants, onSetRemainderHolder }) {
  if (!summary) {
    return null;
  }

  const needsRemainderHolder =
    summary.difference !== 0 && !summary.holderId && participants.length > 0;

  return (
    <section className="card">
      <div className="card-head">
        <h2>Checks</h2>
        <p className="card-sub">Everything the app had to work out for you.</p>
      </div>

      {summary.roundingNotes.length > 0 ? (
        <div className="check-block">
          <h3>Rounding</h3>
          <ul className="check-list">
            {summary.roundingNotes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {summary.warnings.length > 0 ? (
        <div className="check-block">
          <h3>Needs attention</h3>
          <ul className="check-list">
            {summary.warnings.map((warning, index) => (
              <li key={index}>{warning.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {needsRemainderHolder ? (
        <div className="check-block">
          <h3>Who covers the outstanding remainder?</h3>
          <p className="hint">
            The recorded payments are {formatMoney(Math.abs(summary.difference), currency)}{' '}
            {summary.difference > 0 ? 'short of' : 'over'} the bill total. Pick who covers it so
            every balance settles.
          </p>
          <select
            className="field"
            value=""
            onChange={(event) => onSetRemainderHolder(event.target.value)}
          >
            <option value="">Choose a person…</option>
            {participants.map((participant) => (
              <option key={participant.user} value={participant.user}>
                {participant.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {summary.holderId ? (
        <div className="check-block">
          <h3>Remainder</h3>
          <p className="hint">
            {participants.find((person) => String(person.user) === String(summary.holderId))?.name ||
              'Someone'}{' '}
            covers the outstanding {formatMoney(Math.abs(summary.difference), currency)}.
          </p>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => onSetRemainderHolder('')}
          >
            Clear remainder holder
          </button>
        </div>
      ) : null}

      {summary.roundingNotes.length === 0 && summary.warnings.length === 0 && !summary.holderId ? (
        <p className="empty">Nothing to check. This bill adds up cleanly.</p>
      ) : null}
    </section>
  );
}
