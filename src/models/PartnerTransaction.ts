import mongoose, { Document, Model, Schema } from 'mongoose';

export type PartnerLedgerType = 'capital' | 'profit' | 'loan' | 'withdrawal';

export type PartnerTransactionType =
  | 'initial_investment'
  | 'additional_investment'
  | 'capital_withdrawal'
  | 'capital_return'
  | 'profit_distribution'
  | 'profit_payout'
  | 'loss_allocation'
  | 'partner_loan_in'
  | 'partner_loan_repayment';

export interface IPartnerTransaction extends Document {
  transactionCode: string;
  partnerId: mongoose.Types.ObjectId;
  partnerName: string;
  ledgerType: PartnerLedgerType;
  transactionType: PartnerTransactionType;
  amount: number;
  direction: 'in' | 'out';
  effectiveDate: Date;
  ledgerAccountId?: mongoose.Types.ObjectId | null;
  ledgerAccountName?: string;
  paymentMethod?: string;
  referenceId?: string;
  description: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  requestedBy?: mongoose.Types.ObjectId | null;
  requestedByEmail?: string;
  approvedBy?: mongoose.Types.ObjectId | null;
  approvedByEmail?: string;
  approvedAt?: Date | null;
  rejectionReason?: string;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PartnerTransactionSchema = new Schema<IPartnerTransaction>(
  {
    transactionCode: { type: String, required: true, unique: true, index: true },
    partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true, index: true },
    partnerName: { type: String, required: true },
    ledgerType: {
      type: String,
      enum: ['capital', 'profit', 'loan', 'withdrawal'],
      required: true,
      index: true,
    },
    transactionType: {
      type: String,
      enum: [
        'initial_investment',
        'additional_investment',
        'capital_withdrawal',
        'capital_return',
        'profit_distribution',
        'profit_payout',
        'loss_allocation',
        'partner_loan_in',
        'partner_loan_repayment',
      ],
      required: true,
      index: true,
    },
    amount: { type: Number, required: true, min: [0.01, 'Amount must be greater than 0'] },
    direction: { type: String, enum: ['in', 'out'], required: true },
    effectiveDate: { type: Date, required: true, default: Date.now, index: true },
    ledgerAccountId: { type: Schema.Types.ObjectId, ref: 'LedgerAccount', default: null },
    ledgerAccountName: { type: String },
    paymentMethod: { type: String, default: 'Cash' },
    referenceId: { type: String, index: true },
    description: { type: String, required: true, trim: true },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    requestedByEmail: { type: String },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedByEmail: { type: String },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String },
    isLocked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

PartnerTransactionSchema.index({ partnerId: 1, ledgerType: 1, effectiveDate: -1 });
PartnerTransactionSchema.index({ approvalStatus: 1, createdAt: -1 });

const PartnerTransaction: Model<IPartnerTransaction> =
  mongoose.models.PartnerTransaction ||
  mongoose.model<IPartnerTransaction>('PartnerTransaction', PartnerTransactionSchema);

export default PartnerTransaction;
