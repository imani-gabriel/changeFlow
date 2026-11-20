import { jsPDF } from 'jspdf';
import type { TransactionRecord } from '../types/exchange';
import { formatDateTimeFr, formatMoney } from './format';

function pdfSafe(text: string): string {
  return text
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/→/g, '->')
    .replace(/’/g, "'");
}

function drawDashedLine(doc: jsPDF, x1: number, x2: number, y: number): void {
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  const dash = 1.6;
  const gap = 1.4;
  let x = x1;
  while (x < x2) {
    const end = Math.min(x + dash, x2);
    doc.line(x, y, end, y);
    x += dash + gap;
  }
}

export function buildReceiptPdfDoc(transaction: TransactionRecord): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const cardX = 12;
  const cardY = 14;
  const cardW = pageWidth - cardX * 2;
  const pad = 8;
  const leftX = cardX + pad;
  const rightX = cardX + cardW - pad;

  const footerNote = pdfSafe(
    `Opération validée et archivée au taux officiel en vigueur (${formatDateTimeFr(
      transaction.date_effet_taux
    )}). Merci de vérifier vos espèces avant de quitter le guichet.`
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const wrappedFooter = doc.splitTextToSize(footerNote, cardW - pad * 2) as string[];

  const cardH = 114 + wrappedFooter.length * 4;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.roundedRect(cardX, cardY, cardW, cardH, 3.5, 3.5, 'FD');

  let y = cardY + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 168, 231);
  doc.text('ChangeFlow', leftX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafe('Référence'), rightX, y, { align: 'right' });

  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafe("Reçu d'Opération de Change"), leftX, y);

  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.text(pdfSafe(transaction.reference), rightX, y, { align: 'right' });

  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafe('Bureau de Change Agréé · Justificatif Client'), leftX, y);

  y += 5.5;
  drawDashedLine(doc, leftX, rightX, y);

  const rows: Array<{ label: string; value: string; mono?: boolean; bold?: boolean }> = [
    {
      label: 'Date & Heure',
      value: formatDateTimeFr(transaction.date_transaction),
      mono: true,
    },
    {
      label: 'Opération',
      value: `Échange ${transaction.code_source} -> ${transaction.code_cible}`,
      bold: true,
    },
    {
      label: 'Caissier',
      value: transaction.nom_caissier,
    },
    {
      label: 'Client',
      value: transaction.nom_client,
    },
    {
      label: `Taux appliqué (Taux #${transaction.id_taux})`,
      value: `1 ${transaction.code_source} = ${transaction.taux_conversion} ${transaction.code_cible}`,
      mono: true,
    },
  ];

  y += 7;
  for (const row of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafe(row.label), leftX, y);

    doc.setFont(row.mono ? 'courier' : 'helvetica', row.bold || row.mono ? 'bold' : 'normal');
    doc.setFontSize(row.mono ? 8.5 : 9);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe(row.value), rightX, y, { align: 'right' });
    y += 7.5;
  }

  y -= 1.5;
  drawDashedLine(doc, leftX, rightX, y);

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(pdfSafe('Montant donné'), leftX, y);

  doc.setFont('courier', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    pdfSafe(`${formatMoney(transaction.montant_source)} ${transaction.code_source}`),
    rightX,
    y,
    { align: 'right' }
  );

  y += 4;
  doc.setDrawColor(241, 245, 249);
  doc.setLineWidth(0.3);
  doc.line(leftX, y, rightX, y);

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(pdfSafe('Montant reçu'), leftX, y);

  doc.setFont('courier', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(30, 168, 231);
  doc.text(
    pdfSafe(`${formatMoney(transaction.montant_cible)} ${transaction.code_cible}`),
    rightX,
    y,
    { align: 'right' }
  );

  y += 6;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(leftX, y, rightX, y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(wrappedFooter, leftX, y);

  return doc;
}

export function getReceiptPdfFilename(transaction: TransactionRecord): string {
  const safeRef = transaction.reference.replace(/[^A-Za-z0-9_-]/g, '_');
  return `Recu-${safeRef}.pdf`;
}

export function downloadReceiptPdf(transaction: TransactionRecord): string {
  const doc = buildReceiptPdfDoc(transaction);
  const filename = getReceiptPdfFilename(transaction);
  const blobUrl = doc.output('bloburl');
  try {
    doc.save(filename);
  } catch {
    // Fallback si le téléchargement automatique est bloqué par un iframe sandboxé
  }
  return String(blobUrl);
}
