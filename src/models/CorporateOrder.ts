import mongoose, { Document, Model, Schema } from 'mongoose';

export interface ICorporateOrderItem {
  productId?: mongoose.Types.ObjectId | null;
  productName: string;
  sku?: string;
  quantity: number;
  deliveredQuantity?: number;
  purchasePrice: number;
  sellingPrice: number;
  linePurchaseTotal: number;
  lineSalesTotal: number;
}

export interface ICorporateOrderCostEntry {
  _id?: mongoose.Types.ObjectId;
  category: 'Design' | 'Printing' | 'Packaging' | 'Transport' | 'Raw Material' | 'VAT/Tax' | 'Other';
  description: string;
  estimatedAmount: number;
  actualAmount: number;
  date: Date;
  receiptUrl?: string;
  firstApprovalStatus: 'pending' | 'approved' | 'rejected';
  firstApprovedByEmail?: string;
  firstApprovedAt?: Date | null;
  secondApprovalStatus: 'pending' | 'approved' | 'rejected';
  secondApprovedByEmail?: string;
  secondApprovedAt?: Date | null;
  createdByEmail?: string;
  createdAt?: Date;
}

export interface ICorporateOrderDelivery {
  _id?: mongoose.Types.ObjectId;
  challanCode: string;
  date: Date;
  items: { productName: string; quantityDelivered: number }[];
  courierOrVehicle?: string;
  receiverName?: string;
  status: 'Partial' | 'Final';
  notes?: string;
  createdByEmail?: string;
}

export interface ICorporateOrderPayment {
  _id?: mongoose.Types.ObjectId;
  receiptCode: string;
  date: Date;
  amount: number;
  method: string;
  accountCode?: string;
  type: 'advance' | 'partial' | 'final' | 'refund';
  reference?: string;
  note?: string;
  createdByEmail?: string;
}

export interface ICorporateOrderAttachment {
  _id?: mongoose.Types.ObjectId;
  name: string;
  url: string;
  type: 'design' | 'product_image' | 'po_document' | 'other';
  uploadedByEmail?: string;
  uploadedAt?: Date;
}

export interface ICorporateOrderHistory {
  action: string;
  summary: string;
  actorEmail?: string;
  timestamp: Date;
  details?: Record<string, any>;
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
  // Individual line-item cost entries with 2nd Approval + Estimated vs Actual
  estimatedTotalCost: number;
  costVariance: number;
  costEntries: ICorporateOrderCostEntry[];
  // VAT / Tax
  vatPercent: number;
  vatAmount: number;
  // Auto-calculated totals
  totalSales: number;
  totalPurchaseCost: number;
  totalExtraExpenses: number;
  totalCost: number;
  netProfit: number;
  // Receivables (Customer)
  previousDue?: number;
  customerAdvance: number;
  customerPaid: number;
  customerDue: number;
  payments: ICorporateOrderPayment[];
  // Partial / Full Deliveries
  deliveries: ICorporateOrderDelivery[];
  // Attachments (Design, Product Photos, PO)
  attachments: ICorporateOrderAttachment[];
  // Payables (Supplier)
  supplierId?: mongoose.Types.ObjectId | null;
  supplierName?: string;
  supplierPaid: number;
  supplierPayable: number;
  // Cancellation & Refund
  cancellationReason?: string;
  refundAmount?: number;
  refundDate?: Date | null;
  // Complete History
  history: ICorporateOrderHistory[];
  // Lifecycle & Locking
  status:
    | 'Draft'
    | 'Confirmed'
    | 'In Production'
    | 'Partially Delivered'
    | 'Delivered'
    | 'Completed'
    | 'Cancelled';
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
        deliveredQuantity: { type: Number, default: 0, min: 0 },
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
    estimatedTotalCost: { type: Number, default: 0, min: 0 },
    costVariance: { type: Number, default: 0 },
    costEntries: [
      {
        category: {
          type: String,
          enum: ['Design', 'Printing', 'Packaging', 'Transport', 'Raw Material', 'VAT/Tax', 'Other'],
          required: true,
        },
        description: { type: String, required: true, trim: true },
        estimatedAmount: { type: Number, default: 0, min: 0 },
        actualAmount: { type: Number, required: true, min: 0 },
        date: { type: Date, default: Date.now },
        receiptUrl: { type: String, trim: true },
        firstApprovalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        firstApprovedByEmail: { type: String },
        firstApprovedAt: { type: Date, default: null },
        secondApprovalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        secondApprovedByEmail: { type: String },
        secondApprovedAt: { type: Date, default: null },
        createdByEmail: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    vatPercent: { type: Number, default: 0, min: 0 },
    vatAmount: { type: Number, default: 0, min: 0 },
    totalSales: { type: Number, required: true, default: 0 },
    totalPurchaseCost: { type: Number, required: true, default: 0 },
    totalExtraExpenses: { type: Number, required: true, default: 0 },
    totalCost: { type: Number, required: true, default: 0 },
    netProfit: { type: Number, required: true, default: 0 },
    previousDue: { type: Number, default: 0, min: 0 },
    customerAdvance: { type: Number, default: 0, min: 0 },
    customerPaid: { type: Number, default: 0, min: 0 },
    customerDue: { type: Number, default: 0 },
    payments: [
      {
        receiptCode: { type: String, required: true },
        date: { type: Date, default: Date.now },
        amount: { type: Number, required: true, min: 0 },
        method: { type: String, default: 'Bank' },
        accountCode: { type: String, default: '1020' },
        type: { type: String, enum: ['advance', 'partial', 'final', 'refund'], default: 'partial' },
        reference: { type: String, trim: true },
        note: { type: String, trim: true },
        createdByEmail: { type: String },
      },
    ],
    deliveries: [
      {
        challanCode: { type: String, required: true },
        date: { type: Date, default: Date.now },
        items: [
          {
            productName: { type: String, required: true },
            quantityDelivered: { type: Number, required: true, min: 1 },
          },
        ],
        courierOrVehicle: { type: String, trim: true },
        receiverName: { type: String, trim: true },
        status: { type: String, enum: ['Partial', 'Final'], default: 'Partial' },
        notes: { type: String, trim: true },
        createdByEmail: { type: String },
      },
    ],
    attachments: [
      {
        name: { type: String, required: true, trim: true },
        url: { type: String, required: true, trim: true },
        type: { type: String, enum: ['design', 'product_image', 'po_document', 'other'], default: 'other' },
        uploadedByEmail: { type: String },
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    supplierName: { type: String, trim: true },
    supplierPaid: { type: Number, default: 0, min: 0 },
    supplierPayable: { type: Number, default: 0 },
    cancellationReason: { type: String, trim: true },
    refundAmount: { type: Number, default: 0, min: 0 },
    refundDate: { type: Date, default: null },
    history: [
      {
        action: { type: String, required: true },
        summary: { type: String, required: true },
        actorEmail: { type: String },
        timestamp: { type: Date, default: Date.now },
        details: { type: Schema.Types.Mixed },
      },
    ],
    status: {
      type: String,
      enum: [
        'Draft',
        'Confirmed',
        'In Production',
        'Partially Delivered',
        'Delivered',
        'Completed',
        'Cancelled',
      ],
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
