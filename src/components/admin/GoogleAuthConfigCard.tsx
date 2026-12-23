'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';

interface GoogleAuthConfigCardProps {
  settings: any;
  setSettings: (val: any) => void;
}

export function GoogleAuthConfigCard({ settings, setSettings }: GoogleAuthConfigCardProps) {
  const [showSecret, setShowSecret] = useState(false);

  const clientId = settings?.googleAuthConfig?.clientId || '';
  const clientSecret = settings?.googleAuthConfig?.clientSecret || '';
  const isActive = Boolean(clientId.trim() && clientSecret.trim());

  const updateField = (field: 'clientId' | 'clientSecret', value: string) => {
    setSettings({
      ...(settings ?? {}),
      googleAuthConfig: {
        ...(settings?.googleAuthConfig || {}),
        [field]: value,
      },
    });
  };

  return (
    <Card className="lg:col-span-3 rounded-3xl border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-black tracking-tight">
                Google Login (OAuth) Credentials
              </CardTitle>
              <CardDescription className="text-xs">
                Stored in database. Google login appears on all login page versions only when both fields are filled.
              </CardDescription>
            </div>
          </div>
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
              isActive
                ? 'bg-primary/15 text-primary'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {isActive ? 'Active on Login Pages' : 'Hidden on Login Pages'}
          </span>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-1.5">
          <Label htmlFor="google-auth-client-id" className="font-bold text-xs text-muted-foreground">
            Google Client ID (AUTH_GOOGLE_ID)
          </Label>
          <input
            id="google-auth-client-id"
            type="text"
            placeholder="e.g. 1234567890-xxxx.apps.googleusercontent.com"
            value={clientId}
            onChange={(e) => updateField('clientId', e.target.value)}
            className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary outline-none transition-all font-mono"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="google-auth-client-secret" className="font-bold text-xs text-muted-foreground">
            Google Client Secret (AUTH_GOOGLE_SECRET)
          </Label>
          <div className="relative">
            <input
              id="google-auth-client-secret"
              type={showSecret ? 'text' : 'password'}
              placeholder="e.g. GOCSPX-xxxxxxxxxxxxxxxx"
              value={clientSecret}
              onChange={(e) => updateField('clientSecret', e.target.value)}
              className="w-full h-11 rounded-xl border border-input bg-background px-3.5 pr-11 text-sm text-foreground focus:border-primary outline-none transition-all font-mono"
            />
            <button
              type="button"
              onClick={() => setShowSecret((prev) => !prev)}
              className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              aria-label={showSecret ? 'Hide secret' : 'Show secret'}
            >
              {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
