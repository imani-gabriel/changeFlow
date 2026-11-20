-- ============================================================================
-- Script de création de la base de données - Bureau de Change (SQLite)
-- Modèle relationnel strict avec historisation des taux d'échange
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Table DEVISE
CREATE TABLE IF NOT EXISTS DEVISE (
    id_devise   INTEGER PRIMARY KEY AUTOINCREMENT,
    code_devise TEXT NOT NULL UNIQUE CHECK (length(code_devise) BETWEEN 3 AND 5),
    nom_devise  TEXT NOT NULL,
    symbole     TEXT NOT NULL,
    actif       INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
    created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. Table TAUX_ECHANGE (Historisation stricte : jamais de modification sur place)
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

-- 3. Table TRANSACTION (Pointe toujours vers un id_taux existant)
CREATE TABLE IF NOT EXISTS "TRANSACTION" (
    id_transaction   INTEGER PRIMARY KEY AUTOINCREMENT,
    reference        TEXT NOT NULL UNIQUE,
    id_taux          INTEGER NOT NULL,
    montant_source   DECIMAL(18, 2) NOT NULL CHECK (montant_source > 0),
    montant_cible    DECIMAL(18, 2) NOT NULL CHECK (montant_cible > 0),
    date_transaction TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    nom_caissier     TEXT NOT NULL,
    nom_client       TEXT NOT NULL DEFAULT 'Client Comptoir',
    FOREIGN KEY (id_taux) REFERENCES TAUX_ECHANGE(id_taux) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_transaction_date
    ON "TRANSACTION" (date_transaction DESC);

CREATE INDEX IF NOT EXISTS idx_transaction_caissier
    ON "TRANSACTION" (nom_caissier);
