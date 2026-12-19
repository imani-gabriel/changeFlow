import db from '../config/database.ts';
import type { ShopModulesConfig, SubscriptionPlan } from '../../src/types/exchange.ts';

interface RawModuleRow {
  id_config: number;
  plan_abonnement: SubscriptionPlan;
  caisse_tresorerie: number;
  controle_solde_strict: number;
  billetage_cloture: number;
  extourne_annulation: number;
  pin_operateur: number;
  sauvegarde_bdd: number;
  vitrine_publique: number;
  repertoire_clients_kyc: number;
  frais_taux_negocie: number;
  alertes_conformite_aml: number;
  comptabilite_rapports_z: number;
  multi_agences: number;
  coffre_reserve: number;
  affichage_ecran_tv: number;
  exports_reglementaires_bcc: number;
  updated_at: string;
}

function mapModuleRow(row: RawModuleRow): ShopModulesConfig {
  return {
    plan_abonnement: row.plan_abonnement,
    caisse_tresorerie: Boolean(row.caisse_tresorerie),
    controle_solde_strict: Boolean(row.controle_solde_strict),
    billetage_cloture: Boolean(row.billetage_cloture),
    extourne_annulation: Boolean(row.extourne_annulation),
    pin_operateur: Boolean(row.pin_operateur),
    sauvegarde_bdd: Boolean(row.sauvegarde_bdd),
    vitrine_publique: Boolean(row.vitrine_publique),
    repertoire_clients_kyc: Boolean(row.repertoire_clients_kyc ?? 1),
    frais_taux_negocie: Boolean(row.frais_taux_negocie ?? 1),
    alertes_conformite_aml: Boolean(row.alertes_conformite_aml ?? 1),
    comptabilite_rapports_z: Boolean(row.comptabilite_rapports_z ?? 1),
    multi_agences: Boolean(row.multi_agences ?? 1),
    coffre_reserve: Boolean(row.coffre_reserve ?? 1),
    affichage_ecran_tv: Boolean(row.affichage_ecran_tv ?? 1),
    exports_reglementaires_bcc: Boolean(row.exports_reglementaires_bcc ?? 1),
    updated_at: row.updated_at,
  };
}

export class ModuleModel {
  static getConfig(): ShopModulesConfig {
    const row = db
      .prepare('SELECT * FROM SHOP_MODULES WHERE id_config = 1')
      .get() as RawModuleRow | undefined;

    if (!row) {
      return {
        plan_abonnement: 'ENTREPRISE',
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
        updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      };
    }
    return mapModuleRow(row);
  }

  static saveConfig(data: Omit<ShopModulesConfig, 'updated_at'>): ShopModulesConfig {
    db.prepare(
      `
      INSERT INTO SHOP_MODULES (
        id_config, plan_abonnement, caisse_tresorerie, controle_solde_strict,
        billetage_cloture, extourne_annulation, pin_operateur, sauvegarde_bdd, vitrine_publique,
        repertoire_clients_kyc, frais_taux_negocie, alertes_conformite_aml, comptabilite_rapports_z,
        multi_agences, coffre_reserve, affichage_ecran_tv, exports_reglementaires_bcc,
        updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
      ON CONFLICT(id_config) DO UPDATE SET
        plan_abonnement = excluded.plan_abonnement,
        caisse_tresorerie = excluded.caisse_tresorerie,
        controle_solde_strict = excluded.controle_solde_strict,
        billetage_cloture = excluded.billetage_cloture,
        extourne_annulation = excluded.extourne_annulation,
        pin_operateur = excluded.pin_operateur,
        sauvegarde_bdd = excluded.sauvegarde_bdd,
        vitrine_publique = excluded.vitrine_publique,
        repertoire_clients_kyc = excluded.repertoire_clients_kyc,
        frais_taux_negocie = excluded.frais_taux_negocie,
        alertes_conformite_aml = excluded.alertes_conformite_aml,
        comptabilite_rapports_z = excluded.comptabilite_rapports_z,
        multi_agences = excluded.multi_agences,
        coffre_reserve = excluded.coffre_reserve,
        affichage_ecran_tv = excluded.affichage_ecran_tv,
        exports_reglementaires_bcc = excluded.exports_reglementaires_bcc,
        updated_at = datetime('now', 'localtime')
    `
    ).run(
      data.plan_abonnement,
      data.caisse_tresorerie ? 1 : 0,
      data.controle_solde_strict ? 1 : 0,
      data.billetage_cloture ? 1 : 0,
      data.extourne_annulation ? 1 : 0,
      data.pin_operateur ? 1 : 0,
      data.sauvegarde_bdd ? 1 : 0,
      data.vitrine_publique ? 1 : 0,
      data.repertoire_clients_kyc ? 1 : 0,
      data.frais_taux_negocie ? 1 : 0,
      data.alertes_conformite_aml ? 1 : 0,
      data.comptabilite_rapports_z ? 1 : 0,
      data.multi_agences ? 1 : 0,
      data.coffre_reserve ? 1 : 0,
      data.affichage_ecran_tv ? 1 : 0,
      data.exports_reglementaires_bcc ? 1 : 0
    );

    return this.getConfig();
  }
}
