import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import { reverseJournalEntry } from '@/lib/doubleEntryAccounting';
import { canApproveFinancials, canManageAccounting } from '@/lib/magpiePermissions';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!canManageAccounting(session) && !canApproveFinancials(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const reason = body?.reason;

    if (!reason?.trim()) {
      return NextResponse.json(
        { error: 'Mandatory reversal reason is required.' },
        { status: 400 }
      );
    }

    await dbConnect();
    const reversalEntry = await reverseJournalEntry(id, reason, {
      userId: (session?.user as any)?.id || null,
      userEmail: session?.user?.email || undefined,
    });

    return NextResponse.json({ success: true, reversalEntry });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to reverse entry' }, { status: 400 });
  }
}
