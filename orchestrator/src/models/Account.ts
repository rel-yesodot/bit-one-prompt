import mongoose, { Schema, Document, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

export interface IAccount extends Document {
  userId: Types.ObjectId;
  accountNumber: string;
  balance: number;
  type: 'personal' | 'business';
  isFrozen: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AccountSchema = new Schema<IAccount>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    accountNumber: {
      type: String,
      unique: true,
      default: () => `ACC-${uuidv4().slice(0, 8).toUpperCase()}`,
    },
    balance: { type: Number, default: 1000 },
    type: { type: String, enum: ['personal', 'business'], default: 'personal' },
    isFrozen: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Account = mongoose.model<IAccount>('Account', AccountSchema);
