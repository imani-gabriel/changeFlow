import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DB_DIR = path.resolve(process.cwd(), 'database');
const DB_PATH = path.join(DB_DIR, 'bureau_change.sqlite');
const SCHEMA_PATH = path.join(DB_DIR, 'schema.sql');
const SEED_PATH = path.join(DB_DIR, 'seed.sql');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function migrateLegacyTablesIfNeeded(): void {
  const userTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='UTILISATEUR'")
    .get() as { name: string } | undefined;

  if (userTable) {
    const userColumns = db.prepare('PRAGMA table_info("UTILISATEUR")').all() as Array<{ name: string }>;
    if (!userColumns.some((c) => c.name === 'pin_hash')) {
      db.exec('ALTER TABLE UTILISATEUR ADD COLUMN pin_hash TEXT');
    }
  }

  const txTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='TRANSACTION'")
    .get() as { name: string } | undefined;

  if (!txTable) return;

  const txColumns = db.prepare('PRAGMA table_info("TRANSACTION")').all() as Array<{ name: string }>;
  const hasUserCol = txColumns.some((c) => c.name === 'id_utilisateur');

  if (!hasUserCol) {
    // Assurer que UTILISATEUR existe avant d'ajouter la clé étrangère sur TRANSACTION
    db.exec(`
      CREATE TABLE IF NOT EXISTS UTILISATEUR (
        id_utilisateur             INTEGER PRIMARY KEY AUTOINCREMENT,
        nom_complet                TEXT NOT NULL,
        identifiant                TEXT NOT NULL UNIQUE,
        telephone                  TEXT NOT NULL DEFAULT '',
        guichet                    TEXT NOT NULL DEFAULT 'Guichet 01',
        role                       TEXT NOT NULL CHECK (role IN ('ADMIN', 'SUPERVISEUR', 'CAISSIER', 'AUDITEUR')),
        permissions                TEXT NOT NULL,
        plafond_operation          DECIMAL(18, 2) NOT NULL DEFAULT 2000.00 CHECK (plafond_operation >= 0),
        plafond_journalier         DECIMAL(18, 2) NOT NULL DEFAULT 10000.00 CHECK (plafond_journalier >= 0),
        client_obligatoire_seuil   DECIMAL(18, 2) NOT NULL DEFAULT 500.00 CHECK (client_obligatoire_seuil >= 0),
        peut_imprimer_duplicata    INTEGER NOT NULL DEFAULT 1 CHECK (peut_imprimer_duplicata IN (0, 1)),
        actif                      INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
        premiere_connexion_requise INTEGER NOT NULL DEFAULT 1 CHECK (premiere_connexion_requise IN (0, 1)),
        pin_hash                   TEXT,
        qr_token_hash              TEXT UNIQUE,
        qr_token_expires_at        TEXT,
        qr_generated_at            TEXT,
        derniere_connexion         TEXT,
        created_at                 TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
    `);

    db.exec(
      'ALTER TABLE "TRANSACTION" ADD COLUMN id_utilisateur INTEGER REFERENCES UTILISATEUR(id_utilisateur) ON UPDATE CASCADE ON DELETE SET NULL'
    );
  }

  if (!txColumns.some((c) => c.name === 'statut')) {
    db.exec(
      `ALTER TABLE "TRANSACTION" ADD COLUMN statut TEXT NOT NULL DEFAULT 'VALIDEE' CHECK (statut IN ('VALIDEE', 'ANNULEE'))`
    );
  }
  if (!txColumns.some((c) => c.name === 'annulee_at')) {
    db.exec('ALTER TABLE "TRANSACTION" ADD COLUMN annulee_at TEXT');
  }
  if (!txColumns.some((c) => c.name === 'annulee_par')) {
    db.exec('ALTER TABLE "TRANSACTION" ADD COLUMN annulee_par INTEGER');
  }
  if (!txColumns.some((c) => c.name === 'motif_annulation')) {
    db.exec('ALTER TABLE "TRANSACTION" ADD COLUMN motif_annulation TEXT');
  }

  // Migrations Lot 2 sur CLIENT_KYC & TRANSACTION
  db.exec(`
    CREATE TABLE IF NOT EXISTS CLIENT_KYC (
      id_client             INTEGER PRIMARY KEY AUTOINCREMENT,
      nom_complet           TEXT NOT NULL,
      type_client           TEXT NOT NULL DEFAULT 'PARTICULIER' CHECK (type_client IN ('PARTICULIER', 'ENTREPRISE')),
      telephone             TEXT NOT NULL DEFAULT '',
      email                 TEXT NOT NULL DEFAULT '',
      adresse               TEXT NOT NULL DEFAULT '',
      type_piece            TEXT NOT NULL DEFAULT '',
      numero_piece          TEXT NOT NULL DEFAULT '',
      date_expiration_piece TEXT NOT NULL DEFAULT '',
      statut_vip            INTEGER NOT NULL DEFAULT 0 CHECK (statut_vip IN (0, 1)),
      bonus_taux_pct        DECIMAL(8, 4) NOT NULL DEFAULT 0.0000 CHECK (bonus_taux_pct >= 0),
      notes                 TEXT NOT NULL DEFAULT '',
      actif                 INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
      created_at            TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at            TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
  `);

  if (!txColumns.some((c) => c.name === 'id_client')) {
    db.exec(
      'ALTER TABLE "TRANSACTION" ADD COLUMN id_client INTEGER REFERENCES CLIENT_KYC(id_client) ON UPDATE CASCADE ON DELETE SET NULL'
    );
  }
  if (!txColumns.some((c) => c.name === 'taux_standard')) {
    db.exec('ALTER TABLE "TRANSACTION" ADD COLUMN taux_standard DECIMAL(18, 6)');
  }
  if (!txColumns.some((c) => c.name === 'taux_applique')) {
    db.exec('ALTER TABLE "TRANSACTION" ADD COLUMN taux_applique DECIMAL(18, 6)');
  }
  if (!txColumns.some((c) => c.name === 'frais_commission')) {
    db.exec('ALTER TABLE "TRANSACTION" ADD COLUMN frais_commission DECIMAL(18, 2) NOT NULL DEFAULT 0.00');
  }
  if (!txColumns.some((c) => c.name === 'motif_taux_negocie')) {
    db.exec(`ALTER TABLE "TRANSACTION" ADD COLUMN motif_taux_negocie TEXT NOT NULL DEFAULT ''`);
  }

  // Migrations Lot 2 sur SHOP_MODULES
  const modTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='SHOP_MODULES'")
    .get() as { name: string } | undefined;
  if (modTable) {
    const modColumns = db.prepare('PRAGMA table_info("SHOP_MODULES")').all() as Array<{ name: string }>;
    const hasLot2 = modColumns.some((c) => c.name === 'repertoire_clients_kyc');
    if (!modColumns.some((c) => c.name === 'repertoire_clients_kyc')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN repertoire_clients_kyc INTEGER NOT NULL DEFAULT 1');
    }
    if (!modColumns.some((c) => c.name === 'frais_taux_negocie')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN frais_taux_negocie INTEGER NOT NULL DEFAULT 1');
    }
    if (!modColumns.some((c) => c.name === 'alertes_conformite_aml')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN alertes_conformite_aml INTEGER NOT NULL DEFAULT 1');
    }
    if (!modColumns.some((c) => c.name === 'comptabilite_rapports_z')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN comptabilite_rapports_z INTEGER NOT NULL DEFAULT 1');
    }
    if (!hasLot2) {
      db.prepare(
        `UPDATE SHOP_MODULES SET plan_abonnement = 'ENTREPRISE' WHERE id_config = 1 AND plan_abonnement = 'PRO'`
      ).run();
    }
    if (!modColumns.some((c) => c.name === 'multi_agences')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN multi_agences INTEGER NOT NULL DEFAULT 1');
    }
    if (!modColumns.some((c) => c.name === 'coffre_reserve')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN coffre_reserve INTEGER NOT NULL DEFAULT 1');
    }
    if (!modColumns.some((c) => c.name === 'affichage_ecran_tv')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN affichage_ecran_tv INTEGER NOT NULL DEFAULT 1');
    }
    if (!modColumns.some((c) => c.name === 'exports_reglementaires_bcc')) {
      db.exec('ALTER TABLE SHOP_MODULES ADD COLUMN exports_reglementaires_bcc INTEGER NOT NULL DEFAULT 1');
    }
  }
}

