import mongoose, { Schema, Document, Types } from 'mongoose';

export type SagaStep =
  | 'INITIATED'
  | 'DEBIT_PENDING'
  | 'DEBIT_DONE'
  | 'CREDIT_PENDING'
  | 'COMPLETED'
  | 'FAILED'
  | 'COMPENSATING'
  | 'COMPENSATED';

export interface ISagaHistoryEntry {
  step: string;
  status: string;
  timestamp: Date;
  error?: string;
}

export interface ISagaState extends Document {
  sagaId: string;
  requestId: Types.ObjectId;
  currentStep: SagaStep;
  senderId: Types.ObjectId;
  receiverId: Types.ObjectId;
  amount: number;
  history: ISagaHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const SagaStateSchema = new Schema<ISagaState>(
  {
    sagaId: { type: String, required: true, unique: true, index: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'Request', required: true },
    currentStep: {
      type: String,
      enum: [
        'INITIATED',
        'DEBIT_PENDING',
        'DEBIT_DONE',
        'CREDIT_PENDING',
        'COMPLETED',
        'FAILED',
        'COMPENSATING',
        'COMPENSATED',
      ],
      default: 'INITIATED',
    },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    history: [
      {
        step: { type: String, required: true },
        status: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        error: { type: String },
      },
    ],
  },
  { timestamps: true }
);

export const SagaState = mongoose.model<ISagaState>('SagaState', SagaStateSchema);
