import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  MessageCircle,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { SuperAdminApiService } from '../services/api';
import type { EmailOption2Mode, EmailQuotaStatus, EmailType } from '../types/exchange';

interface SuperAdminEmailQuotaPanelProps {
  quota: EmailQuotaStatus | null;
  onUpdated: (next: EmailQuotaStatus) => void;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const TYPE_LABELS: Record<EmailType, string> = {
  OTP: 'Codes OTP inscription',
  SECURITE: 'Alertes sécurité',
  SYSTEME: 'Notifications système',
  AUTRE: 'Autres e-mails',
};

const STATUT_LABELS: Record<string, { label: string; cls: string }> = {
  ENVOYE: { label: 'Envoyé', cls: 'text-emerald-700 dark:text-emerald-400' },
  PREVISUALISATION: { label: 'Prévisualisation', cls: 'text-amber-700 dark:text-amber-400' },
  RESERVE_QUOTA: { label: 'Bloqué (réserve)', cls: 'text-orange-700 dark:text-orange-400' },
  ECHEC: { label: 'Échec', cls: 'text-rose-700 dark:text-rose-400' },
};

export function SuperAdminEmailQuotaPanel({
  quota,
  onUpdated,
  onFeedback,
  onError,
}: SuperAdminEmailQuotaPanelProps) {
  const [quotaMensuel, setQuotaMensuel] = useState(3000);
  const [quotaJournalier, setQuotaJournalier] = useState(100);
  const [seuilAlerte, setSeuilAlerte] = useState(75);
  const [seuilReserve, setSeuilReserve] = useState(90);
  const [modeOption2, setModeOption2] = useState<EmailOption2Mode>('ACTIF');
  const [whatsappOtp, setWhatsappOtp] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!quota) return;
    setQuotaMensuel(quota.quota_mensuel);
    setQuotaJournalier(quota.quota_journalier);
    setSeuilAlerte(quota.seuil_alerte_pct);
    setSeuilReserve(quota.seuil_reserve_otp_pct);
    setModeOption2(quota.mode_option2);
    setWhatsappOtp(quota.whatsapp_otp_actif);
  }, [quota]);

  if (!quota) {
    return (
      <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-sm text-slate-500">
        Chargement du suivi des quotas e-mail...
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await SuperAdminApiService.updateEmailQuota({
        quota_mensuel: quotaMensuel,
        quota_journalier: quotaJournalier,
        seuil_alerte_pct: seuilAlerte,
        seuil_reserve_otp_pct: seuilReserve,
        mode_option2: modeOption2,
        whatsapp_otp_actif: whatsappOtp,
      });
      onUpdated(updated);
      onFeedback('Paramètres de quota e-mail & Option 2 enregistrés et journalisés.');
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const alertBanner =
    quota.niveau_alerte === 'ATTEINT'
      ? {
          cls: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200',
          icon: ShieldAlert,
          title: 'Quota gratuit atteint (100 %)',
          desc: 'Les nouveaux envois automatiques sont bloqués pour éviter toute coupure ou facturation imprévue. Vérifiez votre forfait Resend ou passez temporairement en mode Réservé.',
        }
      : quota.niveau_alerte === 'RESERVE_OTP'
      ? {
          cls: 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800 text-orange-900 dark:text-orange-200',
          icon: AlertTriangle,
          title: `Zone de réserve OTP active (${quota.seuil_reserve_otp_pct} %+)`,
          desc: 'Seuls les e-mails critiques (OTP et alertes de sécurité) restent autorisés afin de préserver la fin du quota gratuit.',
        }
      : quota.niveau_alerte === 'PREVENTIF'
      ? {
          cls: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200',
          icon: AlertTriangle,
          title: `Seuil préventif atteint (${quota.seuil_alerte_pct} %+)`,
          desc: 'Votre consommation approche du plafond gratuit. Surveillez le rythme d’envoi ou planifiez une hausse de quota si nécessaire.',
        }
      : {
          cls: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200',
          icon: CheckCircle2,
          title: 'Quota gratuit confortable — 0,00 USD',
          desc: 'Option 2 (e-mails automatiques pour OTP & sécurité + WhatsApp assisté gratuit pour le relationnel) est sous contrôle.',
        };

  const AlertIcon = alertBanner.icon;

  return (
    <div className="space-y-5">
      {/* Bandeau d'état dynamique */}
      <div className={`border rounded-2xl p-4 flex items-start gap-3 ${alertBanner.cls}`}>
        <AlertIcon className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <p className="font-bold text-sm">{alertBanner.title}</p>
          <p className="mt-0.5">{alertBanner.desc}</p>
        </div>
      </div>

      {/* Statut connexion fournisseur + stratégie Option 2 */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-start gap-3">
          <Mail className="w-5 h-5 text-[#1EA8E7] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-slate-900 dark:text-white">
              Fournisseur e-mail automatique : {quota.fournisseur} ·{' '}
              <span
                className={
                  quota.fournisseur_configure
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }
              >
                {quota.fournisseur_configure ? 'Actif' : 'En attente de configuration'}
              </span>
            </p>
            <p className="text-slate-500 dark:text-slate-400 mt-1">
              {quota.fournisseur_configure
                ? `Expéditeur configuré : ${quota.expediteur_masque}`
                : 'Ajoutez RESEND_API_KEY et EMAIL_FROM dans Settings → Secrets pour passer du mode prévisualisation à l’envoi réel (0 USD jusqu’à 3 000 e-mails/mois).'}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-start gap-3">
          <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-bold text-slate-900 dark:text-white">
              WhatsApp · Relationnel gratuit / OTP{' '}
              <span className={quota.whatsapp_otp_actif ? 'text-emerald-600' : 'text-slate-500'}>
                {quota.whatsapp_otp_actif ? 'Activé' : 'Réservé'}
              </span>
            </p>
            <p className="text-slate-500 dark:text-slate-400 mt-1">
              Les reçus de change et messages clients partent en mode assisté gratuit (wa.me). L’OTP
              WhatsApp automatique (API Meta facturée dès le 1er message) reste réservé pour plus tard.
            </p>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">E-mails envoyés ce mois</p>
          <p className="font-mono-tabular text-xl font-bold mt-1">
            {quota.utilises_mois.toLocaleString('fr-FR')}{' '}
            <span className="text-xs font-normal text-slate-500">
              / {quota.quota_mensuel.toLocaleString('fr-FR')}
            </span>
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">E-mails envoyés aujourd’hui</p>
          <p className="font-mono-tabular text-xl font-bold mt-1">
            {quota.utilises_jour.toLocaleString('fr-FR')}{' '}
            <span className="text-xs font-normal text-slate-500">
              / {quota.quota_journalier.toLocaleString('fr-FR')}
            </span>
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Prévisualisations ce mois</p>
          <p className="font-mono-tabular text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {quota.previsualisations_mois.toLocaleString('fr-FR')}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Coût palier actuel</p>
          <p className="font-mono-tabular text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            0,00 USD
          </p>
        </div>
      </div>

      {/* Jauge mensuelle avec marqueurs préventif & réserve OTP */}
      <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold">
              Consommation mensuelle du quota gratuit
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Seuil préventif : <strong className="font-mono-tabular">{quota.seuil_alerte_pct}%</strong>{' '}
              · Réserve OTP : <strong className="font-mono-tabular">{quota.seuil_reserve_otp_pct}%</strong>
            </p>
          </div>
          <p className="font-mono-tabular text-sm font-bold text-[#1EA8E7]">{quota.pct_mois}%</p>
        </div>

        <div className="relative h-4 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              quota.niveau_alerte === 'ATTEINT'
                ? 'bg-rose-500'
                : quota.niveau_alerte === 'RESERVE_OTP'
                ? 'bg-orange-500'
                : quota.niveau_alerte === 'PREVENTIF'
                ? 'bg-amber-500'
                : 'bg-[#1EA8E7]'
            }`}
            style={{ width: `${Math.min(100, quota.pct_mois)}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-600/90"
            style={{ left: `${quota.seuil_alerte_pct}%` }}
            title={`Seuil préventif : ${quota.seuil_alerte_pct}%`}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-rose-600/90"
            style={{ left: `${quota.seuil_reserve_otp_pct}%` }}
            title={`Réserve OTP : ${quota.seuil_reserve_otp_pct}%`}
          />
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {(['OTP', 'SECURITE', 'SYSTEME', 'AUTRE'] as EmailType[]).map((t) => (
            <div key={t} className="text-xs">
              <p className="text-slate-500">{TYPE_LABELS[t]}</p>
              <p className="font-mono-tabular font-semibold mt-0.5">
                {quota.repartition_types[t].envoyes} envoyés{' '}
                <span className="text-slate-400 font-normal">
                  / {quota.repartition_types[t].total} tentatives
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Réglages persistants SQLite */}
      <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1EA8E7]" />
            Paramètres Option 2 & seuils d’alerte
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Enregistrés côté serveur dans SAAS_CONFIG et tracés dans le journal d’audit éditeur.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className="block text-xs font-medium mb-1">Statut Option 2</label>
            <select
              value={modeOption2}
              onChange={(e) => setModeOption2(e.target.value as EmailOption2Mode)}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="ACTIF">Opérationnel (Actif)</option>
              <option value="RESERVE">Réservé (Repli préviz.)</option>
              <option value="INDISPONIBLE">Indisponible (Maintenance)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Quota mensuel</label>
            <input
              type="number"
              min={50}
              max={100000}
              value={quotaMensuel}
              onChange={(e) => setQuotaMensuel(Number(e.target.value))}
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Quota journalier</label>
            <input
              type="number"
              min={10}
              max={10000}
              value={quotaJournalier}
              onChange={(e) => setQuotaJournalier(Number(e.target.value))}
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Seuil préventif (%)</label>
            <input
              type="number"
              min={40}
              max={95}
              value={seuilAlerte}
              onChange={(e) => setSeuilAlerte(Number(e.target.value))}
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Réserve OTP (%)</label>
            <input
              type="number"
              min={60}
              max={99}
              value={seuilReserve}
              onChange={(e) => setSeuilReserve(Number(e.target.value))}
              className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer max-w-xl">
            <input
              type="checkbox"
              checked={whatsappOtp}
              onChange={(e) => setWhatsappOtp(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1EA8E7]"
            />
            <span>
              <strong>Autoriser l’OTP WhatsApp officiel plus tard</strong> (API Meta payante dès le
              1er message). Nécessite aussi{' '}
              <span className="font-mono-tabular font-semibold">WHATSAPP_OTP_ENABLED=true</span> côté
              serveur ({quota.whatsapp_otp_env_ready ? 'variable active' : 'variable non activée'}).
            </span>
          </label>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 h-10 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Enregistrement...' : 'Enregistrer les réglages'}
          </button>
        </div>
      </div>

      {/* Historique récent EMAIL_LOG */}
      <div className="bg-white dark:bg-[#1E222A] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-bold">Derniers envois & tentatives (EMAIL_LOG)</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Type</th>
              <th className="py-2.5 px-4">Destinataire</th>
              <th className="py-2.5 px-4">Statut</th>
              <th className="py-2.5 px-4">Détail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {quota.journaux_recents.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 px-4 text-slate-500">
                  Aucun e-mail enregistré pour le moment. Les demandes OTP et alertes de sécurité
                  apparaîtront ici automatiquement.
                </td>
              </tr>
            ) : (
              quota.journaux_recents.map((row) => {
                const st = STATUT_LABELS[row.statut] ?? {
                  label: row.statut,
                  cls: 'text-slate-600',
                };
                return (
                  <tr key={row.id_email_log}>
                    <td className="py-2.5 px-4 font-mono-tabular text-[11px] text-slate-500 whitespace-nowrap">
                      {row.created_at}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-[11px] font-semibold">
                      {row.type_email}
                      {row.priorite === 'CRITIQUE' ? ' · Crit.' : ''}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-[11px]">
                      {row.destinataire}
                    </td>
                    <td className={`py-2.5 px-4 font-semibold whitespace-nowrap ${st.cls}`}>
                      {st.label}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {row.erreur || row.sujet}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
