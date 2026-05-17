import mongoose from 'mongoose';

export async function connectDb() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('<db_password>')) {
    throw new Error('Set MONGODB_URI in .env with your real MongoDB Atlas password.');
  }

  await mongoose.connect(uri);
  console.log('MongoDB connected');
}
