import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Clock,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { SubscriptionPlan } from '../types/exchange';
import {
  FirstTimeSaasOnboardingSim,
  SAAS_PLANS,
  type FirstTimeSignupPayload,
} from './FirstTimeSaasOnboardingSim';
import {
  AdminSaasSimulation,
  type AdminSubscriber,
} from './AdminSaasSimulation';
import { ImplementationChecklistSim } from './ImplementationChecklistSim';
import type { BrandThemeId } from '../utils/brandTheme';
import { LogoStudioSim } from './LogoStudioSim';
import { MvpLandingShowcaseSim } from './MvpLandingShowcaseSim';
import { MessagingSimulation } from './MessagingSimulation';

interface OnboardingSimulationProps {
  onExit: () => void;
  brandTheme: BrandThemeId;
  onChangeBrandTheme: (theme: BrandThemeId) => void;
}

type OpticTab =
  | 'vitrine-mvp'
  | 'messagerie'
  | 'logos'
  | 'todolist'
  | 'optique-a'
  | 'optique-b'
  | 'optique-c'
  | 'admin-saas'
  | 'comparatif';
type DemoShopStatus = 'ESSAI' | 'ACTIF' | 'EXPIRE' | 'SUSPENDU';

interface OwnerZoneShop {
  id: string;
  nom: string;
  zone: string;
  ville: string;
  commune: string;
  responsable: string;
  taux_usd_cdf: string;
  taux_independant: boolean;
  employes: string[];
  operations_jour: number;
  volume_usd_jour: number;
  caisse_ouverte: boolean;
  actif: boolean;
}

interface SimulatedTenant {
  id: string;
  nom_shop: string;
  ville: string;
  proprietaire: string;
  email: string;
  telephone: string;
  plan: SubscriptionPlan;
  statut: DemoShopStatus;
  jours_restants: number;
  operations_demo: number;
  mode_paiement?: string;
}

const PLAN_OPTIONS: Array<{
  id: SubscriptionPlan;
  nom: string;
  prix: string;
  resume: string;
}> = [
  {
    id: 'ESSENTIEL',
    nom: 'Essentiel',
    prix: '29 USD / mois',
    resume: 'Guichet de change, taux, reçus PDF A5, accès QR/PIN et vitrine publique.',
  },
  {
    id: 'PRO',
    nom: 'Pro',
    prix: '59 USD / mois',
    resume: 'Lot 1 + KYC clients, Rapport Z PDF, billetage, extourne et Écran TV.',
  },
  {
    id: 'ENTREPRISE',
    nom: 'Entreprise',
    prix: '99 USD / mois',
    resume: 'Suite complète : Taux VIP, alertes LBC/FT, multi-agences, coffre et exports BCC.',
  },
];

const INITIAL_TENANTS: SimulatedTenant[] = [
  {
    id: 't-kin',
    nom_shop: 'Alliance Change Gombe SARL',
    ville: 'Kinshasa',
    proprietaire: 'David Kabasele',
    email: 'direction@alliancechange.cd',
    telephone: '+243 81 555 2040',
    plan: 'PRO',
    statut: 'ESSAI',
    jours_restants: 11,
    operations_demo: 34,
  },
  {
    id: 't-gom',
    nom_shop: 'Kivu Rapid Forex',
    ville: 'Goma',
    proprietaire: 'Grace Mwamba',
    email: 'g.mwamba@kivurapid.cd',
    telephone: '+243 99 201 7731',
    plan: 'ESSENTIEL',
    statut: 'ESSAI',
    jours_restants: 2,
    operations_demo: 18,
  },
  {
    id: 't-lub',
    nom_shop: 'Katanga Express Bureau',
    ville: 'Lubumbashi',
    proprietaire: 'Éric Muteba',
    email: 'e.muteba@katangaexpress.cd',
    telephone: '+243 82 908 4412',
    plan: 'ENTREPRISE',
    statut: 'ACTIF',
    jours_restants: 312,
    operations_demo: 146,
    mode_paiement: 'M-Pesa (Annuel)',
  },
];

const INITIAL_ZONE_SHOPS: OwnerZoneShop[] = [
  {
    id: 'z-gombe',
    nom: 'Horizon Change — Gombe',
    zone: 'Zone Ouest (Capitale)',
    ville: 'Kinshasa',
    commune: 'Gombe',
    responsable: 'I. Kalumuna',
    taux_usd_cdf: '2800.00',
    taux_independant: false,
    employes: ['I. Kalumuna (Admin)', 'K. Mutombo (Superviseur)', 'A. Mbuyi (Caissier)', 'J. Kabongo (Caissier)'],
    operations_jour: 42,
    volume_usd_jour: 18450,
    caisse_ouverte: true,
    actif: true,
  },
  {
    id: 'z-matonge',
    nom: 'Horizon Change — Matonge',
    zone: 'Zone Centre (Populaire)',
    ville: 'Kinshasa',
    commune: 'Kalamu',
    responsable: 'P. Lukusa',
    taux_usd_cdf: '2810.00',
    taux_independant: true,
    employes: ['P. Lukusa (Superviseur)', 'S. Kabila (Caissier)', 'M. Tshisekedi (Caissier)'],
    operations_jour: 27,
    volume_usd_jour: 9120,
    caisse_ouverte: true,
    actif: true,
  },
  {
    id: 'z-lub',
    nom: 'Horizon Change — Makutano',
    zone: 'Zone Sud (Katanga)',
    ville: 'Lubumbashi',
    commune: 'Lubumbashi',
    responsable: 'C. Mulenda',
    taux_usd_cdf: '2795.00',
    taux_independant: true,
    employes: ['C. Mulenda (Superviseur)', 'D. Kasongo (Caissier)'],
    operations_jour: 19,
    volume_usd_jour: 12300,
    caisse_ouverte: false,
    actif: true,
  },
];

const DEMO_LICENSE_KEY = 'CF-PRO-2026-RDC1';

