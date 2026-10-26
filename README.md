# FriendSplit — MERN

Split a bill into individual orders and shared expenses, then settle up with the fewest
transfers. Squads are private: only the people in a squad can see it, its members or its bills.

This is the MERN version of the original FriendSplit idea, rebuilt with accounts, squads,
and a real database.

| | |
|---|---|
| **Frontend** | React 18 (Vite), React Router, plain JavaScript — no TypeScript |
| **Backend** | Node, Express, Mongoose |
| **Database** | MongoDB |
| **Auth** | Email + password (bcrypt) with JWT |

---

## Running it

You need Node 18+ and a MongoDB. Either a local install, or a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

### 1. Server

```bash
cd server
npm install
cp .env.example .env      # then edit MONGO_URI and JWT_SECRET
npm run dev               # http://localhost:5000
```

No MongoDB handy? `npm run dev:memory` starts the API against a throwaway in-memory
MongoDB instead. Handy for a quick look, but the data disappears when you stop it.

### 2. Client

```bash
cd client
npm install
cp .env.example .env      # VITE_API_URL, defaults to http://localhost:5000/api
npm run dev               # http://localhost:5173
```

Open http://localhost:5173, make an account, and you are in.

### Tests

```bash
cd server
npm test
```

This boots the real API against an in-memory MongoDB and runs the whole flow end to end —
signup, joining a squad, the split maths, settlement permissions and the history.

---

## How it works

### Money is stored in minor units

Every amount is an integer in the smallest unit: `2500` means 25.00 ETB, 25.00 USD, 25.00 EUR.
No floats, so the split maths never drifts. `server/src/utils/currency.js` holds the currency
table, and the client keeps a copy in `client/src/utils/currency.js` for formatting.

### The split

Two kinds of item, kept apart in the maths:

- **Individual** — charged to whoever ordered it, per person, per unit.
  ("Kofi ×2, Selam ×1" of the beers)
- **Shared** — split evenly between the people you pick.

People can be marked **absent**. Absent people are never charged, and an item with nobody
left to share it is reported as unallocated rather than silently dropped.

### Rounding is explained, not hidden

Splitting 200.00 between three people leaves 2 minor units over. The app hands them out one
each and says so:

> "Taxi" Br 200.00 split between 3 people gave 2 extra santim(s) to Hana, Kofi.

### Settlement uses the fewest transfers

A greedy two-pointer pass over who is owed and who owes produces the smallest practical
number of transfers — 2 transfers instead of shuffling money between 5 people.

### Reconciliation

If the recorded payments do not add up to the bill total, the app says by how much and asks
you to name the person who covers the outstanding remainder. It never reports "balanced" when
it is not.

---

## The rules that matter

**Only the receiver can confirm a payment.** A transfer is a request for money. Only the
person waiting to receive it can turn it from `pending` into `paid`. The payer sees
"waiting for Hana" and no button. This is enforced on the server, not just hidden in the UI.

**Squads are private.** Every squad route checks that the signed-in user is a member.
A non-member asking for a squad, a bill, or the history gets a 404 — the app never even
confirms the squad exists.

**Only squad members can be on a bill.** The server rejects any participant, item or payment
that points at someone outside the squad.

**Only the owner manages the squad.** The owner can add or remove members and can see the
join code. Members can see who is in the squad but cannot change it.

---

## The API

All routes need `Authorization: Bearer <token>` except signup and login.

### Auth

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/signup` | `{ name, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | the signed-in user |

### Squads

| Method | Route | What it does |
|---|---|---|
| GET | `/api/squads` | the squads you belong to |
| POST | `/api/squads` | `{ name, password }` → creates a squad, you become the owner |
| POST | `/api/squads/join` | `{ joinCode, password }` → join a squad |
| GET | `/api/squads/:squadId` | the squad and its members |
| POST | `/api/squads/:squadId/members` | `{ email }` → owner only |
| DELETE | `/api/squads/:squadId/members/:userId` | owner only |
| GET | `/api/squads/:squadId/bills` | the bills in this squad |
| GET | `/api/squads/:squadId/history` | bills grouped by month and day |

### Bills

| Method | Route | What it does |
|---|---|---|
| POST | `/api/squads/:squadId/bills` | `{ title, currency, date }` → a new bill |
| GET | `/api/bills/:billId` | the bill plus everything the app worked out |
| PUT | `/api/bills/:billId` | update items, people, payments, date |
| DELETE | `/api/bills/:billId` | creator or squad owner |
| PATCH | `/api/bills/:billId/transfers/:transferId` | `{ status }` — **receiver only** |

---

## Project layout

```
server/
  src/
    server.js              express app
    config/db.js           mongo connection
    models/                User, Squad, Bill
    middleware/            auth, error handling
    utils/
      currency.js          currency table, formatting
      settlement.js        the split and settlement maths
      history.js           grouping bills by month and day
      joinCode.js          squad join codes
    controllers/           auth, squad, bill
    routes/                route tables
  e2e.test.js              end to end test

client/
  src/
    api/client.js          axios instance, auth header
    context/AuthContext.jsx
    utils/                 currency and formatting helpers
    pages/                 Login, Signup, Squads, SquadDetail, BillDetail, BillHistory
    components/            ItemEditor, BillSummary, SettleUp, ChecksPanel, TopBar
```

---

## Notes

- The join code and the squad password are two separate things. The code points at the
  squad, the password proves you are meant to be there. Only the owner sees the code.
- Changing the currency reinterprets the stored amounts, because the numbers are minor
  units, not major units. Change it before you start entering items.
- A bill's date is what the history groups by. Move the date and the bill moves in the
  history.
