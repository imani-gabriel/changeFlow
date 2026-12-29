import db from '../config/database.ts';
import type {
  AdminOrganisationSummary,
  AdminUsageAnalytics,
  BillingCurrencyRdc,
  PaiementAbonnementRecord,
  PaymentOperatorRdc,
  PaymentStatus,
  SubscriptionPlan,
  SubscriptionStatus,
  SuperAdminUser,
} from '../../src/types/exchange.ts';
import { formatAmount2 } from '../utils/decimal.ts';
import { OrganisationModel } from './organisation.model.ts';

interface RawSuperAdminRow {
  id_super_admin: number;
  email: string;
  nom_complet: string;
  password_hash: string;
  actif: number;
  derniere_connexion: string | null;
  created_at: string;
}

interface RawEnrichedPaymentRow {
  id_paiement: number;
  reference: string;
  id_organisation: number;
  nom_enseigne: string;
  code_org: string;
  plan_abonnement: SubscriptionPlan;
  cycle_facturation: 'mensuel' | 'annuel';
  montant_usd: number | string;
  devise_paiement?: BillingCurrencyRdc;
  montant_devise?: number | string | null;
  operateur: PaiementAbonnementRecord['operateur'];
  numero_source: string;
  statut: PaymentStatus;
  valide_par: string | null;
  note_admin: string;
  created_at: string;
  validated_at: string | null;
}

function mapAdmin(row: RawSuperAdminRow): SuperAdminUser {
  return {
    id_super_admin: row.id_super_admin,
    email: row.email,
    nom_complet: row.nom_complet,
    derniere_connexion: row.derniere_connexion,
  };
}

export class SuperAdminModel {
  static findByEmail(email: string): SuperAdminUser | undefined {
    const row = db
      .prepare('SELECT * FROM COMPTE_SUPER_ADMIN WHERE LOWER(email) = LOWER(?)')
      .get(email.trim()) as RawSuperAdminRow | undefined;
    return row ? mapAdmin(row) : undefined;
  }

  static findFirstActive(): SuperAdminUser | undefined {
    const row = db
      .prepare('SELECT * FROM COMPTE_SUPER_ADMIN WHERE actif = 1 ORDER BY id_super_admin ASC LIMIT 1')
      .get() as RawSuperAdminRow | undefined;
    return row ? mapAdmin(row) : undefined;
  }

  static ensureDefaultAdmin(data: {
    email: string;
    nom_complet: string;
    password_hash: string;
  }): SuperAdminUser {
    const existing = this.findFirstActive();
    if (existing) return existing;
    const res = db
      .prepare(
        `INSERT INTO COMPTE_SUPER_ADMIN (email, nom_complet, password_hash, actif)
         VALUES (?, ?, ?, 1)`
      )
      .run(data.email.trim().toLowerCase(), data.nom_complet.trim(), data.password_hash);
    const row = db
      .prepare('SELECT * FROM COMPTE_SUPER_ADMIN WHERE id_super_admin = ?')
      .get(Number(res.lastInsertRowid)) as RawSuperAdminRow;
    return mapAdmin(row);
  }

  static touchLastLogin(idSuperAdmin: number): void {
    db.prepare(
      "UPDATE COMPTE_SUPER_ADMIN SET derniere_connexion = datetime('now', 'localtime') WHERE id_super_admin = ?"
    ).run(idSuperAdmin);
  }

  static createSession(tokenHash: string, idSuperAdmin: number, expiresAt: string): void {
    db.prepare(
      `INSERT INTO SESSION_SUPER_ADMIN (token_hash, id_super_admin, expires_at)
       VALUES (?, ?, ?)`
    ).run(tokenHash, idSuperAdmin, expiresAt);
  }

  static findSessionAdmin(tokenHash: string): SuperAdminUser | undefined {
    const row = db
      .prepare(
        `
        SELECT a.*
        FROM SESSION_SUPER_ADMIN s
        JOIN COMPTE_SUPER_ADMIN a ON a.id_super_admin = s.id_super_admin
        WHERE s.token_hash = ?
          AND s.revoked_reason IS NULL
          AND a.actif = 1
          AND s.expires_at > datetime('now', 'localtime')
      `
      )
      .get(tokenHash) as RawSuperAdminRow | undefined;
    return row ? mapAdmin(row) : undefined;
  }

