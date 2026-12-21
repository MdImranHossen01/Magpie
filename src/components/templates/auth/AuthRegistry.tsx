export interface AuthVersionMeta {
  id: 'v1' | 'v2';
  label: string;
}

export const AUTH_PAGE_VERSIONS: AuthVersionMeta[] = [
  { id: 'v1', label: 'Version 1 — Classic Card' },
  { id: 'v2', label: 'Version 2 — Animated Photo Wall' },
];
