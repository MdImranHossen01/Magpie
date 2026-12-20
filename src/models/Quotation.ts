import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IQuotationItem {
  productId?: mongoose.Types.ObjectId | null;
  productName: string;
  productImage?: string;
  quantity: number;
  customizationNote?: string;
  targetUnitPrice?: number;
}

export interface IQuotationAttachment {
  name: string;
  url: string;
  type: 'product_image' | 'design' | 'document';
  uploadedAt?: Date;
}

export interface IQuotationRevision {
  version: number;
  date: Date;
  quotedAmount?: number;
  status: string;
  adminNotes?: string;
  items: IQuotationItem[];
  updatedByEmail?: string;
}

export interface IQuotation extends Document {
  quotationCode: string;
  customerName: string;
  companyName?: string;
  phone: string;
  email?: string;
  address?: string;
  items: IQuotationItem[];
  attachments: IQuotationAttachment[];
  message?: string;
  expectedDeliveryDate?: Date | null;
  status: 'Pending' | 'Reviewed' | 'Quoted' | 'Approved' | 'Converted' | 'Rejected';
  quotedAmount?: number;
  adminNotes?: string;
  revisionNumber: number;
  revisions: IQuotationRevision[];
  followUpDate?: Date | null;
  followUpNote?: string;
  followUpStatus?: 'pending' | 'done';
  convertedOrderId?: mongoose.Types.ObjectId | null;
  convertedOrderCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const QuotationItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    productName: { type: String, required: true, trim: true },
    productImage: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    customizationNote: { type: String, trim: true },
    targetUnitPrice: { type: Number, min: 0 },
  },
  { _id: false }
);

const QuotationSchema = new Schema<IQuotation>(
  {
    quotationCode: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    items: [QuotationItemSchema],
    attachments: [
      {
        name: { type: String, required: true, trim: true },
        url: { type: String, required: true, trim: true },
        type: { type: String, enum: ['product_image', 'design', 'document'], default: 'document' },
        uploadedAt: { type: Date, default: Date.now },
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
    revisionNumber: { type: Number, default: 1, min: 1 },
    revisions: [
      {
        version: { type: Number, required: true },
        date: { type: Date, default: Date.now },
        quotedAmount: { type: Number },
        status: { type: String },
        adminNotes: { type: String },
        items: [QuotationItemSchema],
        updatedByEmail: { type: String },
      },
    ],
    followUpDate: { type: Date, default: null, index: true },
    followUpNote: { type: String, trim: true },
    followUpStatus: { type: String, enum: ['pending', 'done'], default: 'pending' },
    convertedOrderId: { type: Schema.Types.ObjectId, ref: 'CorporateOrder', default: null },
    convertedOrderCode: { type: String },
  },
  { timestamps: true }
);

QuotationSchema.index({ createdAt: -1, status: 1 });

const Quotation: Model<IQuotation> =
  mongoose.models.Quotation || mongoose.model<IQuotation>('Quotation', QuotationSchema);

export default Quotation;
