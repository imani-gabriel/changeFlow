-- ============================================================================
-- Données initiales (Seeders) - Bureau de Change
-- Inclut les utilisateurs du shop et les cas de test exigés :
--   * 200 000 CDF -> 71.40 USD (taux = 0.000357)
--   * 76 USD -> 212 800 CDF (taux = 2800.000000)
-- ============================================================================

INSERT OR IGNORE INTO SHOP_PROFIL (
    id_shop, nom_commercial, slogan, description, forme_juridique,
    rccm, id_nat, nif, agrement_bcc,
    adresse_physique, commune, ville, province,
    telephone, whatsapp, email, site_web, horaires,
    devises_acceptees, services_proposes,
    vitrine_publique_active, afficher_taux_public
) VALUES (
    1,
    'ChangeFlow Exchange SARL',
    'Change de devises rapide, transparent et conforme en RDC',
    'Bureau de change agréé spécialisé dans les opérations de change manuel (CDF, USD, EUR, GBP), l''accueil des particuliers, commerçants et entreprises avec délivrance systématique de reçus officiels horodatés.',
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
    'Change manuel espèces, Traitement grosses et petites coupures, Reçu officiel certifié A5, Accompagnement entreprises',
    1,
    1
);

INSERT INTO UTILISATEUR (
    nom_complet, identifiant, telephone, guichet, role, permissions,
    plafond_operation, plafond_journalier, client_obligatoire_seuil,
    peut_imprimer_duplicata, actif, premiere_connexion_requise, derniere_connexion
) VALUES
    (
        'I. Kalumuna',
        'i.kalumuna',
        '+243 81 000 0001',
        'Direction Shop',
        'ADMIN',
        '["DASHBOARD_VOIR","CAISSE_OPERER","CAISSE_TRESORERIE","JOURNAL_VOIR","JOURNAL_EXPORTER","TRANSACTIONS_ANNULER","TAUX_VOIR","TAUX_MODIFIER","DEVISES_GERER","UTILISATEURS_GERER","SHOP_GERER"]',
        0.00,
        0.00,
        1000.00,
        1,
        1,
        0,
        datetime('now', 'localtime', '-1 hour')
    ),
    (
        'K. Mutombo',
        'k.mutombo',
        '+243 81 240 1120',
        'Guichet 01',
        'SUPERVISEUR',
        '["DASHBOARD_VOIR","CAISSE_OPERER","CAISSE_TRESORERIE","JOURNAL_VOIR","JOURNAL_EXPORTER","TRANSACTIONS_ANNULER","TAUX_VOIR","TAUX_MODIFIER"]',
        5000.00,
        25000.00,
        500.00,
        1,
        1,
        0,
        datetime('now', 'localtime', '-2 hours')
    ),
    (
        'A. Mbuyi',
        'a.mbuyi',
        '+243 82 315 8840',
        'Guichet 02',
        'CAISSIER',
        '["DASHBOARD_VOIR","CAISSE_OPERER","JOURNAL_VOIR","TAUX_VOIR"]',
        2500.00,
        10000.00,
        500.00,
        1,
        1,
        0,
        datetime('now', 'localtime', '-30 minutes')
    ),
    (
        'J. Kabongo',
        'j.kabongo',
        '+243 99 710 4412',
        'Guichet 03',
        'CAISSIER',
        '["DASHBOARD_VOIR","CAISSE_OPERER","TAUX_VOIR"]',
        1500.00,
        6000.00,
        300.00,
        0,
        1,
        1,
        NULL
    );

INSERT INTO DEVISE (code_devise, nom_devise, symbole, actif) VALUES
    ('CDF', 'Franc Congolais', 'FC', 1),
    ('USD', 'Dollar Américain', '$', 1),
    ('EUR', 'Euro', '€', 1),
    ('GBP', 'Livre Sterling', '£', 1);

-- Taux historiques antérieurs (pour démontrer l'historisation des taux)
INSERT INTO TAUX_ECHANGE (id_devise_source, id_devise_cible, taux_conversion, date_effet) VALUES
    (1, 2, 0.000364, datetime('now', 'localtime', '-7 days')),
    (2, 1, 2750.000000, datetime('now', 'localtime', '-7 days')),
    (3, 2, 1.075000, datetime('now', 'localtime', '-5 days')),
    (2, 3, 0.930233, datetime('now', 'localtime', '-5 days'));

-- Taux actuels en vigueur
INSERT INTO TAUX_ECHANGE (id_devise_source, id_devise_cible, taux_conversion, date_effet) VALUES
    (1, 2, 0.000357, datetime('now', 'localtime', '-1 day')),      -- id 5: CDF -> USD (0.000357)
    (2, 1, 2800.000000, datetime('now', 'localtime', '-1 day')),   -- id 6: USD -> CDF (2800.000000)
    (3, 2, 1.085000, datetime('now', 'localtime', '-1 day')),      -- id 7: EUR -> USD
    (2, 3, 0.921659, datetime('now', 'localtime', '-1 day')),      -- id 8: USD -> EUR
    (3, 1, 3038.000000, datetime('now', 'localtime', '-1 day')),   -- id 9: EUR -> CDF
    (1, 3, 0.000329, datetime('now', 'localtime', '-1 day')),      -- id 10: CDF -> EUR
    (4, 2, 1.265000, datetime('now', 'localtime', '-1 day')),      -- id 11: GBP -> USD
    (2, 4, 0.790514, datetime('now', 'localtime', '-1 day'));      -- id 12: USD -> GBP

-- Transactions de démonstration (reliées aux utilisateurs du shop)
INSERT INTO "TRANSACTION" (reference, id_taux, id_utilisateur, montant_source, montant_cible, date_transaction, nom_caissier, nom_client) VALUES
    ('OP-HIST-0001', 1, 3, 150000.00, 54.60, datetime('now', 'localtime', '-4 days'), 'A. Mbuyi', 'Ets. Lumière SARL'),
    ('OP-HIST-0002', 2, 2, 120.00, 330000.00, datetime('now', 'localtime', '-3 days'), 'K. Mutombo', 'J. Kalala'),
    ('OP-HIST-0003', 3, 4, 450.00, 483.75, datetime('now', 'localtime', '-2 days'), 'J. Kabongo', 'M. Tshimanga'),
    ('OP-JOUR-0001', 5, 2, 200000.00, 71.40, datetime('now', 'localtime', '-3 hours'), 'K. Mutombo', 'Client Comptoir'),
    ('OP-JOUR-0002', 6, 3, 76.00, 212800.00, datetime('now', 'localtime', '-2 hours'), 'A. Mbuyi', 'P. Ntumba'),
    ('OP-JOUR-0003', 7, 2, 300.00, 325.50, datetime('now', 'localtime', '-1 hour'), 'K. Mutombo', 'Société Horizon'),
    ('OP-JOUR-0004', 9, 4, 150.00, 455700.00, datetime('now', 'localtime', '-35 minutes'), 'J. Kabongo', 'D. Ilunga'),
    ('OP-JOUR-0005', 6, 3, 250.00, 700000.00, datetime('now', 'localtime', '-12 minutes'), 'A. Mbuyi', 'Client Comptoir');
