import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildFilename,
  describeFilters,
  escapeCsv,
  exportToCsv,
  exportToPdf,
  fetchAllPages,
  toCsv,
} from "./exportUtils";

const save = vi.fn();
const text = vi.fn();
const autoTable = vi.fn();

vi.mock("jspdf", () => ({
  jsPDF: vi.fn(function jsPDF() {
    return { setFontSize: vi.fn(), text, save };
  }),
}));
vi.mock("jspdf-autotable", () => ({ autoTable: (...args) => autoTable(...args) }));

const columns = [
  { header: "Nombre", value: (row) => row.nombre },
  { header: "Series", value: (row) => row.series },
];

function interceptDownload() {
  const blobs = [];
  URL.createObjectURL = vi.fn((blob) => {
    blobs.push(blob);
    return "blob:powerup";
  });
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  return { blobs, click };
}

afterEach(() => {
  save.mockClear();
  text.mockClear();
  autoTable.mockClear();
});

describe("CSV", () => {
  it("usa ; como separador, BOM UTF-8 y escapa lo necesario", () => {
    const csv = toCsv(columns, [
      { nombre: "Press; banca", series: 3 },
      { nombre: 'Curl "martillo"', series: null },
    ]);

    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toBe('﻿Nombre;Series\r\n"Press; banca";3\r\n"Curl ""martillo""";\r\n');
    expect(escapeCsv("Sentadilla búlgara")).toBe("Sentadilla búlgara");
  });

  it("descarga el archivo con el nombre de la tabla y la fecha", async () => {
    const { blobs, click } = interceptDownload();

    exportToCsv({ table: "ejercicios", columns, rows: [{ nombre: "Sentadilla", series: 3 }] });

    expect(click).toHaveBeenCalled();
    expect(await blobs[0].text()).toContain("Sentadilla;3");
    expect(buildFilename("ejercicios", "csv", new Date(2026, 11, 4, 10))).toBe(
      "powerup-ejercicios-2026-12-04.csv",
    );
  });
});

describe("PDF", () => {
  it("arma el documento con título, filtro y tabla, y lo guarda", async () => {
    await exportToPdf({
      table: "planes",
      title: "Planes",
      subtitle: "Filtros: Búsqueda: fuerza",
      columns,
      rows: [{ nombre: "Fuerza base", series: 18 }],
    });

    expect(text).toHaveBeenCalledWith("PowerUp - Planes", 14, 16);
    expect(text).toHaveBeenCalledWith("Filtros: Búsqueda: fuerza", 14, 29);
    expect(autoTable.mock.calls[0][1]).toMatchObject({
      head: [["Nombre", "Series"]],
      body: [["Fuerza base", "18"]],
    });
    expect(save).toHaveBeenCalledWith(
      expect.stringMatching(/^powerup-planes-\d{4}-\d{2}-\d{2}\.pdf$/),
    );
  });
});

describe("utilidades de exportación", () => {
  it("recorre todas las páginas de un listado paginado", async () => {
    const fetchPage = vi.fn(async (page) => ({ items: [`p${page}`], totalPages: 3 }));

    expect(await fetchAllPages(fetchPage, 100)).toEqual(["p1", "p2", "p3"]);
    expect(fetchPage).toHaveBeenCalledWith(3, 100);
  });

  it("describe los filtros activos", () => {
    expect(
      describeFilters([
        ["Búsqueda", "press"],
        ["Rol", ""],
      ]),
    ).toBe("Filtros: Búsqueda: press");
    expect(describeFilters([["Búsqueda", ""]])).toBe("Todos los registros");
  });
});
