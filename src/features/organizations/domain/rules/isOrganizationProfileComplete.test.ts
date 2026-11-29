import { describe, it, expect } from 'vitest';
import {
  assertOrganizationProfileComplete,
  getMissingOrganizationFields,
  IncompleteOrganizationProfileError,
  isOrganizationProfileComplete,
} from '@/features/organizations/domain/rules/isOrganizationProfileComplete';

const completeProfile = {
  company_name: 'Acme',
  legal_form: 'SARL',
  siren: '123456789',
  siret: '12345678900011',
  tva_number: 'FR123',
  capital: 1000,
  address: '1 rue X',
  zip_code: '34000',
  city: 'Montpellier',
  country: 'FR',
  phone: '0600000000',
  email: 'a@b.fr',
  iban: 'FR76',
  bic: 'BNPAFRPP',
  payment_delay: 30,
  late_payment_penalty: 10,
  recovery_fee: 40,
};

describe('isOrganizationProfileComplete', () => {
  it('accepts a fully filled profile', () => {
    expect(isOrganizationProfileComplete(completeProfile)).toBe(true);
  });

  it('accepts zero values', () => {
    expect(isOrganizationProfileComplete({ ...completeProfile, capital: 0, recovery_fee: 0 })).toBe(true);
  });

  it('rejects a null profile', () => {
    expect(isOrganizationProfileComplete(null)).toBe(false);
  });

  it('lists blank and missing fields', () => {
    expect(getMissingOrganizationFields({ ...completeProfile, siret: '  ', phone: null })).toEqual(['siret', 'phone']);
  });

  it('does not require VAT number, and capital only for companies', () => {
    expect(isOrganizationProfileComplete({ ...completeProfile, tva_number: null })).toBe(true);
    expect(isOrganizationProfileComplete({ ...completeProfile, capital: null })).toBe(false);
    expect(isOrganizationProfileComplete({ ...completeProfile, legal_form: 'EI', capital: null })).toBe(true);
  });

  it('throws a typed error carrying the missing fields', () => {
    try {
      assertOrganizationProfileComplete({ ...completeProfile, city: '' });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(IncompleteOrganizationProfileError);
      expect((e as IncompleteOrganizationProfileError).missingFields).toEqual(['city']);
    }
  });
});
