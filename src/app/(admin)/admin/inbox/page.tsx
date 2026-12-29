/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  MessageSquare,
  Send,
  RefreshCw,
  Search,
  Bot,
  PauseCircle,
  PlayCircle,
  Globe,
  Phone,
  ShoppingBag,
  CheckCircle2,
  Loader2,
  Tag,
  Save,
  Wifi,
  WifiOff,
  Image as ImageIcon,
  X,
  Trash2,
  Volume2,
  VolumeX,
  Package,
  Plus,
  Sparkles,
  Truck,
  ShieldAlert,
  Copy,
  MoreVertical,
  Archive,
  ArchiveRestore,
  User,
  Mail,
  Building2,
  MapPin,
  Mic,
  Square,
  ThumbsUp,
  EyeOff,
  Eye,
  Paperclip,
  Pencil,
  Receipt,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import Swal from 'sweetalert2';

type ChannelFilter = 'all' | 'unread' | 'website' | 'messenger' | 'fb_comment' | 'instagram' | 'whatsapp' | 'archived';

interface ConversationItem {
  _id: string;
  channel: 'website' | 'messenger' | 'instagram' | 'whatsapp' | 'fb_comment';
  externalId: string;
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
  status: 'open' | 'pending' | 'resolved';
  tags: string[];
  notes?: string;
  aiPaused: boolean;
  isArchived?: boolean;
  unreadCount: number;
  lastMessageText: string;
  lastMessageSender: 'customer' | 'admin' | 'ai';
  lastMessageAt: string;
}

interface MessageItem {
  _id: string;
  conversationId: string;
  sender: 'customer' | 'admin' | 'ai';
  senderName?: string;
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'file' | 'audio' | 'video';
  externalMessageId?: string;
  createdAt: string;
}

const DEFAULT_QUICK_REPLIES = [
  { shortcut: 'Delivery', text: 'ঢাকার ভিতরে ডেলিভারি চার্জ ৳৬০ এবং ঢাকার বাইরে ৳১২০। ক্যাশ অন ডেলিভারি সুবিধা আছে।' },
  { shortcut: 'OrderInfo', text: 'অর্ডার কনফার্ম করতে আপনার নাম, পূর্ণ ঠিকানা এবং মোবাইল নম্বরটি দিন।' },
  { shortcut: 'Thanks', text: 'ধন্যবাদ! যেকোনো প্রয়োজনে আমাদের মেসেজ করবেন।' },
];

const CUSTOMER_LABELS = [
  'Requested',
  'Lead',
  'Real',
  'Need Contact',
  'Contacted',
  'Confirm',
  'Need to Contact Again',
  'Ordered',
  'Processing',
  'Ready to Deliver',
  'Delivered',
  'Due',
  'Paid',
  'Client',
  'Canceled',
  'Fake',
  'Interested',
  'Need Followup',
];

const SUGGESTED_TAGS = ['Interested', 'Lead', 'Ordered', 'Delivered', 'Due', 'Paid', 'Client', 'Need Followup', 'Fake'];

function isGenericCustomerName(name?: string | null): boolean {
  const n = String(name || '').trim();
  if (!n) return true;
  return /^(Visitor(\s+#[A-Z0-9]+)?|(WEBSITE|MESSENGER|INSTAGRAM|WHATSAPP)\s+User)$/i.test(n);
}

/**
 * Display Priority:
 * 1. Real Name (manual / FB / IG / WA profile name)
 * 2. Phone Number (wins over Email if both exist)
 * 3. Email Address
 * 4. Fallback Visitor / Channel code
 */
function getConversationDisplayName(conv: Pick<ConversationItem, 'customerName' | 'customerPhone' | 'customerEmail' | 'externalId'>): string {
  const realName = !isGenericCustomerName(conv.customerName) ? conv.customerName.trim() : '';
  if (realName) return realName;
  if (conv.customerPhone?.trim()) return conv.customerPhone.trim();
  if (conv.customerEmail?.trim()) return conv.customerEmail.trim();
  return conv.customerName?.trim() || `Visitor #${String(conv.externalId || '').slice(-4).toUpperCase()}`;
}

function playInboxChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // ignore autoplay restriction
  }
}

function ChannelBadge({ channel }: { channel: string }) {
  const label =
    channel === 'whatsapp'
      ? 'WhatsApp'
      : channel === 'messenger'
      ? 'Messenger'
      : channel === 'fb_comment'
      ? 'FB Comment'
      : channel === 'instagram'
      ? 'Instagram'
      : 'Website';
  return (
    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 capitalize font-semibold">
      {label}
    </Badge>
  );
}

