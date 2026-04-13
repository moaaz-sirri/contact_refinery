import type { ColumnDetection, RawRow } from '../types';

const compactWhitespace = (value: string): string => value.replace(/\s+/g, ' ').trim();

const formatGeneratedName = (sequence: number): string => `Contact ${String(sequence).padStart(3, '0')}`;

const toTitleCase = (value: string): string =>
  compactWhitespace(value)
    .toLowerCase()
    .replace(/\b([a-z\u00c0-\u024f])([a-z\u00c0-\u024f']*)/gu, (_, first: string, rest: string) =>
      `${first.toUpperCase()}${rest}`,
    );

export const normalizeContactName = (
  row: RawRow,
  detection: ColumnDetection,
  fallbackSequence: number,
): { originalName: string; finalName: string; nameGenerated: boolean; organizationName: string } => {
  const directName = detection.nameColumn ? compactWhitespace(row[detection.nameColumn] ?? '') : '';
  const namePrefix = detection.namePrefixColumn ? compactWhitespace(row[detection.namePrefixColumn] ?? '') : '';
  const firstName = detection.firstNameColumn ? compactWhitespace(row[detection.firstNameColumn] ?? '') : '';
  const middleName = detection.middleNameColumn ? compactWhitespace(row[detection.middleNameColumn] ?? '') : '';
  const lastName = detection.lastNameColumn ? compactWhitespace(row[detection.lastNameColumn] ?? '') : '';
  const organizationName = detection.organizationNameColumn
    ? compactWhitespace(row[detection.organizationNameColumn] ?? '')
    : '';

  const hasStructuredNameParts = [namePrefix, firstName, middleName, lastName].some(Boolean);
  const structuredName = compactWhitespace(
    [namePrefix, firstName, middleName, lastName].filter(Boolean).join(' '),
  );
  const originalName = hasStructuredNameParts ? structuredName : directName;

  if (originalName) {
    return {
      originalName,
      finalName: toTitleCase(originalName),
      nameGenerated: false,
      organizationName,
    };
  }

  return {
    originalName: '',
    finalName: formatGeneratedName(fallbackSequence),
    nameGenerated: true,
    organizationName,
  };
};
