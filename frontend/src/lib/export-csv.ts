/**
 * Excel-compatible CSV export helper.
 *
 * Generates UTF-8 BOM + CSV content so Vietnamese characters render
 * correctly when opened in Excel, Google Sheets, or LibreOffice.
 */

export type CsvColumn<T> = {
  header: string;
  value: (row: T) => string | number | null | undefined;
  format?: "currency" | "date" | "datetime";
};

const UTF8_BOM = "\uFEFF";

function formatValue<T>(
  raw: string | number | null | undefined,
  format?: CsvColumn<T>["format"]
): string {
  if (raw === null || raw === undefined) {
    return "";
  }

  if (format === "currency" && typeof raw === "number") {
    return new Intl.NumberFormat("vi-VN").format(raw);
  }

  if (format === "datetime" && raw) {
    const date = typeof raw === "string" ? new Date(raw) : null;
    if (date && !Number.isNaN(date.getTime())) {
      return date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    }
  }

  if (format === "date" && raw) {
    const date = typeof raw === "string" ? new Date(raw) : null;
    if (date && !Number.isNaN(date.getTime())) {
      return date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    }
  }

  return String(raw);
}

function escapeCsvField(field: string): string {
  const needsQuoting = /[",\r\n]/.test(field);
  if (!needsQuoting) {
    return field;
  }

  return `"${field.replace(/"/g, '""')}"`;
}

export function exportToCsv<T>(filename: string, rows: T[], columns: CsvColumn<T>[]): void {
  const headerLine = columns.map((column) => escapeCsvField(column.header)).join(",");
  const dataLines = rows.map((row) =>
    columns
      .map((column) => escapeCsvField(formatValue(column.value(row), column.format)))
      .join(",")
  );

  const csv = UTF8_BOM + [headerLine, ...dataLines].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildExportFilename(baseName: string): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}_${pad(now.getHours())}${pad(now.getMinutes())}`;

  return `${baseName}-${stamp}.csv`;
}
