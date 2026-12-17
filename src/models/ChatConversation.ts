import mongoose, { Document, Model, Schema } from 'mongoose';

export type ChatChannel = 'website' | 'messenger' | 'instagram' | 'whatsapp' | 'fb_comment';
export type ChatStatus = 'open' | 'pending' | 'resolved';

export interface IChatConversation extends Document {
  channel: ChatChannel;
  externalId: string; // sessionId (website), PSID (messenger), IGSID (instagram), phone (whatsapp), post_user (fb_comment)
  postId?: string;
  postMessage?: string;
  postImage?: string;
  postUrl?: string;
  commentId?: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  businessName?: string;
  customerAddress?: string;
  customerAvatar?: string;
  status: ChatStatus;
  tags: string[];
  notes?: string;
  aiPaused: boolean;
  isArchived?: boolean;
  unreadCount: number;
  lastMessageText: string;
  lastMessageSender: 'customer' | 'admin' | 'ai';
  lastMessageAt: Date;
  resellerId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChatConversationSchema: Schema<IChatConversation> = new Schema(
  {
    channel: {
      type: String,
      enum: ['website', 'messenger', 'instagram', 'whatsapp', 'fb_comment'],
      required: true,
      index: true,
    },
    externalId: { type: String, required: true, trim: true },
    postId: { type: String, trim: true },
    postMessage: { type: String, trim: true },
    postImage: { type: String, trim: true },
    postUrl: { type: String, trim: true },
    commentId: { type: String, trim: true },
    customerName: { type: String, default: 'Visitor', trim: true },
    customerPhone: { type: String, trim: true },
    customerEmail: { type: String, trim: true },
    businessName: { type: String, trim: true },
    customerAddress: { type: String, trim: true },
    customerAvatar: { type: String, trim: true },
    status: {
      type: String,
      enum: ['open', 'pending', 'resolved'],
      default: 'open',
      index: true,
    },
    tags: [{ type: String, trim: true }],
    notes: { type: String, default: '' },
    aiPaused: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false, index: true },
    unreadCount: { type: Number, default: 0 },
    lastMessageText: { type: String, default: '' },
    lastMessageSender: {
      type: String,
      enum: ['customer', 'admin', 'ai'],
      default: 'customer',
    },
    lastMessageAt: { type: Date, default: Date.now },
    resellerId: { type: Schema.Types.ObjectId, ref: 'Reseller', default: null, index: true },
  },
  { timestamps: true }
);

ChatConversationSchema.index({ channel: 1, externalId: 1 }, { unique: true });
// Index for sorting and 90-day auto-archive queries (archived chats stay in Archived folder)
ChatConversationSchema.index({ lastMessageAt: -1 });

const ChatConversation: Model<IChatConversation> =
  mongoose.models.ChatConversation ||
  mongoose.model<IChatConversation>('ChatConversation', ChatConversationSchema);

export default ChatConversation;
