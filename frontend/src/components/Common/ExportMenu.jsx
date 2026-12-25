import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { exportToCsv, exportToPdf } from "../../utils/exportUtils";

/**
 * Botón "Exportar" de un listado.
 *
 * "Resultados" exporta con los filtros activos y "Todo" sin filtros; cada uno en PDF o
 * CSV. fetchRows(scope) pide los datos al backend: scope es "filtered" o "all".
 */
function ExportMenu({ table, title, columns, fetchRows, filtersLabel }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleExport(scope, format) {
    setBusy(true);
    setError("");

    try {
      const rows = await fetchRows(scope);
      const subtitle = scope === "all" ? "Todos los registros" : filtersLabel;

      if (format === "pdf") {
        await exportToPdf({ table, title, subtitle, columns, rows });
      } else {
        exportToCsv({ table, columns, rows });
      }
      setOpen(false);
    } catch (requestError) {
      setError(requestError.message || "No se pudo exportar el listado");
    } finally {
      setBusy(false);
    }
  }

  const option = (scope, format, label) => (
    <button
      type="button"
      className="ghost-button"
      disabled={busy}
      aria-label={`Exportar ${scope === "all" ? "todo" : "resultados"} en ${format.toUpperCase()}`}
      onClick={() => handleExport(scope, format)}
    >
      {format === "pdf" ? <FileText size={16} /> : <FileSpreadsheet size={16} />}
      {label}
    </button>
  );

  return (
    <div className="export-menu">
      <button
        type="button"
        className="secondary-button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Download size={17} />
        {busy ? "Exportando..." : "Exportar"}
      </button>

      {open && (
        <div className="export-options" role="group" aria-label="Opciones de exportación">
          <div>
            <span className="muted">Resultados ({filtersLabel})</span>
            {option("filtered", "pdf", "PDF")}
            {option("filtered", "csv", "CSV")}
          </div>
          <div>
            <span className="muted">Todo</span>
            {option("all", "pdf", "PDF")}
            {option("all", "csv", "CSV")}
          </div>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default ExportMenu;
