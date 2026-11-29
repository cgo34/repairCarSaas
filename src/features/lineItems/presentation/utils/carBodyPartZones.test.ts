import { describe, expect, it } from 'vitest';
import { getCarZone } from './carBodyPartZones';

describe('getCarZone', () => {
  it.each([
    ['Capot', 'hood'],
    ['Toit', 'roof'],
    ['Hayon', 'trunk'],
    ['Pare-chocs avant', 'bumper-front'],
    ['Pare-chocs arrière', 'bumper-rear'],
    ['Porte avant gauche', 'door-front-left'],
    ['Porte arrière droite', 'door-rear-right'],
    ['Aile avant droite', 'fender-right'],
    ['Aile arrière gauche', 'quarter-left'],
    ['Rétroviseur gauche', 'mirror-left'],
  ])('maps "%s" to %s', (name, zone) => {
    expect(getCarZone(name)).toBe(zone);
  });

  it('returns undefined for unknown parts or missing side', () => {
    expect(getCarZone('Jante')).toBeUndefined();
    expect(getCarZone('Porte avant')).toBeUndefined();
  });
});
