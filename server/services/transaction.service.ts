import db from '../config/database.ts';
import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import { TransactionModel, type TransactionFilters } from '../models/transaction.model.ts';
import type { TransactionRecord } from '../../src/types/exchange.ts';
import { computeTargetAmount, formatAmount2, parsePositiveDecimal } from '../utils/decimal.ts';
import { AppError } from '../utils/errors.ts';

export class TransactionService {
  static listTransactions(filters: TransactionFilters = {}): TransactionRecord[] {
    return TransactionModel.findAll(filters);
  }

  static getTransactionById(id: number): TransactionRecord {
    const tx = TransactionModel.findById(id);
    if (!tx) {
      throw new AppError('Transaction introuvable.', 404);
    }
    return tx;
  }

  static listCaissiers(): string[] {
    return TransactionModel.listDistinctCaissiers();
  }

  static createTransaction(input: {
    id_devise_source: number;
    id_devise_cible: number;
    montant_source: unknown;
    nom_caissier: string;
    nom_client?: string;
  }): TransactionRecord {
    const idSource = Number(input.id_devise_source);
    const idCible = Number(input.id_devise_cible);
    const caissier = (input.nom_caissier || '').trim();
    const client = (input.nom_client || 'Client Comptoir').trim() || 'Client Comptoir';

    if (!Number.isInteger(idSource) || !Number.isInteger(idCible)) {
      throw new AppError('Veuillez sélectionner la devise source et la devise cible.', 400);
    }
    if (idSource === idCible) {
      throw new AppError('La devise source et la devise cible doivent être différentes.', 400);
    }
    if (!caissier) {
      throw new AppError('Le nom du caissier est obligatoire pour valider la transaction.', 400);
    }

    let montantDec;
    try {
      montantDec = parsePositiveDecimal(input.montant_source, 'montant_source');
    } catch (err) {
      throw new AppError((err as Error).message, 400);
    }

    const executeAtomic = db.transaction(() => {
      const source = DeviseModel.findById(idSource);
      const cible = DeviseModel.findById(idCible);

      if (!source || !cible) {
        throw new AppError('Devise introuvable.', 404);
      }
      if (!source.actif || !cible.actif) {
        throw new AppError('Impossible d’effectuer une opération sur une devise désactivée.', 400);
      }

      // Recherche automatique du taux le plus récent (date_effet) sans jamais le modifier
      const taux = TauxModel.findLatestApplicable(idSource, idCible);
      if (!taux) {
        throw new AppError('Taux non configuré', 404);
      }

      const montantSourceFormatted = formatAmount2(montantDec);
      const montantCibleFormatted = computeTargetAmount(montantSourceFormatted, taux.taux_conversion);

      if (Number(montantCibleFormatted) <= 0) {
        throw new AppError('Le montant cible calculé est trop faible pour être enregistré.', 400);
      }

      const ymd = TransactionModel.getSqlDateSequencePrefix();
      const seqNum = TransactionModel.countAll() + 1;
      const randSuffix = Math.floor(100 + Math.random() * 900);
      const reference = `OP-${ymd}-${String(seqNum).padStart(4, '0')}-${randSuffix}`;

      return TransactionModel.create({
        reference,
        id_taux: taux.id_taux,
        montant_source: montantSourceFormatted,
        montant_cible: montantCibleFormatted,
        nom_caissier: caissier,
        nom_client: client,
      });
    });

    return executeAtomic();
  }
}
