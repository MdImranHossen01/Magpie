import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IUnmatchedBankItem {
  date: Date;
  description: string;
  amount: number;
  type: 'deposit' | 'withdrawal';
}

export interface IBankReconciliation extends Document {
  reconciliationCode: string;
  accountId: mongoose.Types.ObjectId;
  accountCode: string;
  accountName: string;
  statementDate: Date;
  statementClosingBalance: number;
  bookBalance: number;
  adjustedBankBalance: number;
  difference: number;
  matchedJournalIds: mongoose.Types.ObjectId[];
  unmatchedBankItems: IUnmatchedBankItem[];
  status: 'draft' | 'reconciled';
  notes?: string;
  reconciledBy?: mongoose.Types.ObjectId | null;
  reconciledByEmail?: string;
  reconciledAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const BankReconciliationSchema = new Schema<IBankReconciliation>(
  {
    reconciliationCode: { type: String, required: true, unique: true, index: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'ChartOfAccount', required: true, index: true },
    accountCode: { type: String, required: true },
    accountName: { type: String, required: true },
    statementDate: { type: Date, required: true, index: true },
    statementClosingBalance: { type: Number, required: true },
    bookBalance: { type: Number, required: true },
    adjustedBankBalance: { type: Number, required: true },
    difference: { type: Number, required: true },
    matchedJournalIds: [{ type: Schema.Types.ObjectId, ref: 'JournalEntry' }],
    unmatchedBankItems: [
      {
        date: { type: Date, required: true },
        description: { type: String, required: true, trim: true },
        amount: { type: Number, required: true, min: 0 },
        type: { type: String, enum: ['deposit', 'withdrawal'], required: true },
      },
    ],
    status: { type: String, enum: ['draft', 'reconciled'], default: 'draft', index: true },
    notes: { type: String, trim: true },
    reconciledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reconciledByEmail: { type: String },
    reconciledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const BankReconciliation: Model<IBankReconciliation> =
  mongoose.models.BankReconciliation ||
  mongoose.model<IBankReconciliation>('BankReconciliation', BankReconciliationSchema);

export default BankReconciliation;
