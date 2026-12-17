/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useSession } from 'next-auth/react';
import { Headset, X, Send, Loader2, Bot, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ChatMsg {
  _id?: string;
  sender: 'customer' | 'admin' | 'ai';
  senderName?: string;
  text: string;
  mediaUrl?: string;
  createdAt?: string;
}

function playVisitorReplyChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.28);
  } catch {
    // ignore autoplay restriction
  }
}

interface StorefrontLiveChatWidgetProps {
  brandName?: string;
  welcomeMessage?: string;
  pusherKey?: string;
  pusherCluster?: string;
  supportOnline?: boolean;
  side?: 'right' | 'left';
}

export function StorefrontLiveChatWidget({
  brandName = 'Support',
  welcomeMessage = 'আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি?',
  pusherKey = '',
  pusherCluster = 'ap2',
  supportOnline = true,
  side = 'right',
}: StorefrontLiveChatWidgetProps) {
  const { data: session } = useSession();
  const loggedInUser = session?.user as any;
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [loadedHistory, setLoadedHistory] = useState(false);
  const [livePusherKey, setLivePusherKey] = useState(pusherKey);
  const [livePusherCluster, setLivePusherCluster] = useState(pusherCluster || 'ap2');
  const [isSupportOnline, setIsSupportOnline] = useState<boolean>(supportOnline !== false);
  const [showScrollPrompt, setShowScrollPrompt] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [isAdminTyping, setIsAdminTyping] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [unreadReplies, setUnreadReplies] = useState(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef(false);
  const origTitleRef = useRef<string>('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const uid = loggedInUser?.id || loggedInUser?._id;
    const uEmail = loggedInUser?.email ? String(loggedInUser.email).trim().toLowerCase() : '';
    const uPhone = loggedInUser?.phone ? String(loggedInUser.phone).trim() : '';
    if (uid || uEmail || uPhone) {
      const userSid = `user_${String(uid || uPhone || uEmail).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      setSessionId((prev) => {
        if (prev && prev !== userSid) setLoadedHistory(false);
        return userSid;
      });
      if (loggedInUser?.name) setCustomerName(String(loggedInUser.name));
      if (uEmail) setCustomerEmail(uEmail);
      if (uPhone) setCustomerPhone(uPhone);
    } else {
      let sid = localStorage.getItem('store_live_chat_sid');
      if (!sid) {
        sid = `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem('store_live_chat_sid', sid);
      }
      setSessionId(sid);
      setCustomerName(localStorage.getItem('store_live_chat_name') || '');
      setCustomerPhone(localStorage.getItem('store_live_chat_phone') || '');
    }
    if (sessionStorage.getItem('store_live_chat_prompt_dismissed') === '1') {
      setPromptDismissed(true);
    }
  }, [loggedInUser?.id, loggedInUser?._id, loggedInUser?.email, loggedInUser?.name, loggedInUser?.phone]);

  // Show proactive "Hi! Need any help?" bubble once visitor scrolls down (zero API calls)
  useEffect(() => {
    if (typeof window === 'undefined' || open || promptDismissed) return;
    const onScroll = () => {
      if (window.scrollY > 250) {
        setShowScrollPrompt(true);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [open, promptDismissed]);

  const dismissPrompt = () => {
    setShowScrollPrompt(false);
    setPromptDismissed(true);
    try {
      sessionStorage.setItem('store_live_chat_prompt_dismissed', '1');
    } catch {}
  };

  const handleOpenChat = () => {
    setOpen(true);
    setHasOpenedOnce(true);
    setUnreadReplies(0);
    if (origTitleRef.current && typeof document !== 'undefined') {
      document.title = origTitleRef.current;
    }
    if (showScrollPrompt) dismissPrompt();
  };

  useEffect(() => {
    openRef.current = open;
    if (open) {
      setHasOpenedOnce(true);
      setUnreadReplies(0);
    }
  }, [open]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!origTitleRef.current) origTitleRef.current = document.title;
    if (unreadReplies > 0 && document.hidden) {
      document.title = `(${unreadReplies}) New Reply! • ${origTitleRef.current}`;
    } else if (origTitleRef.current) {
      document.title = origTitleRef.current;
    }
    const onVis = () => {
      if (!document.hidden && origTitleRef.current) {
        document.title = origTitleRef.current;
        if (openRef.current) setUnreadReplies(0);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [unreadReplies]);

  // Load history only when user actually opens the chat box (zero API calls until opened!)
  useEffect(() => {
    if (!open || !sessionId || loadedHistory) return;
    fetch(`/api/inbox/live-chat?sessionId=${encodeURIComponent(sessionId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.messages) setMessages(d.messages);
        if (d?.pusherKey) setLivePusherKey(d.pusherKey);
        if (d?.pusherCluster) setLivePusherCluster(d.pusherCluster);
        if (typeof d?.supportOnline === 'boolean') setIsSupportOnline(d.supportOnline);
        setLoadedHistory(true);
      })
      .catch(() => setLoadedHistory(true));
  }, [open, sessionId, loadedHistory]);

  // Native zero-dependency Pusher WebSocket listener once chat is opened (stays active if minimized for live reply alerts)
  useEffect(() => {
    if (!hasOpenedOnce || !sessionId || !livePusherKey) return;
    let ws: WebSocket | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    try {
      const cluster = livePusherCluster || 'ap2';
      ws = new WebSocket(
        `wss://ws-${cluster}.pusher.com/app/${encodeURIComponent(livePusherKey)}?protocol=7&client=js&version=8.4.0&flash=false`
      );
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data);
          if (parsed.event === 'pusher:connection_established' && ws?.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                event: 'pusher:subscribe',
                data: { channel: `website-chat-${sessionId}` },
              })
            );
          } else if (parsed.event === 'typing') {
            setIsAdminTyping(true);
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => setIsAdminTyping(false), 4000);
          } else if (parsed.event === 'new-message' && parsed.data) {
            setIsAdminTyping(false);
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            const payload = typeof parsed.data === 'string' ? JSON.parse(parsed.data) : parsed.data;
            if (payload?.text || payload?.mediaUrl) {
              setMessages((prev) => [
                ...prev,
                {
                  sender: payload.sender || 'admin',
                  text: payload.text || '',
                  mediaUrl: payload.mediaUrl,
                  createdAt: payload.createdAt || new Date().toISOString(),
                },
              ]);
              playVisitorReplyChime();
              if (!openRef.current || (typeof document !== 'undefined' && document.hidden)) {
                setUnreadReplies((n) => n + 1);
              }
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
      // ignore WS failure
    }

    return () => {
      if (pingTimer) clearInterval(pingTimer);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (ws) ws.close();
    };
  }, [hasOpenedOnce, sessionId, livePusherKey, livePusherCluster]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, isAdminTyping]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/inbox/live-chat/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data?.url) {
        setMediaUrl(data.url);
      }
    } catch {
      // ignore upload error
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = input.trim();
    const img = mediaUrl.trim();
    if ((!text && !img) || !sessionId || sending) return;

    if (customerName.trim()) localStorage.setItem('store_live_chat_name', customerName.trim());
    if (customerPhone.trim()) localStorage.setItem('store_live_chat_phone', customerPhone.trim());

    setInput('');
    setMediaUrl('');
    setSending(true);
    setMessages((prev) => [
      ...prev,
      { sender: 'customer', text, mediaUrl: img || undefined, createdAt: new Date().toISOString() },
    ]);

    try {
      const res = await fetch('/api/inbox/live-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          text,
          mediaUrl: img || undefined,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.aiMessage) {
        setMessages((prev) => [...prev, data.aiMessage]);
      }
    } catch {
      // keep optimistic message
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className={
        side === 'left'
          ? 'fixed bottom-20 left-2 md:bottom-4 md:left-2 z-50'
          : 'fixed bottom-12 right-2 md:bottom-12 md:right-2 z-50'
      }
    >
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[350px] h-[460px] max-h-[75vh] rounded-2xl border border-border bg-card text-card-foreground shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-8 w-8 rounded-full bg-primary-foreground/20 flex items-center justify-center shrink-0">
                <Headset className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{brandName} Live Chat</p>
                <p className="text-[11px] opacity-90 flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full inline-block shrink-0"
                    style={{ backgroundColor: isSupportOnline ? '#22c55e' : '#ef4444' }}
                  />
                  {isSupportOnline ? 'Online • Typically replies instantly' : 'Offline • Leave a message'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-primary-foreground/20 transition-colors"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Optional quick visitor info (hidden for logged-in users and once admin replies) */}
          {!loggedInUser && !messages.some((m) => m.sender === 'admin') && (
            <div className="px-3 py-2 border-b border-border bg-muted/40 grid grid-cols-2 gap-2">
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your Name (optional)"
                className="h-7 text-xs bg-background"
              />
              <Input
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="h-7 text-xs bg-background"
              />
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-background/60">
            <div className="flex items-start gap-2">
              <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-muted px-3 py-2 text-xs text-foreground">
                {welcomeMessage}
              </div>
            </div>

            {messages.map((m, i) => {
              const isCustomer = m.sender === 'customer';
              return (
                <div key={m._id || i} className={`flex ${isCustomer ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs whitespace-pre-wrap break-words ${
                      isCustomer
                        ? 'bg-primary text-primary-foreground rounded-tr-sm'
                        : 'bg-muted text-foreground rounded-tl-sm'
                    }`}
                  >
                    {m.sender === 'ai' && (
                      <div className="flex items-center gap-1 text-[10px] font-semibold opacity-75 mb-0.5">
                        <Bot className="h-3 w-3" /> AI Assistant
                      </div>
                    )}
                    {m.mediaUrl && (
                      <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="block mb-1">
                        <Image
                          src={m.mediaUrl}
                          alt="Attachment"
                          width={180}
                          height={180}
                          unoptimized
                          className="rounded-lg max-h-40 w-auto object-cover"
                        />
                      </a>
                    )}
                    {m.text}
                  </div>
                </div>
              );
            })}
            {isAdminTyping && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-sm bg-muted px-3 py-2 text-xs text-muted-foreground flex items-center gap-1.5">
                  <span className="text-[11px] font-medium">Typing</span>
                  <span className="inline-flex items-center gap-0.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce" />
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Upload preview + Input */}
          <div className="p-2.5 border-t border-border bg-card space-y-2">
            {mediaUrl && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-1">
                <Image src={mediaUrl} alt="Preview" width={32} height={32} unoptimized className="h-8 w-8 rounded object-cover" />
                <span className="text-[11px] text-muted-foreground flex-1 truncate">Image ready</span>
                <button type="button" onClick={() => setMediaUrl('')} className="p-1 hover:text-destructive">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <form onSubmit={handleSend} className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageSelect}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                disabled={uploading || sending}
                onClick={() => fileInputRef.current?.click()}
                title="Attach Image"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
              </Button>
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write a message..."
                className="h-9 text-xs"
                disabled={sending}
              />
              <Button type="submit" size="icon" className="h-9 w-9 shrink-0" disabled={sending || (!input.trim() && !mediaUrl.trim())}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>
        </div>
      ) : (
        <div className={`relative flex items-center gap-2 ${side === 'left' ? 'flex-row-reverse' : 'flex-row'}`}>
          {/* Proactive Scroll Prompt Bubble */}
          {showScrollPrompt && !promptDismissed && (
            <div className="flex items-center gap-1.5 rounded-full border border-border bg-card text-card-foreground shadow-xl px-3 py-1.5 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-300 whitespace-nowrap">
              <button
                type="button"
                onClick={handleOpenChat}
                className="cursor-pointer hover:text-primary transition-colors"
              >
                Hi! Need any help?
              </button>
              <button
                type="button"
                onClick={dismissPrompt}
                aria-label="Dismiss chat prompt"
                className="p-0.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Customer Support Button with Online/Offline Light & Hover Tooltip */}
          <div className="relative group">
            {!(showScrollPrompt && !promptDismissed) && (
              <div
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 ${
                  side === 'left' ? 'left-full ml-2.5' : 'right-full mr-2.5'
                } hidden sm:flex items-center gap-1.5 rounded-lg border border-border bg-popover text-popover-foreground px-2.5 py-1 text-[11px] font-semibold shadow-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: isSupportOnline ? '#22c55e' : '#ef4444' }}
                />
                {isSupportOnline ? 'Customer Support: Online' : 'Customer Support: Offline'}
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenChat}
              className="relative h-10 w-10 rounded-full bg-primary text-primary-foreground shadow-lg hover:scale-105 transition-transform flex items-center justify-center cursor-pointer"
              aria-label={isSupportOnline ? 'Customer Support Online - Open Live Chat' : 'Customer Support Offline - Leave a Message'}
            >
              <Headset className="h-5 w-5" />
              {/* Unread Reply Counter Badge (when minimized) */}
              {unreadReplies > 0 && (
                <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center shadow">
                  {unreadReplies > 9 ? '9+' : unreadReplies}
                </span>
              )}
              {/* Green / Red Status Light */}
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center">
                {isSupportOnline && (
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                    style={{ backgroundColor: '#22c55e' }}
                  />
                )}
                <span
                  className="relative inline-flex h-3 w-3 rounded-full border-2 border-background"
                  style={{ backgroundColor: isSupportOnline ? '#22c55e' : '#ef4444' }}
                />
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
