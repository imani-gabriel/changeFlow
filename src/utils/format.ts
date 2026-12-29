import type { TransactionRecord } from '../types/exchange';

export function formatMoney(value: string | number): string {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return String(value);
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatRate(value: string | number): string {
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return String(value);
  return num.toFixed(6);
}

export function formatDateTimeFr(sqlDatetime: string): string {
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

export function formatDateFr(sqlDatetime: string): string {
  if (!sqlDatetime) return '';
  const isoLike = sqlDatetime.includes('T') ? sqlDatetime : sqlDatetime.replace(' ', 'T');
  const d = new Date(isoLike);
  if (Number.isNaN(d.getTime())) return sqlDatetime;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function exportTransactionsCsv(rows: TransactionRecord[]): void {
  const headers = [
    'Reference',
    'Date',
    'Caissier',
    'Client',
    'Devise Source',
    'Montant Source',
    'Taux Applique',
    'ID Taux',
    'Devise Cible',
    'Montant Cible',
  ];

  const escapeCsv = (val: string | number) => {
    const raw = String(val ?? '');
    const isPlainNumber = /^-?\d+(\.\d+)?$/.test(raw.trim());
    const safe = !isPlainNumber && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    if (safe.includes(';') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const lines = [
    headers.join(';'),
    ...rows.map((r) =>
      [
        r.reference,
        r.date_transaction,
        r.nom_caissier,
        r.nom_client,
        r.code_source,
        r.montant_source,
        r.taux_conversion,
        r.id_taux,
        r.code_cible,
        r.montant_cible,
      ]
        .map(escapeCsv)
        .join(';')
    ),
  ];

  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `journal-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
