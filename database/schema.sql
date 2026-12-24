-- ============================================================================
-- Script de création de la base de données - Bureau de Change (SQLite)
-- Modèle relationnel strict : Devises, Taux historisés, Utilisateurs/RBAC, Transactions
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Table SHOP_CONFIG (Paramètres sécurisés du shop, ex: empreinte PIN Gérant)
CREATE TABLE IF NOT EXISTS SHOP_CONFIG (
    cle        TEXT PRIMARY KEY,
    valeur     TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 1b. Table SHOP_PROFIL (Identité commerciale, coordonnées & mentions légales RDC visibles au public)
CREATE TABLE IF NOT EXISTS SHOP_PROFIL (
    id_shop                 INTEGER PRIMARY KEY CHECK (id_shop = 1),
    nom_commercial          TEXT NOT NULL,
    slogan                  TEXT NOT NULL DEFAULT '',
    description             TEXT NOT NULL DEFAULT '',
    forme_juridique         TEXT NOT NULL DEFAULT 'SARL',
    rccm                    TEXT NOT NULL DEFAULT '',
    id_nat                  TEXT NOT NULL DEFAULT '',
    nif                     TEXT NOT NULL DEFAULT '',
    agrement_bcc            TEXT NOT NULL DEFAULT '',
    adresse_physique        TEXT NOT NULL DEFAULT '',
    commune                 TEXT NOT NULL DEFAULT '',
    ville                   TEXT NOT NULL DEFAULT '',
    province                TEXT NOT NULL DEFAULT '',
    telephone               TEXT NOT NULL DEFAULT '',
    whatsapp                TEXT NOT NULL DEFAULT '',
    email                   TEXT NOT NULL DEFAULT '',
    site_web                TEXT NOT NULL DEFAULT '',
    horaires                TEXT NOT NULL DEFAULT '',
    devises_acceptees       TEXT NOT NULL DEFAULT 'CDF · USD · EUR · GBP',
    services_proposes       TEXT NOT NULL DEFAULT '',
    vitrine_publique_active INTEGER NOT NULL DEFAULT 1 CHECK (vitrine_publique_active IN (0, 1)),
    afficher_taux_public    INTEGER NOT NULL DEFAULT 1 CHECK (afficher_taux_public IN (0, 1)),
    updated_at              TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 1c. Table SHOP_MODULES (Activation modulaire des fonctionnalités selon la gamme d'abonnement)
CREATE TABLE IF NOT EXISTS SHOP_MODULES (
    id_config              INTEGER PRIMARY KEY CHECK (id_config = 1),
    plan_abonnement        TEXT NOT NULL DEFAULT 'ENTREPRISE' CHECK (plan_abonnement IN ('ESSENTIEL', 'PRO', 'ENTREPRISE')),
    caisse_tresorerie      INTEGER NOT NULL DEFAULT 1 CHECK (caisse_tresorerie IN (0, 1)),
    controle_solde_strict  INTEGER NOT NULL DEFAULT 1 CHECK (controle_solde_strict IN (0, 1)),
    billetage_cloture      INTEGER NOT NULL DEFAULT 1 CHECK (billetage_cloture IN (0, 1)),
    extourne_annulation    INTEGER NOT NULL DEFAULT 1 CHECK (extourne_annulation IN (0, 1)),
    pin_operateur          INTEGER NOT NULL DEFAULT 1 CHECK (pin_operateur IN (0, 1)),
    sauvegarde_bdd         INTEGER NOT NULL DEFAULT 1 CHECK (sauvegarde_bdd IN (0, 1)),
    vitrine_publique       INTEGER NOT NULL DEFAULT 1 CHECK (vitrine_publique IN (0, 1)),
    repertoire_clients_kyc INTEGER NOT NULL DEFAULT 1 CHECK (repertoire_clients_kyc IN (0, 1)),
    frais_taux_negocie     INTEGER NOT NULL DEFAULT 1 CHECK (frais_taux_negocie IN (0, 1)),
    alertes_conformite_aml     INTEGER NOT NULL DEFAULT 1 CHECK (alertes_conformite_aml IN (0, 1)),
    comptabilite_rapports_z    INTEGER NOT NULL DEFAULT 1 CHECK (comptabilite_rapports_z IN (0, 1)),
    multi_agences              INTEGER NOT NULL DEFAULT 1 CHECK (multi_agences IN (0, 1)),
    coffre_reserve             INTEGER NOT NULL DEFAULT 1 CHECK (coffre_reserve IN (0, 1)),
    affichage_ecran_tv         INTEGER NOT NULL DEFAULT 1 CHECK (affichage_ecran_tv IN (0, 1)),
    exports_reglementaires_bcc INTEGER NOT NULL DEFAULT 1 CHECK (exports_reglementaires_bcc IN (0, 1)),
    updated_at                 TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 1d. Table CLIENT_KYC (Répertoire Clients, Pièces d'identité & Statut VIP - Lot 2)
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

CREATE INDEX IF NOT EXISTS idx_client_kyc_nom
    ON CLIENT_KYC (nom_complet, actif);

-- 2. Table UTILISATEUR (Rôles, permissions granulaires, règles métier, PIN personnel & clé QR 1ère connexion)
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

CREATE INDEX IF NOT EXISTS idx_utilisateur_role
    ON UTILISATEUR (role, actif);

-- 3. Table SESSION_UTILISATEUR (Sessions serveur Bearer hachées)
CREATE TABLE IF NOT EXISTS SESSION_UTILISATEUR (
    token_hash     TEXT PRIMARY KEY,
    id_utilisateur INTEGER NOT NULL,
    expires_at     TEXT NOT NULL,
    created_at     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur) ON DELETE CASCADE
);

-- 4. Table DEVISE
CREATE TABLE IF NOT EXISTS DEVISE (
    id_devise   INTEGER PRIMARY KEY AUTOINCREMENT,
    code_devise TEXT NOT NULL UNIQUE CHECK (length(code_devise) BETWEEN 3 AND 5),
    nom_devise  TEXT NOT NULL,
    symbole     TEXT NOT NULL,
    actif       INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
    created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 5. Table TAUX_ECHANGE (Historisation stricte : jamais de modification sur place)
CREATE TABLE IF NOT EXISTS TAUX_ECHANGE (
    id_taux          INTEGER PRIMARY KEY AUTOINCREMENT,
    id_devise_source INTEGER NOT NULL,
    id_devise_cible  INTEGER NOT NULL,
    taux_conversion  DECIMAL(18, 6) NOT NULL CHECK (taux_conversion > 0),
    date_effet       TEXT NOT NULL,
    created_at       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_devise_source) REFERENCES DEVISE(id_devise) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_devise_cible)  REFERENCES DEVISE(id_devise) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (id_devise_source <> id_devise_cible)
);

CREATE INDEX IF NOT EXISTS idx_taux_paire_date
    ON TAUX_ECHANGE (id_devise_source, id_devise_cible, date_effet DESC, id_taux DESC);

-- 6. Table TRANSACTION (Pointe toujours vers un id_taux existant, l'opérateur UTILISATEUR et optionnellement CLIENT_KYC)
CREATE TABLE IF NOT EXISTS "TRANSACTION" (
    id_transaction     INTEGER PRIMARY KEY AUTOINCREMENT,
    reference          TEXT NOT NULL UNIQUE,
    id_taux            INTEGER NOT NULL,
    id_utilisateur     INTEGER,
    id_client          INTEGER,
    montant_source     DECIMAL(18, 2) NOT NULL CHECK (montant_source > 0),
    montant_cible      DECIMAL(18, 2) NOT NULL CHECK (montant_cible > 0),
    taux_standard      DECIMAL(18, 6),
    taux_applique      DECIMAL(18, 6),
    frais_commission   DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (frais_commission >= 0),
    motif_taux_negocie TEXT NOT NULL DEFAULT '',
    date_transaction   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    nom_caissier       TEXT NOT NULL,
    nom_client         TEXT NOT NULL DEFAULT 'Client Comptoir',
    statut             TEXT NOT NULL DEFAULT 'VALIDEE' CHECK (statut IN ('VALIDEE', 'ANNULEE')),
    annulee_at         TEXT,
    annulee_par        INTEGER,
    motif_annulation   TEXT,
    FOREIGN KEY (id_taux) REFERENCES TAUX_ECHANGE(id_taux) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_utilisateur) REFERENCES UTILISATEUR(id_utilisateur) ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (id_client) REFERENCES CLIENT_KYC(id_client) ON UPDATE CASCADE ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_transaction_date
    ON "TRANSACTION" (date_transaction DESC);

CREATE INDEX IF NOT EXISTS idx_transaction_caissier
    ON "TRANSACTION" (nom_caissier);

CREATE INDEX IF NOT EXISTS idx_transaction_utilisateur
    ON "TRANSACTION" (id_utilisateur);

CREATE INDEX IF NOT EXISTS idx_transaction_statut
    ON "TRANSACTION" (statut, date_transaction DESC);

-- 7. Table CAISSE_SESSION (Ouverture / Clôture de caisse journalière)
CREATE TABLE IF NOT EXISTS CAISSE_SESSION (
    id_session               INTEGER PRIMARY KEY AUTOINCREMENT,
    date_jour                TEXT NOT NULL,
    statut                   TEXT NOT NULL DEFAULT 'OUVERTE' CHECK (statut IN ('OUVERTE', 'CLOTUREE')),
    id_utilisateur_ouverture INTEGER,
    nom_ouverture            TEXT NOT NULL,
    id_utilisateur_cloture   INTEGER,
    nom_cloture              TEXT,
    notes_ouverture          TEXT NOT NULL DEFAULT '',
    notes_cloture            TEXT NOT NULL DEFAULT '',
    opened_at                TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    closed_at                TEXT
);

-- 8. Table MOUVEMENT_CAISSE (Encaisse réelle par devise : ouvertures, approvisionnements, changes, extournes)
CREATE TABLE IF NOT EXISTS MOUVEMENT_CAISSE (
    id_mouvement   INTEGER PRIMARY KEY AUTOINCREMENT,
    id_session     INTEGER NOT NULL,
    id_devise      INTEGER NOT NULL,
    type_mouvement TEXT NOT NULL CHECK (type_mouvement IN (
      'OUVERTURE', 'APPROVISIONNEMENT', 'VERSEMENT_BANQUE', 'DEPENSE', 'AJUSTEMENT',
      'ECHANGE_ENTREE', 'ECHANGE_SORTIE', 'EXTOURNE_ENTREE', 'EXTOURNE_SORTIE'
    )),
    sens           TEXT NOT NULL CHECK (sens IN ('ENTREE', 'SORTIE')),
    montant        DECIMAL(18, 2) NOT NULL CHECK (montant > 0),
    motif          TEXT NOT NULL DEFAULT '',
    reference_liee TEXT NOT NULL DEFAULT '',
    id_utilisateur INTEGER,
    nom_operateur  TEXT NOT NULL DEFAULT '',
    created_at     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_session) REFERENCES CAISSE_SESSION(id_session) ON DELETE CASCADE,
    FOREIGN KEY (id_devise) REFERENCES DEVISE(id_devise) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_mouvement_caisse_session
    ON MOUVEMENT_CAISSE (id_session, id_devise, created_at DESC);

-- 9. Table BILLETAGE_CLOTURE (Comptage physique des coupures à la clôture)
CREATE TABLE IF NOT EXISTS BILLETAGE_CLOTURE (
    id_billetage     INTEGER PRIMARY KEY AUTOINCREMENT,
    id_session       INTEGER NOT NULL,
    id_devise        INTEGER NOT NULL,
    details_coupures TEXT NOT NULL,
    total_compte     DECIMAL(18, 2) NOT NULL,
    solde_theorique  DECIMAL(18, 2) NOT NULL,
    ecart            DECIMAL(18, 2) NOT NULL,
    id_utilisateur   INTEGER,
    created_at       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_session) REFERENCES CAISSE_SESSION(id_session) ON DELETE CASCADE,
    FOREIGN KEY (id_devise) REFERENCES DEVISE(id_devise) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 10. Table AUDIT_LOG (Piste d'audit immuable des actions sensibles)
CREATE TABLE IF NOT EXISTS AUDIT_LOG (
    id_audit        INTEGER PRIMARY KEY AUTOINCREMENT,
    id_utilisateur  INTEGER,
    nom_utilisateur TEXT NOT NULL,
    action          TEXT NOT NULL,
    cible_type      TEXT NOT NULL,
    cible_id        TEXT NOT NULL DEFAULT '',
    details         TEXT NOT NULL DEFAULT '',
    created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_audit_log_date
    ON AUDIT_LOG (created_at DESC);

-- 11. Table ALERTE_CONFORMITE (Détection seuils LBC/FT, fractionnement & dérogations - Lot 2)
CREATE TABLE IF NOT EXISTS ALERTE_CONFORMITE (
    id_alerte         INTEGER PRIMARY KEY AUTOINCREMENT,
    type_alerte       TEXT NOT NULL,
    severite          TEXT NOT NULL CHECK (severite IN ('INFO', 'ATTENTION', 'CRITIQUE')),
    id_transaction    INTEGER,
    reference_tx      TEXT NOT NULL DEFAULT '',
    id_client         INTEGER,
    nom_client        TEXT NOT NULL DEFAULT '',
    montant_usd_equiv DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    description       TEXT NOT NULL,
    statut            TEXT NOT NULL DEFAULT 'OUVERTE' CHECK (statut IN ('OUVERTE', 'VERIFIEE', 'CLASSEE')),
    traitee_par       TEXT,
    note_traitement   TEXT NOT NULL DEFAULT '',
    traitee_at        TEXT,
    created_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_transaction) REFERENCES "TRANSACTION"(id_transaction) ON DELETE CASCADE,
    FOREIGN KEY (id_client) REFERENCES CLIENT_KYC(id_client) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_alerte_conformite_statut
    ON ALERTE_CONFORMITE (statut, created_at DESC);

-- 12. Table AGENCE (Multi-sites & succursales du bureau de change - Lot 3)
CREATE TABLE IF NOT EXISTS AGENCE (
    id_agence    INTEGER PRIMARY KEY AUTOINCREMENT,
    code_agence  TEXT NOT NULL UNIQUE,
    nom_agence   TEXT NOT NULL,
    ville        TEXT NOT NULL DEFAULT '',
    commune      TEXT NOT NULL DEFAULT '',
    adresse      TEXT NOT NULL DEFAULT '',
    telephone    TEXT NOT NULL DEFAULT '',
    responsable  TEXT NOT NULL DEFAULT '',
    est_siege    INTEGER NOT NULL DEFAULT 0 CHECK (est_siege IN (0, 1)),
    actif        INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
    created_at   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 13. Table TRANSFERT_INTER_AGENCE (Envois et réceptions d'espèces entre sites - Lot 3)
CREATE TABLE IF NOT EXISTS TRANSFERT_INTER_AGENCE (
    id_transfert      INTEGER PRIMARY KEY AUTOINCREMENT,
    reference         TEXT NOT NULL UNIQUE,
    id_agence_source  INTEGER NOT NULL,
    id_agence_cible   INTEGER NOT NULL,
    id_devise         INTEGER NOT NULL,
    montant           DECIMAL(18, 2) NOT NULL CHECK (montant > 0),
    motif             TEXT NOT NULL DEFAULT '',
    statut            TEXT NOT NULL DEFAULT 'ENVOYE' CHECK (statut IN ('ENVOYE', 'RECU', 'ANNULE')),
    envoye_par        TEXT NOT NULL,
    recu_par          TEXT,
    note_reception    TEXT NOT NULL DEFAULT '',
    created_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    received_at       TEXT,
    FOREIGN KEY (id_agence_source) REFERENCES AGENCE(id_agence) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_agence_cible) REFERENCES AGENCE(id_agence) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (id_devise) REFERENCES DEVISE(id_devise) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_transfert_agence_statut
    ON TRANSFERT_INTER_AGENCE (statut, created_at DESC);

-- 14. Table COFFRE_MOUVEMENT (Réserves de coffre-fort séparées du guichet - Lot 3)
CREATE TABLE IF NOT EXISTS COFFRE_MOUVEMENT (
    id_mouvement_coffre INTEGER PRIMARY KEY AUTOINCREMENT,
    id_agence           INTEGER,
    id_devise           INTEGER NOT NULL,
    type_mouvement      TEXT NOT NULL CHECK (type_mouvement IN (
      'ENTREE_COFFRE', 'SORTIE_VERS_GUICHET', 'RETOUR_GUICHET', 'DEPOT_BANQUE', 'RETRAIT_BANQUE', 'INVENTAIRE'
    )),
    sens                TEXT NOT NULL CHECK (sens IN ('ENTREE', 'SORTIE')),
    montant             DECIMAL(18, 2) NOT NULL CHECK (montant > 0),
    motif               TEXT NOT NULL DEFAULT '',
    reference_piece     TEXT NOT NULL DEFAULT '',
    operateur           TEXT NOT NULL,
    created_at          TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_agence) REFERENCES AGENCE(id_agence) ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (id_devise) REFERENCES DEVISE(id_devise) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_coffre_mouvement_date
    ON COFFRE_MOUVEMENT (created_at DESC, id_devise);

-- 15. Table SEUIL_RESERVE_DEVISE (Seuils d'alerte bas / cible par devise - Lot 3)
CREATE TABLE IF NOT EXISTS SEUIL_RESERVE_DEVISE (
    id_devise         INTEGER PRIMARY KEY,
    seuil_alerte_bas  DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (seuil_alerte_bas >= 0),
    reserve_cible     DECIMAL(18, 2) NOT NULL DEFAULT 0.00 CHECK (reserve_cible >= 0),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_devise) REFERENCES DEVISE(id_devise) ON DELETE CASCADE
);

-- ============================================================================
-- Phase 1 : Architecture unifiée A + B + C & Admin SaaS (Tables Plateforme)
-- ============================================================================

-- 16. Table ORGANISATION (Compte Abonné unique pouvant posséder 1 ou plusieurs shops/agences)
CREATE TABLE IF NOT EXISTS ORGANISATION (
    id_organisation    INTEGER PRIMARY KEY AUTOINCREMENT,
    code_org           TEXT NOT NULL UNIQUE,
    nom_enseigne       TEXT NOT NULL,
    proprietaire_nom   TEXT NOT NULL,
    email_proprietaire TEXT NOT NULL UNIQUE,
    telephone          TEXT NOT NULL DEFAULT '',
    password_hash      TEXT,
    plan_abonnement    TEXT NOT NULL DEFAULT 'ESSENTIEL' CHECK (plan_abonnement IN ('ESSENTIEL', 'PRO', 'ENTREPRISE')),
    cycle_facturation  TEXT NOT NULL DEFAULT 'mensuel' CHECK (cycle_facturation IN ('mensuel', 'annuel')),
    statut_abonnement  TEXT NOT NULL DEFAULT 'ESSAI' CHECK (statut_abonnement IN ('ESSAI', 'ACTIF', 'EXPIRE', 'SUSPENDU')),
    max_shops          INTEGER CHECK (max_shops IS NULL OR max_shops >= 1),
    essai_debut_at     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    essai_fin_at       TEXT NOT NULL DEFAULT (datetime('now', 'localtime', '+14 days')),
    abonnement_fin_at  TEXT,
    otp_verifie        INTEGER NOT NULL DEFAULT 0 CHECK (otp_verifie IN (0, 1)),
    mode_deploiement   TEXT NOT NULL DEFAULT 'SAAS' CHECK (mode_deploiement IN ('SAAS', 'MONO_SHOP')),
    notes_support      TEXT NOT NULL DEFAULT '',
    created_at         TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at         TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_organisation_statut
    ON ORGANISATION (statut_abonnement, essai_fin_at);

-- 17. Table OTP_VERIFICATION (Codes temporaires hachés prêts pour branchement Email / WhatsApp)
CREATE TABLE IF NOT EXISTS OTP_VERIFICATION (
    id_otp       INTEGER PRIMARY KEY AUTOINCREMENT,
    canal        TEXT NOT NULL CHECK (canal IN ('email', 'whatsapp')),
    destinataire TEXT NOT NULL,
    code_hash    TEXT NOT NULL,
    expires_at   TEXT NOT NULL,
    used_at      TEXT,
    created_at   TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_otp_destinataire
    ON OTP_VERIFICATION (destinataire, expires_at DESC);

-- 18. Table PAIEMENT_ABONNEMENT (Revenus SaaS & validations manuelles Mobile Money)
CREATE TABLE IF NOT EXISTS PAIEMENT_ABONNEMENT (
    id_paiement       INTEGER PRIMARY KEY AUTOINCREMENT,
    reference         TEXT NOT NULL UNIQUE,
    id_organisation   INTEGER NOT NULL,
    plan_abonnement   TEXT NOT NULL CHECK (plan_abonnement IN ('ESSENTIEL', 'PRO', 'ENTREPRISE')),
    cycle_facturation TEXT NOT NULL CHECK (cycle_facturation IN ('mensuel', 'annuel')),
    montant_usd       DECIMAL(18, 2) NOT NULL CHECK (montant_usd > 0),
    operateur         TEXT NOT NULL CHECK (operateur IN ('M-Pesa', 'Airtel Money', 'Orange Money', 'Virement')),
    numero_source     TEXT NOT NULL DEFAULT '',
    statut            TEXT NOT NULL DEFAULT 'EN_ATTENTE' CHECK (statut IN ('EN_ATTENTE', 'VALIDE', 'ECHOUE')),
    valide_par        TEXT,
    note_admin        TEXT NOT NULL DEFAULT '',
    created_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    validated_at      TEXT,
    FOREIGN KEY (id_organisation) REFERENCES ORGANISATION(id_organisation) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_paiement_abonnement_org
    ON PAIEMENT_ABONNEMENT (id_organisation, statut, created_at DESC);

-- 19. Table COMPTE_SUPER_ADMIN (Comptes éditeur strictement isolés des bureaux de change)
CREATE TABLE IF NOT EXISTS COMPTE_SUPER_ADMIN (
    id_super_admin     INTEGER PRIMARY KEY AUTOINCREMENT,
    email              TEXT NOT NULL UNIQUE,
    nom_complet        TEXT NOT NULL,
    password_hash      TEXT NOT NULL,
    actif              INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
    derniere_connexion TEXT,
    created_at         TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 20. Table SESSION_SUPER_ADMIN (Sessions Bearer hachées réservées à la console éditeur)
CREATE TABLE IF NOT EXISTS SESSION_SUPER_ADMIN (
    token_hash     TEXT PRIMARY KEY,
    id_super_admin INTEGER NOT NULL,
    expires_at     TEXT NOT NULL,
    created_at     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_super_admin) REFERENCES COMPTE_SUPER_ADMIN(id_super_admin) ON DELETE CASCADE
);

-- 21. Table AUDIT_ADMIN (Journal immuable des actions éditeur SaaS)
CREATE TABLE IF NOT EXISTS AUDIT_ADMIN (
    id_audit_admin INTEGER PRIMARY KEY AUTOINCREMENT,
    id_super_admin INTEGER,
    nom_admin      TEXT NOT NULL,
    action         TEXT NOT NULL,
    cible_type     TEXT NOT NULL,
    cible_id       TEXT NOT NULL DEFAULT '',
    details        TEXT NOT NULL DEFAULT '',
    created_at     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (id_super_admin) REFERENCES COMPTE_SUPER_ADMIN(id_super_admin) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_admin_date
    ON AUDIT_ADMIN (created_at DESC);

-- 22. Table PLAN_TARIF_SAAS (Catalogue tarifaire dynamique administrable en USD & CDF uniquement)
CREATE TABLE IF NOT EXISTS PLAN_TARIF_SAAS (
    plan_abonnement   TEXT PRIMARY KEY CHECK (plan_abonnement IN ('ESSENTIEL', 'PRO', 'ENTREPRISE')),
    label             TEXT NOT NULL,
    description       TEXT NOT NULL DEFAULT '',
    devise_defaut     TEXT NOT NULL DEFAULT 'USD' CHECK (devise_defaut IN ('USD', 'CDF')),
    prix_mensuel_usd  DECIMAL(18, 2) NOT NULL CHECK (prix_mensuel_usd > 0),
    prix_annuel_usd   DECIMAL(18, 2) NOT NULL CHECK (prix_annuel_usd > 0),
    prix_mensuel_cdf  DECIMAL(18, 2) NOT NULL CHECK (prix_mensuel_cdf > 0),
    prix_annuel_cdf   DECIMAL(18, 2) NOT NULL CHECK (prix_annuel_cdf > 0),
    max_shops         INTEGER CHECK (max_shops IS NULL OR max_shops >= 1),
    actif             INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 23. Table SAAS_CONFIG (Paramètres globaux de facturation éditeur : devise par défaut & taux USD/CDF)
CREATE TABLE IF NOT EXISTS SAAS_CONFIG (
    cle        TEXT PRIMARY KEY,
    valeur     TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
