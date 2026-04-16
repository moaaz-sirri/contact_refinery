import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import type { CountryCode } from 'libphonenumber-js';
import type { FileParseResult, ProcessingResult } from './types';
import { detectColumns } from './utils/columnDetection';
import { COUNTRY_OPTIONS } from './utils/countries';
import { exportProcessedWorkbook } from './utils/exportWorkbook';
import { parseContactsFile } from './utils/fileParsing';
import { mergeParsedFiles } from './utils/multiFileMerge';
import {
  createDefaultOutputColumnVisibility,
  mapRowsToOutputRecords,
  OUTPUT_COLUMN_DEFINITIONS,
  type OutputColumnDefinition,
  type OutputColumnId,
} from './utils/outputColumns';
import { processContacts } from './utils/processing';
import { downloadSampleTemplate } from './utils/sampleTemplate';
import { DEFAULT_COUNTRY, DEFAULT_GROUP_SIZE, SUPPORTED_EXTENSIONS } from './utils/constants';

const DEFAULT_OUTPUT_COLUMN_ORDER = OUTPUT_COLUMN_DEFINITIONS.map((column) => column.id);

const reorderOutputColumns = (
  columnOrder: OutputColumnId[],
  draggedColumnId: OutputColumnId,
  targetColumnId: OutputColumnId,
) => {
  if (draggedColumnId === targetColumnId) {
    return columnOrder;
  }

  const nextOrder = [...columnOrder];
  const draggedIndex = nextOrder.indexOf(draggedColumnId);
  const targetIndex = nextOrder.indexOf(targetColumnId);

  if (draggedIndex === -1 || targetIndex === -1) {
    return columnOrder;
  }

  const [draggedColumn] = nextOrder.splice(draggedIndex, 1);
  nextOrder.splice(targetIndex, 0, draggedColumn);

  return nextOrder;
};

