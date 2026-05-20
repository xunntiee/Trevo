/**
 * Excel-compatible CSV export helper.
 *
 * Generates UTF-8 BOM + CSV content so that Vietnamese characters render
 * correctly when opened in Microsoft Excel / Google Sheets / LibreOffice.
 *
 * Usage:
 *   exportToCsv("orders-2026-05-20.csv", rows, [
 *     { header: "Mã đơn", value: (r) => r.orderNumber },
 *     { header: "Tổng", value: (r) => r.total, format: "currency" },
 *   ]);
 */

export type CsvColumn<T> = {
  header: string;
  value: (row: T) => string | number | null | undefined;
  /** Optional formatting hint applied before serialisation. */
  format?: "currency" | "date" | "datetime";
};

const UTF8_BOM = "﻿";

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
    const d = typeof raw === "string" ? new Date(raw) : null;
    if (d && !Number.isNaN(d.getTime())) {
      return d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    }
  }

  if (format === "date" && raw) {
    const d = typeof raw === "string" ? new Date(raw) : null;
    if (d && !Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    }
  }

  return String(raw);
}

/**
 * Escape a single CSV field per RFC 4180:
 *  - Wrap in quotes when value contains comma, quote, CR or LF
 *  - Double up internal quotes
 */
function escapeCsvField(field: string): string {
  const needsQuoting = /[",\r\n]/.test(field);
  if (!needsQuoting) {
    return field;
  }
  return `"${field.replace(/"/g, '""')}"`;
}

export function exportToCsv<T>(
  filename: string,
  rows: T[],
  columns: CsvColumn<T>[]
): void {
  const headerLine = columns.map((c) => escapeCsvField(c.header)).join(",");
  const dataLines = rows.map((row) =>
    columns
      .map((col) => escapeCsvField(formatValue(col.value(row), col.format)))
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

/** Convenience: build a timestamped filename like "orders-2026-05-20_1432.csv" */
export function buildExportFilename(baseName: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate()
  )}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `${baseName}-${stamp}.csv`;
}
