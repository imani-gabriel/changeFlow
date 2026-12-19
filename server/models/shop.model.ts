import db from '../config/database.ts';
import type { FormeJuridiqueRdc, ShopProfile } from '../../src/types/exchange.ts';

interface RawShopRow {
  id_shop: number;
  nom_commercial: string;
  slogan: string;
  description: string;
  forme_juridique: FormeJuridiqueRdc;
  rccm: string;
  id_nat: string;
  nif: string;
  agrement_bcc: string;
  adresse_physique: string;
  commune: string;
  ville: string;
  province: string;
  telephone: string;
  whatsapp: string;
  email: string;
  site_web: string;
  horaires: string;
  devises_acceptees: string;
  services_proposes: string;
  vitrine_publique_active: number;
  afficher_taux_public: number;
  updated_at: string;
}

function mapShopRow(row: RawShopRow): ShopProfile {
  return {
    id_shop: row.id_shop,
    nom_commercial: row.nom_commercial,
    slogan: row.slogan,
    description: row.description,
    forme_juridique: row.forme_juridique,
    rccm: row.rccm,
    id_nat: row.id_nat,
    nif: row.nif,
    agrement_bcc: row.agrement_bcc,
    adresse_physique: row.adresse_physique,
    commune: row.commune,
    ville: row.ville,
    province: row.province,
    telephone: row.telephone,
    whatsapp: row.whatsapp,
    email: row.email,
    site_web: row.site_web,
    horaires: row.horaires,
    devises_acceptees: row.devises_acceptees,
    services_proposes: row.services_proposes,
    vitrine_publique_active: Boolean(row.vitrine_publique_active),
    afficher_taux_public: Boolean(row.afficher_taux_public),
    updated_at: row.updated_at,
  };
}

export class ShopModel {
  static getProfile(): ShopProfile | undefined {
    const row = db
      .prepare('SELECT * FROM SHOP_PROFIL WHERE id_shop = 1')
      .get() as RawShopRow | undefined;
    return row ? mapShopRow(row) : undefined;
  }

  static upsertProfile(data: {
    nom_commercial: string;
    slogan: string;
    description: string;
    forme_juridique: FormeJuridiqueRdc;
    rccm: string;
    id_nat: string;
    nif: string;
    agrement_bcc: string;
    adresse_physique: string;
    commune: string;
    ville: string;
    province: string;
    telephone: string;
    whatsapp: string;
    email: string;
    site_web: string;
    horaires: string;
    devises_acceptees: string;
    services_proposes: string;
    vitrine_publique_active: boolean;
    afficher_taux_public: boolean;
  }): ShopProfile {
    db.prepare(
      `
      INSERT INTO SHOP_PROFIL (
        id_shop, nom_commercial, slogan, description, forme_juridique,
        rccm, id_nat, nif, agrement_bcc,
        adresse_physique, commune, ville, province,
        telephone, whatsapp, email, site_web, horaires,
        devises_acceptees, services_proposes,
        vitrine_publique_active, afficher_taux_public, updated_at
      ) VALUES (
        1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime')
      )
      ON CONFLICT(id_shop) DO UPDATE SET
        nom_commercial = excluded.nom_commercial,
        slogan = excluded.slogan,
        description = excluded.description,
        forme_juridique = excluded.forme_juridique,
        rccm = excluded.rccm,
        id_nat = excluded.id_nat,
        nif = excluded.nif,
        agrement_bcc = excluded.agrement_bcc,
        adresse_physique = excluded.adresse_physique,
        commune = excluded.commune,
        ville = excluded.ville,
        province = excluded.province,
        telephone = excluded.telephone,
        whatsapp = excluded.whatsapp,
        email = excluded.email,
        site_web = excluded.site_web,
        horaires = excluded.horaires,
        devises_acceptees = excluded.devises_acceptees,
        services_proposes = excluded.services_proposes,
        vitrine_publique_active = excluded.vitrine_publique_active,
        afficher_taux_public = excluded.afficher_taux_public,
        updated_at = datetime('now', 'localtime')
    `
    ).run(
      data.nom_commercial,
      data.slogan,
      data.description,
      data.forme_juridique,
      data.rccm,
      data.id_nat,
      data.nif,
      data.agrement_bcc,
      data.adresse_physique,
      data.commune,
      data.ville,
      data.province,
      data.telephone,
      data.whatsapp,
      data.email,
      data.site_web,
      data.horaires,
      data.devises_acceptees,
      data.services_proposes,
      data.vitrine_publique_active ? 1 : 0,
      data.afficher_taux_public ? 1 : 0
    );

    return this.getProfile()!;
  }
}