export function OnboardingSimulation({
  onExit,
  brandTheme,
  onChangeBrandTheme,
}: OnboardingSimulationProps) {
  const [tab, setTab] = useState<OpticTab>('vitrine-mvp');
  const [syncedAdminSub, setSyncedAdminSub] = useState<AdminSubscriber | null>(null);

  // --- ÉTAT OPTIQUE A (Mono-Shop + Essai 14j) ---
  const [stepA, setStepA] = useState<1 | 2 | 3 | 'done'>(1);
  const [ownerForm, setOwnerForm] = useState({
    nom: 'Jean-Luc Ntumba',
    email: 'jl.ntumba@monshop.cd',
    telephone: '+243 81 334 9020',
    motDePasse: 'ChangeFlow2026!',
    nomShop: 'Horizon Change SARL',
    ville: 'Kinshasa',
    rccm: 'CD/KIN/RCCM/26-B-04120',
    plan: 'PRO' as SubscriptionPlan,
  });
  const [simDay, setSimDay] = useState(1); // 1..15
  const [activatedA, setActivatedA] = useState(false);
  const [licenseInput, setLicenseInput] = useState('');
  const [licenseFeedback, setLicenseFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );
  const [counterOpsA, setCounterOpsA] = useState(3);
  const [counterNoticeA, setCounterNoticeA] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );
  const [authPreviewMode, setAuthPreviewMode] = useState<'owner' | 'cashier'>('owner');

  const remainingDaysA = Math.max(0, 14 - (simDay - 1));
  const isExpiredA = !activatedA && remainingDaysA === 0;
  const isWarningA = !activatedA && remainingDaysA > 0 && remainingDaysA <= 3;

  const handleActivateLicenseA = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = licenseInput.trim().toUpperCase();
    if (cleaned === DEMO_LICENSE_KEY) {
      setActivatedA(true);
      setLicenseFeedback({
        type: 'ok',
        msg: 'Licence validée (simulation) : abonnement actif pour 12 mois, toutes les opérations sont débloquées.',
      });
    } else {
      setLicenseFeedback({
        type: 'err',
        msg: `Clé non reconnue en démonstration. Essayez « ${DEMO_LICENSE_KEY} ».`,
      });
    }
  };

  const handleSimulateExchangeA = () => {
    if (isExpiredA) {
      setCounterNoticeA({
        type: 'err',
        msg: "Action bloquée (Essai de 14 jours expiré) : lecture seule active. Vos données sont conservées jusqu'à l'activation d'une licence.",
      });
      return;
    }
    setCounterOpsA((prev) => prev + 1);
    setCounterNoticeA({
      type: 'ok',
      msg: 'Change simulé : 200,00 USD → 560 000,00 CDF enregistré (simulation mémoire uniquement).',
    });
  };

  const resetOptiqueA = () => {
    setStepA(1);
    setSimDay(1);
    setActivatedA(false);
    setLicenseInput('');
    setLicenseFeedback(null);
    setCounterOpsA(3);
    setCounterNoticeA(null);
  };

  // --- ÉTAT OPTIQUE B (SaaS Multi-Shops + Console Éditeur) ---
  const [subViewB, setSubViewB] = useState<'signup' | 'admin'>('admin');
  const [tenants, setTenants] = useState<SimulatedTenant[]>(INITIAL_TENANTS);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('t-kin');
  const [newTenantForm, setNewTenantForm] = useState({
    nom_shop: '',
    ville: 'Kinshasa',
    proprietaire: '',
    email: '',
    telephone: '+243 ',
    plan: 'PRO' as SubscriptionPlan,
  });
  const [paymentModal, setPaymentModal] = useState<SimulatedTenant | null>(null);
  const [paymentProvider, setPaymentProvider] = useState('M-Pesa');
  const [paymentDuration, setPaymentDuration] = useState<'30' | '365'>('30');
  const [toastB, setToastB] = useState<string | null>(null);

  const selectedTenant = tenants.find((t) => t.id === selectedTenantId) ?? tenants[0];

  const handleCreateTenantB = (e: FormEvent) => {
    e.preventDefault();
    const id = `t-${Date.now()}`;
    const created: SimulatedTenant = {
      id,
      nom_shop: newTenantForm.nom_shop.trim() || 'Nouveau Shop RDC',
      ville: newTenantForm.ville.trim() || 'Kinshasa',
      proprietaire: newTenantForm.proprietaire.trim() || 'Nouveau Propriétaire',
      email: newTenantForm.email.trim() || 'contact@shop.cd',
      telephone: newTenantForm.telephone.trim(),
      plan: newTenantForm.plan,
      statut: 'ESSAI',
      jours_restants: 14,
      operations_demo: 0,
    };
    setTenants((prev) => [created, ...prev]);
    setSelectedTenantId(id);
    setNewTenantForm({
      nom_shop: '',
      ville: 'Kinshasa',
      proprietaire: '',
      email: '',
      telephone: '+243 ',
      plan: 'PRO',
    });
    setToastB(
      `Espace isolé « ${created.nom_shop} » provisionné avec 14 jours d'essai gratuit.`
    );
    setSubViewB('admin');
  };

  const handleConfirmPaymentB = (e: FormEvent) => {
    e.preventDefault();
    if (!paymentModal) return;
    const days = Number(paymentDuration);
    const label = days === 365 ? 'Annuel' : 'Mensuel';
    setTenants((prev) =>
      prev.map((t) =>
        t.id === paymentModal.id
          ? {
              ...t,
              statut: 'ACTIF',
              jours_restants: days,
              mode_paiement: `${paymentProvider} (${label})`,
            }
          : t
      )
    );
    setToastB(
      `Paiement ${paymentProvider} validé pour « ${paymentModal.nom_shop} » (+${days} jours).`
    );
    setPaymentModal(null);
  };

  const handleToggleSuspendB = (tenant: SimulatedTenant) => {
    const next: DemoShopStatus =
      tenant.statut === 'SUSPENDU' ? (tenant.jours_restants > 14 ? 'ACTIF' : 'ESSAI') : 'SUSPENDU';
    setTenants((prev) => prev.map((t) => (t.id === tenant.id ? { ...t, statut: next } : t)));
    setToastB(
      next === 'SUSPENDU'
        ? `Boutique « ${tenant.nom_shop} » suspendue temporairement.`
        : `Boutique « ${tenant.nom_shop} » réactivée.`
    );
  };

  const handleChangePlanB = (tenantId: string, plan: SubscriptionPlan) => {
    setTenants((prev) => prev.map((t) => (t.id === tenantId ? { ...t, plan } : t)));
  };

  // --- ÉTAT OPTIQUE C (1 Seul Compte Abonné -> Plusieurs Shops Multi-Zones) ---
  const [subViewC, setSubViewC] = useState<'first-time' | 'workspace'>('first-time');
  const [orgAccountC, setOrgAccountC] = useState<{
    organisation: string;
    proprietaire: string;
    email: string;
    telephone: string;
    plan: SubscriptionPlan;
    billingCycle: 'mensuel' | 'annuel';
    simDay: number;
    activated: boolean;
    paymentLabel?: string;
    isFreshSignup: boolean;
  }>({
    organisation: 'Groupe Horizon Finance RDC',
    proprietaire: 'I. Kalumuna',
    email: 'direction@horizon-rdc.cd',
    telephone: '+243 81 334 9020',
    plan: 'ENTREPRISE',
    billingCycle: 'mensuel',
    simDay: 1,
    activated: false,
    isFreshSignup: false,
  });
  const [zoneShops, setZoneShops] = useState<OwnerZoneShop[]>(INITIAL_ZONE_SHOPS);
  const [activeZoneId, setActiveZoneId] = useState<string>('ALL');
  const [showAddZoneModal, setShowAddZoneModal] = useState(false);
  const [showUpgradeModalC, setShowUpgradeModalC] = useState(false);
  const [upgradeTargetPlanC, setUpgradeTargetPlanC] = useState<SubscriptionPlan>('PRO');
  const [upgradeProviderC, setUpgradeProviderC] = useState('M-Pesa');
  const [upgradeCycleC, setUpgradeCycleC] = useState<'mensuel' | 'annuel'>('mensuel');
  const [quotaNoticeC, setQuotaNoticeC] = useState<string | null>(null);
  const [newZoneForm, setNewZoneForm] = useState({
    nom: '',
    zone: 'Zone Est (Kivu)',
    ville: 'Goma',
    commune: 'Himbi',
    responsable: '',
    taux_usd_cdf: '2805.00',
    taux_independant: true,
  });
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpRole, setNewEmpRole] = useState('Caissier');
  const [toastC, setToastC] = useState<string | null>(null);

  const selectedPlanMetaC = SAAS_PLANS.find((p) => p.id === orgAccountC.plan) ?? SAAS_PLANS[2];
  const remainingDaysC = Math.max(0, 14 - (orgAccountC.simDay - 1));
  const isExpiredC = !orgAccountC.activated && remainingDaysC === 0;
  const isWarningC = !orgAccountC.activated && remainingDaysC > 0 && remainingDaysC <= 3;
  const isAtShopQuotaC =
    selectedPlanMetaC.maxShops !== null && zoneShops.length >= selectedPlanMetaC.maxShops;

  const selectedZoneShop =
    activeZoneId === 'ALL' ? null : zoneShops.find((s) => s.id === activeZoneId) ?? null;

  const totalOpsC = zoneShops.reduce((sum, s) => sum + s.operations_jour, 0);
  const totalVolC = zoneShops.reduce((sum, s) => sum + s.volume_usd_jour, 0);
  const totalEmpC = zoneShops.reduce((sum, s) => sum + s.employes.length, 0);
  const activeShopsCountC = zoneShops.filter((s) => s.actif).length;

  const handleCompleteFirstTimeC = (payload: FirstTimeSignupPayload) => {
    const firstId = `z-${Date.now()}`;
    setOrgAccountC({
      organisation: payload.organisation,
      proprietaire: payload.proprietaire,
      email: payload.email,
      telephone: payload.telephone,
      plan: payload.plan,
      billingCycle: payload.billingCycle,
      simDay: 1,
      activated: false,
      paymentLabel: undefined,
      isFreshSignup: true,
    });
    setZoneShops([
      {
        id: firstId,
        nom: payload.firstShop.nom,
        zone: payload.firstShop.zone,
        ville: payload.firstShop.ville,
        commune: payload.firstShop.commune,
        responsable: payload.proprietaire,
        taux_usd_cdf: payload.firstShop.taux_usd_cdf,
        taux_independant: false,
        employes: [`${payload.proprietaire} (Admin / Propriétaire)`],
        operations_jour: 0,
        volume_usd_jour: 0,
        caisse_ouverte: false,
        actif: true,
      },
    ]);
    setActiveZoneId('ALL');
    setSubViewC('workspace');
    setQuotaNoticeC(null);
    setSyncedAdminSub({
      id: `sub-new-${Date.now()}`,
      organisation: payload.organisation,
      proprietaire: payload.proprietaire,
      email: payload.email,
      telephone: payload.telephone,
      ville: payload.firstShop.ville,
      plan: payload.plan,
      cycle: payload.billingCycle,
      statut: 'ESSAI',
      jours_restants: 14,
      date_inscription: '19/12/2026',
      volume_ops_mois: 0,
      shops: [
        {
          id: firstId,
          nom: payload.firstShop.nom,
          ville: payload.firstShop.ville,
          actif: true,
          ops_mois: 0,
        },
      ],
      utilisateurs: [
        {
          id: `u-new-${Date.now()}`,
          nom: payload.proprietaire,
          role: 'PROPRIETAIRE',
          identifiant: payload.email,
          methode: 'Email / MdP',
          shop_nom: 'Tous les shops',
          derniere_connexion: 'À l’instant',
          actif: true,
        },
      ],
      notes_support: 'Nouveau compte créé via le parcours 1re visite dans cette simulation.',
    });
    setToastC(
      `Bienvenue ${payload.proprietaire} ! Votre espace « ${payload.organisation} » est prêt avec 14 jours d’essai gratuit et visible dans l’onglet Espace Admin (SaaS).`
    );
    const chosenMeta = SAAS_PLANS.find((p) => p.id === payload.plan);
    if (payload.openAddSecondShopAfter && chosenMeta?.maxShops !== 1) {
      setShowAddZoneModal(true);
    }
  };

  const handleLoadDemoNetworkC = () => {
    setOrgAccountC({
      organisation: 'Groupe Horizon Finance RDC',
      proprietaire: 'I. Kalumuna',
      email: 'direction@horizon-rdc.cd',
      telephone: '+243 81 334 9020',
      plan: 'ENTREPRISE',
      billingCycle: 'mensuel',
      simDay: 1,
      activated: false,
      paymentLabel: undefined,
      isFreshSignup: false,
    });
    setZoneShops(INITIAL_ZONE_SHOPS);
    setActiveZoneId('ALL');
    setSubViewC('workspace');
    setQuotaNoticeC(null);
    setToastC('Réseau de démonstration chargé (3 shops multi-zones).');
  };

  const handleOpenAddZoneShop = () => {
    if (isExpiredC) {
      setToastC(
        'Essai de 14 jours expiré : impossible d’ajouter un nouveau shop tant que l’abonnement n’est pas activé.'
      );
      return;
    }
    if (isAtShopQuotaC) {
      const nextPlan: SubscriptionPlan = orgAccountC.plan === 'ESSENTIEL' ? 'PRO' : 'ENTREPRISE';
      setUpgradeTargetPlanC(nextPlan);
      setUpgradeCycleC(orgAccountC.billingCycle);
      setQuotaNoticeC(
        `Votre formule ${selectedPlanMetaC.nom} inclut ${selectedPlanMetaC.quotaLabel}. Passez à ${
          nextPlan === 'PRO' ? 'Pro (jusqu’à 3 shops)' : 'Entreprise (illimité)'
        } pour créer une nouvelle zone.`
      );
      setShowUpgradeModalC(true);
      return;
    }
    setQuotaNoticeC(null);
    setShowAddZoneModal(true);
  };

  const handleConfirmUpgradeC = (e: FormEvent) => {
    e.preventDefault();
    const targetMeta = SAAS_PLANS.find((p) => p.id === upgradeTargetPlanC) ?? SAAS_PLANS[1];
    const price = upgradeCycleC === 'mensuel' ? targetMeta.prixMensuel : targetMeta.prixAnnuel;
    const cycleLabel = upgradeCycleC === 'mensuel' ? 'Mensuel' : 'Annuel';
    setOrgAccountC((prev) => ({
      ...prev,
      plan: upgradeTargetPlanC,
      billingCycle: upgradeCycleC,
      activated: true,
      paymentLabel: `${upgradeProviderC} · ${price} USD (${cycleLabel})`,
    }));
    setShowUpgradeModalC(false);
    setQuotaNoticeC(null);
    setToastC(
      `Abonnement ${targetMeta.nom} activé via ${upgradeProviderC} (${cycleLabel}). Tous vos shops (${zoneShops.length}) sont débloqués !`
    );
  };

  const handleAddZoneShop = (e: FormEvent) => {
    e.preventDefault();
    const id = `z-${Date.now()}`;
    const seatRate = zoneShops[0]?.taux_usd_cdf || '2800.00';
    const created: OwnerZoneShop = {
      id,
      nom: newZoneForm.nom.trim() || `${orgAccountC.organisation} — ${newZoneForm.ville}`,
      zone: newZoneForm.zone.trim() || 'Nouvelle Zone',
      ville: newZoneForm.ville.trim() || 'Kinshasa',
      commune: newZoneForm.commune.trim() || 'Centre',
      responsable: newZoneForm.responsable.trim() || 'À désigner',
      taux_usd_cdf: newZoneForm.taux_independant ? newZoneForm.taux_usd_cdf : seatRate,
      taux_independant: newZoneForm.taux_independant,
      employes: newZoneForm.responsable.trim()
        ? [`${newZoneForm.responsable.trim()} (Superviseur)`]
        : [`${orgAccountC.proprietaire} (Admin)`],
      operations_jour: 0,
      volume_usd_jour: 0,
      caisse_ouverte: false,
      actif: true,
    };
    setZoneShops((prev) => [...prev, created]);
    setActiveZoneId(id);
    setShowAddZoneModal(false);
    setNewZoneForm({
      nom: '',
      zone: 'Zone Est (Kivu)',
      ville: 'Goma',
      commune: 'Himbi',
      responsable: '',
      taux_usd_cdf: '2805.00',
      taux_independant: true,
    });
    setToastC(
      `Nouveau shop « ${created.nom} » créé sous votre compte unique (caisse et taux prêts).`
    );
  };

  const handleSimulateZoneTx = (shopId: string) => {
    if (isExpiredC) {
      setToastC(
        'Action bloquée : essai de 14 jours expiré (lecture seule sur tous les shops). Vos données sont conservées.'
      );
      return;
    }
    const target = zoneShops.find((s) => s.id === shopId);
    if (!target || !target.actif) return;
    setZoneShops((prev) =>
      prev.map((s) =>
        s.id === shopId
          ? {
              ...s,
              operations_jour: s.operations_jour + 1,
              volume_usd_jour: s.volume_usd_jour + 250,
              caisse_ouverte: true,
            }
          : s
      )
    );
    setToastC(
      `Change 250 USD simulé dans « ${target.nom} » au taux local ${target.taux_usd_cdf} CDF. Total consolidé mis à jour.`
    );
  };

  const handleToggleZoneActive = (shopId: string) => {
    setZoneShops((prev) =>
      prev.map((s) => (s.id === shopId ? { ...s, actif: !s.actif } : s))
    );
  };

  const handleToggleZoneRateMode = (shopId: string) => {
    const seatRate = zoneShops[0]?.taux_usd_cdf || '2800.00';
    setZoneShops((prev) =>
      prev.map((s) =>
        s.id === shopId
          ? {
              ...s,
              taux_independant: !s.taux_independant,
              taux_usd_cdf: !s.taux_independant ? s.taux_usd_cdf : seatRate,
            }
          : s
      )
    );
  };

  const handleUpdateZoneRate = (shopId: string, rate: string) => {
    setZoneShops((prev) =>
      prev.map((s) => (s.id === shopId ? { ...s, taux_usd_cdf: rate } : s))
    );
  };

  const handleAddEmployeeToZone = (e: FormEvent, shopId: string) => {
    e.preventDefault();
    if (isExpiredC) {
      setToastC('Action bloquée : essai expiré. Activez l’abonnement pour ajouter du personnel.');
      return;
    }
    const cleaned = newEmpName.trim();
    if (!cleaned) return;
    setZoneShops((prev) =>
      prev.map((s) =>
        s.id === shopId ? { ...s, employes: [...s.employes, `${cleaned} (${newEmpRole})`] } : s
      )
    );
    setNewEmpName('');
    setToastC(`Collaborateur « ${cleaned} » affecté uniquement à ce shop (avec clé QR à générer).`);
  };

  return (
    <div className="min-h-screen bg-[#F9F9F9] dark:bg-[#14171D] text-[#4E4E4E] dark:text-slate-200 flex flex-col">
      {/* Top Bar Simulation (3 zones) */}
      <header className="h-16 bg-white dark:bg-[#191D24] border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6 shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          ChangeFlow
        </span>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('vitrine-mvp')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'vitrine-mvp'
                ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Vitrine MVP
          </button>
          <button
            type="button"
            onClick={() => setTab('messagerie')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'messagerie'
                ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            WhatsApp & Email
          </button>
          <button
            type="button"
            onClick={() => setTab('logos')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'logos'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Thèmes & Aperçus
          </button>
          <button
            type="button"
            onClick={() => setTab('todolist')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'todolist'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            TodoList & Choix
          </button>
          <button
            type="button"
            onClick={() => setTab('optique-a')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'optique-a'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Optique A
          </button>
          <button
            type="button"
            onClick={() => setTab('optique-b')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'optique-b'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Optique B
          </button>
          <button
            type="button"
            onClick={() => setTab('optique-c')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'optique-c'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Optique C
          </button>
          <button
            type="button"
            onClick={() => setTab('admin-saas')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'admin-saas'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Admin SaaS
          </button>
          <button
            type="button"
            onClick={() => setTab('comparatif')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'comparatif'
                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Comparatif
          </button>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quitter la simulation
        </button>
      </header>

      {/* Bandeau d'isolation */}
      <div className="bg-[#EBF6FD] dark:bg-sky-950/35 border-b border-sky-200/70 dark:border-sky-900/50 px-4 sm:px-6 lg:px-8 py-2.5 text-center text-xs text-sky-900 dark:text-sky-200">
        Simulation interactive isolée · Aucune donnée réelle, aucun compte et aucune table de
        l'application principale ne sont modifiés.
      </div>

      <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ================= VITRINE MVP ================= */}
        {tab === 'vitrine-mvp' && <MvpLandingShowcaseSim />}

        {/* ================= MESSAGERIE WHATSAPP & EMAIL ================= */}
        {tab === 'messagerie' && <MessagingSimulation />}

        {/* ================= THÈMES & APERÇUS ================= */}
        {tab === 'logos' && (
          <LogoStudioSim activeTheme={brandTheme} onApplyTheme={onChangeBrandTheme} />
        )}

        {/* ================= OPTIQUE A ================= */}
        {tab === 'optique-a' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Optique A : Inscription Propriétaire & Essai 14 jours
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  Testez le parcours d'une installation dédiée à un seul bureau de change :
                  assistant d'enregistrement en 3 étapes, puis test du verrouillage après 14 jours
                  et déblocage par clé de licence.
                </p>
              </div>
              {stepA === 'done' && (
                <button
                  type="button"
                  onClick={resetOptiqueA}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Recommencer l'inscription
                </button>
              )}
            </div>

            {stepA !== 'done' ? (
              <div className="max-w-2xl mx-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-6 py-5 bg-gradient-to-r from-[#1EA8E7] to-[#1662D4] text-white">
                  <p className="text-xs text-white/85">
                    Première ouverture · Étape {stepA} sur 3
                  </p>
                  <h2 className="font-display text-lg font-bold mt-0.5">
                    {stepA === 1
                      ? '1. Créer le compte abonné (Propriétaire)'
                      : stepA === 2
                      ? '2. Identifier votre bureau de change'
                      : '3. Choisir la formule & démarrer les 14 jours'}
                  </h2>
                </div>

                {/* Indicateur d'étapes sobre */}
                <div className="px-6 pt-5 flex items-center gap-3 text-xs font-medium">
                  {[
                    { n: 1, label: 'Compte' },
                    { n: 2, label: 'Shop RDC' },
                    { n: 3, label: 'Essai 14j' },
                  ].map((s, idx) => (
                    <div key={s.n} className="flex items-center gap-3 flex-1">
                      <span
                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center font-mono-tabular text-[11px] font-bold shrink-0 ${
                          stepA >= s.n
                            ? 'bg-[#1EA8E7] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {stepA > s.n ? <Check className="w-3.5 h-3.5" /> : s.n}
                      </span>
                      <span
                        className={
                          stepA >= s.n
                            ? 'text-slate-900 dark:text-white font-semibold'
                            : 'text-slate-400'
                        }
                      >
                        {s.label}
                      </span>
                      {idx < 2 && (
                        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                      )}
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (stepA === 1) setStepA(2);
                    else if (stepA === 2) setStepA(3);
                    else setStepA('done');
                  }}
                  className="p-6 space-y-4"
                >
                  {stepA === 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Nom complet du propriétaire / abonné *
                        </label>
                        <input
                          type="text"
                          required
                          value={ownerForm.nom}
                          onChange={(e) => setOwnerForm({ ...ownerForm, nom: e.target.value })}
                          className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Email de connexion *
                        </label>
                        <input
                          type="email"
                          required
                          value={ownerForm.email}
                          onChange={(e) => setOwnerForm({ ...ownerForm, email: e.target.value })}
                          className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Téléphone (WhatsApp) *
                        </label>
                        <input
                          type="text"
                          required
                          value={ownerForm.telephone}
                          onChange={(e) =>
                            setOwnerForm({ ...ownerForm, telephone: e.target.value })
                          }
                          className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Mot de passe propriétaire *
                        </label>
                        <input
                          type="password"
                          required
                          value={ownerForm.motDePasse}
                          onChange={(e) =>
                            setOwnerForm({ ...ownerForm, motDePasse: e.target.value })
                          }
                          className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  {stepA === 2 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Nom commercial du bureau de change *
                        </label>
                        <input
                          type="text"
                          required
                          value={ownerForm.nomShop}
                          onChange={(e) => setOwnerForm({ ...ownerForm, nomShop: e.target.value })}
                          className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Ville principale (RDC) *
                        </label>
                        <input
                          type="text"
                          required
                          value={ownerForm.ville}
                          onChange={(e) => setOwnerForm({ ...ownerForm, ville: e.target.value })}
                          className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          RCCM (optionnel au démarrage)
                        </label>
                        <input
                          type="text"
                          value={ownerForm.rccm}
                          onChange={(e) => setOwnerForm({ ...ownerForm, rccm: e.target.value })}
                          className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  {stepA === 3 && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {PLAN_OPTIONS.map((p) => {
                          const selected = ownerForm.plan === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setOwnerForm({ ...ownerForm, plan: p.id })}
                              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                                selected
                                  ? 'border-[#1EA8E7] bg-[#EBF6FD]/60 dark:bg-sky-950/35'
                                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                              }`}
                            >
                              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                                {p.nom}
                              </p>
                              <p className="font-mono-tabular text-xs font-semibold text-[#1EA8E7] mt-0.5">
                                {p.prix}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                                {p.resume}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 rounded-xl p-3.5">
                        L'essai gratuit démarre immédiatement pour <strong>14 jours exacts</strong>{' '}
                        (sans carte bancaire). Au 15e jour sans clé de licence, vos données restent
                        consultables mais les nouvelles opérations sont suspendues.
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    {stepA > 1 ? (
                      <button
                        type="button"
                        onClick={() => setStepA((prev) => (prev === 3 ? 2 : 1))}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Précédent
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                    >
                      {stepA === 3 ? "Créer mon compte & démarrer l'essai 14j" : 'Continuer'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* Aperçu post-inscription Optique A */
              <div className="space-y-6">
                {/* Simulateur du temps écoulé */}
                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-[#1EA8E7] shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Simulateur d'échéance (Essai strict 14 jours)
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Cliquez sur un jour pour voir comment l'application réagit pour{' '}
                        {ownerForm.nomShop}.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                    {[
                      { day: 1, label: 'Jour 1 (14j)' },
                      { day: 7, label: 'Jour 7 (8j)' },
                      { day: 12, label: 'Jour 12 (J-3)' },
                      { day: 15, label: 'Jour 15 (Expiré)' },
                    ].map((btn) => (
                      <button
                        key={btn.day}
                        type="button"
                        onClick={() => {
                          setSimDay(btn.day);
                          setCounterNoticeA(null);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          simDay === btn.day
                            ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bandeau statut abonnement */}
                <div
                  className={`rounded-2xl border px-5 py-4 flex flex-wrap items-center justify-between gap-4 ${
                    activatedA
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                      : isExpiredA
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/35 text-rose-800 dark:text-rose-300'
                      : isWarningA
                      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E222A] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {activatedA ? (
                      <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : isExpiredA ? (
                      <Lock className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-sm font-bold">
                        {activatedA
                          ? `Abonnement ${ownerForm.plan} actif — Licence validée (12 mois)`
                          : isExpiredA
                          ? `Essai de 14 jours expiré — Mode lecture seule actif`
                          : isWarningA
                          ? `Attention : plus que ${remainingDaysA} jour(s) d'essai restant(s)`
                          : `Essai gratuit actif · ${remainingDaysA} jour(s) restant(s) sur 14`}
                      </p>
                      <p className="text-xs opacity-90 mt-0.5">
                        {ownerForm.nomShop} · {ownerForm.ville} · Propriétaire : {ownerForm.nom} (
                        {ownerForm.email})
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold">
                    {activatedA ? 'ACTIF' : `J${simDay} / 14`}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Aperçu Écran de connexion (Propriétaire vs Caissier) */}
                  <div className="lg:col-span-5 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Futur écran de connexion
                    </h3>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setAuthPreviewMode('owner')}
                        className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                          authPreviewMode === 'owner'
                            ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7]'
                            : 'text-slate-500'
                        }`}
                      >
                        Propriétaire (Email)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthPreviewMode('cashier')}
                        className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                          authPreviewMode === 'cashier'
                            ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7]'
                            : 'text-slate-500'
                        }`}
                      >
                        Caissier (QR / PIN)
                      </button>
                    </div>

                    {authPreviewMode === 'owner' ? (
                      <div className="space-y-3 text-xs pt-1">
                        <div>
                          <p className="text-slate-500 mb-1">Email du propriétaire</p>
                          <div className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center text-slate-800 dark:text-slate-200 bg-slate-50/60 dark:bg-slate-900/50">
                            {ownerForm.email}
                          </div>
                        </div>
                        <div>
                          <p className="text-slate-500 mb-1">Mot de passe</p>
                          <div className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center font-mono-tabular text-slate-500 bg-slate-50/60 dark:bg-slate-900/50">
                            ••••••••••••
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Le propriétaire garde un accès complet à son abonnement et aux employés.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs pt-1 text-slate-600 dark:text-slate-300">
                        <p>
                          Inchangé pour vos équipes : les caissiers continuent avec leur{' '}
                          <strong>Clé QR de première connexion</strong> puis leur{' '}
                          <strong>code PIN personnel</strong>.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Test Blocage Métier + Déblocage par Clé de Licence */}
                  <div className="lg:col-span-7 space-y-6">
                    <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            Test du guichet sous contrainte d'essai
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Opérations enregistrées dans ce test :{' '}
                            <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                              {counterOpsA}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleSimulateExchangeA}
                          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            isExpiredA
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              : 'bg-[#1EA8E7] hover:bg-[#1793CE] text-white'
                          }`}
                        >
                          Simuler change 200 USD → CDF
                        </button>
                      </div>
                      {counterNoticeA && (
                        <p
                          className={`text-xs font-medium ${
                            counterNoticeA.type === 'ok'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {counterNoticeA.msg}
                        </p>
                      )}
                    </div>

                    <form
                      onSubmit={handleActivateLicenseA}
                      className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-[#1EA8E7]" />
                          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            Activation par clé de licence (après paiement)
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLicenseInput(DEMO_LICENSE_KEY)}
                          className="text-[11px] font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                        >
                          Remplir clé test
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={licenseInput}
                          onChange={(e) => setLicenseInput(e.target.value)}
                          placeholder="CF-PRO-2026-RDC1"
                          className="flex-1 min-w-[200px] h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white uppercase"
                        />
                        <button
                          type="submit"
                          className="h-10 px-5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                        >
                          Activer la licence
                        </button>
                      </div>
                      {licenseFeedback && (
                        <p
                          className={`text-xs font-medium ${
                            licenseFeedback.type === 'ok'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {licenseFeedback.msg}
                        </p>
                      )}
                    </form>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= OPTIQUE B ================= */}
        {tab === 'optique-b' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Optique B : Plateforme SaaS Multi-Shops & Console Éditeur
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  Visualisez comment plusieurs bureaux indépendants s'inscrivent librement avec 14
                  jours d'essai, isolés les uns des autres, et comment vous pilotez leurs
                  abonnements et paiements Mobile Money.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSubViewB('admin')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                    subViewB === 'admin'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Console Éditeur
                </button>
                <button
                  type="button"
                  onClick={() => setSubViewB('signup')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                    subViewB === 'signup'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Inscription libre client
                </button>
              </div>
            </div>

            {toastB && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center justify-between gap-2">
                <span>{toastB}</span>
                <button
                  type="button"
                  onClick={() => setToastB(null)}
                  className="text-emerald-800 dark:text-emerald-300 font-semibold cursor-pointer"
                >
                  OK
                </button>
              </div>
            )}

            {subViewB === 'signup' ? (
              <form
                onSubmit={handleCreateTenantB}
                className="max-w-xl mx-auto acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Parcours public : Créer mon bureau de change
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Chaque inscription crée un espace privé cloisonné avec 14 jours d'essai.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nom du bureau de change *
                    </label>
                    <input
                      type="text"
                      required
                      value={newTenantForm.nom_shop}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, nom_shop: e.target.value })
                      }
                      placeholder="Ex: Bukavu Gold Exchange"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Ville *
                    </label>
                    <input
                      type="text"
                      required
                      value={newTenantForm.ville}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, ville: e.target.value })
                      }
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Formule souhaitée
                    </label>
                    <select
                      value={newTenantForm.plan}
                      onChange={(e) =>
                        setNewTenantForm({
                          ...newTenantForm,
                          plan: e.target.value as SubscriptionPlan,
                        })
                      }
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      {PLAN_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nom} ({p.prix})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nom du propriétaire *
                    </label>
                    <input
                      type="text"
                      required
                      value={newTenantForm.proprietaire}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, proprietaire: e.target.value })
                      }
                      placeholder="Ex: Nadine Balole"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email propriétaire *
                    </label>
                    <input
                      type="email"
                      required
                      value={newTenantForm.email}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, email: e.target.value })
                      }
                      placeholder="direction@monshop.cd"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full h-10 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
                >
                  Créer mon espace isolé (Essai 14 jours)
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                {/* KPI Éditeur */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Bureaux inscrits', value: String(tenants.length) },
                    {
                      label: 'En essai 14j',
                      value: String(tenants.filter((t) => t.statut === 'ESSAI').length),
                    },
                    {
                      label: 'Abonnés payants',
                      value: String(tenants.filter((t) => t.statut === 'ACTIF').length),
                    },
                    {
                      label: 'À relancer (≤ 3j)',
                      value: String(
                        tenants.filter((t) => t.statut === 'ESSAI' && t.jours_restants <= 3).length
                      ),
                    },
                  ].map((k) => (
                    <div
                      key={k.label}
                      className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                      <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
                        {k.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Table des shops abonnés */}
                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Boutiques clientes (Console Super-Admin simulée)
                    </h2>
                    <span className="text-xs text-slate-500">
                      Cloisonnement strict : chaque boutique ne voit que ses données
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-6">Shop / Ville</th>
                          <th className="py-3 px-4">Propriétaire</th>
                          <th className="py-3 px-4">Formule</th>
                          <th className="py-3 px-4">Statut / Restant</th>
                          <th className="py-3 px-6 text-right">Actions Éditeur</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {tenants.map((t) => (
                          <tr
                            key={t.id}
                            onClick={() => setSelectedTenantId(t.id)}
                            className={`cursor-pointer transition-colors ${
                              selectedTenant?.id === t.id
                                ? 'bg-[#EBF6FD]/40 dark:bg-sky-950/20'
                                : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                            }`}
                          >
                            <td className="py-3.5 px-6">
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {t.nom_shop}
                              </p>
                              <p className="text-[11px] text-slate-500">{t.ville}</p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                              {t.proprietaire}
                              <span className="block text-[11px] text-slate-400">{t.email}</span>
                            </td>
                            <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={t.plan}
                                onChange={(e) =>
                                  handleChangePlanB(t.id, e.target.value as SubscriptionPlan)
                                }
                                className="h-8 px-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                              >
                                <option value="ESSENTIEL">ESSENTIEL</option>
                                <option value="PRO">PRO</option>
                                <option value="ENTREPRISE">ENTREPRISE</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  t.statut === 'ACTIF'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : t.statut === 'SUSPENDU'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : t.jours_restants <= 3
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-[#1EA8E7]'
                                }`}
                              >
                                {t.statut === 'ESSAI'
                                  ? `Essai · J-${t.jours_restants}`
                                  : t.statut === 'ACTIF'
                                  ? `Actif · ${t.jours_restants}j`
                                  : 'Suspendu'}
                              </span>
                              {t.mode_paiement && (
                                <span className="block text-[11px] text-slate-400">
                                  {t.mode_paiement}
                                </span>
                              )}
                            </td>
                            <td
                              className="py-3.5 px-6 text-right whitespace-nowrap space-x-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => setPaymentModal(t)}
                                className="text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                              >
                                Valider paiement
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSuspendB(t)}
                                className="text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                              >
                                {t.statut === 'SUSPENDU' ? 'Réactiver' : 'Suspendre'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Aperçu de l'espace isolé sélectionné */}
                {selectedTenant && (
                  <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Building2 className="w-5 h-5 text-[#1EA8E7] shrink-0" />
                      <div className="text-xs">
                        <p className="font-bold text-slate-900 dark:text-white">
                          Espace isolé inspecté : {selectedTenant.nom_shop}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                          Formule {selectedTenant.plan} ·{' '}
                          <span className="font-mono-tabular">
                            {selectedTenant.operations_demo}
                          </span>{' '}
                          opération(s) propres à cette boutique uniquement.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= OPTIQUE C ================= */}
        {tab === 'optique-c' && (
          <div className="space-y-6">
            {/* En-tête + bascule 1re visite SaaS / Mon espace multi-shops */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Optique C : Un seul compte Abonné, plusieurs Shops par zone
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  {subViewC === 'first-time'
                    ? 'Testez l’arrivée complète d’un nouvel abonné SaaS : page d’accueil, choix de formule avec quota de shops, vérification OTP, création du 1er shop et essai strict de 14 jours.'
                    : `Connecté en tant que ${orgAccountC.proprietaire} (${orgAccountC.organisation} · ${orgAccountC.email}). Pilotez vos zones, quotas et échéance d’essai depuis un seul espace.`}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setSubViewC('first-time')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    subViewC === 'first-time'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  1re visite · S’abonner
                </button>
                <button
                  type="button"
                  onClick={() => setSubViewC('workspace')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    subViewC === 'workspace'
                      ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Mon espace ({zoneShops.length})
                </button>
              </div>
            </div>

            {subViewC === 'first-time' ? (
              <FirstTimeSaasOnboardingSim
                onComplete={handleCompleteFirstTimeC}
                onAlreadyHaveAccount={handleLoadDemoNetworkC}
              />
            ) : (
              <div className="space-y-6">
                {toastC && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center justify-between gap-2">
                    <span>{toastC}</span>
                    <button
                      type="button"
                      onClick={() => setToastC(null)}
                      className="font-semibold cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                )}

                {/* Bandeau d'abonnement & simulateur d'échéance 14 jours */}
                <div
                  className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
                    orgAccountC.activated
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : isExpiredC
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                      : isWarningC
                      ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                      : 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-[#1E222A] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {orgAccountC.activated ? (
                      <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    ) : isExpiredC ? (
                      <Lock className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    ) : (
                      <Clock className="w-5 h-5 shrink-0 mt-0.5 text-[#1EA8E7]" />
                    )}
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold text-sm">
                        {orgAccountC.activated
                          ? `Abonnement ${selectedPlanMetaC.nom} actif (${orgAccountC.paymentLabel})`
                          : isExpiredC
                          ? `Essai de 14 jours expiré — Lecture seule sur vos ${zoneShops.length} shop(s)`
                          : isWarningC
                          ? `Rappel essai : plus que ${remainingDaysC} jour(s) restant(s)`
                          : `Essai gratuit actif · ${remainingDaysC} jour(s) restant(s) sur 14`}
                      </p>
                      <p className="opacity-85">
                        Formule {selectedPlanMetaC.nom} · Quota :{' '}
                        <span className="font-mono-tabular font-semibold">
                          {zoneShops.length} /{' '}
                          {selectedPlanMetaC.maxShops === null
                            ? 'illimité'
                            : selectedPlanMetaC.maxShops}
                        </span>{' '}
                        shop(s) · {orgAccountC.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!orgAccountC.activated && (
                      <div className="flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800 rounded-lg">
                        {[
                          { day: 1, label: 'J1 (14j)' },
                          { day: 12, label: 'J12 (J-3)' },
                          { day: 15, label: 'J15 (Expiré)' },
                        ].map((b) => (
                          <button
                            key={b.day}
                            type="button"
                            onClick={() =>
                              setOrgAccountC((prev) => ({ ...prev, simDay: b.day }))
                            }
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                              orgAccountC.simDay === b.day
                                ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeTargetPlanC(orgAccountC.plan);
                        setUpgradeCycleC(orgAccountC.billingCycle);
                        setQuotaNoticeC(null);
                        setShowUpgradeModalC(true);
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {orgAccountC.activated
                        ? 'Changer de formule'
                        : 'Activer par Mobile Money'}
                    </button>
                    {orgAccountC.isFreshSignup && (
                      <button
                        type="button"
                        onClick={handleLoadDemoNetworkC}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E222A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Voir démo 3 shops
                      </button>
                    )}
                  </div>
                </div>

                {/* Sélecteur de contexte + Bouton créer un shop */}
                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs">
                    <p className="text-slate-500 dark:text-slate-400">
                      {orgAccountC.organisation} · Compte unique multi-zones
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      Contexte affiché :{' '}
                      <span className="text-[#1EA8E7]">
                        {selectedZoneShop
                          ? `${selectedZoneShop.nom} (${selectedZoneShop.ville})`
                          : `Vue Consolidée (${zoneShops.length} shop${zoneShops.length > 1 ? 's' : ''})`}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={activeZoneId}
                      onChange={(e) => setActiveZoneId(e.target.value)}
                      className="h-9 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      <option value="ALL">Tous mes shops (Vue consolidée)</option>
                      {zoneShops.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nom} · {s.ville} ({s.actif ? 'Actif' : 'Pause'})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleOpenAddZoneShop}
                      className={`inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                        isExpiredC
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          : 'bg-[#1EA8E7] hover:bg-[#1793CE] text-white'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Créer un nouveau shop
                    </button>
                  </div>
                </div>

            {activeZoneId === 'ALL' ? (
              <div className="space-y-6">
                {/* KPI consolidés sur tout le réseau du propriétaire */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'Shops actifs / créés',
                      value: `${activeShopsCountC} / ${zoneShops.length}`,
                    },
                    { label: 'Opérations jour (total)', value: String(totalOpsC) },
                    {
                      label: 'Volume consolidé (USD)',
                      value: `${new Intl.NumberFormat('fr-FR').format(totalVolC)} USD`,
                    },
                    { label: 'Collaborateurs affectés', value: String(totalEmpC) },
                  ].map((k) => (
                    <div
                      key={k.label}
                      className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
                      <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
                        {k.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Grille des shops par zone */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {zoneShops.map((s) => (
                    <div
                      key={s.id}
                      className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {s.zone} · {s.ville}
                            </p>
                            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                              {s.nom}
                            </h2>
                          </div>
                          <span
                            className={`text-xs font-semibold whitespace-nowrap ${
                              s.actif
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {s.actif ? 'Actif' : 'En pause'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                          <div>
                            <p className="text-slate-500 dark:text-slate-400">Taux USD → CDF</p>
                            <p className="font-mono-tabular font-bold text-[#1EA8E7]">
                              {s.taux_usd_cdf}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 dark:text-slate-400">Volume jour</p>
                            <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                              {new Intl.NumberFormat('fr-FR').format(s.volume_usd_jour)} USD
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 dark:text-slate-400">Opérations</p>
                            <p className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                              {s.operations_jour} op.
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 dark:text-slate-400">Équipe locale</p>
                            <p className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                              {s.employes.length} agent(s)
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          Resp. {s.responsable}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveZoneId(s.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Ouvrir ce shop
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : selectedZoneShop ? (
              /* Vue dédiée à UN SEUL shop sélectionné */
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveZoneId('ALL')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Revenir à la vue consolidée de tous mes shops
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleZoneActive(selectedZoneShop.id)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {selectedZoneShop.actif ? 'Mettre ce shop en pause' : 'Réactiver ce shop'}
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Colonne gauche : Opérations & Taux local */}
                  <div className="lg:col-span-7 space-y-5">
                    <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {selectedZoneShop.zone} · {selectedZoneShop.ville} (
                            {selectedZoneShop.commune})
                          </p>
                          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                            {selectedZoneShop.nom}
                          </h2>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            selectedZoneShop.actif
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {selectedZoneShop.actif ? 'Ouvert & indépendant' : 'Suspendu'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <div>
                          <p className="text-slate-500">Opérations jour</p>
                          <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                            {selectedZoneShop.operations_jour}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Volume jour</p>
                          <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                            {new Intl.NumberFormat('fr-FR').format(
                              selectedZoneShop.volume_usd_jour
                            )}{' '}
                            USD
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Caisse</p>
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1">
                            {selectedZoneShop.caisse_ouverte ? 'Ouverte' : 'Fermée'}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Toute opération ici reste rattachée à <strong>{selectedZoneShop.nom}</strong>{' '}
                          et remonte dans votre total consolidé.
                        </p>
                        <button
                          type="button"
                          disabled={!selectedZoneShop.actif}
                          onClick={() => handleSimulateZoneTx(selectedZoneShop.id)}
                          className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50 ${
                            isExpiredC
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              : 'bg-[#1EA8E7] hover:bg-[#1793CE] text-white'
                          }`}
                        >
                          {isExpiredC ? 'Bloqué (essai expiré)' : 'Simuler change 250 USD ici'}
                        </button>
                      </div>
                    </div>

                    {/* Règle de taux propre à la zone */}
                    <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          Politique de taux pour cette zone
                        </h3>
                        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedZoneShop.taux_independant}
                            onChange={() => handleToggleZoneRateMode(selectedZoneShop.id)}
                          />
                          Taux propre à la zone
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-slate-500 dark:text-slate-400">
                          1 USD → CDF :
                        </span>
                        <input
                          type="number"
                          step="1"
                          disabled={!selectedZoneShop.taux_independant}
                          value={selectedZoneShop.taux_usd_cdf}
                          onChange={(e) =>
                            handleUpdateZoneRate(selectedZoneShop.id, e.target.value)
                          }
                          className="w-32 h-9 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white disabled:opacity-60"
                        />
                        <span className="text-slate-400">
                          {selectedZoneShop.taux_independant
                            ? 'Personnalisé pour cette zone'
                            : `Synchronisé sur le taux du siège (${zoneShops[0]?.taux_usd_cdf || '2800.00'})`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Colonne droite : Équipe affectée à ce shop */}
                  <div className="lg:col-span-5 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Équipe locale affectée ({selectedZoneShop.employes.length})
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Chaque agent ne voit que le guichet de {selectedZoneShop.nom}.
                      </p>
                    </div>

                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {selectedZoneShop.employes.map((emp, idx) => (
                        <li
                          key={`${emp}-${idx}`}
                          className="py-2.5 flex items-center justify-between text-slate-700 dark:text-slate-200"
                        >
                          <span>{emp}</span>
                          <span className="text-[11px] text-slate-400">QR / PIN</span>
                        </li>
                      ))}
                    </ul>

                    <form
                      onSubmit={(e) => handleAddEmployeeToZone(e, selectedZoneShop.id)}
                      className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
                    >
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Affecter un agent à ce shop
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newEmpName}
                          onChange={(e) => setNewEmpName(e.target.value)}
                          placeholder="Nom de l'agent..."
                          className="flex-1 h-9 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                        <select
                          value={newEmpRole}
                          onChange={(e) => setNewEmpRole(e.target.value)}
                          className="h-9 px-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                        >
                          <option value="Caissier">Caissier</option>
                          <option value="Superviseur">Superviseur</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="w-full h-9 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Ajouter à {selectedZoneShop.commune || selectedZoneShop.ville}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            ) : null}
              </div>
            )}
          </div>
        )}

        {/* ================= TODOLIST & DECISIONS ================= */}
        {tab === 'todolist' && <ImplementationChecklistSim />}

        {/* ================= ESPACE ADMIN SAAS ================= */}
        {tab === 'admin-saas' && (
          <AdminSaasSimulation syncedSubscriber={syncedAdminSub} />
        )}

        {/* ================= COMPARATIF ================= */}
        {tab === 'comparatif' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Comparatif décisionnel : Optiques A, B et C
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Choisissez l'architecture qui correspond le mieux à votre réseau et votre modèle
                commercial.
              </p>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300">
                      <th className="py-3.5 px-5">Critère</th>
                      <th className="py-3.5 px-5">Optique A · Mono-Shop</th>
                      <th className="py-3.5 px-5">Optique B · SaaS Clients</th>
                      <th className="py-3.5 px-5 text-[#1EA8E7]">
                        Optique C · 1 Compte / Multi-Shops
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {[
                      [
                        'Cible idéale',
                        '1 seul bureau indépendant',
                        'Vendre l’app à d’autres propriétaires',
                        'Vous (ou un groupe) avec plusieurs shops dans différentes zones',
                      ],
                      [
                        'Connexion',
                        '1 login propriétaire + QR/PIN équipe',
                        '1 login par client abonné séparé',
                        '1 seul login propriétaire + sélecteur de shop + QR/PIN par zone',
                      ],
                      [
                        'Vue consolidée',
                        'Non nécessaire',
                        'Console Éditeur globale (abonnements)',
                        'Oui : chiffre d’affaires & opérations de tous vos shops réunis',
                      ],
                      [
                        'Taux & Caisses',
                        '1 caisse / 1 grille de taux',
                        'Séparés par client',
                        'Indépendants par zone (ou hérités du siège au choix)',
                      ],
                      [
                        'Abonnement / Essai 14j',
                        '1 essai 14j par installation',
                        '1 essai 14j par boutique inscrite',
                        '1 seul abonnement global (quota de shops configuré)',
                      ],
                    ].map(([critere, optA, optB, optC]) => (
                      <tr key={critere}>
                        <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {critere}
                        </td>
                        <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">{optA}</td>
                        <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">{optB}</td>
                        <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-white">
                          {optC}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modale ajout d'un nouveau shop dans une zone (Optique C) */}
      {showAddZoneModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowAddZoneModal(false)}
        >
          <form
            onSubmit={handleAddZoneShop}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Créer un nouveau shop dans mon espace
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ce bureau sera rattaché à votre compte unique ({orgAccountC.email}) avec sa propre
              caisse et son équipe.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nom du shop *
              </label>
              <input
                type="text"
                required
                value={newZoneForm.nom}
                onChange={(e) => setNewZoneForm({ ...newZoneForm, nom: e.target.value })}
                placeholder="Ex: Horizon Change — Goma Himbi"
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Zone / Région *
                </label>
                <input
                  type="text"
                  required
                  value={newZoneForm.zone}
                  onChange={(e) => setNewZoneForm({ ...newZoneForm, zone: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ville *
                </label>
                <input
                  type="text"
                  required
                  value={newZoneForm.ville}
                  onChange={(e) => setNewZoneForm({ ...newZoneForm, ville: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Commune / Quartier
                </label>
                <input
                  type="text"
                  value={newZoneForm.commune}
                  onChange={(e) => setNewZoneForm({ ...newZoneForm, commune: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Responsable local
                </label>
                <input
                  type="text"
                  value={newZoneForm.responsable}
                  onChange={(e) => setNewZoneForm({ ...newZoneForm, responsable: e.target.value })}
                  placeholder="Ex: J. Bahati"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newZoneForm.taux_independant}
                onChange={(e) =>
                  setNewZoneForm({ ...newZoneForm, taux_independant: e.target.checked })
                }
              />
              Utiliser des taux de change propres à cette zone
            </label>
            {newZoneForm.taux_independant && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Taux initial 1 USD → CDF
                </label>
                <input
                  type="number"
                  step="1"
                  value={newZoneForm.taux_usd_cdf}
                  onChange={(e) =>
                    setNewZoneForm({ ...newZoneForm, taux_usd_cdf: e.target.value })
                  }
                  className="w-36 h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddZoneModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Créer le shop
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modale paiement Mobile Money (Optique B) */}
      {paymentModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setPaymentModal(null)}
        >
          <form
            onSubmit={handleConfirmPaymentB}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#1EA8E7]" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Valider paiement Mobile Money
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Boutique : <strong className="text-slate-900 dark:text-white">{paymentModal.nom_shop}</strong>
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Opérateur
              </label>
              <select
                value={paymentProvider}
                onChange={(e) => setPaymentProvider(e.target.value)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="M-Pesa">M-Pesa (Vodacom)</option>
                <option value="Airtel Money">Airtel Money</option>
                <option value="Orange Money">Orange Money</option>
                <option value="Virement bancaire">Virement bancaire</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Durée activée
              </label>
              <select
                value={paymentDuration}
                onChange={(e) => setPaymentDuration(e.target.value as '30' | '365')}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="30">1 mois (+30 jours)</option>
                <option value="365">1 an (+365 jours)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Activer (simulation)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modale activation / changement de formule SaaS (Optique C) */}
      {showUpgradeModalC && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setShowUpgradeModalC(false)}
        >
          <form
            onSubmit={handleConfirmUpgradeC}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#1EA8E7]" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Activer ou changer de formule
              </h3>
            </div>
            {quotaNoticeC && (
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl p-3">
                {quotaNoticeC}
              </p>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Formule souhaitée
              </label>
              <select
                value={upgradeTargetPlanC}
                onChange={(e) => setUpgradeTargetPlanC(e.target.value as SubscriptionPlan)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {SAAS_PLANS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom} — {p.quotaLabel} (
                    {upgradeCycleC === 'mensuel'
                      ? `${p.prixMensuel} USD/mois`
                      : `${p.prixAnnuel} USD/an`}
                    )
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Facturation
                </label>
                <select
                  value={upgradeCycleC}
                  onChange={(e) =>
                    setUpgradeCycleC(e.target.value as 'mensuel' | 'annuel')
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="mensuel">Mensuel</option>
                  <option value="annuel">Annuel (-17%)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Paiement RDC
                </label>
                <select
                  value={upgradeProviderC}
                  onChange={(e) => setUpgradeProviderC(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="M-Pesa">M-Pesa (Vodacom)</option>
                  <option value="Airtel Money">Airtel Money</option>
                  <option value="Orange Money">Orange Money</option>
                  <option value="Virement bancaire">Virement bancaire</option>
                </select>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Simulation uniquement : aucun prélèvement réel n’est effectué. Un seul abonnement
              débloque l’ensemble des shops de votre groupe.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUpgradeModalC(false)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer"
              >
                Confirmer l’activation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
