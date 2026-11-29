import { IAuthState } from '@/features/auth/presentation/state/IAuthState';
import { IGarageUseCase } from '@/features/garages/application/useCases/GarageUseCase';
import { container } from '@/app/di/container';
import { SYMBOLS } from '@/app/di/tokens';

export function useGarageDialogDependencies() {
  return {
    authState: container.get<IAuthState>(SYMBOLS.States.AuthState),
    garageUseCase: container.get<IGarageUseCase>(SYMBOLS.UseCases.Garage),
  };
}
