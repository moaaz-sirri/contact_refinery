import { parsePhoneNumberFromString } from 'libphonenumber-js';
import type { CountryCode } from 'libphonenumber-js';

export const sanitizePhoneInput = (value: string): string =>
  value
    .trim()
    .replace(/^'+/, '')
    .replace(/[^\d+]/g, '')
    .replace(/^00/, '+');

export const normalizePhoneNumber = (
  rawPhone: string,
  defaultCountry: CountryCode,
): {
  cleanedPhone: string;
  countryDetected: string;
  detectedCountryCode: string;
  status: 'Valid' | 'Invalid' | 'Could not parse' | 'Missing phone number';
  notes: string;
  validationReason: string;
  normalizationMethod: string;
  defaultCountryUsed: boolean;
} => {
  const trimmedPhone = rawPhone.trim();
  if (!trimmedPhone) {
    return {
      cleanedPhone: '',
      countryDetected: '',
      detectedCountryCode: '',
      status: 'Missing phone number',
      notes: 'No phone number found in the detected phone fields.',
      validationReason: 'Missing phone number',
      normalizationMethod: 'No phone number available',
      defaultCountryUsed: false,
    };
  }

  const sanitizedPhone = sanitizePhoneInput(trimmedPhone);
  const defaultCountryUsed = !sanitizedPhone.startsWith('+');
  if (!sanitizedPhone) {
    return {
      cleanedPhone: '',
      countryDetected: '',
      detectedCountryCode: '',
      status: 'Could not parse',
      notes: 'The phone number contains no usable digits after cleanup.',
      validationReason: 'No usable digits after cleanup',
      normalizationMethod: 'Sanitized input contained no parseable digits',
      defaultCountryUsed,
    };
  }

  const parsed = sanitizedPhone.startsWith('+')
    ? parsePhoneNumberFromString(sanitizedPhone)
    : parsePhoneNumberFromString(sanitizedPhone, defaultCountry);

  if (!parsed) {
    return {
      cleanedPhone: '',
      countryDetected: '',
      detectedCountryCode: '',
      status: 'Could not parse',
      notes: `The phone number could not be parsed with ${defaultCountry} as the fallback country.`,
      validationReason: `Could not parse with fallback country ${defaultCountry}`,
      normalizationMethod: defaultCountryUsed
        ? `Parsed with fallback country ${defaultCountry}`
        : 'Parsed from explicit international prefix',
      defaultCountryUsed,
    };
  }

  if (!parsed.isValid()) {
    return {
      cleanedPhone: parsed.number || '',
      countryDetected: parsed.country ?? '',
      detectedCountryCode: parsed.country ?? '',
      status: 'Invalid',
      notes: 'The phone number was parsed but failed validation.',
      validationReason: 'Parsed but failed validation',
      normalizationMethod: defaultCountryUsed
        ? `Fallback country ${defaultCountry} parse`
        : 'International prefix parse',
      defaultCountryUsed,
    };
  }

  return {
    cleanedPhone: parsed.number,
    countryDetected: parsed.country ?? '',
    detectedCountryCode: parsed.country ?? '',
    status: 'Valid',
    notes: parsed.country ? `Normalized using detected country ${parsed.country}.` : 'Normalized successfully.',
    validationReason: 'Validated successfully',
    normalizationMethod: defaultCountryUsed
      ? `Fallback country ${defaultCountry} parse`
      : 'International prefix parse',
    defaultCountryUsed,
  };
};
