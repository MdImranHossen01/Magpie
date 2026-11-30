import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IPortfolioItem extends Document {
  title: string;
  slug: string;
  clientName?: string;
  category: string;
  description: string;
  images: string[];
  quantityDelivered?: string;
  completedDate?: Date | null;
  featured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const PortfolioItemSchema = new Schema<IPortfolioItem>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    clientName: { type: String, trim: true },
    category: { type: String, required: true, trim: true, default: 'Corporate Gifts' },
    description: { type: String, required: true, trim: true },
    images: [{ type: String }],
    quantityDelivered: { type: String, trim: true },
    completedDate: { type: Date, default: null },
    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

PortfolioItemSchema.index({ isActive: 1, featured: -1, sortOrder: 1, createdAt: -1 });

const PortfolioItem: Model<IPortfolioItem> =
  mongoose.models.PortfolioItem ||
  mongoose.model<IPortfolioItem>('PortfolioItem', PortfolioItemSchema);

export default PortfolioItem;
