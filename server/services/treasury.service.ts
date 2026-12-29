import Decimal from 'decimal.js';
import db from '../config/database.ts';
import { AgencyModel } from '../models/agency.model.ts';
import { AuditModel } from '../models/audit.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { TreasuryModel } from '../models/treasury.model.ts';
import { ModuleService } from './module.service.ts';
import { OrganisationService } from './organisation.service.ts';
import type {
  BilletageLigne,
  CaisseSession,
  MouvementCaisse,
  ShopUser,
  TreasuryOverview,
  TypeMouvementCaisse,
} from '../../src/types/exchange.ts';
import { formatAmount2, parsePositiveDecimal } from '../utils/decimal.ts';
import { AppError } from '../utils/errors.ts';

const MANUAL_INFLOW_TYPES: TypeMouvementCaisse[] = ['APPROVISIONNEMENT', 'AJUSTEMENT'];
const MANUAL_OUTFLOW_TYPES: TypeMouvementCaisse[] = ['VERSEMENT_BANQUE', 'DEPENSE'];

export class TreasuryService {
  static getOverview(
    filters?: { idSession?: number; idDevise?: number; idAgence?: number },
    actor?: ShopUser
  ): TreasuryOverview {
    ModuleService.assertModuleEnabled('caisse_tresorerie', 'Trésorerie & Caisse');
    const idOrganisation = actor?.id_organisation ?? 1;
    const effectiveAgency =
      actor &&
      actor.role !== 'ADMIN' &&
      actor.acces_toutes_agences === false &&
      actor.id_agence
        ? actor.id_agence
        : filters?.idAgence;

    const active = TreasuryModel.findOpenSession(idOrganisation, effectiveAgency) ?? null;
    const referenceSession =
      active ?? TreasuryModel.findLatestSession(idOrganisation, effectiveAgency) ?? null;

    const soldes = referenceSession
      ? TreasuryModel.computeSessionBalances(referenceSession.id_session)
      : [];

    const sessions = TreasuryModel.listSessions(10, idOrganisation, effectiveAgency);
    let scopedSessionId = referenceSession?.id_session;
    if (filters?.idSession && Number.isInteger(filters.idSession) && filters.idSession > 0) {
      const owned = sessions.some((s) => s.id_session === filters.idSession);
      if (owned) {
        scopedSessionId = filters.idSession;
      } else {
        throw new AppError('Session de caisse introuvable dans votre organisation.', 404);
      }
    }

    const mouvementsRecents = scopedSessionId
      ? TreasuryModel.listMouvements({
          idSession: scopedSessionId,
          idDevise: filters?.idDevise,
          limit: 80,
        })
      : [];

    return {
      session_active: active,
      dernieres_sessions: sessions,
      soldes,
      mouvements_recents: mouvementsRecents,
      billetages_recents: TreasuryModel.listRecentBilletages(15, idOrganisation),
    };
  }

