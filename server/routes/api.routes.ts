import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.ts';
import { BackupController } from '../controllers/backup.controller.ts';
import { ClientController } from '../controllers/client.controller.ts';
import { ComplianceController } from '../controllers/compliance.controller.ts';
import { DashboardController } from '../controllers/dashboard.controller.ts';
import { DeviseController } from '../controllers/devise.controller.ts';
import { Lot3Controller } from '../controllers/lot3.controller.ts';
import { ModuleController } from '../controllers/module.controller.ts';
import { OrganisationController } from '../controllers/organisation.controller.ts';
import { ReportController } from '../controllers/report.controller.ts';
import { ShopController } from '../controllers/shop.controller.ts';
import { requireSuperAdmin, SuperAdminController } from '../controllers/superadmin.controller.ts';
import { TauxController } from '../controllers/taux.controller.ts';
import { TransactionController } from '../controllers/transaction.controller.ts';
import { TreasuryController } from '../controllers/treasury.controller.ts';
import { UserController } from '../controllers/user.controller.ts';
import {
  requireActiveSubscription,
  requireAnyPermission,
  requireAuth,
  requirePermission,
} from '../middleware/auth.middleware.ts';
import {
  authLoginLimiter,
  otpCompleteLimiter,
  otpRequestLimiter,
  superAdminLoginLimiter,
} from '../middleware/rateLimit.middleware.ts';

const router = Router();

// Authentification & Clé QR de première connexion (routes publiques)
router.get('/auth/status', AuthController.status);
router.post('/auth/admin-login', authLoginLimiter, AuthController.adminLogin);
router.post('/auth/owner-login', authLoginLimiter, AuthController.ownerLogin);
router.post('/auth/signup/request-otp', otpRequestLimiter, AuthController.requestSignupOtp);
router.post('/auth/signup/complete', otpCompleteLimiter, AuthController.completeSaasSignup);
router.post('/auth/qr-login', authLoginLimiter, AuthController.qrLogin);
router.post('/auth/user-login', authLoginLimiter, AuthController.userLogin);
router.post('/auth/logout', AuthController.logout);

// Vitrine commerciale publique du shop (RCCM, ID.NAT, coordonnées & taux indicatifs)
router.get('/shop/public', ShopController.publicShowcase);

// Lot 3 : Écran TV des cours du jour (route publique affichée au comptoir)
router.get('/tv/display', Lot3Controller.getPublicTvDisplay);

// Phase 4 : Catalogue public des tarifs d'abonnements (USD & CDF) géré par l'éditeur
router.get('/plans/public', SuperAdminController.publicPlans);

// Phase 4 : Console Éditeur SaaS (strictement isolée de l'authentification des shops)
router.get('/admin/status', SuperAdminController.status);
router.post('/admin/login', superAdminLoginLimiter, SuperAdminController.login);
router.post('/admin/logout', SuperAdminController.logout);
router.get('/admin/overview', requireSuperAdmin, SuperAdminController.overview);
router.get('/admin/analytics', requireSuperAdmin, SuperAdminController.analytics);
router.get('/admin/organisations', requireSuperAdmin, SuperAdminController.listOrganisations);
router.put('/admin/organisations/:id', requireSuperAdmin, SuperAdminController.updateOrganisation);
router.get('/admin/payments', requireSuperAdmin, SuperAdminController.listPayments);
router.post('/admin/payments/:id/resolve', requireSuperAdmin, SuperAdminController.resolvePayment);
router.get('/admin/plans', requireSuperAdmin, SuperAdminController.getPlans);
router.put('/admin/plans-config', requireSuperAdmin, SuperAdminController.updatePlansConfig);
router.put('/admin/plans/:plan', requireSuperAdmin, SuperAdminController.updatePlan);
router.get('/admin/audit', requireSuperAdmin, SuperAdminController.listAudit);
router.get('/admin/backups', requireSuperAdmin, SuperAdminController.listBackups);
router.post('/admin/backups/run', requireSuperAdmin, SuperAdminController.runBackup);
router.get(
  '/admin/backups/:filename/download',
  requireSuperAdmin,
  SuperAdminController.downloadBackup
);
router.get('/admin/email-quota', requireSuperAdmin, SuperAdminController.getEmailQuota);
router.put('/admin/email-quota', requireSuperAdmin, SuperAdminController.updateEmailQuota);

// Toutes les routes métier ci-dessous exigent une session valide
router.use(requireAuth);

// PIN personnel opérateur
router.post('/auth/set-pin', AuthController.setPin);

