import type { ShopProfile, TransactionRecord } from '../types/exchange';
import { formatDateTimeFr, formatMoney } from './format';

/**
 * Normalise un numéro RDC ou international pour les liens wa.me (chiffres uniquement).
 * Retourne '' si le numéro est trop court pour être valide.
 */
export function normalizeWhatsAppDigits(rawPhone?: string | null): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) {
    return `243${digits.slice(1)}`;
  }
  return digits.length >= 9 && digits.length <= 15 ? digits : '';
}

/**
 * Construit une URL https://wa.me sécurisée (jamais javascript:/data:).
 */
export function buildWhatsAppUrl(message: string, phone?: string | null): string {
  const digits = normalizeWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Reçu officiel formaté pour envoi relationnel WhatsApp assisté (0 USD).
 */
export function buildReceiptWhatsAppUrl(
  transaction: TransactionRecord,
  shopProfile?: ShopProfile | null,
  clientPhone?: string | null
): string {
  const shopName = shopProfile?.nom_commercial || 'ChangeFlow';
  const lines = [
    `*${shopName} — Reçu de change*`,
    `Réf : *${transaction.reference}*`,
    `Date : ${formatDateTimeFr(transaction.date_transaction)}`,
    `Client : ${transaction.nom_client}`,
    `Opération : ${transaction.code_source} → ${transaction.code_cible}`,
    `Montant donné : *${formatMoney(transaction.montant_source)} ${transaction.code_source}*`,
    `Taux appliqué : 1 ${transaction.code_source} = ${transaction.taux_conversion} ${transaction.code_cible}`,
    `Montant reçu : *${formatMoney(transaction.montant_cible)} ${transaction.code_cible}*`,
  ];

  if (Number(transaction.frais_commission || 0) > 0) {
    lines.push(
      `Frais / Commission : ${formatMoney(transaction.frais_commission)} ${transaction.code_cible}`
    );
  }

  lines.push('', 'Merci pour votre confiance.');
  if (shopProfile?.telephone) {
    lines.push(`Contact : ${shopProfile.telephone}`);
  }

  return buildWhatsAppUrl(lines.join('\n'), clientPhone);
}

/**
 * Message relationnel d'accueil / suivi client pour WhatsApp assisté (0 USD).
 */
export function buildClientWhatsAppUrl(clientName: string, clientPhone: string): string {
  const message = [
    `Bonjour *${clientName}*,`,
    'Nous restons à votre disposition pour vos opérations de change et vos demandes de taux du jour.',
    '',
    'Cordialement,',
    'Votre bureau de change ChangeFlow',
  ].join('\n');
  return buildWhatsAppUrl(message, clientPhone);
}
