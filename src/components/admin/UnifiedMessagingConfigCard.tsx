/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { MessageSquare, Copy, Check, Bot, Globe, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  settings: any;
  setSettings: React.Dispatch<React.SetStateAction<any>>;
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="space-y-0.5 min-w-0">
        <Label htmlFor={id} className="text-xs font-bold text-foreground cursor-pointer block">
          {label}
        </Label>
        <p className="text-[11px] text-muted-foreground leading-snug">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none ${
          checked ? 'bg-primary' : 'bg-muted-foreground/30'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-background shadow-md transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}

export function UnifiedMessagingConfigCard({ settings, setSettings }: Props) {
  const [copied, setCopied] = useState(false);
  const mc = settings?.messagingConfig || {};

  const updateMc = (patch: Record<string, any>) => {
    setSettings((prev: any) => ({
      ...(prev ?? {}),
      messagingConfig: {
        ...(prev?.messagingConfig || {}),
        ...patch,
      },
    }));
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhooks/meta`
      : '/api/webhooks/meta';

  const copyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    toast.success('Meta Webhook URL copied!');
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Card className="border border-border bg-card shadow-sm rounded-2xl overflow-hidden">
      <CardHeader className="bg-muted/40 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Unified Inbox &amp; AI Messaging Control (Super Admin Only)
            </CardTitle>
            <CardDescription className="text-muted-foreground text-xs mt-1">
              Toggle Website Live Chat, Messenger, Instagram DM, WhatsApp Cloud API, Gemini AI Auto-Reply &amp; FB Comment Auto-Reply. When OFF, zero scripts or API calls run.
            </CardDescription>
          </div>
          {mc.enabled && (
            <Link href="/admin/inbox">
              <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-semibold">
                Open Unified Inbox →
              </Button>
            </Link>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-5 space-y-5">
        {/* Master Switch */}
        <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-2">
          <ToggleRow
            id="messaging-master-toggle"
            label="Enable Unified Inbox & Live Messaging"
            description="Master switch. When ON, the Unified Inbox menu appears for Store Admins and enabled channels become active."
            checked={Boolean(mc.enabled)}
            onToggle={() => updateMc({ enabled: !mc.enabled })}
          />
        </div>

        {/* 6 Granular Sub-Toggles */}
        <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 divide-y md:divide-y-0 ${!mc.enabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <ToggleRow
            id="toggle-web-chat"
            label="Website Live Chat"
            description="Show floating chat widget on storefront."
            checked={Boolean(mc.websiteLiveChat)}
            onToggle={() => updateMc({ websiteLiveChat: !mc.websiteLiveChat })}
          />
          <ToggleRow
            id="toggle-messenger"
            label="Facebook Messenger"
            description="Receive & reply to FB Page DMs."
            checked={Boolean(mc.messenger)}
            onToggle={() => updateMc({ messenger: !mc.messenger })}
          />
          <ToggleRow
            id="toggle-instagram"
            label="Instagram DM"
            description="Receive & reply to Instagram DMs."
            checked={Boolean(mc.instagram)}
            onToggle={() => updateMc({ instagram: !mc.instagram })}
          />
          <ToggleRow
            id="toggle-whatsapp"
            label="WhatsApp Business Cloud API"
            description="Receive & reply via Meta WhatsApp API."
            checked={Boolean(mc.whatsapp)}
            onToggle={() => updateMc({ whatsapp: !mc.whatsapp })}
          />
          <ToggleRow
            id="toggle-ai-reply"
            label="AI Auto-Reply Bot (Gemini)"
            description="Auto-answer customer queries using store catalog."
            checked={Boolean(mc.aiAutoReply)}
            onToggle={() => updateMc({ aiAutoReply: !mc.aiAutoReply })}
          />
          <ToggleRow
            id="toggle-fb-comment"
            label="FB Comment Auto-Reply"
            description="Auto-reply to post comments & send inbox DM."
            checked={Boolean(mc.fbCommentAutoReply)}
            onToggle={() => updateMc({ fbCommentAutoReply: !mc.fbCommentAutoReply })}
          />
        </div>

        {/* Credentials & Channel Settings (shown when Master Switch is ON) */}
        {mc.enabled && (
          <div className="space-y-5 pt-4 border-t border-border">
            {/* Webhook URL */}
            <div className="rounded-xl border border-border bg-muted/30 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  Meta Webhook Callback URL (Messenger / Instagram / WhatsApp / Comments)
                </p>
                <p className="text-xs font-mono text-muted-foreground truncate mt-0.5">{webhookUrl}</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={copyWebhook} className="h-7 text-xs gap-1">
                {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy URL'}
              </Button>
            </div>

            {/* Pusher Realtime Config */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-foreground uppercase tracking-wider">Pusher Realtime (Optional — Free Tier 200k msgs/day)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Pusher App ID</Label>
                  <input
                    type="text"
                    value={mc.pusherAppId || ''}
                    onChange={(e) => updateMc({ pusherAppId: e.target.value })}
                    placeholder="e.g. 1892345"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Pusher Key (Public)</Label>
                  <input
                    type="text"
                    value={mc.pusherKey || ''}
                    onChange={(e) => updateMc({ pusherKey: e.target.value })}
                    placeholder="e.g. a1b2c3d4e5"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Pusher Secret (Encrypted)</Label>
                  <input
                    type="password"
                    value={mc.pusherSecret || ''}
                    onChange={(e) => updateMc({ pusherSecret: e.target.value })}
                    placeholder="Enter secret"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Pusher Cluster</Label>
                  <input
                    type="text"
                    value={mc.pusherCluster || 'ap2'}
                    onChange={(e) => updateMc({ pusherCluster: e.target.value })}
                    placeholder="ap2"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* Meta / WhatsApp Credentials */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-foreground uppercase tracking-wider">Meta &amp; WhatsApp Cloud API Credentials</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Webhook Verify Token</Label>
                  <input
                    type="text"
                    value={mc.metaWebhookVerifyToken || ''}
                    onChange={(e) => updateMc({ metaWebhookVerifyToken: e.target.value })}
                    placeholder="my_secret_verify_token"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Meta Page ID</Label>
                  <input
                    type="text"
                    value={mc.metaPageId || ''}
                    onChange={(e) => updateMc({ metaPageId: e.target.value })}
                    placeholder="Facebook Page ID"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Meta Page Access Token (Encrypted)</Label>
                  <input
                    type="password"
                    value={mc.metaPageAccessToken || ''}
                    onChange={(e) => updateMc({ metaPageAccessToken: e.target.value })}
                    placeholder="EAA..."
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">WhatsApp Phone Number ID</Label>
                  <input
                    type="text"
                    value={mc.whatsappPhoneNumberId || ''}
                    onChange={(e) => updateMc({ whatsappPhoneNumberId: e.target.value })}
                    placeholder="From Meta WhatsApp Setup"
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-[11px] text-muted-foreground">WhatsApp Permanent Access Token (Encrypted)</Label>
                  <input
                    type="password"
                    value={mc.whatsappAccessToken || ''}
                    onChange={(e) => updateMc({ whatsappAccessToken: e.target.value })}
                    placeholder="EAA..."
                    className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* Welcome Message, AI Prompt & FB Comment Rules */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-primary" /> Website Live Chat Welcome Message
                </Label>
                <input
                  type="text"
                  value={mc.welcomeMessage || ''}
                  onChange={(e) => updateMc({ welcomeMessage: e.target.value })}
                  placeholder="আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি?"
                  className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Bot className="h-3 w-3 text-primary" /> AI Custom Instructions (Optional)
                </Label>
                <input
                  type="text"
                  value={mc.aiSystemPrompt || ''}
                  onChange={(e) => updateMc({ aiSystemPrompt: e.target.value })}
                  placeholder="e.g. Always mention 7-day return policy..."
                  className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              {mc.fbCommentAutoReply && (
                <>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">FB Comment Trigger Keywords (comma separated)</Label>
                    <input
                      type="text"
                      value={mc.fbCommentKeywords || 'price,dam,দাম,কত,order,অর্ডার,inbox'}
                      onChange={(e) => updateMc({ fbCommentKeywords: e.target.value })}
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-muted-foreground">FB Public Comment Reply</Label>
                    <input
                      type="text"
                      value={mc.fbCommentPublicReply || ''}
                      onChange={(e) => updateMc({ fbCommentPublicReply: e.target.value })}
                      placeholder="ধন্যবাদ! আপনার ইনবক্সে বিস্তারিত পাঠানো হয়েছে।"
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-[11px] text-muted-foreground">FB Private Inbox Auto-Message</Label>
                    <input
                      type="text"
                      value={mc.fbCommentPrivateReply || ''}
                      onChange={(e) => updateMc({ fbCommentPrivateReply: e.target.value })}
                      placeholder="আসসালামু আলাইকুম! কোন প্রোডাক্টটি সম্পর্কে জানতে চান?"
                      className="w-full h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