function ensureUsersSeeded(): void {
  const userCount = (db.prepare('SELECT COUNT(*) AS count FROM UTILISATEUR').get() as { count: number }).count;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO UTILISATEUR (
      nom_complet, identifiant, telephone, guichet, role, permissions,
      plafond_operation, plafond_journalier, client_obligatoire_seuil,
      peut_imprimer_duplicata, actif, premiere_connexion_requise, derniere_connexion
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedUsers = db.transaction(() => {
    insertUser.run(
      'I. Kalumuna',
      'i.kalumuna',
      '+243 81 000 0001',
      'Direction Shop',
      'ADMIN',
      JSON.stringify([
        'DASHBOARD_VOIR',
        'CAISSE_OPERER',
        'JOURNAL_VOIR',
        'JOURNAL_EXPORTER',
        'TAUX_VOIR',
        'TAUX_MODIFIER',
        'DEVISES_GERER',
        'UTILISATEURS_GERER',
      ]),
      0.0,
      0.0,
      1000.0,
      1,
      1,
      0,
      new Date().toISOString().slice(0, 19).replace('T', ' ')
    );
    insertUser.run(
      'K. Mutombo',
      'k.mutombo',
      '+243 81 240 1120',
      'Guichet 01',
      'SUPERVISEUR',
      JSON.stringify([
        'DASHBOARD_VOIR',
        'CAISSE_OPERER',
        'JOURNAL_VOIR',
        'JOURNAL_EXPORTER',
        'TAUX_VOIR',
        'TAUX_MODIFIER',
      ]),
      5000.0,
      25000.0,
      500.0,
      1,
      1,
      0,
      null
    );
    insertUser.run(
      'A. Mbuyi',
      'a.mbuyi',
      '+243 82 315 8840',
      'Guichet 02',
      'CAISSIER',
      JSON.stringify(['DASHBOARD_VOIR', 'CAISSE_OPERER', 'JOURNAL_VOIR', 'TAUX_VOIR']),
      2500.0,
      10000.0,
      500.0,
      1,
      1,
      0,
      null
    );
    insertUser.run(
      'J. Kabongo',
      'j.kabongo',
      '+243 99 710 4412',
      'Guichet 03',
      'CAISSIER',
      JSON.stringify(['DASHBOARD_VOIR', 'CAISSE_OPERER', 'TAUX_VOIR']),
      1500.0,
      6000.0,
      300.0,
      0,
      1,
      1,
      null
    );
  });
  seedUsers();

  db.prepare(`
    UPDATE "TRANSACTION"
    SET id_utilisateur = (
      SELECT u.id_utilisateur FROM UTILISATEUR u WHERE u.nom_complet = "TRANSACTION".nom_caissier LIMIT 1
    )
    WHERE id_utilisateur IS NULL
  `).run();
}

function ensureShopProfileSeeded(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM SHOP_PROFIL').get() as { count: number };
  if (row.count > 0) return;

  db.prepare(
    `
    INSERT INTO SHOP_PROFIL (
      id_shop, nom_commercial, slogan, description, forme_juridique,
      rccm, id_nat, nif, agrement_bcc,
      adresse_physique, commune, ville, province,
      telephone, whatsapp, email, site_web, horaires,
      devises_acceptees, services_proposes,
      vitrine_publique_active, afficher_taux_public
    ) VALUES (
      1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1
    )
  `
  ).run(
    'ChangeFlow Exchange SARL',
    'Change de devises rapide, transparent et conforme en RDC',
    "Bureau de change agréé spécialisé dans les opérations de change manuel (CDF, USD, EUR, GBP), l'accueil des particuliers, commerçants et entreprises avec délivrance systématique de reçus officiels horodatés.",
    'SARL',
    'CD/KIN/RCCM/23-B-01482',
    '01-K6500-N48219P',
    'A2309481K',
    'BCC/DIR.SUP/BC/042/2024',
    'N° 14, Avenue du Port, Immeuble Horizon (Réf. Rond-Point Forescom)',
    'Gombe',
    'Kinshasa',
    'Kinshasa',
    '+243 81 000 0001',
    '+243 81 000 0001',
    'contact@changeflow.cd',
    'https://changeflow.cd',
    'Lundi – Samedi : 08h00 – 17h30',
    'CDF · USD · EUR · GBP',
    'Change manuel espèces, Traitement grosses et petites coupures, Reçu officiel certifié A5, Accompagnement entreprises'
  );
}

function ensureModulesSeeded(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM SHOP_MODULES').get() as { count: number };
  if (row.count > 0) return;

  db.prepare(
    `
    INSERT INTO SHOP_MODULES (
      id_config, plan_abonnement, caisse_tresorerie, controle_solde_strict,
      billetage_cloture, extourne_annulation, pin_operateur, sauvegarde_bdd, vitrine_publique,
      repertoire_clients_kyc, frais_taux_negocie, alertes_conformite_aml, comptabilite_rapports_z,
      multi_agences, coffre_reserve, affichage_ecran_tv, exports_reglementaires_bcc
    ) VALUES (1, 'ENTREPRISE', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)
  `
  ).run();
}

function ensureClientsKycSeeded(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM CLIENT_KYC').get() as { count: number };
  if (row.count > 0) return;

  const insert = db.prepare(
    `
    INSERT INTO CLIENT_KYC (
      nom_complet, type_client, telephone, email, adresse,
      type_piece, numero_piece, date_expiration_piece, statut_vip, bonus_taux_pct, notes, actif
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `
  );

  const seed = db.transaction(() => {
    insert.run(
      'Patrick Mukendi',
      'PARTICULIER',
      '+243 81 452 1900',
      'p.mukendi@gmail.com',
      'Av. Kasa-Vubu N°24, Bandalungwa, Kinshasa',
      'CARTE_ELECTEUR',
      'CD-KIN-2023-884120',
      '2028-12-31',
      0,
      0,
      'Client régulier guichet USD/CDF'
    );
    insert.run(
      'Congo Négoce Import SARL',
      'ENTREPRISE',
      '+243 99 810 3300',
      'tresorerie@congonegoce.cd',
      'Blvd du 30 Juin N°112, Gombe, Kinshasa',
      'RCCM',
      'CD/KIN/RCCM/21-B-00944',
      '2029-06-30',
      1,
      0.25,
      'Compte entreprise VIP — remise préférentielle 0,25% autorisée sur gros volumes'
    );
    insert.run(
      'Chantal Ilunga',
      'PARTICULIER',
      '+243 82 614 7711',
      '',
      'Q/ Himbi, Goma, Nord-Kivu',
      'PASSEPORT',
      'OP-2024-519083',
      '2029-04-15',
      1,
      0.15,
      'Commerçante transfrontalière — passeport vérifié'
    );
  });

  seed();
}

function ensureInitialTreasurySeeded(): void {
  const sessionRow = db
    .prepare('SELECT COUNT(*) AS count FROM CAISSE_SESSION')
    .get() as { count: number };
  if (sessionRow.count > 0) return;

  const admin = db
    .prepare("SELECT id_utilisateur, nom_complet FROM UTILISATEUR WHERE role = 'ADMIN' LIMIT 1")
    .get() as { id_utilisateur: number; nom_complet: string } | undefined;

  const devises = db.prepare('SELECT id_devise, code_devise FROM DEVISE WHERE actif = 1').all() as Array<{
    id_devise: number;
    code_devise: string;
  }>;

  if (devises.length === 0) return;

  const defaults: Record<string, string> = {
    CDF: '15000000.00',
    USD: '12500.00',
    EUR: '4500.00',
    GBP: '2000.00',
  };

  const tx = db.transaction(() => {
    const info = db
      .prepare(
        `
        INSERT INTO CAISSE_SESSION (
          date_jour, statut, id_utilisateur_ouverture, nom_ouverture, notes_ouverture
        ) VALUES (date('now', 'localtime'), 'OUVERTE', ?, ?, ?)
      `
      )
      .run(
        admin?.id_utilisateur ?? null,
        admin?.nom_complet ?? 'I. Kalumuna',
        'Fond de caisse initial du bureau de change'
      );

    const sessionId = Number(info.lastInsertRowid);
    const insertMvt = db.prepare(
      `
      INSERT INTO MOUVEMENT_CAISSE (
        id_session, id_devise, type_mouvement, sens, montant, motif, reference_liee, id_utilisateur, nom_operateur
      ) VALUES (?, ?, 'OUVERTURE', 'ENTREE', ?, ?, 'INIT-CAISSE', ?, ?)
    `
    );

    for (const d of devises) {
      const amount = defaults[d.code_devise];
      if (amount) {
        insertMvt.run(
          sessionId,
          d.id_devise,
          amount,
          `Dotation d'ouverture ${d.code_devise}`,
          admin?.id_utilisateur ?? null,
          admin?.nom_complet ?? 'I. Kalumuna'
        );
      }
    }
  });

  tx();
}

function ensureLot3Seeded(): void {
  const agenceCount = (db.prepare('SELECT COUNT(*) AS count FROM AGENCE').get() as { count: number }).count;
  if (agenceCount === 0) {
    const insertAgence = db.prepare(`
      INSERT INTO AGENCE (
        code_agence, nom_agence, ville, commune, adresse, telephone, responsable, est_siege, actif
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const seedAgences = db.transaction(() => {
      insertAgence.run(
        'KIN-GOM',
        'Siège Kinshasa — Gombe',
        'Kinshasa',
        'Gombe',
        'N° 14, Avenue du Port, Immeuble Horizon',
        '+243 81 000 0001',
        'I. Kalumuna',
        1
      );
      insertAgence.run(
        'LUB-CTR',
        'Agence Lubumbashi — Centre',
        'Lubumbashi',
        'Lubumbashi',
        'Avenue Mwepu N° 42, Quartier Makutano',
        '+243 99 412 8800',
        'K. Mutombo',
        0
      );
    });
    seedAgences();
  }

  const devises = db.prepare('SELECT id_devise, code_devise FROM DEVISE WHERE actif = 1').all() as Array<{
    id_devise: number;
    code_devise: string;
  }>;

  const siege = db
    .prepare('SELECT id_agence FROM AGENCE WHERE est_siege = 1 ORDER BY id_agence ASC LIMIT 1')
    .get() as { id_agence: number } | undefined;

  const seuilCount = (
    db.prepare('SELECT COUNT(*) AS count FROM SEUIL_RESERVE_DEVISE').get() as { count: number }
  ).count;
  if (seuilCount === 0 && devises.length > 0) {
    const defaults: Record<string, { bas: number; cible: number }> = {
      CDF: { bas: 10000000, cible: 45000000 },
      USD: { bas: 5000, cible: 25000 },
      EUR: { bas: 2000, cible: 10000 },
      GBP: { bas: 1000, cible: 5000 },
    };
    const insSeuil = db.prepare(
      `INSERT OR IGNORE INTO SEUIL_RESERVE_DEVISE (id_devise, seuil_alerte_bas, reserve_cible) VALUES (?, ?, ?)`
    );
    for (const d of devises) {
      const cfg = defaults[d.code_devise];
      if (cfg) {
        insSeuil.run(d.id_devise, cfg.bas, cfg.cible);
      }
    }
  }

  const coffreCount = (
    db.prepare('SELECT COUNT(*) AS count FROM COFFRE_MOUVEMENT').get() as { count: number }
  ).count;
  if (coffreCount === 0 && devises.length > 0) {
    const initCoffre: Record<string, string> = {
      CDF: '35000000.00',
      USD: '20000.00',
      EUR: '8000.00',
      GBP: '3500.00',
    };
    const insCoffre = db.prepare(`
      INSERT INTO COFFRE_MOUVEMENT (
        id_agence, id_devise, type_mouvement, sens, montant, motif, reference_piece, operateur
      ) VALUES (?, ?, 'ENTREE_COFFRE', 'ENTREE', ?, ?, ?, ?)
    `);
    for (const d of devises) {
      const amt = initCoffre[d.code_devise];
      if (amt) {
        insCoffre.run(
          siege?.id_agence ?? null,
          d.id_devise,
          amt,
          `Dotation initiale de réserve coffre (${d.code_devise})`,
          'COFFRE-INIT',
          'I. Kalumuna'
        );
      }
    }
  }

  const tvMsg = db
    .prepare("SELECT valeur FROM SHOP_CONFIG WHERE cle = 'tv_message'")
    .get() as { valeur: string } | undefined;
  if (!tvMsg) {
    db.prepare(
      `INSERT OR IGNORE INTO SHOP_CONFIG (cle, valeur) VALUES ('tv_message', ?)`
    ).run('Bienvenue au bureau de change — Vérifiez vos billets et exigez votre reçu officiel horodaté.');
  }
  const tvSpread = db
    .prepare("SELECT valeur FROM SHOP_CONFIG WHERE cle = 'tv_spread_pct'")
    .get() as { valeur: string } | undefined;
  if (!tvSpread) {
    db.prepare(
      `INSERT OR IGNORE INTO SHOP_CONFIG (cle, valeur) VALUES ('tv_spread_pct', '1.20')`
    ).run();
  }
}

function tableExists(name: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
    .get(name) as { name: string } | undefined;
  return Boolean(row);
}

function getColumnNames(tableName: string): Set<string> {
  if (!tableExists(tableName)) return new Set();
  const safeName = tableName.replace(/"/g, '');
  const cols = db.prepare(`PRAGMA table_info("${safeName}")`).all() as Array<{ name: string }>;
  return new Set(cols.map((c) => c.name));
}

function ensureColumn(tableName: string, columnName: string, definitionSql: string): void {
  if (!tableExists(tableName)) return;
  const cols = getColumnNames(tableName);
  if (!cols.has(columnName)) {
    const safeTable = `"${tableName.replace(/"/g, '')}"`;
    db.exec(`ALTER TABLE ${safeTable} ADD COLUMN ${columnName} ${definitionSql}`);
  }
}

