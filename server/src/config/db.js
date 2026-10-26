import mongoose from 'mongoose';

export default async function connectDatabase() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/friendsplit';
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');
}
