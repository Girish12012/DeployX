import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: '',
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      select: false,
    },
    githubId: {
      type: String,
      sparse: true,
      unique: true,
    },
    githubUsername: {
      type: String,
      default: '',
    },
    avatar: {
      type: String,
      default: '',
    },
    authProvider: {
      type: String,
      enum: ['local', 'github'],
      default: 'local',
    },
  },
  {
    timestamps: true,
    id: false,
  },
);

export default mongoose.model('User', userSchema);
