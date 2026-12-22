import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IPartner extends Document {
  partnerCode: string;
  userId?: mongoose.Types.ObjectId | null;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  nidNumber?: string;
  designation?: string;
  image?: string;
  status: 'active' | 'inactive';
  profitSharePercent: number;
  lossSharePercent: number;
  capitalBalance: number;
  totalInvested: number;
  totalCapitalWithdrawn: number;
  totalProfitEarned: number;
  totalProfitPaid: number;
  totalLossAllocated: number;
  loanBalance: number;
  joinedDate: Date;
  inactiveDate?: Date | null;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PartnerSchema = new Schema<IPartner>(
  {
    partnerCode: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true },
    address: { type: String, trim: true },
    nidNumber: { type: String, trim: true },
    designation: { type: String, trim: true, default: 'Partner' },
    image: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    profitSharePercent: { type: Number, required: true, default: 0, min: 0, max: 100 },
    lossSharePercent: { type: Number, required: true, default: 0, min: 0, max: 100 },
    capitalBalance: { type: Number, default: 0 },
    totalInvested: { type: Number, default: 0, min: 0 },
    totalCapitalWithdrawn: { type: Number, default: 0, min: 0 },
    totalProfitEarned: { type: Number, default: 0 },
    totalProfitPaid: { type: Number, default: 0, min: 0 },
    totalLossAllocated: { type: Number, default: 0, min: 0 },
    loanBalance: { type: Number, default: 0 },
    joinedDate: { type: Date, default: Date.now },
    inactiveDate: { type: Date, default: null },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

const Partner: Model<IPartner> =
  mongoose.models.Partner || mongoose.model<IPartner>('Partner', PartnerSchema);

export default Partner;
