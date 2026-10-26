import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import connectDatabase from './config/db.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();

const allowedOrigins = [
  process.env.CLIENT_ORIGIN,
  'https://jemawsplit.netlify.app',
  'http://localhost:5173',
  'http://localhost:3000',
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'friendsplit-api' });
});

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 5000;

connectDatabase().then(() => {
  app.listen(port, () => {
    console.log(`FriendSplit API listening on http://localhost:${port}`);
  });
});
