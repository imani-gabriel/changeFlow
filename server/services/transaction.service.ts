import Decimal from 'decimal.js';
import db from '../config/database.ts';
import { AgencyModel } from '../models/agency.model.ts';
import { AuditModel } from '../models/audit.model.ts';
import { ClientModel } from '../models/client.model.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { TransactionModel, type TransactionFilters } from '../models/transaction.model.ts';
import { TreasuryModel } from '../models/treasury.model.ts';
import { ComplianceService } from './compliance.service.ts';
import { ModuleService } from './module.service.ts';
import { OrganisationService } from './organisation.service.ts';
import type { ClientKycRecord, ShopUser, TransactionRecord } from '../../src/types/exchange.ts';
import {
  computeTargetAmount,
  formatAmount2,
  formatRate6,
  parsePositiveDecimal,
} from '../utils/decimal.ts';
import { AppError } from '../utils/errors.ts';

function estimateUsdEquivalent(
  sourceCode: string,
  sourceId: number,
  targetCode: string,
  montantSource: string,
  montantCible: string
): Decimal | null {
  if (sourceCode === 'USD') {
    return new Decimal(montantSource);
  }
  if (targetCode === 'USD') {
    return new Decimal(montantCible);
  }
  const usdDevise = DeviseModel.findByCode('USD');
  if (!usdDevise) return null;

  const directToUsd = TauxModel.findLatestApplicable(sourceId, usdDevise.id_devise);
  if (directToUsd) {
    return new Decimal(montantSource).times(new Decimal(directToUsd.taux_conversion));
  }
  const usdToSource = TauxModel.findLatestApplicable(usdDevise.id_devise, sourceId);
  if (usdToSource && new Decimal(usdToSource.taux_conversion).gt(0)) {
    return new Decimal(montantSource).div(new Decimal(usdToSource.taux_conversion));
  }
  return null;
}

export class TransactionService {
  static listTransactions(
    filters: TransactionFilters = {},
    currentUser?: ShopUser
  ): TransactionRecord[] {
    const idOrganisation = filters.idOrganisation ?? currentUser?.id_organisation ?? 1;
    let effectiveAgency = filters.idAgence;

    if (
      currentUser &&
      currentUser.role !== 'ADMIN' &&
      currentUser.acces_toutes_agences === false &&
      currentUser.id_agence
    ) {
      effectiveAgency = currentUser.id_agence;
    }

    return TransactionModel.findAll({
      ...filters,
      idOrganisation,
      idAgence: effectiveAgency,
    });
  }

  static getTransactionById(id: number, currentUser?: ShopUser): TransactionRecord {
    const idOrganisation = currentUser?.id_organisation ?? 1;
    const tx = TransactionModel.findById(id, idOrganisation);
    if (!tx) {
      throw new AppError('Transaction introuvable.', 404);
    }
    if (
      currentUser &&
      currentUser.role !== 'ADMIN' &&
      currentUser.acces_toutes_agences === false &&
      currentUser.id_agence &&
      tx.id_agence &&
      tx.id_agence !== currentUser.id_agence
    ) {
      throw new AppError('Accès refusé : cette transaction appartient à une autre zone.', 403);
    }
    return tx;
  }

  static listCaissiers(idOrganisation = 1, currentUser?: ShopUser): string[] {
    const agencyScope =
      currentUser &&
      currentUser.role !== 'ADMIN' &&
      currentUser.acces_toutes_agences === false &&
      currentUser.id_agence
        ? currentUser.id_agence
        : undefined;
    return TransactionModel.listDistinctCaissiers(idOrganisation, agencyScope);
  }

