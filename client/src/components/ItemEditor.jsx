import { useState } from 'react';
import { toMajorUnits, toMinorUnits } from '../utils/currency';

export default function ItemEditor({ draft, currency, participants, onSave, onCancel, onDelete }) {
  const [name, setName] = useState(draft.name || '');
  const [type, setType] = useState(draft.type || 'individual');
  const [quantity, setQuantity] = useState(String(draft.quantity ?? 1));
  const [unitPrice, setUnitPrice] = useState(toMajorUnits(draft.unitPrice || 0, currency));

  // How many units each person ordered.
  const [orderedQuantities, setOrderedQuantities] = useState(() => {
    const map = {};
    for (const order of draft.orderBy || []) {
      map[order.participant] = order.quantity;
    }
    return map;
  });

  // Who a shared expense is split between.
  const [sharedWith, setSharedWith] = useState(() => {
    const attended = participants.filter((participant) => participant.attended);
    // If it's a shared item with no sharedWith set, auto-select all attended
    if (draft.type === 'shared' && (!draft.sharedWith || draft.sharedWith.length === 0)) {
      return attended.map((p) => String(p.user));
    }
    return (draft.sharedWith || []).map((id) => String(id));
  });

  const attended = participants.filter((participant) => participant.attended);
  const orderedUnits = Object.values(orderedQuantities).reduce((sum, count) => sum + count, 0);
  const quantityNumber = Number.parseInt(quantity, 10) || 0;

  function setOrderedQuantity(participantId, count) {
    setOrderedQuantities((current) => ({ ...current, [participantId]: count }));
  }

  function toggleShared(participantId) {
    setSharedWith((current) => {
      if (current.includes(participantId)) {
        return current.filter((id) => id !== participantId);
      }
      return [...current, participantId];
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) return;

    const orderBy =
      type === 'individual'
        ? attended
            .filter((participant) => (orderedQuantities[participant.user] || 0) > 0)
            .map((participant) => ({
              participant: participant.user,
              quantity: orderedQuantities[participant.user],
            }))
        : [];

    onSave({
      id: draft.id,
      name: name.trim(),
      type,
      quantity: quantityNumber,
      unitPrice: toMinorUnits(unitPrice, currency),
      orderBy,
      sharedWith: type === 'shared' ? sharedWith : [],
    });
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <form onSubmit={handleSubmit}>
          <div className="modal-head">
            <h2>{draft.id ? 'Edit item' : 'New item'}</h2>
            <button type="button" className="icon-btn" onClick={onCancel}>
              ×
            </button>
          </div>

          <div className="modal-body">
            <label className="field">
              <span>Item name</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Shared platter"
                autoFocus
              />
            </label>

            <div className="field">
              <span>Expense type</span>
              <div className="segmented">
                <button
                  type="button"
                  className={type === 'individual' ? 'seg-active' : ''}
                  onClick={() => setType('individual')}
                >
                  Individual
                </button>
                <button
                  type="button"
                  className={type === 'shared' ? 'seg-active' : ''}
                  onClick={() => {
                    setType('shared');
                    setSharedWith(attended.map((p) => String(p.user)));
                  }}
                >
                  Shared
                </button>
              </div>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Quantity</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Unit price</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={unitPrice}
                  onChange={(event) => setUnitPrice(event.target.value)}
                />
              </label>
            </div>

            {type === 'individual' ? (
              <div className="field">
                <span>Who ordered it</span>
                {attended.length === 0 ? (
                  <p className="hint">Nobody is marked as present right now.</p>
                ) : (
                  <div className="assign-list">
                    {attended.map((participant) => {
                      const count = orderedQuantities[participant.user] || 0;
                      return (
                        <div key={participant.user} className="assign-row">
                          <span className="assign-name">{participant.name}</span>
                          <div className="stepper">
                            <button
                              type="button"
                              onClick={() => setOrderedQuantity(participant.user, Math.max(0, count - 1))}
                            >
                              −
                            </button>
                            <span className="num">{count}</span>
                            <button
                              type="button"
                              onClick={() => setOrderedQuantity(participant.user, count + 1)}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="hint">
                  {orderedUnits} of {quantityNumber} unit{quantityNumber === 1 ? '' : 's'} assigned.
                </p>
              </div>
            ) : (
              <div className="field">
                <span>Split between</span>
                {attended.length === 0 ? (
                  <p className="hint">Nobody is marked as present right now.</p>
                ) : (
                  <div className="chip-row">
                    {attended.map((participant) => {
                      const active = sharedWith.includes(String(participant.user));
                      return (
                        <button
                          key={participant.user}
                          type="button"
                          className={`chip ${active ? 'chip-on' : ''}`}
                          onClick={() => toggleShared(String(participant.user))}
                        >
                          {participant.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="hint">Split equally between the people you pick.</p>
              </div>
            )}
          </div>

          <div className="modal-foot">
            {draft.id ? (
              <button type="button" className="btn btn-danger" onClick={onDelete}>
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="row-actions">
              <button type="button" className="btn btn-ghost" onClick={onCancel}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
