import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  X,
} from 'lucide-react';
import { useState } from 'react';

type DecisionState = 'pending' | 'accepted' | 'cancelled';

interface DecisionOption {
  id: string;
  label: string;
  explication: string;
  recommande?: boolean;
}

interface TodoProposal {
  id: string;
  phase: 'Phase 1 · Base & Isolation' | 'Phase 2 · Multi-Zones (C)' | 'Phase 3 · Inscription & Essai 14j' | 'Phase 4 · Espace Admin (B)' | 'Phase 5 · Sécurité & Exploitation';
  categorie: 'architecture' | 'tarifs' | 'zones' | 'admin';
  titre: string;
  resume: string;
  recommande: boolean;
  question?: string;
  options?: DecisionOption[];
  explicationDetaillee: string;
}

const PROPOSALS: TodoProposal[] = [
  {
    id: 'p-arch',
    phase: 'Phase 1 · Base & Isolation',
    categorie: 'architecture',
    titre: 'Architecture unifiée A + B + C (1 seule application)',
    resume:
      'Utiliser la même base technique pour gérer à la fois le mode Mono-Shop (A), plusieurs clients étanches (B) et plusieurs shops par client (C).',
    recommande: true,
    question: 'Quelle portée souhaitez-vous intégrer dans votre application réelle ?',
    options: [
      {
        id: 'abc',
        label: 'A + B + C + Admin SaaS (Unifiée)',
        recommande: true,
        explication:
          'Meilleur choix évolutif : un simple paramètre active soit le mode Mono-Shop (installation dédiée avec clé), soit le mode SaaS complet (multi-clients + multi-zones + votre Espace Admin).',
      },
      {
        id: 'bc',
        label: 'B + C + Admin SaaS uniquement',
        explication:
          'Parfait si vous ne comptez vendre qu’en ligne par abonnement mensuel/annuel, sans jamais livrer de version installée à part pour un seul bureau.',
      },
      {
        id: 'a',
        label: 'A · Mono-Shop uniquement',
        explication:
          'Plus simple et rapide à livrer, mais ne permet ni de vendre à plusieurs clients sur une même plateforme, ni de suivre vos revenus dans une console éditeur.',
      },
    ],
    explicationDetaillee:
      'Avec une base unifiée, une migration automatique crée votre organisation principale et y rattache tout votre historique existant (transactions, clients KYC, caisses, audit) : aucune donnée n’est perdue.',
  },
  {
    id: 'p-migration',
    phase: 'Phase 1 · Base & Isolation',
    categorie: 'architecture',
    titre: 'Cloisonnement strict par organisation (données étanches)',
    resume:
      'Ajouter une clé « organisation » vérifiée uniquement côté serveur sur chaque donnée métier (taux, caisses, clients, transactions, utilisateurs, audit).',
    recommande: true,
    explicationDetaillee:
      'Si un client A et un client B utilisent la plateforme, chaque requête serveur filtre automatiquement selon le compte connecté. Aucun client ne peut voir les données ni les employés d’un autre client.',
  },
  {
    id: 'p-zones-db',
    phase: 'Phase 2 · Multi-Zones (C)',
    categorie: 'zones',
    titre: 'Rattacher les employés, caisses et opérations à un shop précis',
    resume:
      'Étendre votre table AGENCE (Lot 3) pour qu’un caissier de Matonge ne voie que Matonge, tandis que le propriétaire voit la vue consolidée.',
    recommande: true,
    explicationDetaillee:
      'Votre application a déjà la gestion des comptes QR/PIN et la table des agences. Cette étape ajoute simplement un sélecteur de contexte en haut de l’écran (« Tous mes shops » ou une zone précise) et un droit d’accès par zone pour chaque collaborateur.',
  },
  {
    id: 'p-zones-rates',
    phase: 'Phase 2 · Multi-Zones (C)',
    categorie: 'zones',
    titre: 'Politique de taux de change par zone',
    resume: 'Permettre d’avoir des taux différents entre Kinshasa, Lubumbashi ou Goma tout en gardant un taux siège par défaut.',
    recommande: true,
    question: 'Comment vos différents shops doivent-ils gérer leurs taux ?',
    options: [
      {
        id: 'hybride',
        label: 'Taux local au choix OU hérité du siège',
        recommande: true,
        explication:
          'Idéal en RDC où les cours peuvent varier légèrement entre provinces ou communes. Chaque shop hérite du taux du siège par défaut, et une case permet d’activer un taux local.',
      },
      {
        id: 'siege',
        label: 'Un seul taux global imposé par le siège',
        explication:
          'Plus strict et simple à contrôler : le propriétaire change le taux une seule fois et tous ses shops appliquent immédiatement le même cours.',
      },
    ],
    explicationDetaillee:
      'En mode hybride, le propriétaire garde le contrôle total : un responsable local ne peut modifier le taux de sa zone que si la permission correspondante est cochée.',
  },
  {
    id: 'p-plans',
    phase: 'Phase 3 · Inscription & Essai 14j',
    categorie: 'tarifs',
    titre: 'Formules SaaS avec plafonds de shops',
    resume: 'Limiter le nombre de shops créables selon l’abonnement choisi tout en gardant tous vos modules Lots 1 à 3 activables.',
    recommande: true,
    question: 'Quelles formules et quotas souhaitez-vous appliquer ?',
    options: [
      {
        id: 'std',
        label: 'Essentiel (1 · 29$) · Pro (3 · 59$) · Entreprise (Illimité · 99$)',
        recommande: true,
        explication:
          'Grille claire et progressive : un petit bureau paie moins, un groupe de 2–3 agences passe en Pro, et un grand réseau choisit Entreprise. Facturation annuelle possible avec 2 mois offerts.',
      },
      {
        id: 'simple',
        label: 'Essentiel (1 shop) · Entreprise (Illimité)',
        explication:
          'Seulement 2 offres à expliquer aux clients, plus simple commercialement mais moins progressif pour un client ayant juste 2 boutiques.',
      },
      {
        id: 'open',
        label: 'Aucun plafond pendant la phase MVP',
        explication:
          'Utile pour attirer vos 10 premiers clients pilotes sans friction, puis activer les plafonds une fois le produit validé sur le terrain.',
      },
    ],
    explicationDetaillee:
      'Au moment de créer un nouveau shop, le serveur vérifie le quota de la formule. Si la limite est atteinte, un message propose simplement de passer à la formule supérieure.',
  },
  {
    id: 'p-trial',
    phase: 'Phase 3 · Inscription & Essai 14j',
    categorie: 'tarifs',
    titre: 'Essai gratuit strict de 14 jours + passage en lecture seule à J15',
    resume: 'Rappel automatique dès J-3. Au 15e jour sans paiement, les nouvelles opérations sont bloquées mais les données restent intactes.',
    recommande: true,
    explicationDetaillee:
      'Le propriétaire garde l’accès à ses historiques, reçus PDF et exports même après expiration (jamais de suppression brutale). Dès la validation du paiement, tous les shops du groupe se débloquent immédiatement.',
  },
  {
    id: 'p-otp',
    phase: 'Phase 3 · Inscription & Essai 14j',
    categorie: 'tarifs',
    titre: 'Vérification de contact (OTP) à la 1re inscription SaaS',
    resume: 'Empêcher qu’un même visiteur crée plusieurs faux comptes gratuits pour prolonger l’essai de 14 jours.',
    recommande: true,
    question: 'Souhaitez-vous activer le code OTP dès le lancement ?',
    options: [
      {
        id: 'otp-ready',
        label: 'Code OTP prêt à brancher email / WhatsApp',
        recommande: true,
        explication:
          'En attente d’un fournisseur SMS/WhatsApp ou SMTP, le code est vérifié côté serveur et affichable en mode test. Prêt pour la production sans réécrire l’inscription.',
      },
      {
        id: 'no-otp',
        label: 'Inscription directe sans OTP pour le MVP',
        explication:
          'Zéro friction pour vos tout premiers testeurs, mais vous devrez surveiller manuellement les doublons d’essai depuis l’Espace Admin.',
      },
    ],
    explicationDetaillee:
      'En plus de l’OTP, la vérification d’unicité sur l’email et le numéro de téléphone bloque la création de deux essais sur la même ligne.',
  },
  {
    id: 'p-payment',
    phase: 'Phase 4 · Espace Admin (B)',
    categorie: 'admin',
    titre: 'Activation après essai via Mobile Money (et/ou clé de licence)',
    resume: 'Enregistrer et valider les paiements M-Pesa, Airtel Money, Orange Money ou virement bancaire depuis votre Espace Admin.',
    recommande: true,
    question: 'Quel mode d’activation préférez-vous après les 14 jours ?',
    options: [
      {
        id: 'momo-manual',
        label: 'Validation manuelle Mobile Money (Admin)',
        recommande: true,
        explication:
          'Zéro frais d’API au démarrage et 100% fiable en RDC : le client envoie la référence Mobile Money, vous cliquez sur « Valider » dans l’Espace Admin et son compte passe actif (+30j ou +365j).',
      },
      {
        id: 'license',
        label: 'Activation par clé de licence (Optique A)',
        explication:
          'Pratique pour un client en installation locale hors-ligne : vous lui envoyez une clé unique après paiement qu’il colle dans son application.',
      },
      {
        id: 'both',
        label: 'Les deux (Mobile Money SaaS + clé de licence)',
        explication:
          'Couvre à la fois vos clients en ligne et vos éventuels clients en installation dédiée, avec un peu plus de code à maintenir.',
      },
    ],
    explicationDetaillee:
      'Chaque paiement validé met automatiquement à jour votre tableau de revenus (MRR, ARR estimé, ARPU, encaissé validé) et reste distinct des opérations privées des bureaux.',
  },
  {
    id: 'p-admin-console',
    phase: 'Phase 4 · Espace Admin (B)',
    categorie: 'admin',
    titre: 'Espace Admin Éditeur séparé (Abonnés, Support, Revenus, MVP)',
    resume: 'Créer un compte Super-Admin indépendant permettant de gérer vos abonnés, aider leurs comptes utilisateurs et suivre les 5 KPIs MVP.',
    recommande: true,
    explicationDetaillee:
      'Vous voyez le statut des comptes, les quotas, les paiements et des actions de support (réinitialiser clé QR, bloquer/débloquer un accès, prolonger +7j). Vous ne voyez jamais les mots de passe en clair ni les clients privés finaux des bureaux.',
  },
  {
    id: 'p-security',
    phase: 'Phase 5 · Sécurité & Exploitation',
    categorie: 'admin',
    titre: 'Journal d’audit éditeur + tests d’étanchéité + sauvegardes',
    resume: 'Tracer toutes vos actions d’admin, vérifier qu’aucun client ne peut lire un autre client et sécuriser les sauvegardes quotidiennes.',
    recommande: true,
    explicationDetaillee:
      'Les mots de passe propriétaires seront chiffrés côté serveur (jamais en clair), le compte Super-Admin sera protégé par variable secrète (ou création sécurisée au premier démarrage) et les routes sensibles seront bloquées automatiquement à l’expiration J15.',
  },
];

