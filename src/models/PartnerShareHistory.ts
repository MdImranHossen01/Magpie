import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IPartnerShareEntry {
  partnerId: mongoose.Types.ObjectId;
  partnerCode: string;
  partnerName: string;
  profitSharePercent: number;
  lossSharePercent: number;
}

export interface IPartnerShareHistory extends Document {
  effectiveDate: Date;
  shares: IPartnerShareEntry[];
  totalProfitPercent: number;
  totalLossPercent: number;
  reason?: string;
  createdBy?: mongoose.Types.ObjectId | null;
  createdByEmail?: string;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PartnerShareHistorySchema = new Schema<IPartnerShareHistory>(
  {
    effectiveDate: { type: Date, required: true, index: true },
    shares: [
      {
        partnerId: { type: Schema.Types.ObjectId, ref: 'Partner', required: true },
        partnerCode: { type: String, required: true },
        partnerName: { type: String, required: true },
        profitSharePercent: { type: Number, required: true, min: 0, max: 100 },
        lossSharePercent: { type: Number, required: true, min: 0, max: 100 },
      },
    ],
    totalProfitPercent: { type: Number, required: true },
    totalLossPercent: { type: Number, required: true },
    reason: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdByEmail: { type: String },
    isLocked: { type: Boolean, default: true },
  },
  { timestamps: true }
);

PartnerShareHistorySchema.index({ effectiveDate: -1 });

const PartnerShareHistory: Model<IPartnerShareHistory> =
  mongoose.models.PartnerShareHistory ||
  mongoose.model<IPartnerShareHistory>('PartnerShareHistory', PartnerShareHistorySchema);

export default PartnerShareHistory;
