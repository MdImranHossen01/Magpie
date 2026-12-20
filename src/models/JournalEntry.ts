import mongoose, { Document, Model, Schema } from 'mongoose';
import { COAAccountType } from './ChartOfAccount';

export type JournalEntryType =
  | 'manual'
  | 'opening_balance'
  | 'order_sale'
  | 'order_cost'
  | 'customer_payment'
  | 'customer_advance'
  | 'supplier_payment'
  | 'supplier_advance'
  | 'partner_capital'
  | 'partner_profit'
  | 'partner_loan'
  | 'expense'
  | 'tax_adjustment'
  | 'reversal'
  | 'year_closing'
  | 'refund';

export interface IJournalLine {
  accountId: mongoose.Types.ObjectId;
  accountCode: string;
  accountName: string;
  accountType: COAAccountType;
  debit: number;
  credit: number;
  memo?: string;
  partnerId?: mongoose.Types.ObjectId | null;
  orderId?: mongoose.Types.ObjectId | null;
}

export interface IJournalEntry extends Document {
  entryCode: string;
  date: Date;
  fiscalYear: number;
  entryType: JournalEntryType;
  description: string;
  referenceType?: string;
  referenceId?: string;
  referenceCode?: string;
  lines: IJournalLine[];
  totalDebit: number;
  totalCredit: number;
  status: 'posted' | 'reversed';
  reversesEntryId?: mongoose.Types.ObjectId | null;
  reversedByEntryId?: mongoose.Types.ObjectId | null;
  reversalReason?: string;
  isLocked: boolean;
  createdBy?: mongoose.Types.ObjectId | null;
  createdByEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

const JournalEntrySchema = new Schema<IJournalEntry>(
  {
    entryCode: { type: String, required: true, unique: true, index: true },
    date: { type: Date, required: true, default: Date.now, index: true },
    fiscalYear: { type: Number, required: true, index: true },
    entryType: {
      type: String,
      enum: [
        'manual',
        'opening_balance',
        'order_sale',
        'order_cost',
        'customer_payment',
        'customer_advance',
        'supplier_payment',
        'supplier_advance',
        'partner_capital',
        'partner_profit',
        'partner_loan',
        'expense',
        'tax_adjustment',
        'reversal',
        'year_closing',
        'refund',
      ],
      default: 'manual',
      index: true,
    },
    description: { type: String, required: true, trim: true },
    referenceType: { type: String, trim: true },
    referenceId: { type: String, trim: true, index: true },
    referenceCode: { type: String, trim: true, index: true },
    lines: {
      type: [
        {
          accountId: { type: Schema.Types.ObjectId, ref: 'ChartOfAccount', required: true },
          accountCode: { type: String, required: true },
          accountName: { type: String, required: true },
          accountType: {
            type: String,
            enum: ['asset', 'liability', 'equity', 'revenue', 'expense'],
            required: true,
          },
          debit: { type: Number, default: 0, min: 0 },
          credit: { type: Number, default: 0, min: 0 },
          memo: { type: String, trim: true },
          partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', default: null },
          orderId: { type: Schema.Types.ObjectId, ref: 'CorporateOrder', default: null },
        },
      ],
      validate: {
        validator: (v: IJournalLine[]) => Array.isArray(v) && v.length >= 2,
        message: 'A double-entry journal must have at least 2 lines.',
      },
    },
    totalDebit: { type: Number, required: true, min: 0.01 },
    totalCredit: { type: Number, required: true, min: 0.01 },
    status: {
      type: String,
      enum: ['posted', 'reversed'],
      default: 'posted',
      index: true,
    },
    reversesEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', default: null },
    reversedByEntryId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', default: null },
    reversalReason: { type: String, trim: true },
    isLocked: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdByEmail: { type: String },
  },
  { timestamps: true }
);

JournalEntrySchema.index({ date: -1, status: 1 });
JournalEntrySchema.index({ 'lines.accountId': 1, date: -1 });
JournalEntrySchema.index({ 'lines.partnerId': 1, date: -1 });

const JournalEntry: Model<IJournalEntry> =
  mongoose.models.JournalEntry ||
  mongoose.model<IJournalEntry>('JournalEntry', JournalEntrySchema);

export default JournalEntry;