const App = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedFiles, setParsedFiles] = useState<FileParseResult[]>([]);
  const [processingResult, setProcessingResult] = useState<ProcessingResult | null>(null);
  const [defaultCountry, setDefaultCountry] = useState(DEFAULT_COUNTRY);
  const [groupSize, setGroupSize] = useState(DEFAULT_GROUP_SIZE);
  const [includeInvalidInGroups, setIncludeInvalidInGroups] = useState(true);
  const [statusMessage, setStatusMessage] = useState('Ready for upload.');
  const [errorMessage, setErrorMessage] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isStoppingServer, setIsStoppingServer] = useState(false);
  const [outputColumnVisibility, setOutputColumnVisibility] = useState(createDefaultOutputColumnVisibility);
  const [outputColumnOrder, setOutputColumnOrder] = useState<OutputColumnId[]>(DEFAULT_OUTPUT_COLUMN_ORDER);
  const [draggedOutputColumnId, setDraggedOutputColumnId] = useState<OutputColumnId | null>(null);

  const mergedUploadSession = useMemo(
    () => mergeParsedFiles(parsedFiles, defaultCountry),
    [defaultCountry, parsedFiles],
  );
  const detectedColumns = useMemo(
    () => (mergedUploadSession ? detectColumns(mergedUploadSession.headers) : null),
    [mergedUploadSession],
  );
  const orderedOutputColumns = useMemo(
    () =>
      outputColumnOrder
        .map(
          (columnId) =>
            OUTPUT_COLUMN_DEFINITIONS.find((columnDefinition) => columnDefinition.id === columnId) ??
            null,
        )
        .filter((column): column is OutputColumnDefinition => column !== null),
    [outputColumnOrder],
  );
  const enabledOutputColumns = useMemo(
    () => orderedOutputColumns.filter((column) => outputColumnVisibility[column.id]),
    [orderedOutputColumns, outputColumnVisibility],
  );
  const previewRecords = useMemo(
    () =>
      processingResult
        ? mapRowsToOutputRecords(processingResult.previewRows, enabledOutputColumns)
        : [],
    [enabledOutputColumns, processingResult],
  );

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) {
      return;
    }

    setIsParsing(true);
    setErrorMessage('');
    setProcessingResult(null);
    setStatusMessage(
      files.length === 1 ? `Reading ${files[0].name}...` : `Reading ${files.length} files...`,
    );

    try {
      const results = await Promise.allSettled(files.map((file) => parseContactsFile(file)));
      const successfulParses = results.flatMap((result) =>
        result.status === 'fulfilled' ? [result.value] : [],
      );
      const failedParses = results.flatMap((result, index) =>
        result.status === 'rejected'
          ? [
              `${files[index].name}: ${
                result.reason instanceof Error ? result.reason.message : 'Failed to read file.'
              }`,
            ]
          : [],
      );

      if (successfulParses.length === 0) {
        setStatusMessage('Ready for upload.');
        setErrorMessage(failedParses.join(' '));
        return;
      }

      setParsedFiles((currentFiles) => [...currentFiles, ...successfulParses]);
      const totalLoadedRows = successfulParses.reduce((sum, file) => sum + file.rows.length, 0);
      const statusParts = [
        `Added ${successfulParses.length} file${successfulParses.length === 1 ? '' : 's'}`,
        `${totalLoadedRows} row${totalLoadedRows === 1 ? '' : 's'} loaded`,
      ];

      if (failedParses.length > 0) {
        setErrorMessage(failedParses.join(' '));
      }

      setStatusMessage(statusParts.join(' • '));
    } catch (error) {
      setStatusMessage('Ready for upload.');
      setErrorMessage(error instanceof Error ? error.message : 'Failed to read the uploaded file.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleInputChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length > 0) {
      await handleFiles(files);
    }

    event.target.value = '';
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) {
      await handleFiles(files);
    }
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const runProcessing = () => {
    if (!mergedUploadSession || !detectedColumns) {
      setErrorMessage('Upload at least one file before processing.');
      return;
    }

    if (detectedColumns.phoneColumns.length === 0) {
      setErrorMessage('No phone-related columns were detected in the uploaded file.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');
    setStatusMessage('Processing contacts...');

    try {
      const result = processContacts(mergedUploadSession.rows, detectedColumns, {
        defaultCountry,
        groupSize,
        includeInvalidInGroups,
        sourceFileName: mergedUploadSession.fileName,
      });

      setProcessingResult(result);
      setStatusMessage(`Processed ${result.summary.totalOutputRows} output rows across ${result.summary.totalGroups} groups.`);
    } catch (error) {
      setProcessingResult(null);
      setErrorMessage(error instanceof Error ? error.message : 'Processing failed.');
      setStatusMessage('Processing failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExport = async () => {
    if (!processingResult || !mergedUploadSession) {
      setErrorMessage('Process the file before exporting.');
      return;
    }

    if (enabledOutputColumns.length === 0) {
      setErrorMessage('Enable at least one output column before exporting.');
      return;
    }

    try {
      await exportProcessedWorkbook(processingResult, mergedUploadSession.fileName, enabledOutputColumns);
      setStatusMessage('Excel export created successfully.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Export failed.');
    }
  };

  const resetAll = () => {
    setParsedFiles([]);
    setProcessingResult(null);
    setDefaultCountry(DEFAULT_COUNTRY);
    setGroupSize(DEFAULT_GROUP_SIZE);
    setIncludeInvalidInGroups(true);
    setOutputColumnVisibility(createDefaultOutputColumnVisibility());
    setOutputColumnOrder(DEFAULT_OUTPUT_COLUMN_ORDER);
    setDraggedOutputColumnId(null);
    setErrorMessage('');
    setStatusMessage('Ready for upload.');
  };

  const toggleOutputColumn = (columnId: keyof typeof outputColumnVisibility) => {
    setOutputColumnVisibility((current) => ({
      ...current,
      [columnId]: !current[columnId],
    }));
  };

  const handleOutputColumnDragStart = (
    event: DragEvent<HTMLLabelElement>,
    columnId: OutputColumnId,
  ) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', columnId);
    setDraggedOutputColumnId(columnId);
  };

  const handleOutputColumnDrop = (
    event: DragEvent<HTMLLabelElement>,
    targetColumnId: OutputColumnId,
  ) => {
    event.preventDefault();
    const draggedColumnId =
      draggedOutputColumnId ?? (event.dataTransfer.getData('text/plain') as OutputColumnId);

    if (!draggedColumnId) {
      return;
    }

    setOutputColumnOrder((currentOrder) =>
      reorderOutputColumns(currentOrder, draggedColumnId, targetColumnId),
    );
    setDraggedOutputColumnId(null);
  };

  const handleTerminateServer = async () => {
    setIsStoppingServer(true);
    setErrorMessage('');
    setStatusMessage('Stopping local server...');

    try {
      const response = await fetch('/__terminate', { method: 'POST' });

      if (!response.ok) {
        throw new Error('Terminate request was rejected by the local server.');
      }

      setStatusMessage('Local server is shutting down. This page will stop responding shortly.');
    } catch (error) {
      setStatusMessage('Ready for upload.');
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to stop the local server.',
      );
      setIsStoppingServer(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Local-Only Contact Cleanup</p>
          <h1>Contact Refinery</h1>
          <p className="hero-copy">
            Upload a Google Contacts export, normalize phone numbers, fill missing names, and export grouped Excel sheets locally.
          </p>
        </div>
        <div className="hero-actions">
          <button className="secondary-button" onClick={downloadSampleTemplate} type="button">
            Download Sample Template
          </button>
          <button
            className="danger-button"
            disabled={isStoppingServer}
            onClick={handleTerminateServer}
            type="button"
          >
            {isStoppingServer ? 'Stopping Server...' : 'Terminate Server'}
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="panel upload-panel">
          <div
            className={`dropzone ${mergedUploadSession ? 'is-loaded' : ''}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
          >
            <input
              accept={SUPPORTED_EXTENSIONS.join(',')}
              className="file-input"
              id="contacts-file"
              multiple
              ref={fileInputRef}
              onChange={handleInputChange}
              type="file"
            />
            {mergedUploadSession ? (
              <div className="dropzone-label dropzone-label-loaded">
                <span className="upload-badge">
                  {mergedUploadSession.sourceFiles.length} file{mergedUploadSession.sourceFiles.length === 1 ? '' : 's'} loaded
                </span>
                <strong>
                  {mergedUploadSession.sourceFiles.length === 1
                    ? mergedUploadSession.sourceFiles[0].fileName
                    : `${mergedUploadSession.sourceFiles.length} files ready to merge`}
                </strong>
                <span className="subtle">
                  {mergedUploadSession.totalSourceRows} source rows, {mergedUploadSession.mergedRowCount} merged rows
                </span>
                <button className="ghost-button" onClick={openFilePicker} type="button">
                  Add more files
                </button>
              </div>
            ) : (
              <label className="dropzone-label" htmlFor="contacts-file">
                <span>Drop Excel or CSV files here</span>
                <span className="subtle">or click to browse: {SUPPORTED_EXTENSIONS.join(', ')}</span>
              </label>
            )}
          </div>

          <div className="settings-grid">
            <label>
              <span>Default Country</span>
              <select
                value={defaultCountry}
                onChange={(event) => setDefaultCountry(event.target.value as CountryCode)}
              >
                {COUNTRY_OPTIONS.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Group Size</span>
              <input
                min={1}
                onChange={(event) => setGroupSize(Number(event.target.value) || DEFAULT_GROUP_SIZE)}
                type="number"
                value={groupSize}
              />
            </label>
          </div>

          <label className="checkbox-row">
            <input
              checked={includeInvalidInGroups}
              onChange={(event) => setIncludeInvalidInGroups(event.target.checked)}
              type="checkbox"
            />
            <span>Keep invalid rows inside normal group sheets</span>
          </label>

          <div className="actions">
            <button disabled={!mergedUploadSession || isParsing || isProcessing} onClick={runProcessing} type="button">
              {isProcessing ? 'Processing...' : 'Process'}
            </button>
            <button
              className="secondary-button"
              disabled={!processingResult || enabledOutputColumns.length === 0}
              onClick={handleExport}
              type="button"
            >
              Export Excel
            </button>
            <button className="ghost-button" onClick={resetAll} type="button">
              Clear / Reset
            </button>
          </div>

          <div className="status-card">
            <strong>Status</strong>
            <p>{statusMessage}</p>
            {errorMessage ? <p className="error-text">{errorMessage}</p> : null}
          </div>
        </section>

        <section className="panel">
          <h2>Detection Preview</h2>
          {mergedUploadSession && detectedColumns ? (
            <div className="summary-grid">
              <div>
                <span className="metric-label">Files</span>
                <strong>{mergedUploadSession.sourceFiles.length}</strong>
              </div>
              <div>
                <span className="metric-label">Source Rows</span>
                <strong>{mergedUploadSession.totalSourceRows}</strong>
              </div>
              <div>
                <span className="metric-label">Rows Before Dedup</span>
                <strong>{mergedUploadSession.totalExpandedRows}</strong>
              </div>
              <div>
                <span className="metric-label">Merged Rows</span>
                <strong>{mergedUploadSession.mergedRowCount}</strong>
              </div>
              <div>
                <span className="metric-label">Duplicates Merged</span>
                <strong>{mergedUploadSession.deduplicatedRowCount}</strong>
              </div>
              <div>
                <span className="metric-label">Missing Phone Rows</span>
                <strong>{mergedUploadSession.missingPhoneRowCount}</strong>
              </div>
              <div>
                <span className="metric-label">Name Column</span>
                <strong>{detectedColumns.nameColumn ?? 'Not found'}</strong>
              </div>
              <div>
                <span className="metric-label">First Name Column</span>
                <strong>{detectedColumns.firstNameColumn ?? 'Not found'}</strong>
              </div>
              <div>
                <span className="metric-label">Middle Name Column</span>
                <strong>{detectedColumns.middleNameColumn ?? 'Not found'}</strong>
              </div>
              <div>
                <span className="metric-label">Last Name Column</span>
                <strong>{detectedColumns.lastNameColumn ?? 'Not found'}</strong>
              </div>
              <div>
                <span className="metric-label">Name Prefix Column</span>
                <strong>{detectedColumns.namePrefixColumn ?? 'Not found'}</strong>
              </div>
              <div>
                <span className="metric-label">Organization Column</span>
                <strong>{detectedColumns.organizationNameColumn ?? 'Not found'}</strong>
              </div>
              <div>
                <span className="metric-label">Phone Columns</span>
                <strong>{detectedColumns.phoneColumns.join(', ') || 'Not found'}</strong>
              </div>
            </div>
          ) : (
            <p className="empty-state">Upload one or more files to inspect column detection and merge counts.</p>
          )}

          <h2>Processing Summary</h2>
          {processingResult ? (
            <div className="summary-grid">
              <div>
                <span className="metric-label">Valid Numbers</span>
                <strong>{processingResult.summary.totalValidPhoneNumbers}</strong>
              </div>
              <div>
                <span className="metric-label">Invalid Numbers</span>
                <strong>{processingResult.summary.totalInvalidPhoneNumbers}</strong>
              </div>
              <div>
                <span className="metric-label">Missing Names</span>
                <strong>{processingResult.summary.totalGeneratedFallbackNames}</strong>
              </div>
              <div>
                <span className="metric-label">Missing Phone Rows</span>
                <strong>{processingResult.summary.totalMissingPhoneRows}</strong>
              </div>
              <div>
                <span className="metric-label">Output Rows</span>
                <strong>{processingResult.summary.totalOutputRows}</strong>
              </div>
              <div>
                <span className="metric-label">Output Groups</span>
                <strong>{processingResult.summary.totalGroups}</strong>
              </div>
            </div>
          ) : (
            <p className="empty-state">Run processing to generate validation counts and export batches.</p>
          )}
        </section>
      </main>

      <section className="panel table-panel">
        <section className="output-columns-card">
          <div className="section-heading">
            <div>
              <h3>Output Columns</h3>
              <p>
                Group sheets and preview use these selections. Columns export in the same order shown here, reading left to right and then top to bottom. Summary stays fixed.
              </p>
            </div>
            <strong>
              {enabledOutputColumns.length} / {OUTPUT_COLUMN_DEFINITIONS.length} enabled
            </strong>
          </div>

          <div className="output-columns-grid">
            {orderedOutputColumns.map((column) => {
              const enabled = outputColumnVisibility[column.id];
              const isDragging = draggedOutputColumnId === column.id;

              return (
                <label
                  className={`toggle-card ${enabled ? 'is-enabled' : 'is-disabled'} ${isDragging ? 'is-dragging' : ''}`}
                  draggable
                  key={column.id}
                  onDragEnd={() => setDraggedOutputColumnId(null)}
                  onDragOver={(event) => event.preventDefault()}
                  onDragStart={(event) => handleOutputColumnDragStart(event, column.id)}
                  onDrop={(event) => handleOutputColumnDrop(event, column.id)}
                >
                  <div className="toggle-copy">
                    <span className="toggle-title">{column.label}</span>
                    <span className="drag-hint">Drag to reorder export columns</span>
                    <span className="subtle">{column.description}</span>
                  </div>
                  <span className="switch">
                    <input
                      checked={enabled}
                      onChange={() => toggleOutputColumn(column.id)}
                      type="checkbox"
                    />
                    <span className="switch-slider" aria-hidden="true" />
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <div className="table-header">
          <h2>Processed Preview</h2>
          <p>First 20 output rows using the currently enabled export columns.</p>
        </div>
        {processingResult ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {enabledOutputColumns.map((column) => (
                    <th key={column.id}>{column.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRecords.map((record, index) => (
                  <tr key={`${processingResult.previewRows[index]?.sourceRowNumber}-${index}`}>
                    {enabledOutputColumns.map((column) => {
                      const cellValue = record[column.label];
                      return <td key={column.id}>{cellValue === '' ? '—' : String(cellValue)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-state">No processed preview yet.</p>
        )}
      </section>
    </div>
  );
};

export default App;
