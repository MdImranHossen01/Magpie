export interface AuthVersionMeta {
  id: 'v1' | 'v2' | 'v3' | 'v4';
  label: string;
}

export const AUTH_PAGE_VERSIONS: AuthVersionMeta[] = [
  { id: 'v1', label: 'Version 1 — Classic Card' },
  { id: 'v2', label: 'Version 2 — Animated Photo Wall' },
  { id: 'v3', label: 'Version 3 — Glassmorphism Orbs' },
  { id: 'v4', label: 'Version 4 — Split Image Banner' },
];
