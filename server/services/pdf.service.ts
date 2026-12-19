import { jsPDF } from 'jspdf';
import type {
  DeclarationBccSummary,
  RapportZSummary,
  ShopProfile,
  TransactionRecord,
} from '../../src/types/exchange.ts';

function pdfSafe(text: string): string {
  return String(text ?? '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/→/g, '->')
    .replace(/’/g, "'");
}

function formatMoneyFr(value: string | number): string {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return String(value);
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(num)
    .replace(/[\u00a0\u202f]/g, ' ');
}

function formatDateTimeFr(sqlDatetime: string): string {
  if (!sqlDatetime) return '';
  const isoLike = sqlDatetime.includes('T') ? sqlDatetime : sqlDatetime.replace(' ', 'T');
  const d = new Date(isoLike);
  if (Number.isNaN(d.getTime())) return sqlDatetime;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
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

export class PdfService {
  static generateReceiptBuffer(transaction: TransactionRecord, shop?: ShopProfile | null): Buffer {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a5',
    });

    const pageWidth = doc.internal.pageSize.getWidth(); // 148 mm
    const cardX = 12;
    const cardY = 12;
    const cardW = pageWidth - cardX * 2; // 124 mm
    const pad = 8;
    const leftX = cardX + pad;
    const rightX = cardX + cardW - pad;

    const shopName = shop?.nom_commercial || 'ChangeFlow';
    const shopLocation = [shop?.adresse_physique, shop?.commune, shop?.ville]
      .filter(Boolean)
      .join(', ');
    const legalParts = [
      shop?.rccm ? `RCCM: ${shop.rccm}` : '',
      shop?.id_nat ? `ID.NAT: ${shop.id_nat}` : '',
      shop?.nif ? `NIF: ${shop.nif}` : '',
      shop?.agrement_bcc ? `Agr. BCC: ${shop.agrement_bcc}` : '',
    ].filter(Boolean);
    const contactLine = [shop?.telephone, shop?.email].filter(Boolean).join(' · ');

    const subtitleText = pdfSafe(
      [shopLocation || 'Bureau de Change Agréé · Justificatif Client', contactLine]
        .filter(Boolean)
        .join(' · ')
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const wrappedSubtitle = doc.splitTextToSize(subtitleText, cardW - pad * 2) as string[];

    const legalLine = legalParts.length > 0 ? pdfSafe(legalParts.join(' | ')) : '';
    const wrappedLegal = legalLine
      ? (doc.splitTextToSize(legalLine, cardW - pad * 2) as string[])
      : [];

    const footerNote = pdfSafe(
      `Opération validée et archivée au taux officiel en vigueur (${formatDateTimeFr(
        transaction.date_effet_taux
      )}). Merci de vérifier vos espèces avant de quitter le guichet.`
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const wrappedFooter = doc.splitTextToSize(footerNote, cardW - pad * 2) as string[];

    const hasNegotiated =
      transaction.taux_applique &&
      transaction.taux_standard &&
      transaction.taux_applique !== transaction.taux_standard;
    const hasFee = Number(transaction.frais_commission || 0) > 0;
    const extraLot2Rows = (hasNegotiated ? 7.5 : 0) + (hasFee ? 7.5 : 0);

    const extraSubH = Math.max(0, wrappedSubtitle.length - 1) * 3.5;
    const extraLegalH = wrappedLegal.length > 0 ? wrappedLegal.length * 3.5 + 2 : 0;
    const cardH = 116 + extraSubH + extraLegalH + extraLot2Rows + wrappedFooter.length * 4;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.4);
    doc.roundedRect(cardX, cardY, cardW, cardH, 3.5, 3.5, 'FD');

    let y = cardY + 10;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 168, 231);
    doc.text(pdfSafe(shopName), leftX, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafe('Référence'), rightX, y, { align: 'right' });

    y += 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    if (transaction.statut === 'ANNULEE') {
      doc.setTextColor(225, 29, 72);
      doc.text(pdfSafe("Reçu d'Échange [ANNULÉE]"), leftX, y);
    } else {
      doc.setTextColor(15, 23, 42);
      doc.text(pdfSafe("Reçu d'Opération de Change"), leftX, y);
    }

    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe(transaction.reference), rightX, y, { align: 'right' });

    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(wrappedSubtitle, leftX, y);
    y += wrappedSubtitle.length * 3.5;

    if (wrappedLegal.length > 0) {
      y += 0.5;
      doc.setFont('courier', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(wrappedLegal, leftX, y);
      y += wrappedLegal.length * 3.5;
    }

    y += 2.5;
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
        label: hasNegotiated ? `Taux négocié (Std ${transaction.taux_standard})` : `Taux appliqué (Taux #${transaction.id_taux})`,
        value: `1 ${transaction.code_source} = ${transaction.taux_conversion} ${transaction.code_cible}`,
        mono: true,
      },
    ];
    if (hasFee) {
      rows.push({
        label: 'Frais / Commission guichet',
        value: `${formatMoneyFr(transaction.frais_commission)} ${transaction.code_cible}`,
        mono: true,
      });
    }
    if (hasNegotiated && transaction.motif_taux_negocie) {
      rows.push({
        label: 'Note tarifaire',
        value: transaction.motif_taux_negocie.slice(0, 34),
      });
    }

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
      pdfSafe(`${formatMoneyFr(transaction.montant_source)} ${transaction.code_source}`),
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
      pdfSafe(`${formatMoneyFr(transaction.montant_cible)} ${transaction.code_cible}`),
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

    const arrayBuffer = doc.output('arraybuffer');
    return Buffer.from(arrayBuffer);
  }

  static generateRapportZBuffer(report: RapportZSummary, shop?: ShopProfile | null): Buffer {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
    const margin = 14;
    const rightX = pageWidth - margin;
    let y = 16;

    const shopName = shop?.nom_commercial || 'ChangeFlow';
    const shopSub = [
      shop?.adresse_physique,
      shop?.commune,
      shop?.ville,
      shop?.rccm ? `RCCM: ${shop.rccm}` : '',
      shop?.agrement_bcc ? `Agr. BCC: ${shop.agrement_bcc}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 168, 231);
    doc.text(pdfSafe(shopName), margin, y);

    doc.setFont('courier', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafe(`Date Z : ${report.date_rapport}`), rightX, y, { align: 'right' });

    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe('Rapport Z Journalier — Synthèse & Rentabilité'), margin, y);

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const wrappedSub = doc.splitTextToSize(
      pdfSafe(shopSub || 'Bureau de Change · Rapport opérationnel de clôture'),
      pageWidth - margin * 2
    ) as string[];
    doc.text(wrappedSub, margin, y);
    y += wrappedSub.length * 3.8 + 2;

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin, y, rightX, y);
    y += 7;

    // Résumé KPI
    const kpis = [
      { label: 'Opérations validées', val: String(report.nb_operations_validees) },
      { label: 'Extournées / Annulées', val: String(report.nb_operations_annulees) },
      { label: 'Volume estimé (USD)', val: `${formatMoneyFr(report.volume_usd_estime)} USD` },
      { label: 'Marge brute estimée', val: `${formatMoneyFr(report.marge_brute_estimee_usd)} USD` },
    ];
    const colW = (pageWidth - margin * 2 - 9) / 4;
    kpis.forEach((k, idx) => {
      const kx = margin + idx * (colW + 3);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(kx, y, colW, 16, 2, 2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe(k.label), kx + 3, y + 5.5);
      doc.setFont('courier', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfSafe(k.val), kx + 3, y + 12);
    });
    y += 23;

    // Tableau par devise
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe('1. Synthèse des flux, soldes & marges par devise'), margin, y);
    y += 5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Devise', margin + 2, y + 4.8);
    doc.text('Entrées', margin + 36, y + 4.8, { align: 'right' });
    doc.text('Sorties', margin + 68, y + 4.8, { align: 'right' });
    doc.text('Frais perçus', margin + 98, y + 4.8, { align: 'right' });
    doc.text('Marge (USD)', margin + 128, y + 4.8, { align: 'right' });
    doc.text('Solde Caisse', margin + 158, y + 4.8, { align: 'right' });
    doc.text('Écart', rightX - 2, y + 4.8, { align: 'right' });
    y += 8.5;

    for (const row of report.par_devise) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(row.code_devise, margin + 2, y);

      doc.setFont('courier', 'normal');
      doc.text(pdfSafe(formatMoneyFr(row.entrees_change)), margin + 36, y, { align: 'right' });
      doc.text(pdfSafe(formatMoneyFr(row.sorties_change)), margin + 68, y, { align: 'right' });
      doc.text(pdfSafe(formatMoneyFr(row.frais_percus)), margin + 98, y, { align: 'right' });
      doc.text(pdfSafe(formatMoneyFr(row.marge_estimee_usd)), margin + 128, y, { align: 'right' });
      doc.text(pdfSafe(formatMoneyFr(row.solde_caisse_theorique)), margin + 158, y, { align: 'right' });
      doc.text(pdfSafe(formatMoneyFr(row.ecart_billetage)), rightX - 2, y, { align: 'right' });
      y += 6;
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y - 2, rightX, y - 2);
    }

    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe('2. Activité par caissier / guichet'), margin, y);
    y += 5;

    if (report.par_caissier.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe('Aucune opération enregistrée à cette date.'), margin, y + 3);
      y += 9;
    } else {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Caissier', margin + 2, y + 4.8);
      doc.text('Validées', margin + 92, y + 4.8, { align: 'right' });
      doc.text('Annulées', margin + 120, y + 4.8, { align: 'right' });
      doc.text('Volume USD est.', margin + 156, y + 4.8, { align: 'right' });
      doc.text('Frais USD est.', rightX - 2, y + 4.8, { align: 'right' });
      y += 8.5;

      for (const c of report.par_caissier) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(pdfSafe(c.nom_caissier), margin + 2, y);
        doc.setFont('courier', 'normal');
        doc.text(String(c.nb_validees), margin + 92, y, { align: 'right' });
        doc.text(String(c.nb_annulees), margin + 120, y, { align: 'right' });
        doc.text(pdfSafe(formatMoneyFr(c.volume_usd_estime)), margin + 156, y, { align: 'right' });
        doc.text(pdfSafe(formatMoneyFr(c.frais_usd_estime)), rightX - 2, y, { align: 'right' });
        y += 6;
      }
    }

    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      pdfSafe(
        `Taux négociés appliqués : ${report.nb_taux_negocies} · Alertes LBC/FT ouvertes ce jour : ${report.alertes_ouvertes_jour} · Sessions clôturées : ${report.sessions_cloturees_jour}`
      ),
      margin,
      y
    );

    const arrayBuffer = doc.output('arraybuffer');
    return Buffer.from(arrayBuffer);
  }

  static generateDeclarationBccBuffer(
    summary: DeclarationBccSummary,
    shop?: ShopProfile | null
  ): Buffer {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 14;
    const rightX = pageWidth - margin;
    let y = 16;

    const shopName = shop?.nom_commercial || 'ChangeFlow';
    const legalLine = [
      shop?.rccm ? `RCCM: ${shop.rccm}` : '',
      shop?.id_nat ? `ID.NAT: ${shop.id_nat}` : '',
      shop?.nif ? `NIF: ${shop.nif}` : '',
      shop?.agrement_bcc ? `Agrément BCC: ${shop.agrement_bcc}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 168, 231);
    doc.text(pdfSafe(shopName), margin, y);

    doc.setFont('courier', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafe(`Période : ${summary.date_debut} -> ${summary.date_fin}`), rightX, y, {
      align: 'right',
    });

    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe('Déclaration Périodique de Synthèse — BCC / DGI (RDC)'), margin, y);

    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const wrappedLegal = doc.splitTextToSize(
      pdfSafe(legalLine || 'Bureau de Change · État périodique réglementaire'),
      pageWidth - margin * 2
    ) as string[];
    doc.text(wrappedLegal, margin, y);
    y += wrappedLegal.length * 4 + 2;

    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, rightX, y);
    y += 7;

    const kpis = [
      { label: 'Opérations validées', val: String(summary.nb_operations_validees) },
      { label: 'Opérations ≥ 10 000 USD', val: String(summary.nb_operations_seuil_10k) },
      { label: 'Volume estimé (USD)', val: `${formatMoneyFr(summary.volume_total_usd_estime)} USD` },
      { label: 'Commissions (USD)', val: `${formatMoneyFr(summary.commissions_usd_estime)} USD` },
    ];
    const colW = (pageWidth - margin * 2 - 9) / 4;
    kpis.forEach((k, idx) => {
      const kx = margin + idx * (colW + 3);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(kx, y, colW, 16, 2, 2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe(k.label), kx + 3, y + 5.5);
      doc.setFont('courier', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfSafe(k.val), kx + 3, y + 12);
    });
    y += 23;

    // 1. Ventilation par devise
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe('1. Volume global des opérations par devise'), margin, y);
    y += 5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Devise', margin + 2, y + 4.8);
    doc.text('Entrées', margin + 56, y + 4.8, { align: 'right' });
    doc.text('Sorties', margin + 102, y + 4.8, { align: 'right' });
    doc.text('Frais / Comm.', margin + 144, y + 4.8, { align: 'right' });
    doc.text('Opérations', rightX - 2, y + 4.8, { align: 'right' });
    y += 8.5;

    if (summary.par_devise.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe('Aucune transaction validée sur la période sélectionnée.'), margin, y + 2);
      y += 9;
    } else {
      for (const row of summary.par_devise) {
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(15, 23, 42);
        doc.text(row.code_devise, margin + 2, y);
        doc.setFont('courier', 'normal');
        doc.text(pdfSafe(formatMoneyFr(row.entrees)), margin + 56, y, { align: 'right' });
        doc.text(pdfSafe(formatMoneyFr(row.sorties)), margin + 102, y, { align: 'right' });
        doc.text(pdfSafe(formatMoneyFr(row.frais)), margin + 144, y, { align: 'right' });
        doc.text(String(row.nb_operations), rightX - 2, y, { align: 'right' });
        y += 6;
      }
    }

    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafe('2. Opérations atteignant le seuil déclarable (>= 10 000 USD)'), margin, y);
    y += 5;

    if (summary.grosses_operations.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafe('Aucune opération ≥ 10 000 USD enregistrée sur la période.'), margin, y + 2);
      y += 9;
    } else {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Référence', margin + 2, y + 4.8);
      doc.text('Date', margin + 38, y + 4.8);
      doc.text('Client', margin + 72, y + 4.8);
      doc.text('Paire', margin + 122, y + 4.8);
      doc.text('Équiv. USD', rightX - 2, y + 4.8, { align: 'right' });
      y += 8.5;

      for (const op of summary.grosses_operations.slice(0, 25)) {
        if (y > 270) {
          doc.addPage();
          y = 18;
        }
        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(15, 23, 42);
        doc.text(pdfSafe(op.reference), margin + 2, y);
        doc.text(pdfSafe(op.date_transaction.slice(0, 16)), margin + 38, y);
        doc.text(pdfSafe(op.nom_client.slice(0, 24)), margin + 72, y);
        doc.text(pdfSafe(op.paire), margin + 122, y);
        doc.text(pdfSafe(`${formatMoneyFr(op.usd_equiv)} USD`), rightX - 2, y, { align: 'right' });
        y += 5.5;
      }
    }

    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      pdfSafe(
        `Opérations annulées/extournées : ${summary.nb_operations_annulees} · Alertes LBC/FT ouvertes : ${summary.nb_alertes_ouvertes} · Vérifiées/Classées : ${summary.nb_alertes_verifiees}`
      ),
      margin,
      y
    );

    const arrayBuffer = doc.output('arraybuffer');
    return Buffer.from(arrayBuffer);
  }
}
