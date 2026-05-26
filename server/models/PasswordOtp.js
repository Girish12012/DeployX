import mongoose from 'mongoose';

const passwordOtpSchema = new mongoose.Schema(
  {
    // email address used as lookup key
    id: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    // bcrypt hash of the 6-digit OTP
    codeHash: {
      type: String,
      required: true,
    },
    // TTL — MongoDB drops the document automatically after this date
    expiresAt: {
      type: Date,
      required: true,
    },
    // Set when the OTP is consumed (either verified or change-password)
    usedAt: {
      type: Date,
      default: null,
    },
    // Number of failed verification attempts — lock out after 5
    attempts: {
      type: Number,
      default: 0,
    },
    // True after POST /verify-otp succeeds; required before POST /reset-password
    verified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    id: false,
  },
);

// MongoDB TTL index — auto-deletes expired OTP documents
passwordOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('PasswordOtp', passwordOtpSchema);
