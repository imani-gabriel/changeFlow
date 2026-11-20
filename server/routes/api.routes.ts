import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller.ts';
import { DeviseController } from '../controllers/devise.controller.ts';
import { TauxController } from '../controllers/taux.controller.ts';
import { TransactionController } from '../controllers/transaction.controller.ts';

const router = Router();

// Tableau de bord analytique
router.get('/dashboard/summary', DashboardController.summary);

// Gestion des Devises
router.get('/devises', DeviseController.list);
router.post('/devises', DeviseController.create);
router.put('/devises/:id', DeviseController.update);

// Gestion & Calcul des Taux d'Échange
router.get('/taux/actifs', TauxController.listActive);
router.get('/taux/historique', TauxController.listHistory);
router.get('/taux/calculer', TauxController.calculate);
router.post('/taux', TauxController.create);

// Transactions de Change
router.get('/transactions', TransactionController.list);
router.get('/transactions/:id/pdf', TransactionController.getPdf);
router.get('/transactions/:id', TransactionController.getById);
router.post('/transactions', TransactionController.create);

export default router;
