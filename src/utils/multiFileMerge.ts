import type { CountryCode } from 'libphonenumber-js';
import type { FileParseResult, MergedUploadSession, RawRow } from '../types';
import { detectColumns } from './columnDetection';
import { normalizePhoneNumber, sanitizePhoneInput } from './phoneNormalization';

const CANONICAL_NAME_HEADER = 'Name';
const CANONICAL_ORGANIZATION_HEADER = 'Organization Name';
const CANONICAL_PHONE_HEADER = 'Phone';
const CANONICAL_SOURCE_FILES_HEADER = 'Original File Name';

const compactWhitespace = (value: string): string => value.replace(/\s+/g, ' ').trim();

const formatTitleToken = (token: string): string => {
  if (!/[A-Za-zÀ-ɏ]/u.test(token)) {
    return token;
  }

  return token.replace(
    /([A-Za-zÀ-ɏ])([A-Za-zÀ-ɏ']*)/u,
    (_, first: string, rest: string) => `${first.toUpperCase()}${rest.toLowerCase()}`,
  );
};

const buildNameTokenKey = (token: string): string =>
  token
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();

const mergeUniqueTokens = (values: string[]): string => {
  const mergedTokens = values
    .flatMap((value) => compactWhitespace(value).split(/\s+/))
    .filter(Boolean)
    .reduce<string[]>((tokens, token) => {
      const tokenKey = buildNameTokenKey(token);
      const comparisonKey = tokenKey || token.toLowerCase();

      if (
        tokens.some((existingToken) => {
          const existingKey = buildNameTokenKey(existingToken);
          return (existingKey || existingToken.toLowerCase()) === comparisonKey;
        })
      ) {
        return tokens;
      }

      tokens.push(formatTitleToken(token));
      return tokens;
    }, []);

  if (mergedTokens.length > 0) {
    return mergedTokens.join(' ');
  }

  return values.map((value) => compactWhitespace(value)).find(Boolean) ?? '';
};

const mergeUniqueValues = (values: string[], separator: string): string =>
  values
    .map((value) => compactWhitespace(value))
    .filter(Boolean)
    .reduce<string[]>((mergedValues, value) => {
      if (mergedValues.some((existingValue) => existingValue.toLowerCase() === value.toLowerCase())) {
        return mergedValues;
      }

      mergedValues.push(value);
      return mergedValues;
    }, [])
    .join(separator);

const extractName = (row: RawRow, headers: ReturnType<typeof detectColumns>): string => {
  const directName = headers.nameColumn ? compactWhitespace(row[headers.nameColumn] ?? '') : '';
  if (directName) {
    return directName;
  }

  return compactWhitespace(
    [
      headers.namePrefixColumn ? row[headers.namePrefixColumn] ?? '' : '',
      headers.firstNameColumn ? row[headers.firstNameColumn] ?? '' : '',
      headers.middleNameColumn ? row[headers.middleNameColumn] ?? '' : '',
      headers.lastNameColumn ? row[headers.lastNameColumn] ?? '' : '',
    ]
      .filter(Boolean)
      .join(' '),
  );
};

const buildPhoneDedupKey = (rawPhone: string, defaultCountry: CountryCode): string => {
  const normalizedPhone = normalizePhoneNumber(rawPhone, defaultCountry);
  if (normalizedPhone.cleanedPhone) {
    return normalizedPhone.cleanedPhone;
  }

  return sanitizePhoneInput(rawPhone);
};

const toCanonicalRows = (
  parsedFiles: FileParseResult[],
): { rows: RawRow[]; missingPhoneRowCount: number } => {
  let missingPhoneRowCount = 0;

  const rows = parsedFiles.flatMap((parsedFile) => {
    const detectedColumns = detectColumns(parsedFile.headers);

    return parsedFile.rows.flatMap((row) => {
      const name = extractName(row, detectedColumns);
      const organizationName = detectedColumns.organizationNameColumn
        ? compactWhitespace(row[detectedColumns.organizationNameColumn] ?? '')
        : '';
      const phoneValues = detectedColumns.phoneColumns
        .map((column) => row[column] ?? '')
        .map((value) => compactWhitespace(value))
        .filter(Boolean);

      if (phoneValues.length === 0) {
        missingPhoneRowCount += 1;

        return [
          {
            [CANONICAL_NAME_HEADER]: name,
            [CANONICAL_ORGANIZATION_HEADER]: organizationName,
            [CANONICAL_PHONE_HEADER]: '',
            [CANONICAL_SOURCE_FILES_HEADER]: parsedFile.fileName,
          },
        ];
      }

      return phoneValues.map((phoneValue) => ({
        [CANONICAL_NAME_HEADER]: name,
        [CANONICAL_ORGANIZATION_HEADER]: organizationName,
        [CANONICAL_PHONE_HEADER]: phoneValue,
        [CANONICAL_SOURCE_FILES_HEADER]: parsedFile.fileName,
      }));
    });
  });

  return { rows, missingPhoneRowCount };
};

export const mergeParsedFiles = (
  parsedFiles: FileParseResult[],
  defaultCountry: CountryCode,
): MergedUploadSession | null => {
  if (parsedFiles.length === 0) {
    return null;
  }

  const { rows: canonicalRows, missingPhoneRowCount } = toCanonicalRows(parsedFiles);
  const deduplicatedRows: RawRow[] = [];
  const rowsByPhone = new Map<string, RawRow>();

  canonicalRows.forEach((row) => {
    const rawPhone = row[CANONICAL_PHONE_HEADER] ?? '';
    const dedupKey = rawPhone ? buildPhoneDedupKey(rawPhone, defaultCountry) : '';

    if (!dedupKey) {
      deduplicatedRows.push(row);
      return;
    }

    const existingRow = rowsByPhone.get(dedupKey);
    if (!existingRow) {
      rowsByPhone.set(dedupKey, { ...row });
      return;
    }

    existingRow[CANONICAL_NAME_HEADER] = mergeUniqueTokens([
      existingRow[CANONICAL_NAME_HEADER] ?? '',
      row[CANONICAL_NAME_HEADER] ?? '',
    ]);
    existingRow[CANONICAL_ORGANIZATION_HEADER] = mergeUniqueValues(
      [
        existingRow[CANONICAL_ORGANIZATION_HEADER] ?? '',
        row[CANONICAL_ORGANIZATION_HEADER] ?? '',
      ],
      ' / ',
    );
    existingRow[CANONICAL_SOURCE_FILES_HEADER] = mergeUniqueValues(
      [
        existingRow[CANONICAL_SOURCE_FILES_HEADER] ?? '',
        row[CANONICAL_SOURCE_FILES_HEADER] ?? '',
      ],
      ', ',
    );
    existingRow[CANONICAL_PHONE_HEADER] =
      compactWhitespace(existingRow[CANONICAL_PHONE_HEADER] ?? '') ||
      compactWhitespace(row[CANONICAL_PHONE_HEADER] ?? '');
  });

  const mergedRows = [...rowsByPhone.values(), ...deduplicatedRows];
  const totalSourceRows = parsedFiles.reduce((sum, file) => sum + file.rows.length, 0);
  const mergedFileName =
    parsedFiles.length === 1
      ? parsedFiles[0].fileName
      : `merged_${parsedFiles.length}_files.xlsx`;

  return {
    fileName: mergedFileName,
    sheetName: parsedFiles.length === 1 ? parsedFiles[0].sheetName : 'Merged Uploads',
    headers: [
      CANONICAL_NAME_HEADER,
      CANONICAL_ORGANIZATION_HEADER,
      CANONICAL_PHONE_HEADER,
      CANONICAL_SOURCE_FILES_HEADER,
    ],
    rows: mergedRows,
    sourceFiles: parsedFiles.map((file) => ({
      fileName: file.fileName,
      sheetName: file.sheetName,
      rowCount: file.rows.length,
    })),
    totalSourceRows,
    totalExpandedRows: canonicalRows.length,
    mergedRowCount: mergedRows.length,
    deduplicatedRowCount: Math.max(0, canonicalRows.length - mergedRows.length),
    missingPhoneRowCount,
  };
};
