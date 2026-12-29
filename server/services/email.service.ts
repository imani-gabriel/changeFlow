import db from '../config/database.ts';
import type {
  EmailAlertLevel,
  EmailLogEntry,
  EmailOption2Mode,
  EmailQuotaStatus,
  EmailType,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

function getConfigValue(key: string, fallback: string): string {
  const row = db.prepare('SELECT valeur FROM SAAS_CONFIG WHERE cle = ?').get(key) as
    | { valeur: string }
    | undefined;
  return row?.valeur ?? fallback;
}

function setConfigValue(key: string, value: string): void {
  db.prepare(
    `INSERT INTO SAAS_CONFIG (cle, valeur, updated_at)
     VALUES (?, ?, datetime('now', 'localtime'))
     ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur, updated_at = datetime('now', 'localtime')`
  ).run(key, value);
}

function parseIntSetting(key: string, fallback: number, min: number, max: number): number {
  const raw = Number(getConfigValue(key, String(fallback)));
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, Math.round(raw)));
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isProviderConfigured(): { configured: boolean; apiKey: string; from: string } {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || '').trim();
  return {
    configured: Boolean(apiKey && from),
    apiKey,
    from,
  };
}

function computeAlertLevel(
  usedMonthly: number,
  quotaMonthly: number,
  usedDaily: number,
  quotaDaily: number,
  seuilAlertePct: number,
  seuilReserveOtpPct: number
): EmailAlertLevel {
  if (usedMonthly >= quotaMonthly || usedDaily >= quotaDaily) return 'ATTEINT';
  const pctMonthly = quotaMonthly > 0 ? (usedMonthly / quotaMonthly) * 100 : 0;
  const pctDaily = quotaDaily > 0 ? (usedDaily / quotaDaily) * 100 : 0;
  const pct = Math.max(pctMonthly, pctDaily);
  if (pct >= seuilReserveOtpPct) return 'RESERVE_OTP';
  if (pct >= seuilAlertePct) return 'PREVENTIF';
  return 'OK';
}

