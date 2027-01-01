// Neutralize spreadsheet formula injection (CWE-1236) before writing CSV or XLSX exports.
export function neutralizeSpreadsheetCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildSafeCsv(
  headers: readonly string[],
  rows: readonly (readonly (string | number | boolean | null | undefined)[])[],
): string {
  const headerLine = headers.map((h) => escapeCsvCell(neutralizeSpreadsheetCell(h))).join(",");
  const bodyLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(neutralizeSpreadsheetCell(cell))).join(","),
  );
  return [headerLine, ...bodyLines].join("\r\n");
}

const FORBIDDEN_HEADERS = new Set(["__proto__", "constructor", "prototype"]);

// Pure RFC 4180 CSV parser with BOM stripping and prototype-pollution header rejection.
export function parseSafeCsv(input: string, maxRows = 2000): Record<string, string>[] {
  const clean = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(field);
      field = "";
    } else if (ch === "\n") {
      currentRow.push(field);
      rows.push(currentRow);
      currentRow = [];
      field = "";
      if (rows.length > maxRows + 1) {
        throw new Error(`CSV exceeds maximum of ${maxRows} data rows.`);
      }
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  if (field.length > 0 || currentRow.length > 0) {
    currentRow.push(field);
    rows.push(currentRow);
  }

  const headerRow = rows.shift();
  if (!headerRow || headerRow.length === 0) return [];

  const headers = headerRow.map((h) => h.trim().toLowerCase());
  for (const h of headers) {
    if (FORBIDDEN_HEADERS.has(h)) {
      throw new Error(`Forbidden CSV column header: ${h}`);
    }
  }

  const records: Record<string, string>[] = [];
  for (const row of rows) {
    if (row.every((cell) => cell.trim() === "")) continue;
    const obj: Record<string, string> = Object.create(null);
    for (let c = 0; c < headers.length; c += 1) {
      const key = headers[c];
      if (!key) continue;
      obj[key] = (row[c] ?? "").trim();
    }
    records.push(obj);
  }
  return records;
}
