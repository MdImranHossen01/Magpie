import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IActivityLog extends Document {
  userId?: mongoose.Types.ObjectId;
  userEmail?: string;
  role?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  success: boolean;
  errorMessage?: string;
  createdAt: Date;
}

const ActivityLogSchema: Schema<IActivityLog> = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    userEmail: { type: String },
    role: { type: String },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String },
    details: { type: Schema.Types.Mixed },
    ip: { type: String },
    userAgent: { type: String },
    success: { type: Boolean, default: true },
    errorMessage: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ActivityLogSchema.index({ userId: 1, createdAt: -1 });
ActivityLogSchema.index({ action: 1 });
ActivityLogSchema.index({ createdAt: -1 });

// Immutable Audit Log enforcement: block any update or deletion of historical audit entries
const blockMutation = function () {
  throw new Error('Audit logs are immutable and cannot be modified or deleted.');
};
ActivityLogSchema.pre('updateOne', blockMutation);
ActivityLogSchema.pre('updateMany', blockMutation);
ActivityLogSchema.pre('findOneAndUpdate', blockMutation);
ActivityLogSchema.pre('deleteOne', blockMutation);
ActivityLogSchema.pre('deleteMany', blockMutation);
ActivityLogSchema.pre('findOneAndDelete', blockMutation);

const ActivityLog: Model<IActivityLog> =
  mongoose.models.ActivityLog ||
  mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);

export default ActivityLog;