  static createTransaction(
    input: {
      id_devise_source: number;
      id_devise_cible: number;
      montant_source: unknown;
      nom_caissier?: string;
      nom_client?: string;
      id_client?: number | null;
      id_agence?: number | null;
      taux_negocie?: unknown;
      frais_commission?: unknown;
      motif_taux_negocie?: string;
    },
    currentUser?: ShopUser
  ): TransactionRecord {
    const idOrganisation = currentUser?.id_organisation ?? 1;
    OrganisationService.assertActiveSubscription(idOrganisation);

    const idSource = Number(input.id_devise_source);
    const idCible = Number(input.id_devise_cible);
    const caissier = currentUser ? currentUser.nom_complet : (input.nom_caissier || '').trim();
    let client = (input.nom_client || 'Client Comptoir').trim() || 'Client Comptoir';
    const requestedClientId =
      input.id_client !== undefined && input.id_client !== null && Number(input.id_client) > 0
        ? Number(input.id_client)
        : null;

    if (!Number.isInteger(idSource) || !Number.isInteger(idCible)) {
      throw new AppError('Veuillez sélectionner la devise source et la devise cible.', 400);
    }
    if (idSource === idCible) {
      throw new AppError('La devise source et la devise cible doivent être différentes.', 400);
    }
    if (!caissier) {
      throw new AppError('Le nom du caissier est obligatoire pour valider la transaction.', 400);
    }

    let montantDec: Decimal;
    try {
      montantDec = parsePositiveDecimal(input.montant_source, 'montant_source');
    } catch (err) {
      throw new AppError((err as Error).message, 400);
    }

    const executeAtomic = db.transaction(() => {
      const modules = ModuleService.getConfig();
      const source = DeviseModel.findById(idSource);
      const cible = DeviseModel.findById(idCible);

      if (!source || !cible) {
        throw new AppError('Devise introuvable.', 404);
      }
      if (!source.actif || !cible.actif) {
        throw new AppError('Impossible d’effectuer une opération sur une devise désactivée.', 400);
      }

      let kycClient: ClientKycRecord | undefined;
      if (requestedClientId) {
        if (!modules.repertoire_clients_kyc) {
          throw new AppError(
            'Le module « Répertoire Clients & KYC » est désactivé dans votre abonnement.',
            403
          );
        }
        kycClient = ClientModel.findById(requestedClientId, idOrganisation);
        if (!kycClient) {
          throw new AppError('Client sélectionné introuvable dans le répertoire KYC.', 404);
        }
        if (!kycClient.actif) {
          throw new AppError(`La fiche client « ${kycClient.nom_complet} » est désactivée.`, 400);
        }
        client = kycClient.nom_complet;
      }

      // Recherche automatique du taux le plus récent (date_effet) sans jamais le modifier
      const taux = TauxModel.findLatestApplicable(idSource, idCible);
      if (!taux) {
        throw new AppError('Taux non configuré', 404);
      }

      const tauxStandard = formatRate6(taux.taux_conversion);
      let tauxApplique = tauxStandard;
      let fraisFormatted = '0.00';
      const motifNegocie = (input.motif_taux_negocie ?? '').trim();

      const hasCustomRateInput =
        input.taux_negocie !== undefined &&
        input.taux_negocie !== null &&
        String(input.taux_negocie).trim() !== '';
      const hasFeeInput =
        input.frais_commission !== undefined &&
        input.frais_commission !== null &&
        String(input.frais_commission).trim() !== '' &&
        Number(String(input.frais_commission).replace(',', '.')) > 0;

      if (hasCustomRateInput || hasFeeInput) {
        if (!modules.frais_taux_negocie) {
          throw new AppError(
            'Le module « Taux préférentiel & Commission » est désactivé dans votre abonnement.',
            403
          );
        }

        if (hasCustomRateInput) {
          let customDec: Decimal;
          try {
            customDec = parsePositiveDecimal(input.taux_negocie, 'taux_negocie');
          } catch (err) {
            throw new AppError((err as Error).message, 400);
          }
          const formattedCustom = formatRate6(customDec);
          if (formattedCustom !== tauxStandard) {
            const stdDec = new Decimal(tauxStandard);
            const diffRatio = customDec.minus(stdDec).abs().div(stdDec);
            if (currentUser && currentUser.role !== 'ADMIN' && diffRatio.gt(new Decimal('0.15'))) {
              throw new AppError(
                'Écart de taux négocié supérieur à ±15% : validation administrateur requise.',
                403
              );
            }
            if (motifNegocie.length < 3 && !(kycClient?.statut_vip && Number(kycClient.bonus_taux_pct) > 0)) {
              throw new AppError(
                'Indiquez un motif (3 car. min.) pour appliquer un taux négocié différent du taux officiel.',
                400
              );
            }
            tauxApplique = formattedCustom;
          }
        }

        if (hasFeeInput) {
          let feeDec: Decimal;
          try {
            feeDec = parsePositiveDecimal(input.frais_commission, 'frais_commission');
          } catch (err) {
            throw new AppError((err as Error).message, 400);
          }
          fraisFormatted = formatAmount2(feeDec);
        }
      }

      const montantSourceFormatted = formatAmount2(montantDec);
      const montantCibleBrut = computeTargetAmount(montantSourceFormatted, tauxApplique);
      const montantCibleNet = new Decimal(montantCibleBrut).minus(new Decimal(fraisFormatted));

      if (montantCibleNet.lte(0)) {
        throw new AppError(
          'Les frais/commissions dépassent ou égalent le montant converti. Ajustez la saisie.',
          400
        );
      }
      const montantCibleFormatted = formatAmount2(montantCibleNet);

      // Vérification de la session et du solde physique si le module Trésorerie & Caisse est activé
      const openSession = modules.caisse_tresorerie
        ? TreasuryModel.findOpenSession(idOrganisation)
        : undefined;
      if (modules.caisse_tresorerie && !openSession) {
        throw new AppError(
          'Caisse fermée : ouvrez la session de caisse du jour dans « Caisse & Trésorerie » avant d’encaisser.',
          400
        );
      }

      if (modules.caisse_tresorerie && modules.controle_solde_strict && openSession) {
        const dispoCible = TreasuryModel.getDeviceBalanceInSession(openSession.id_session, idCible);
        const neededCible = new Decimal(montantCibleFormatted);
        if (dispoCible.lt(neededCible)) {
          throw new AppError(
            `Solde de caisse insuffisant en ${cible.code_devise} : ${dispoCible.toFixed(
              2
            )} ${cible.code_devise} disponible pour ${neededCible.toFixed(
              2
            )} ${cible.code_devise} à remettre au client.`,
            400
          );
        }
      }

      // Application des règles métier du shop pour l'utilisateur connecté
      if (currentUser && currentUser.role !== 'ADMIN') {
        const usdEquiv = estimateUsdEquivalent(
          source.code_devise,
          source.id_devise,
          cible.code_devise,
          montantSourceFormatted,
          montantCibleFormatted
        );

        if (usdEquiv) {
          const plafondOp = new Decimal(currentUser.plafond_operation);
          if (plafondOp.gt(0) && usdEquiv.gt(plafondOp)) {
            throw new AppError(
              `Montant supérieur à votre plafond par opération (${plafondOp.toFixed(
                2
              )} USD équiv.). Demandez la validation d'un superviseur.`,
              403
            );
          }

          const seuilKyc = new Decimal(currentUser.client_obligatoire_seuil);
          if (
            seuilKyc.gt(0) &&
            usdEquiv.gte(seuilKyc) &&
            client.toLowerCase() === 'client comptoir'
          ) {
            throw new AppError(
              `Règle KYC du shop : saisissez le nom réel du client pour toute opération ≥ ${seuilKyc.toFixed(
                2
              )} USD équiv.`,
              400
            );
          }

          const plafondJour = new Decimal(currentUser.plafond_journalier);
          if (plafondJour.gt(0)) {
            const todayUserTxs = TransactionModel.findTodayByUser(
              currentUser.id_utilisateur,
              currentUser.nom_complet,
              idOrganisation
            );
            let cumulJour = usdEquiv;
            for (const prev of todayUserTxs) {
              const prevEq = estimateUsdEquivalent(
                prev.code_source,
                prev.id_devise_source,
                prev.code_cible,
                prev.montant_source,
                prev.montant_cible
              );
              if (prevEq) cumulJour = cumulJour.plus(prevEq);
            }
            if (cumulJour.gt(plafondJour)) {
              throw new AppError(
                `Plafond journalier atteint (${plafondJour.toFixed(
                  2
                )} USD équiv.). Opération bloquée par les règles du shop.`,
                403
              );
            }
          }
        }
      }

      const ymd = TransactionModel.getSqlDateSequencePrefix();
      const seqNum = TransactionModel.countAll() + 1;
      const randSuffix = Math.floor(100 + Math.random() * 900);
      const reference = `OP-${ymd}-${String(seqNum).padStart(4, '0')}-${randSuffix}`;

      let resolvedAgencyId: number | null = null;
      if (
        currentUser &&
        currentUser.role !== 'ADMIN' &&
        currentUser.acces_toutes_agences === false &&
        currentUser.id_agence
      ) {
        resolvedAgencyId = currentUser.id_agence;
      } else if (input.id_agence) {
        const ag = AgencyModel.findById(Number(input.id_agence), idOrganisation);
        if (!ag) {
          throw new AppError('Agence sélectionnée introuvable dans votre organisation.', 404);
        }
        resolvedAgencyId = ag.id_agence;
      } else {
        resolvedAgencyId = currentUser?.id_agence ?? AgencyModel.findSiegeId(idOrganisation);
      }

      const created = TransactionModel.create({
        id_organisation: idOrganisation,
        id_agence: resolvedAgencyId,
        reference,
        id_taux: taux.id_taux,
        id_utilisateur: currentUser?.id_utilisateur ?? null,
        id_client: kycClient?.id_client ?? null,
        montant_source: montantSourceFormatted,
        montant_cible: montantCibleFormatted,
        taux_standard: tauxStandard,
        taux_applique: tauxApplique,
        frais_commission: fraisFormatted,
        motif_taux_negocie: motifNegocie,
        nom_caissier: caissier,
        nom_client: client,
      });

      if (tauxApplique !== tauxStandard || Number(fraisFormatted) > 0) {
        AuditModel.log({
          id_organisation: idOrganisation,
          id_utilisateur: currentUser?.id_utilisateur ?? null,
          nom_utilisateur: caissier,
          action: 'TAUX_NEGOCIE_APPLIQUE',
          cible_type: 'TRANSACTION',
          cible_id: reference,
          details: `Standard ${tauxStandard} -> Appliqué ${tauxApplique} · Frais ${fraisFormatted} ${cible.code_devise}${
            motifNegocie ? ` · Motif: ${motifNegocie}` : ''
          }`,
        });
      }

      if (modules.alertes_conformite_aml) {
        ComplianceService.evaluateTransaction(created, kycClient, idOrganisation);
      }

      if (modules.caisse_tresorerie && openSession) {
        TreasuryModel.addMouvement({
          id_session: openSession.id_session,
          id_devise: idSource,
          type_mouvement: 'ECHANGE_ENTREE',
          sens: 'ENTREE',
          montant: montantSourceFormatted,
          motif: `Encaissement change ${reference} (${client})`,
          reference_liee: reference,
          id_utilisateur: currentUser?.id_utilisateur ?? null,
          nom_operateur: caissier,
        });

        TreasuryModel.addMouvement({
          id_session: openSession.id_session,
          id_devise: idCible,
          type_mouvement: 'ECHANGE_SORTIE',
          sens: 'SORTIE',
          montant: montantCibleFormatted,
          motif: `Décaissement change ${reference} (${client})`,
          reference_liee: reference,
          id_utilisateur: currentUser?.id_utilisateur ?? null,
          nom_operateur: caissier,
        });
      }

      return created;
    });

    return executeAtomic();
  }

