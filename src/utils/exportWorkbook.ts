import type { ProcessingResult } from '../types';
import type { OutputColumnDefinition } from './outputColumns';
import { mapRowsToOutputRecords } from './outputColumns';

type SheetModule = typeof import('xlsx');

const autoSizeColumns = (sheet: import('xlsx').WorkSheet, rows: Record<string, string | number>[]) => {
  const columns = Object.keys(rows[0] ?? {});
  sheet['!cols'] = columns.map((column) => {
    const maxLength = Math.max(
      column.length,
      ...rows.map((row) => String(row[column] ?? '').length),
    );

    return { wch: Math.min(Math.max(maxLength + 2, 12), 40) };
  });
};

export const exportProcessedWorkbook = async (
  processingResult: ProcessingResult,
  sourceFileName: string,
  selectedColumns: OutputColumnDefinition[],
) => {
  const XLSX: SheetModule = await import('xlsx');
  const workbook = XLSX.utils.book_new();

  const summaryRows = [
    { Metric: 'Total rows processed', Value: processingResult.summary.totalRowsProcessed },
    { Metric: 'Total output rows', Value: processingResult.summary.totalOutputRows },
    { Metric: 'Total valid phone numbers', Value: processingResult.summary.totalValidPhoneNumbers },
    { Metric: 'Total invalid phone numbers', Value: processingResult.summary.totalInvalidPhoneNumbers },
    { Metric: 'Total missing phone rows', Value: processingResult.summary.totalMissingPhoneRows },
    { Metric: 'Total generated fallback names', Value: processingResult.summary.totalGeneratedFallbackNames },
    { Metric: 'Total output groups', Value: processingResult.summary.totalGroups },
    { Metric: 'Selected default country', Value: processingResult.summary.defaultCountry },
    { Metric: 'Selected group size', Value: processingResult.summary.groupSize },
    {
      Metric: 'Include invalid rows in grouped sheets',
      Value: processingResult.summary.includeInvalidInGroups ? 'Yes' : 'No',
    },
    { Metric: 'Processing date/time', Value: processingResult.summary.processedAt },
  ];

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  autoSizeColumns(summarySheet, summaryRows);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

  processingResult.groupedRows.forEach((groupRows, index) => {
    const sheetRows = mapRowsToOutputRecords(groupRows, selectedColumns);
    const sheetName = `Group_${String(index + 1).padStart(2, '0')}`;
    const sheet = XLSX.utils.json_to_sheet(sheetRows);
    autoSizeColumns(sheet, sheetRows);
    XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  });

  if (!processingResult.summary.includeInvalidInGroups && processingResult.invalidRows.length > 0) {
    const invalidRows = mapRowsToOutputRecords(processingResult.invalidRows, selectedColumns);
    const invalidSheet = XLSX.utils.json_to_sheet(invalidRows);
    autoSizeColumns(invalidSheet, invalidRows);
    XLSX.utils.book_append_sheet(workbook, invalidSheet, 'Invalid_Entries');
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseName = sourceFileName.replace(/\.[^.]+$/, '') || 'contacts';
  XLSX.writeFile(workbook, `${baseName}_refined_${timestamp}.xlsx`);
};