// Modules activables & Abonnement (toujours accessibles même en lecture seule J15)
router.get('/organisation/context', OrganisationController.getContext);
router.get('/organisation/payments', OrganisationController.listPayments);
router.post('/organisation/payment-request', OrganisationController.requestPayment);
router.get('/modules', ModuleController.getConfig);
router.put(
  '/modules',
  requirePermission('SHOP_GERER'),
  requireActiveSubscription,
  ModuleController.updateConfig
);

// Tableau de bord analytique
router.get('/dashboard/summary', requirePermission('DASHBOARD_VOIR'), DashboardController.summary);

// Gestion des Devises
router.get('/devises', DeviseController.list);
router.post(
  '/devises',
  requirePermission('DEVISES_GERER'),
  requireActiveSubscription,
  DeviseController.create
);
router.put(
  '/devises/:id',
  requirePermission('DEVISES_GERER'),
  requireActiveSubscription,
  DeviseController.update
);

// Gestion & Calcul des Taux d'Échange
router.get('/taux/actifs', requirePermission('TAUX_VOIR'), TauxController.listActive);
router.get('/taux/historique', requirePermission('TAUX_VOIR'), TauxController.listHistory);
router.get('/taux/calculer', requirePermission('CAISSE_OPERER'), TauxController.calculate);
router.post(
  '/taux',
  requirePermission('TAUX_MODIFIER'),
  requireActiveSubscription,
  TauxController.create
);

// Transactions de Change & Extourne
router.get('/transactions', requirePermission('JOURNAL_VOIR'), TransactionController.list);
router.get(
  '/transactions/:id/pdf',
  requireAnyPermission(['JOURNAL_VOIR', 'CAISSE_OPERER']),
  TransactionController.getPdf
);
router.get('/transactions/:id', requirePermission('JOURNAL_VOIR'), TransactionController.getById);
router.post(
  '/transactions',
  requirePermission('CAISSE_OPERER'),
  requireActiveSubscription,
  TransactionController.create
);
router.post(
  '/transactions/:id/annuler',
  requireAnyPermission(['TRANSACTIONS_ANNULER', 'SHOP_GERER']),
  requireActiveSubscription,
  TransactionController.cancel
);

// Caisse & Trésorerie (Sessions, Mouvements, Billetage de clôture)
router.get(
  '/treasury/overview',
  requireAnyPermission(['CAISSE_TRESORERIE', 'CAISSE_OPERER']),
  TreasuryController.overview
);
router.post(
  '/treasury/open',
  requireAnyPermission(['CAISSE_TRESORERIE', 'CAISSE_OPERER']),
  requireActiveSubscription,
  TreasuryController.openSession
);
router.post(
  '/treasury/movements',
  requireAnyPermission(['CAISSE_TRESORERIE', 'CAISSE_OPERER']),
  requireActiveSubscription,
  TreasuryController.addMovement
);
router.post(
  '/treasury/close',
  requireAnyPermission(['CAISSE_TRESORERIE', 'CAISSE_OPERER']),
  requireActiveSubscription,
  TreasuryController.closeSession
);

// Journal d'Audit
router.get(
  '/audit',
  requireAnyPermission(['JOURNAL_VOIR', 'SHOP_GERER', 'TRANSACTIONS_ANNULER']),
  ModuleController.listAudit
);

// Lot 2 : Répertoire Clients & Conformité KYC
router.get(
  '/clients',
  requireAnyPermission(['CAISSE_OPERER', 'JOURNAL_VOIR', 'SHOP_GERER']),
  ClientController.list
);
router.get(
  '/clients/:id',
  requireAnyPermission(['CAISSE_OPERER', 'JOURNAL_VOIR', 'SHOP_GERER']),
  ClientController.getById
);
router.post(
  '/clients',
  requireAnyPermission(['CAISSE_OPERER', 'JOURNAL_VOIR', 'SHOP_GERER']),
  requireActiveSubscription,
  ClientController.create
);
router.put(
  '/clients/:id',
  requireAnyPermission(['CAISSE_OPERER', 'JOURNAL_VOIR', 'SHOP_GERER']),
  requireActiveSubscription,
  ClientController.update
);

// Lot 2 : Alertes Conformité LBC/FT
router.get(
  '/compliance/alerts',
  requireAnyPermission(['JOURNAL_VOIR', 'SHOP_GERER', 'TRANSACTIONS_ANNULER']),
  ComplianceController.list
);
router.post(
  '/compliance/alerts/:id/resolve',
  requireAnyPermission(['SHOP_GERER', 'TRANSACTIONS_ANNULER', 'JOURNAL_VOIR']),
  requireActiveSubscription,
  ComplianceController.resolve
);