function migratePhase1MultiTenantSchema(): void {
  // 1. S'assurer que l'organisation par défaut (#1) existe et préserve intégralement le shop actuel
  const orgCount = (
    db.prepare('SELECT COUNT(*) AS count FROM ORGANISATION').get() as { count: number }
  ).count;

  if (orgCount === 0) {
    const shop = tableExists('SHOP_PROFIL')
      ? (db
          .prepare('SELECT nom_commercial, email, telephone FROM SHOP_PROFIL WHERE id_shop = 1')
          .get() as { nom_commercial?: string; email?: string; telephone?: string } | undefined)
      : undefined;
    const mod = tableExists('SHOP_MODULES')
      ? (db
          .prepare('SELECT plan_abonnement FROM SHOP_MODULES WHERE id_config = 1')
          .get() as { plan_abonnement?: string } | undefined)
      : undefined;

    const modeEnv = (process.env.APP_MODE || 'SAAS').trim().toUpperCase();
    const deploymentMode = modeEnv === 'MONO_SHOP' || modeEnv === 'SINGLE' ? 'MONO_SHOP' : 'SAAS';
    const plan =
      mod?.plan_abonnement === 'ESSENTIEL' ||
      mod?.plan_abonnement === 'PRO' ||
      mod?.plan_abonnement === 'ENTREPRISE'
        ? mod.plan_abonnement
        : 'ENTREPRISE';
    const maxShops = plan === 'ESSENTIEL' ? 1 : plan === 'PRO' ? 3 : null;

    db.prepare(
      `
      INSERT INTO ORGANISATION (
        id_organisation, code_org, nom_enseigne, proprietaire_nom,
        email_proprietaire, telephone, plan_abonnement, cycle_facturation,
        statut_abonnement, max_shops, essai_debut_at, essai_fin_at,
        abonnement_fin_at, otp_verifie, mode_deploiement, notes_support
      ) VALUES (
        1, 'ORG-DEFAULT-01', ?, 'I. Kalumuna',
        ?, ?, ?, 'mensuel',
        'ACTIF', ?, datetime('now', 'localtime'), datetime('now', 'localtime', '+14 days'),
        datetime('now', 'localtime', '+365 days'), 1, ?, 'Organisation initiale créée automatiquement lors de la migration Phase 1 (données historiques intégralement conservées).'
      )
    `
    ).run(
      shop?.nom_commercial?.trim() || 'ChangeFlow Exchange SARL',
      shop?.email?.trim() || 'contact@changeflow.cd',
      shop?.telephone?.trim() || '+243 81 000 0001',
      plan,
      maxShops,
      deploymentMode
    );
  }

  // 2. Ajout non destructif de id_organisation (= 1 par défaut) sur toutes les tables métier existantes
  const tenantTables = [
    'SHOP_PROFIL',
    'SHOP_MODULES',
    'CLIENT_KYC',
    'UTILISATEUR',
    'DEVISE',
    'TAUX_ECHANGE',
    'TRANSACTION',
    'CAISSE_SESSION',
    'MOUVEMENT_CAISSE',
    'BILLETAGE_CLOTURE',
    'AUDIT_LOG',
    'ALERTE_CONFORMITE',
    'AGENCE',
    'TRANSFERT_INTER_AGENCE',
    'COFFRE_MOUVEMENT',
    'SEUIL_RESERVE_DEVISE',
  ];

  for (const tbl of tenantTables) {
    ensureColumn(tbl, 'id_organisation', 'INTEGER NOT NULL DEFAULT 1');
  }

  // 3. Colonnes préparatoires Phase 2 (Multi-Zones Optique C) : non bloquantes pour les flux existants
  ensureColumn('UTILISATEUR', 'id_agence', 'INTEGER');
  ensureColumn('UTILISATEUR', 'acces_toutes_agences', 'INTEGER NOT NULL DEFAULT 1');
  ensureColumn('TRANSACTION', 'id_agence', 'INTEGER');
  ensureColumn('CAISSE_SESSION', 'id_agence', 'INTEGER');
  ensureColumn('AGENCE', 'taux_independant', 'INTEGER NOT NULL DEFAULT 0');

  // 4. Rattacher les utilisateurs et opérations historiques au siège si id_agence est null
  if (tableExists('AGENCE')) {
    const siege = db
      .prepare('SELECT id_agence FROM AGENCE WHERE id_organisation = 1 AND est_siege = 1 ORDER BY id_agence ASC LIMIT 1')
      .get() as { id_agence: number } | undefined;
    if (siege) {
      db.prepare('UPDATE UTILISATEUR SET id_agence = ? WHERE id_organisation = 1 AND id_agence IS NULL').run(
        siege.id_agence
      );
      db.prepare('UPDATE "TRANSACTION" SET id_agence = ? WHERE id_organisation = 1 AND id_agence IS NULL').run(
        siege.id_agence
      );
      db.prepare('UPDATE CAISSE_SESSION SET id_agence = ? WHERE id_organisation = 1 AND id_agence IS NULL').run(
        siege.id_agence
      );
    }
  }

  // 5. Index de performance pour les futures requêtes multi-organisations & multi-zones
  const indexSql = [
    'CREATE INDEX IF NOT EXISTS idx_utilisateur_org ON UTILISATEUR (id_organisation, actif)',
    'CREATE INDEX IF NOT EXISTS idx_transaction_org ON "TRANSACTION" (id_organisation, date_transaction DESC)',
    'CREATE INDEX IF NOT EXISTS idx_agence_org ON AGENCE (id_organisation, actif)',
    'CREATE INDEX IF NOT EXISTS idx_client_kyc_org ON CLIENT_KYC (id_organisation, actif)',
    'CREATE INDEX IF NOT EXISTS idx_caisse_session_org ON CAISSE_SESSION (id_organisation, statut)',
    'CREATE INDEX IF NOT EXISTS idx_audit_log_org ON AUDIT_LOG (id_organisation, created_at DESC)',
  ];
  for (const sql of indexSql) {
    db.exec(sql);
  }
}

