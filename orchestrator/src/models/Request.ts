import mongoose, { Schema, Document, Types } from 'mongoose';

export type RequestStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'COMPENSATING';

export interface IRequest extends Document {
  senderId: Types.ObjectId;
  receiverId: Types.ObjectId;
  amount: number;
  status: RequestStatus;
  sagaId: string;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RequestSchema = new Schema<IRequest>(
  {
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'COMPENSATING'],
      default: 'PENDING',
    },
    sagaId: { type: String, index: true },
    note: { type: String },
  },
  { timestamps: true }
);

export const Request = mongoose.model<IRequest>('Request', RequestSchema);