  static cancelTransaction(id: number, rawMotif: string, actor: ShopUser): TransactionRecord {
    ModuleService.assertModuleEnabled('extourne_annulation', 'Extourne & Annulation supervisée');

    const hasPerm =
      actor.role === 'ADMIN' ||
      actor.role === 'SUPERVISEUR' ||
      actor.permissions.includes('TRANSACTIONS_ANNULER');
    if (!hasPerm) {
      throw new AppError(
        "Permission refusée : seuls le gérant, le superviseur ou un profil autorisé peuvent annuler une opération.",
        403
      );
    }

    const motif = (rawMotif || '').trim();
    if (motif.length < 5) {
      throw new AppError(
        "Le motif d'annulation est obligatoire (minimum 5 caractères) pour la piste d'audit.",
        400
      );
    }

    const idOrganisation = actor.id_organisation ?? 1;
    OrganisationService.assertActiveSubscription(idOrganisation);

    return db.transaction(() => {
      const tx = TransactionModel.findById(id, idOrganisation);
      if (!tx) {
        throw new AppError('Transaction introuvable.', 404);
      }
      if (
        actor.role !== 'ADMIN' &&
        actor.acces_toutes_agences === false &&
        actor.id_agence &&
        tx.id_agence &&
        tx.id_agence !== actor.id_agence
      ) {
        throw new AppError(
          'Accès refusé : vous ne pouvez pas annuler une opération d’une autre zone.',
          403
        );
      }
      if (tx.statut === 'ANNULEE') {
        throw new AppError('Cette opération a déjà été annulée et extournée.', 409);
      }

      const modules = ModuleService.getConfig();
      if (modules.caisse_tresorerie) {
        const openSession = TreasuryModel.findOpenSession(idOrganisation);
        if (!openSession) {
          throw new AppError(
            'Ouvrez la session de caisse du jour pour enregistrer les mouvements d’extourne en trésorerie.',
            400
          );
        }

        if (modules.controle_solde_strict) {
          const dispoSource = TreasuryModel.getDeviceBalanceInSession(
            openSession.id_session,
            tx.id_devise_source
          );
          const neededSource = new Decimal(tx.montant_source);
          if (dispoSource.lt(neededSource)) {
            throw new AppError(
              `Extourne impossible en contrôle strict : la caisse ne dispose que de ${dispoSource.toFixed(
                2
              )} ${tx.code_source} pour restituer ${neededSource.toFixed(2)} ${tx.code_source} au client.`,
              400
            );
          }
        }

        TreasuryModel.addMouvement({
          id_session: openSession.id_session,
          id_devise: tx.id_devise_cible,
          type_mouvement: 'EXTOURNE_ENTREE',
          sens: 'ENTREE',
          montant: tx.montant_cible,
          motif: `Extourne annulation ${tx.reference} : ${motif.slice(0, 120)}`,
          reference_liee: tx.reference,
          id_utilisateur: actor.id_utilisateur,
          nom_operateur: actor.nom_complet,
        });

        TreasuryModel.addMouvement({
          id_session: openSession.id_session,
          id_devise: tx.id_devise_source,
          type_mouvement: 'EXTOURNE_SORTIE',
          sens: 'SORTIE',
          montant: tx.montant_source,
          motif: `Extourne restitution ${tx.reference} : ${motif.slice(0, 120)}`,
          reference_liee: tx.reference,
          id_utilisateur: actor.id_utilisateur,
          nom_operateur: actor.nom_complet,
        });
      }

      const cancelled = TransactionModel.markCancelled(
        id,
        actor.id_utilisateur,
        motif.slice(0, 240),
        idOrganisation
      );

      AuditModel.log({
        id_organisation: idOrganisation,
        id_utilisateur: actor.id_utilisateur,
        nom_utilisateur: actor.nom_complet,
        action: 'TRANSACTION_ANNULEE',
        cible_type: 'TRANSACTION',
        cible_id: tx.reference,
        details: `${tx.montant_source} ${tx.code_source} -> ${tx.montant_cible} ${tx.code_cible} · Motif: ${motif.slice(
          0,
          180
        )}`,
      });

      return cancelled;
    })();
  }
}
