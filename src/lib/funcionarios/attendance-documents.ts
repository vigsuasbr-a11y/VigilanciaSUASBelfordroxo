import {
  AlignmentType, Document, HeightRule, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { displayCalendarDate } from "@/lib/funcionarios/aniversarios";
import { renderPdf } from "@/lib/funcionarios/downloads";
import type { EmployeeLeave } from "@/lib/funcionarios/frequencia";

export type AttendanceIdentity = {
  nome: string;
  cargo: string | null;
  matricula: string | null;
  carga_horaria: string | null;
  setor: string | null;
  setor_categoria: string | null;
  vinculo: string | null;
};

const office = "Secretaria Municipal de Assistência Social e Cidadania";
const columns = ["Dia", "Entrada", "Saída almoço", "Retorno almoço", "Saída", "Rúbrica", "Observações"];
const widths = [31, 56, 67, 72, 48, 53, 194];

function identity(employee: AttendanceIdentity) {
  return [
    `Nome do servidor: ${employee.nome}`,
    `Cargo: ${employee.cargo || "—"}    Matrícula: ${employee.matricula || "—"}`,
    `Carga horária: ${employee.carga_horaria || "—"}    Lotação: ${employee.setor || employee.setor_categoria || "—"}`,
  ];
}

export async function attendanceWord(employee: AttendanceIdentity, month: string, rows: string[][]) {
  const monthLabel = `${month.slice(5)}/${month.slice(0, 4)}`;
  const makeRow = (values: string[], header = false) => new TableRow({
    tableHeader: header,
    cantSplit: true,
    height: { value: 315, rule: HeightRule.ATLEAST },
    children: values.map((text, index) => new TableCell({
      width: { size: widths[index] * 20, type: WidthType.DXA },
      shading: header ? { fill: "E9EEF6" } : undefined,
      children: [new Paragraph({ alignment: index === 6 ? AlignmentType.LEFT : AlignmentType.CENTER,
        children: [new TextRun({ text, bold: header, size: 17 })] })],
    })),
  });
  return new Uint8Array(await Packer.toBuffer(wordDocument([
    paragraph(office),
    paragraph(`Folha de ponto – ${monthLabel}`, true, 32),
    ...identity(employee).map((line) => paragraph(line)),
    new Table({
      width: { size: widths.reduce((total, width) => total + width, 0) * 20, type: WidthType.DXA },
      rows: [makeRow(columns, true), ...rows.map((row) => makeRow(row))],
    }),
    paragraph("Assinatura do servidor _____________________    Responsável _____________________"),
  ])));
}

export function attendancePdf(employee: AttendanceIdentity, month: string, rows: string[][]) {
  return renderPdf((doc) => {
    const header = () => {
      doc.font("Helvetica").fontSize(10).text(office);
      doc.font("Helvetica-Bold").fontSize(16).text(`Folha de ponto – ${month.slice(5)}/${month.slice(0, 4)}`);
      doc.font("Helvetica").fontSize(9);
      for (const field of identity(employee)) doc.text(field);
      doc.moveDown(0.6);
      return renderRow(columns, doc.y, 18, true);
    };
    const renderRow = (values: string[], y: number, height: number, bold = false) => {
      let x = 36;
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8);
      values.forEach((value, index) => {
        const width = widths[index];
        doc.rect(x, y, width, height).stroke();
        doc.text(value, x + 3, y + 4, { width: width - 6, height: height - 4, align: index === 6 ? "left" : "center" });
        x += width;
      });
      return y + height;
    };
    let y = header();
    for (const row of rows) {
      const height = Math.max(17, doc.font("Helvetica").fontSize(8).heightOfString(row[6], { width: widths[6] - 6 }) + 8);
      if (y + height > doc.page.height - 60) { doc.addPage(); y = header(); }
      y = renderRow(row, y, height);
    }
    doc.font("Helvetica").fontSize(9).text("Assinatura do servidor ___________________    Responsável ___________________", 36, y + 15);
  });
}

export async function vacationWord(employee: AttendanceIdentity, leave: EmployeeLeave) {
  const period = (start: string | null, end: string | null) =>
    start && end ? `${displayCalendarDate(start)} a ${displayCalendarDate(end)}` : "____/____/________ a ____/____/________";
  return new Uint8Array(await Packer.toBuffer(wordDocument([
    paragraph(office),
    paragraph("Pedido de férias", true, 36),
    paragraph("Secretaria Municipal de Administração / Recursos Humanos"),
    paragraph("Período concessivo de férias", true),
    paragraph(period(leave.inicio, leave.fim)),
    ...identity(employee).map((line) => paragraph(line)),
    paragraph(`Tipo de vínculo: ${employee.vinculo || "—"}`),
    paragraph("Período aquisitivo de férias", true),
    paragraph(period(leave.aquisitivo_inicio, leave.aquisitivo_fim)),
    ...["Assinatura do funcionário", "Assinatura do responsável pelo setor", "Assinatura do secretário"].flatMap((label) => [
      paragraph("__________________________________________________"), paragraph(label),
    ]),
    paragraph("O pedido deverá ser entregue à Secretaria Municipal de Administração com 30 dias de antecedência."),
  ])));
}

function paragraph(text: string, bold = false, size = 22) {
  return new Paragraph({ spacing: { after: 130 }, children: [new TextRun({ text, bold, size })] });
}

function wordDocument(children: (Paragraph | Table)[]) {
  return new Document({
    styles: { default: { document: { run: { font: "Times New Roman", size: 22 } } } },
    sections: [{ properties: { page: {
      size: { width: 11906, height: 16838 },
      margin: { top: 720, bottom: 720, left: 720, right: 720 },
    } }, children }],
  });
}
