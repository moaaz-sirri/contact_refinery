import type { FileParseResult, RawRow } from '../types';

const normalizeCell = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '';
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return String(value).trim();
};

export const parseContactsFile = async (file: File): Promise<FileParseResult> => {
  const XLSX = await import('xlsx');
  const extension = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';

  if (!['.xlsx', '.xls', '.csv'].includes(extension)) {
    throw new Error('Unsupported file format. Please upload an .xlsx, .xls, or .csv file.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    raw: false,
    dense: true,
    cellDates: true,
  });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded file does not contain any sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | boolean | Date | null)[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    throw new Error('The uploaded file is empty.');
  }

  const headerRow = matrix[0].map((cell) => normalizeCell(cell));
  const headers = headerRow.map((header, index) => header || `Column_${index + 1}`);

  const rows: RawRow[] = matrix
    .slice(1)
    .map((cells) =>
      headers.reduce<RawRow>((accumulator, header, index) => {
        accumulator[header] = normalizeCell(cells[index]);
        return accumulator;
      }, {}),
    )
    .filter((row) => Object.values(row).some((value) => value !== ''));

  if (rows.length === 0) {
    throw new Error('The uploaded file does not contain any data rows.');
  }

  return {
    fileName: file.name,
    sheetName: firstSheetName,
    headers,
    rows,
  };
};
