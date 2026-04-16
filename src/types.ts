import type { CountryCode } from 'libphonenumber-js';

export type RawRow = Record<string, string>;

export type FileParseResult = {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: RawRow[];
};

export type ParsedFileSummary = {
  fileName: string;
  sheetName: string;
  rowCount: number;
};

export type MergedUploadSession = {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: RawRow[];
  sourceFiles: ParsedFileSummary[];
  totalSourceRows: number;
  totalExpandedRows: number;
  mergedRowCount: number;
  deduplicatedRowCount: number;
  missingPhoneRowCount: number;
};

export type ColumnDetection = {
  nameColumn?: string;
  namePrefixColumn?: string;
  firstNameColumn?: string;
  middleNameColumn?: string;
  lastNameColumn?: string;
  organizationNameColumn?: string;
  phoneColumns: string[];
};

export type ProcessOptions = {
  defaultCountry: CountryCode;
  groupSize: number;
  includeInvalidInGroups: boolean;
  sourceFileName: string;
};

export type ValidationStatus =
  | 'Valid'
  | 'Invalid'
  | 'Could not parse'
  | 'Missing phone number';

export type ProcessedRow = {
  sourceRowNumber: number;
  contactIndex: number;
  originalName: string;
  finalName: string;
  organizationName: string;
  originalPhone: string;
  cleanedPhone: string;
  countryDetected: string;
  detectedCountryCode: string;
  status: ValidationStatus;
  notes: string;
  validationReason: string;
  normalizationMethod: string;
  defaultCountryUsed: boolean;
  nameGenerated: boolean;
  nameScript: string;
  languagePrediction: string;
  needsReview: boolean;
  phoneColumn: string;
  groupName: string;
  groupIndex: number | null;
  originalFileName: string;
  processingTimestamp: string;
};

export type SummaryStats = {
  totalRowsProcessed: number;
  totalOutputRows: number;
  totalValidPhoneNumbers: number;
  totalInvalidPhoneNumbers: number;
  totalGeneratedFallbackNames: number;
  totalMissingPhoneRows: number;
  totalGroups: number;
  defaultCountry: CountryCode;
  groupSize: number;
  includeInvalidInGroups: boolean;
  processedAt: string;
};

export type ProcessingResult = {
  rows: ProcessedRow[];
  groupedRows: ProcessedRow[][];
  invalidRows: ProcessedRow[];
  summary: SummaryStats;
  previewRows: ProcessedRow[];
};
