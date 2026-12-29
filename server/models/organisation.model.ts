import crypto from 'node:crypto';
import db from '../config/database.ts';
import type {
  AuditAdminEntry,
  BillingCurrencyRdc,
  BillingCycle,
  DeploymentMode,
  OrganisationRecord,
  PaiementAbonnementRecord,
  PaymentOperatorRdc,
  PaymentStatus,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../../src/types/exchange.ts';
import { formatAmount2 } from '../utils/decimal.ts';

interface RawOrganisationRow {
  id_organisation: number;
  code_org: string;
  nom_enseigne: string;
  proprietaire_nom: string;
  email_proprietaire: string;
  telephone: string;
  password_hash: string | null;
  plan_abonnement: SubscriptionPlan;
  cycle_facturation: BillingCycle;
  statut_abonnement: SubscriptionStatus;
  max_shops: number | null;
  essai_debut_at: string;
  essai_fin_at: string;
  abonnement_fin_at: string | null;
  otp_verifie: number;
  mode_deploiement: DeploymentMode;
  notes_support: string;
  created_at: string;
  updated_at: string;
}

interface RawPaiementRow {
  id_paiement: number;
  reference: string;
  id_organisation: number;
  plan_abonnement: SubscriptionPlan;
  cycle_facturation: BillingCycle;
  montant_usd: number | string;
  devise_paiement?: BillingCurrencyRdc;
  montant_devise?: number | string | null;
  operateur: PaymentOperatorRdc;
  numero_source: string;
  statut: PaymentStatus;
  valide_par: string | null;
  note_admin: string;
  created_at: string;
  validated_at: string | null;
}

function mapOrganisation(row: RawOrganisationRow): OrganisationRecord {
  return {
    id_organisation: row.id_organisation,
    code_org: row.code_org,
    nom_enseigne: row.nom_enseigne,
    proprietaire_nom: row.proprietaire_nom,
    email_proprietaire: row.email_proprietaire,
    telephone: row.telephone,
    plan_abonnement: row.plan_abonnement,
    cycle_facturation: row.cycle_facturation,
    statut_abonnement: row.statut_abonnement,
    max_shops: row.max_shops,
    essai_debut_at: row.essai_debut_at,
    essai_fin_at: row.essai_fin_at,
    abonnement_fin_at: row.abonnement_fin_at,
    otp_verifie: Boolean(row.otp_verifie),
    mode_deploiement: row.mode_deploiement,
    notes_support: row.notes_support,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapPaiement(row: RawPaiementRow): PaiementAbonnementRecord {
  return {
    id_paiement: row.id_paiement,
    reference: row.reference,
    id_organisation: row.id_organisation,
    plan_abonnement: row.plan_abonnement,
    cycle_facturation: row.cycle_facturation,
    montant_usd: formatAmount2(row.montant_usd),
    devise_paiement: row.devise_paiement === 'CDF' ? 'CDF' : 'USD',
    montant_devise: formatAmount2(row.montant_devise ?? row.montant_usd),
    operateur: row.operateur,
    numero_source: row.numero_source,
    statut: row.statut,
    valide_par: row.valide_par,
    note_admin: row.note_admin,
    created_at: row.created_at,
    validated_at: row.validated_at,
  };
}

export const SAAS_PLAN_QUOTAS: Record<
  SubscriptionPlan,
  { prix_mensuel: number; prix_annuel: number; max_shops: number | null }
> = {
  ESSENTIEL: { prix_mensuel: 29, prix_annuel: 290, max_shops: 1 },
  PRO: { prix_mensuel: 59, prix_annuel: 590, max_shops: 3 },
  ENTREPRISE: { prix_mensuel: 99, prix_annuel: 990, max_shops: null },
};

export class OrganisationModel {
  static findById(idOrganisation: number): OrganisationRecord | undefined {
    const row = db
      .prepare('SELECT * FROM ORGANISATION WHERE id_organisation = ?')
      .get(idOrganisation) as RawOrganisationRow | undefined;
    return row ? mapOrganisation(row) : undefined;
  }

  static findByEmail(email: string): OrganisationRecord | undefined {
    const row = db
      .prepare('SELECT * FROM ORGANISATION WHERE LOWER(email_proprietaire) = LOWER(?)')
      .get(email.trim()) as RawOrganisationRow | undefined;
    return row ? mapOrganisation(row) : undefined;
  }

  static listAll(): OrganisationRecord[] {
    const rows = db
      .prepare('SELECT * FROM ORGANISATION ORDER BY created_at DESC, id_organisation DESC')
      .all() as RawOrganisationRow[];
    return rows.map(mapOrganisation);
  }

  static countShops(idOrganisation: number): { total: number; actifs: number } {
    const row = db
      .prepare(
        `
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN actif = 1 THEN 1 ELSE 0 END) AS actifs
        FROM AGENCE
        WHERE id_organisation = ?
      `
      )
      .get(idOrganisation) as { total: number; actifs: number | null };
    return {
      total: Number(row?.total ?? 0),
      actifs: Number(row?.actifs ?? 0),
    };
  }

  static computeRemainingDays(dateLimitSql: string | null): number {
    if (!dateLimitSql) return 0;
    const row = db
      .prepare(
        `
        SELECT CAST(
          CASE
            WHEN julianday(?) <= julianday('now', 'localtime') THEN 0
            ELSE ceil(julianday(?) - julianday('now', 'localtime'))
          END AS INTEGER
        ) AS days_left
      `
      )
      .get(dateLimitSql, dateLimitSql) as { days_left: number };
    return Math.max(0, Number(row?.days_left ?? 0));
  }

  static findRawByEmail(
    email: string
  ): { organisation: OrganisationRecord; password_hash: string | null } | undefined {
    const row = db
      .prepare('SELECT * FROM ORGANISATION WHERE LOWER(email_proprietaire) = LOWER(?)')
      .get(email.trim()) as RawOrganisationRow | undefined;
    if (!row) return undefined;
    return {
      organisation: mapOrganisation(row),
      password_hash: row.password_hash ?? null,
    };
  }

  static createOrganisation(data: {
    code_org: string;
    nom_enseigne: string;
    proprietaire_nom: string;
    email_proprietaire: string;
    telephone: string;
    password_hash: string;
    plan_abonnement: SubscriptionPlan;
    cycle_facturation: BillingCycle;
    max_shops: number | null;
    otp_verifie: boolean;
    mode_deploiement: DeploymentMode;
  }): OrganisationRecord {
    const res = db
      .prepare(
        `
        INSERT INTO ORGANISATION (
          code_org, nom_enseigne, proprietaire_nom, email_proprietaire, telephone,
          password_hash, plan_abonnement, cycle_facturation, statut_abonnement,
          max_shops, essai_debut_at, essai_fin_at, otp_verifie, mode_deploiement
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, 'ESSAI', ?,
          datetime('now', 'localtime'),
          datetime('now', 'localtime', '+14 days'),
          ?, ?
        )
      `
      )
      .run(
        data.code_org,
        data.nom_enseigne,
        data.proprietaire_nom,
        data.email_proprietaire.trim().toLowerCase(),
        data.telephone,
        data.password_hash,
        data.plan_abonnement,
        data.cycle_facturation,
        data.max_shops,
        data.otp_verifie ? 1 : 0,
        data.mode_deploiement
      );
    return this.findById(Number(res.lastInsertRowid))!;
  }

  static createOtp(data: {
    canal: 'email' | 'whatsapp';
    destinataire: string;
    code_hash: string;
    expires_at: string;
  }): number {
    const dest = data.destinataire.trim().toLowerCase();
    // Invalide les anciens codes non utilisés pour ce destinataire
    db.prepare(
      `UPDATE OTP_VERIFICATION SET used_at = datetime('now', 'localtime')
       WHERE LOWER(destinataire) = ? AND used_at IS NULL`
    ).run(dest);
    const res = db
      .prepare(
        `INSERT INTO OTP_VERIFICATION (canal, destinataire, code_hash, expires_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(data.canal, dest, data.code_hash, data.expires_at);
    return Number(res.lastInsertRowid);
  }

  static verifyAndConsumeOtp(
    destinataire: string,
    codeHash: string
  ): boolean {
    const dest = destinataire.trim().toLowerCase();
    const row = db
      .prepare(
        `SELECT id_otp, code_hash, expires_at
         FROM OTP_VERIFICATION
         WHERE LOWER(destinataire) = ?
           AND used_at IS NULL
           AND expires_at > datetime('now', 'localtime')
         ORDER BY id_otp DESC
         LIMIT 1`
      )
      .get(dest) as { id_otp: number; code_hash: string; expires_at: string } | undefined;

    if (!row) {
      return false;
    }
    const expected = Buffer.from(row.code_hash, 'utf8');
    const actual = Buffer.from(codeHash, 'utf8');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      return false;
    }

    db.prepare(
      `UPDATE OTP_VERIFICATION SET used_at = datetime('now', 'localtime') WHERE id_otp = ?`
    ).run(row.id_otp);
    return true;
  }

  static createPaymentRequest(data: {
    reference: string;
    id_organisation: number;
    plan_abonnement: SubscriptionPlan;
    cycle_facturation: BillingCycle;
    montant_usd: string;
    devise_paiement: BillingCurrencyRdc;
    montant_devise: string;
    operateur: PaymentOperatorRdc;
    numero_source: string;
  }): PaiementAbonnementRecord {
    const res = db
      .prepare(
        `
        INSERT INTO PAIEMENT_ABONNEMENT (
          reference, id_organisation, plan_abonnement, cycle_facturation,
          montant_usd, devise_paiement, montant_devise, operateur, numero_source, statut
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'EN_ATTENTE')
      `
      )
      .run(
        data.reference,
        data.id_organisation,
        data.plan_abonnement,
        data.cycle_facturation,
        data.montant_usd,
        data.devise_paiement,
        data.montant_devise,
        data.operateur,
        data.numero_source
      );
    const row = db
      .prepare('SELECT * FROM PAIEMENT_ABONNEMENT WHERE id_paiement = ?')
      .get(Number(res.lastInsertRowid)) as RawPaiementRow;
    return mapPaiement(row);
  }

  static listPayments(idOrganisation?: number): PaiementAbonnementRecord[] {
    if (idOrganisation) {
      const rows = db
        .prepare(
          'SELECT * FROM PAIEMENT_ABONNEMENT WHERE id_organisation = ? ORDER BY created_at DESC, id_paiement DESC'
        )
        .all(idOrganisation) as RawPaiementRow[];
      return rows.map(mapPaiement);
    }
    const rows = db
      .prepare('SELECT * FROM PAIEMENT_ABONNEMENT ORDER BY created_at DESC, id_paiement DESC')
      .all() as RawPaiementRow[];
    return rows.map(mapPaiement);
  }

  static logAdminAudit(entry: {
    id_super_admin?: number | null;
    nom_admin: string;
    action: string;
    cible_type: string;
    cible_id?: string;
    details?: string;
  }): void {
    db.prepare(
      `
      INSERT INTO AUDIT_ADMIN (id_super_admin, nom_admin, action, cible_type, cible_id, details)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    ).run(
      entry.id_super_admin ?? null,
      entry.nom_admin,
      entry.action,
      entry.cible_type,
      entry.cible_id ?? '',
      entry.details ?? ''
    );
  }

  static listAdminAudit(limit = 50): AuditAdminEntry[] {
    return db
      .prepare('SELECT * FROM AUDIT_ADMIN ORDER BY created_at DESC, id_audit_admin DESC LIMIT ?')
      .all(limit) as AuditAdminEntry[];
  }
}
