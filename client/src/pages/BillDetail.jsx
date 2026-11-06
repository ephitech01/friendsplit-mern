import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { apiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { currencies, formatMoney, toMinorUnits } from "../utils/currency";
import { fromDateInput, makeId, toDateInput } from "../utils/format";
import ItemEditor from "../components/ItemEditor.jsx";
import BillSummary from "../components/BillSummary.jsx";
import SettleUp from "../components/SettleUp.jsx";
import ChecksPanel from "../components/ChecksPanel.jsx";

// Quick add buttons for the things people order most.
const PRESET_ITEMS = [
  { name: "Tea", icon: "🍵", price: 4, type: "individual" },
  { name: "Coffee", icon: "☕", price: 8, type: "individual" },
  { name: "Double", icon: "☕☕", price: 16, type: "individual" },
  { name: "Food", icon: "🍛", price: 52, type: "shared" },
  { name: "Water", icon: "💧", price: 45, type: "individual" },
];

export default function BillDetail() {
  const { squadId, billId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [bill, setBill] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // The item currently open in the editor, if any.
  const [itemDraft, setItemDraft] = useState(null);

  // Payments form state.
  const [payerId, setPayerId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [splitSelection, setSplitSelection] = useState([]);

  useEffect(() => {
    loadBill();
  }, [billId]);

  async function loadBill() {
    setLoading(true);
    try {
      const response = await api.get(`/bills/${billId}`);
      setBill(response.data.bill);
      setSummary(response.data.summary);
      setPayerId(response.data.bill.participants[0]?.user || "");
    } catch (loadError) {
      setError(apiErrorMessage(loadError, "Could not load that bill."));
    } finally {
      setLoading(false);
    }
  }

  async function saveBill(changes) {
    setSaving(true);
    try {
      const response = await api.put(`/bills/${billId}`, {
        title: changes.title,
        currency: changes.currency,
        date: changes.date,
        participants: changes.participants,
        items: changes.items,
        payments: changes.payments,
        remainderHolder: changes.remainderHolder,
        confirmed: changes.confirmed,
      });
      setBill(response.data.bill);
      setSummary(response.data.summary);
      setError("");
    } catch (saveError) {
      setError(apiErrorMessage(saveError, "Could not save the bill."));
    } finally {
      setSaving(false);
    }
  }

  function updateBill(changes) {
    saveBill({ ...bill, ...changes });
  }

  function toggleAttended(participantId) {
    const participants = bill.participants.map((participant) =>
      String(participant.user) === String(participantId)
        ? { ...participant, attended: !participant.attended }
        : participant,
    );
    updateBill({ participants });
  }

  function saveItem(draft) {
    const items = draft.id
      ? bill.items.map((item) => (item.id === draft.id ? draft : item))
      : [...bill.items, { ...draft, id: makeId() }];
    updateBill({ items });
    setItemDraft(null);
  }

  function deleteItem() {
    const items = bill.items.filter((item) => item.id !== itemDraft.id);
    updateBill({ items });
    setItemDraft(null);
  }

  function deleteItemById(itemId) {
    const items = bill.items.filter((item) => item.id !== itemId);
    updateBill({ items });
  }

  function addPayment(participantId, amount) {
    if (amount <= 0) return;
    updateBill({
      payments: [...bill.payments, { participant: participantId, amount }],
    });
  }

  function removePayment(index) {
    updateBill({
      payments: bill.payments.filter((_, position) => position !== index),
    });
  }

  function handleRecordPayment(event) {
    event.preventDefault();
    const amount = toMinorUnits(paymentAmount, bill.currency);
    if (!payerId || amount <= 0) return;
    addPayment(payerId, amount);
    setPaymentAmount("");
  }

  function handlePayFullBill() {
    if (!payerId) return;
    const alreadyPaid = bill.payments
      .filter((payment) => String(payment.participant) === String(payerId))
      .reduce((sum, payment) => sum + payment.amount, 0);
    const outstanding = (summary ? summary.billTotal : 0) - alreadyPaid;
    if (outstanding <= 0) return;
    addPayment(payerId, outstanding);
  }

  function handleSplitEqually() {
    if (splitSelection.length === 0 || !summary) return;
    const outstanding = summary.billTotal - summary.recordedPaid;
    if (outstanding <= 0) return;

    const base = Math.floor(outstanding / splitSelection.length);
    let leftover = outstanding - base * splitSelection.length;

    const newPayments = splitSelection.map((participantId) => {
      const share = base + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover -= 1;
      return { participant: participantId, amount: share };
    });

    updateBill({ payments: [...bill.payments, ...newPayments] });
    setSplitSelection([]);
  }

  function toggleSplitSelection(participantId) {
    setSplitSelection((current) =>
      current.includes(String(participantId))
        ? current.filter((id) => id !== String(participantId))
        : [...current, String(participantId)],
    );
  }

  async function toggleTransfer(transferId, status) {
    // Optimistic UI update
    const previousSummary = summary;
    setSummary((prev) => ({
      ...prev,
      transfers: prev.transfers.map((t) =>
        String(t.id) === String(transferId) ? { ...t, status } : t
      ),
    }));

    try {
      const response = await api.patch(
        `/bills/${billId}/transfers/${transferId}`,
        { status },
      );
      setBill(response.data.bill);
      setSummary(response.data.summary);
      setError("");
    } catch (transferError) {
      // Revert on error
      setSummary(previousSummary);
      setError(
        apiErrorMessage(transferError, "Could not update that transfer."),
      );
    }
  }

  async function handleDeleteBill() {
    setShowDeleteModal(true);
  }

  async function confirmDeleteBill() {
    try {
      await api.delete(`/bills/${billId}`);
      addToast('Bill deleted successfully', 'success');
      navigate(`/squads/${squadId}`);
    } catch (deleteError) {
      setError(apiErrorMessage(deleteError, "Could not delete that bill."));
      addToast('Failed to delete bill', 'error');
    }
    setShowDeleteModal(false);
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

  if (!bill) {
    return (
      <div className="page">
        <div className="notice notice-error">{error || "Bill not found."}</div>
        <Link to={`/squads/${squadId}`} className="btn btn-ghost">
          Back to squad
        </Link>
      </div>
    );
  }

  const nameOf = (participantId) => {
    const person = bill.participants.find(
      (participant) => String(participant.user) === String(participantId),
    );
    return person ? person.name : "Someone";
  };

  const attendedCount = bill.participants.filter(
    (participant) => participant.attended,
  ).length;

  return (
    <div className="page">
      <div className="page-head">
        <div className="bill-head">
          <Link to={`/squads/${squadId}`} className="back-link">
            ← Back to squad
          </Link>
          <div className="bill-head-controls">
            <input
              type="text"
              className="field-grow title-input"
              value={bill.title}
              onChange={(event) => updateBill({ title: event.target.value })}
              aria-label="Bill title"
            />
            <select
              className="field-narrow"
              value={bill.currency}
              onChange={(event) => updateBill({ currency: event.target.value })}
              aria-label="Currency"
            >
              {Object.keys(currencies).map((code) => (
                <option key={code} value={code}>
                  {code} ({currencies[code].symbol})
                </option>
              ))}
            </select>
            <div className="field-row">
              <input
                type="date"
                className="field-narrow"
                value={toDateInput(bill.date)}
                onChange={(event) =>
                  updateBill({ date: fromDateInput(event.target.value) })
                }
                aria-label="Bill date"
              />
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => updateBill({ date: new Date().toISOString() })}
              >
                Today
              </button>
            </div>
            <button
              type="button"
              className={
                bill.confirmed ? "btn btn-confirmed" : "btn btn-primary"
              }
              onClick={() => updateBill({ confirmed: !bill.confirmed })}
            >
              {bill.confirmed ? "✓ Confirmed" : "Confirm bill"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleDeleteBill}
            >
              Delete Bill
            </button>
          </div>
          {saving ? <span className="hint">Saving…</span> : null}
        </div>
      </div>

      {error ? <div className="notice notice-error">{error}</div> : null}

      <div className="layout">
        <div className="column">
          <section className="card">
            <div className="card-head">
              <h2>Friends &amp; attendance</h2>
              <p className="card-sub">
                {attendedCount} of {bill.participants.length} attended. Absent
                friends are never charged.
              </p>
            </div>

            <div className="friend-list">
              {bill.participants.map((participant) => (
                <div
                  key={participant.user}
                  className={`friend ${participant.attended ? "" : "friend-absent"}`}
                >
                  <span className="avatar">
                    {participant.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="friend-name">{participant.name}</span>
                  <button
                    type="button"
                    className={`pill ${participant.attended ? "pill-positive" : "pill-pending"} pill-button`}
                    onClick={() => toggleAttended(participant.user)}
                  >
                    {participant.attended ? "Present" : "Absent"}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Items</h2>
              <p className="card-sub">
                Individual orders are charged to the people who ordered them.
                Shared expenses are split between the attendees.
              </p>
            </div>

            <div className="preset-row">
              {PRESET_ITEMS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  className="preset"
                  onClick={() =>
                    setItemDraft({
                      name: preset.name,
                      type: preset.type,
                      quantity: 1,
                      unitPrice: toMinorUnits(preset.price, bill.currency),
                      orderBy: [],
                      sharedWith: [],
                    })
                  }
                >
                  <span className="preset-icon">{preset.icon}</span>
                  {preset.name}
                </button>
              ))}
            </div>

            {bill.items.length === 0 ? (
              <p className="empty">No items yet. Add one above.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Qty</th>
                      <th>Unit price</th>
                      <th>Assigned to</th>
                      <th>Type</th>
                      <th>Subtotal</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {bill.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setItemDraft(item)}
                          >
                            {item.name}
                          </button>
                        </td>
                        <td className="num">{item.quantity}</td>
                        <td className="num">
                          {formatMoney(item.unitPrice, bill.currency)}
                        </td>
                        <td>
                          {item.type === "individual" ? (
                            <div className="chip-row">
                              {(item.orderBy || []).map((order) => (
                                <span
                                  key={order.participant}
                                  className="chip chip-static"
                                >
                                  {nameOf(order.participant)} ×{order.quantity}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="chip-row">
                              {(item.sharedWith || []).map((participantId) => (
                                <span
                                  key={participantId}
                                  className="chip chip-static"
                                >
                                  {nameOf(participantId)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          <span
                            className={`tag ${
                              item.type === "shared"
                                ? "tag-shared"
                                : "tag-individual"
                            }`}
                          >
                            {item.type}
                          </span>
                        </td>
                        <td className="num">
                          {formatMoney(
                            item.unitPrice * item.quantity,
                            bill.currency,
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit item"
                            onClick={() => setItemDraft(item)}
                          >
                            ✎
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Delete item"
                            onClick={() => deleteItemById(item.id)}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="summary-foot">
              <div>
                <span>Bill total</span>
                <strong>
                  {formatMoney(summary ? summary.billTotal : 0, bill.currency)}
                </strong>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Payments</h2>
              <p className="card-sub">
                Who actually handed over money. One person can pay the whole
                bill, or the group can chip in.
              </p>
            </div>

            {bill.payments.length === 0 ? (
              <p className="empty">Nobody has paid yet.</p>
            ) : (
              <div className="payment-list">
                {bill.payments.map((payment, index) => (
                  <div
                    key={`${payment.participant}-${index}`}
                    className="payment-row"
                  >
                    <span className="avatar avatar-sm">
                      {nameOf(payment.participant).slice(0, 1).toUpperCase()}
                    </span>
                    <span className="payment-name">
                      {nameOf(payment.participant)}
                    </span>
                    <span className="num">
                      {formatMoney(payment.amount, bill.currency)}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Remove payment"
                      onClick={() => removePayment(index)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="inline-form">
              <select
                className="field"
                value={payerId}
                onChange={(event) => setPayerId(event.target.value)}
                aria-label="Who paid"
              >
                {bill.participants.filter((p) => p.attended).map((participant) => (
                  <option key={participant.user} value={participant.user}>
                    {participant.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                className="field amount-input"
                placeholder="Amount"
                value={paymentAmount}
                onChange={(event) => setPaymentAmount(event.target.value)}
                aria-label="Payment amount"
              />
              <button type="submit" className="btn btn-primary">
                Record payment
              </button>
            </form>

            <div className="quick-actions">
              <button
                type="button"
                className="btn btn-small"
                onClick={handlePayFullBill}
              >
                Pay full bill
              </button>
              <span className="hint">
                {nameOf(payerId)} covers the rest of the bill.
              </span>
            </div>

            <div className="quick-actions">
              <div className="chip-row">
                {bill.participants.map((participant) => {
                  const active = splitSelection.includes(
                    String(participant.user),
                  );
                  return (
                    <button
                      key={participant.user}
                      type="button"
                      className={`chip ${active ? "chip-on" : ""}`}
                      onClick={() => toggleSplitSelection(participant.user)}
                    >
                      {participant.name}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn btn-small"
                onClick={handleSplitEqually}
                disabled={splitSelection.length === 0}
              >
                Split equally
              </button>
            </div>

            <div className="summary-foot">
              <div>
                <span>Bill total</span>
                <strong>
                  {formatMoney(summary ? summary.billTotal : 0, bill.currency)}
                </strong>
              </div>
              <div>
                <span>Recorded payments</span>
                <strong>
                  {formatMoney(
                    summary ? summary.recordedPaid : 0,
                    bill.currency,
                  )}
                </strong>
              </div>
              <div>
                <span>Fully covered</span>
                <strong>
                  {formatMoney(
                    summary ? summary.billTotal - summary.recordedPaid : 0,
                    bill.currency,
                  )}
                </strong>
              </div>
            </div>
          </section>
        </div>

        <div className="column-side">
          <BillSummary summary={summary} currency={bill.currency} />
          <SettleUp
            summary={summary}
            currency={bill.currency}
            currentUserId={user ? user.id : null}
            onToggleTransfer={toggleTransfer}
          />
          <ChecksPanel
            summary={summary}
            currency={bill.currency}
            participants={bill.participants}
            onSetRemainderHolder={(participantId) =>
              updateBill({ remainderHolder: participantId })
            }
          />
        </div>
      </div>

      {itemDraft ? (
        <ItemEditor
          draft={itemDraft}
          currency={bill.currency}
          participants={bill.participants}
          onSave={saveItem}
          onCancel={() => setItemDraft(null)}
          onDelete={deleteItem}
        />
      ) : null}

      {showDeleteModal ? (
        <div className="modal-backdrop" onClick={() => setShowDeleteModal(false)}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <h2>Delete Bill</h2>
              <button type="button" className="icon-btn" onClick={() => setShowDeleteModal(false)}>
                ×
              </button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to delete this bill? This action cannot be undone.</p>
              <p className="hint">This will remove the bill and all its data from the squad.</p>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setShowDeleteModal(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDeleteBill}>
                Delete Bill
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
