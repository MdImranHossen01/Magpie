import { Session } from 'next-auth';

export type MagpieRole =
  | 'super_admin'
  | 'admin'
  | 'partner'
  | 'accountant'
  | 'staff'
  | 'manager'
  | 'moderator'
  | 'reseller'
  | 'user';

export const ADMIN_PANEL_ROLES: MagpieRole[] = [
  'super_admin',
  'admin',
  'partner',
  'accountant',
  'staff',
  'manager',
  'moderator',
];

export function getEffectiveRole(session: Session | null): MagpieRole {
  const email = session?.user?.email?.toLowerCase();
  if (email === 'imranshuvo101@gmail.com') return 'super_admin';
  return ((session?.user as any)?.role as MagpieRole) || 'user';
}

export function canAccessAdminPanel(session: Session | null): boolean {
  if (!session?.user) return false;
  return ADMIN_PANEL_ROLES.includes(getEffectiveRole(session));
}

export function isSuperOrAdmin(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return role === 'super_admin' || role === 'admin';
}

export function canManagePartners(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return role === 'super_admin' || role === 'admin';
}

export function canViewPartners(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return role === 'super_admin' || role === 'admin' || role === 'partner' || role === 'accountant';
}

export function canApproveFinancials(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return role === 'super_admin' || role === 'admin';
}

export function canManageAccounting(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return role === 'super_admin' || role === 'admin' || role === 'accountant';
}

export function canViewFinancialReports(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return role === 'super_admin' || role === 'admin' || role === 'accountant' || role === 'partner';
}

export function canManageCorporateOrders(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'accountant' ||
    role === 'staff' ||
    role === 'manager'
  );
}

export function canManageCatalogAndQuotations(session: Session | null): boolean {
  const role = getEffectiveRole(session);
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'staff' ||
    role === 'manager' ||
    role === 'moderator'
  );
}

export function generateCode(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ts = String(now.getTime()).slice(-3);
  return `${prefix}-${y}-${rand}${ts}`;
}
