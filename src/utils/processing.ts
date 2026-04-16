import type { ColumnDetection, ProcessOptions, ProcessedRow, ProcessingResult, RawRow } from '../types';
import { chunkItems } from './grouping';
import { normalizeContactName } from './nameNormalization';
import { normalizePhoneNumber } from './phoneNormalization';

const detectNameScript = (value: string): string => {
  if (!value.trim()) {
    return 'Unknown';
  }

  const checks: Array<[string, RegExp]> = [
    ['Arabic', /\p{Script=Arabic}/u],
    ['Cyrillic', /\p{Script=Cyrillic}/u],
    ['Han', /\p{Script=Han}/u],
    ['Hangul', /\p{Script=Hangul}/u],
    ['Kana', /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
    ['Hebrew', /\p{Script=Hebrew}/u],
    ['Devanagari', /\p{Script=Devanagari}/u],
    ['Thai', /\p{Script=Thai}/u],
    ['Latin', /\p{Script=Latin}/u],
  ];

  const matchedScripts = checks.filter(([, pattern]) => pattern.test(value)).map(([label]) => label);
  if (matchedScripts.length === 0) {
    return 'Unknown';
  }

  return matchedScripts.length === 1 ? matchedScripts[0] : 'Mixed';
};

const predictLanguageFromScript = (script: string): string => {
  switch (script) {
    case 'Arabic':
      return 'Likely Arabic';
    case 'Cyrillic':
      return 'Likely Cyrillic-based';
    case 'Han':
      return 'Likely Chinese';
    case 'Hangul':
      return 'Likely Korean';
    case 'Kana':
      return 'Likely Japanese';
    case 'Hebrew':
      return 'Likely Hebrew';
    case 'Devanagari':
      return 'Likely Hindi or related';
    case 'Thai':
      return 'Likely Thai';
    case 'Latin':
      return 'Likely Latin-based';
    case 'Mixed':
      return 'Mixed script';
    default:
      return 'Unknown';
  }
};

const buildRowsForContact = (
  row: RawRow,
  rowIndex: number,
  detection: ColumnDetection,
  options: ProcessOptions,
  fallbackSequence: number,
  processingTimestamp: string,
): ProcessedRow[] => {
  const nameInfo = normalizeContactName(row, detection, fallbackSequence);
  const availablePhoneColumns = detection.phoneColumns.filter((column) => (row[column] ?? '').trim() !== '');
  const nameScript = detectNameScript(nameInfo.finalName);
  const languagePrediction = predictLanguageFromScript(nameScript);

  if (availablePhoneColumns.length === 0) {
    const phoneInfo = normalizePhoneNumber('', options.defaultCountry);
    return [
      {
        sourceRowNumber: rowIndex,
        contactIndex: rowIndex - 1,
        originalName: nameInfo.originalName,
        finalName: nameInfo.finalName,
        organizationName: nameInfo.organizationName,
        originalPhone: '',
        cleanedPhone: phoneInfo.cleanedPhone,
        countryDetected: phoneInfo.countryDetected,
        detectedCountryCode: phoneInfo.detectedCountryCode,
        status: phoneInfo.status,
        notes: phoneInfo.notes,
        validationReason: phoneInfo.validationReason,
        normalizationMethod: phoneInfo.normalizationMethod,
        defaultCountryUsed: phoneInfo.defaultCountryUsed,
        nameGenerated: nameInfo.nameGenerated,
        nameScript,
        languagePrediction,
        needsReview: phoneInfo.status !== 'Valid' || nameInfo.nameGenerated,
        phoneColumn: '',
        groupName: '',
        groupIndex: null,
        originalFileName: (row['Original File Name'] ?? '').trim() || options.sourceFileName,
        processingTimestamp,
      },
    ];
  }

  return availablePhoneColumns.map((phoneColumn) => {
    const rawPhone = row[phoneColumn] ?? '';
    const phoneInfo = normalizePhoneNumber(rawPhone, options.defaultCountry);

    return {
      sourceRowNumber: rowIndex,
      contactIndex: rowIndex - 1,
      originalName: nameInfo.originalName,
      finalName: nameInfo.finalName,
      organizationName: nameInfo.organizationName,
      originalPhone: rawPhone,
      cleanedPhone: phoneInfo.cleanedPhone,
      countryDetected: phoneInfo.countryDetected,
      detectedCountryCode: phoneInfo.detectedCountryCode,
      status: phoneInfo.status,
      notes: phoneInfo.notes,
      validationReason: phoneInfo.validationReason,
      normalizationMethod: phoneInfo.normalizationMethod,
      defaultCountryUsed: phoneInfo.defaultCountryUsed,
      nameGenerated: nameInfo.nameGenerated,
      nameScript,
      languagePrediction,
      needsReview: phoneInfo.status !== 'Valid' || nameInfo.nameGenerated,
      phoneColumn,
      groupName: '',
      groupIndex: null,
      originalFileName: (row['Original File Name'] ?? '').trim() || options.sourceFileName,
      processingTimestamp,
    };
  });
};

export const processContacts = (
  rows: RawRow[],
  detection: ColumnDetection,
  options: ProcessOptions,
): ProcessingResult => {
  let fallbackCounter = 0;
  let generatedNameContactCount = 0;
  const processingTimestamp = new Date().toLocaleString();

  const processedRows = rows.flatMap((row, rowIndex) => {
    const shouldGenerateName =
      !((detection.namePrefixColumn && (row[detection.namePrefixColumn] ?? '').trim()) ||
        (detection.firstNameColumn && (row[detection.firstNameColumn] ?? '').trim()) ||
        (detection.middleNameColumn && (row[detection.middleNameColumn] ?? '').trim()) ||
        (detection.lastNameColumn && (row[detection.lastNameColumn] ?? '').trim()));

    const hasGenericName =
      !!(detection.nameColumn && (row[detection.nameColumn] ?? '').trim());

    const hasStructuredName =
      !!((detection.namePrefixColumn && (row[detection.namePrefixColumn] ?? '').trim()) ||
        (detection.firstNameColumn && (row[detection.firstNameColumn] ?? '').trim()) ||
        (detection.middleNameColumn && (row[detection.middleNameColumn] ?? '').trim()) ||
        (detection.lastNameColumn && (row[detection.lastNameColumn] ?? '').trim()));

    if (!hasStructuredName && !hasGenericName && shouldGenerateName) {
      fallbackCounter += 1;
      generatedNameContactCount += 1;
    }

    return buildRowsForContact(row, rowIndex + 2, detection, options, fallbackCounter, processingTimestamp);
  });

  const validRows = processedRows.filter((row) => row.status === 'Valid');
  const invalidRows = processedRows.filter((row) => row.status !== 'Valid');
  const rowsForGrouping = options.includeInvalidInGroups ? processedRows : validRows;
  const groupedRows = chunkItems(rowsForGrouping, Math.max(1, options.groupSize)).map((groupRows, groupOffset) => {
    const groupIndex = groupOffset + 1;
    const groupName = `Group_${String(groupIndex).padStart(2, '0')}`;
    return groupRows.map((row) => ({
      ...row,
      groupIndex,
      groupName,
    }));
  });
  const groupedRowMap = new Map(groupedRows.flat().map((row) => [`${row.sourceRowNumber}:${row.phoneColumn}:${row.originalPhone}`, row]));
  const allRowsWithGroups = processedRows.map((row) => groupedRowMap.get(`${row.sourceRowNumber}:${row.phoneColumn}:${row.originalPhone}`) ?? row);
  const invalidRowsWithGroups = invalidRows.map((row) => groupedRowMap.get(`${row.sourceRowNumber}:${row.phoneColumn}:${row.originalPhone}`) ?? row);

  return {
    rows: allRowsWithGroups,
    groupedRows,
    invalidRows: invalidRowsWithGroups,
    previewRows: allRowsWithGroups.slice(0, 20),
    summary: {
      totalRowsProcessed: rows.length,
      totalOutputRows: allRowsWithGroups.length,
      totalValidPhoneNumbers: validRows.length,
      totalInvalidPhoneNumbers: invalidRows.filter((row) => row.status !== 'Missing phone number').length,
      totalGeneratedFallbackNames: generatedNameContactCount,
      totalMissingPhoneRows: allRowsWithGroups.filter((row) => row.status === 'Missing phone number').length,
      totalGroups: groupedRows.length,
      defaultCountry: options.defaultCountry,
      groupSize: options.groupSize,
      includeInvalidInGroups: options.includeInvalidInGroups,
      processedAt: processingTimestamp,
    },
  };
};
