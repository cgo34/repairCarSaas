import { container } from '@/app/di/container';
import { SYMBOLS } from '@/app/di/tokens';
import { IAuthState } from '@/features/auth/presentation/state/IAuthState';
import { useFeatureAccess } from '@/features/featureAccess/composition/useFeatureAccess';
import { IGarageUseCase } from '@/features/garages/application/useCases/GarageUseCase';
import { createAddGarageToDocument } from '@/features/garages/presentation/composables/createAddGarageToDocument';

export function useAddGarageToDocument() {
  const { isLimitReached } = useFeatureAccess();

  return createAddGarageToDocument({
    authState: container.get<IAuthState>(SYMBOLS.States.AuthState),
    garageUseCase: container.get<IGarageUseCase>(SYMBOLS.UseCases.Garage),
    isLimitReached: (usage) => isLimitReached('max_garages', usage),
  });
}
