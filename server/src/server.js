import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import connectDatabase from './config/db.js';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();
// BE
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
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
