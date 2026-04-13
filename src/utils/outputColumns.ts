import type { ProcessedRow } from '../types';

export type OutputColumnId =
  | 'sourceRow'
  | 'finalName'
  | 'organizationName'
  | 'originalPhone'
  | 'cleanedPhone'
  | 'countryDetected'
  | 'status'
  | 'notes'
  | 'nameScript'
  | 'languagePrediction'
  | 'needsReview'
  | 'detectedCountryCode'
  | 'defaultCountryUsed'
  | 'validationReason'
  | 'groupName'
  | 'groupIndex'
  | 'contactIndex'
  | 'normalizationMethod'
  | 'originalFileName'
  | 'processingTimestamp';

export type OutputColumnDefinition = {
  id: OutputColumnId;
  label: string;
  description: string;
  defaultEnabled: boolean;
  getValue: (row: ProcessedRow) => string | number;
};

export type OutputColumnVisibility = Record<OutputColumnId, boolean>;

export const OUTPUT_COLUMN_DEFINITIONS: OutputColumnDefinition[] = [
  {
    id: 'sourceRow',
    label: 'Source Row',
    description: 'Original spreadsheet row number.',
    defaultEnabled: true,
    getValue: (row) => row.sourceRowNumber,
  },
  {
    id: 'finalName',
    label: 'Final Name',
    description: 'Final name after fallback generation if needed.',
    defaultEnabled: true,
    getValue: (row) => row.finalName,
  },
  {
    id: 'organizationName',
    label: 'Organization Name',
    description: 'Organization/company name from the source file.',
    defaultEnabled: false,
    getValue: (row) => row.organizationName,
  },
  {
    id: 'originalPhone',
    label: 'Original Phone',
    description: 'Raw phone text before cleanup.',
    defaultEnabled: true,
    getValue: (row) => row.originalPhone,
  },
  {
    id: 'cleanedPhone',
    label: 'Cleaned Phone',
    description: 'Normalized phone output.',
    defaultEnabled: true,
    getValue: (row) => row.cleanedPhone,
  },
  {
    id: 'countryDetected',
    label: 'Country Detected',
    description: 'Country inferred during parsing.',
    defaultEnabled: true,
    getValue: (row) => row.countryDetected,
  },
  {
    id: 'status',
    label: 'Status',
    description: 'Validation result for the phone number.',
    defaultEnabled: true,
    getValue: (row) => row.status,
  },
  {
    id: 'notes',
    label: 'Notes',
    description: 'Human-readable processing note.',
    defaultEnabled: true,
    getValue: (row) => row.notes,
  },
  {
    id: 'nameScript',
    label: 'Name Script',
    description: 'Detected writing system for the final name.',
    defaultEnabled: false,
    getValue: (row) => row.nameScript,
  },
  {
    id: 'languagePrediction',
    label: 'Language Prediction',
    description: 'Heuristic language guess from the name text.',
    defaultEnabled: false,
    getValue: (row) => row.languagePrediction,
  },
  {
    id: 'needsReview',
    label: 'Needs Review',
    description: 'Highlights rows that should be checked manually.',
    defaultEnabled: false,
    getValue: (row) => (row.needsReview ? 'Yes' : 'No'),
  },
  {
    id: 'detectedCountryCode',
    label: 'Detected Country Code',
    description: 'Country code captured from normalization.',
    defaultEnabled: false,
    getValue: (row) => row.detectedCountryCode,
  },
  {
    id: 'defaultCountryUsed',
    label: 'Default Country Used',
    description: 'Whether parsing relied on the selected fallback country.',
    defaultEnabled: false,
    getValue: (row) => (row.defaultCountryUsed ? 'Yes' : 'No'),
  },
  {
    id: 'validationReason',
    label: 'Validation Reason',
    description: 'Short reason behind the current validation status.',
    defaultEnabled: false,
    getValue: (row) => row.validationReason,
  },
  {
    id: 'groupName',
    label: 'Group Name',
    description: 'Export sheet group label for the row.',
    defaultEnabled: false,
    getValue: (row) => row.groupName,
  },
  {
    id: 'groupIndex',
    label: 'Group Index',
    description: '1-based grouped sheet index.',
    defaultEnabled: false,
    getValue: (row) => row.groupIndex ?? '',
  },
  {
    id: 'contactIndex',
    label: 'Contact Index',
    description: '1-based position of the source contact in the input file.',
    defaultEnabled: false,
    getValue: (row) => row.contactIndex,
  },
  {
    id: 'normalizationMethod',
    label: 'Normalization Method',
    description: 'How the phone normalization attempt was made.',
    defaultEnabled: false,
    getValue: (row) => row.normalizationMethod,
  },
  {
    id: 'originalFileName',
    label: 'Original File Name',
    description: 'Uploaded file name carried into output rows.',
    defaultEnabled: false,
    getValue: (row) => row.originalFileName,
  },
  {
    id: 'processingTimestamp',
    label: 'Processing Timestamp',
    description: 'Timestamp captured when processing ran.',
    defaultEnabled: false,
    getValue: (row) => row.processingTimestamp,
  },
];

export const createDefaultOutputColumnVisibility = (): OutputColumnVisibility =>
  OUTPUT_COLUMN_DEFINITIONS.reduce<OutputColumnVisibility>((visibility, column) => {
    visibility[column.id] = column.defaultEnabled;
    return visibility;
  }, {} as OutputColumnVisibility);

export const getEnabledOutputColumns = (
  visibility: OutputColumnVisibility,
): OutputColumnDefinition[] =>
  OUTPUT_COLUMN_DEFINITIONS.filter((column) => visibility[column.id]);

export const mapRowsToOutputRecords = (
  rows: ProcessedRow[],
  columns: OutputColumnDefinition[],
): Record<string, string | number>[] =>
  rows.map((row) =>
    columns.reduce<Record<string, string | number>>((record, column) => {
      record[column.label] = column.getValue(row);
      return record;
    }, {}),
  );
