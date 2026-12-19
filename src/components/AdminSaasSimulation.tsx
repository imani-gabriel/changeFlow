import {
  ArrowRight,
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { SubscriptionPlan } from '../types/exchange';
import { SAAS_PLANS } from './FirstTimeSaasOnboardingSim';

export type AdminSubscriberStatus = 'ESSAI' | 'ACTIF' | 'EXPIRE' | 'SUSPENDU';

export interface AdminShopRef {
  id: string;
  nom: string;
  ville: string;
  actif: boolean;
  ops_mois: number;
}

export interface AdminUserRef {
  id: string;
  nom: string;
  role: 'PROPRIETAIRE' | 'SUPERVISEUR' | 'CAISSIER';
  identifiant: string;
  methode: 'Email / MdP' | 'QR / PIN';
  shop_nom: string;
  derniere_connexion: string;
  actif: boolean;
}

export interface AdminSubscriber {
  id: string;
  organisation: string;
  proprietaire: string;
  email: string;
  telephone: string;
  ville: string;
  plan: SubscriptionPlan;
  cycle: 'mensuel' | 'annuel';
  statut: AdminSubscriberStatus;
  jours_restants: number;
  date_inscription: string;
  volume_ops_mois: number;
  shops: AdminShopRef[];
  utilisateurs: AdminUserRef[];
  notes_support?: string;
}

export interface AdminPaymentTx {
  id: string;
  reference: string;
  subscriberId: string;
  organisation: string;
  plan: SubscriptionPlan;
  cycle: 'mensuel' | 'annuel';
  montant_usd: number;
  operateur: 'M-Pesa' | 'Airtel Money' | 'Orange Money' | 'Virement';
  numero_source: string;
  statut: 'VALIDE' | 'EN_ATTENTE' | 'ECHOUE';
  date: string;
}

interface AdminAuditEntry {
  id: string;
  heure: string;
  action: string;
  cible: string;
  detail: string;
}

interface AdminSaasSimulationProps {
  syncedSubscriber?: AdminSubscriber | null;
}

const PLAN_PRICES: Record<SubscriptionPlan, { mensuel: number; annuel: number; maxShops: number | null }> = {
  ESSENTIEL: { mensuel: 29, annuel: 290, maxShops: 1 },
  PRO: { mensuel: 59, annuel: 590, maxShops: 3 },
  ENTREPRISE: { mensuel: 99, annuel: 990, maxShops: null },
};

const INITIAL_SUBSCRIBERS: AdminSubscriber[] = [
  {
    id: 'sub-horizon',
    organisation: 'Groupe Horizon Finance RDC',
    proprietaire: 'I. Kalumuna',
    email: 'direction@horizon-rdc.cd',
    telephone: '+243 81 334 9020',
    ville: 'Kinshasa',
    plan: 'ENTREPRISE',
    cycle: 'annuel',
    statut: 'ACTIF',
    jours_restants: 294,
    date_inscription: '12/10/2026',
    volume_ops_mois: 1248,
    shops: [
      { id: 'sh-1', nom: 'Horizon Change — Gombe', ville: 'Kinshasa', actif: true, ops_mois: 612 },
      { id: 'sh-2', nom: 'Horizon Change — Matonge', ville: 'Kinshasa', actif: true, ops_mois: 384 },
      { id: 'sh-3', nom: 'Horizon Change — Makutano', ville: 'Lubumbashi', actif: true, ops_mois: 252 },
    ],
    utilisateurs: [
      { id: 'u-1', nom: 'I. Kalumuna', role: 'PROPRIETAIRE', identifiant: 'direction@horizon-rdc.cd', methode: 'Email / MdP', shop_nom: 'Tous les shops', derniere_connexion: 'Il y a 12 min', actif: true },
      { id: 'u-2', nom: 'K. Mutombo', role: 'SUPERVISEUR', identifiant: 'PIN #4021', methode: 'QR / PIN', shop_nom: 'Horizon — Gombe', derniere_connexion: 'Aujourd’hui 10:42', actif: true },
      { id: 'u-3', nom: 'A. Mbuyi', role: 'CAISSIER', identifiant: 'PIN #1184', methode: 'QR / PIN', shop_nom: 'Horizon — Gombe', derniere_connexion: 'Aujourd’hui 11:05', actif: true },
      { id: 'u-4', nom: 'P. Lukusa', role: 'SUPERVISEUR', identifiant: 'PIN #5509', methode: 'QR / PIN', shop_nom: 'Horizon — Matonge', derniere_connexion: 'Aujourd’hui 09:58', actif: true },
      { id: 'u-5', nom: 'C. Mulenda', role: 'SUPERVISEUR', identifiant: 'PIN #7712', methode: 'QR / PIN', shop_nom: 'Horizon — Makutano', derniere_connexion: 'Hier 17:30', actif: true },
    ],
    notes_support: 'Client pilote multi-zones. Satisfait des exports BCC et de la vue consolidée.',
  },
  {
    id: 'sub-alliance',
    organisation: 'Alliance Change Gombe SARL',
    proprietaire: 'David Kabasele',
    email: 'direction@alliancechange.cd',
    telephone: '+243 81 555 2040',
    ville: 'Kinshasa',
    plan: 'PRO',
    cycle: 'mensuel',
    statut: 'ACTIF',
    jours_restants: 19,
    date_inscription: '04/11/2026',
    volume_ops_mois: 486,
    shops: [
      { id: 'sh-4', nom: 'Alliance — Boulevard du 30 Juin', ville: 'Kinshasa', actif: true, ops_mois: 318 },
      { id: 'sh-5', nom: 'Alliance — Bandal', ville: 'Kinshasa', actif: true, ops_mois: 168 },
    ],
    utilisateurs: [
      { id: 'u-6', nom: 'David Kabasele', role: 'PROPRIETAIRE', identifiant: 'direction@alliancechange.cd', methode: 'Email / MdP', shop_nom: 'Tous les shops', derniere_connexion: 'Aujourd’hui 08:20', actif: true },
      { id: 'u-7', nom: 'S. Mwanza', role: 'CAISSIER', identifiant: 'PIN #2290', methode: 'QR / PIN', shop_nom: 'Alliance — Bd 30 Juin', derniere_connexion: 'Aujourd’hui 11:15', actif: true },
      { id: 'u-8', nom: 'T. Ilunga', role: 'CAISSIER', identifiant: 'PIN #6631', methode: 'QR / PIN', shop_nom: 'Alliance — Bandal', derniere_connexion: 'Hier 16:40', actif: true },
    ],
  },
  {
    id: 'sub-kivu',
    organisation: 'Kivu Rapid Forex',
    proprietaire: 'Grace Mwamba',
    email: 'g.mwamba@kivurapid.cd',
    telephone: '+243 99 201 7731',
    ville: 'Goma',
    plan: 'PRO',
    cycle: 'mensuel',
    statut: 'ESSAI',
    jours_restants: 2,
    date_inscription: '07/12/2026',
    volume_ops_mois: 112,
    shops: [
      { id: 'sh-6', nom: 'Kivu Rapid — Himbi', ville: 'Goma', actif: true, ops_mois: 78 },
      { id: 'sh-7', nom: 'Kivu Rapid — Centre', ville: 'Goma', actif: true, ops_mois: 34 },
    ],
    utilisateurs: [
      { id: 'u-9', nom: 'Grace Mwamba', role: 'PROPRIETAIRE', identifiant: 'g.mwamba@kivurapid.cd', methode: 'Email / MdP', shop_nom: 'Tous les shops', derniere_connexion: 'Il y a 2 h', actif: true },
      { id: 'u-10', nom: 'E. Safari', role: 'CAISSIER', identifiant: 'PIN #8841', methode: 'QR / PIN', shop_nom: 'Kivu Rapid — Himbi', derniere_connexion: 'Aujourd’hui 10:12', actif: true },
    ],
    notes_support: 'En attente de validation M-Pesa (réf. en file d’attente). Relance WhatsApp prévue.',
  },
  {
    id: 'sub-katanga',
    organisation: 'Katanga Express Bureau',
    proprietaire: 'Éric Muteba',
    email: 'e.muteba@katangaexpress.cd',
    telephone: '+243 82 908 4412',
    ville: 'Lubumbashi',
    plan: 'ESSENTIEL',
    cycle: 'mensuel',
    statut: 'ESSAI',
    jours_restants: 9,
    date_inscription: '14/12/2026',
    volume_ops_mois: 39,
    shops: [{ id: 'sh-8', nom: 'Katanga Express — Kenya', ville: 'Lubumbashi', actif: true, ops_mois: 39 }],
    utilisateurs: [
      { id: 'u-11', nom: 'Éric Muteba', role: 'PROPRIETAIRE', identifiant: 'e.muteba@katangaexpress.cd', methode: 'Email / MdP', shop_nom: 'Katanga Express — Kenya', derniere_connexion: 'Hier 14:15', actif: true },
    ],
  },
  {
    id: 'sub-matadi',
    organisation: 'Congo Port Change',
    proprietaire: 'Nadine Balole',
    email: 'n.balole@congoport.cd',
    telephone: '+243 84 611 3205',
    ville: 'Matadi',
    plan: 'ESSENTIEL',
    cycle: 'mensuel',
    statut: 'EXPIRE',
    jours_restants: 0,
    date_inscription: '01/12/2026',
    volume_ops_mois: 24,
    shops: [{ id: 'sh-9', nom: 'Congo Port — Ville Haute', ville: 'Matadi', actif: false, ops_mois: 24 }],
    utilisateurs: [
      { id: 'u-12', nom: 'Nadine Balole', role: 'PROPRIETAIRE', identifiant: 'n.balole@congoport.cd', methode: 'Email / MdP', shop_nom: 'Congo Port — Ville Haute', derniere_connexion: 'Il y a 4 j', actif: true },
    ],
    notes_support: 'Essai de 14j terminé sans paiement. Données conservées en lecture seule.',
  },
  {
    id: 'sub-kolwezi',
    organisation: 'Lualaba Cash Point',
    proprietaire: 'Patrick Kabange',
    email: 'contact@lualabacash.cd',
    telephone: '+243 97 310 5590',
    ville: 'Kolwezi',
    plan: 'PRO',
    cycle: 'mensuel',
    statut: 'SUSPENDU',
    jours_restants: 0,
    date_inscription: '18/10/2026',
    volume_ops_mois: 0,
    shops: [{ id: 'sh-10', nom: 'Lualaba Cash — Dilala', ville: 'Kolwezi', actif: false, ops_mois: 0 }],
    utilisateurs: [
      { id: 'u-13', nom: 'Patrick Kabange', role: 'PROPRIETAIRE', identifiant: 'contact@lualabacash.cd', methode: 'Email / MdP', shop_nom: 'Lualaba Cash — Dilala', derniere_connexion: 'Il y a 19 j', actif: false },
    ],
    notes_support: 'Suspendu pour impayé après 2 relances. Réactivation instantanée dès règlement.',
  },
];

const INITIAL_PAYMENTS: AdminPaymentTx[] = [
  {
    id: 'pay-1',
    reference: 'MPESA-261219-8841',
    subscriberId: 'sub-kivu',
    organisation: 'Kivu Rapid Forex',
    plan: 'PRO',
    cycle: 'mensuel',
    montant_usd: 59,
    operateur: 'M-Pesa',
    numero_source: '+243 81 ••• 7731',
    statut: 'EN_ATTENTE',
    date: '19/12/2026 09:42',
  },
  {
    id: 'pay-2',
    reference: 'AIRT-261204-2104',
    subscriberId: 'sub-alliance',
    organisation: 'Alliance Change Gombe SARL',
    plan: 'PRO',
    cycle: 'mensuel',
    montant_usd: 59,
    operateur: 'Airtel Money',
    numero_source: '+243 99 ••• 2040',
    statut: 'VALIDE',
    date: '04/12/2026 15:18',
  },
  {
    id: 'pay-3',
    reference: 'VIR-261012-0092',
    subscriberId: 'sub-horizon',
    organisation: 'Groupe Horizon Finance RDC',
    plan: 'ENTREPRISE',
    cycle: 'annuel',
    montant_usd: 990,
    operateur: 'Virement',
    numero_source: 'Rawbank ••• 4109',
    statut: 'VALIDE',
    date: '12/10/2026 11:05',
  },
  {
    id: 'pay-4',
    reference: 'ORNG-261119-5510',
    subscriberId: 'sub-kolwezi',
    organisation: 'Lualaba Cash Point',
    plan: 'PRO',
    cycle: 'mensuel',
    montant_usd: 59,
    operateur: 'Orange Money',
    numero_source: '+243 89 ••• 5590',
    statut: 'ECHOUE',
    date: '19/11/2026 16:50',
  },
];

type AdminSubTab = 'abonnes' | 'paiements' | 'mvp';

export function AdminSaasSimulation({ syncedSubscriber }: AdminSaasSimulationProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('abonnes');
  const [subscribers, setSubscribers] = useState<AdminSubscriber[]>(() =>
    syncedSubscriber
      ? [syncedSubscriber, ...INITIAL_SUBSCRIBERS]
      : INITIAL_SUBSCRIBERS
  );
  const [payments, setPayments] = useState<AdminPaymentTx[]>(INITIAL_PAYMENTS);
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>([
    {
      id: 'aud-1',
      heure: '09:42',
      action: 'Preuve paiement reçue',
      cible: 'Kivu Rapid Forex',
      detail: 'M-Pesa 59 USD en attente de validation',
    },
    {
      id: 'aud-2',
      heure: '08:15',
      action: 'Alerte essai J-2 envoyée',
      cible: 'Kivu Rapid Forex',
      detail: 'Relance automatique WhatsApp & Email',
    },
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'TOUS' | AdminSubscriberStatus | 'A_RELANCER'>('TOUS');
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showManualPayModal, setShowManualPayModal] = useState(false);
  const [manualPayForm, setManualPayForm] = useState({
    subscriberId: INITIAL_SUBSCRIBERS[2].id,
    plan: 'PRO' as SubscriptionPlan,
    cycle: 'mensuel' as 'mensuel' | 'annuel',
    operateur: 'M-Pesa' as AdminPaymentTx['operateur'],
    reference: 'MPESA-261219-9930',
    numero_source: '+243 81 ••• 0000',
  });

  // Ensure a freshly created subscriber from Optique C appears immediately in the list
  const effectiveSubscribers = useMemo(() => {
    if (!syncedSubscriber) return subscribers;
    const exists = subscribers.some((s) => s.id === syncedSubscriber.id);
    return exists ? subscribers : [syncedSubscriber, ...subscribers];
  }, [subscribers, syncedSubscriber]);

  const selectedSub = effectiveSubscribers.find((s) => s.id === selectedSubId) ?? null;

  const addAudit = (action: string, cible: string, detail: string) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setAuditLog((prev) => [
      { id: `aud-${Date.now()}`, heure: `${hh}:${mm}`, action, cible, detail },
      ...prev.slice(0, 7),
    ]);
  };

  // --- KPIs MONÉTISATION ---
  const activeSubs = effectiveSubscribers.filter((s) => s.statut === 'ACTIF');
  const trialSubs = effectiveSubscribers.filter((s) => s.statut === 'ESSAI');
  const expiringSoonSubs = trialSubs.filter((s) => s.jours_restants <= 3);
  const pendingPayments = payments.filter((p) => p.statut === 'EN_ATTENTE');

  const mrrUsd = activeSubs.reduce((sum, s) => {
    const p = PLAN_PRICES[s.plan];
    return sum + (s.cycle === 'annuel' ? Math.round((p.annuel / 12) * 100) / 100 : p.mensuel);
  }, 0);
  const arrUsd = Math.round(mrrUsd * 12);
  const arpuUsd = activeSubs.length > 0 ? Math.round(mrrUsd / activeSubs.length) : 0;
  const totalCollectedUsd = payments
    .filter((p) => p.statut === 'VALIDE')
    .reduce((sum, p) => sum + p.montant_usd, 0);
  const conversionRate =
    effectiveSubscribers.length > 0
      ? Math.round((activeSubs.length / effectiveSubscribers.length) * 100)
      : 0;
  const totalShopsPlatform = effectiveSubscribers.reduce((sum, s) => sum + s.shops.length, 0);
  const totalUsersPlatform = effectiveSubscribers.reduce((sum, s) => sum + s.utilisateurs.length, 0);
  const totalOpsPlatform = effectiveSubscribers.reduce((sum, s) => sum + s.volume_ops_mois, 0);

  const revenueByPlan = (['ENTREPRISE', 'PRO', 'ESSENTIEL'] as SubscriptionPlan[]).map((planId) => {
    const subs = activeSubs.filter((s) => s.plan === planId);
    const rev = subs.reduce((sum, s) => {
      const p = PLAN_PRICES[planId];
      return sum + (s.cycle === 'annuel' ? Math.round(p.annuel / 12) : p.mensuel);
    }, 0);
    return {
      planId,
      nom: SAAS_PLANS.find((x) => x.id === planId)?.nom ?? planId,
      count: subs.length,
      mrr: rev,
      share: mrrUsd > 0 ? Math.round((rev / mrrUsd) * 100) : 0,
    };
  });

  // --- FILTRES ---
  const filteredSubscribers = effectiveSubscribers.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.organisation.toLowerCase().includes(q) ||
      s.proprietaire.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.ville.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (statusFilter === 'TOUS') return true;
    if (statusFilter === 'A_RELANCER') return s.statut === 'ESSAI' && s.jours_restants <= 3;
    return s.statut === statusFilter;
  });

  // --- ACTIONS ADMIN ---
  const updateSubscriber = (id: string, updater: (s: AdminSubscriber) => AdminSubscriber) => {
    setSubscribers((prev) => {
      const exists = prev.some((s) => s.id === id);
      const base = !exists && syncedSubscriber?.id === id ? [syncedSubscriber, ...prev] : prev;
      return base.map((s) => (s.id === id ? updater(s) : s));
    });
  };

  const handleValidatePayment = (pay: AdminPaymentTx) => {
    setPayments((prev) => prev.map((p) => (p.id === pay.id ? { ...p, statut: 'VALIDE' } : p)));
    const addedDays = pay.cycle === 'annuel' ? 365 : 30;
    updateSubscriber(pay.subscriberId, (s) => ({
      ...s,
      plan: pay.plan,
      cycle: pay.cycle,
      statut: 'ACTIF',
      jours_restants: s.statut === 'ACTIF' ? s.jours_restants + addedDays : addedDays,
      shops: s.shops.map((sh) => ({ ...sh, actif: true })),
    }));
    addAudit('Paiement validé', pay.organisation, `${pay.operateur} · ${pay.montant_usd} USD (+${addedDays}j)`);
    setToast(`Paiement ${pay.reference} validé : « ${pay.organisation} » est actif (+${addedDays} jours).`);
  };

  const handleRejectPayment = (pay: AdminPaymentTx) => {
    setPayments((prev) => prev.map((p) => (p.id === pay.id ? { ...p, statut: 'ECHOUE' } : p)));
    addAudit('Paiement rejeté', pay.organisation, `${pay.reference} marqué échoué`);
    setToast(`Paiement ${pay.reference} rejeté. Aucun jour ajouté au compte.`);
  };

  const handleManualPaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const target = effectiveSubscribers.find((s) => s.id === manualPayForm.subscriberId);
    if (!target) return;
    const price = PLAN_PRICES[manualPayForm.plan][manualPayForm.cycle];
    const now = new Date();
    const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    const newTx: AdminPaymentTx = {
      id: `pay-${Date.now()}`,
      reference: manualPayForm.reference.trim() || `MAN-${Date.now().toString().slice(-6)}`,
      subscriberId: target.id,
      organisation: target.organisation,
      plan: manualPayForm.plan,
      cycle: manualPayForm.cycle,
      montant_usd: price,
      operateur: manualPayForm.operateur,
      numero_source: manualPayForm.numero_source.trim() || target.telephone,
      statut: 'VALIDE',
      date: dateStr,
    };
    setPayments((prev) => [newTx, ...prev]);
    const addedDays = manualPayForm.cycle === 'annuel' ? 365 : 30;
    updateSubscriber(target.id, (s) => ({
      ...s,
      plan: manualPayForm.plan,
      cycle: manualPayForm.cycle,
      statut: 'ACTIF',
      jours_restants: s.statut === 'ACTIF' ? s.jours_restants + addedDays : addedDays,
      shops: s.shops.map((sh) => ({ ...sh, actif: true })),
    }));
    addAudit('Encaissement manuel', target.organisation, `${newTx.operateur} · ${price} USD (${manualPayForm.cycle})`);
    setShowManualPayModal(false);
    setToast(`Encaissement ${price} USD enregistré et compte « ${target.organisation} » activé.`);
  };

  const handleExtendTrial = (sub: AdminSubscriber, days = 7) => {
    updateSubscriber(sub.id, (s) => ({
      ...s,
      statut: s.statut === 'EXPIRE' ? 'ESSAI' : s.statut,
      jours_restants: s.jours_restants + days,
      shops: s.statut === 'EXPIRE' ? s.shops.map((sh) => ({ ...sh, actif: true })) : s.shops,
    }));
    addAudit('Prolongation exceptionnelle', sub.organisation, `+${days} jours accordés`);
    setToast(`+${days} jours accordés à « ${sub.organisation} » (tracé dans le journal admin).`);
  };

  const handleToggleSuspend = (sub: AdminSubscriber) => {
    const nextStatus: AdminSubscriberStatus =
      sub.statut === 'SUSPENDU' ? (sub.jours_restants > 14 ? 'ACTIF' : sub.jours_restants > 0 ? 'ESSAI' : 'EXPIRE') : 'SUSPENDU';
    updateSubscriber(sub.id, (s) => ({
      ...s,
      statut: nextStatus,
      shops: s.shops.map((sh) => ({ ...sh, actif: nextStatus === 'ACTIF' || nextStatus === 'ESSAI' })),
    }));
    addAudit(
      nextStatus === 'SUSPENDU' ? 'Compte suspendu' : 'Compte réactivé',
      sub.organisation,
      `Nouveau statut : ${nextStatus}`
    );
    setToast(
      nextStatus === 'SUSPENDU'
        ? `Abonné « ${sub.organisation} » suspendu (données intactes).`
        : `Abonné « ${sub.organisation} » réactivé.`
    );
  };

  const handleToggleUserActive = (subId: string, user: AdminUserRef) => {
    updateSubscriber(subId, (s) => ({
      ...s,
      utilisateurs: s.utilisateurs.map((u) => (u.id === user.id ? { ...u, actif: !u.actif } : u)),
    }));
    addAudit(
      user.actif ? 'Accès utilisateur bloqué' : 'Accès utilisateur rétabli',
      user.nom,
      `${user.role} · ${user.shop_nom}`
    );
    setToast(
      user.actif
        ? `L’accès de ${user.nom} a été bloqué (support éditeur).`
        : `L’accès de ${user.nom} a été rétabli.`
    );
  };

  const handleResetUserKey = (sub: AdminSubscriber, user: AdminUserRef) => {
    addAudit(
      user.methode === 'QR / PIN' ? 'Clé QR régénérée' : 'Lien réinitialisation envoyé',
      user.nom,
      `${sub.organisation} · ${user.identifiant}`
    );
    setToast(
      user.methode === 'QR / PIN'
        ? `Nouvelle clé QR simulée envoyée au propriétaire pour ${user.nom}.`
        : `Lien de réinitialisation mot de passe simulé envoyé à ${user.identifiant}.`
    );
  };

  const handleSendReminder = (sub: AdminSubscriber) => {
    addAudit('Relance WhatsApp / Email', sub.organisation, `Rappel échéance J-${sub.jours_restants}`);
    setToast(`Relance simulée envoyée à ${sub.proprietaire} (${sub.telephone}).`);
  };

  return (
    <div className="space-y-6">
      {/* En-tête Espace Admin Éditeur */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Espace Admin SaaS : Abonnés, Paiements & Suivi MVP
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Vue réservée à vous (l’éditeur de la plateforme) pour piloter vos clients abonnés,
            assister leurs comptes utilisateurs, valider les paiements Mobile Money et suivre la
            monétisation — en respectant la confidentialité métier de chaque shop.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {[
            { id: 'abonnes', label: `Abonnés (${effectiveSubscribers.length})`, icon: Users },
            {
              id: 'paiements',
              label:
                pendingPayments.length > 0
                  ? `Paiements (${pendingPayments.length} à valider)`
                  : 'Paiements & Revenus',
              icon: CreditCard,
            },
            { id: 'mvp', label: 'Suivi MVP', icon: TrendingUp },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id as AdminSubTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === item.id
                    ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-semibold cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* Bandeau KPIs Monétisation globaux */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Revenu mensuel (MRR)</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {new Intl.NumberFormat('fr-FR').format(Math.round(mrrUsd))} USD
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-tabular">
            ARR estimé : {new Intl.NumberFormat('fr-FR').format(arrUsd)} USD
          </p>
        </div>
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Payants / En essai 14j</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {activeSubs.length}{' '}
            <span className="text-base font-normal text-slate-400">/ {trialSubs.length}</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Conversion : <span className="font-mono-tabular font-semibold">{conversionRate}%</span> ·
            À relancer :{' '}
            <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
              {expiringSoonSubs.length}
            </span>
          </p>
        </div>
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total encaissé (validé)</p>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            {new Intl.NumberFormat('fr-FR').format(totalCollectedUsd)} USD
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-tabular">
            Panier moyen (ARPU) : {arpuUsd} USD/mois
          </p>
        </div>
        <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Adoption plateforme</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {totalShopsPlatform}{' '}
            <span className="text-sm font-normal text-slate-400">shops</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-tabular">
            {totalUsersPlatform} comptes · {new Intl.NumberFormat('fr-FR').format(totalOpsPlatform)}{' '}
            op./mois
          </p>
        </div>
      </div>

      {/* ================= SOUS-ONGLET 1 : ABONNÉS & UTILISATEURS ================= */}
      {subTab === 'abonnes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Table des abonnés */}
          <div
            className={`${
              selectedSub ? 'lg:col-span-7' : 'lg:col-span-12'
            } acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden`}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher enseigne, ville, email..."
                  className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {[
                  { id: 'TOUS', label: 'Tous' },
                  { id: 'ACTIF', label: 'Actifs' },
                  { id: 'ESSAI', label: 'Essai 14j' },
                  { id: 'A_RELANCER', label: 'J-3' },
                  { id: 'EXPIRE', label: 'Expirés' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id as typeof statusFilter)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                      statusFilter === f.id
                        ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Abonné / Ville</th>
                    <th className="py-3 px-3">Formule</th>
                    <th className="py-3 px-3">Shops / Agents</th>
                    <th className="py-3 px-3">Statut & échéance</th>
                    <th className="py-3 px-4 text-right">Détail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSubscribers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                        Aucun abonné ne correspond à ce filtre.
                      </td>
                    </tr>
                  ) : (
                    filteredSubscribers.map((s) => {
                      const maxShops = PLAN_PRICES[s.plan].maxShops;
                      const isSelected = selectedSubId === s.id;
                      return (
                        <tr
                          key={s.id}
                          onClick={() => setSelectedSubId(s.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#EBF6FD]/50 dark:bg-sky-950/25'
                              : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {s.organisation}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {s.proprietaire} · {s.ville}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {s.plan}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono-tabular">
                              {PLAN_PRICES[s.plan][s.cycle]} USD/{s.cycle === 'annuel' ? 'an' : 'm'}
                            </p>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-slate-700 dark:text-slate-300">
                            {s.shops.length} / {maxShops === null ? '∞' : maxShops} ·{' '}
                            {s.utilisateurs.length} util.
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                s.statut === 'ACTIF'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : s.statut === 'SUSPENDU'
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : s.statut === 'EXPIRE'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : s.jours_restants <= 3
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[#1EA8E7]'
                              }`}
                            >
                              {s.statut === 'ACTIF'
                                ? `Actif · ${s.jours_restants}j`
                                : s.statut === 'ESSAI'
                                ? `Essai · J-${s.jours_restants}`
                                : s.statut === 'EXPIRE'
                                ? 'Expiré (lecture seule)'
                                : 'Suspendu'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedSubId(s.id);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                            >
                              Gérer
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Panneau latéral : fiche abonné + shops + comptes utilisateurs */}
          {selectedSub && (
            <div className="lg:col-span-5 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 space-y-5">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Inscrit le {selectedSub.date_inscription} · {selectedSub.ville}
                  </p>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedSub.organisation}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {selectedSub.proprietaire} · {selectedSub.email} · {selectedSub.telephone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSubId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  aria-label="Fermer la fiche"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Actions rapides sur l'abonnement */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setManualPayForm({
                      subscriberId: selectedSub.id,
                      plan: selectedSub.plan,
                      cycle: selectedSub.cycle,
                      operateur: 'M-Pesa',
                      reference: `MPESA-${Date.now().toString().slice(-6)}`,
                      numero_source: selectedSub.telephone,
                    });
                    setShowManualPayModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Enregistrer paiement
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendTrial(selectedSub, 7)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  +7j geste commercial
                </button>
                <button
                  type="button"
                  onClick={() => handleSendReminder(selectedSub)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Relancer
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSuspend(selectedSub)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Ban className="w-3 h-3" />
                  {selectedSub.statut === 'SUSPENDU' ? 'Réactiver' : 'Suspendre'}
                </button>
              </div>

              {/* Shops du client */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#1EA8E7]" />
                  Shops rattachés ({selectedSub.shops.length})
                </p>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {selectedSub.shops.map((sh) => (
                    <li key={sh.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-800 dark:text-slate-200">{sh.nom}</p>
                        <p className="text-[11px] text-slate-500">
                          {sh.ville} · <span className="font-mono-tabular">{sh.ops_mois}</span> op./mois
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold ${
                          sh.actif
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {sh.actif ? 'Ouvert' : 'Bloqué'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Comptes utilisateurs rattachés */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#1EA8E7]" />
                    Comptes utilisateurs ({selectedSub.utilisateurs.length})
                  </p>
                  <span className="text-[11px] text-slate-400">Support sans accès aux mots de passe</span>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {selectedSub.utilisateurs.map((u) => (
                    <li key={u.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className={`font-medium truncate ${
                            u.actif
                              ? 'text-slate-900 dark:text-white'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {u.nom} · <span className="font-normal text-slate-500">{u.role}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {u.shop_nom} · {u.methode} · {u.derniere_connexion}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResetUserKey(selectedSub, u)}
                          title={u.methode === 'QR / PIN' ? 'Régénérer clé QR' : 'Réinitialiser mot de passe'}
                          className="text-[11px] font-semibold text-[#1EA8E7] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          Réinit.
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(selectedSub.id, u)}
                          className={`text-[11px] font-semibold cursor-pointer ${
                            u.actif ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {u.actif ? 'Bloquer' : 'Activer'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedSub.notes_support && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  Note interne : {selectedSub.notes_support}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= SOUS-ONGLET 2 : PAIEMENTS & MONÉTISATION ================= */}
      {subTab === 'paiements' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Journal des paiements abonnements */}
            <div className="lg:col-span-8 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="p-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Transactions d’abonnement (vos revenus SaaS)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Distinctes des opérations de change des bureaux (qui restent privées).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowManualPayModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Saisir paiement reçu
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-5">Référence / Date</th>
                      <th className="py-3 px-3">Abonné & formule</th>
                      <th className="py-3 px-3">Canal RDC</th>
                      <th className="py-3 px-3 text-right">Montant</th>
                      <th className="py-3 px-5 text-right">Statut / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payments.map((pay) => (
                      <tr key={pay.id}>
                        <td className="py-3 px-5 whitespace-nowrap">
                          <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {pay.reference}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono-tabular">{pay.date}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {pay.organisation}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {pay.plan} · {pay.cycle}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          <p>{pay.operateur}</p>
                          <p className="text-[11px] text-slate-400 font-mono-tabular">
                            {pay.numero_source}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {pay.montant_usd} USD
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {pay.statut === 'EN_ATTENTE' ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleValidatePayment(pay)}
                                className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              >
                                Valider
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectPayment(pay)}
                                className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                              >
                                Rejeter
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`font-semibold ${
                                pay.statut === 'VALIDE'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {pay.statut === 'VALIDE' ? 'Validé' : 'Échoué / Rejeté'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Répartition MRR + Journal d'audit admin */}
            <div className="lg:col-span-4 space-y-5">
              <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Répartition du MRR par formule
                </h3>
                <div className="space-y-3">
                  {revenueByPlan.map((r) => (
                    <div key={r.planId} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {r.nom} ({r.count} abonné{r.count > 1 ? 's' : ''})
                        </span>
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                          {r.mrr} USD · {r.share}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#1EA8E7] rounded-full transition-all"
                          style={{ width: `${r.share}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Audit des actions éditeur
                </h3>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {auditLog.map((a) => (
                    <li key={a.id} className="py-2 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {a.action}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {a.heure}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {a.cible} · {a.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= SOUS-ONGLET 3 : PROPOSITIONS DE SUIVI MVP ================= */}
      {subTab === 'mvp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 5 indicateurs clés d'un bon suivi MVP */}
          <div className="lg:col-span-7 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Les 5 indicateurs essentiels pour piloter votre MVP
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Plutôt que tout suivre, concentrez-vous chaque lundi sur ces 5 chiffres.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Indicateur</th>
                    <th className="py-3 px-3">Ce qu’il mesure</th>
                    <th className="py-3 px-3 text-right">Cible MVP</th>
                    <th className="py-3 px-5 text-right">Démo actuelle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[
                    ['Activation J1', 'Inscrits ayant créé leur 1er shop + 1re opération en 24h', '≥ 60%', '83%'],
                    ['Usage hebdo (WAU)', 'Shops actifs faisant au moins 10 opérations / semaine', '≥ 70%', '67%'],
                    ['Conversion 14 jours', 'Essais qui passent en abonnement payant après J14', '≥ 25%', `${conversionRate}%`],
                    ['Délai encaissement', 'Temps entre preuve Mobile Money et activation', '< 2 h', '42 min'],
                    ['Rétention M+2', 'Clients payants qui renouvellent le 2e mois', '≥ 85%', '90%'],
                  ].map(([kpi, desc, cible, actuel]) => (
                    <tr key={kpi}>
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {kpi}
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">{desc}</td>
                      <td className="py-3.5 px-3 text-right font-mono-tabular text-slate-500 whitespace-nowrap">
                        {cible}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-tabular font-bold text-[#1EA8E7] whitespace-nowrap">
                        {actuel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Séquence de relance 14j + Bonnes pratiques MVP */}
          <div className="lg:col-span-5 space-y-5">
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1EA8E7]" />
                Cadence de relance recommandée (Essai 14j)
              </h3>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {[
                  ['Jour 1', 'WhatsApp de bienvenue + aide à régler les taux du jour.'],
                  ['Jour 3', 'Vérifier qu’un caissier QR/PIN et un 1er reçu PDF ont été testés.'],
                  ['Jour 7', 'Envoyer le bilan de la semaine (nombre d’opérations traitées).'],
                  ['Jour 11 (J-3)', 'Rappel tarif + numéro M-Pesa / Airtel / Orange Money.'],
                  ['Jour 15', 'Passage en lecture seule (aucune donnée perdue, déblocage rapide).'],
                ].map(([jour, msg]) => (
                  <li key={jour} className="py-2 flex items-start gap-3">
                    <span className="font-mono-tabular font-bold text-[#1EA8E7] w-20 shrink-0">
                      {jour}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">{msg}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Checklist d’exploitation saine
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {[
                  'Commencer par validation Mobile Money manuelle (rapide et fiable) avant d’intégrer une API paiement.',
                  'Ne jamais accéder aux transactions clients privées des abonnés : consulter uniquement les compteurs agrégés.',
                  'Sauvegarde automatique quotidienne de la base + test de restauration mensuel.',
                  'Journaliser toute prolongation d’essai, suspension ou réinitialisation dans l’audit éditeur.',
                  'Offrir un canal WhatsApp Support unique pour recueillir les retours des 10 premiers bureaux pilotes.',
                ].map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Modale enregistrement paiement manuel (Mobile Money / Virement) */}
      {showManualPayModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowManualPayModal(false)}
        >
          <form
            onSubmit={handleManualPaymentSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Enregistrer un paiement reçu
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Abonné
              </label>
              <select
                value={manualPayForm.subscriberId}
                onChange={(e) =>
                  setManualPayForm({ ...manualPayForm, subscriberId: e.target.value })
                }
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {effectiveSubscribers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.organisation} ({s.ville})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Formule
                </label>
                <select
                  value={manualPayForm.plan}
                  onChange={(e) =>
                    setManualPayForm({
                      ...manualPayForm,
                      plan: e.target.value as SubscriptionPlan,
                    })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="ESSENTIEL">Essentiel</option>
                  <option value="PRO">Pro</option>
                  <option value="ENTREPRISE">Entreprise</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Période
                </label>
                <select
                  value={manualPayForm.cycle}
                  onChange={(e) =>
                    setManualPayForm({
                      ...manualPayForm,
                      cycle: e.target.value as 'mensuel' | 'annuel',
                    })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="mensuel">Mensuel (+30j)</option>
                  <option value="annuel">Annuel (+365j)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Canal
                </label>
                <select
                  value={manualPayForm.operateur}
                  onChange={(e) =>
                    setManualPayForm({
                      ...manualPayForm,
                      operateur: e.target.value as AdminPaymentTx['operateur'],
                    })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="M-Pesa">M-Pesa</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="Orange Money">Orange Money</option>
                  <option value="Virement">Virement bancaire</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Référence reçue
                </label>
                <input
                  type="text"
                  required
                  value={manualPayForm.reference}
                  onChange={(e) =>
                    setManualPayForm({ ...manualPayForm, reference: e.target.value })
                  }
                  className="w-full h-10 px-3 font-mono-tabular text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-500">Montant à valider</span>
              <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                {PLAN_PRICES[manualPayForm.plan][manualPayForm.cycle]} USD
              </span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowManualPayModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Valider & activer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