// Lot 2 : Rapports Z & Rentabilité
router.get(
  '/reports/rapport-z',
  requireAnyPermission(['DASHBOARD_VOIR', 'JOURNAL_VOIR', 'SHOP_GERER']),
  ReportController.getRapportZ
);
router.get(
  '/reports/rapport-z/pdf',
  requireAnyPermission(['DASHBOARD_VOIR', 'JOURNAL_VOIR', 'SHOP_GERER']),
  ReportController.getRapportZPdf
);

// Lot 3 : Multi-Agences & Transferts Inter-Sites
router.get(
  '/agencies',
  requireAnyPermission(['CAISSE_TRESORERIE', 'DASHBOARD_VOIR', 'SHOP_GERER']),
  Lot3Controller.listAgencies
);
router.get(
  '/agencies/summary',
  requireAnyPermission(['CAISSE_TRESORERIE', 'DASHBOARD_VOIR', 'SHOP_GERER']),
  Lot3Controller.listZoneSummaries
);
router.post(
  '/agencies',
  requirePermission('SHOP_GERER'),
  requireActiveSubscription,
  Lot3Controller.createAgency
);
router.put(
  '/agencies/:id',
  requirePermission('SHOP_GERER'),
  requireActiveSubscription,
  Lot3Controller.updateAgency
);
router.get(
  '/agencies/transfers',
  requireAnyPermission(['CAISSE_TRESORERIE', 'JOURNAL_VOIR', 'SHOP_GERER']),
  Lot3Controller.listTransfers
);
router.post(
  '/agencies/transfers',
  requireAnyPermission(['CAISSE_TRESORERIE', 'SHOP_GERER']),
  requireActiveSubscription,
  Lot3Controller.createTransfer
);
router.post(
  '/agencies/transfers/:id/resolve',
  requireAnyPermission(['CAISSE_TRESORERIE', 'SHOP_GERER']),
  requireActiveSubscription,
  Lot3Controller.resolveTransfer
);

// Lot 3 : Coffre-Fort & Réserves de Devises
router.get(
  '/vault/overview',
  requireAnyPermission(['CAISSE_TRESORERIE', 'SHOP_GERER', 'DASHBOARD_VOIR']),
  Lot3Controller.getVaultOverview
);
router.post(
  '/vault/movements',
  requireAnyPermission(['CAISSE_TRESORERIE', 'SHOP_GERER']),
  requireActiveSubscription,
  Lot3Controller.addVaultMovement
);
router.put(
  '/vault/thresholds/:idDevise',
  requirePermission('SHOP_GERER'),
  requireActiveSubscription,
  Lot3Controller.updateVaultThreshold
);

// Lot 3 : Paramétrage Écran TV
router.put(
  '/tv/settings',
  requirePermission('SHOP_GERER'),
  requireActiveSubscription,
  Lot3Controller.updateTvDisplaySettings
);

// Lot 3 : Exports Réglementaires BCC / DGI
router.get(
  '/exports/bcc/summary',
  requireAnyPermission(['JOURNAL_EXPORTER', 'DASHBOARD_VOIR', 'SHOP_GERER']),
  Lot3Controller.getBccSummary
);
router.get(
  '/exports/bcc/csv',
  requireAnyPermission(['JOURNAL_EXPORTER', 'JOURNAL_VOIR', 'SHOP_GERER']),
  Lot3Controller.downloadBccCsv
);
router.get(
  '/exports/bcc/pdf',
  requireAnyPermission(['JOURNAL_EXPORTER', 'DASHBOARD_VOIR', 'SHOP_GERER']),
  Lot3Controller.getBccPdf
);

// Sauvegarde Base de Données SQLite
router.get('/backup/info', requirePermission('SHOP_GERER'), BackupController.info);
router.get('/backup/download', requirePermission('SHOP_GERER'), BackupController.download);

// Fiche Commerciale & Mentions Légales RDC du Shop
router.get('/shop', ShopController.getProfile);
router.put(
  '/shop',
  requirePermission('SHOP_GERER'),
  requireActiveSubscription,
  ShopController.updateProfile
);
router.get('/shop/qr', requirePermission('SHOP_GERER'), ShopController.getPublicQr);

// Gestion des Utilisateurs, Rôles, Permissions, Règles & Clés QR
router.get('/users', requirePermission('UTILISATEURS_GERER'), UserController.list);
router.post(
  '/users',
  requirePermission('UTILISATEURS_GERER'),
  requireActiveSubscription,
  UserController.create
);
router.put(
  '/users/:id',
  requirePermission('UTILISATEURS_GERER'),
  requireActiveSubscription,
  UserController.update
);
router.post(
  '/users/:id/qr',
  requirePermission('UTILISATEURS_GERER'),
  requireActiveSubscription,
  UserController.generateQr
);
router.post(
  '/users/:id/reset-pin',
  requirePermission('UTILISATEURS_GERER'),
  requireActiveSubscription,
  UserController.resetPin
);

export default router;