export function ImplementationChecklistSim() {
  const [decisions, setDecisions] = useState<Record<string, DecisionState>>(() =>
    Object.fromEntries(PROPOSALS.map((p) => [p.id, 'pending' as DecisionState]))
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    PROPOSALS.forEach((p) => {
      if (p.options?.length) {
        init[p.id] = p.options.find((o) => o.recommande)?.id ?? p.options[0].id;
      }
    });
    return init;
  });
  const [expandedId, setExpandedId] = useState<string | null>(PROPOSALS[0].id);
  const [categoryFilter, setCategoryFilter] = useState<'toutes' | TodoProposal['categorie']>('toutes');
  const [copied, setCopied] = useState(false);

  const acceptedCount = PROPOSALS.filter((p) => decisions[p.id] === 'accepted').length;
  const cancelledCount = PROPOSALS.filter((p) => decisions[p.id] === 'cancelled').length;
  const pendingCount = PROPOSALS.length - acceptedCount - cancelledCount;
  const progressPct = Math.round(((acceptedCount + cancelledCount) / PROPOSALS.length) * 100);

  const visibleProposals = PROPOSALS.filter(
    (p) => categoryFilter === 'toutes' || p.categorie === categoryFilter
  );

  const phases = Array.from(new Set(visibleProposals.map((p) => p.phase)));

  const setDecision = (id: string, state: DecisionState) => {
    setDecisions((prev) => ({
      ...prev,
      [id]: prev[id] === state ? 'pending' : state,
    }));
  };

  const acceptAllRecommended = () => {
    const next: Record<string, DecisionState> = {};
    PROPOSALS.forEach((p) => {
      next[p.id] = p.recommande ? 'accepted' : 'pending';
    });
    setDecisions(next);
  };

  const resetAll = () => {
    setDecisions(Object.fromEntries(PROPOSALS.map((p) => [p.id, 'pending' as DecisionState])));
    setCopied(false);
  };

  const buildSummaryText = () => {
    const lines = ['Validation de mon plan d’intégration ChangeFlow (A / B / C) :', ''];
    PROPOSALS.forEach((p) => {
      const st =
        decisions[p.id] === 'accepted'
          ? '[ACCEPTE]'
          : decisions[p.id] === 'cancelled'
          ? '[ANNULE]'
          : '[EN ATTENTE]';
      const chosenOpt = p.options?.find((o) => o.id === selectedOptions[p.id]);
      lines.push(
        `${st} ${p.titre}${chosenOpt && decisions[p.id] !== 'cancelled' ? ` — Choix : ${chosenOpt.label}` : ''}`
      );
    });
    lines.push('');
    lines.push('Tu peux maintenant créer le plan final et lancer la Phase 1 selon ces validations.');
    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            TodoList de validation : vos choix avant intégration réelle
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Cochez chaque proposition avec <strong>Accepter</strong> ou <strong>Annuler</strong>.
            Si vous hésitez sur une question, ouvrez <strong>Voir les réponses possibles</strong>{' '}
            pour lire l’explication simple de chaque option, puis copiez le récapitulatif en bas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={acceptAllRecommended}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            Tout accepter (recommandé)
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Réinitialiser
          </button>
        </div>
      </div>

      {/* Progression & filtre */}
      <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono-tabular">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Acceptées : {acceptedCount}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              Annulées : {cancelledCount}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-medium text-slate-500 dark:text-slate-400">
              En attente : {pendingCount}
            </span>
          </div>
          <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
            {progressPct}% traité
          </span>
        </div>

        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-[#1EA8E7] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
          {[
            { id: 'toutes', label: `Toutes (${PROPOSALS.length})` },
            { id: 'architecture', label: 'Architecture' },
            { id: 'zones', label: 'Multi-Zones' },
            { id: 'tarifs', label: 'Tarifs & 14j' },
            { id: 'admin', label: 'Admin & Sécurité' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id as typeof categoryFilter)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === f.id
                  ? 'bg-white dark:bg-[#1E222A] text-[#1EA8E7] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Liste groupée par phase */}
      <div className="space-y-6">
        {phases.map((phase) => {
          const items = visibleProposals.filter((p) => p.phase === phase);
          return (
            <section
              key={phase}
              className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl overflow-hidden"
            >
              <div className="px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {phase}
                </h2>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => {
                  const state = decisions[item.id];
                  const isOpen = expandedId === item.id;
                  const chosenOpt = item.options?.find((o) => o.id === selectedOptions[item.id]);

                  return (
                    <div
                      key={item.id}
                      className={`p-5 sm:p-6 space-y-4 transition-colors ${
                        state === 'accepted'
                          ? 'bg-emerald-50/35 dark:bg-emerald-950/15'
                          : state === 'cancelled'
                          ? 'bg-rose-50/25 dark:bg-rose-950/10'
                          : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1 flex-1 min-w-[240px]">
                          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {item.recommande ? 'Proposition recommandée' : 'Optionnel'}
                            {state === 'accepted' && ' · Acceptée'}
                            {state === 'cancelled' && ' · Annulée'}
                          </p>
                          <h3
                            className={`font-display text-base font-bold ${
                              state === 'cancelled'
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {item.titre}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                            {item.resume}
                          </p>
                          {chosenOpt && state !== 'cancelled' && (
                            <p className="text-xs font-medium text-[#1EA8E7] pt-0.5">
                              Choix actif : {chosenOpt.label}
                            </p>
                          )}
                        </div>

                        {/* Boutons Accepter / Annuler */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setDecision(item.id, 'accepted')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              state === 'accepted'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Accepter
                          </button>
                          <button
                            type="button"
                            onClick={() => setDecision(item.id, 'cancelled')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              state === 'cancelled'
                                ? 'bg-rose-600 text-white'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600'
                            }`}
                          >
                            <X className="w-3.5 h-3.5" />
                            Annuler
                          </button>
                        </div>
                      </div>

                      {/* Bouton déplier explications & choix possibles */}
                      <div>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : item.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1EA8E7] hover:underline cursor-pointer"
                        >
                          {isOpen ? (
                            <>
                              Masquer l’explication
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              {item.options
                                ? 'Voir la question et les réponses possibles'
                                : 'Pourquoi c’est important ?'}
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
                          {item.options && item.question && (
                            <div className="space-y-2.5">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {item.question}
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {item.options.map((opt) => {
                                  const selected = selectedOptions[item.id] === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedOptions((prev) => ({
                                          ...prev,
                                          [item.id]: opt.id,
                                        }));
                                        if (state === 'pending') {
                                          setDecisions((prev) => ({
                                            ...prev,
                                            [item.id]: 'accepted',
                                          }));
                                        }
                                      }}
                                      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                                        selected
                                          ? 'border-[#1EA8E7] bg-[#EBF6FD]/50 dark:bg-sky-950/30'
                                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                      }`}
                                    >
                                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                                        {opt.label}
                                        {opt.recommande ? (
                                          <span className="font-normal text-[#1EA8E7]">
                                            {' '}
                                            · Recommandé
                                          </span>
                                        ) : null}
                                      </p>
                                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                                        {opt.explication}
                                      </p>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            <strong className="text-slate-700 dark:text-slate-200">
                              À retenir :
                            </strong>{' '}
                            {item.explicationDetaillee}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Récapitulatif à copier */}
      <section className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Récapitulatif prêt à me renvoyer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Copiez ce texte et collez-le dans le chat dès que vous avez terminé vos choix pour
              lancer l’intégration réelle.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Récapitulatif copié !' : 'Copier mon récapitulatif'}
          </button>
        </div>

        <pre className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-[11px] font-mono-tabular text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
          {buildSummaryText()}
        </pre>
      </section>
    </div>
  );
}