  static findSessionRevocationReason(tokenHash: string): string | null {
    const row = db
      .prepare(
        `
        SELECT revoked_reason
        FROM SESSION_SUPER_ADMIN
        WHERE token_hash = ?
          AND revoked_reason IS NOT NULL
          AND (revoked_at IS NULL OR revoked_at > datetime('now', 'localtime', '-24 hours'))
      `
      )
      .get(tokenHash) as { revoked_reason: string } | undefined;
    return row?.revoked_reason ?? null;
  }

  static enforceAdminSessionLimit(idSuperAdmin: number, maxActiveSessions: number): number {
    db.prepare(
      `
      DELETE FROM SESSION_SUPER_ADMIN
      WHERE id_super_admin = ?
        AND (
          expires_at <= datetime('now', 'localtime')
          OR (revoked_reason IS NOT NULL AND revoked_at <= datetime('now', 'localtime', '-24 hours'))
        )
    `
    ).run(idSuperAdmin);

    const keepExisting = Math.max(0, maxActiveSessions - 1);
    const activeRows = db
      .prepare(
        `
        SELECT token_hash
        FROM SESSION_SUPER_ADMIN
        WHERE id_super_admin = ?
          AND revoked_reason IS NULL
          AND expires_at > datetime('now', 'localtime')
        ORDER BY created_at DESC, rowid DESC
      `
      )
      .all(idSuperAdmin) as Array<{ token_hash: string }>;

    const toRevoke = activeRows.slice(keepExisting);
    if (toRevoke.length === 0) return 0;

    const stmt = db.prepare(
      `
      UPDATE SESSION_SUPER_ADMIN
      SET revoked_reason = 'SESSION_REPLACED',
          revoked_at = datetime('now', 'localtime')
      WHERE token_hash = ?
    `
    );
    for (const row of toRevoke) {
      stmt.run(row.token_hash);
    }
    return toRevoke.length;
  }

  static deleteSession(tokenHash: string): void {
    db.prepare('DELETE FROM SESSION_SUPER_ADMIN WHERE token_hash = ?').run(tokenHash);
  }

  static listOrganisationSummaries(): AdminOrganisationSummary[] {
    const orgs = OrganisationModel.listAll();
    const userCounts = new Map<number, number>();
    const txCounts = new Map<number, number>();

    const userRows = db
      .prepare('SELECT id_organisation, COUNT(*) AS cnt FROM UTILISATEUR GROUP BY id_organisation')
      .all() as Array<{ id_organisation: number; cnt: number }>;
    for (const r of userRows) userCounts.set(r.id_organisation, Number(r.cnt));

    const txRows = db
      .prepare('SELECT id_organisation, COUNT(*) AS cnt FROM "TRANSACTION" GROUP BY id_organisation')
      .all() as Array<{ id_organisation: number; cnt: number }>;
    for (const r of txRows) txCounts.set(r.id_organisation, Number(r.cnt));

    return orgs.map((org) => {
      const effectiveEnd =
        org.statut_abonnement === 'ACTIF' && org.abonnement_fin_at
          ? org.abonnement_fin_at
          : org.essai_fin_at;

      const remainingDays =
        org.statut_abonnement === 'SUSPENDU' || org.statut_abonnement === 'EXPIRE'
          ? 0
          : OrganisationModel.computeRemainingDays(effectiveEnd);

      const effectiveStatus: SubscriptionStatus =
        org.statut_abonnement === 'SUSPENDU'
          ? 'SUSPENDU'
          : org.statut_abonnement === 'EXPIRE' || remainingDays === 0
          ? 'EXPIRE'
          : org.statut_abonnement;

      const shops = OrganisationModel.countShops(org.id_organisation);

      return {
        ...org,
        statut_effectif: effectiveStatus,
        jours_restants: remainingDays,
        est_lecture_seule: effectiveStatus === 'EXPIRE' || effectiveStatus === 'SUSPENDU',
        shops_total: shops.total,
        shops_actifs: shops.actifs,
        nb_utilisateurs: userCounts.get(org.id_organisation) ?? 0,
        nb_transactions: txCounts.get(org.id_organisation) ?? 0,
      };
    });
  }