function logEmail(input: {
  type_email: EmailType;
  priorite: 'CRITIQUE' | 'STANDARD';
  destinataire: string;
  sujet: string;
  id_organisation?: number | null;
  statut: 'ENVOYE' | 'PREVISUALISATION' | 'RESERVE_QUOTA' | 'ECHEC';
  fournisseur?: string;
  erreur?: string;
}): void {
  db.prepare(
    `INSERT INTO EMAIL_LOG (
      type_email, priorite, destinataire, sujet, id_organisation, statut, fournisseur, erreur
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    input.type_email,
    input.priorite,
    input.destinataire.trim().slice(0, 200),
    input.sujet.trim().slice(0, 200),
    input.id_organisation ?? null,
    input.statut,
    input.fournisseur ?? 'RESEND',
    (input.erreur ?? '').slice(0, 300)
  );
}

export interface EmailSendResult {
  sent: boolean;
  delivery_mode: 'PROVIDER' | 'PREVIEW';
  quota_alert_level: EmailAlertLevel;
  reason?: 'PROVIDER_NOT_CONFIGURED' | 'OPTION2_RESERVE' | 'OPTION2_INDISPONIBLE' | 'QUOTA_REACHED' | 'OTP_RESERVE' | 'PROVIDER_ERROR';
}

export class EmailService {
  static isWhatsAppOtpEnabled(): boolean {
    const envEnabled = (process.env.WHATSAPP_OTP_ENABLED || '').trim().toLowerCase() === 'true';
    const dbEnabled = getConfigValue('whatsapp_otp_actif', '0') === '1';
    return envEnabled && dbEnabled;
  }

  static getSettings(): {
    quota_mensuel: number;
    quota_journalier: number;
    seuil_alerte_pct: number;
    seuil_reserve_otp_pct: number;
    mode_option2: EmailOption2Mode;
    whatsapp_otp_actif: boolean;
  } {
    const rawMode = getConfigValue('email_mode_option2', 'ACTIF').toUpperCase();
    const modeOption2: EmailOption2Mode =
      rawMode === 'RESERVE' || rawMode === 'INDISPONIBLE' ? rawMode : 'ACTIF';

    return {
      quota_mensuel: parseIntSetting('email_quota_mensuel', 3000, 50, 100000),
      quota_journalier: parseIntSetting('email_quota_journalier', 100, 10, 10000),
      seuil_alerte_pct: parseIntSetting('email_seuil_alerte_pct', 75, 40, 95),
      seuil_reserve_otp_pct: parseIntSetting('email_seuil_reserve_otp_pct', 90, 60, 99),
      mode_option2: modeOption2,
      whatsapp_otp_actif: getConfigValue('whatsapp_otp_actif', '0') === '1',
    };
  }

  static updateSettings(input: {
    quota_mensuel?: number;
    quota_journalier?: number;
    seuil_alerte_pct?: number;
    seuil_reserve_otp_pct?: number;
    mode_option2?: string;
    whatsapp_otp_actif?: boolean;
  }): EmailQuotaStatus {
    const current = this.getSettings();

    const quotaMensuel =
      input.quota_mensuel !== undefined ? Number(input.quota_mensuel) : current.quota_mensuel;
    const quotaJournalier =
      input.quota_journalier !== undefined
        ? Number(input.quota_journalier)
        : current.quota_journalier;
    const seuilAlerte =
      input.seuil_alerte_pct !== undefined
        ? Number(input.seuil_alerte_pct)
        : current.seuil_alerte_pct;
    const seuilReserve =
      input.seuil_reserve_otp_pct !== undefined
        ? Number(input.seuil_reserve_otp_pct)
        : current.seuil_reserve_otp_pct;

    if (!Number.isInteger(quotaMensuel) || quotaMensuel < 50 || quotaMensuel > 100000) {
      throw new AppError('Le quota mensuel doit être un entier entre 50 et 100 000.', 400);
    }
    if (!Number.isInteger(quotaJournalier) || quotaJournalier < 10 || quotaJournalier > 10000) {
      throw new AppError('Le quota journalier doit être un entier entre 10 et 10 000.', 400);
    }
    if (!Number.isInteger(seuilAlerte) || seuilAlerte < 40 || seuilAlerte > 95) {
      throw new AppError("Le seuil d'alerte préventif doit être compris entre 40% et 95%.", 400);
    }
    if (!Number.isInteger(seuilReserve) || seuilReserve < 60 || seuilReserve > 99) {
      throw new AppError('La réserve OTP doit être comprise entre 60% et 99%.', 400);
    }
    if (seuilReserve <= seuilAlerte) {
      throw new AppError(
        "La réserve OTP doit être strictement supérieure au seuil d'alerte préventif.",
        400
      );
    }

    const modeRaw = (input.mode_option2 ?? current.mode_option2).toUpperCase();
    if (modeRaw !== 'ACTIF' && modeRaw !== 'RESERVE' && modeRaw !== 'INDISPONIBLE') {
      throw new AppError('Mode Option 2 invalide (ACTIF, RESERVE ou INDISPONIBLE).', 400);
    }

    setConfigValue('email_quota_mensuel', String(quotaMensuel));
    setConfigValue('email_quota_journalier', String(quotaJournalier));
    setConfigValue('email_seuil_alerte_pct', String(seuilAlerte));
    setConfigValue('email_seuil_reserve_otp_pct', String(seuilReserve));
    setConfigValue('email_mode_option2', modeRaw);
    if (input.whatsapp_otp_actif !== undefined) {
      setConfigValue('whatsapp_otp_actif', input.whatsapp_otp_actif ? '1' : '0');
    }

    return this.getQuotaStatus();
  }

  static getQuotaStatus(): EmailQuotaStatus {
    const settings = this.getSettings();
    const provider = isProviderConfigured();

    const monthlyRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM EMAIL_LOG
         WHERE statut = 'ENVOYE'
           AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')`
      )
      .get() as { count: number };

    const dailyRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM EMAIL_LOG
         WHERE statut = 'ENVOYE'
           AND date(created_at) = date('now', 'localtime')`
      )
      .get() as { count: number };

    const previewMonthlyRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM EMAIL_LOG
         WHERE statut = 'PREVISUALISATION'
           AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')`
      )
      .get() as { count: number };

    const breakdownRows = db
      .prepare(
        `SELECT type_email, COUNT(*) AS total,
                SUM(CASE WHEN statut = 'ENVOYE' THEN 1 ELSE 0 END) AS envoyes
         FROM EMAIL_LOG
         WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')
         GROUP BY type_email`
      )
      .all() as Array<{ type_email: EmailType; total: number; envoyes: number }>;

    const recentLogs = db
      .prepare(
        `SELECT id_email_log, type_email, priorite, destinataire, sujet,
                id_organisation, statut, fournisseur, erreur, created_at
         FROM EMAIL_LOG
         ORDER BY id_email_log DESC
         LIMIT 25`
      )
      .all() as EmailLogEntry[];

    const usedMonthly = monthlyRow.count;
    const usedDaily = dailyRow.count;
    const pctMonthly =
      settings.quota_mensuel > 0
        ? Math.min(100, Math.round((usedMonthly / settings.quota_mensuel) * 1000) / 10)
        : 0;
    const pctDaily =
      settings.quota_journalier > 0
        ? Math.min(100, Math.round((usedDaily / settings.quota_journalier) * 1000) / 10)
        : 0;

    const alertLevel = computeAlertLevel(
      usedMonthly,
      settings.quota_mensuel,
      usedDaily,
      settings.quota_journalier,
      settings.seuil_alerte_pct,
      settings.seuil_reserve_otp_pct
    );

    const byType: Record<EmailType, { total: number; envoyes: number }> = {
      OTP: { total: 0, envoyes: 0 },
      SECURITE: { total: 0, envoyes: 0 },
      SYSTEME: { total: 0, envoyes: 0 },
      AUTRE: { total: 0, envoyes: 0 },
    };
    for (const row of breakdownRows) {
      byType[row.type_email] = { total: row.total, envoyes: row.envoyes ?? 0 };
    }

    return {
      fournisseur: 'RESEND',
      fournisseur_configure: provider.configured,
      expediteur_masque: provider.configured ? provider.from : '',
      mode_option2: settings.mode_option2,
      whatsapp_otp_actif: settings.whatsapp_otp_actif,
      whatsapp_otp_env_ready:
        (process.env.WHATSAPP_OTP_ENABLED || '').trim().toLowerCase() === 'true',
      quota_mensuel: settings.quota_mensuel,
      quota_journalier: settings.quota_journalier,
      seuil_alerte_pct: settings.seuil_alerte_pct,
      seuil_reserve_otp_pct: settings.seuil_reserve_otp_pct,
      utilises_mois: usedMonthly,
      utilises_jour: usedDaily,
      previsualisations_mois: previewMonthlyRow.count,
      pct_mois: pctMonthly,
      pct_jour: pctDaily,
      niveau_alerte: alertLevel,
      repartition_types: byType,
      journaux_recents: recentLogs,
    };
  }

  static async sendEmail(input: {
    to: string;
    subject: string;
    html: string;
    text: string;
    type_email: EmailType;
    priorite: 'CRITIQUE' | 'STANDARD';
    id_organisation?: number | null;
  }): Promise<EmailSendResult> {
    const settings = this.getSettings();
    const provider = isProviderConfigured();

    const monthlyRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM EMAIL_LOG
         WHERE statut = 'ENVOYE'
           AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')`
      )
      .get() as { count: number };
    const dailyRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM EMAIL_LOG
         WHERE statut = 'ENVOYE'
           AND date(created_at) = date('now', 'localtime')`
      )
      .get() as { count: number };

    const alertLevel = computeAlertLevel(
      monthlyRow.count,
      settings.quota_mensuel,
      dailyRow.count,
      settings.quota_journalier,
      settings.seuil_alerte_pct,
      settings.seuil_reserve_otp_pct
    );

    if (settings.mode_option2 !== 'ACTIF') {
      logEmail({
        type_email: input.type_email,
        priorite: input.priorite,
        destinataire: input.to,
        sujet: input.subject,
        id_organisation: input.id_organisation,
        statut: 'PREVISUALISATION',
        erreur: `Option 2 en mode ${settings.mode_option2}`,
      });
      return {
        sent: false,
        delivery_mode: 'PREVIEW',
        quota_alert_level: alertLevel,
        reason: settings.mode_option2 === 'RESERVE' ? 'OPTION2_RESERVE' : 'OPTION2_INDISPONIBLE',
      };
    }

    if (alertLevel === 'ATTEINT') {
      logEmail({
        type_email: input.type_email,
        priorite: input.priorite,
        destinataire: input.to,
        sujet: input.subject,
        id_organisation: input.id_organisation,
        statut: 'RESERVE_QUOTA',
        erreur: 'Quota gratuit mensuel ou journalier atteint (100%)',
      });
      return {
        sent: false,
        delivery_mode: 'PREVIEW',
        quota_alert_level: alertLevel,
        reason: 'QUOTA_REACHED',
      };
    }

    if (alertLevel === 'RESERVE_OTP' && input.priorite !== 'CRITIQUE') {
      logEmail({
        type_email: input.type_email,
        priorite: input.priorite,
        destinataire: input.to,
        sujet: input.subject,
        id_organisation: input.id_organisation,
        statut: 'RESERVE_QUOTA',
        erreur: 'Zone réserve OTP active — e-mail non critique suspendu',
      });
      return {
        sent: false,
        delivery_mode: 'PREVIEW',
        quota_alert_level: alertLevel,
        reason: 'OTP_RESERVE',
      };
    }

    if (!provider.configured) {
      logEmail({
        type_email: input.type_email,
        priorite: input.priorite,
        destinataire: input.to,
        sujet: input.subject,
        id_organisation: input.id_organisation,
        statut: 'PREVISUALISATION',
        erreur: 'RESEND_API_KEY ou EMAIL_FROM non configuré',
      });
      return {
        sent: false,
        delivery_mode: 'PREVIEW',
        quota_alert_level: alertLevel,
        reason: 'PROVIDER_NOT_CONFIGURED',
      };
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${provider.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: provider.from,
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
      });

      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        logEmail({
          type_email: input.type_email,
          priorite: input.priorite,
          destinataire: input.to,
          sujet: input.subject,
          id_organisation: input.id_organisation,
          statut: 'ECHEC',
          erreur: `HTTP ${response.status} ${bodyText.slice(0, 180)}`,
        });
        return {
          sent: false,
          delivery_mode: 'PREVIEW',
          quota_alert_level: alertLevel,
          reason: 'PROVIDER_ERROR',
        };
      }

      logEmail({
        type_email: input.type_email,
        priorite: input.priorite,
        destinataire: input.to,
        sujet: input.subject,
        id_organisation: input.id_organisation,
        statut: 'ENVOYE',
      });

      return {
        sent: true,
        delivery_mode: 'PROVIDER',
        quota_alert_level: alertLevel,
      };
    } catch (err) {
      logEmail({
        type_email: input.type_email,
        priorite: input.priorite,
        destinataire: input.to,
        sujet: input.subject,
        id_organisation: input.id_organisation,
        statut: 'ECHEC',
        erreur: (err as Error).message.slice(0, 220),
      });
      return {
        sent: false,
        delivery_mode: 'PREVIEW',
        quota_alert_level: alertLevel,
        reason: 'PROVIDER_ERROR',
      };
    }
  }

  static async sendOtpEmail(input: {
    to: string;
    code: string;
    expiresMinutes?: number;
  }): Promise<EmailSendResult> {
    const minutes = input.expiresMinutes ?? 10;
    const safeCode = escapeHtml(input.code);
    const subject = 'ChangeFlow — Votre code de vérification OTP';
    const text = `Votre code de vérification ChangeFlow est : ${input.code}\n\nCe code est valable ${minutes} minutes et ne doit être communiqué à personne.\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.`;
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#1EA8E7;letter-spacing:0.04em;text-transform:uppercase;">ChangeFlow · Sécurité</p>
        <h2 style="margin:0 0 12px;font-size:20px;">Code de vérification unique</h2>
        <p style="margin:0 0 20px;font-size:14px;color:#334155;line-height:1.5;">
          Utilisez ce code pour confirmer votre adresse e-mail et ouvrir votre espace ChangeFlow :
        </p>
        <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:18px;text-align:center;margin:0 0 20px;">
          <span style="font-family:Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.35em;color:#0f172a;">${safeCode}</span>
        </div>
        <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
          Valable pendant ${minutes} minutes. Ne partagez jamais ce code.
        </p>
      </div>
    `;

    return this.sendEmail({
      to: input.to,
      subject,
      html,
      text,
      type_email: 'OTP',
      priorite: 'CRITIQUE',
    });
  }

  static async sendSecurityAlert(input: {
    to: string;
    title: string;
    details: string;
    id_organisation?: number | null;
  }): Promise<EmailSendResult> {
    const safeTitle = escapeHtml(input.title);
    const safeDetails = escapeHtml(input.details);
    const subject = `ChangeFlow — Alerte sécurité : ${input.title}`;
    const text = `${input.title}\n\n${input.details}\n\nSi vous n'êtes pas à l'origine de cette action, changez immédiatement votre mot de passe ou contactez votre administrateur.`;
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #fecaca;border-radius:12px;color:#0f172a;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#dc2626;letter-spacing:0.04em;text-transform:uppercase;">Alerte de sécurité</p>
        <h2 style="margin:0 0 12px;font-size:18px;">${safeTitle}</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#334155;line-height:1.5;">${safeDetails}</p>
        <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
          Si vous n'êtes pas à l'origine de cette action, changez immédiatement votre accès et avertissez votre administrateur.
        </p>
      </div>
    `;

    return this.sendEmail({
      to: input.to,
      subject,
      html,
      text,
      type_email: 'SECURITE',
      priorite: 'CRITIQUE',
      id_organisation: input.id_organisation,
    });
  }
}
