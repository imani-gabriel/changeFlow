import db from '../config/database.ts';
import { AuditModel } from '../models/audit.model.ts';
import { ModuleModel } from '../models/module.model.ts';
import type {
  ShopModulesConfig,
  ShopUser,
  SubscriptionPlan,
} from '../../src/types/exchange.ts';
import { AppError } from '../utils/errors.ts';

export const PLAN_PRESETS: Record<
  SubscriptionPlan,
  Omit<ShopModulesConfig, 'plan_abonnement' | 'updated_at'>
> = {
  ESSENTIEL: {
    caisse_tresorerie: false,
    controle_solde_strict: false,
    billetage_cloture: false,
    extourne_annulation: false,
    pin_operateur: true,
    sauvegarde_bdd: false,
    vitrine_publique: true,
    repertoire_clients_kyc: false,
    frais_taux_negocie: false,
    alertes_conformite_aml: false,
    comptabilite_rapports_z: false,
    multi_agences: false,
    coffre_reserve: false,
    affichage_ecran_tv: false,
    exports_reglementaires_bcc: false,
  },
  PRO: {
    caisse_tresorerie: true,
    controle_solde_strict: true,
    billetage_cloture: true,
    extourne_annulation: true,
    pin_operateur: true,
    sauvegarde_bdd: true,
    vitrine_publique: true,
    repertoire_clients_kyc: true,
    frais_taux_negocie: false,
    alertes_conformite_aml: false,
    comptabilite_rapports_z: true,
    multi_agences: false,
    coffre_reserve: false,
    affichage_ecran_tv: true,
    exports_reglementaires_bcc: false,
  },
  ENTREPRISE: {
    caisse_tresorerie: true,
    controle_solde_strict: true,
    billetage_cloture: true,
    extourne_annulation: true,
    pin_operateur: true,
    sauvegarde_bdd: true,
    vitrine_publique: true,
    repertoire_clients_kyc: true,
    frais_taux_negocie: true,
    alertes_conformite_aml: true,
    comptabilite_rapports_z: true,
    multi_agences: true,
    coffre_reserve: true,
    affichage_ecran_tv: true,
    exports_reglementaires_bcc: true,
  },
};

const VALID_PLANS: SubscriptionPlan[] = ['ESSENTIEL', 'PRO', 'ENTREPRISE'];

export class ModuleService {
  static getConfig(): ShopModulesConfig {
    return ModuleModel.getConfig();
  }

