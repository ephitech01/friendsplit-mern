// A 24 character hex string, so the client can give a new item an id that
// MongoDB accepts as an ObjectId.
export function makeId() {
  const random = Math.random().toString(16).slice(2).padEnd(12, '0');
  const time = Date.now().toString(16);
  return (time + random).slice(0, 24).padEnd(24, '0');
}

// A Date as "2026-10-23", using the local timezone.
export function toDateInput(value) {
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// "2026-10-23" as a local Date, so the day never shifts because of the timezone.
export function fromDateInput(value) {
  return new Date(`${value}T00:00:00`);
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
