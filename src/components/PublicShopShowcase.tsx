import {
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Globe,
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiService } from '../services/api';
import type { PublicShopShowcase as PublicShowcaseData } from '../types/exchange';
import { formatDateTimeFr } from '../utils/format';

const SHOWCASE_CACHE_KEY = 'changeflow_last_public_showcase_v1';

interface CachedShowcasePayload {
  saved_at: string;
  payload: PublicShowcaseData;
}

function readCachedShowcase(): CachedShowcasePayload | null {
  try {
    const raw = window.localStorage.getItem(SHOWCASE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedShowcasePayload;
    if (!parsed?.payload || !parsed?.saved_at) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface PublicShopShowcaseProps {
  isAuthenticated: boolean;
  onGoToLoginOrApp: () => void;
}

function safeExternalUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function cleanPhoneDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export function PublicShopShowcase({
  isAuthenticated,
  onGoToLoginOrApp,
}: PublicShopShowcaseProps) {
  const [data, setData] = useState<PublicShowcaseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    ApiService.getPublicShopShowcase()
      .then((res) => {
        if (!mounted) return;
        setData(res);
        setOfflineSavedAt(null);
        setError(null);
        try {
          window.localStorage.setItem(
            SHOWCASE_CACHE_KEY,
            JSON.stringify({ saved_at: new Date().toISOString(), payload: res })
          );
        } catch {
          // ignore storage quota errors
        }
      })
      .catch((err) => {
        if (!mounted) return;
        const cached = readCachedShowcase();
        if (cached) {
          setData(cached.payload);
          setOfflineSavedAt(cached.saved_at);
          setError(null);
        } else {
          setError((err as Error).message);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9F9F9] dark:bg-[#14171D] text-xs text-slate-500">
        Chargement de la fiche publique du bureau de change...
      </div>
    );
  }

  const shop = data?.shop;
  const isPublished = Boolean(data?.vitrine_publique_active && shop);
  const websiteHref = shop ? safeExternalUrl(shop.site_web) : null;
  const whatsappDigits = shop?.whatsapp ? cleanPhoneDigits(shop.whatsapp) : '';
  const servicesList = shop?.services_proposes
    ? shop.services_proposes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="min-h-screen bg-[#F9F9F9] dark:bg-[#14171D] text-[#4E4E4E] dark:text-slate-200">
      {/* Top Bar Vitrine (3 zones épurées) */}
      <header className="h-16 bg-white dark:bg-[#191D24] border-b border-slate-200/70 dark:border-slate-800">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 truncate max-w-[220px] sm:max-w-none">
            {shop?.nom_commercial || 'ChangeFlow'}
          </span>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-300">
            <a href="#presentation" className="hover:text-[#1EA8E7] whitespace-nowrap shrink-0">
              Présentation
            </a>
            <a href="#mentions-rdc" className="hover:text-[#1EA8E7] whitespace-nowrap shrink-0">
              Mentions RDC
            </a>
            <a href="#contacts" className="hover:text-[#1EA8E7] whitespace-nowrap shrink-0">
              Adresse & Contacts
            </a>
            {data && data.taux_indicatifs.length > 0 && (
              <a href="#cours-du-jour" className="hover:text-[#1EA8E7] whitespace-nowrap shrink-0">
                Cours du jour
              </a>
            )}
          </nav>

          <button
            type="button"
            onClick={onGoToLoginOrApp}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1EA8E7] hover:bg-[#1793CE] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? (
              <>
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour gestion
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                Accès Opérateur
              </>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {offlineSavedAt && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300"
          >
            Mode hors ligne — Affichage des derniers taux publics enregistrés le{' '}
            {formatDateTimeFr(offlineSavedAt)}.
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-400">
            {error}
          </div>
        )}

        {!isPublished || !shop ? (
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/70 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Vitrine publique temporairement désactivée
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              La fiche publique de ce bureau de change est actuellement masquée par le gérant.
              Connectez-vous à l'espace interne pour gérer les paramètres du shop.
            </p>
          </div>
        ) : (
          <>
            {/* Bloc Héro / Présentation Commerciale */}
            <section
              id="presentation"
              className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden"
            >
              <div className="px-6 py-6 sm:px-8 sm:py-7 bg-gradient-to-r from-[#1EA8E7] via-[#1B84E7] to-[#1662D4] text-white">
                <p className="text-xs text-white/85 font-medium">
                  {shop.forme_juridique} · Bureau de Change en République Démocratique du Congo
                  {shop.ville ? ` · ${shop.ville}` : ''}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
                  {shop.nom_commercial}
                </h1>
                {shop.slogan && <p className="text-sm text-white/90 mt-2">{shop.slogan}</p>}
              </div>

              <div className="p-6 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 space-y-4">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      À propos de notre bureau de change
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed whitespace-pre-line">
                      {shop.description ||
                        'Bureau de change dédié aux transactions sécurisées avec délivrance de reçus officiels.'}
                    </p>
                  </div>

                  {servicesList.length > 0 && (
                    <div className="pt-2">
                      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        Services au guichet
                      </h3>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                        {servicesList.map((service) => (
                          <li key={service} className="flex items-start gap-2">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#1EA8E7] shrink-0 mt-0.5" />
                            <span>{service}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 space-y-3 pt-4 lg:pt-0 lg:pl-6 lg:border-l border-t lg:border-t-0 border-slate-100 dark:border-slate-800 text-xs">
                  {shop.horaires && (
                    <div className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-[#1EA8E7] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Horaires d'ouverture
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">{shop.horaires}</p>
                      </div>
                    </div>
                  )}
                  {shop.devises_acceptees && (
                    <div className="flex items-start gap-2.5">
                      <Globe className="w-4 h-4 text-[#1EA8E7] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Devises traitées
                        </p>
                        <p className="font-mono-tabular text-slate-600 dark:text-slate-300 mt-0.5">
                          {shop.devises_acceptees}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Grille Mentions Légales RDC + Coordonnées */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Mentions légales & fiscales RDC */}
              <section
                id="mentions-rdc"
                className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <ShieldCheck className="w-4 h-4 text-[#1EA8E7]" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Informations Légales & Conformité (RDC)
                  </h2>
                </div>

                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Forme juridique</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {shop.forme_juridique}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">RCCM</dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-white text-right">
                      {shop.rccm || 'Non communiqué'}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Identification Nationale (ID. NAT)
                    </dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-white text-right">
                      {shop.id_nat || 'Non communiqué'}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">N° Impôt / NIF (DGI)</dt>
                    <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-white text-right">
                      {shop.nif || 'Non communiqué'}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400">Agrément BCC</dt>
                    <dd className="font-mono-tabular font-semibold text-[#1EA8E7] text-right">
                      {shop.agrement_bcc || 'Non communiqué'}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Adresse Physique & Contacts */}
              <section
                id="contacts"
                className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <MapPin className="w-4 h-4 text-[#1EA8E7]" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Localisation & Contacts Directs
                  </h2>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#1EA8E7] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        Adresse physique du guichet
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {[shop.adresse_physique, shop.commune, shop.ville, shop.province]
                          .filter(Boolean)
                          .join(', ') || 'Adresse non renseignée'}
                      </p>
                      {shop.province && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          République Démocratique du Congo · Province : {shop.province}
                        </p>
                      )}
                    </div>
                  </div>

                  {shop.telephone && (
                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <Phone className="w-4 h-4 text-[#1EA8E7] shrink-0" />
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Téléphone</p>
                        <a
                          href={`tel:${shop.telephone.replace(/\s+/g, '')}`}
                          className="font-mono-tabular font-semibold text-slate-900 dark:text-white hover:text-[#1EA8E7]"
                        >
                          {shop.telephone}
                        </a>
                      </div>
                    </div>
                  )}

                  {shop.whatsapp && (
                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-slate-500 dark:text-slate-400">WhatsApp</p>
                          <p className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {shop.whatsapp}
                          </p>
                        </div>
                        {whatsappDigits.length >= 9 && (
                          <a
                            href={`https://wa.me/${whatsappDigits}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Contacter
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {shop.email && (
                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <Mail className="w-4 h-4 text-[#1EA8E7] shrink-0" />
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Email</p>
                        <a
                          href={`mailto:${shop.email}`}
                          className="font-medium text-slate-900 dark:text-white hover:text-[#1EA8E7]"
                        >
                          {shop.email}
                        </a>
                      </div>
                    </div>
                  )}

                  {websiteHref && (
                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <Globe className="w-4 h-4 text-[#1EA8E7] shrink-0" />
                      <div>
                        <p className="text-slate-500 dark:text-slate-400">Site web</p>
                        <a
                          href={websiteHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1EA8E7] hover:underline"
                        >
                          {websiteHref}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Cours Indicatifs du Jour */}
            {shop.afficher_taux_public && data && data.taux_indicatifs.length > 0 && (
              <section
                id="cours-du-jour"
                className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/60 dark:border-slate-800 rounded-2xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Taux de Change Indicatifs au Guichet
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Cours officiels actuellement en vigueur au comptoir
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                        <th className="py-3 px-6">Paire de devises</th>
                        <th className="py-3 px-4 text-right">Taux appliqué</th>
                        <th className="py-3 px-6 text-right">Date d'effet</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {data.taux_indicatifs.map((rate) => (
                        <tr key={rate.id_taux} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="py-3 px-6 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {rate.code_source} → {rate.code_cible}{' '}
                            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                              ({rate.nom_source} / {rate.nom_cible})
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#1EA8E7] whitespace-nowrap">
                            1 {rate.code_source} = {rate.taux_conversion} {rate.code_cible}
                          </td>
                          <td className="py-3 px-6 text-right font-mono-tabular text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatDateTimeFr(rate.date_effet)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
