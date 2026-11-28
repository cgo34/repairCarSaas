import { ref } from 'vue'
import type { IAuthState } from '@/features/auth/presentation/state/IAuthState'
import type { ICountQuotesThisMonthUseCase } from '@/features/quotes/application/useCases/CountQuotesThisMonthUseCase'
import type { ICountInvoicesThisMonthUseCase } from '@/features/invoices/application/useCases/CountInvoicesThisMonthUseCase'

export interface UsePlanUsageDependencies {
  authState: IAuthState
  countQuotesThisMonth: ICountQuotesThisMonthUseCase
  countInvoicesThisMonth: ICountInvoicesThisMonthUseCase
}

// Monthly consumption of the quotas, to compare with the limits from useFeatureAccess
export function createUsePlanUsage(deps: UsePlanUsageDependencies) {
  const { authState, countQuotesThisMonth, countInvoicesThisMonth } = deps

  const quotesUsed = ref(0)
  const invoicesUsed = ref(0)

  const load = async (): Promise<void> => {
    const orgId = authState.userContext.value?.organization.id
    if (!orgId) return
    const [quotes, invoices] = await Promise.allSettled([
      countQuotesThisMonth.execute(orgId),
      countInvoicesThisMonth.execute(orgId),
    ])
    if (quotes.status === 'fulfilled') quotesUsed.value = quotes.value
    if (invoices.status === 'fulfilled') invoicesUsed.value = invoices.value
  }

  return { quotesUsed, invoicesUsed, load }
}
