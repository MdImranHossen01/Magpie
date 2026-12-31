'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Printer, Download, ShieldCheck, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const fmt = (n: number) =>
  `৳${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function PartnerStatementPage() {
  const params = useParams();
  const partnerId = String(params?.id || '');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!partnerId) return;
    fetch(`/api/admin/partners/${partnerId}/statement`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setData(res);
        else toast.error(res.error || 'Failed to load partner statement');
      })
      .catch(() => toast.error('Failed to load partner statement'))
      .finally(() => setLoading(false));
  }, [partnerId]);

  if (loading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Loading Partner Statement...</div>;
  }

  if (!data?.partner) {
    return <div className="p-8 text-center text-sm text-destructive">Partner statement not found.</div>;
  }

  const { partner, capitalStatement, profitStatement, loanStatement, liquiditySummary } = data;
  const dueProfit = Number(
    ((partner.totalProfitEarned || 0) - (partner.totalLossAllocated || 0) - (partner.totalProfitPaid || 0)).toFixed(2)
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/partners">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Partners
          </Button>
        </Link>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-1" /> Print / Save PDF
        </Button>
      </div>

      {/* Partner Header */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap justify-between items-start gap-4">
            <div className="flex items-center gap-3">
              {partner.image ? (
                <img
                  src={partner.image}
                  alt={partner.name}
                  className="h-12 w-12 rounded-full object-cover border border-border shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center border border-border shrink-0">
                  {(partner.name || 'P')
                    .split(' ')
                    .map((n: string) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
              )}
              <div>
                <CardTitle className="text-xl">{partner.name} — Partner Financial Statement</CardTitle>
                <CardDescription>
                  Code: {partner.partnerCode} | Email: {partner.email} | Joined:{' '}
                  {partner.joinedDate ? new Date(partner.joinedDate).toLocaleDateString() : 'N/A'}
                  {partner.inactiveDate &&
                    ` | Exit Date: ${new Date(partner.inactiveDate).toLocaleDateString()}`}
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={partner.status === 'active' ? 'default' : 'secondary'}>
                {partner.status}
              </Badge>
              <Badge variant="outline">Profit Share: {partner.profitSharePercent}%</Badge>
              <Badge variant="outline">Loss Share: {partner.lossSharePercent}%</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3 rounded-md border border-border bg-card">
            <div className="text-xs text-muted-foreground">Capital Balance</div>
            <div className="text-lg font-bold font-mono">{fmt(partner.capitalBalance)}</div>
          </div>
          <div className="p-3 rounded-md border border-border bg-card">
            <div className="text-xs text-muted-foreground">Total Profit Earned</div>
            <div className="text-lg font-bold font-mono">{fmt(partner.totalProfitEarned)}</div>
          </div>
          <div className="p-3 rounded-md border border-border bg-card">
            <div className="text-xs text-muted-foreground">Due Profit Payable</div>
            <div className="text-lg font-bold font-mono text-primary">{fmt(dueProfit)}</div>
          </div>
          <div className="p-3 rounded-md border border-border bg-card">
            <div className="text-xs text-muted-foreground">Personal Loan Balance</div>
            <div className="text-lg font-bold font-mono">{fmt(partner.loanBalance)}</div>
          </div>
        </CardContent>
      </Card>

      {/* Liquidity & Liability Safety Snapshot for Capital Return */}
      {liquiditySummary && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              {liquiditySummary.netLiquidityAfterLiabilities >= 0 ? (
                <ShieldCheck className="h-4 w-4 text-primary" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-destructive" />
              )}
              Capital Return Cash Flow & Liability Health Check
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>Available Business Cash/Bank: <strong className="font-mono">{fmt(liquiditySummary.availableCash)}</strong></div>
            <div>Outstanding Liabilities: <strong className="font-mono">{fmt(liquiditySummary.outstandingLiabilities)}</strong></div>
            <div>Net Free Liquidity: <strong className="font-mono">{fmt(liquiditySummary.netLiquidityAfterLiabilities)}</strong></div>
          </CardContent>
        </Card>
      )}

      {/* Capital Statement */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Capital Balance Statement (Investment & Capital Return)</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden md:block print:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">In (+)</TableHead>
                  <TableHead className="text-right">Out (-)</TableHead>
                  <TableHead className="text-right">Running Capital</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {capitalStatement.map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{new Date(row.date).toLocaleDateString()}</TableCell>
                    <TableCell className="font-mono text-xs">{row.transactionCode}</TableCell>
                    <TableCell className="text-xs">{row.type}</TableCell>
                    <TableCell>{row.description}</TableCell>
                    <TableCell className="text-right font-mono">{row.inAmount > 0 ? fmt(row.inAmount) : '—'}</TableCell>
                    <TableCell className="text-right font-mono">{row.outAmount > 0 ? fmt(row.outAmount) : '—'}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{fmt(row.runningBalance)}</TableCell>
                  </TableRow>
                ))}
                {capitalStatement.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-4">No capital entries yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden print:hidden space-y-3">
            {capitalStatement.length === 0 ? (
              <p className="text-center text-muted-foreground py-4 text-sm">No capital entries yet.</p>
            ) : (
              capitalStatement.map((row: any, i: number) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-primary block truncate">
                        {row.transactionCode}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(row.date).toLocaleDateString()}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {row.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">{row.description}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">In (+)</span>
                      <span className="font-mono font-medium text-primary">
                        {row.inAmount > 0 ? fmt(row.inAmount) : '—'}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Out (-)</span>
                      <span className="font-mono font-medium text-destructive">
                        {row.outAmount > 0 ? fmt(row.outAmount) : '—'}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-2">
                      <span className="text-muted-foreground">Running Capital</span>
                      <span className="font-mono font-semibold text-foreground">
                        {fmt(row.runningBalance)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profit Statement */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">2. Profit & Withdrawal Statement</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden md:block print:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Profit Earned</TableHead>
                  <TableHead className="text-right">Paid / Loss</TableHead>
                  <TableHead className="text-right">Due Profit Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profitStatement.map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{new Date(row.date).toLocaleDateString()}</TableCell>
                    <TableCell className="font-mono text-xs">{row.transactionCode}</TableCell>
                    <TableCell className="text-xs">{row.type}</TableCell>
                    <TableCell>{row.description}</TableCell>
                    <TableCell className="text-right font-mono">{row.earned > 0 ? fmt(row.earned) : '—'}</TableCell>
                    <TableCell className="text-right font-mono">{row.paidOrLoss > 0 ? fmt(row.paidOrLoss) : '—'}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{fmt(row.runningBalance)}</TableCell>
                  </TableRow>
                ))}
                {profitStatement.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-4">No profit entries yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden print:hidden space-y-3">
            {profitStatement.length === 0 ? (
              <p className="text-center text-muted-foreground py-4 text-sm">No profit entries yet.</p>
            ) : (
              profitStatement.map((row: any, i: number) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-primary block truncate">
                        {row.transactionCode}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(row.date).toLocaleDateString()}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {row.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">{row.description}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Profit Earned</span>
                      <span className="font-mono font-medium text-primary">
                        {row.earned > 0 ? fmt(row.earned) : '—'}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Paid / Loss</span>
                      <span className="font-mono font-medium text-destructive">
                        {row.paidOrLoss > 0 ? fmt(row.paidOrLoss) : '—'}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-2">
                      <span className="text-muted-foreground">Due Profit Balance</span>
                      <span className="font-mono font-semibold text-foreground">
                        {fmt(row.runningBalance)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Personal Loan Statement */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">3. Partner Personal Loan Statement (Separate from Business Loan)</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Desktop Table */}
          <div className="hidden md:block print:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Loan Given</TableHead>
                  <TableHead className="text-right">Repaid</TableHead>
                  <TableHead className="text-right">Loan Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loanStatement.map((row: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell>{new Date(row.date).toLocaleDateString()}</TableCell>
                    <TableCell className="font-mono text-xs">{row.transactionCode}</TableCell>
                    <TableCell className="text-xs">{row.type}</TableCell>
                    <TableCell>{row.description}</TableCell>
                    <TableCell className="text-right font-mono">{row.loanIn > 0 ? fmt(row.loanIn) : '—'}</TableCell>
                    <TableCell className="text-right font-mono">{row.repaid > 0 ? fmt(row.repaid) : '—'}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{fmt(row.runningBalance)}</TableCell>
                  </TableRow>
                ))}
                {loanStatement.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-4">No personal loan entries.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden print:hidden space-y-3">
            {loanStatement.length === 0 ? (
              <p className="text-center text-muted-foreground py-4 text-sm">No personal loan entries.</p>
            ) : (
              loanStatement.map((row: any, i: number) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-primary block truncate">
                        {row.transactionCode}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(row.date).toLocaleDateString()}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {row.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">{row.description}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Loan Given</span>
                      <span className="font-mono font-medium text-primary">
                        {row.loanIn > 0 ? fmt(row.loanIn) : '—'}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Repaid</span>
                      <span className="font-mono font-medium text-destructive">
                        {row.repaid > 0 ? fmt(row.repaid) : '—'}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-2">
                      <span className="text-muted-foreground">Loan Balance</span>
                      <span className="font-mono font-semibold text-foreground">
                        {fmt(row.runningBalance)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