export default function UnifiedInboxPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    unread: 0,
    website: 0,
    messenger: 0,
    instagram: 0,
    whatsapp: 0,
    fb_comment: 0,
    archived: 0,
  });
  const [commentReplyMode, setCommentReplyMode] = useState<'public' | 'private'>('public');
  const [expandPost, setExpandPost] = useState(false);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showMobileDetails, setShowMobileDetails] = useState(false);
  const [config, setConfig] = useState<any>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [labelFilter, setLabelFilter] = useState<string>('all');
  const [customLabelInput, setCustomLabelInput] = useState('');
  const [search, setSearch] = useState('');
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [activeConv, setActiveConv] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [sending, setSending] = useState(false);
  const [pusherConnected, setPusherConnected] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [businessNameDraft, setBusinessNameDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [addressDraft, setAddressDraft] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifPerm, setNotifPerm] = useState<string>('default');
  const bgUnreadRef = useRef<number>(0);
  const origAdminTitleRef = useRef<string>('');
  const knownConvIdsRef = useRef<Set<string>>(new Set());
  const channelFilterRef = useRef<ChannelFilter>('all');
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [customerOrders, setCustomerOrders] = useState<any[]>([]);
  const [storeName, setStoreName] = useState('Store');
  const [customerOrderStats, setCustomerOrderStats] = useState({
    totalOrders: 0,
    deliveredCount: 0,
    cancelledCount: 0,
    totalSpent: 0,
    totalPaid: 0,
    totalDue: 0,
  });
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [fraudInfo, setFraudInfo] = useState<any>(null);
  const [checkingFraud, setCheckingFraud] = useState(false);
  const [bookingOrderId, setBookingOrderId] = useState<string | null>(null);
  const [courierProviders, setCourierProviders] = useState<Record<string, string>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [showQuickOrder, setShowQuickOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [quickOrderName, setQuickOrderName] = useState('');
  const [quickOrderPhone, setQuickOrderPhone] = useState('');
  const [quickOrderEmail, setQuickOrderEmail] = useState('');
  const [quickOrderAddress, setQuickOrderAddress] = useState('');
  const [quickOrderDelivery, setQuickOrderDelivery] = useState('60');
  const [quickOrderDiscount, setQuickOrderDiscount] = useState('0');
  const [quickOrderPaymentMethod, setQuickOrderPaymentMethod] = useState('COD');
  const [quickOrderPaymentStatus, setQuickOrderPaymentStatus] = useState('Pending');
  const [quickOrderStatus, setQuickOrderStatus] = useState('Confirmed');
  const [quickOrderNote, setQuickOrderNote] = useState('');
  const [quickOrderPasteToChat, setQuickOrderPasteToChat] = useState(true);
  const [quickOrderItems, setQuickOrderItems] = useState<
    { product: string; name: string; quantity: number; price: number; color?: string; size?: string; image?: string }[]
  >([]);
  const [quickOrderSearch, setQuickOrderSearch] = useState('');
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [templates, setTemplates] = useState<{ shortcut: string; text: string }[]>(DEFAULT_QUICK_REPLIES);
  const [showAddTemplate, setShowAddTemplate] = useState(false);
  const [newTplShortcut, setNewTplShortcut] = useState('');
  const [newTplText, setNewTplText] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const activeConvIdRef = useRef<string | null>(null);
  const soundEnabledRef = useRef<boolean>(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const [commentStates, setCommentStates] = useState<
    Record<string, { liked?: boolean; hidden?: boolean; deleted?: boolean; busy?: boolean }>
  >({});

  const handleCommentAction = async (
    commentId: string,
    action: 'like' | 'unlike' | 'hide' | 'unhide' | 'delete',
    messageId?: string
  ) => {
    if (!commentId) return;
    if (action === 'delete') {
      const confirm = await Swal.fire({
        title: 'Delete Facebook Comment?',
        text: 'This will permanently delete the comment from your Facebook Post.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Delete',
      });
      if (!confirm.isConfirmed) return;
    }
    setCommentStates((prev) => ({
      ...prev,
      [commentId]: { ...prev[commentId], busy: true },
    }));
    try {
      const res = await fetch('/api/inbox/comment-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentId, action, messageId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Comment action failed');

      setCommentStates((prev) => {
        const cur = prev[commentId] || {};
        return {
          ...prev,
          [commentId]: {
            ...cur,
            busy: false,
            liked: action === 'like' ? true : action === 'unlike' ? false : cur.liked,
            hidden: action === 'hide' ? true : action === 'unhide' ? false : cur.hidden,
            deleted: action === 'delete' ? true : cur.deleted,
          },
        };
      });

      if (action === 'delete' && messageId) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg._id === messageId ? { ...msg, text: `${msg.text}\n[Deleted from Facebook]` } : msg
          )
        );
      }
      const labels: Record<string, string> = {
        like: 'Comment liked',
        unlike: 'Like removed',
        hide: 'Comment hidden from post',
        unhide: 'Comment unhidden',
        delete: 'Comment deleted from Facebook',
      };
      toast.success(labels[action] || 'Done');
    } catch (err: any) {
      setCommentStates((prev) => ({
        ...prev,
        [commentId]: { ...prev[commentId], busy: false },
      }));
      toast.error(err?.message || 'Comment action failed');
    }
  };

  const notifyAdminTyping = (conv: ConversationItem | null) => {
    if (!conv || conv.channel !== 'website') return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 3000) return;
    lastTypingSentRef.current = now;
    fetch('/api/inbox/typing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: conv._id }),
    }).catch(() => {});
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('inbox_sound_enabled');
      if (saved === 'false') {
        setSoundEnabled(false);
        soundEnabledRef.current = false;
      }
      if ('Notification' in window) {
        setNotifPerm(Notification.permission);
      }
      origAdminTitleRef.current = document.title;
      const resetTitle = () => {
        if (!document.hidden) {
          bgUnreadRef.current = 0;
          if (origAdminTitleRef.current) document.title = origAdminTitleRef.current;
        }
      };
      document.addEventListener('visibilitychange', resetTitle);
      window.addEventListener('focus', resetTitle);
      return () => {
        document.removeEventListener('visibilitychange', resetTitle);
        window.removeEventListener('focus', resetTitle);
      };
    }
  }, []);

  const requestDesktopNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast.error('Browser notifications not supported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      toast.success('Desktop notifications enabled!');
    } else {
      toast.info('Please allow notifications in browser settings');
    }
  };

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('inbox_sound_enabled', String(soundEnabled));
    }
  }, [soundEnabled]);

  useEffect(() => {
    activeConvIdRef.current = activeConv?._id || null;
  }, [activeConv]);

  const fetchConversations = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      if (channelFilter !== 'all') params.set('channel', channelFilter);
      if (labelFilter !== 'all') params.set('label', labelFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/inbox/conversations?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || 'Failed to load inbox');
        return;
      }
      setConversations(data.conversations || []);
      if (data.counts) setCounts(data.counts);
      if (data.config) {
        setConfig(data.config);
        if (Array.isArray(data.config.quickReplies) && data.config.quickReplies.length > 0) {
          setTemplates(data.config.quickReplies);
        }
      }
    } catch {
      toast.error('Failed to load conversations');
    } finally {
      setLoadingList(false);
    }
  }, [channelFilter, labelFilter, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchConversations();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchConversations]);

  const openConversation = async (conv: ConversationItem) => {
    setActiveConv(conv);
    setNotesDraft(conv.notes || '');
    setNameDraft(isGenericCustomerName(conv.customerName) ? '' : conv.customerName || '');
    setBusinessNameDraft(conv.businessName || '');
    setPhoneDraft(conv.customerPhone || '');
    setEmailDraft(conv.customerEmail || '');
    setAddressDraft(conv.customerAddress || '');
    setShowSearchSuggestions(false);
    setLoadingMsgs(true);
    try {
      const res = await fetch(`/api/inbox/messages?conversationId=${encodeURIComponent(conv._id)}`);
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages || []);
        const freshConv = data.conversation || { ...conv, unreadCount: 0 };
        setActiveConv((prev) => (prev && prev._id === conv._id ? { ...prev, ...freshConv, unreadCount: 0 } : prev));
        setConversations((prev) =>
          prev.map((c) => (c._id === conv._id ? { ...c, ...freshConv, unreadCount: 0 } : c))
        );
      }
    } catch {
      toast.error('Failed to load messages');
    } finally {
      setLoadingMsgs(false);
    }
  };

  // Native Pusher WebSocket real-time listener (zero polling, zero npm packages)
  useEffect(() => {
    const key = config?.pusherKey;
    const cluster = config?.pusherCluster || 'ap2';
    if (!key) return;

    let ws: WebSocket | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    try {
      ws = new WebSocket(
        `wss://ws-${cluster}.pusher.com/app/${encodeURIComponent(key)}?protocol=7&client=js&version=8.4.0&flash=false`
      );
      ws.onopen = () => setPusherConnected(true);
      ws.onclose = () => setPusherConnected(false);
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data);
          if (parsed.event === 'pusher:connection_established' && ws?.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                event: 'pusher:subscribe',
                data: { channel: 'unified-inbox' },
              })
            );
          } else if (parsed.event === 'new-message' && parsed.data) {
            const payload = typeof parsed.data === 'string' ? JSON.parse(parsed.data) : parsed.data;
            const incomingMsg: MessageItem | undefined = payload?.message;
            const incomingConv: ConversationItem | undefined = payload?.conversation;
            const convId = payload?.conversationId;
            if (incomingMsg && convId && activeConvIdRef.current === convId) {
              setMessages((prev) =>
                prev.some((m) => m._id === incomingMsg._id) ? prev : [...prev, incomingMsg]
              );
              if (incomingConv?.customerPhone) {
                setActiveConv((prev) =>
                  prev && prev._id === convId && prev.customerPhone !== incomingConv.customerPhone
                    ? { ...prev, customerPhone: incomingConv.customerPhone }
                    : prev
                );
                setPhoneDraft((prev) => (prev ? prev : incomingConv.customerPhone || ''));
              }
            }
            if (incomingMsg?.sender === 'customer') {
              if (soundEnabledRef.current) {
                playInboxChime();
              }
              if (typeof document !== 'undefined' && document.hidden) {
                bgUnreadRef.current += 1;
                const baseTitle = origAdminTitleRef.current || 'Unified Inbox';
                document.title = `(${bgUnreadRef.current}) New Message • ${baseTitle}`;
                if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
                  try {
                    const senderTitle = incomingConv ? getConversationDisplayName(incomingConv) : (incomingMsg.senderName || 'Customer');
                    const n = new Notification(`New message from ${senderTitle}`, {
                      body: incomingMsg.text || 'Sent an attachment',
                      tag: convId || 'unified-inbox',
                    });
                    n.onclick = () => {
                      window.focus();
                      n.close();
                    };
                  } catch {
                    // ignore notification error
                  }
                }
              }
            }
            if (convId) {
              const createdMs = (incomingConv as any)?.createdAt ? new Date((incomingConv as any).createdAt).getTime() : 0;
              const updatedMs = (incomingConv as any)?.updatedAt ? new Date((incomingConv as any).updatedAt).getTime() : 0;
              const isJustCreated = createdMs > 0 && Math.abs(updatedMs - createdMs) < 3000;
              const isBrandNewConv = Boolean(
                incomingConv &&
                  !knownConvIdsRef.current.has(convId) &&
                  (isJustCreated || channelFilterRef.current === 'all')
              );
              if (isBrandNewConv && incomingConv) {
                knownConvIdsRef.current.add(convId);
                const ch = incomingConv.channel as keyof typeof counts;
                setCounts((c) => ({
                  ...c,
                  all: c.all + 1,
                  unread: incomingMsg?.sender === 'customer' ? c.unread + 1 : c.unread,
                  ...(ch && ch in c ? { [ch]: (c[ch] || 0) + 1 } : {}),
                }));
              }
              setConversations((prev) => {
                const idx = prev.findIndex((c) => c._id === convId);
                if (idx !== -1) {
                  const target = prev[idx];
                  const isOpen = activeConvIdRef.current === convId;
                  const updated: ConversationItem = {
                    ...target,
                    ...(incomingConv || {}),
                    lastMessageText: incomingMsg?.text || incomingConv?.lastMessageText || target.lastMessageText,
                    lastMessageSender: incomingMsg?.sender || target.lastMessageSender,
                    lastMessageAt: incomingMsg?.createdAt || new Date().toISOString(),
                    unreadCount: isOpen ? 0 : (incomingConv?.unreadCount ?? target.unreadCount),
                  };
                  const rest = prev.filter((c) => c._id !== convId);
                  return [updated, ...rest];
                }
                if (
                  incomingConv &&
                  (channelFilterRef.current === 'all' ||
                    channelFilterRef.current === 'unread' ||
                    channelFilterRef.current === incomingConv.channel)
                ) {
                  return [incomingConv, ...prev];
                }
                return prev;
              });
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      pingTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ event: 'pusher:ping', data: {} }));
        }
      }, 60000);
    } catch {
      setPusherConnected(false);
    }

    return () => {
      if (pingTimer) clearInterval(pingTimer);
      if (ws) ws.close();
    };
  }, [config?.pusherKey, config?.pusherCluster, fetchConversations]);

  useEffect(() => {
    knownConvIdsRef.current = new Set(conversations.map((c) => c._id));
  }, [conversations]);

  useEffect(() => {
    channelFilterRef.current = channelFilter;
  }, [channelFilter]);

  useEffect(() => {
    setPendingFile(null);
    setMediaUrl('');
    setShowMobileDetails(false);
    setExpandPost(false);
  }, [activeConv?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch customer order history when active conversation has a phone number (via whatsapp-sync for full extension parity)
  const fetchCustomerOrders = useCallback(async (phone?: string) => {
    const cleanPhone = phone?.trim();
    if (!cleanPhone || (!cleanPhone.startsWith('@') && cleanPhone.replace(/\D/g, '').length < 8)) {
      setCustomerOrders([]);
      setCustomerOrderStats({
        totalOrders: 0,
        deliveredCount: 0,
        cancelledCount: 0,
        totalSpent: 0,
        totalPaid: 0,
        totalDue: 0,
      });
      setFraudInfo(null);
      return;
    }
    setLoadingOrders(true);
    try {
      const r = await fetch(`/api/admin/whatsapp-sync?phone=${encodeURIComponent(cleanPhone)}`);
      if (r.ok) {
        const d = await r.json();
        if (d.storeName) setStoreName(d.storeName);
        setCustomerOrders(d.orders || []);
        setCustomerOrderStats({
          totalOrders: d.stats?.totalOrders || 0,
          deliveredCount: d.stats?.deliveredCount || 0,
          cancelledCount: d.stats?.cancelledCount || 0,
          totalSpent: d.stats?.totalSpent || 0,
          totalPaid: d.stats?.totalPaid || 0,
          totalDue: d.stats?.totalDue || 0,
        });
      }
    } catch {
      // ignore
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  const buildOrderInvoiceMessage = (order: any, isDueRequest = false) => {
    const orderRef = order.shortId || order.orderNumber || String(order._id || '').slice(-6).toUpperCase();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = order.shareUrl || (order._id && origin ? `${origin}/orders/${order._id}` : '');
    const customerName = order.shippingAddress?.fullName || activeConv?.customerName || 'Sir/Madam';
    const itemsList = (order.items || [])
      .map((it: any) => {
        const variant = [it.color, it.size].filter(Boolean).join('/');
        const lt = Math.round(it.lineTotal ?? Number(it.price || 0) * Number(it.quantity || 1));
        return `• ${it.quantity}× ${it.name}${variant ? ` (${variant})` : ''} — ৳${lt.toLocaleString()}`;
      })
      .join('\n');

    if (isDueRequest) {
      const lines = [
        `আসসালামু আলাইকুম ${customerName}!`,
        '',
        `🧾 *অর্ডার ইনভয়েস #${orderRef}*`,
        '',
        `📊 *বিল সামারি:*`,
        `• মোট বিল: *৳${Math.round(order.totalAmount || 0).toLocaleString()}*`,
      ];
      if (Number(order.paidAmount || 0) > 0) {
        lines.push(`• পরিশোধিত: *৳${Math.round(order.paidAmount).toLocaleString()}*`);
      }
      lines.push(`• অবশিষ্ট বকেয়া (Due): *৳${Math.round(order.dueAmount || 0).toLocaleString()}*`);
      if (shareUrl) {
        lines.push('', `🔗 *ইনভয়েস লিংক:*`, shareUrl);
      }
      lines.push('', `অনুগ্রহ করে বকেয়া টাকা পরিশোধ করে আমাদের কনফার্ম করুন। ধন্যবাদ — *${storeName}*`);
      return lines.join('\n');
    }

    const lines = [
      `আসসালামু আলাইকুম ${customerName}!`,
      '',
      `🧾 *অর্ডার ইনভয়েস #${orderRef}* (${order.status || 'Confirmed'})`,
    ];
    if (itemsList) lines.push(itemsList);
    lines.push('', `📊 *বিল সামারি:*`);
    if (Number(order.subtotal || 0) > 0) lines.push(`• সাবটোটাল: ৳${Math.round(order.subtotal).toLocaleString()}`);
    if (Number(order.deliveryCharge || 0) > 0) lines.push(`• ডেলিভারি চার্জ: ৳${Math.round(order.deliveryCharge).toLocaleString()}`);
    if (Number(order.discount || 0) > 0) lines.push(`• ডিসকাউন্ট: -৳${Math.round(order.discount).toLocaleString()}`);
    lines.push(`• মোট বিল: *৳${Math.round(order.totalAmount || 0).toLocaleString()}*`);
    if (Number(order.paidAmount || 0) > 0) lines.push(`• পরিশোধিত: *৳${Math.round(order.paidAmount).toLocaleString()}*`);
    if (Number(order.dueAmount || 0) > 0) {
      lines.push(`• অবশিষ্ট বকেয়া (Due): *৳${Math.round(order.dueAmount).toLocaleString()}*`);
    } else {
      lines.push(`• পেমেন্ট স্ট্যাটাস: *সম্পূর্ণ পরিশোধিত (Paid) ✅*`);
    }
    if (shareUrl) lines.push('', `🔗 *ইনভয়েস লিংক:*`, shareUrl);
    lines.push('', `ধন্যবাদ — *${storeName}*`);
    return lines.join('\n');
  };

  const buildOrderTrackingMessage = (order: any) => {
    const orderRef = order.shortId || order.orderNumber || String(order._id || '').slice(-6).toUpperCase();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const courier = order.shippingDetails?.courierName || '';
    const tracking =
      order.shippingDetails?.trackingId ||
      order.shippingDetails?.trackingCode ||
      order.shippingDetails?.consignmentId ||
      '';
    const trackLink =
      order.shippingDetails?.trackingUrl ||
      (origin && order._id ? `${origin}/track-order?id=${encodeURIComponent(order._id)}` : '');
    const invoiceLink = order.shareUrl || (order._id && origin ? `${origin}/orders/${order._id}` : '');
    const lines = [
      `আসসালামু আলাইকুম ${order.shippingAddress?.fullName || activeConv?.customerName || ''}!`,
      `আপনার অর্ডার #${orderRef} (৳${Math.round(order.totalAmount || 0).toLocaleString()}) এর বর্তমান স্ট্যাটাস: *${order.status}*।`,
    ];
    if (courier || tracking) {
      lines.push(`কুরিয়ার: ${courier || 'Courier'}${tracking ? ` | Tracking/Consignment: ${tracking}` : ''}`);
    }
    if (trackLink) lines.push(`অর্ডার ট্র্যাক করুন: ${trackLink}`);
    if (invoiceLink) lines.push(`ইনভয়েস লিংক: ${invoiceLink}`);
    lines.push(`ধন্যবাদ — *${storeName}*`);
    return lines.join('\n');
  };

  useEffect(() => {
    setFraudInfo(null);
    fetchCustomerOrders(activeConv?.customerPhone);
  }, [activeConv?.customerPhone, activeConv?._id, fetchCustomerOrders]);

  const handleGenerateAiDraft = async () => {
    if (!activeConv || generatingAi) return;
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/inbox/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeConv._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'AI draft failed');
      setReplyText(data.draft || '');
      toast.success('AI draft ready!');
    } catch (err: any) {
      toast.error(err?.message || 'AI draft failed');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleFraudCheck = async () => {
    const phone = (phoneDraft || activeConv?.customerPhone || '').trim();
    if (!phone) {
      toast.error('Enter phone number first');
      return;
    }
    setCheckingFraud(true);
    try {
      const res = await fetch(`/api/admin/courier/fraud-check?phone=${encodeURIComponent(phone)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Fraud check failed');
      setFraudInfo(data);
    } catch (err: any) {
      toast.error(err?.message || 'Fraud check failed');
    } finally {
      setCheckingFraud(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch('/api/admin/whatsapp-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_order', orderId, status }),
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.message || 'Update failed');
      toast.success(`Order updated to ${status}`);
      fetchCustomerOrders(activeConv?.customerPhone);
    } catch (err: any) {
      toast.error(err?.message || 'Status update failed');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleBookCourier = async (orderId: string) => {
    const provider = courierProviders[orderId] || 'steadfast';
    setBookingOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/book-courier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Courier booking failed');
      toast.success(`Booked with ${provider.toUpperCase()}!`);
      if (data?.trackingCode || data?.consignmentId) {
        setReplyText(`🚚 আপনার পার্সেল কুরিয়ারে বুক করা হয়েছে!\nTracking ID: ${data.trackingCode || data.consignmentId}`);
      }
      fetchCustomerOrders(activeConv?.customerPhone);
    } catch (err: any) {
      toast.error(err?.message || 'Courier booking failed');
    } finally {
      setBookingOrderId(null);
    }
  };

  const openQuickOrderModal = (existingOrder?: any) => {
    if (!activeConv) return;
    const isEdit = !!(existingOrder && existingOrder._id);
    setEditingOrder(isEdit ? existingOrder : null);
    const prevAddr = isEdit ? existingOrder.shippingAddress || {} : {};
    const preName = isEdit
      ? prevAddr.fullName || ''
      : nameDraft.trim() || (!isGenericCustomerName(activeConv.customerName) ? activeConv.customerName : '');
    const prePhone = isEdit ? prevAddr.phone || '' : (phoneDraft || activeConv.customerPhone || '').trim();
    const preEmail = isEdit ? prevAddr.email || '' : (emailDraft || activeConv.customerEmail || '').trim();
    const preAddr = isEdit ? prevAddr.street || '' : (addressDraft || activeConv.customerAddress || '').trim();
    const preNote = isEdit ? existingOrder.internalNote || '' : (notesDraft || activeConv.notes || '').trim();
    setQuickOrderName(preName || prePhone || '');
    setQuickOrderPhone(prePhone);
    setQuickOrderEmail(preEmail);
    setQuickOrderAddress(preAddr);
    setQuickOrderDelivery(isEdit ? String(existingOrder.deliveryCharge ?? 60) : '60');
    setQuickOrderDiscount(isEdit ? String(existingOrder.couponDiscountAmount ?? existingOrder.discount ?? 0) : '0');
    setQuickOrderPaymentMethod(isEdit ? existingOrder.paymentMethod || 'COD' : 'COD');
    setQuickOrderPaymentStatus(isEdit ? existingOrder.paymentStatus || 'Pending' : 'Pending');
    setQuickOrderStatus(isEdit ? existingOrder.status || 'Confirmed' : 'Confirmed');
    setQuickOrderNote(preNote);
    setQuickOrderPasteToChat(!isEdit);
    setQuickOrderItems(
      isEdit && Array.isArray(existingOrder.items)
        ? existingOrder.items.map((it: any) => ({
            product: it.product || '',
            name: it.name || 'Item',
            quantity: Number(it.quantity || 1),
            price: Number(it.price || 0),
            color: it.color || '',
            size: it.size || '',
            image: it.image || '',
          }))
        : []
    );
    setQuickOrderSearch('');
    setShowQuickOrder(true);
    if (productResults.length === 0) {
      fetch('/api/products?limit=15')
        .then((r) => r.json())
        .then((d) => setProductResults(Array.isArray(d?.products) ? d.products : Array.isArray(d) ? d : []))
        .catch(() => {});
    }
  };

  const quickOrderSubtotal = quickOrderItems.reduce(
    (sum, it) => sum + Math.max(1, Number(it.quantity || 1)) * Math.max(0, Number(it.price || 0)),
    0
  );
  const quickOrderTotal = Math.max(
    0,
    quickOrderSubtotal + Math.max(0, Number(quickOrderDelivery) || 0) - Math.max(0, Number(quickOrderDiscount) || 0)
  );

  const handleCreateQuickOrder = async () => {
    const fullName = quickOrderName.trim();
    const phone = quickOrderPhone.trim();
    const street = quickOrderAddress.trim();
    if (!fullName || !phone || !street || quickOrderItems.length === 0) {
      toast.error('Customer Name, Phone, Address, and at least one product are required');
      return;
    }
    const isEdit = !!(editingOrder && editingOrder._id);
    setCreatingOrder(true);
    try {
      const res = await fetch('/api/admin/whatsapp-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isEdit ? 'update_order' : 'create_order',
          ...(isEdit ? { orderId: editingOrder._id } : {}),
          shippingAddress: {
            fullName,
            phone,
            email: quickOrderEmail.trim() || undefined,
            street,
            city: Number(quickOrderDelivery) <= 60 ? 'Dhaka' : 'Outside Dhaka',
          },
          deliveryCharge: Math.max(0, Number(quickOrderDelivery) || 0),
          couponDiscountAmount: Math.max(0, Number(quickOrderDiscount) || 0),
          paymentMethod: quickOrderPaymentMethod,
          paymentStatus: quickOrderPaymentStatus,
          status: quickOrderStatus,
          internalNote: quickOrderNote.trim() || undefined,
          items: quickOrderItems.map((it) => ({
            product: it.product,
            name: it.name,
            quantity: Math.max(1, Number(it.quantity || 1)),
            price: Math.max(0, Number(it.price || 0)),
            color: it.color || undefined,
            size: it.size || undefined,
            image: it.image || undefined,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) throw new Error(data.message || (isEdit ? 'Order update failed' : 'Order creation failed'));
      const ordId = data.order?.shortId || data.order?.orderNumber || (data.order?._id ? String(data.order._id).slice(-6).toUpperCase() : '');
      if (quickOrderPasteToChat && data.order) {
        setReplyText(buildOrderInvoiceMessage(data.order, false));
      }
      setShowQuickOrder(false);
      setEditingOrder(null);
      setQuickOrderItems([]);
      toast.success(isEdit ? `Order #${ordId} updated!` : `Order #${ordId} created!`);
      fetchCustomerOrders(phone);
    } catch (err: any) {
      toast.error(err?.message || (isEdit ? 'Order update failed' : 'Order creation failed'));
    } finally {
      setCreatingOrder(false);
    }
  };

  // Search store products when Product Picker is open
  useEffect(() => {
    if (!showProductPicker) return;
    const timer = setTimeout(async () => {
      setLoadingProducts(true);
      try {
        const params = new URLSearchParams({ limit: '6' });
        if (productQuery.trim()) params.set('search', productQuery.trim());
        const res = await fetch(`/api/products?${params.toString()}`);
        const data = await res.json();
        setProductResults(Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : []);
      } catch {
        setProductResults([]);
      } finally {
        setLoadingProducts(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [showProductPicker, productQuery]);

  const handleAddTemplate = async () => {
    const shortcut = newTplShortcut.trim().replace(/^\/+/, '');
    const text = newTplText.trim();
    if (!shortcut || !text) {
      toast.error('Shortcut and message text are required');
      return;
    }
    const nextList = [...templates.filter((t) => t.shortcut.toLowerCase() !== shortcut.toLowerCase()), { shortcut, text }];
    setSavingTpl(true);
    try {
      const res = await fetch('/api/inbox/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quickReplies: nextList }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Save failed');
      setTemplates(data.quickReplies || nextList);
      setNewTplShortcut('');
      setNewTplText('');
      setShowAddTemplate(false);
      toast.success(`Template "/${shortcut}" saved!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save template');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (shortcut: string) => {
    const nextList = templates.filter((t) => t.shortcut !== shortcut);
    try {
      const res = await fetch('/api/inbox/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quickReplies: nextList }),
      });
      if (res.ok) {
        setTemplates(nextList.length > 0 ? nextList : DEFAULT_QUICK_REPLIES);
        toast.success(`Removed "/${shortcut}"`);
      }
    } catch {}
  };

  const handleSelectProductCard = (p: any) => {
    const displayPrice = p.salePrice && p.salePrice > 0 ? p.salePrice : p.price;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const link = p.slug ? `${origin}/product/${p.slug}` : origin;
    setReplyText(`🛍️ ${p.name}\n💰 Price: ৳${displayPrice}\n🔗 ${link}`);
    if (Array.isArray(p.images) && p.images[0]) {
      setMediaUrl(p.images[0]);
    }
    setShowProductPicker(false);
  };

  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeConv || (!replyText.trim() && !mediaUrl.trim() && !pendingFile) || sending) return;

    setSending(true);
    try {
      let res: Response;
      if (pendingFile) {
        const fd = new FormData();
        fd.append('conversationId', activeConv._id);
        fd.append('text', replyText.trim());
        if (activeConv.channel === 'fb_comment') {
          fd.append('replyMode', commentReplyMode);
        }
        fd.append('file', pendingFile);
        res = await fetch('/api/inbox/messages', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await fetch('/api/inbox/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            conversationId: activeConv._id,
            text: replyText.trim(),
            mediaUrl: mediaUrl.trim() || undefined,
            replyMode: activeConv.channel === 'fb_comment' ? commentReplyMode : undefined,
          }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || `Failed to send reply (HTTP ${res.status})`);
        return;
      }
      if (data.message) {
        setMessages((prev) =>
          prev.some((m) => m._id === data.message._id) ? prev : [...prev, data.message]
        );
      }
      if (data.conversation) {
        setActiveConv(data.conversation);
        setConversations((prev) =>
          prev.map((c) => (c._id === data.conversation._id ? data.conversation : c))
        );
      }
      setReplyText('');
      setMediaUrl('');
      setPendingFile(null);
    } catch {
      toast.error('Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const MAX_BYTES = 4 * 1024 * 1024; // 4 MB strict limit
    if (file.size > MAX_BYTES) {
      toast.error('File must be 4 MB or smaller!');
      return;
    }

    // Messenger / Instagram / WhatsApp: send directly to Meta without touching R2
    if (activeConv && ['messenger', 'instagram', 'whatsapp'].includes(activeConv.channel)) {
      setMediaUrl('');
      setPendingFile(file);
      toast.success(`Attached "${file.name}" (direct to Meta — no R2)`);
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Only JPG, PNG, WebP, or GIF images are allowed on this channel');
      return;
    }

    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/inbox/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Image upload failed');
      setPendingFile(null);
      setMediaUrl(data.url);
      toast.success('Image uploaded to R2 (chat-media/)');
    } catch (err: any) {
      toast.error(err?.message || 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleToggleVoiceRecord = async () => {
    if (isRecording) {
      try {
        mediaRecorderRef.current?.stop();
      } catch {}
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setIsRecording(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported in this browser');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime =
        MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
          ? 'audio/ogg;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const rawMime = recorder.mimeType || preferredMime || 'audio/ogg';
        const baseMime = rawMime.split(';')[0].trim();
        const ext = baseMime.includes('mp4') ? 'm4a' : baseMime.includes('webm') ? 'webm' : 'ogg';
        const blob = new Blob(recordChunksRef.current, { type: baseMime });
        if (blob.size === 0) return;
        if (blob.size > 4 * 1024 * 1024) {
          toast.error('Voice note must be 4 MB or smaller!');
          return;
        }
        const voiceFile = new File([blob], `voice-${Date.now()}.${ext}`, { type: baseMime });
        setMediaUrl('');
        setPendingFile(voiceFile);
        toast.success('Voice message ready — click Send (direct to Meta, no R2)');
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      toast.error('Microphone permission denied');
    }
  };

  const patchConversation = async (updates: Record<string, any>) => {
    if (!activeConv) return;
    setSavingMeta(true);
    try {
      const res = await fetch('/api/inbox/conversations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeConv._id, ...updates }),
      });
      const data = await res.json();
      if (res.ok && data.conversation) {
        setActiveConv(data.conversation);
        setConversations((prev) =>
          prev.map((c) => (c._id === data.conversation._id ? data.conversation : c))
        );
        toast.success('Updated');
      } else {
        toast.error(data.message || 'Update failed');
      }
    } catch {
      toast.error('Update failed');
    } finally {
      setSavingMeta(false);
    }
  };

  const toggleTag = (tag: string) => {
    if (!activeConv) return;
    const current = activeConv.tags || [];
    const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
    patchConversation({ tags: next });
  };

  const setPrimaryLabel = (label: string) => {
    if (!activeConv) return;
    if (!label) {
      patchConversation({ tags: [] });
      return;
    }
    const others = (activeConv.tags || []).filter((t) => !CUSTOMER_LABELS.includes(t));
    patchConversation({ tags: [label, ...others] });
  };

  const handleAddCustomLabel = () => {
    const val = customLabelInput.trim();
    if (!val || !activeConv) return;
    const current = activeConv.tags || [];
    if (!current.includes(val)) {
      patchConversation({ tags: [...current, val] });
    }
    setCustomLabelInput('');
  };

  const handleToggleArchive = async () => {
    if (!activeConv) return;
    const nextArchived = !activeConv.isArchived;
    setShowChatMenu(false);
    try {
      const res = await fetch('/api/inbox/conversations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: activeConv._id, isArchived: nextArchived }),
      });
      if (!res.ok) throw new Error('Failed to update archive status');
      const movedId = activeConv._id;
      setConversations((prev) => prev.filter((c) => c._id !== movedId));
      setActiveConv(null);
      setMessages([]);
      toast.success(nextArchived ? 'Chat moved to Archived folder' : 'Chat restored from Archive');
      fetchConversations();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update archive status');
    }
  };

  const handleDeleteConversation = async () => {
    if (!activeConv) return;
    const result = await Swal.fire({
      title: 'Delete Chat History?',
      text: `This will permanently delete "${activeConv.customerName}" chat messages and uploaded chat images.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Yes, delete',
    });
    if (!result.isConfirmed) return;

    try {
      const res = await fetch(
        `/api/inbox/conversations?conversationId=${encodeURIComponent(activeConv._id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Delete failed');
      const deletedId = activeConv._id;
      setConversations((prev) => prev.filter((c) => c._id !== deletedId));
      setActiveConv(null);
      setMessages([]);
      toast.success('Chat history deleted!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete chat');
    }
  };

  const [togglingOnline, setTogglingOnline] = useState(false);

  const handleToggleSupportOnline = async () => {
    const nextOnline = !(config?.supportOnline !== false);
    setTogglingOnline(true);
    try {
      const res = await fetch('/api/inbox/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supportOnline: nextOnline }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      setConfig((prev: any) => ({ ...(prev || {}), supportOnline: nextOnline }));
      toast.success(nextOnline ? 'Customer Support is now Online' : 'Customer Support is now Offline');
    } catch {
      toast.error('Failed to update online status');
    } finally {
      setTogglingOnline(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 h-[calc(100dvh-3.75rem)] lg:h-[calc(100vh-4.25rem)] min-h-[460px]">
      {/* Top Bar (hidden on mobile when a chat is open for full-screen native chat feel) */}
      <div className={`${activeConv ? 'hidden lg:flex' : 'flex'} flex-wrap items-center justify-between gap-1.5`}>
        <h1 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-1.5 min-w-0">
          <MessageSquare className="h-4 w-4 text-primary shrink-0" />
          Unified Inbox
        </h1>
        <div className="flex flex-wrap items-center gap-1">
          <Badge variant="outline" className="gap-1 text-[11px] h-7 px-2 font-medium">
            {pusherConnected ? (
              <>
                <Wifi className="h-3 w-3 text-primary" /> Live
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 text-muted-foreground" /> Manual
              </>
            )}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleSupportOnline}
            disabled={togglingOnline}
            className="h-7 px-2 gap-1 text-[11px]"
            title="Toggle Customer Support Online/Offline indicator on storefront"
          >
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: config?.supportOnline !== false ? '#22c55e' : '#ef4444' }}
            />
            {config?.supportOnline !== false ? 'Online' : 'Offline'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSoundEnabled((v) => !v)}
            className="h-7 px-2 gap-1 text-[11px]"
            title={soundEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
          >
            {soundEnabled ? <Volume2 className="h-3 w-3 text-primary" /> : <VolumeX className="h-3 w-3 text-muted-foreground" />}
            <span className="hidden sm:inline">{soundEnabled ? 'Sound' : 'Muted'}</span>
          </Button>
          {notifPerm === 'default' && (
            <Button variant="outline" size="sm" onClick={requestDesktopNotifications} className="h-7 px-2 gap-1 text-[11px] border-primary/40 text-primary">
              Alerts
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={fetchConversations} disabled={loadingList} className="h-7 px-2 gap-1 text-[11px]" title="Refresh">
            <RefreshCw className={`h-3 w-3 ${loadingList ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Main 3-Column Inbox Shell */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-border bg-card overflow-hidden">
        {/* Meta Business Suite Style Top Channel Tabs */}
        <div className={`${activeConv ? 'hidden lg:flex' : 'flex'} items-center gap-1 px-2 py-1 border-b border-border bg-muted/20 overflow-x-auto shrink-0`}>
          {(
            [
              { id: 'all', label: 'All messages', count: counts.all },
              { id: 'unread', label: 'Unread', count: counts.unread },
              ...(config?.websiteLiveChat ? [{ id: 'website' as ChannelFilter, label: 'Website', count: counts.website }] : []),
              ...(config?.messenger ? [{ id: 'messenger' as ChannelFilter, label: 'Messenger', count: counts.messenger }] : []),
              ...(config?.fbCommentAutoReply ? [{ id: 'fb_comment' as ChannelFilter, label: 'Facebook comments', count: counts.fb_comment || 0 }] : []),
              ...(config?.instagram ? [{ id: 'instagram' as ChannelFilter, label: 'Instagram', count: counts.instagram }] : []),
              ...(config?.whatsapp ? [{ id: 'whatsapp' as ChannelFilter, label: 'WhatsApp', count: counts.whatsapp }] : []),
              { id: 'archived', label: 'Archived', count: counts.archived || 0 },
            ] as { id: ChannelFilter; label: string; count: number }[]
          ).map((tab) => {
            const isActive = channelFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChannelFilter(tab.id)}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : tab.count > 0
                      ? 'bg-primary/15 text-primary'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left: Conversation List */}
        <div className={`lg:col-span-3 border-r border-border flex flex-col min-h-0 ${activeConv ? 'hidden lg:flex' : 'flex'}`}>
          <div className="p-3 border-b border-border space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onFocus={() => setShowSearchSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSearchSuggestions(false), 180)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowSearchSuggestions(true);
                }}
                placeholder="Search name, phone, email, message..."
                className="pl-8 pr-7 h-8 text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setShowSearchSuggestions(false);
                  }}
                  className="absolute right-2 top-2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {showSearchSuggestions && search.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-9 z-40 max-h-60 overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-xl divide-y divide-border/60">
                  {conversations.length === 0 ? (
                    <div className="p-2.5 text-[11px] text-muted-foreground text-center">
                      {loadingList ? 'Searching...' : 'No matching conversations'}
                    </div>
                  ) : (
                    conversations.slice(0, 8).map((c) => (
                      <button
                        key={`sug-${c._id}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          openConversation(c);
                        }}
                        className="w-full text-left px-2.5 py-2 hover:bg-muted/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold truncate">{getConversationDisplayName(c)}</span>
                          <ChannelBadge channel={c.channel} />
                        </div>
                        {(c.customerPhone || c.customerEmail) && (
                          <p className="text-[10px] text-muted-foreground truncate">
                            {[c.customerPhone, c.customerEmail].filter(Boolean).join(' • ')}
                          </p>
                        )}
                        <p className="text-[10px] text-muted-foreground truncate mt-0.5">{c.lastMessageText || '—'}</p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
            <select
              value={labelFilter}
              onChange={(e) => setLabelFilter(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:border-primary"
            >
              <option value="all">All Labels</option>
              {CUSTOMER_LABELS.map((lbl) => (
                <option key={lbl} value={lbl}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border/60">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1 text-primary" />
                Loading chats...
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No conversations yet.
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = activeConv?._id === conv._id;
                return (
                  <button
                    key={conv._id}
                    type="button"
                    onClick={() => openConversation(conv)}
                    className={`w-full text-left p-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-primary/10' : 'hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-foreground truncate">{getConversationDisplayName(conv)}</span>
                      {conv.unreadCount > 0 && (
                        <Badge className="bg-primary text-primary-foreground text-[10px] h-4 px-1.5">
                          {conv.unreadCount}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <ChannelBadge channel={conv.channel} />
                      <span className="text-[10px] text-muted-foreground ml-auto">
                        {new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-1">
                      {conv.lastMessageSender === 'ai' ? 'AI: ' : conv.lastMessageSender === 'admin' ? 'You: ' : ''}
                      {conv.lastMessageText || '—'}
                    </p>
                    {Array.isArray(conv.tags) && conv.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {conv.tags.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-primary/15 text-primary"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Center: Active Chat Thread */}
        <div className={`lg:col-span-6 flex flex-col min-h-0 ${activeConv && !showMobileDetails ? 'flex' : 'hidden lg:flex'}`}>
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
              <MessageSquare className="h-10 w-10 mb-2 opacity-30" />
              <p className="text-sm font-semibold text-foreground">Select a conversation</p>
              <p className="text-xs mt-1 max-w-xs">
                Incoming Website, Messenger, Instagram, and WhatsApp messages appear here in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-2.5 sm:p-3 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-muted/20">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowMobileDetails(false);
                      setActiveConv(null);
                    }}
                    className="lg:hidden h-7 px-1.5 text-xs shrink-0"
                  >
                    ←
                  </Button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs sm:text-sm truncate">{getConversationDisplayName(activeConv)}</span>
                      <ChannelBadge channel={activeConv.channel} />
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate">
                      {[activeConv.customerPhone, activeConv.customerEmail].filter(Boolean).join(' • ') || activeConv.externalId}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowMobileDetails(true)}
                    className="lg:hidden h-7 px-2 text-[11px] gap-1 shrink-0"
                  >
                    <User className="h-3 w-3" /> Details
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={(activeConv.tags || []).find((t) => CUSTOMER_LABELS.includes(t)) || ''}
                    onChange={(e) => setPrimaryLabel(e.target.value)}
                    className="h-7 rounded-md border border-input bg-background px-2 text-[11px] font-semibold text-foreground outline-none focus:border-primary cursor-pointer"
                    title="Set Customer Label"
                  >
                    <option value="">No Label</option>
                    {CUSTOMER_LABELS.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                  {config?.aiAutoReply && (
                    <Button
                      variant={activeConv.aiPaused ? 'outline' : 'default'}
                      size="sm"
                      onClick={() => patchConversation({ aiPaused: !activeConv.aiPaused })}
                      className="h-7 text-[11px] gap-1"
                    >
                      {activeConv.aiPaused ? (
                        <>
                          <PlayCircle className="h-3.5 w-3.5" /> Resume AI
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" /> AI Active
                        </>
                      )}
                    </Button>
                  )}
                  <Button
                    variant={activeConv.status === 'resolved' ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() =>
                      patchConversation({
                        status: activeConv.status === 'resolved' ? 'open' : 'resolved',
                      })
                    }
                    className="h-7 text-[11px] gap-1"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeConv.status === 'resolved' ? 'Reopen' : 'Resolve'}
                  </Button>
                  <div className="relative">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setShowChatMenu((v) => !v)}
                      className="h-7 w-7"
                      title="More actions"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </Button>
                    {showChatMenu && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setShowChatMenu(false)} />
                        <div className="absolute right-0 top-8 z-40 w-40 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg py-1">
                          <button
                            type="button"
                            onClick={handleToggleArchive}
                            className="w-full px-3 py-1.5 text-left text-xs font-medium hover:bg-muted flex items-center gap-2 cursor-pointer"
                          >
                            {activeConv.isArchived ? (
                              <>
                                <ArchiveRestore className="h-3.5 w-3.5 text-primary" /> Unarchive
                              </>
                            ) : (
                              <>
                                <Archive className="h-3.5 w-3.5 text-muted-foreground" /> Archive
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowChatMenu(false);
                              handleDeleteConversation();
                            }}
                            className="w-full px-3 py-1.5 text-left text-xs font-medium text-destructive hover:bg-destructive/10 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-background/50">
                {activeConv.channel === 'fb_comment' && (
                  <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
                    <div className="px-3 py-2 bg-muted/40 border-b border-border/60 flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-foreground">Facebook Post / Ad</span>
                      {(activeConv.postUrl || activeConv.postId) && (
                        <a
                          href={activeConv.postUrl || `https://www.facebook.com/${activeConv.postId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-primary hover:underline font-semibold"
                        >
                          View on Facebook ↗
                        </a>
                      )}
                    </div>
                    <div className="p-2.5 flex items-start gap-2.5">
                      {activeConv.postImage && (
                        <a
                          href={activeConv.postUrl || activeConv.postImage}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 block"
                        >
                          <Image
                            src={activeConv.postImage}
                            alt="Facebook Post"
                            width={96}
                            height={96}
                            unoptimized
                            className="h-20 w-20 sm:h-24 sm:w-24 rounded-lg object-cover border border-border"
                          />
                        </a>
                      )}
                      <div className="min-w-0 flex-1 text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap break-words">
                        {activeConv.postMessage ? (
                          <>
                            <p className={expandPost ? '' : 'line-clamp-3'}>{activeConv.postMessage}</p>
                            {activeConv.postMessage.length > 140 && (
                              <button
                                type="button"
                                onClick={() => setExpandPost((v) => !v)}
                                className="text-primary hover:underline font-semibold mt-0.5 cursor-pointer"
                              >
                                {expandPost ? 'Show less' : 'See more'}
                              </button>
                            )}
                          </>
                        ) : (
                          <p className="text-muted-foreground italic">Post preview will appear on next comment.</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                {loadingMsgs ? (
                  <div className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" />
                  </div>
                ) : (
                  messages.map((m) => {
                    const isOutbound = m.sender === 'admin' || m.sender === 'ai';
                    const commentActionId =
                      activeConv.channel === 'fb_comment' && m.sender === 'customer'
                        ? m.externalMessageId || activeConv.commentId
                        : undefined;
                    const cState = commentActionId ? commentStates[commentActionId] : undefined;
                    const isCommentDeleted =
                      cState?.deleted || (typeof m.text === 'string' && m.text.includes('[Deleted from Facebook]'));
                    return (
                      <div key={m._id} className={`flex flex-col ${isOutbound ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs space-y-1 whitespace-pre-wrap break-words ${
                            isOutbound
                              ? 'bg-primary text-primary-foreground rounded-tr-sm'
                              : 'bg-muted text-foreground rounded-tl-sm'
                          }`}
                        >
                          {m.sender === 'ai' && (
                            <div className="flex items-center gap-1 text-[10px] font-bold opacity-85">
                              <Bot className="h-3 w-3" /> {m.senderName || 'AI Auto-Reply'}
                            </div>
                          )}
                          {m.sender === 'admin' && activeConv.channel === 'fb_comment' && m.senderName && (
                            <div className="text-[10px] font-bold opacity-85">
                              {m.senderName}
                            </div>
                          )}
                          {m.mediaUrl && (
                            !m.mediaType || m.mediaType === 'image' ? (
                              <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="block">
                                <Image
                                  src={m.mediaUrl}
                                  alt="Chat attachment"
                                  width={220}
                                  height={220}
                                  unoptimized
                                  className="rounded-lg max-h-48 w-auto object-cover border border-border/30"
                                />
                              </a>
                            ) : m.mediaType === 'audio' ? (
                              <audio controls preload="metadata" src={m.mediaUrl} className="max-w-[230px] h-9" />
                            ) : m.mediaType === 'video' ? (
                              <video
                                controls
                                preload="metadata"
                                src={m.mediaUrl}
                                className="rounded-lg max-h-52 max-w-[240px] border border-border/30"
                              />
                            ) : (
                              <a
                                href={m.mediaUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border/40 bg-background/20 px-2.5 py-1.5 text-[11px] font-semibold underline"
                              >
                                📎 Open File ↗
                              </a>
                            )
                          )}
                          {m.text && <div>{m.text}</div>}
                          <div className="text-[9px] opacity-70 text-right">
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                        {commentActionId && !isCommentDeleted && (
                          <div className="flex items-center gap-3 mt-1 px-1 text-[11px] font-semibold text-muted-foreground">
                            <button
                              type="button"
                              disabled={cState?.busy}
                              onClick={() => handleCommentAction(commentActionId, cState?.liked ? 'unlike' : 'like', m._id)}
                              className={`inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                                cState?.liked ? 'text-primary' : 'hover:text-foreground'
                              }`}
                            >
                              <ThumbsUp className={`h-3 w-3 ${cState?.liked ? 'fill-current' : ''}`} />
                              {cState?.liked ? 'Liked' : 'Like'}
                            </button>
                            <button
                              type="button"
                              disabled={cState?.busy}
                              onClick={() => handleCommentAction(commentActionId, cState?.hidden ? 'unhide' : 'hide', m._id)}
                              className={`inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                                cState?.hidden ? 'text-primary' : 'hover:text-foreground'
                              }`}
                            >
                              {cState?.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                              {cState?.hidden ? 'Unhide' : 'Hide'}
                            </button>
                            <button
                              type="button"
                              disabled={cState?.busy}
                              onClick={() => handleCommentAction(commentActionId, 'delete', m._id)}
                              className="inline-flex items-center gap-1 text-destructive/80 hover:text-destructive transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick Replies + Composer */}
              <div className="p-2.5 border-t border-border bg-card space-y-2">
                {activeConv.channel === 'fb_comment' && (
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="text-muted-foreground font-semibold">Reply as:</span>
                    <button
                      type="button"
                      onClick={() => setCommentReplyMode('public')}
                      className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                        commentReplyMode === 'public'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setCommentReplyMode('private')}
                      className={`px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer ${
                        commentReplyMode === 'private'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      DM
                    </button>
                  </div>
                )}
                <div className="flex flex-nowrap overflow-x-auto pb-1 gap-1 sm:flex-wrap sm:overflow-visible sm:pb-0 items-center">
                  {templates.map((qr) => (
                    <span
                      key={qr.shortcut}
                      className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 hover:bg-muted text-[10px] pl-2 pr-1 py-0.5 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => setReplyText(qr.text)}
                        className="cursor-pointer font-medium"
                        title={qr.text}
                      >
                        /{qr.shortcut}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(qr.shortcut)}
                        className="hover:text-destructive cursor-pointer p-0.5"
                        title={`Delete /${qr.shortcut}`}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowAddTemplate((v) => !v)}
                    className="shrink-0 whitespace-nowrap inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full border border-dashed border-primary/50 text-primary hover:bg-primary/10 font-semibold cursor-pointer"
                  >
                    <Plus className="h-2.5 w-2.5" /> Template
                  </button>
                </div>
                {showAddTemplate && (
                  <div className="rounded-lg border border-border bg-background p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={newTplShortcut}
                        onChange={(e) => setNewTplShortcut(e.target.value)}
                        placeholder="Shortcut (e.g. bkash)"
                        className="h-7 text-xs w-36"
                      />
                      <Input
                        value={newTplText}
                        onChange={(e) => setNewTplText(e.target.value)}
                        placeholder="Template message text..."
                        className="h-7 text-xs flex-1"
                      />
                      <Button type="button" size="sm" disabled={savingTpl} onClick={handleAddTemplate} className="h-7 text-xs px-2.5">
                        {savingTpl ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Save'}
                      </Button>
                    </div>
                  </div>
                )}
                {showProductPicker && (
                  <div className="rounded-lg border border-border bg-background p-2 space-y-2 shadow-sm">
                    <div className="flex items-center gap-2">
                      <Input
                        value={productQuery}
                        onChange={(e) => setProductQuery(e.target.value)}
                        placeholder="Search store products to send..."
                        className="h-7 text-xs flex-1"
                        autoFocus
                      />
                      <Button type="button" variant="ghost" size="icon" onClick={() => setShowProductPicker(false)} className="h-7 w-7">
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="max-h-40 overflow-y-auto divide-y divide-border/50">
                      {loadingProducts ? (
                        <div className="py-3 text-center text-xs text-muted-foreground">Searching...</div>
                      ) : productResults.length === 0 ? (
                        <div className="py-3 text-center text-xs text-muted-foreground">No products found</div>
                      ) : (
                        productResults.map((p) => (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() => handleSelectProductCard(p)}
                            className="w-full flex items-center gap-2 p-1.5 hover:bg-muted/60 text-left transition-colors cursor-pointer"
                          >
                            {p.images?.[0] && (
                              <Image src={p.images[0]} alt={p.name} width={32} height={32} unoptimized className="h-8 w-8 rounded object-cover shrink-0 border border-border" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{p.name}</p>
                              <p className="text-[10px] text-primary font-bold">
                                ৳{p.salePrice && p.salePrice > 0 ? p.salePrice : p.price}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
                {mediaUrl && (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-1.5">
                    <Image
                      src={mediaUrl}
                      alt="Upload preview"
                      width={40}
                      height={40}
                      unoptimized
                      className="h-10 w-10 rounded object-cover border border-border"
                    />
                    <span className="text-[11px] text-muted-foreground truncate flex-1">Ready to send</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setMediaUrl('')}
                      className="h-6 w-6 shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
                {pendingFile && (
                  <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 p-1.5">
                    <span className="text-xs font-bold text-primary shrink-0">📎</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-foreground truncate">{pendingFile.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {(pendingFile.size / (1024 * 1024) >= 1
                          ? `${(pendingFile.size / (1024 * 1024)).toFixed(2)} MB`
                          : `${Math.max(1, Math.round(pendingFile.size / 1024))} KB`)} • Direct to Meta (No R2)
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setPendingFile(null)}
                      className="h-6 w-6 shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
                <form onSubmit={handleSendReply} className="flex flex-wrap sm:flex-nowrap items-center gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={
                      activeConv && ['messenger', 'instagram', 'whatsapp'].includes(activeConv.channel)
                        ? 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip,.rar,.mp3,.wav,.ogg,.mp4,.mov'
                        : 'image/jpeg,image/png,image/webp,image/gif'
                    }
                    onChange={handleImageFileSelect}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={uploadingImage || sending}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 w-7 p-0 shrink-0 text-muted-foreground hover:text-foreground"
                    title={
                      activeConv && ['messenger', 'instagram', 'whatsapp'].includes(activeConv.channel)
                        ? 'Attach file or image (max 4 MB — direct to Meta, no R2)'
                        : 'Attach image (max 4 MB)'
                    }
                  >
                    {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                  </Button>
                  {activeConv && ['messenger', 'instagram', 'whatsapp'].includes(activeConv.channel) && (
                    <Button
                      type="button"
                      variant={isRecording ? 'destructive' : 'ghost'}
                      size={isRecording ? 'sm' : 'icon'}
                      disabled={sending}
                      onClick={handleToggleVoiceRecord}
                      className={`h-7 shrink-0 ${isRecording ? 'px-1.5 gap-1 text-[11px] animate-pulse' : 'w-7 p-0 text-muted-foreground hover:text-foreground'}`}
                      title={isRecording ? 'Stop Recording Voice Note' : 'Record Voice Note (Direct to Meta, No R2)'}
                    >
                      {isRecording ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          {Math.floor(recordSeconds / 60)}:{String(recordSeconds % 60).padStart(2, '0')}
                        </>
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant={showProductPicker ? 'default' : 'ghost'}
                    size="icon"
                    onClick={() => setShowProductPicker((v) => !v)}
                    className={`h-7 w-7 p-0 shrink-0 ${showProductPicker ? '' : 'text-muted-foreground hover:text-foreground'}`}
                    title="Send Product Card"
                  >
                    <Package className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={generatingAi || sending}
                    onClick={handleGenerateAiDraft}
                    className="h-7 px-1.5 gap-0.5 text-[11px] font-bold shrink-0 text-primary hover:text-primary"
                    title="Generate 1-Click AI Reply Draft"
                  >
                    {generatingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-primary" />}
                    AI
                  </Button>
                  <Input
                    value={replyText}
                    onChange={(e) => {
                      setReplyText(e.target.value);
                      if (e.target.value.trim()) notifyAdminTyping(activeConv);
                    }}
                    placeholder={`Reply via ${activeConv.channel}...`}
                    className="order-first w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 h-8 text-xs"
                    disabled={sending}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={sending || (!replyText.trim() && !mediaUrl.trim() && !pendingFile)}
                    className="ml-auto sm:ml-0 h-8 w-8 p-0 shrink-0"
                    title="Send"
                    aria-label="Send"
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              </div>
            </>
          )}
        </div>

        {/* Right: Customer Context & Quick Actions (also accessible on mobile via Details button) */}
        <div className={`${activeConv && showMobileDetails ? 'flex' : 'hidden lg:flex'} lg:col-span-3 border-l border-border flex-col p-3 space-y-4 overflow-y-auto bg-muted/10`}>
          {activeConv && (
            <div className="lg:hidden flex items-center justify-between pb-2 border-b border-border">
              <Button variant="ghost" size="sm" onClick={() => setShowMobileDetails(false)} className="h-7 px-2 text-xs">
                ← Back to Chat
              </Button>
              <span className="text-xs font-bold text-foreground">Customer Details</span>
            </div>
          )}
          {!activeConv ? (
            <div className="text-xs text-muted-foreground text-center mt-10">
              Customer details &amp; order tools appear here.
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Customer Details</p>
                <p className="text-sm font-bold text-foreground truncate">{getConversationDisplayName(activeConv)}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" /> Channel: <span className="capitalize font-medium text-foreground">{activeConv.channel}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <User className="h-3 w-3" /> Customer Name
                </label>
                <Input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Enter customer name..."
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3 w-3" /> Business Name
                </label>
                <Input
                  value={businessNameDraft}
                  onChange={(e) => setBusinessNameDraft(e.target.value)}
                  placeholder="Optional business name..."
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                    <Phone className="h-3 w-3" /> Phone Number
                  </label>
                  <button
                    type="button"
                    disabled={checkingFraud}
                    onClick={handleFraudCheck}
                    className="text-[10px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <ShieldAlert className="h-3 w-3" /> {checkingFraud ? 'Checking...' : 'Fraud Check'}
                  </button>
                </div>
                <Input
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="h-8 text-xs"
                />
                {fraudInfo && (
                  <div className="rounded-md border border-border bg-background px-2 py-1 text-[10px] flex items-center justify-between">
                    <span className="text-muted-foreground">Courier Ratio:</span>
                    <span className="font-bold text-primary">
                      {fraudInfo?.data?.summary?.success_ratio ?? fraudInfo?.courierData?.summary?.success_ratio ?? fraudInfo?.summary?.success_ratio ?? fraudInfo?.successRate ?? fraudInfo?.ratio ?? 'Checked'}%
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Email Address
                </label>
                <Input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="customer@email.com"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> Address
                </label>
                <Input
                  value={addressDraft}
                  onChange={(e) => setAddressDraft(e.target.value)}
                  placeholder="Enter delivery address..."
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Tag className="h-3 w-3" /> Tags
                </label>
                <div className="flex flex-wrap gap-1">
                  {SUGGESTED_TAGS.map((tag) => {
                    const active = (activeConv.tags || []).includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`text-[10px] px-2 py-1 rounded-md border font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background text-muted-foreground border-border hover:text-foreground'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1 pt-1">
                  <Input
                    value={customLabelInput}
                    onChange={(e) => setCustomLabelInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomLabel())}
                    placeholder="Custom label..."
                    className="h-7 text-[11px]"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={handleAddCustomLabel} className="h-7 px-2 text-[11px]">
                    Add
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-muted-foreground">Internal Notes</label>
                <textarea
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  rows={3}
                  placeholder="Add notes about this customer..."
                  className="w-full rounded-lg border border-input bg-background p-2 text-xs text-foreground outline-none focus:border-primary"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={savingMeta}
                  onClick={() =>
                    patchConversation({
                      customerName: nameDraft.trim(),
                      businessName: businessNameDraft.trim(),
                      customerPhone: phoneDraft,
                      customerEmail: emailDraft.trim(),
                      customerAddress: addressDraft.trim(),
                      notes: notesDraft,
                    })
                  }
                  className="w-full h-8 text-xs gap-1.5"
                >
                  {savingMeta ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Details
                </Button>
              </div>

              {/* Quick Order + Customer Order History (Extension-level actions) */}
              <div className="pt-2 border-t border-border space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Order History</p>
                  {customerOrderStats.cancelledCount > 0 && (
                    <Badge variant="destructive" className="text-[9px] h-4 px-1.5">
                      {customerOrderStats.cancelledCount} Cancelled
                    </Badge>
                  )}
                </div>

                {customerOrderStats.totalOrders > 0 && (
                  <div className="grid grid-cols-4 gap-1 text-center">
                    <div className="rounded-md border border-border bg-background py-1 px-0.5">
                      <div className="text-[9px] text-muted-foreground">Orders</div>
                      <div className="text-[11px] font-bold text-foreground">{customerOrderStats.totalOrders}</div>
                    </div>
                    <div className="rounded-md border border-border bg-background py-1 px-0.5">
                      <div className="text-[9px] text-muted-foreground">Value</div>
                      <div className="text-[11px] font-bold text-foreground">৳{Math.round(customerOrderStats.totalSpent)}</div>
                    </div>
                    <div className="rounded-md border border-border bg-background py-1 px-0.5">
                      <div className="text-[9px] text-muted-foreground">Paid</div>
                      <div className="text-[11px] font-bold text-primary">৳{Math.round(customerOrderStats.totalPaid)}</div>
                    </div>
                    <div className="rounded-md border border-border bg-background py-1 px-0.5">
                      <div className="text-[9px] text-muted-foreground">Due</div>
                      <div className={`text-[11px] font-bold ${customerOrderStats.totalDue > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                        ৳{Math.round(customerOrderStats.totalDue)}
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openQuickOrderModal()}
                  className="w-full h-7 text-xs gap-1 font-semibold border-primary/40 text-primary hover:bg-primary/10"
                >
                  <Plus className="h-3.5 w-3.5" /> Create Manual Order
                </Button>

                {showQuickOrder && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
                    <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card text-card-foreground shadow-2xl">
                      <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-border bg-card">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <ShoppingBag className="h-4 w-4 text-primary" />
                          {editingOrder
                            ? `Edit Order #${editingOrder.shortId || String(editingOrder._id).slice(-6).toUpperCase()}`
                            : 'Create Manual Order from Chat'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowQuickOrder(false)}
                          className="p-1 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="p-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Customer Name *</label>
                            <Input value={quickOrderName} onChange={(e) => setQuickOrderName(e.target.value)} placeholder="Customer full name" className="h-8 text-xs" />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Phone Number *</label>
                            <Input value={quickOrderPhone} onChange={(e) => setQuickOrderPhone(e.target.value)} placeholder="017XXXXXXXX" className="h-8 text-xs" />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Email (Optional)</label>
                            <Input type="email" value={quickOrderEmail} onChange={(e) => setQuickOrderEmail(e.target.value)} placeholder="customer@email.com" className="h-8 text-xs" />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Full Delivery Address *</label>
                            <Input value={quickOrderAddress} onChange={(e) => setQuickOrderAddress(e.target.value)} placeholder="House, Road, Area, District..." className="h-8 text-xs" />
                          </div>
                        </div>

                        {/* Product Search & Multi-Item Cart */}
                        <div className="space-y-2 pt-2 border-t border-border">
                          <label className="text-xs font-bold text-foreground">Add Products *</label>
                          <div className="flex items-center gap-2">
                            <Input
                              value={quickOrderSearch}
                              onChange={(e) => {
                                const q = e.target.value;
                                setQuickOrderSearch(q);
                                fetch(`/api/products?limit=12&search=${encodeURIComponent(q)}`)
                                  .then((r) => r.json())
                                  .then((d) => setProductResults(Array.isArray(d?.products) ? d.products : Array.isArray(d) ? d : []))
                                  .catch(() => {});
                              }}
                              placeholder="Search product by name or SKU..."
                              className="h-8 text-xs flex-1"
                            />
                          </div>
                          <div className="max-h-36 overflow-y-auto rounded-lg border border-border divide-y divide-border/60 bg-background">
                            {productResults.slice(0, 10).map((p: any) => {
                              const unitPrice = p.salePrice && p.salePrice > 0 ? p.salePrice : p.price;
                              const firstVar = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
                              return (
                                <div key={p._id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-semibold truncate">{p.name}</p>
                                    <p className="text-[10px] text-muted-foreground">৳{unitPrice} • Stock: {p.stock ?? 0}</p>
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setQuickOrderItems((prev) => [
                                        ...prev,
                                        {
                                          product: p._id,
                                          name: p.name,
                                          quantity: 1,
                                          price: Number(firstVar?.price || unitPrice || 0),
                                          color: firstVar?.color || '',
                                          size: firstVar?.size || '',
                                          image: p.images?.[0] || '',
                                        },
                                      ])
                                    }
                                    className="h-6 px-2 text-[10px] shrink-0"
                                  >
                                    + Add
                                  </Button>
                                </div>
                              );
                            })}
                          </div>

                          {quickOrderItems.length > 0 && (
                            <div className="space-y-1.5 pt-1">
                              {quickOrderItems.map((it, idx) => (
                                <div key={`${it.product}-${idx}`} className="grid grid-cols-12 gap-1.5 items-center rounded-lg border border-border bg-muted/20 p-1.5">
                                  <div className="col-span-5 min-w-0">
                                    <p className="text-[11px] font-semibold truncate">{it.name}</p>
                                    <div className="flex gap-1 mt-0.5">
                                      <Input
                                        value={it.color || ''}
                                        onChange={(e) =>
                                          setQuickOrderItems((prev) => prev.map((row, i) => (i === idx ? { ...row, color: e.target.value } : row)))
                                        }
                                        placeholder="Color"
                                        className="h-6 text-[10px] px-1.5"
                                      />
                                      <Input
                                        value={it.size || ''}
                                        onChange={(e) =>
                                          setQuickOrderItems((prev) => prev.map((row, i) => (i === idx ? { ...row, size: e.target.value } : row)))
                                        }
                                        placeholder="Size"
                                        className="h-6 text-[10px] px-1.5"
                                      />
                                    </div>
                                  </div>
                                  <Input
                                    type="number"
                                    min={1}
                                    value={it.quantity}
                                    onChange={(e) =>
                                      setQuickOrderItems((prev) => prev.map((row, i) => (i === idx ? { ...row, quantity: Number(e.target.value) || 1 } : row)))
                                    }
                                    placeholder="Qty"
                                    className="col-span-2 h-7 text-xs"
                                  />
                                  <Input
                                    type="number"
                                    min={0}
                                    value={it.price}
                                    onChange={(e) =>
                                      setQuickOrderItems((prev) => prev.map((row, i) => (i === idx ? { ...row, price: Number(e.target.value) || 0 } : row)))
                                    }
                                    placeholder="Price"
                                    className="col-span-4 h-7 text-xs"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setQuickOrderItems((prev) => prev.filter((_, i) => i !== idx))}
                                    className="col-span-1 h-7 w-7 text-destructive hover:bg-destructive/10"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-border">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Delivery (৳)</label>
                            <Input type="number" min={0} value={quickOrderDelivery} onChange={(e) => setQuickOrderDelivery(e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Discount (৳)</label>
                            <Input type="number" min={0} value={quickOrderDiscount} onChange={(e) => setQuickOrderDiscount(e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Pay Method</label>
                            <select
                              value={quickOrderPaymentMethod}
                              onChange={(e) => setQuickOrderPaymentMethod(e.target.value)}
                              className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="COD">COD</option>
                              <option value="bKash">bKash</option>
                              <option value="Nagad">Nagad</option>
                              <option value="Rocket">Rocket</option>
                              <option value="Bank">Bank</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Pay Status</label>
                            <select
                              value={quickOrderPaymentStatus}
                              onChange={(e) => setQuickOrderPaymentStatus(e.target.value)}
                              className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Paid">Paid</option>
                              <option value="Failed">Failed</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-muted-foreground">Order Status</label>
                            <select
                              value={quickOrderStatus}
                              onChange={(e) => setQuickOrderStatus(e.target.value)}
                              className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="Order Placed">Order Placed</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Paid">Paid</option>
                              <option value="Ready for Delivery">Ready for Delivery</option>
                              <option value="Released for Delivery">Released for Delivery</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">Internal Note</label>
                          <textarea
                            value={quickOrderNote}
                            onChange={(e) => setQuickOrderNote(e.target.value)}
                            rows={2}
                            placeholder="Optional order note..."
                            className="w-full rounded-lg border border-input bg-background p-2 text-xs outline-none focus:border-primary"
                          />
                        </div>

                        <div className="rounded-xl border border-border bg-muted/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                          <span>Subtotal: ৳{quickOrderSubtotal}</span>
                          <span>Delivery: ৳{Number(quickOrderDelivery) || 0}</span>
                          <span className="text-primary">Grand Total: ৳{quickOrderTotal}</span>
                        </div>

                        <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={quickOrderPasteToChat}
                            onChange={(e) => setQuickOrderPasteToChat(e.target.checked)}
                            className="h-3.5 w-3.5 accent-primary"
                          />
                          <span>Save করেই Order Summary ও Link চ্যাটে পেস্ট করো</span>
                        </label>
                      </div>
                      <div className="sticky bottom-0 flex items-center justify-end gap-2 px-5 py-3 border-t border-border bg-card">
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowQuickOrder(false)}>
                          Cancel
                        </Button>
                        <Button type="button" size="sm" disabled={creatingOrder} onClick={handleCreateQuickOrder} className="gap-1.5 font-bold">
                          {creatingOrder ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                          {editingOrder ? 'Update Order' : 'Place Order'}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {loadingOrders ? (
                  <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <Loader2 className="h-3 w-3 animate-spin" /> Checking orders...
                  </div>
                ) : customerOrders.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    {activeConv.customerPhone ? 'No previous orders found.' : 'Save phone number to check order history.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {customerOrders.map((o) => {
                      const ordCode = o.shortId || o.orderNumber || String(o._id).slice(-6).toUpperCase();
                      const shareUrl = o.shareUrl || (typeof window !== 'undefined' ? `${window.location.origin}/orders/${o._id}` : '');
                      const tracking =
                        o.shippingDetails?.trackingId ||
                        o.shippingDetails?.trackingCode ||
                        o.shippingDetails?.consignmentId ||
                        '';
                      const hasDue = Number(o.dueAmount || 0) > 0 && o.status !== 'Cancelled';
                      return (
                        <div key={o._id} className="rounded-lg border border-border bg-background p-2 text-[11px] space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <a
                                href={shareUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono font-bold text-primary hover:underline truncate"
                              >
                                #{ordCode} ↗
                              </a>
                              <span className="text-[9px] text-muted-foreground shrink-0">
                                {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ''}
                              </span>
                            </div>
                            {o.status === 'Cancelled' ? (
                              <Badge variant="destructive" className="text-[9px] h-4 px-1">Cancelled</Badge>
                            ) : hasDue ? (
                              <Badge variant="destructive" className="text-[9px] h-4 px-1">Due ৳{Math.round(o.dueAmount)}</Badge>
                            ) : (
                              <Badge className="text-[9px] h-4 px-1 bg-primary text-primary-foreground">Paid</Badge>
                            )}
                          </div>

                          {Array.isArray(o.items) && o.items.length > 0 && (
                            <div className="space-y-0.5 border-y border-border/50 py-1">
                              {o.items.map((it: any, idx: number) => {
                                const variant = [it.color, it.size].filter(Boolean).join('/');
                                const lt = Math.round(it.lineTotal ?? Number(it.price || 0) * Number(it.quantity || 1));
                                return (
                                  <div key={idx} className="flex items-center justify-between gap-1 text-[10px]">
                                    <span className="truncate text-foreground/90">
                                      {it.quantity}× {it.name}
                                      {variant ? ` (${variant})` : ''}
                                    </span>
                                    <span className="font-semibold text-primary shrink-0">৳{lt}</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-1 rounded bg-muted/40 px-1.5 py-1 text-[10px]">
                            <span>Total: <strong>৳{Math.round(o.totalAmount || 0)}</strong></span>
                            <span className="text-primary">Paid: <strong>৳{Math.round(o.paidAmount || 0)}</strong></span>
                            <span className={hasDue ? 'text-destructive' : 'text-muted-foreground'}>
                              Due: <strong>৳{Math.round(o.dueAmount || 0)}</strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <select
                              disabled={updatingOrderId === o._id}
                              value={o.status || 'Order Placed'}
                              onChange={(e) => handleUpdateOrderStatus(o._id, e.target.value)}
                              className="h-6 flex-1 rounded border border-input bg-background px-1 text-[10px]"
                            >
                              {['Order Placed', 'Confirmed', 'Paid', 'Ready for Delivery', 'Released for Delivery', 'Delivered', 'Cancelled'].map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </div>

                          {o.shippingDetails?.courierName || tracking ? (
                            <div className="rounded bg-primary/10 border border-primary/30 px-1.5 py-1 text-[10px] text-primary font-medium truncate">
                              Booked: <strong>{o.shippingDetails?.courierName || 'Courier'}</strong>
                              {tracking ? ` • ${tracking}` : ''}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <select
                                value={courierProviders[o._id] || 'steadfast'}
                                onChange={(e) => setCourierProviders((prev) => ({ ...prev, [o._id]: e.target.value }))}
                                className="h-6 rounded border border-input bg-background px-1 text-[10px]"
                              >
                                <option value="steadfast">Steadfast</option>
                                <option value="pathao">Pathao</option>
                                <option value="redx">RedX</option>
                              </select>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={bookingOrderId === o._id}
                                onClick={() => handleBookCourier(o._id)}
                                className="h-6 flex-1 text-[10px] gap-1 px-1.5 font-semibold"
                              >
                                {bookingOrderId === o._id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Truck className="h-3 w-3" />}
                                Book Courier
                              </Button>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {shareUrl && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  navigator.clipboard?.writeText(shareUrl).catch(() => {});
                                  toast.success(`Invoice link copied (#${ordCode})`);
                                }}
                                className="h-6 px-1.5 text-[10px] gap-1"
                              >
                                <Copy className="h-2.5 w-2.5" /> Link
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setReplyText(buildOrderInvoiceMessage(o, false));
                                toast.success('Invoice message pasted into reply box');
                              }}
                              className="h-6 px-1.5 text-[10px] gap-1"
                            >
                              <Receipt className="h-2.5 w-2.5" /> Invoice
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setReplyText(buildOrderTrackingMessage(o));
                                toast.success('Tracking message pasted into reply box');
                              }}
                              className="h-6 px-1.5 text-[10px] gap-1"
                            >
                              <Truck className="h-2.5 w-2.5" /> Track
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openQuickOrderModal(o)}
                              className="h-6 px-1.5 text-[10px] gap-1"
                            >
                              <Pencil className="h-2.5 w-2.5" /> Edit
                            </Button>
                            {hasDue && (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  setReplyText(buildOrderInvoiceMessage(o, true));
                                  toast.success('Due request pasted into reply box');
                                }}
                                className="h-6 px-1.5 text-[10px] gap-1"
                              >
                                <AlertTriangle className="h-2.5 w-2.5" /> Due
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-border space-y-2">
                <Link href="/admin/orders">
                  <Button size="sm" className="w-full h-8 text-xs gap-1.5 font-semibold">
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Go to Orders / Create Order
                  </Button>
                </Link>
              </div>
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
