import { ref, type Ref } from 'vue';
import type { PlatformOrganizationDto } from '@/features/platformAdmin/application/dtos/PlatformOrganizationDto';
import type { IListPlatformOrganizationsUseCase } from '@/features/platformAdmin/application/useCases/ListPlatformOrganizationsUseCase';
import type { IGrantPlanUseCase } from '@/features/platformAdmin/application/useCases/GrantPlanUseCase';
import type { IGrantFeatureUseCase } from '@/features/platformAdmin/application/useCases/GrantFeatureUseCase';
import type { ISetOrganizationDemoUseCase } from '@/features/platformAdmin/application/useCases/SetOrganizationDemoUseCase';
import type { FeatureGrantDuration } from '@/features/platformAdmin/application/dtos/FeatureGrant';
import type { GrantablePlan, PremiumGrantDuration } from '@/features/platformAdmin/application/dtos/PremiumGrantDuration';

export interface IUsePlatformOrganizations {
  organizations: Ref<PlatformOrganizationDto[]>;
  isLoading: Ref<boolean>;
  error: Ref<string | null>;
  load(): Promise<void>;
  grantPlan(organizationId: string, planCode: GrantablePlan, duration: PremiumGrantDuration): Promise<boolean>;
  grantFeature(organizationId: string, featureKey: string, duration: FeatureGrantDuration): Promise<boolean>;
  setDemo(organizationId: string, isDemo: boolean): Promise<boolean>;
}

export interface UsePlatformOrganizationsDependencies {
  setOrganizationDemoUseCase: ISetOrganizationDemoUseCase;
  listPlatformOrganizationsUseCase: IListPlatformOrganizationsUseCase;
  grantPlanUseCase: IGrantPlanUseCase;
  grantFeatureUseCase: IGrantFeatureUseCase;
}

export function createUsePlatformOrganizations(deps: UsePlatformOrganizationsDependencies): IUsePlatformOrganizations {
  const organizations = ref<PlatformOrganizationDto[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);

  const toMessage = (e: unknown): string =>
    e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);

  const load = async (): Promise<void> => {
    isLoading.value = true;
    error.value = null;
    try {
      organizations.value = await deps.listPlatformOrganizationsUseCase.execute();
    } catch (e) {
      error.value = toMessage(e);
    } finally {
      isLoading.value = false;
    }
  };

  const grantPlan = async (organizationId: string, planCode: GrantablePlan, duration: PremiumGrantDuration): Promise<boolean> => {
    error.value = null;
    try {
      await deps.grantPlanUseCase.execute(organizationId, planCode, duration);
    } catch (e) {
      error.value = toMessage(e);
      return false;
    }
    await load();
    return true;
  };

  const grantFeature = async (organizationId: string, featureKey: string, duration: FeatureGrantDuration): Promise<boolean> => {
    error.value = null;
    try {
      await deps.grantFeatureUseCase.execute(organizationId, featureKey, duration);
    } catch (e) {
      error.value = toMessage(e);
      return false;
    }
    return true;
  };

  const setDemo = async (organizationId: string, isDemo: boolean): Promise<boolean> => {
    error.value = null;
    try {
      await deps.setOrganizationDemoUseCase.execute(organizationId, isDemo);
    } catch (e) {
      error.value = toMessage(e);
      return false;
    }
    await load();
    return true;
  };

  return { organizations, isLoading, error, load, grantPlan, grantFeature, setDemo };
}