  static updateConfig(
    input: Partial<ShopModulesConfig> & { apply_preset?: SubscriptionPlan },
    actor?: ShopUser
  ): ShopModulesConfig {
    const current = ModuleModel.getConfig();

    let nextPlan: SubscriptionPlan = current.plan_abonnement;
    if (input.plan_abonnement && VALID_PLANS.includes(input.plan_abonnement)) {
      nextPlan = input.plan_abonnement;
    }

    let nextConfig: Omit<ShopModulesConfig, 'updated_at'>;
    if (input.apply_preset && VALID_PLANS.includes(input.apply_preset)) {
      nextPlan = input.apply_preset;
      nextConfig = {
        plan_abonnement: nextPlan,
        ...PLAN_PRESETS[nextPlan],
      };
    } else {
      const caisseTresorerie =
        input.caisse_tresorerie !== undefined
          ? Boolean(input.caisse_tresorerie)
          : current.caisse_tresorerie;

      nextConfig = {
        plan_abonnement: nextPlan,
        caisse_tresorerie: caisseTresorerie,
        // Dépendances logiques : le contrôle de solde et le billetage nécessitent le module caisse
        controle_solde_strict: caisseTresorerie
          ? input.controle_solde_strict !== undefined
            ? Boolean(input.controle_solde_strict)
            : current.controle_solde_strict
          : false,
        billetage_cloture: caisseTresorerie
          ? input.billetage_cloture !== undefined
            ? Boolean(input.billetage_cloture)
            : current.billetage_cloture
          : false,
        extourne_annulation:
          input.extourne_annulation !== undefined
            ? Boolean(input.extourne_annulation)
            : current.extourne_annulation,
        pin_operateur:
          input.pin_operateur !== undefined ? Boolean(input.pin_operateur) : current.pin_operateur,
        sauvegarde_bdd:
          input.sauvegarde_bdd !== undefined
            ? Boolean(input.sauvegarde_bdd)
            : current.sauvegarde_bdd,
        vitrine_publique:
          input.vitrine_publique !== undefined
            ? Boolean(input.vitrine_publique)
            : current.vitrine_publique,
        repertoire_clients_kyc:
          input.repertoire_clients_kyc !== undefined
            ? Boolean(input.repertoire_clients_kyc)
            : current.repertoire_clients_kyc,
        frais_taux_negocie:
          input.frais_taux_negocie !== undefined
            ? Boolean(input.frais_taux_negocie)
            : current.frais_taux_negocie,
        alertes_conformite_aml:
          input.alertes_conformite_aml !== undefined
            ? Boolean(input.alertes_conformite_aml)
            : current.alertes_conformite_aml,
        comptabilite_rapports_z:
          input.comptabilite_rapports_z !== undefined
            ? Boolean(input.comptabilite_rapports_z)
            : current.comptabilite_rapports_z,
        multi_agences:
          input.multi_agences !== undefined ? Boolean(input.multi_agences) : current.multi_agences,
        coffre_reserve:
          input.coffre_reserve !== undefined
            ? Boolean(input.coffre_reserve)
            : current.coffre_reserve,
        affichage_ecran_tv:
          input.affichage_ecran_tv !== undefined
            ? Boolean(input.affichage_ecran_tv)
            : current.affichage_ecran_tv,
        exports_reglementaires_bcc:
          input.exports_reglementaires_bcc !== undefined
            ? Boolean(input.exports_reglementaires_bcc)
            : current.exports_reglementaires_bcc,
      };
    }

    const saved = db.transaction(() => {
      const updated = ModuleModel.saveConfig(nextConfig);

      // Synchronise SHOP_PROFIL.vitrine_publique_active avec le module vitrine_publique
      db.prepare(
        `UPDATE SHOP_PROFIL SET vitrine_publique_active = ?, updated_at = datetime('now', 'localtime') WHERE id_shop = 1`
      ).run(updated.vitrine_publique ? 1 : 0);

      AuditModel.log({
        id_organisation: actor?.id_organisation ?? 1,
        id_utilisateur: actor?.id_utilisateur ?? null,
        nom_utilisateur: actor?.nom_complet ?? 'Système',
        action: 'MODULES_MODIFIES',
        cible_type: 'SHOP_MODULES',
        cible_id: updated.plan_abonnement,
        details: JSON.stringify({
          plan: updated.plan_abonnement,
          caisse_tresorerie: updated.caisse_tresorerie,
          controle_solde_strict: updated.controle_solde_strict,
          billetage_cloture: updated.billetage_cloture,
          extourne_annulation: updated.extourne_annulation,
          pin_operateur: updated.pin_operateur,
          sauvegarde_bdd: updated.sauvegarde_bdd,
          vitrine_publique: updated.vitrine_publique,
          repertoire_clients_kyc: updated.repertoire_clients_kyc,
          frais_taux_negocie: updated.frais_taux_negocie,
          alertes_conformite_aml: updated.alertes_conformite_aml,
          comptabilite_rapports_z: updated.comptabilite_rapports_z,
          multi_agences: updated.multi_agences,
          coffre_reserve: updated.coffre_reserve,
          affichage_ecran_tv: updated.affichage_ecran_tv,
          exports_reglementaires_bcc: updated.exports_reglementaires_bcc,
        }),
      });

      return updated;
    })();

    return saved;
  }

  static assertModuleEnabled(key: keyof Omit<ShopModulesConfig, 'plan_abonnement' | 'updated_at'>, label: string): void {
    const cfg = ModuleModel.getConfig();
    if (!cfg[key]) {
      throw new AppError(
        `Le module « ${label} » est désactivé dans les options de votre abonnement (${cfg.plan_abonnement}).`,
        403
      );
    }
  }
}