  static openSession(
    input: {
      notes_ouverture?: string;
      reporter_soldes?: boolean;
      id_agence?: number | null;
      dotations?: Array<{ id_devise: number; montant: unknown }>;
    },
    actor: ShopUser
  ): CaisseSession {
    ModuleService.assertModuleEnabled('caisse_tresorerie', 'Trésorerie & Caisse');
    const idOrganisation = actor.id_organisation ?? 1;
    OrganisationService.assertActiveSubscription(idOrganisation);

    let resolvedAgencyId: number | null = null;
    if (actor.role !== 'ADMIN' && actor.acces_toutes_agences === false && actor.id_agence) {
      resolvedAgencyId = actor.id_agence;
    } else if (input.id_agence) {
      const ag = AgencyModel.findById(Number(input.id_agence), idOrganisation);
      if (!ag) {
        throw new AppError('Agence introuvable dans votre organisation.', 404);
      }
      resolvedAgencyId = ag.id_agence;
    } else {
      resolvedAgencyId = actor.id_agence ?? AgencyModel.findSiegeId(idOrganisation);
    }

    const existingOpen = TreasuryModel.findOpenSession(idOrganisation, resolvedAgencyId);
    if (existingOpen) {
      throw new AppError(
        `Une session de caisse (#${existingOpen.id_session}) est déjà ouverte.`,
        409
      );
    }

    const latestClosed = TreasuryModel.findLatestSession(idOrganisation, resolvedAgencyId);
    const prevBalances =
      input.reporter_soldes && latestClosed
        ? TreasuryModel.computeSessionBalances(latestClosed.id_session)
        : [];

    return db.transaction(() => {
      const session = TreasuryModel.createSession({
        id_organisation: idOrganisation,
        id_agence: resolvedAgencyId,
        id_utilisateur_ouverture: actor.id_utilisateur,
        nom_ouverture: actor.nom_complet,
        notes_ouverture: (input.notes_ouverture || '').trim().slice(0, 300),
      });

      if (input.reporter_soldes && prevBalances.length > 0) {
        for (const bal of prevBalances) {
          const dec = new Decimal(bal.solde_actuel);
          if (dec.gt(0)) {
            TreasuryModel.addMouvement({
              id_session: session.id_session,
              id_devise: bal.id_devise,
              type_mouvement: 'OUVERTURE',
              sens: 'ENTREE',
              montant: dec.toFixed(2),
              motif: `Report de clôture session #${latestClosed?.id_session}`,
              reference_liee: `OPEN-${session.id_session}`,
              id_utilisateur: actor.id_utilisateur,
              nom_operateur: actor.nom_complet,
            });
          }
        }
      } else if (Array.isArray(input.dotations)) {
        for (const dot of input.dotations) {
          const raw = String(dot.montant ?? '').trim().replace(/\s+/g, '').replace(',', '.');
          if (!raw || Number(raw) <= 0) continue;
          const dec = parsePositiveDecimal(raw, 'dotation');
          const devise = DeviseModel.findById(Number(dot.id_devise));
          if (!devise) continue;
          TreasuryModel.addMouvement({
            id_session: session.id_session,
            id_devise: devise.id_devise,
            type_mouvement: 'OUVERTURE',
            sens: 'ENTREE',
            montant: formatAmount2(dec),
            motif: `Fond de caisse initial ${devise.code_devise}`,
            reference_liee: `OPEN-${session.id_session}`,
            id_utilisateur: actor.id_utilisateur,
            nom_operateur: actor.nom_complet,
          });
        }
      }

      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'CAISSE_OUVERTE',
        cible_type: 'CAISSE_SESSION',
        cible_id: session.id_session,
        details: input.reporter_soldes
          ? 'Ouverture avec report des soldes de clôture précédents'
          : 'Ouverture manuelle de caisse',
      });

      return session;
    })();
  }

  static recordManualMovement(
    input: {
      id_devise: number;
      type_mouvement: TypeMouvementCaisse;
      sens?: 'ENTREE' | 'SORTIE';
      montant: unknown;
      motif: string;
      reference_liee?: string;
    },
    actor: ShopUser
  ): MouvementCaisse {
    ModuleService.assertModuleEnabled('caisse_tresorerie', 'Trésorerie & Caisse');
    const idOrganisation = actor.id_organisation ?? 1;
    OrganisationService.assertActiveSubscription(idOrganisation);

    const agencyScope =
      actor.role !== 'ADMIN' && actor.acces_toutes_agences === false && actor.id_agence
        ? actor.id_agence
        : undefined;
    const session = TreasuryModel.findOpenSession(idOrganisation, agencyScope);
    if (!session) {
      throw new AppError(
        "Aucune session de caisse ouverte. Ouvrez la caisse du jour avant d'enregistrer un mouvement.",
        400
      );
    }

    const idDevise = Number(input.id_devise);
    const devise = DeviseModel.findById(idDevise);
    if (!devise || !devise.actif) {
      throw new AppError('Devise introuvable ou inactive.', 400);
    }

    const type = input.type_mouvement;
    if (!MANUAL_INFLOW_TYPES.includes(type) && !MANUAL_OUTFLOW_TYPES.includes(type)) {
      throw new AppError('Type de mouvement manuel non autorisé.', 400);
    }

    const sens: 'ENTREE' | 'SORTIE' =
      type === 'AJUSTEMENT'
        ? input.sens === 'SORTIE'
          ? 'SORTIE'
          : 'ENTREE'
        : MANUAL_OUTFLOW_TYPES.includes(type)
        ? 'SORTIE'
        : 'ENTREE';

    const motif = (input.motif || '').trim();
    if (motif.length < 3) {
      throw new AppError('Veuillez indiquer un motif justificatif (3 caractères min.).', 400);
    }

    let montantDec: Decimal;
    try {
      montantDec = parsePositiveDecimal(input.montant, 'montant');
    } catch (err) {
      throw new AppError((err as Error).message, 400);
    }

    return db.transaction(() => {
      const modules = ModuleService.getConfig();
      if (sens === 'SORTIE' && modules.controle_solde_strict) {
        const dispo = TreasuryModel.getDeviceBalanceInSession(session.id_session, idDevise);
        if (dispo.lt(montantDec)) {
          throw new AppError(
            `Solde de caisse insuffisant en ${devise.code_devise} (${dispo.toFixed(
              2
            )} disponible pour ${montantDec.toFixed(2)} demandé).`,
            400
          );
        }
      }

      const mvt = TreasuryModel.addMouvement({
        id_session: session.id_session,
        id_devise: idDevise,
        type_mouvement: type,
        sens,
        montant: formatAmount2(montantDec),
        motif: motif.slice(0, 200),
        reference_liee: (input.reference_liee || '').trim().slice(0, 60),
        id_utilisateur: actor.id_utilisateur,
        nom_operateur: actor.nom_complet,
      });

      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: `MOUVEMENT_${type}`,
        cible_type: 'MOUVEMENT_CAISSE',
        cible_id: mvt.id_mouvement,
        details: `${sens} ${mvt.montant} ${devise.code_devise} · ${motif}`,
      });

      return mvt;
    })();
  }

  static closeSession(
    input: {
      notes_cloture?: string;
      billetages?: Array<{
        id_devise: number;
        coupures: Array<{ coupure: number; quantite: number }>;
      }>;
    },
    actor: ShopUser
  ): CaisseSession {
    ModuleService.assertModuleEnabled('caisse_tresorerie', 'Trésorerie & Caisse');
    const idOrganisation = actor.id_organisation ?? 1;
    OrganisationService.assertActiveSubscription(idOrganisation);

    const agencyScope =
      actor.role !== 'ADMIN' && actor.acces_toutes_agences === false && actor.id_agence
        ? actor.id_agence
        : undefined;
    const session = TreasuryModel.findOpenSession(idOrganisation, agencyScope);
    if (!session) {
      throw new AppError('Aucune session de caisse ouverte à clôturer.', 400);
    }

    const modules = ModuleService.getConfig();
    const soldes = TreasuryModel.computeSessionBalances(session.id_session);
    const soldeMap = new Map<number, Decimal>();
    for (const s of soldes) {
      soldeMap.set(s.id_devise, new Decimal(s.solde_actuel));
    }

    return db.transaction(() => {
      if (modules.billetage_cloture && Array.isArray(input.billetages)) {
        for (const item of input.billetages) {
          const idDevise = Number(item.id_devise);
          const soldeTheo = soldeMap.get(idDevise);
          if (!soldeTheo) continue;

          const lines: BilletageLigne[] = [];
          let totalCompte = new Decimal(0);

          for (const c of item.coupures || []) {
            const coupureVal = Number(c.coupure);
            const qty = Math.max(0, Math.floor(Number(c.quantite) || 0));
            if (!Number.isFinite(coupureVal) || coupureVal <= 0 || qty === 0) continue;
            const sousTotal = new Decimal(coupureVal).times(qty);
            totalCompte = totalCompte.plus(sousTotal);
            lines.push({
              coupure: coupureVal,
              quantite: qty,
              sous_total: sousTotal.toFixed(2),
            });
          }

          const ecart = totalCompte.minus(soldeTheo);
          TreasuryModel.insertBilletage({
            id_session: session.id_session,
            id_devise: idDevise,
            details_coupures: lines,
            total_compte: totalCompte.toFixed(2),
            solde_theorique: soldeTheo.toFixed(2),
            ecart: ecart.toFixed(2),
            id_utilisateur: actor.id_utilisateur,
          });
        }
      }

      const closed = TreasuryModel.closeSession(session.id_session, {
        id_utilisateur_cloture: actor.id_utilisateur,
        nom_cloture: actor.nom_complet,
        notes_cloture: (input.notes_cloture || '').trim().slice(0, 300),
      });

      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'CAISSE_CLOTUREE',
        cible_type: 'CAISSE_SESSION',
        cible_id: session.id_session,
        details: (input.notes_cloture || 'Clôture de session journalière').trim(),
      });

      return closed;
    })();
  }
}