function migratePhase4PricingCatalog(): void {
  // 1. Colonnes devise_paiement et montant_devise sur PAIEMENT_ABONNEMENT (USD ou CDF uniquement)
  ensureColumn('PAIEMENT_ABONNEMENT', 'devise_paiement', "TEXT NOT NULL DEFAULT 'USD'");
  ensureColumn('PAIEMENT_ABONNEMENT', 'montant_devise', 'DECIMAL(18, 2)');
  if (tableExists('PAIEMENT_ABONNEMENT')) {
    db.prepare(
      'UPDATE PAIEMENT_ABONNEMENT SET montant_devise = montant_usd WHERE montant_devise IS NULL'
    ).run();
  }

  // 2. Paramètres globaux de facturation éditeur (USD / CDF uniquement)
  if (tableExists('SAAS_CONFIG')) {
    db.prepare("INSERT OR IGNORE INTO SAAS_CONFIG (cle, valeur) VALUES ('devise_facturation_defaut', 'USD')").run();
    db.prepare("INSERT OR IGNORE INTO SAAS_CONFIG (cle, valeur) VALUES ('taux_usd_cdf_saas', '2800.00')").run();
  }

  // 3. Catalogue des formules SaaS en USD & CDF
  if (tableExists('PLAN_TARIF_SAAS')) {
    const count = (
      db.prepare('SELECT COUNT(*) AS count FROM PLAN_TARIF_SAAS').get() as { count: number }
    ).count;
    if (count === 0) {
      const ins = db.prepare(`
        INSERT INTO PLAN_TARIF_SAAS (
          plan_abonnement, label, description, devise_defaut,
          prix_mensuel_usd, prix_annuel_usd, prix_mensuel_cdf, prix_annuel_cdf,
          max_shops, actif
        ) VALUES (?, ?, ?, 'USD', ?, ?, ?, ?, ?, 1)
      `);
      ins.run(
        'ESSENTIEL',
        'Mono-Shop · Essentiel',
        'Idéal bureau indépendant (Kinshasa) · Interface épurée',
        29,
        290,
        81200,
        812000,
        1
      );
      ins.run(
        'PRO',
        'Multi-Zones · Pro',
        'Pour réseaux urbains et équipes multi-caisses',
        59,
        590,
        165200,
        1652000,
        3
      );
      ins.run(
        'ENTREPRISE',
        'Multi-Zones · Entreprise',
        'Réseau national illimité, coffre et exports BCC',
        99,
        990,
        277200,
        2772000,
        null
      );
    }
  }
}

