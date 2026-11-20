import { DeviseModel } from '../models/devise.model.ts';
import { TauxModel } from '../models/taux.model.ts';
import type { CalculEchangeResult, TauxEchange } from '../../src/types/exchange.ts';
import {
  computeTargetAmount,
  formatAmount2,
  formatRate6,
  normalizeSqlDatetimeInput,
  parsePositiveDecimal,
} from '../utils/decimal.ts';
import { AppError } from '../utils/errors.ts';

export class TauxService {
  static listActiveRates(): TauxEchange[] {
    return TauxModel.findAllActivePairs();
  }

  static listRateHistory(filters?: { idSource?: number; idCible?: number }): TauxEchange[] {
    return TauxModel.findHistory(filters);
  }

  static calculatePreview(
    idSource: number,
    idCible: number,
    rawMontant: unknown
  ): CalculEchangeResult {
    if (!Number.isInteger(idSource) || !Number.isInteger(idCible)) {
      throw new AppError('Veuillez sélectionner une devise source et une devise cible.', 400);
    }
    if (idSource === idCible) {
      throw new AppError('La devise source et la devise cible doivent être différentes.', 400);
    }

    const sourceDevise = DeviseModel.findById(idSource);
    const cibleDevise = DeviseModel.findById(idCible);
    if (!sourceDevise || !cibleDevise) {
      throw new AppError('Devise introuvable.', 404);
    }

    let montantDec;
    try {
      montantDec = parsePositiveDecimal(rawMontant, 'montant_source');
    } catch (err) {
      throw new AppError((err as Error).message, 400);
    }

    const taux = TauxModel.findLatestApplicable(idSource, idCible);
    if (!taux) {
      throw new AppError('Taux non configuré', 404);
    }

    const montantSourceFormatted = formatAmount2(montantDec);
    const montantCibleFormatted = computeTargetAmount(montantSourceFormatted, taux.taux_conversion);

    return {
      id_taux: taux.id_taux,
      code_source: taux.code_source,
      symbole_source: taux.symbole_source,
      code_cible: taux.code_cible,
      symbole_cible: taux.symbole_cible,
      montant_source: montantSourceFormatted,
      taux_conversion: taux.taux_conversion,
      montant_cible: montantCibleFormatted,
      date_effet: taux.date_effet,
    };
  }

  static addRate(input: {
    id_devise_source: number;
    id_devise_cible: number;
    taux_conversion: unknown;
    date_effet?: string | null;
  }): TauxEchange {
    const idSource = Number(input.id_devise_source);
    const idCible = Number(input.id_devise_cible);

    if (!Number.isInteger(idSource) || !Number.isInteger(idCible)) {
      throw new AppError('Veuillez sélectionner la devise source et la devise cible.', 400);
    }
    if (idSource === idCible) {
      throw new AppError('La devise source et la devise cible doivent être distinctes.', 400);
    }

    const source = DeviseModel.findById(idSource);
    const cible = DeviseModel.findById(idCible);
    if (!source || !cible) {
      throw new AppError('Une des devises sélectionnées est introuvable.', 404);
    }

    let rateDec;
    try {
      rateDec = parsePositiveDecimal(input.taux_conversion, 'taux_conversion');
    } catch (err) {
      throw new AppError((err as Error).message, 400);
    }

    const rateFormatted = formatRate6(rateDec);
    if (Number(rateFormatted) <= 0) {
      throw new AppError('Le taux de conversion (à 6 décimales) doit être supérieur à 0.000000.', 400);
    }

    let normalizedDate: string | null = null;
    try {
      normalizedDate = normalizeSqlDatetimeInput(input.date_effet);
    } catch (err) {
      throw new AppError((err as Error).message, 400);
    }

    return TauxModel.create({
      id_devise_source: idSource,
      id_devise_cible: idCible,
      taux_conversion: rateFormatted,
      date_effet: normalizedDate,
    });
  }
}
