'use client';

import React from 'react';
import Link from 'next/link';
import {
  Briefcase,
  FileText,
  Users,
  ShieldCheck,
  PieChart as PieChartIcon,
  Landmark,
  BarChart3,
  FolderKanban,
  ArrowUpRight,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export interface MagpieBusinessSummary {
  corporate: {
    totalOrders: number;
    totalSales: number;
    totalCost: number;
    netProfit: number;
    customerDue: number;
    supplierPayable: number;
    byStatus: { status: string; count: number; sales: number }[];
    monthlyTrend: { month: string; sales: number; cost: number; profit: number; orders: number }[];
  };
  quotations: {
    total: number;
    pending: number;
    quoted: number;
    converted: number;
  };
  partners: {
    activeCount: number;
    totalCount: number;
    totalCapital: number;
    totalProfitEarned: number;
    totalProfitPaid: number;
    totalDueProfit: number;
    totalLoanBalance: number;
    shares: { name: string; capital: number; profitShare: number }[];
  };
  approvals: {
    pendingPartnerTx: number;
    pendingDistributions: number;
  };
  distributions: {
    totalDistributed: number;
    count: number;
  };
  portfolioCount: number;
}

const CHART_PALETTE = [
  'var(--primary)',
  'var(--chart-2, #0ea5e9)',
  'var(--chart-3, #f59e0b)',
  'var(--chart-4, #8b5cf6)',
  'var(--chart-5, #10b981)',
];

function MiniSpike({ values, color = 'var(--primary)' }: { values: number[]; color?: string }) {
  const safe = values.length >= 2 ? values : [0, 1, 0, 2, 1, 3];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const range = Math.max(max - min, 1);
  const w = 92;
  const h = 28;
  const pts = safe
    .map((v, idx) => {
      const x = (idx / (safe.length - 1)) * w;
      const y = h - 3 - ((v - min) / range) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPts = `0,${h} ${pts} ${w},${h}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-[88px] h-7 shrink-0 overflow-visible" aria-hidden="true">
      <polygon points={areaPts} fill={color} fillOpacity="0.14" />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function MagpieBusinessDashboardSection({ data }: { data?: MagpieBusinessSummary }) {
  if (!data) return null;

  const { corporate, quotations, partners, approvals, distributions, portfolioCount } = data;
  const totalPendingApprovals = approvals.pendingPartnerTx + approvals.pendingDistributions;
  const salesTrend = corporate.monthlyTrend.map((m) => m.sales);
  const profitTrend = corporate.monthlyTrend.map((m) => m.profit);
  const profitMargin =
    corporate.totalSales > 0 ? Math.round((corporate.netProfit / corporate.totalSales) * 100) : 0;

  const partnerPieData =
    partners.shares.some((p) => p.capital > 0)
      ? partners.shares.map((p) => ({ name: p.name, value: p.capital, share: p.profitShare }))
      : partners.shares.map((p) => ({ name: p.name, value: Math.max(1, p.profitShare), share: p.profitShare }));

  const pipelineData =
    corporate.byStatus.length > 0
      ? corporate.byStatus
      : [{ status: 'No Orders', count: 0, sales: 0 }];

  const quickLinks = [
    { label: 'Corporate Orders', href: '/admin/corporate-orders', icon: Briefcase },
    { label: 'Quotations', href: '/admin/quotations', icon: FileText },
    { label: 'Partners', href: '/admin/partners', icon: Users },
    { label: 'Partner Ledger', href: '/admin/partner-ledger', icon: ShieldCheck },
    { label: 'Profit Dist.', href: '/admin/profit-distribution', icon: PieChartIcon },
    { label: 'Accounting', href: '/admin/accounting', icon: Landmark },
    { label: 'Reports', href: '/admin/magpie-reports', icon: BarChart3 },
    { label: `Portfolio (${portfolioCount})`, href: '/admin/portfolio', icon: FolderKanban },
  ];

  const kpiCards = [
    {
      href: '/admin/corporate-orders',
      label: 'Corporate Sales',
      value: `৳${corporate.totalSales.toLocaleString()}`,
      subBold: `${corporate.totalOrders} orders`,
      subMuted: `Cost: ৳${corporate.totalCost.toLocaleString()}`,
      icon: Briefcase,
      accent: 'var(--chart-1, var(--primary))',
      spike: salesTrend,
    },
    {
      href: '/admin/corporate-orders',
      label: 'Corp. Net Profit',
      value: `৳${corporate.netProfit.toLocaleString()}`,
      subBold: `${profitMargin}% margin`,
      subMuted: `Due: ৳${corporate.customerDue.toLocaleString()}`,
      icon: TrendingUp,
      accent: corporate.netProfit >= 0 ? 'var(--chart-2, #0ea5e9)' : 'var(--destructive)',
      spike: profitTrend,
    },
    {
      href: '/admin/quotations',
      label: 'Quotations (RFQ)',
      value: quotations.total.toLocaleString(),
      subBold: `${quotations.pending} pending`,
      subMuted: `Quoted: ${quotations.quoted} • Converted: ${quotations.converted}`,
      icon: FileText,
      accent: 'var(--chart-3, #f59e0b)',
    },
    {
      href: '/admin/partners',
      label: 'Partner Capital',
      value: `৳${partners.totalCapital.toLocaleString()}`,
      subBold: `${partners.activeCount}/${partners.totalCount} active`,
      subMuted: `Loan: ৳${partners.totalLoanBalance.toLocaleString()}`,
      icon: Users,
      accent: 'var(--chart-5, #10b981)',
    },
    {
      href: '/admin/profit-distribution',
      label: 'Profit Distributed',
      value: `৳${distributions.totalDistributed.toLocaleString()}`,
      subBold: `${distributions.count} cycles`,
      subMuted: `Due Profit: ৳${partners.totalDueProfit.toLocaleString()}`,
      icon: PieChartIcon,
      accent: 'var(--chart-4, #8b5cf6)',
    },
    {
      href: '/admin/partner-ledger',
      label: 'Pending Approvals',
      value: totalPendingApprovals.toLocaleString(),
      subBold: totalPendingApprovals > 0 ? 'Action needed' : 'All clear',
      subMuted: `Ledger: ${approvals.pendingPartnerTx} • Dist: ${approvals.pendingDistributions}`,
      icon: ShieldCheck,
      accent: totalPendingApprovals > 0 ? 'var(--destructive)' : 'var(--primary)',
    },
  ];

  return (
    <section className="space-y-4">
      {/* Section Header + Full-Width Single-Row Quick Links (Hidden on Mobile) */}
      <div className="space-y-2.5">
        <h3 className="text-lg md:text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Landmark className="h-5 w-5 text-primary shrink-0" />
          <span>MAGPIE Business Intelligence</span>
        </h3>

        <div className="hidden md:grid md:grid-cols-4 xl:grid-cols-8 gap-2">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border bg-card px-2.5 py-2 text-[11px] font-semibold text-foreground hover:border-primary hover:text-primary transition-colors shadow-2xs"
              >
                <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Row 1 & 2: 6 Smart KPI Cards (3 per row on desktop, matching top Dashboard KPI style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="relative overflow-hidden rounded-2xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer border"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, ${card.accent} 13%, var(--card)) 0%, color-mix(in srgb, ${card.accent} 5%, var(--card)) 55%, var(--card) 100%)`,
                borderColor: `color-mix(in srgb, ${card.accent} 28%, transparent)`,
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className="p-3.5 rounded-xl text-primary-foreground shadow-md group-hover:scale-105 transition-transform shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${card.accent}, color-mix(in srgb, ${card.accent} 80%, var(--foreground)))`,
                  }}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div className="text-right min-w-0">
                  <p
                    className="text-xs font-bold uppercase tracking-wider truncate"
                    style={{ color: card.accent }}
                  >
                    {card.label}
                  </p>
                  <h3 className="text-2xl font-black text-foreground mt-1 truncate">{card.value}</h3>
                </div>
              </div>

              <div
                className="flex items-center justify-between gap-2 pt-4 mt-4 border-t"
                style={{ borderColor: `color-mix(in srgb, ${card.accent} 20%, transparent)` }}
              >
                <span className="text-xs font-bold truncate" style={{ color: card.accent }}>
                  {card.subBold}{' '}
                  <span className="text-muted-foreground font-normal">• {card.subMuted}</span>
                </span>
                {card.spike ? (
                  <MiniSpike values={card.spike} color={card.accent} />
                ) : (
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 opacity-75 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                    style={{ color: card.accent }}
                  />
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Row 2: 3 Graphical Analytics Charts (Composed Spike/Bar + Donut Pie + Pipeline Bar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. Corporate Sales vs Cost vs Profit (6-Month Composed Bar + Spike Area Chart) */}
        <Card className="lg:col-span-5 rounded-2xl border-border bg-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Corporate Sales, Cost &amp; Profit</CardTitle>
                <CardDescription className="text-xs">Last 6 months Bar + Profit Spike trend</CardDescription>
              </div>
              <Link href="/admin/magpie-reports" className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0">
                Full Report →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={corporate.monthlyTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="magpieProfitSpike" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(val: any) => [`৳${Number(val || 0).toLocaleString()}`, '']}
                  />
                  <Bar dataKey="sales" name="Sales" fill="var(--chart-2, #0ea5e9)" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="cost" name="Total Cost" fill="var(--chart-3, #f59e0b)" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    name="Net Profit"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#magpieProfitSpike)"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* 2. Partner Capital & Equity Share (Interactive Donut Pie Chart) */}
        <Card className="lg:col-span-4 rounded-2xl border-border bg-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Partner Capital &amp; Share</CardTitle>
                <CardDescription className="text-xs">Capital balance distribution across partners</CardDescription>
              </div>
              <Link href="/admin/partners" className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0">
                Manage →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {partnerPieData.length === 0 ? (
              <div className="h-[230px] flex items-center justify-center text-xs text-muted-foreground">
                No partners configured yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-2">
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={partnerPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {partnerPieData.map((_, i) => (
                          <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--border)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                        formatter={(val: any) => [`৳${Number(val || 0).toLocaleString()}`, 'Capital']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  {partnerPieData.map((p, i) => (
                    <div key={p.name} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CHART_PALETTE[i % CHART_PALETTE.length] }}
                        />
                        <span className="font-medium text-foreground truncate">{p.name}</span>
                      </div>
                      <span className="font-bold text-primary shrink-0">{p.share}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Corporate Order Pipeline Bar Chart */}
        <Card className="lg:col-span-3 rounded-2xl border-border bg-card">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Order Pipeline</CardTitle>
                <CardDescription className="text-xs">Corporate orders by status</CardDescription>
              </div>
              <Link href="/admin/corporate-orders" className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0">
                View →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineData} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={78}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderColor: 'var(--border)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Orders" fill="var(--primary)" radius={[0, 6, 6, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
