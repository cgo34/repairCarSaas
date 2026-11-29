// Couleur par type de réparation, partagée par la vue voiture 2D (pastilles) et la vue 3D (panneaux)
const REPAIR_TYPE_COLORS: Record<string, string> = {
  echange: '#0d63d8',
  dsp: '#2fa33a',
  dap: '#ff8c00',
};

export const DEFAULT_REPAIR_TYPE_COLOR = '#3b4fd8';

export const getRepairTypeColor = (code?: string): string => REPAIR_TYPE_COLORS[code?.toLowerCase() ?? ''] ?? DEFAULT_REPAIR_TYPE_COLOR;
