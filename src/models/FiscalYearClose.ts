import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IFiscalYearClose extends Document {
  fiscalYear: number;
  startDate: Date;
  endDate: Date;
  totalRevenue: number;
  totalExpense: number;
  netIncome: number;
  closingJournalId?: mongoose.Types.ObjectId | null;
  closingJournalCode?: string;
  isClosed: boolean;
  notes?: string;
  closedBy?: mongoose.Types.ObjectId | null;
  closedByEmail?: string;
  closedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FiscalYearCloseSchema = new Schema<IFiscalYearClose>(
  {
    fiscalYear: { type: Number, required: true, unique: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    totalRevenue: { type: Number, required: true, default: 0 },
    totalExpense: { type: Number, required: true, default: 0 },
    netIncome: { type: Number, required: true, default: 0 },
    closingJournalId: { type: Schema.Types.ObjectId, ref: 'JournalEntry', default: null },
    closingJournalCode: { type: String },
    isClosed: { type: Boolean, default: true },
    notes: { type: String, trim: true },
    closedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    closedByEmail: { type: String },
    closedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const FiscalYearClose: Model<IFiscalYearClose> =
  mongoose.models.FiscalYearClose ||
  mongoose.model<IFiscalYearClose>('FiscalYearClose', FiscalYearCloseSchema);

export default FiscalYearClose;
