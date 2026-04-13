import type { CountryCode } from 'libphonenumber-js';

export const SUPPORTED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];

export const DEFAULT_COUNTRY: CountryCode = 'MY';
export const DEFAULT_GROUP_SIZE = 250;

export const NAME_ALIASES = [
  'name',
  'full name',
  'display name',
  'contact name',
];

export const FIRST_NAME_ALIASES = [
  'first name',
  'given name',
  'given',
  'forename',
];

export const MIDDLE_NAME_ALIASES = [
  'middle name',
  'additional name',
  'middle',
];

export const LAST_NAME_ALIASES = [
  'last name',
  'family name',
  'surname',
  'family',
];

export const NAME_PREFIX_ALIASES = [
  'name prefix',
  'prefix',
  'honorific prefix',
];

export const ORGANIZATION_NAME_ALIASES = [
  'organization name',
  'company',
  'company name',
  'organization',
];

export const PHONE_KEYWORDS = [
  'phone',
  'mobile',
  'cell',
  'telephone',
  'tel',
  'whatsapp',
];

export const NON_VALUE_PHONE_SUFFIXES = ['type', 'label', 'formatted', 'extension'];
