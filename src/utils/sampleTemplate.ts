export const downloadSampleTemplate = () => {
  const csv = [
    [
      'Name',
      'Name Prefix',
      'Given Name',
      'Additional Name',
      'Family Name',
      'Organization Name',
      'Phone 1 - Value',
      'Phone 2 - Value',
    ],
    ['Alice Tan', 'Ms.', 'alice', '', 'tan', 'Northwind', '012-345 6789', '+65 9123 4567'],
    ['', '', 'rahman', '', '', 'Acme Trading', '0199988776', ''],
    ['Carlos Diaz', 'Mr.', 'carlos', 'alberto', 'diaz', '', '0011 44 20 7946 0958', ''],
  ]
    .map((row) => row.join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'contact_refinery_sample_template.csv';
  anchor.click();
  URL.revokeObjectURL(url);
};
