import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IQuotationItem {
  productId?: mongoose.Types.ObjectId | null;
  productName: string;
  quantity: number;
  customizationNote?: string;
  targetUnitPrice?: number;
}

export interface IQuotation extends Document {
  quotationCode: string;
  customerName: string;
  companyName?: string;
  phone: string;
  email?: string;
  address?: string;
  items: IQuotationItem[];
  message?: string;
  expectedDeliveryDate?: Date | null;
  status: 'Pending' | 'Reviewed' | 'Quoted' | 'Approved' | 'Converted' | 'Rejected';
  quotedAmount?: number;
  adminNotes?: string;
  convertedOrderId?: mongoose.Types.ObjectId | null;
  convertedOrderCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const QuotationSchema = new Schema<IQuotation>(
  {
    quotationCode: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
        productName: { type: String, required: true, trim: true },
        quantity: { type: Number, required: true, min: 1 },
        customizationNote: { type: String, trim: true },
        targetUnitPrice: { type: Number, min: 0 },
      },
    ],
    message: { type: String, trim: true },
    expectedDeliveryDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['Pending', 'Reviewed', 'Quoted', 'Approved', 'Converted', 'Rejected'],
      default: 'Pending',
      index: true,
    },
    quotedAmount: { type: Number, min: 0 },
    adminNotes: { type: String, trim: true },
    convertedOrderId: { type: Schema.Types.ObjectId, ref: 'CorporateOrder', default: null },
    convertedOrderCode: { type: String },
  },
  { timestamps: true }
);

QuotationSchema.index({ createdAt: -1, status: 1 });

const Quotation: Model<IQuotation> =
  mongoose.models.Quotation || mongoose.model<IQuotation>('Quotation', QuotationSchema);

export default Quotation;
