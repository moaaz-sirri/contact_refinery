# Assumptions

## Input

- The uploaded workbook is expected to contain headers in the first row.
- The app processes the first sheet only.
- The file is expected to contain contact-like rows rather than arbitrary spreadsheets.

## Column detection

- Full name is preferred when a likely `Name` column exists.
- If a full name column is not confidently detected, the app falls back to combining first and last name columns.
- Phone columns are detected by phone-related keywords such as `phone`, `mobile`, `cell`, `tel`, and `whatsapp`.
- Columns that look like phone metadata such as `Type` or `Label` are excluded.

## Phone handling

- Phone normalization uses `libphonenumber-js`, not custom country logic.
- Numbers starting with `00` are converted to `+` before parsing.
- Numbers without a country code are parsed using the selected fallback country.
- E.164 output is used when parsing succeeds and the number is valid.

## Output

- Contacts with multiple phone columns are flattened into multiple output rows.
- Invalid and missing-phone rows are never silently discarded.
- Grouped sheets use `Group_01`, `Group_02`, and similar naming.
- The exported workbook always starts with a `Summary` sheet.
