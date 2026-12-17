import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IChatMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  sender: 'customer' | 'admin' | 'ai';
  senderName?: string;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'file' | 'audio' | 'video';
  externalMessageId?: string;
  createdAt: Date;
}

const ChatMessageSchema: Schema<IChatMessage> = new Schema(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatConversation',
      required: true,
      index: true,
    },
    sender: {
      type: String,
      enum: ['customer', 'admin', 'ai'],
      required: true,
    },
    senderName: { type: String, trim: true },
    text: { type: String, default: '' },
    mediaUrl: { type: String, trim: true },
    mediaType: { type: String, enum: ['image', 'file', 'audio', 'video'] },
    externalMessageId: { type: String, sparse: true },
  },
  { timestamps: true }
);

// Auto-cleanup messages older than 90 days to keep MongoDB lightweight
ChatMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

const ChatMessage: Model<IChatMessage> =
  mongoose.models.ChatMessage ||
  mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);

export default ChatMessage;
