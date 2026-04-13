import type { ColumnDetection } from '../types';
import {
  FIRST_NAME_ALIASES,
  LAST_NAME_ALIASES,
  MIDDLE_NAME_ALIASES,
  NAME_ALIASES,
  NAME_PREFIX_ALIASES,
  NON_VALUE_PHONE_SUFFIXES,
  ORGANIZATION_NAME_ALIASES,
  PHONE_KEYWORDS,
} from './constants';

const normalizeHeader = (header: string): string =>
  header
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const scoreAlias = (header: string, aliases: string[]): number => {
  const normalizedHeader = normalizeHeader(header);

  if (aliases.includes(normalizedHeader)) {
    return 100;
  }

  return aliases.reduce((bestScore, alias) => {
    if (normalizedHeader.startsWith(alias)) {
      return Math.max(bestScore, 80);
    }

    if (normalizedHeader.includes(alias)) {
      return Math.max(bestScore, 60);
    }

    return bestScore;
  }, 0);
};

const isPhoneValueColumn = (header: string): boolean => {
  const normalizedHeader = normalizeHeader(header);

  if (!PHONE_KEYWORDS.some((keyword) => normalizedHeader.includes(keyword))) {
    return false;
  }

  if (NON_VALUE_PHONE_SUFFIXES.some((keyword) => normalizedHeader.endsWith(keyword))) {
    return false;
  }

  if (normalizedHeader.includes(' - value')) {
    return true;
  }

  if (normalizedHeader === 'phone number' || normalizedHeader === 'mobile') {
    return true;
  }

  return true;
};

const pickBestColumn = (headers: string[], aliases: string[]): string | undefined => {
  return headers
    .map((header) => ({ header, score: scoreAlias(header, aliases) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.header.localeCompare(right.header))[0]?.header;
};

export const detectColumns = (headers: string[]): ColumnDetection => {
  const phoneColumns = headers.filter(isPhoneValueColumn);

  return {
    nameColumn: pickBestColumn(headers, NAME_ALIASES),
    namePrefixColumn: pickBestColumn(headers, NAME_PREFIX_ALIASES),
    firstNameColumn: pickBestColumn(headers, FIRST_NAME_ALIASES),
    middleNameColumn: pickBestColumn(headers, MIDDLE_NAME_ALIASES),
    lastNameColumn: pickBestColumn(headers, LAST_NAME_ALIASES),
    organizationNameColumn: pickBestColumn(headers, ORGANIZATION_NAME_ALIASES),
    phoneColumns,
  };
};
