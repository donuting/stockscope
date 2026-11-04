/**
 * A small CSV parser. It walks characters rather than splitting on newlines because
 * quoted fields can contain them, which is what once turned "FDX" into "FDXF" when
 * loading the S&P 500 list. Handles embedded commas and newlines, "" escapes, and CRLF.
 */
function parseRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      field += '"';
      i += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (inQuotes) {
      field += char;
    } else if (char === ',') {
      endField();
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && next === '\n') i += 1;
      endRow();
    } else {
      field += char;
    }
  }

  if (field || row.length > 0) endRow();
  return rows;
}

/** Parses CSV text into objects keyed by the header row, skipping blank lines. */
export function parseCsv(text) {
  const [headers, ...dataRows] = parseRows(text).filter((values) => values.length > 1 || values[0] !== '');
  if (!headers) return [];
  return dataRows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index]])));
}
