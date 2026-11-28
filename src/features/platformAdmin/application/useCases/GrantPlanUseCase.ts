import type { GrantablePlan, PremiumGrantDuration } from '@/features/platformAdmin/application/dtos/PremiumGrantDuration';
import type { IPlatformOrganizationRepository } from '@/features/platformAdmin/application/ports/repositories/IPlatformOrganizationRepository';

export interface IGrantPlanUseCase {
  execute(organizationId: string, planCode: GrantablePlan, duration: PremiumGrantDuration): Promise<void>;
}

export class GrantPlanUseCase implements IGrantPlanUseCase {
  constructor(private readonly repository: IPlatformOrganizationRepository) {}

  execute(organizationId: string, planCode: GrantablePlan, duration: PremiumGrantDuration): Promise<void> {
    return this.repository.grantPlan(organizationId, planCode, duration);
  }
}
