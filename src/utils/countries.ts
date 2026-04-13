import { getCountries } from 'libphonenumber-js';

const displayNames = typeof Intl.DisplayNames !== 'undefined' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;

export const COUNTRY_OPTIONS = getCountries()
  .map((code) => ({
    code,
    label: `${displayNames?.of(code) ?? code} (${code})`,
  }))
  .sort((left, right) => left.label.localeCompare(right.label));
