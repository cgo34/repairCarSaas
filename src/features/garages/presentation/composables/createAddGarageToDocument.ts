import { IAuthState } from '@/features/auth/presentation/state/IAuthState';
import { IGarageUseCase } from '@/features/garages/application/useCases/GarageUseCase';
import { PlanLimitError } from '@/features/featureAccess/domain/errors/PlanLimitError';
import { GarageMapper } from '@/features/garages/presentation/mappers/GarageMapper';
import { GarageViewModel } from '@/features/garages/presentation/models/GarageViewModel';

export interface AddGarageToDocumentDeps {
  authState: IAuthState;
  garageUseCase: IGarageUseCase;
  isLimitReached: (usage: number) => boolean;
}

/**
 * Resolves the garage entered in the "new garage" dialog of a quote/invoice:
 * saved into the organization's garages when the plan quota allows it,
 * otherwise kept as a one-off garage used only by the document.
 */
export function createAddGarageToDocument({ authState, garageUseCase, isLimitReached }: AddGarageToDocumentDeps) {
  const resolveGarage = async (garage: GarageViewModel): Promise<GarageViewModel> => {
    const organizationId = authState.userContext.value?.organization.id ?? '';

    try {
      const existing = await garageUseCase.getGaragesByOrganizationId(organizationId);
      if (isLimitReached(existing.length)) return garage;

      const dto = GarageMapper.viewToDto(garage);
      dto.organization_id = organizationId;
      const created = await garageUseCase.create(dto);
      return GarageMapper.dtoToView(created);
    } catch (e) {
      if (e instanceof PlanLimitError) return garage;
      throw e;
    }
  };

  return { resolveGarage };
}
