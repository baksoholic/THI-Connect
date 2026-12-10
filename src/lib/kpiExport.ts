import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ExportColumn {
  header: string;
  key: string;
}

/**
 * Export array of objects ke file Excel (.xlsx)
 */
export function exportToExcel(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  rows: Record<string, any>[]
) {
  const formattedRows = rows.map((row) => {
    const obj: Record<string, any> = {};
    for (const col of columns) {
      obj[col.header] = row[col.key] ?? "-";
    }
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}

/**
 * Export laporan KPI ke PDF profesional beridentitas YPI Tunas Harapan Ilahi
 */
export function exportToPdf(params: {
  filename: string;
  title: string;
  subtitle: string;
  columns: ExportColumn[];
  rows: Record<string, any>[];
  summaryText?: string;
}) {
  const { filename, title, subtitle, columns, rows, summaryText } = params;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  // Header Banner Hijau YPI THI
  doc.setFillColor(0, 89, 41); // #005929
  doc.rect(0, 0, 297, 26, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("YAYASAN PENDIDIKAN ISLAM TUNAS HARAPAN ILAHI", 14, 11);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`${title} — ${subtitle}`, 14, 18);

  doc.setFontSize(8);
  doc.text(
    `Dicetak: ${new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })}`,
    283,
    18,
    { align: "right" }
  );

  // Garis Aksen Emas (#C6A15B)
  doc.setDrawColor(198, 161, 91);
  doc.setLineWidth(1);
  doc.line(0, 26, 297, 26);

  let startY = 33;
  if (summaryText) {
    doc.setTextColor(40, 40, 40);
    doc.setFontSize(9);
    doc.text(summaryText, 14, startY);
    startY += 7;
  }

  autoTable(doc, {
    startY,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? "-"))),
    theme: "grid",
    headStyles: {
      fillColor: [0, 89, 41],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
    },
    alternateRowStyles: {
      fillColor: [245, 247, 246], // #F5F7F6
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

/**
 * Parse file Excel (.xlsx / .xls) untuk Import Master Data KPI
 */
export async function parseExcelFile(file: File): Promise<Record<string, any>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const worksheet = workbook.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json(worksheet, { defval: "" });
}
