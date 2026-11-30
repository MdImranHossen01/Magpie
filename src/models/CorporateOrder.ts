import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ICorporateOrderItem {
  productId?: mongoose.Types.ObjectId | null;
  productName: string;
  sku?: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
  linePurchaseTotal: number;
  lineSalesTotal: number;
}

export interface ICorporateOrder extends Document {
  orderCode: string;
  quotationId?: mongoose.Types.ObjectId | null;
  quotationCode?: string;
  orderDate: Date;
  deliveryDate?: Date | null;
  customerName: string;
  companyName?: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  items: ICorporateOrderItem[];
  // Order-level costing breakdown
  designCost: number;
  printingCost: number;
  packagingCost: number;
  transportCost: number;
  otherCost: number;
  otherCostNote?: string;
  // Auto-calculated totals
  totalSales: number;
  totalPurchaseCost: number;
  totalExtraExpenses: number;
  totalCost: number;
  netProfit: number;
  // Receivables (Customer)
  customerAdvance: number;
  customerPaid: number;
  customerDue: number;
  // Payables (Supplier)
  supplierId?: mongoose.Types.ObjectId | null;
  supplierName?: string;
  supplierPaid: number;
  supplierPayable: number;
  // Lifecycle & Locking
  status: 'Draft' | 'Confirmed' | 'In Production' | 'Delivered' | 'Completed' | 'Cancelled';
  isProfitDistributed: boolean;
  profitDistributionId?: mongoose.Types.ObjectId | null;
  isLocked: boolean;
  notes?: string;
  createdBy?: mongoose.Types.ObjectId | null;
  createdByEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CorporateOrderSchema = new Schema<ICorporateOrder>(
  {
    orderCode: { type: String, required: true, unique: true, index: true },
    quotationId: { type: Schema.Types.ObjectId, ref: 'Quotation', default: null },
    quotationCode: { type: String },
    orderDate: { type: Date, required: true, default: Date.now, index: true },
    deliveryDate: { type: Date, default: null },
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    customerEmail: { type: String, trim: true, lowercase: true },
    customerAddress: { type: String, trim: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
        productName: { type: String, required: true, trim: true },
        sku: { type: String, trim: true },
        quantity: { type: Number, required: true, min: 1 },
        purchasePrice: { type: Number, required: true, min: 0 },
        sellingPrice: { type: Number, required: true, min: 0 },
        linePurchaseTotal: { type: Number, required: true, min: 0 },
        lineSalesTotal: { type: Number, required: true, min: 0 },
      },
    ],
    designCost: { type: Number, default: 0, min: 0 },
    printingCost: { type: Number, default: 0, min: 0 },
    packagingCost: { type: Number, default: 0, min: 0 },
    transportCost: { type: Number, default: 0, min: 0 },
    otherCost: { type: Number, default: 0, min: 0 },
    otherCostNote: { type: String, trim: true },
    totalSales: { type: Number, required: true, default: 0 },
    totalPurchaseCost: { type: Number, required: true, default: 0 },
    totalExtraExpenses: { type: Number, required: true, default: 0 },
    totalCost: { type: Number, required: true, default: 0 },
    netProfit: { type: Number, required: true, default: 0 },
    customerAdvance: { type: Number, default: 0, min: 0 },
    customerPaid: { type: Number, default: 0, min: 0 },
    customerDue: { type: Number, default: 0 },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    supplierName: { type: String, trim: true },
    supplierPaid: { type: Number, default: 0, min: 0 },
    supplierPayable: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Draft', 'Confirmed', 'In Production', 'Delivered', 'Completed', 'Cancelled'],
      default: 'Confirmed',
      index: true,
    },
    isProfitDistributed: { type: Boolean, default: false, index: true },
    profitDistributionId: { type: Schema.Types.ObjectId, ref: 'ProfitDistribution', default: null },
    isLocked: { type: Boolean, default: false },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdByEmail: { type: String },
  },
  { timestamps: true }
);

CorporateOrderSchema.index({ orderDate: -1, status: 1 });

const CorporateOrder: Model<ICorporateOrder> =
  mongoose.models.CorporateOrder ||
  mongoose.model<ICorporateOrder>('CorporateOrder', CorporateOrderSchema);

export default CorporateOrder;
