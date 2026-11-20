import { DeviseModel } from '../models/devise.model.ts';
import { AppError } from '../utils/errors.ts';
import type { Devise } from '../../src/types/exchange.ts';

export class DeviseService {
  static listDevises(onlyActive = false): Devise[] {
    return DeviseModel.findAll(onlyActive);
  }

  static createDevise(input: {
    code_devise: string;
    nom_devise: string;
    symbole: string;
    actif?: boolean | number;
  }): Devise {
    const code = (input.code_devise || '').trim().toUpperCase();
    const nom = (input.nom_devise || '').trim();
    const symbole = (input.symbole || '').trim();

    if (!/^[A-Z]{3,5}$/.test(code)) {
      throw new AppError('Le code devise doit contenir 3 à 5 lettres majuscules (ex: USD, CDF).', 400);
    }
    if (!nom) {
      throw new AppError('Le nom de la devise est requis.', 400);
    }
    if (!symbole) {
      throw new AppError('Le symbole de la devise est requis.', 400);
    }
    if (DeviseModel.findByCode(code)) {
      throw new AppError(`La devise "${code}" existe déjà.`, 409);
    }

    return DeviseModel.create({
      code_devise: code,
      nom_devise: nom,
      symbole,
      actif: input.actif === undefined ? 1 : input.actif ? 1 : 0,
    });
  }

  static updateDevise(
    id: number,
    input: {
      code_devise?: string;
      nom_devise?: string;
      symbole?: string;
      actif?: boolean | number;
    }
  ): Devise {
    const existing = DeviseModel.findById(id);
    if (!existing) {
      throw new AppError('Devise introuvable.', 404);
    }

    if (input.code_devise !== undefined) {
      const code = input.code_devise.trim().toUpperCase();
      if (!/^[A-Z]{3,5}$/.test(code)) {
        throw new AppError('Le code devise doit contenir 3 à 5 lettres majuscules.', 400);
      }
      const duplicate = DeviseModel.findByCode(code);
      if (duplicate && duplicate.id_devise !== id) {
        throw new AppError(`Le code devise "${code}" est déjà utilisé.`, 409);
      }
    }

    if (input.nom_devise !== undefined && !input.nom_devise.trim()) {
      throw new AppError('Le nom de la devise ne peut pas être vide.', 400);
    }
    if (input.symbole !== undefined && !input.symbole.trim()) {
      throw new AppError('Le symbole de la devise ne peut pas être vide.', 400);
    }

    const updated = DeviseModel.update(id, {
      code_devise: input.code_devise,
      nom_devise: input.nom_devise,
      symbole: input.symbole,
      actif: input.actif === undefined ? undefined : input.actif ? 1 : 0,
    });

    if (!updated) {
      throw new AppError('Erreur lors de la mise à jour de la devise.', 500);
    }
    return updated;
  }
}
