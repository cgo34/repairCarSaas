const PLAN_COLORS: Record<string, string> = {
  ESSENTIAL: 'grey',
  PRO: 'primary',
  BUSINESS: 'success',
};

export function planColor(code?: string | null): string {
  return PLAN_COLORS[(code ?? 'ESSENTIAL').toUpperCase()] ?? 'grey';
}
