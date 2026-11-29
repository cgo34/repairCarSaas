export interface OrganizationProfileRequiredFields {
  company_name?: string | null;
  legal_form?: string | null;
  siren?: string | null;
  siret?: string | null;
  tva_number?: string | null;
  capital?: number | string | null;
  address?: string | null;
  zip_code?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  iban?: string | null;
  bic?: string | null;
  payment_delay?: number | null;
  late_payment_penalty?: number | string | null;
  recovery_fee?: number | string | null;
}

export type OrganizationRequiredField = keyof OrganizationProfileRequiredFields;

// Every legal setting is mandatory except website, IBAN, BIC and VAT number (VAT-exempt businesses).
// The share capital is only required for companies, not for sole proprietorships.
const FORMS_WITHOUT_CAPITAL = ['EI', 'EIRL', 'Auto-entrepreneur'];
export const ORGANIZATION_REQUIRED_FIELDS: OrganizationRequiredField[] = [
  'company_name',
  'legal_form',
  'siren',
  'siret',
  'address',
  'zip_code',
  'city',
  'country',
  'phone',
  'email',
  'payment_delay',
  'late_payment_penalty',
  'recovery_fee',
];

const isFilled = (value: unknown): boolean =>
  value !== null && value !== undefined && String(value).trim() !== '';

export function getMissingOrganizationFields(
  profile: OrganizationProfileRequiredFields | null,
): OrganizationRequiredField[] {
  if (!profile) return [...ORGANIZATION_REQUIRED_FIELDS];
  const required: OrganizationRequiredField[] = FORMS_WITHOUT_CAPITAL.includes(profile.legal_form ?? '')
    ? ORGANIZATION_REQUIRED_FIELDS
    : [...ORGANIZATION_REQUIRED_FIELDS, 'capital'];
  return required.filter((field) => !isFilled(profile[field]));
}

export function isOrganizationProfileComplete(profile: OrganizationProfileRequiredFields | null): boolean {
  return getMissingOrganizationFields(profile).length === 0;
}

export const INCOMPLETE_ORGANIZATION_PROFILE_ERROR = 'INCOMPLETE_ORGANIZATION_PROFILE';

export class IncompleteOrganizationProfileError extends Error {
  constructor(public readonly missingFields: OrganizationRequiredField[]) {
    super(INCOMPLETE_ORGANIZATION_PROFILE_ERROR);
    this.name = 'IncompleteOrganizationProfileError';
  }
}

export function assertOrganizationProfileComplete(profile: OrganizationProfileRequiredFields | null): void {
  const missing = getMissingOrganizationFields(profile);
  if (missing.length) throw new IncompleteOrganizationProfileError(missing);
}
