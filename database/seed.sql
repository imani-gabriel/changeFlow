-- ============================================================================
-- Données initiales (Seeders) - Bureau de Change
-- Inclut les cas de test exigés :
--   * 200 000 CDF -> 71.40 USD (taux = 0.000357)
--   * 76 USD -> 212 800 CDF (taux = 2800.000000)
-- ============================================================================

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

-- Transactions de démonstration (dont transactions historiques et du jour)
INSERT INTO "TRANSACTION" (reference, id_taux, montant_source, montant_cible, date_transaction, nom_caissier, nom_client) VALUES
    ('OP-HIST-0001', 1, 150000.00, 54.60, datetime('now', 'localtime', '-4 days'), 'A. Mbuyi', 'Ets. Lumière SARL'),
    ('OP-HIST-0002', 2, 120.00, 330000.00, datetime('now', 'localtime', '-3 days'), 'K. Mutombo', 'J. Kalala'),
    ('OP-HIST-0003', 3, 450.00, 483.75, datetime('now', 'localtime', '-2 days'), 'J. Kabongo', 'M. Tshimanga'),
    ('OP-JOUR-0001', 5, 200000.00, 71.40, datetime('now', 'localtime', '-3 hours'), 'K. Mutombo', 'Client Comptoir'),
    ('OP-JOUR-0002', 6, 76.00, 212800.00, datetime('now', 'localtime', '-2 hours'), 'A. Mbuyi', 'P. Ntumba'),
    ('OP-JOUR-0003', 7, 300.00, 325.50, datetime('now', 'localtime', '-1 hour'), 'K. Mutombo', 'Société Horizon'),
    ('OP-JOUR-0004', 9, 150.00, 455700.00, datetime('now', 'localtime', '-35 minutes'), 'J. Kabongo', 'D. Ilunga'),
    ('OP-JOUR-0005', 6, 250.00, 700000.00, datetime('now', 'localtime', '-12 minutes'), 'A. Mbuyi', 'Client Comptoir');
