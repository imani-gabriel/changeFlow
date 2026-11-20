# ChangeFlow — Application Bureau de Change

Application Full-Stack de gestion des opérations de change (Node.js / Express en architecture MVC + Services, SQLite, React + Tailwind CSS).

## Architecture du Projet

- `database/schema.sql` : Script SQL de création des tables `DEVISE`, `TAUX_ECHANGE` et `TRANSACTION`.
- `database/seed.sql` : Données de test initiales (incluant `200 000 CDF -> 71.40 USD` au taux `0.000357` et `76 USD -> 212 800 CDF` au taux `2800.000000`).
- `server/` : Backend Express structuré en MVC & Services :
  - `config/database.ts` : Connexion SQLite (`better-sqlite3`), initialisation du schéma et seed automatique.
  - `models/` : Accès aux données (`devise.model.ts`, `taux.model.ts`, `transaction.model.ts`).
  - `services/` : Logique métier et calculs décimaux précis via `decimal.js` (`devise.service.ts`, `taux.service.ts`, `transaction.service.ts`, `dashboard.service.ts`).
  - `controllers/` : Contrôleurs REST.
  - `routes/api.routes.ts` : Définition des routes `/api/*`.
- `src/` : Frontend React + TypeScript + Tailwind CSS inspiré d'Acorn Analytics.

## Lancement en local

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Démarrer le serveur de développement (Express + Vite sur le port `3000`) :
   ```bash
   npm run dev
   ```
3. Ouvrir `http://localhost:3000` dans le navigateur. La base SQLite `database/bureau_change.sqlite` est automatiquement créée et peuplée au premier démarrage.

## Compilation pour la production

```bash
npm run build
NODE_ENV=production npm run start
```
