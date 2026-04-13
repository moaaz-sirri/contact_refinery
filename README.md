# Contact Refinery

Contact Refinery is a local-only web application for cleaning and restructuring Google Contacts exports from `.xlsx`, `.xls`, or `.csv` files. It runs entirely on `localhost` in the browser with no cloud services, backend API, or database.

## Architecture

- `React + Vite + TypeScript` for a lightweight local UI
- Browser-only file parsing and workbook export using `xlsx`
- Phone parsing and normalization using `libphonenumber-js`
- No backend required
- No external storage or database

All processing happens locally in the browser, which is sufficient for the target workload of roughly 2,000 to 3,000 contacts.

## Features

- Upload `.xlsx`, `.xls`, and `.csv` files
- Flexible detection of likely name and phone columns
- Google Contacts structured name support for `Name Prefix`, `First Name`, `Middle Name`, `Last Name`, and `Organization Name`
- Malaysian default fallback country, configurable in the UI
- Phone cleanup and normalization to international format, preferring E.164
- Raw phone number retained alongside cleaned output
- Validation status and country detection per row
- Deterministic fallback contact names such as `Contact 001`
- Configurable batch size with one Excel sheet per group
- Configurable output columns with per-column toggles for grouped sheet exports
- Summary sheet in the exported workbook
- Optional dedicated `Invalid_Entries` sheet
- Drag and drop upload
- Preview of the first 20 processed output rows
- Downloadable sample input template

## Output design

If a contact has multiple detected phone columns, the app flattens them into multiple output rows, one row per phone value. This keeps validation, grouping, and export behavior simple and explicit.

Default enabled output columns:

- `Source Row`
- `Final Name`
- `Original Phone`
- `Cleaned Phone`
- `Country Detected`
- `Status`
- `Notes`

Optional output columns available in the UI:

- `Organization Name`
- `Name Script`
- `Language Prediction`
- `Needs Review`
- `Detected Country Code`
- `Default Country Used`
- `Validation Reason`
- `Group Name`
- `Group Index`
- `Contact Index`
- `Normalization Method`
- `Original File Name`
- `Processing Timestamp`

The grouped contact sheets and on-screen preview follow the active output-column selection. The `Summary` sheet remains fixed.

## Setup

Requirements:

- Node.js 20+ recommended
- npm 10+ recommended

Install dependencies:

```bash
npm install
```

Start the local app:

```bash
npm run dev
```

Or on macOS, double-click [launch-contact-refinery.command](/Users/moaaz.sirri/Projects/contact_refinery/launch-contact-refinery.command) in Finder. It will start the local server and open the UI in your browser automatically.

When running in dev mode, the header includes a `Terminate Server` button that shuts down the local Vite process.

Open the local URL printed by Vite, typically:

```text
http://127.0.0.1:5173
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## How to use

1. Upload a Google Contacts export file in `.xlsx`, `.xls`, or `.csv` format.
2. Confirm the detected name and phone columns in the preview area.
3. Select the fallback default country. The default is `MY` for Malaysia.
4. Set the desired group size. The default is `250`.
5. Decide whether invalid rows should remain inside the normal grouped sheets.
6. Choose which output columns should be included in grouped sheet exports.
7. Click `Process`.
8. Review the summary and first 20 processed rows.
9. Click `Export Excel` to download the final `.xlsx` workbook.

## Assumptions

- The app reads the first sheet in the uploaded workbook.
- Header names may vary, so column detection uses flexible matching rather than strict schema enforcement.
- If no full name is available, the app combines detected first and last name fields.
- If Google Contacts structured name fields are present, the app prefers `Name Prefix + First Name + Middle Name + Last Name` over the generic `Name` field and merges whatever parts are available into the final contact name.
- Structured names are trimmed, collapsed to single spaces, and title-cased in the final output name.
- If name fields are entirely blank, the app assigns deterministic fallback names in sequential order.
- If no usable phone value exists for a contact, the contact is still included in the output with `Missing phone number`.
- If invalid rows are excluded from grouped sheets, they are exported to `Invalid_Entries`.
- Country detection depends on what `libphonenumber-js` can infer from the cleaned input and selected fallback country.

## Project structure

```text
src/
  App.tsx
  main.tsx
  styles.css
  types.ts
  utils/
    columnDetection.ts
    constants.ts
    countries.ts
    exportWorkbook.ts
    fileParsing.ts
    grouping.ts
    nameNormalization.ts
    phoneNormalization.ts
    processing.ts
    sampleTemplate.ts
```

## Error handling covered

- Unsupported file formats
- Empty files
- Workbooks with no sheets
- Files with no data rows
- Files with no detected phone columns
- Malformed or unparseable phone values
- Export failures

## Notes

- This app is intended for local execution only.
- No uploaded data leaves the machine.
- For very inconsistent contact exports, review the detection preview before processing.
