import mongoose, { Document, Model, Schema } from 'mongoose';

export type COAAccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export type COASubType =
  | 'cash'
  | 'bank'
  | 'mfs'
  | 'receivable'
  | 'supplier_advance'
  | 'inventory'
  | 'fixed_asset'
  | 'payable'
  | 'customer_advance'
  | 'tax_payable'
  | 'business_loan'
  | 'partner_loan'
  | 'partner_capital'
  | 'retained_earnings'
  | 'sales_revenue'
  | 'other_income'
  | 'cogs'
  | 'order_expense'
  | 'operating_expense'
  | 'tax_expense'
  | 'other';

export interface IChartOfAccount extends Document {
  code: string;
  name: string;
  type: COAAccountType;
  subType: COASubType;
  normalBalance: 'debit' | 'credit';
  openingBalance: number;
  currentBalance: number;
  isSystem: boolean;
  isActive: boolean;
  linkedLedgerAccountId?: mongoose.Types.ObjectId | null;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ChartOfAccountSchema = new Schema<IChartOfAccount>(
  {
    code: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['asset', 'liability', 'equity', 'revenue', 'expense'],
      required: true,
      index: true,
    },
    subType: {
      type: String,
      enum: [
        'cash',
        'bank',
        'mfs',
        'receivable',
        'supplier_advance',
        'inventory',
        'fixed_asset',
        'payable',
        'customer_advance',
        'tax_payable',
        'business_loan',
        'partner_loan',
        'partner_capital',
        'retained_earnings',
        'sales_revenue',
        'other_income',
        'cogs',
        'order_expense',
        'operating_expense',
        'tax_expense',
        'other',
      ],
      default: 'other',
      index: true,
    },
    normalBalance: {
      type: String,
      enum: ['debit', 'credit'],
      required: true,
    },
    openingBalance: { type: Number, default: 0 },
    currentBalance: { type: Number, default: 0 },
    isSystem: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    linkedLedgerAccountId: { type: Schema.Types.ObjectId, ref: 'LedgerAccount', default: null },
    description: { type: String, trim: true },
  },
  { timestamps: true }
);

const ChartOfAccount: Model<IChartOfAccount> =
  mongoose.models.ChartOfAccount ||
  mongoose.model<IChartOfAccount>('ChartOfAccount', ChartOfAccountSchema);

export default ChartOfAccount;