  static listEnrichedPayments(): PaiementAbonnementRecord[] {
    const rows = db
      .prepare(
        `
        SELECT p.*, o.nom_enseigne, o.code_org
        FROM PAIEMENT_ABONNEMENT p
        JOIN ORGANISATION o ON o.id_organisation = p.id_organisation
        ORDER BY
          CASE WHEN p.statut = 'EN_ATTENTE' THEN 0 ELSE 1 END,
          p.created_at DESC,
          p.id_paiement DESC
      `
      )
      .all() as RawEnrichedPaymentRow[];

    return rows.map((row) => ({
      id_paiement: row.id_paiement,
      reference: row.reference,
      id_organisation: row.id_organisation,
      nom_enseigne: row.nom_enseigne,
      code_org: row.code_org,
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
    }));
  }

  static findPaymentById(idPaiement: number): PaiementAbonnementRecord | undefined {
    const rows = this.listEnrichedPayments();
    return rows.find((r) => r.id_paiement === idPaiement);
  }

  static getUsageAnalytics(days = 14): AdminUsageAnalytics {
    const safeDays = Math.min(Math.max(Math.round(days), 7), 30);

    const safeCount = (sql: string, ...params: unknown[]): number => {
      try {
        const row = db.prepare(sql).get(...params) as { cnt?: number } | undefined;
        return Number(row?.cnt ?? 0);
      } catch {
        return 0;
      }
    };

    // 1. Générer la série continue des N derniers jours (sans trous)
    const dayRows = db
      .prepare(
        `
        WITH RECURSIVE dates(d, i) AS (
          SELECT date('now', 'localtime', ?), 0
          UNION ALL
          SELECT date(d, '+1 day'), i + 1 FROM dates WHERE i < ?
        )
        SELECT d AS date_iso FROM dates ORDER BY d ASC
      `
      )
      .all(`-${safeDays - 1} days`, safeDays - 1) as Array<{ date_iso: string }>;

    const txByDay = new Map<string, number>();
    const txDayRows = db
      .prepare(
        `SELECT date(date_transaction) AS d, COUNT(*) AS cnt
         FROM "TRANSACTION"
         WHERE date(date_transaction) >= date('now', 'localtime', ?)
         GROUP BY date(date_transaction)`
      )
      .all(`-${safeDays - 1} days`) as Array<{ d: string; cnt: number }>;
    for (const r of txDayRows) txByDay.set(r.d, Number(r.cnt));

    const signupByDay = new Map<string, number>();
    const signupDayRows = db
      .prepare(
        `SELECT date(created_at) AS d, COUNT(*) AS cnt
         FROM ORGANISATION
         WHERE date(created_at) >= date('now', 'localtime', ?)
         GROUP BY date(created_at)`
      )
      .all(`-${safeDays - 1} days`) as Array<{ d: string; cnt: number }>;
    for (const r of signupDayRows) signupByDay.set(r.d, Number(r.cnt));

    const auditByDay = new Map<string, number>();
    try {
      const auditDayRows = db
        .prepare(
          `SELECT date(created_at) AS d, COUNT(*) AS cnt
           FROM AUDIT_LOG
           WHERE date(created_at) >= date('now', 'localtime', ?)
           GROUP BY date(created_at)`
        )
        .all(`-${safeDays - 1} days`) as Array<{ d: string; cnt: number }>;
      for (const r of auditDayRows) auditByDay.set(r.d, Number(r.cnt));
    } catch {
      // ignore if table missing
    }

    const activite_14_jours = dayRows.map(({ date_iso }) => {
      const [, mm, dd] = date_iso.split('-');
      return {
        date: date_iso,
        label: `${dd}/${mm}`,
        transactions: txByDay.get(date_iso) ?? 0,
        inscriptions: signupByDay.get(date_iso) ?? 0,
        actions_audit: auditByDay.get(date_iso) ?? 0,
      };
    });

    // 2. Heures de pointe (00h–23h)
    const hourCounts = new Map<number, number>();
    const hourRows = db
      .prepare(
        `SELECT CAST(strftime('%H', date_transaction) AS INTEGER) AS hr, COUNT(*) AS cnt
         FROM "TRANSACTION"
         GROUP BY hr`
      )
      .all() as Array<{ hr: number | null; cnt: number }>;
    for (const r of hourRows) {
      if (r.hr !== null) hourCounts.set(Number(r.hr), Number(r.cnt));
    }
    const heures_pointe = Array.from({ length: 24 }, (_, h) => ({
      heure: h,
      label: `${String(h).padStart(2, '0')}h`,
      operations: hourCounts.get(h) ?? 0,
    }));

    // 3. Répartition des organisations par formule et statut effectif
    const orgs = this.listOrganisationSummaries();
    const planMap: Record<SubscriptionPlan, number> = { ESSENTIEL: 0, PRO: 0, ENTREPRISE: 0 };
    const statusMap: Record<SubscriptionStatus, number> = {
      ACTIF: 0,
      ESSAI: 0,
      EXPIRE: 0,
      SUSPENDU: 0,
    };
    let otpVerifiedCount = 0;
    let orgWithTxCount = 0;
    for (const o of orgs) {
      planMap[o.plan_abonnement] = (planMap[o.plan_abonnement] ?? 0) + 1;
      statusMap[o.statut_effectif] = (statusMap[o.statut_effectif] ?? 0) + 1;
      if (o.otp_verifie) otpVerifiedCount += 1;
      if (o.nb_transactions > 0) orgWithTxCount += 1;
    }

    const repartition_plans: Array<{ plan: SubscriptionPlan; count: number }> = [
      { plan: 'ESSENTIEL', count: planMap.ESSENTIEL },
      { plan: 'PRO', count: planMap.PRO },
      { plan: 'ENTREPRISE', count: planMap.ENTREPRISE },
    ];
    const repartition_statuts: Array<{ statut: SubscriptionStatus; count: number }> = [
      { statut: 'ACTIF', count: statusMap.ACTIF },
      { statut: 'ESSAI', count: statusMap.ESSAI },
      { statut: 'EXPIRE', count: statusMap.EXPIRE },
      { statut: 'SUSPENDU', count: statusMap.SUSPENDU },
    ];

    // 4. Répartition des paiements Mobile Money par opérateur & devise (USD / CDF)
    const payments = this.listEnrichedPayments();
    const operators: PaymentOperatorRdc[] = ['M-Pesa', 'Airtel Money', 'Orange Money', 'Virement'];
    const opAgg = new Map<PaymentOperatorRdc, { count: number; usd: number }>();
    for (const op of operators) opAgg.set(op, { count: 0, usd: 0 });
    const devAgg: Record<BillingCurrencyRdc, { count: number; total: number }> = {
      USD: { count: 0, total: 0 },
      CDF: { count: 0, total: 0 },
    };

    for (const p of payments) {
      const cur: BillingCurrencyRdc = p.devise_paiement === 'CDF' ? 'CDF' : 'USD';
      const entry = opAgg.get(p.operateur) ?? { count: 0, usd: 0 };
      entry.count += 1;
      if (p.statut !== 'ECHOUE') entry.usd += Number(p.montant_usd);
      opAgg.set(p.operateur, entry);

      if (p.statut !== 'ECHOUE') {
        devAgg[cur].count += 1;
        devAgg[cur].total += Number(p.montant_devise ?? p.montant_usd);
      }
    }

    const repartition_operateurs = operators.map((operateur) => ({
      operateur,
      count: opAgg.get(operateur)?.count ?? 0,
      montant_usd_equiv: (opAgg.get(operateur)?.usd ?? 0).toFixed(2),
    }));

    const repartition_devises_paiement: Array<{
      devise: BillingCurrencyRdc;
      count: number;
      montant_total: string;
    }> = [
      { devise: 'USD', count: devAgg.USD.count, montant_total: devAgg.USD.total.toFixed(2) },
      { devise: 'CDF', count: devAgg.CDF.count, montant_total: devAgg.CDF.total.toFixed(2) },
    ];

    // 5. Adoption des fonctionnalités métier
    const adoption_fonctionnalites = [
      { code: 'TX', label: 'Opérations de change', count: safeCount('SELECT COUNT(*) AS cnt FROM "TRANSACTION"') },
      { code: 'CAISSE', label: 'Sessions de caisse', count: safeCount('SELECT COUNT(*) AS cnt FROM CAISSE_SESSION') },
      { code: 'KYC', label: 'Fiches Clients KYC', count: safeCount('SELECT COUNT(*) AS cnt FROM CLIENT_KYC') },
      { code: 'COFFRE', label: 'Mouvements Coffre-fort', count: safeCount('SELECT COUNT(*) AS cnt FROM COFFRE_MOUVEMENT') },
      { code: 'AML', label: 'Alertes conformité LBC/FT', count: safeCount('SELECT COUNT(*) AS cnt FROM ALERTE_CONFORMITE') },
      { code: 'TRANSFERTS', label: 'Transferts inter-agences', count: safeCount('SELECT COUNT(*) AS cnt FROM TRANSFERT_INTER_AGENCE') },
      { code: 'PIN', label: 'Connexions PIN Opérateur', count: safeCount("SELECT COUNT(*) AS cnt FROM AUDIT_LOG WHERE action = 'CONNEXION_PIN_OPERATEUR'") },
      { code: 'QR', label: 'Activations Clé QR', count: safeCount("SELECT COUNT(*) AS cnt FROM AUDIT_LOG WHERE action = 'CONNEXION_QR'") },
    ].sort((a, b) => b.count - a.count);

    // 6. Top organisations actives
    const top_organisations = [...orgs]
      .sort((a, b) => b.nb_transactions - a.nb_transactions || b.nb_utilisateurs - a.nb_utilisateurs)
      .slice(0, 6)
      .map((o) => ({
        id_organisation: o.id_organisation,
        nom_enseigne: o.nom_enseigne,
        plan_abonnement: o.plan_abonnement,
        operations: o.nb_transactions,
        utilisateurs: o.nb_utilisateurs,
        shops: o.shops_total,
      }));

    // 7. Top paires de devises utilisées
    const pairRows = db
      .prepare(
        `SELECT ds.code_devise || ' → ' || dc.code_devise AS paire, COUNT(*) AS cnt
         FROM "TRANSACTION" tr
         JOIN TAUX_ECHANGE te ON te.id_taux = tr.id_taux
         JOIN DEVISE ds ON ds.id_devise = te.id_devise_source
         JOIN DEVISE dc ON dc.id_devise = te.id_devise_cible
         GROUP BY paire
         ORDER BY cnt DESC
         LIMIT 6`
      )
      .all() as Array<{ paire: string; cnt: number }>;

    const top_paires_devises = pairRows.map((r) => ({
      paire: r.paire,
      count: Number(r.cnt),
    }));

    // 8. Entonnoir de conversion SaaS
    const totalOrgs = orgs.length;
    const pctOf = (v: number) => (totalOrgs > 0 ? Math.round((v / totalOrgs) * 100) : 0);
    const funnel = [
      { etape: 'Bureaux inscrits', count: totalOrgs, pct: totalOrgs > 0 ? 100 : 0 },
      { etape: 'Contact OTP vérifié', count: otpVerifiedCount, pct: pctOf(otpVerifiedCount) },
      { etape: 'Actifs (≥ 1 opération)', count: orgWithTxCount, pct: pctOf(orgWithTxCount) },
      { etape: 'Abonnés payants actifs', count: statusMap.ACTIF, pct: pctOf(statusMap.ACTIF) },
    ];

    return {
      periode_jours: safeDays,
      activite_14_jours,
      heures_pointe,
      repartition_plans,
      repartition_statuts,
      repartition_operateurs,
      repartition_devises_paiement,
      adoption_fonctionnalites,
      top_organisations,
      funnel,
      top_paires_devises,
    };
  }
}
