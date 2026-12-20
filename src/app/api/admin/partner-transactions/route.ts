import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import Partner from '@/models/Partner';
import PartnerTransaction, {
  PartnerLedgerType,
  PartnerTransactionType,
} from '@/models/PartnerTransaction';
import LedgerAccount from '@/models/LedgerAccount';
import {
  applyApprovedPartnerTransaction,
  validateCapitalReturnSafety,
} from '@/lib/partnerLedgerHelper';
import { logActivity } from '@/lib/activityLogger';
import {
  canApproveFinancials,
  canManageAccounting,
  canViewPartners,
  generateCode,
  getEffectiveRole,
} from '@/lib/magpiePermissions';

const TX_META: Record<
  PartnerTransactionType,
  { ledgerType: PartnerLedgerType; direction: 'in' | 'out' }
> = {
  initial_investment: { ledgerType: 'capital', direction: 'in' },
  additional_investment: { ledgerType: 'capital', direction: 'in' },
  capital_withdrawal: { ledgerType: 'withdrawal', direction: 'out' },
  capital_return: { ledgerType: 'capital', direction: 'out' },
  profit_distribution: { ledgerType: 'profit', direction: 'in' },
  profit_payout: { ledgerType: 'withdrawal', direction: 'out' },
  loss_allocation: { ledgerType: 'profit', direction: 'out' },
  partner_loan_in: { ledgerType: 'loan', direction: 'in' },
  partner_loan_repayment: { ledgerType: 'loan', direction: 'out' },
};

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canViewPartners(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const role = getEffectiveRole(session);
  const { searchParams } = new URL(request.url);
  const partnerId = searchParams.get('partnerId');
  const ledgerType = searchParams.get('ledgerType');
  const approvalStatus = searchParams.get('approvalStatus');

  const query: any = {};

  if (role === 'partner') {
    const email = session?.user?.email?.toLowerCase();
    const myPartner = await Partner.findOne({ email }).lean();
    if (!myPartner) {
      return NextResponse.json({ success: true, transactions: [] });
    }
    query.partnerId = myPartner._id;
  } else if (partnerId && partnerId !== 'all') {
    query.partnerId = partnerId;
  }

  if (ledgerType && ledgerType !== 'all') query.ledgerType = ledgerType;
  if (approvalStatus && approvalStatus !== 'all') query.approvalStatus = approvalStatus;

  const [transactions, accounts] = await Promise.all([
    PartnerTransaction.find(query).sort({ effectiveDate: -1, createdAt: -1 }).limit(300).lean(),
    LedgerAccount.find({ resellerId: null }).sort({ name: 1 }).lean(),
  ]);

  return NextResponse.json({ success: true, transactions, accounts });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageAccounting(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      partnerId,
      transactionType,
      amount,
      effectiveDate,
      ledgerAccountId,
      paymentMethod,
      description,
      autoApprove,
    } = body;

    if (!partnerId || !transactionType || !amount || Number(amount) <= 0 || !description?.trim()) {
      return NextResponse.json(
        { error: 'partnerId, transactionType, positive amount, and description are required' },
        { status: 400 }
      );
    }

    const meta = TX_META[transactionType as PartnerTransactionType];
    if (!meta) {
      return NextResponse.json({ error: 'Invalid transactionType' }, { status: 400 });
    }

    await dbConnect();
    const partner = await Partner.findById(partnerId);
    if (!partner) {
      return NextResponse.json({ error: 'Partner not found' }, { status: 404 });
    }

    // Capital Return / Withdrawal: Outstanding Liability & Cash Flow Safety Check
    let liquidityCheck = null;
    if (transactionType === 'capital_return' || transactionType === 'capital_withdrawal') {
      liquidityCheck = await validateCapitalReturnSafety(String(partner._id), Number(amount));
      if (!liquidityCheck.safe && !body.forceOverride) {
        return NextResponse.json(
          {
            error: liquidityCheck.warnings[0] || 'Capital return failed liquidity/liability safety check',
            liquidityCheck,
          },
          { status: 400 }
        );
      }
    }

    let ledgerAccountName = '';
    if (ledgerAccountId) {
      const acc = await LedgerAccount.findById(ledgerAccountId).lean();
      if (acc) ledgerAccountName = (acc as any).name;
    }

    const shouldApproveNow = Boolean(autoApprove) && canApproveFinancials(session);

    const tx = await PartnerTransaction.create({
      transactionCode: generateCode('PTX'),
      partnerId: partner._id,
      partnerName: partner.name,
      ledgerType: meta.ledgerType,
      transactionType,
      amount: Number(amount),
      direction: meta.direction,
      effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
      ledgerAccountId: ledgerAccountId || null,
      ledgerAccountName,
      paymentMethod: paymentMethod || 'Cash',
      description: description.trim(),
      approvalStatus: shouldApproveNow ? 'approved' : 'pending',
      requestedBy: (session?.user as any)?.id || null,
      requestedByEmail: session?.user?.email || undefined,
      approvedBy: shouldApproveNow ? (session?.user as any)?.id || null : null,
      approvedByEmail: shouldApproveNow ? session?.user?.email || undefined : undefined,
      approvedAt: shouldApproveNow ? new Date() : null,
      isLocked: shouldApproveNow,
    });

    if (shouldApproveNow) {
      await applyApprovedPartnerTransaction(tx);
    }

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: shouldApproveNow ? 'CREATE_AND_APPROVE_PARTNER_TX' : 'REQUEST_PARTNER_TX',
      resource: 'PartnerTransaction',
      resourceId: String(tx._id),
      details: {
        transactionCode: tx.transactionCode,
        partnerName: partner.name,
        ledgerType: tx.ledgerType,
        transactionType: tx.transactionType,
        amount: tx.amount,
        approvalStatus: tx.approvalStatus,
      },
    });

    return NextResponse.json({ success: true, transaction: tx }, { status: 201 });
  } catch (err: any) {
    console.error('[PartnerTransactions POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to record partner transaction' }, { status: 500 });
  }
}