function migrateSessionLimitsSchema(): void {
  ensureColumn('SESSION_UTILISATEUR', 'revoked_reason', 'TEXT');
  ensureColumn('SESSION_UTILISATEUR', 'revoked_at', 'TEXT');
  ensureColumn('SESSION_SUPER_ADMIN', 'revoked_reason', 'TEXT');
  ensureColumn('SESSION_SUPER_ADMIN', 'revoked_at', 'TEXT');
}

function migrateEmailQuotaSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS EMAIL_LOG (
      id_email_log    INTEGER PRIMARY KEY AUTOINCREMENT,
      type_email      TEXT NOT NULL CHECK (type_email IN ('OTP', 'SECURITE', 'SYSTEME', 'AUTRE')),
      priorite        TEXT NOT NULL DEFAULT 'STANDARD' CHECK (priorite IN ('CRITIQUE', 'STANDARD')),
      destinataire    TEXT NOT NULL,
      sujet           TEXT NOT NULL DEFAULT '',
      id_organisation INTEGER,
      statut          TEXT NOT NULL CHECK (statut IN ('ENVOYE', 'PREVISUALISATION', 'RESERVE_QUOTA', 'ECHEC')),
      fournisseur     TEXT NOT NULL DEFAULT 'RESEND',
      erreur          TEXT NOT NULL DEFAULT '',
      created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_email_log_created_at
      ON EMAIL_LOG (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_email_log_statut_date
      ON EMAIL_LOG (statut, created_at DESC);
  `);

  if (tableExists('SAAS_CONFIG')) {
    const ins = db.prepare('INSERT OR IGNORE INTO SAAS_CONFIG (cle, valeur) VALUES (?, ?)');
    ins.run('email_quota_mensuel', '3000');
    ins.run('email_quota_journalier', '100');
    ins.run('email_seuil_alerte_pct', '75');
    ins.run('email_seuil_reserve_otp_pct', '90');
    ins.run('email_mode_option2', 'ACTIF');
    ins.run('whatsapp_otp_actif', '0');
  }
}

export function initializeDatabase(): void {
  migrateLegacyTablesIfNeeded();

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schemaSql);

  const deviseRow = db.prepare('SELECT COUNT(*) AS count FROM DEVISE').get() as { count: number };
  if (deviseRow.count === 0 && fs.existsSync(SEED_PATH)) {
    const seedSql = fs.readFileSync(SEED_PATH, 'utf-8');
    db.exec(seedSql);
  } else {
    ensureUsersSeeded();
  }

  ensureShopProfileSeeded();
  ensureModulesSeeded();
  ensureClientsKycSeeded();
  ensureInitialTreasurySeeded();
  ensureLot3Seeded();
  migratePhase1MultiTenantSchema();
  migratePhase4PricingCatalog();
  migrateSessionLimitsSchema();
  migrateEmailQuotaSchema();
}

export default db;
