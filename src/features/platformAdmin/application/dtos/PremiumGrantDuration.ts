export type GrantablePlan = 'PRO' | 'BUSINESS';

export const GRANTABLE_PLANS: readonly GrantablePlan[] = ['PRO', 'BUSINESS'];

export type PremiumGrantDuration = 'minute' | 'week' | 'month' | 'unlimited';

export const PREMIUM_GRANT_DURATIONS: readonly PremiumGrantDuration[] = ['minute', 'week', 'month', 'unlimited'];
