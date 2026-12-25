/**
 * Exportación de listados a CSV y PDF.
 *
 * columns: [{ header: "Nombre", value: (row) => row.nombre }]
 * Los datos siempre se piden al backend (con o sin filtros) y recién después se arma
 * el archivo en el navegador.
 */

const CSV_SEPARATOR = ";";
const BOM = "\uFEFF";

function cellText(value) {
  if (value === null || value === undefined) return "";
  return String(value);
}

/** Escapa un valor de CSV: con separador, comillas o saltos de línea va entre comillas. */
export function escapeCsv(value) {
  const text = cellText(value);
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * CSV con BOM UTF-8 y separador ";": así Excel en español lo abre con los acentos
 * y las columnas bien.
 */
export function toCsv(columns, rows) {
  const lines = [
    columns.map((column) => escapeCsv(column.header)).join(CSV_SEPARATOR),
    ...rows.map((row) => columns.map((column) => escapeCsv(column.value(row))).join(CSV_SEPARATOR)),
  ];
  return `${BOM}${lines.join("\r\n")}\r\n`;
}

function todayIso(now = new Date()) {
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/** powerup-<tabla>-AAAA-MM-DD.<ext> */
export function buildFilename(table, extension, now = new Date()) {
  return `powerup-${table}-${todayIso(now)}.${extension}`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToCsv({ table, columns, rows }) {
  const blob = new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, buildFilename(table, "csv"));
}

/**
 * PDF con título, fecha, filtro aplicado y la tabla. jsPDF se carga recién al exportar
 * para no sumar su peso a la carga inicial de la app.
 */
export async function exportToPdf({ table, title, subtitle, columns, rows }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: columns.length > 5 ? "landscape" : "portrait" });
  const generated = new Date().toLocaleString("es-AR");

  doc.setFontSize(16);
  doc.text(`PowerUp - ${title}`, 14, 16);
  doc.setFontSize(10);
  doc.text(`Generado: ${generated}`, 14, 23);
  doc.text(subtitle || "Todos los registros", 14, 29);

  autoTable(doc, {
    startY: 34,
    head: [columns.map((column) => column.header)],
    body: rows.map((row) => columns.map((column) => cellText(column.value(row)))),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [214, 0, 0] },
  });

  doc.save(buildFilename(table, "pdf"));
}

/**
 * Recorre todas las páginas de un listado paginado.
 * fetchPage(page, limit) debe devolver { items, totalPages }.
 */
export async function fetchAllPages(fetchPage, limit = 100) {
  const items = [];
  let page = 1;
  let totalPages;

  do {
    const result = await fetchPage(page, limit);
    items.push(...result.items);
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return items;
}

/** Descripción legible de los filtros activos, para el encabezado del PDF. */
export function describeFilters(filters) {
  const parts = filters.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);
  return parts.length ? `Filtros: ${parts.join(" · ")}` : "Todos los registros";
}
