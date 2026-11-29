export type CarZone =
  | 'hood'
  | 'roof'
  | 'trunk'
  | 'bumper-front'
  | 'bumper-rear'
  | 'door-front-left'
  | 'door-front-right'
  | 'door-rear-left'
  | 'door-rear-right'
  | 'fender-left'
  | 'fender-right'
  | 'quarter-left'
  | 'quarter-right'
  | 'mirror-left'
  | 'mirror-right';

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

// Les éléments de carrosserie sont définis par l'utilisateur en base : on les rattache à une zone du modèle 3D par mots-clés.
export const getCarZone = (bodyPartName: string): CarZone | undefined => {
  const name = normalize(bodyPartName);
  const left = /gauche|\bg\b/.test(name);
  const right = /droit|\bd\b/.test(name);
  const rear = /arriere|\bar\b/.test(name);
  const side = (l: CarZone, r: CarZone): CarZone | undefined => (left ? l : right ? r : undefined);

  if (/retro/.test(name)) return side('mirror-left', 'mirror-right');
  if (/pare.?chocs?/.test(name)) return rear ? 'bumper-rear' : 'bumper-front';
  if (/capot/.test(name)) return 'hood';
  if (/toit|pavillon/.test(name)) return 'roof';
  if (/coffre|hayon/.test(name)) return 'trunk';
  if (/porte/.test(name)) {
    return rear ? side('door-rear-left', 'door-rear-right') : side('door-front-left', 'door-front-right');
  }
  if (/aile/.test(name)) {
    return rear ? side('quarter-left', 'quarter-right') : side('fender-left', 'fender-right');
  }
  return undefined;
};
