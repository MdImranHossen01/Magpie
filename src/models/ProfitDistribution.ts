import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IProfitAllocation {
  partnerId: mongoose.Types.ObjectId;
  partnerCode: string;
  partnerName: string;
  sharePercent: number;
  amount: number;
}

export interface IProfitDistribution extends Document {
  distributionCode: string;
  periodLabel: string;
  fromDate: Date;
  toDate: Date;
  effectiveDate: Date;
  totalRevenue: number;
  totalOrderCost: number;
  totalOperatingExpense: number;
  netProfitOrLoss: number;
  isLoss: boolean;
  ratioSnapshotId?: mongoose.Types.ObjectId | null;
  orderIds: mongoose.Types.ObjectId[];
  allocations: IProfitAllocation[];
  approvalStatus: 'pending' | 'approved' | 'rejected';
  distributedBy?: mongoose.Types.ObjectId | null;
  distributedByEmail?: string;
  approvedBy?: mongoose.Types.ObjectId | null;
  approvedByEmail?: string;
  approvedAt?: Date | null;
  notes?: string;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProfitDistributionSchema = new Schema<IProfitDistribution>(
  {
    distributionCode: { type: String, required: true, unique: true, index: true },
    periodLabel: { type: String, required: true, trim: true },
    fromDate: { type: Date, required: true },
    toDate: { type: Date, required: true },
    effectiveDate: { type: Date, required: true, index: true },
    totalRevenue: { type: Number, required: true, default: 0 },
    totalOrderCost: { type: Number, required: true, default: 0 },
    totalOperatingExpense: { type: Number, required: true, default: 0 },
    netProfitOrLoss: { type: Number, required: true, default: 0 },
    isLoss: { type: Boolean, default: false },
    ratioSnapshotId: { type: Schema.Types.ObjectId, ref: 'PartnerShareHistory', default: null },
    orderIds: [{ type: Schema.Types.ObjectId, ref: 'CorporateOrder' }],
    allocations: [
      {
        partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true },
        partnerCode: { type: String, required: true },
        partnerName: { type: String, required: true },
        sharePercent: { type: Number, required: true },
        amount: { type: Number, required: true },
      },
    ],
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    distributedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    distributedByEmail: { type: String },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedByEmail: { type: String },
    approvedAt: { type: Date, default: null },
    notes: { type: String, trim: true },
    isLocked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ProfitDistributionSchema.index({ effectiveDate: -1 });

const ProfitDistribution: Model<IProfitDistribution> =
  mongoose.models.ProfitDistribution ||
  mongoose.model<IProfitDistribution>('ProfitDistribution', ProfitDistributionSchema);

export default ProfitDistribution;
