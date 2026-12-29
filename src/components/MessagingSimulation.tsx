import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChangeFlowLogo } from './ChangeFlowLogo';

type SubTab = 'simulateur' | 'quota' | 'modeles' | 'propositions';
type AudienceType = 'client' | 'utilisateur';
type ChannelSelection = 'whatsapp' | 'email' | 'both';
type LogFilter = 'tous' | 'whatsapp' | 'email' | 'client' | 'utilisateur' | 'bascule';
type DeliveryStatus = 'en_attente' | 'livre' | 'lu' | 'bascule_opt1';
type DeliveryOption = 'option1' | 'option2';
type Option2Availability = 'operationnel' | 'reserve' | 'hors_service';
type EmailPriority = 'critique' | 'standard' | 'secondaire';

interface MessageTemplate {
  id: string;
  audience: AudienceType;
  category: string;
  priority: EmailPriority;
  title: string;
  summary: string;
  defaultRecipientName: string;
  defaultPhone: string;
  defaultEmail: string;
  subject: string;
  body: string;
}

interface SimulatedLogEntry {
  id: string;
  createdAt: string;
  audience: AudienceType;
  channel: 'whatsapp' | 'email';
  recipientName: string;
  destination: string;
  subject?: string;
  templateTitle: string;
  preview: string;
  status: DeliveryStatus;
  note?: string;
}

const TEMPLATES: MessageTemplate[] = [
  {
    id: 'cli-recu',
    audience: 'client',
    category: 'Opération de change',
    priority: 'standard',
    title: 'Reçu de change après opération',
    summary: 'Récapitulatif clair envoyé au client juste après son passage au guichet.',
    defaultRecipientName: 'Marie Kabedi',
    defaultPhone: '+243 81 555 2040',
    defaultEmail: 'marie.kabedi@exemple.cd',
    subject: 'Votre reçu de change · Réf. TX-2026-00482',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Merci pour votre confiance auprès de *Horizon Change — Gombe*.',
      'Voici le récapitulatif de votre opération :',
      '• Référence : *TX-2026-00482*',
      '• Montant reçu : *250,00 USD*',
      '• Taux appliqué : *1 USD = 2 800,00 CDF*',
      '• Montant remis : *700 000,00 CDF*',
      '• Guichet : *Guichet 01 · 28/12/2026*',
      '',
      'Conservez ce message comme justificatif.',
      'À très bientôt chez ChangeFlow.',
    ].join('\n'),
  },
  {
    id: 'cli-vip',
    audience: 'client',
    category: 'Fidélité & Réservation',
    priority: 'standard',
    title: 'Confirmation de taux VIP réservé',
    summary: 'Confirme un cours préférentiel valable quelques heures pour un gros montant.',
    defaultRecipientName: 'David Kabasele',
    defaultPhone: '+243 99 201 7731',
    defaultEmail: 'd.kabasele@alliance-rdc.cd',
    subject: 'Confirmation de votre taux VIP · Horizon Change',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Votre taux préférentiel VIP est réservé à l’agence *Horizon Change — Gombe* :',
      '• Paire : *USD → CDF*',
      '• Taux bloqué : *2 815,00 CDF*',
      '• Montant prévu : *5 000,00 USD*',
      '• Validité : *aujourd’hui jusqu’à 16h30*',
      '',
      'Merci de vous présenter avec votre pièce d’identité valide.',
    ].join('\n'),
  },
  {
    id: 'cli-kyc',
    audience: 'client',
    category: 'Conformité KYC',
    priority: 'standard',
    title: 'Mise à jour pièce d’identité',
    summary: 'Prévient un client régulier que sa pièce expire bientôt avant sa prochaine opération.',
    defaultRecipientName: 'Grace Mwamba',
    defaultPhone: '+243 82 908 4412',
    defaultEmail: 'g.mwamba@kivurapid.cd',
    subject: 'Action requise · Mise à jour de votre dossier KYC',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Dans le cadre de la conformité réglementaire (BCC), votre pièce d’identité enregistrée arrive bientôt à expiration.',
      'Pensez à apporter votre *nouveau passeport ou carte d’électeur* lors de votre prochain passage au guichet.',
      '',
      'Équipe *Horizon Change — Gombe*',
    ].join('\n'),
  },
  {
    id: 'cli-taux',
    audience: 'client',
    category: 'Information commerciale',
    priority: 'secondaire',
    title: 'Bulletin des cours du jour',
    summary: 'Diffusion quotidienne des taux USD / EUR / CDF aux clients abonnés.',
    defaultRecipientName: 'Jean-Paul Ilunga',
    defaultPhone: '+243 84 120 6680',
    defaultEmail: 'jp.ilunga@exemple.cd',
    subject: 'Cours du jour · Horizon Change Gombe',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Cours indicatifs du jour chez *Horizon Change — Gombe* :',
      '• *USD / CDF* : Achat 2 790 · Vente 2 810',
      '• *EUR / CDF* : Achat 2 980 · Vente 3 020',
      '• *EUR / USD* : 1,072',
      '',
      'Ouvert aujourd’hui de *08h00 à 18h00*.',
    ].join('\n'),
  },
  {
    id: 'usr-otp',
    audience: 'utilisateur',
    category: 'Accès & Sécurité',
    priority: 'critique',
    title: 'Code OTP d’activation / connexion',
    summary: 'Envoi du code à 6 chiffres lors de l’inscription ou d’une vérification sensible.',
    defaultRecipientName: 'A. Mbuyi',
    defaultPhone: '+243 81 334 9020',
    defaultEmail: 'a.mbuyi@horizon-rdc.cd',
    subject: 'Votre code de vérification ChangeFlow : 482915',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Votre code de vérification à usage unique est : *482915*.',
      'Ce code expire dans *10 minutes*.',
      '',
      'Ne le partagez avec personne, même un collègue ou un administrateur.',
      'Si vous n’êtes pas à l’origine de cette demande, prévenez immédiatement le gérant.',
    ].join('\n'),
  },
  {
    id: 'usr-secu',
    audience: 'utilisateur',
    category: 'Sécurité des sessions',
    priority: 'critique',
    title: 'Alerte nouvelle connexion sur un autre appareil',
    summary: 'Avertit l’opérateur ou le gérant quand une ancienne session est fermée.',
    defaultRecipientName: 'K. Mutombo',
    defaultPhone: '+243 89 441 2190',
    defaultEmail: 'k.mutombo@horizon-rdc.cd',
    subject: 'Alerte sécurité · Nouvelle session ouverte sur votre compte',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Une nouvelle connexion a été détectée sur votre compte (*Horizon Change — Gombe*).',
      '• Heure : *28/12/2026 à 14h22*',
      '• Action : *l’ancienne session active a été automatiquement fermée*',
      '',
      'Si ce n’était pas vous, contactez immédiatement la direction pour réinitialiser votre code PIN.',
    ].join('\n'),
  },
  {
    id: 'usr-coffre',
    audience: 'utilisateur',
    category: 'Exploitation & Conformité',
    priority: 'standard',
    title: 'Alerte seuil coffre bas / conformité LBC-FT',
    summary: 'Prévient le gérant dès qu’une devise passe sous la réserve cible.',
    defaultRecipientName: 'I. Kalumuna',
    defaultPhone: '+243 81 334 9020',
    defaultEmail: 'direction@horizon-rdc.cd',
    subject: 'Alerte caisse · Réserve USD sous le seuil critique',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Le coffre de *Horizon Change — Gombe* est passé sous le seuil d’alerte :',
      '• Devise : *USD*',
      '• Solde actuel estimé : *1 850,00 USD*',
      '• Seuil minimum configuré : *3 000,00 USD*',
      '',
      'Un réapprovisionnement est recommandé avant la reprise de l’après-midi.',
    ].join('\n'),
  },
  {
    id: 'usr-rapportz',
    audience: 'utilisateur',
    category: 'Clôture journalière',
    priority: 'standard',
    title: 'Résumé du Rapport Z de clôture',
    summary: 'Synthèse des opérations et de la marge envoyée chaque soir au propriétaire.',
    defaultRecipientName: 'I. Kalumuna',
    defaultPhone: '+243 81 334 9020',
    defaultEmail: 'direction@horizon-rdc.cd',
    subject: 'Rapport Z clôturé · 28/12/2026 · Horizon Change Gombe',
    body: [
      'Bonjour *{{nom}}*,',
      '',
      'Synthèse de clôture — *Horizon Change — Gombe* (28/12/2026) :',
      '• Opérations validées : *42*',
      '• Volume USD équivalent : *18 450,00 USD*',
      '• Écart de billetage : *0,00 USD*',
      '• Alertes LBC/FT ouvertes : *1*',
      '',
      'Le PDF complet du Rapport Z est disponible dans votre espace ChangeFlow.',
    ].join('\n'),
  },
];

const INITIAL_USAGE_BY_TYPE = [
  { key: 'critique', label: 'OTP & alertes sécurité', count: 42 },
  { key: 'recus', label: 'Reçus & confirmations client', count: 96 },
  { key: 'rapports', label: 'Alertes coffre & Rapports Z', count: 31 },
  { key: 'bulletins', label: 'Bulletins des cours du jour', count: 16 },
];

const INITIAL_USAGE_BY_ORG = [
  { nom: 'Horizon Change — Gombe', ville: 'Kinshasa', emails: 98 },
  { nom: 'Alliance Change Gombe SARL', ville: 'Kinshasa', emails: 54 },
  { nom: 'Katanga Express Bureau', ville: 'Lubumbashi', emails: 33 },
];

const INITIAL_MONTHLY_USED = 185;
const INITIAL_DAILY_USED = 14;

function priorityLabel(priority: EmailPriority): string {
  if (priority === 'critique') return 'Critique (OTP / sécurité)';
  if (priority === 'secondaire') return 'Secondaire (diffusion)';
  return 'Standard (exploitation)';
}

const QUICK_VARIABLES = [
  { label: '+ Nom', token: '*{{nom}}*' },
  { label: '+ Réf. reçu', token: '*TX-2026-00482*' },
  { label: '+ Montant', token: '*250,00 USD*' },
  { label: '+ Agence', token: '*Horizon Change — Gombe*' },
  { label: '+ Date', token: '28/12/2026' },
];

const INITIAL_LOGS: SimulatedLogEntry[] = [
  {
    id: 'log-seed-1',
    createdAt: '14:18',
    audience: 'client',
    channel: 'whatsapp',
    recipientName: 'Marie Kabedi',
    destination: '+243 81 555 2040',
    templateTitle: 'Reçu de change après opération',
    preview: 'Merci pour votre confiance · Réf. TX-2026-00482 · 250,00 USD → 700 000,00 CDF',
    status: 'lu',
  },
  {
    id: 'log-seed-2',
    createdAt: '14:05',
    audience: 'utilisateur',
    channel: 'email',
    recipientName: 'I. Kalumuna (Gérant)',
    destination: 'direction@horizon-rdc.cd',
    subject: 'Alerte caisse · Réserve USD sous le seuil critique',
    templateTitle: 'Alerte seuil coffre bas / conformité LBC-FT',
    preview: 'Solde actuel estimé : 1 850,00 USD (seuil minimum : 3 000,00 USD)',
    status: 'livre',
  },
];

function sanitizeWhatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 15);
}

function isValidWhatsAppPhone(raw: string): boolean {
  const digits = sanitizeWhatsAppDigits(raw);
  return digits.length >= 9 && digits.length <= 15;
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

function stripWhatsAppBold(text: string): string {
  return text.replace(/\*([^*\n]+)\*/g, '$1');
}

function resolveTemplateVars(text: string, recipientName: string, fallbackLabel: string): string {
  const safeName = recipientName.trim() || fallbackLabel;
  return text.replace(/\{\{\s*nom\s*\}\}/gi, safeName);
}

function renderFormattedLine(line: string, lineKey: string): ReactNode {
  const parts = line.split(/(\*[^*\n]+\*)/g);
  return (
    <span key={lineKey}>
      {parts.map((part, idx) => {
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <strong key={idx} className="font-semibold">
              {part.slice(1, -1)}
            </strong>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}

function renderFormattedMessage(body: string): ReactNode {
  const lines = body.split('\n');
  return lines.map((line, i) => (
    <span key={i} className="block min-h-[1.15em]">
      {line ? renderFormattedLine(line, `line-${i}`) : '\u00A0'}
    </span>
  ));
}

function getCurrentTimeLabel(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function MessagingSimulation() {
  const [subTab, setSubTab] = useState<SubTab>('simulateur');
  const [audience, setAudience] = useState<AudienceType>('client');
  const [channel, setChannel] = useState<ChannelSelection>('both');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('cli-recu');
  const [recipientName, setRecipientName] = useState<string>(TEMPLATES[0].defaultRecipientName);
  const [phone, setPhone] = useState<string>(TEMPLATES[0].defaultPhone);
  const [email, setEmail] = useState<string>(TEMPLATES[0].defaultEmail);
  const [subject, setSubject] = useState<string>(TEMPLATES[0].subject);
  const [body, setBody] = useState<string>(TEMPLATES[0].body);

  const [deliveryOption, setDeliveryOption] = useState<DeliveryOption>('option2');
  const [option2State, setOption2State] = useState<Option2Availability>('operationnel');
  const [monthlyQuota, setMonthlyQuota] = useState<number>(3000);
  const [dailyQuota, setDailyQuota] = useState<number>(100);
  const [monthlyUsed, setMonthlyUsed] = useState<number>(INITIAL_MONTHLY_USED);
  const [dailyUsed, setDailyUsed] = useState<number>(INITIAL_DAILY_USED);
  const [warningThresholdPct, setWarningThresholdPct] = useState<number>(75);
  const [reserveThresholdPct, setReserveThresholdPct] = useState<number>(90);
  const [protectCriticalOnly, setProtectCriticalOnly] = useState<boolean>(true);
  const [usageByType, setUsageByType] = useState(INITIAL_USAGE_BY_TYPE);

  const [logs, setLogs] = useState<SimulatedLogEntry[]>(INITIAL_LOGS);
  const [logFilter, setLogFilter] = useState<LogFilter>('tous');
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const t of timersRef.current) {
        window.clearTimeout(t);
      }
      timersRef.current = [];
    };
  }, []);

  const currentTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === selectedTemplateId) ?? TEMPLATES[0],
    [selectedTemplateId]
  );

  const audienceTemplates = useMemo(
    () => TEMPLATES.filter((t) => t.audience === audience),
    [audience]
  );

  const applyTemplate = (tpl: MessageTemplate) => {
    setAudience(tpl.audience);
    setSelectedTemplateId(tpl.id);
    setRecipientName(tpl.defaultRecipientName);
    setPhone(tpl.defaultPhone);
    setEmail(tpl.defaultEmail);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setValidationError(null);
    setFeedback(null);
  };

  const handleAudienceChange = (next: AudienceType) => {
    setAudience(next);
    const first = TEMPLATES.find((t) => t.audience === next);
    if (first) applyTemplate(first);
  };

  const fallbackRecipient = audience === 'client' ? 'Client' : 'Utilisateur';
  const resolvedRecipientName = recipientName.trim() || fallbackRecipient;
  const resolvedSubject = useMemo(
    () => resolveTemplateVars(subject, recipientName, fallbackRecipient),
    [subject, recipientName, fallbackRecipient]
  );
  const resolvedBody = useMemo(
    () => resolveTemplateVars(body, recipientName, fallbackRecipient),
    [body, recipientName, fallbackRecipient]
  );

  const phoneDigits = sanitizeWhatsAppDigits(phone);
  const phoneOk = isValidWhatsAppPhone(phone);
  const emailOk = isValidEmail(email);

  const waHref = phoneOk
    ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(resolvedBody.trim())}`
    : undefined;

  const mailtoHref = emailOk
    ? `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(
        resolvedSubject.trim()
      )}&body=${encodeURIComponent(stripWhatsAppBold(resolvedBody.trim()))}`
    : undefined;

  const monthlyPct = Math.min(100, Math.round((monthlyUsed / Math.max(1, monthlyQuota)) * 100));
  const dailyPct = Math.min(100, Math.round((dailyUsed / Math.max(1, dailyQuota)) * 100));
  const monthlyRemaining = Math.max(0, monthlyQuota - monthlyUsed);
  const isWarningQuota = monthlyPct >= warningThresholdPct || dailyPct >= warningThresholdPct;
  const isReserveQuota = monthlyPct >= reserveThresholdPct;
  const isQuotaExhausted = monthlyUsed >= monthlyQuota || dailyUsed >= dailyQuota;

  const getEmailAutoDecision = (
    priority: EmailPriority
  ): { allowed: boolean; reason?: string } => {
    if (deliveryOption === 'option1') {
      return {
        allowed: false,
        reason:
          'Option 1 active : l’envoi assisté (gratuit) s’effectue via « Ouvrir Email » ou « Ouvrir WhatsApp ».',
      };
    }
    if (option2State === 'reserve') {
      return {
        allowed: false,
        reason:
          'Option 2 (envoi automatique d’e-mails) est réservée pour l’instant. Bascule automatique vers l’Option 1 (envoi assisté gratuit).',
      };
    }
    if (option2State === 'hors_service') {
      return {
        allowed: false,
        reason:
          'Option 2 (envoi automatique d’e-mails) est non opérationnelle pour l’instant. Bascule automatique vers l’Option 1 (envoi assisté gratuit).',
      };
    }
    if (isQuotaExhausted) {
      return {
        allowed: false,
        reason:
          monthlyUsed >= monthlyQuota
            ? `Quota mensuel gratuit atteint (${monthlyUsed} / ${monthlyQuota}). Bascule automatique vers l’Option 1.`
            : `Quota journalier gratuit atteint (${dailyUsed} / ${dailyQuota}). Bascule automatique vers l’Option 1.`,
      };
    }
    if (protectCriticalOnly && isReserveQuota && priority !== 'critique') {
      return {
        allowed: false,
        reason: `Seuil de réserve atteint (${monthlyPct}% ≥ ${reserveThresholdPct}%) : cet e-mail non critique est mis en pause pour réserver le solde aux codes OTP et alertes de sécurité. Utilisez l’Option 1 en secours.`,
      };
    }
    return { allowed: true };
  };

  const bumpQuotaSimulation = (addMonthly: number, addDaily = 0) => {
    setMonthlyUsed((prev) => Math.max(0, prev + addMonthly));
    if (addDaily !== 0) {
      setDailyUsed((prev) => Math.max(0, prev + addDaily));
    }
  };

  const resetQuotaSimulation = () => {
    setMonthlyUsed(INITIAL_MONTHLY_USED);
    setDailyUsed(INITIAL_DAILY_USED);
    setUsageByType(INITIAL_USAGE_BY_TYPE);
    setOption2State('operationnel');
    setFeedback('Compteurs de quota et disponibilité Option 2 réinitialisés.');
  };

  const handleSimulateSend = () => {
    setValidationError(null);
    setFeedback(null);

    if (!resolvedBody.trim()) {
      setValidationError('Le contenu du message ne peut pas être vide.');
      return;
    }
    if ((channel === 'whatsapp' || channel === 'both') && !phoneOk) {
      setValidationError('Saisissez un numéro WhatsApp valide (9 à 15 chiffres, ex. +243 81 555 2040).');
      return;
    }
    if ((channel === 'email' || channel === 'both') && !emailOk) {
      setValidationError('Saisissez une adresse e-mail valide pour la simulation e-mail.');
      return;
    }

    const timeLabel = getCurrentTimeLabel();
    const cleanPreview = stripWhatsAppBold(resolvedBody.replace(/\s+/g, ' ').trim()).slice(0, 96);
    const channelsToSend: Array<'whatsapp' | 'email'> =
      channel === 'both' ? ['whatsapp', 'email'] : [channel];

    const newEntries: SimulatedLogEntry[] = [];
    const autoAnimatedIds: string[] = [];
    let emailAutoSent = false;
    let emailFallbackReason: string | undefined;

    for (let idx = 0; idx < channelsToSend.length; idx += 1) {
      const ch = channelsToSend[idx];
      const entryId = `sim-${Date.now()}-${idx}`;

      if (ch === 'email') {
        const decision = getEmailAutoDecision(currentTemplate.priority);
        if (!decision.allowed) {
          emailFallbackReason = decision.reason;
          newEntries.push({
            id: entryId,
            createdAt: timeLabel,
            audience,
            channel: 'email',
            recipientName: resolvedRecipientName,
            destination: email.trim(),
            subject: resolvedSubject.trim(),
            templateTitle: currentTemplate.title,
            preview: cleanPreview,
            status: 'bascule_opt1',
            note: decision.reason,
          });
          continue;
        }
        emailAutoSent = true;
      }

      autoAnimatedIds.push(entryId);
      newEntries.push({
        id: entryId,
        createdAt: timeLabel,
        audience,
        channel: ch,
        recipientName: resolvedRecipientName,
        destination: ch === 'whatsapp' ? phone.trim() : email.trim(),
        subject: ch === 'email' ? resolvedSubject.trim() : undefined,
        templateTitle: currentTemplate.title,
        preview: cleanPreview,
        status: 'en_attente',
        note: ch === 'whatsapp' ? 'Pré-rempli (WhatsApp assisté)' : 'Envoi auto simulé (Option 2)',
      });
    }

    setLogs((prev) => [...newEntries, ...prev]);

    if (emailAutoSent) {
      setMonthlyUsed((prev) => prev + 1);
      setDailyUsed((prev) => prev + 1);
      const bucketKey =
        currentTemplate.priority === 'critique'
          ? 'critique'
          : currentTemplate.priority === 'secondaire'
          ? 'bulletins'
          : currentTemplate.audience === 'utilisateur'
          ? 'rapports'
          : 'recus';
      setUsageByType((prev) =>
        prev.map((row) => (row.key === bucketKey ? { ...row, count: row.count + 1 } : row))
      );
    }

    if (emailFallbackReason) {
      setFeedback(emailFallbackReason);
    } else if (emailAutoSent) {
      setFeedback(
        `Envoi simulé réussi (${channelsToSend
          .map((c) => (c === 'whatsapp' ? 'WhatsApp assisté' : 'Email auto Option 2'))
          .join(' + ')}). Compteur e-mail mis à jour (+1).`
      );
    } else {
      setFeedback(
        'Message WhatsApp simulé (mode assisté). Cliquez sur « Ouvrir WhatsApp » pour envoyer réellement.'
      );
    }

    if (autoAnimatedIds.length > 0) {
      const t1 = window.setTimeout(() => {
        setLogs((prev) =>
          prev.map((item) => (autoAnimatedIds.includes(item.id) ? { ...item, status: 'livre' } : item))
        );
      }, 900);
      const t2 = window.setTimeout(() => {
        setLogs((prev) =>
          prev.map((item) => (autoAnimatedIds.includes(item.id) ? { ...item, status: 'lu' } : item))
        );
      }, 2400);
      timersRef.current.push(t1, t2);
    }
  };

  const handleCopy = async () => {
    try {
      const content =
        channel === 'email'
          ? `${resolvedSubject}\n\n${stripWhatsAppBold(resolvedBody)}`
          : resolvedBody;
      await navigator.clipboard.writeText(content);
      setCopied(true);
      const t = window.setTimeout(() => setCopied(false), 1800);
      timersRef.current.push(t);
    } catch {
      setFeedback('Copie impossible dans ce navigateur. Sélectionnez le texte manuellement.');
    }
  };

  const handleInsertVariable = (token: string) => {
    setBody((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${token}`);
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (logFilter === 'tous') return true;
      if (logFilter === 'bascule') return entry.status === 'bascule_opt1';
      if (logFilter === 'whatsapp' || logFilter === 'email') return entry.channel === logFilter;
      return entry.audience === logFilter;
    });
  }, [logs, logFilter]);

  const currentEmailDecision = getEmailAutoDecision(currentTemplate.priority);
  const showFallbackNotice =
    (channel === 'email' || channel === 'both') &&
    deliveryOption === 'option2' &&
    !currentEmailDecision.allowed;

  return (
    <div className="space-y-6">
      {/* En-tête de section */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Messagerie WhatsApp & Email
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Testez les Options 1 (assistée, 0 USD) et 2 (hybride avec quota e-mail gratuit et alerte
            préventive Super-Admin). Si l’Option 2 est réservée ou indisponible, le simulateur
            bascule automatiquement sur l’Option 1.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
          {[
            { id: 'simulateur' as SubTab, label: 'Simulateur en direct' },
            { id: 'quota' as SubTab, label: 'Quota & Super-Admin' },
            { id: 'modeles' as SubTab, label: 'Modèles & Scénarios' },
            { id: 'propositions' as SubTab, label: 'Propositions' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === item.id
                  ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ================= SIMULATEUR EN DIRECT ================= */}
      {subTab === 'simulateur' && (
        <div className="space-y-6">
          {/* Sélecteur Option 1 / Option 2 + disponibilité simulée */}
          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mode actif :
                </span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryOption('option1');
                      setFeedback(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      deliveryOption === 'option1'
                        ? 'bg-white dark:bg-[#1E222A] text-emerald-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Option 1 · Assisté (0 USD)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeliveryOption('option2');
                      setFeedback(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      deliveryOption === 'option2'
                        ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Option 2 · Hybride (Email auto)
                  </button>
                </div>
              </div>

              {deliveryOption === 'option2' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    État Option 2 :
                  </span>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {(
                      [
                        { id: 'operationnel', label: 'Opérationnel' },
                        { id: 'reserve', label: 'Réservé' },
                        { id: 'hors_service', label: 'Indisponible' },
                      ] as Array<{ id: Option2Availability; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setOption2State(st.id);
                          setFeedback(null);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                          option2State === st.id
                            ? st.id === 'operationnel'
                              ? 'bg-white dark:bg-[#1E222A] text-emerald-700 dark:text-emerald-400 shadow-xs'
                              : 'bg-white dark:bg-[#1E222A] text-amber-700 dark:text-amber-400 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {deliveryOption === 'option2' && option2State === 'operationnel' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                    {monthlyUsed.toLocaleString('fr-FR')} / {monthlyQuota.toLocaleString('fr-FR')}
                  </span>
                  <span>e-mails ce mois ({monthlyPct}%)</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {dailyUsed} / {dailyQuota} aujourd’hui
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Priorité : {priorityLabel(currentTemplate.priority)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('quota')}
                  className="font-semibold brand-text hover:underline cursor-pointer"
                >
                  Ouvrir le quota Super-Admin →
                </button>
              </div>
            )}

            {showFallbackNotice && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    {option2State === 'reserve'
                      ? 'Option 2 réservée pour l’instant'
                      : option2State === 'hors_service'
                      ? 'Option 2 non opérationnelle pour l’instant'
                      : 'Envoi automatique e-mail suspendu (quota / réserve)'}
                  </p>
                  <p className="leading-relaxed">{currentEmailDecision.reason}</p>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Colonne gauche : Compositeur */}
            <div className="lg:col-span-6 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Type de destinataire
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => handleAudienceChange('client')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        audience === 'client'
                          ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" />
                      Client
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAudienceChange('utilisateur')}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        audience === 'utilisateur'
                          ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      Utilisateur
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Canal d’envoi
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setChannel('whatsapp')}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        channel === 'whatsapp'
                          ? 'bg-white dark:bg-[#1E222A] text-emerald-600 dark:text-emerald-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel('email')}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        channel === 'email'
                          ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel('both')}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        channel === 'both'
                          ? 'bg-white dark:bg-[#1E222A] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Les deux
                    </button>
                  </div>
                </div>
              </div>

              {/* Sélection du scénario */}
              <div>
                <label
                  htmlFor="msg-template-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Scénario prêt à l’emploi
                </label>
                <select
                  id="msg-template-select"
                  value={selectedTemplateId}
                  onChange={(e) => {
                    const found = TEMPLATES.find((t) => t.id === e.target.value);
                    if (found) applyTemplate(found);
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40"
                >
                  {audienceTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.category} — {tpl.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Coordonnées */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="msg-recipient-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Nom du destinataire
                  </label>
                  <input
                    id="msg-recipient-name"
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>

                {(channel === 'whatsapp' || channel === 'both') && (
                  <div className={channel === 'whatsapp' ? 'sm:col-span-2' : ''}>
                    <label
                      htmlFor="msg-phone"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Numéro WhatsApp
                    </label>
                    <input
                      id="msg-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+243 81 555 2040"
                      className="w-full h-10 px-3 font-mono-tabular text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                    <p
                      className={`text-[11px] mt-1 ${
                        phoneOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {phoneOk
                        ? `Format international valide (${phoneDigits})`
                        : 'Indiquez 9 à 15 chiffres avec indicatif pays (ex. 243...).'}
                    </p>
                  </div>
                )}

                {(channel === 'email' || channel === 'both') && (
                  <div className={channel === 'email' ? 'sm:col-span-2' : ''}>
                    <label
                      htmlFor="msg-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Adresse e-mail
                    </label>
                    <input
                      id="msg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="client@exemple.cd"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                    <p
                      className={`text-[11px] mt-1 ${
                        emailOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {emailOk ? 'Adresse e-mail valide' : 'Indiquez une adresse e-mail complète.'}
                    </p>
                  </div>
                )}
              </div>

              {(channel === 'email' || channel === 'both') && (
                <div>
                  <label
                    htmlFor="msg-subject"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Objet de l’e-mail
                  </label>
                  <input
                    id="msg-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {/* Corps du message */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="msg-body"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Message (utiliser *mot* pour le gras sur WhatsApp)
                  </label>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {body.length} caractères
                  </span>
                </div>
                <textarea
                  id="msg-body"
                  rows={8}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full p-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1EA8E7]/40"
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                    Insérer :
                  </span>
                  {QUICK_VARIABLES.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => handleInsertVariable(v.token)}
                      className="px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  La balise <span className="font-mono-tabular font-semibold">{'{{nom}}'}</span> est
                  remplacée automatiquement par « {resolvedRecipientName} » dans l’aperçu, la copie
                  et les liens d’envoi.
                </p>
              </div>

              {validationError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
                >
                  {validationError}
                </div>
              )}

              {feedback && (
                <div className="rounded-lg border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/35 px-3.5 py-2.5 text-xs font-medium text-sky-900 dark:text-sky-200">
                  {feedback}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleSimulateSend}
                  className="brand-btn-primary inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg text-white transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Simuler l’envoi
                </button>

                {(channel === 'whatsapp' || channel === 'both') &&
                  (waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Ouvrir WhatsApp
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400">
                      <MessageSquare className="w-3.5 h-3.5" />
                      Numéro requis
                    </span>
                  ))}

                {(channel === 'email' || channel === 'both') &&
                  (mailtoHref ? (
                    <a
                      href={mailtoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Ouvrir Email
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400">
                      <Mail className="w-3.5 h-3.5" />
                      E-mail requis
                    </span>
                  ))}

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer ml-auto"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copié' : 'Copier'}
                </button>
              </div>
            </div>

            {/* Colonne droite : Aperçus temps réel */}
            <div className="lg:col-span-6 space-y-5">
              {(channel === 'whatsapp' || channel === 'both') && (
                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="bg-[#075E54] text-white px-4 py-3 flex items-center gap-3">
                    <ChangeFlowLogo
                      sizeClassName="w-9 h-9"
                      variant="surface"
                      className="rounded-full p-0.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold truncate">Horizon Change · Gombe</p>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      </div>
                      <p className="text-[11px] text-white/80 truncate">
                        Aperçu WhatsApp · Vers {recipientName || 'Destinataire'} ({phone || '—'})
                      </p>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 bg-[#EFEAE2] dark:bg-[#111B21]">
                    <div className="ml-auto max-w-[92%] rounded-xl rounded-tr-xs bg-[#D9FDD3] dark:bg-[#005C4B] text-slate-900 dark:text-slate-50 px-3.5 py-2.5 shadow-xs text-[13px] leading-relaxed break-words">
                      {renderFormattedMessage(resolvedBody)}
                      <div className="flex items-center justify-end gap-1 mt-1.5 text-[10px] text-slate-600 dark:text-emerald-100/80">
                        <span className="font-mono-tabular">{getCurrentTimeLabel()}</span>
                        <CheckCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {(channel === 'email' || channel === 'both') && (
                <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-1 text-xs">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="w-12 font-medium shrink-0">De</span>
                      <span className="text-slate-800 dark:text-slate-200 truncate">
                        Horizon Change &lt;notifications@horizon-rdc.cd&gt;
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="w-12 font-medium shrink-0">À</span>
                      <span className="text-slate-800 dark:text-slate-200 truncate">
                        {resolvedRecipientName} &lt;{email || '—'}&gt;
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span className="w-12 font-medium shrink-0">Objet</span>
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {resolvedSubject || '(Sans objet)'}
                      </span>
                    </div>
                  </div>

                  <div className="brand-bg-banner px-5 py-3 text-white flex items-center gap-2.5">
                    <ChangeFlowLogo
                      sizeClassName="w-7 h-7"
                      variant="surface"
                      className="rounded-lg p-0.5 shrink-0"
                    />
                    <span className="font-display text-sm font-bold tracking-tight">
                      ChangeFlow · Bureau de Change RDC
                    </span>
                  </div>

                  <div className="p-5 text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                    {renderFormattedMessage(resolvedBody)}
                  </div>

                  <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    Horizon Change SARL · Kinshasa, Gombe · RCCM CD/KIN/RCCM/26-B-04120 · Aperçu
                    e-mail simulé
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Journal des envois simulés */}
          <section className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Historique des envois simulés
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {filteredLogs.length} message(s) affiché(s) · Journal local réinitialisé si vous
                  quittez la page
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(
                    [
                      { id: 'tous', label: 'Tous' },
                      { id: 'whatsapp', label: 'WhatsApp' },
                      { id: 'email', label: 'Email' },
                      { id: 'client', label: 'Clients' },
                      { id: 'utilisateur', label: 'Équipe' },
                      { id: 'bascule', label: 'Bascule Opt. 1' },
                    ] as Array<{ id: LogFilter; label: string }>
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLogFilter(f.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                        logFilter === f.id
                          ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {logs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLogs([])}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Vider
                  </button>
                )}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Aucun envoi simulé pour ce filtre. Cliquez sur « Simuler l’envoi » ci-dessus pour
                tester.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {entry.recipientName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.audience === 'client' ? 'Client' : 'Utilisateur'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{entry.destination}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate">
                        {entry.subject ? `${entry.subject} — ` : ''}
                        {entry.preview}
                      </p>
                      {entry.note && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {entry.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <span className="font-mono-tabular text-slate-400">{entry.createdAt}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      {entry.status === 'bascule_opt1' ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Bascule Option 1
                        </span>
                      ) : entry.status === 'en_attente' ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                          <Clock className="w-3.5 h-3.5" />
                          Simulé · Envoi
                        </span>
                      ) : entry.status === 'livre' ? (
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
                          <Check className="w-3.5 h-3.5" />
                          Simulé · Livré
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCheck className="w-3.5 h-3.5" />
                          Simulé · Lu
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================= QUOTA & SUPER-ADMIN ================= */}
      {subTab === 'quota' && (
        <div className="space-y-6">
          {/* Bandeau d'alerte dynamique */}
          {(option2State !== 'operationnel' || isWarningQuota || isQuotaExhausted) ? (
            <div
              role="alert"
              className={`rounded-2xl border px-5 py-4 flex flex-wrap items-start justify-between gap-3 ${
                option2State !== 'operationnel'
                  ? 'border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
                  : isQuotaExhausted
                  ? 'border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-200'
                  : isReserveQuota
                  ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                  : 'border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-bold">
                    {option2State === 'reserve'
                      ? 'Option 2 marquée comme réservée pour l’instant'
                      : option2State === 'hors_service'
                      ? 'Option 2 signalée non opérationnelle'
                      : isQuotaExhausted
                      ? 'Quota gratuit atteint — Bascule automatique vers l’Option 1'
                      : isReserveQuota
                      ? `Zone de réserve OTP atteinte (${monthlyPct}% du quota mensuel)`
                      : `Alerte préventive : ${monthlyPct}% du quota mensuel utilisé (seuil ${warningThresholdPct}%)`}
                  </p>
                  <p className="text-xs opacity-90 leading-relaxed">
                    {option2State !== 'operationnel'
                      ? 'Les demandes d’envoi affichent un signalement clair et orientent automatiquement les équipes vers les boutons manuels WhatsApp / Email (Option 1).'
                      : isQuotaExhausted
                      ? 'Aucun envoi automatique payant ne se déclenche. Les équipes continuent via l’Option 1 jusqu’au renouvellement du quota gratuit.'
                      : isReserveQuota
                      ? protectCriticalOnly
                        ? 'Protection active : les e-mails standards et bulletins sont mis en pause pour garder les derniers envois aux codes OTP et alertes de sécurité.'
                        : 'La protection OTP est désactivée : pensez à l’activer pour éviter de bloquer les codes de vérification.'
                      : `Il reste ${monthlyRemaining.toLocaleString('fr-FR')} e-mail(s) gratuits ce mois-ci. Vous pouvez surveiller la consommation avant de dépasser le palier à 0 USD.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('simulateur')}
                className="text-xs font-semibold underline underline-offset-2 cursor-pointer shrink-0"
              >
                Tester dans le simulateur
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-5 py-4 flex items-center gap-3 text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <p className="text-xs font-medium">
                Consommation saine ({monthlyPct}% du quota mensuel gratuit). Aucune facturation : il
                reste {monthlyRemaining.toLocaleString('fr-FR')} e-mails gratuits ce mois-ci.
              </p>
            </div>
          )}

          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">E-mails ce mois</p>
              <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {monthlyUsed.toLocaleString('fr-FR')}{' '}
                <span className="text-sm font-medium text-slate-400">
                  / {monthlyQuota.toLocaleString('fr-FR')}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {monthlyPct}% · Reste {monthlyRemaining.toLocaleString('fr-FR')}
              </p>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">E-mails aujourd’hui</p>
              <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {dailyUsed}{' '}
                <span className="text-sm font-medium text-slate-400">/ {dailyQuota}</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {dailyPct}% du plafond quotidien gratuit
              </p>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Seuil préventif</p>
              <p className="font-mono-tabular text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {warningThresholdPct}%
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Alerte dès {Math.round((monthlyQuota * warningThresholdPct) / 100).toLocaleString('fr-FR')} e-mails
              </p>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Coût estimé (palier gratuit)</p>
              <p className="font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                0,00 USD
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Sans carte · bascule Option 1 si limite atteinte
              </p>
            </div>
          </div>

          {/* Barre de progression & contrôles Super-Admin */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Jauge mensuelle & simulation de charge
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Déplacez la consommation pour observer l’alerte préventive et la mise en pause
                    des e-mails non critiques.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetQuotaSimulation}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réinitialiser
                </button>
              </div>

              {/* Barre avec repères de seuils */}
              <div className="space-y-2">
                <div className="relative h-4 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isQuotaExhausted
                        ? 'bg-rose-500'
                        : isReserveQuota
                        ? 'bg-amber-500'
                        : isWarningQuota
                        ? 'bg-amber-400'
                        : 'bg-[#1EA8E7]'
                    }`}
                    style={{ width: `${monthlyPct}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-700/80 dark:bg-amber-300/80"
                    style={{ left: `${warningThresholdPct}%` }}
                    title={`Seuil préventif (${warningThresholdPct}%)`}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-rose-700/80 dark:bg-rose-300/80"
                    style={{ left: `${reserveThresholdPct}%` }}
                    title={`Réserve OTP (${reserveThresholdPct}%)`}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>0</span>
                  <span>
                    Seuil préventif : {warningThresholdPct}% (
                    {Math.round((monthlyQuota * warningThresholdPct) / 100).toLocaleString('fr-FR')})
                  </span>
                  <span>
                    Réserve OTP : {reserveThresholdPct}% (
                    {Math.round((monthlyQuota * reserveThresholdPct) / 100).toLocaleString('fr-FR')})
                  </span>
                  <span>{monthlyQuota.toLocaleString('fr-FR')}</span>
                </div>
              </div>

              {/* Boutons de test rapide */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => bumpQuotaSimulation(100, 10)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  +100 e-mails
                </button>
                <button
                  type="button"
                  onClick={() => bumpQuotaSimulation(500, 25)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  +500 e-mails
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOption2State('operationnel');
                    setMonthlyUsed(Math.round((monthlyQuota * warningThresholdPct) / 100));
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/35 cursor-pointer"
                >
                  Tester seuil ({warningThresholdPct}%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOption2State('operationnel');
                    setMonthlyUsed(Math.round((monthlyQuota * (reserveThresholdPct + 2)) / 100));
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/35 cursor-pointer"
                >
                  Tester réserve OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOption2State('operationnel');
                    setMonthlyUsed(monthlyQuota);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/35 cursor-pointer"
                >
                  Tester 100% atteint
                </button>
              </div>
            </div>

            {/* Réglages Super-Admin */}
            <div className="lg:col-span-5 acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Réglages Super-Admin (simulés)
              </h2>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Disponibilité de l’Option 2 (Email auto)
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(
                    [
                      { id: 'operationnel', label: 'Actif' },
                      { id: 'reserve', label: 'Réservé' },
                      { id: 'hors_service', label: 'Hors service' },
                    ] as Array<{ id: Option2Availability; label: string }>
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setOption2State(st.id)}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        option2State === st.id
                          ? 'bg-white dark:bg-[#1E222A] brand-text shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sim-monthly-quota"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Quota mensuel
                  </label>
                  <select
                    id="sim-monthly-quota"
                    value={monthlyQuota}
                    onChange={(e) => setMonthlyQuota(Number(e.target.value))}
                    className="w-full h-10 px-2.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    <option value={500}>500 / mois</option>
                    <option value={1000}>1 000 / mois</option>
                    <option value={3000}>3 000 / mois (gratuit)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sim-daily-quota"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Quota par jour
                  </label>
                  <select
                    id="sim-daily-quota"
                    value={dailyQuota}
                    onChange={(e) => setDailyQuota(Number(e.target.value))}
                    className="w-full h-10 px-2.5 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    <option value={100}>100 / jour</option>
                    <option value={300}>300 / jour</option>
                    <option value={500}>500 / jour</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label
                    htmlFor="sim-warning-threshold"
                    className="font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Seuil d’alerte préventive
                  </label>
                  <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                    {warningThresholdPct}%
                  </span>
                </div>
                <input
                  id="sim-warning-threshold"
                  type="range"
                  min={50}
                  max={85}
                  step={5}
                  value={warningThresholdPct}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setWarningThresholdPct(next);
                    if (next >= reserveThresholdPct) {
                      setReserveThresholdPct(Math.min(98, next + 5));
                    }
                  }}
                  className="w-full accent-[#1EA8E7]"
                />
              </div>

              <label className="flex items-start gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={protectCriticalOnly}
                  onChange={(e) => setProtectCriticalOnly(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 accent-[#1EA8E7]"
                />
                <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>Protéger les codes OTP & alertes sécurité</strong> dès{' '}
                  {reserveThresholdPct}% : met en pause les e-mails non critiques et bascule vers
                  l’Option 1.
                </span>
              </label>
            </div>
          </div>

          {/* Répartition */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Répartition par type de message
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {usageByType.map((row) => (
                  <div key={row.key} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Répartition par bureau de change
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {INITIAL_USAGE_BY_ORG.map((org) => (
                  <div key={org.nom} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-200">{org.nom}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{org.ville}</p>
                    </div>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                      {org.emails} e-mails
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODÈLES & SCÉNARIOS ================= */}
      {subTab === 'modeles' && (
        <div className="space-y-6">
          {(['client', 'utilisateur'] as AudienceType[]).map((aud) => (
            <section key={aud} className="space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {aud === 'client'
                  ? 'Modèles destinés aux Clients'
                  : 'Modèles destinés aux Utilisateurs & à la Direction'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {TEMPLATES.filter((t) => t.audience === aud).map((tpl) => (
                  <div
                    key={tpl.id}
                    className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {tpl.category} · WhatsApp & Email
                      </p>
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">
                        {tpl.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {tpl.summary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[11px] text-slate-400 truncate max-w-[60%]">
                        Ex. {tpl.defaultRecipientName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          applyTemplate(tpl);
                          setSubTab('simulateur');
                        }}
                        className="text-xs font-semibold brand-text hover:underline cursor-pointer"
                      >
                        Tester dans le simulateur →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ================= PROPOSITIONS & DÉPLOIEMENT ================= */}
      {subTab === 'propositions' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Option 1 · Immédiate & Gratuite · {deliveryOption === 'option1' ? 'Active' : 'Secours'}
                </p>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Envoi assisté (wa.me & mailto)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Un clic depuis le reçu ou la fiche client ouvre WhatsApp (ou la messagerie e-mail)
                  avec le message déjà pré-rempli. Le caissier valide puis envoie.
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <li>• Coût : 0 USD / mois, sans abonnement API</li>
                  <li>• Sert aussi de secours si l’Option 2 est réservée ou saturée</li>
                  <li>• Limite : action manuelle (non automatique pour les OTP)</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeliveryOption('option1');
                  setSubTab('simulateur');
                }}
                className="text-xs font-semibold brand-text hover:underline text-left cursor-pointer"
              >
                Tester l’Option 1 dans le simulateur →
              </button>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border-2 border-[#1EA8E7] rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs font-semibold brand-text">
                  Option 2 · Recommandée (Hybride) ·{' '}
                  {option2State === 'operationnel'
                    ? 'Opérationnelle (sim.)'
                    : option2State === 'reserve'
                    ? 'Réservée'
                    : 'Indisponible'}
                </p>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Email automatique + WhatsApp assisté
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Les e-mails (OTP, reçus, alertes sécurité, Rapport Z) partent automatiquement sous
                  le palier gratuit (ex. 3 000/mois) avec suivi du quota Super-Admin. Si l’Option 2
                  est indisponible ou réservée, le système signale l’état et bascule vers l’Option 1.
                </p>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <li>• 0 USD tant que vous restez sous le quota gratuit</li>
                  <li>• Alerte préventive à {warningThresholdPct}% et réserve OTP à {reserveThresholdPct}%</li>
                  <li>• Bascule immédiate sans blocage vers l’Option 1</li>
                </ul>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryOption('option2');
                    setSubTab('simulateur');
                  }}
                  className="text-xs font-semibold brand-text hover:underline cursor-pointer"
                >
                  Tester l’Option 2 →
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('quota')}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                >
                  Voir le quota Super-Admin →
                </button>
              </div>
            </div>

            <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Option 3 · Automatisation complète
              </p>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                WhatsApp Cloud API + Email transactionnel
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Envoi automatique côté serveur des reçus, OTP et alertes via WhatsApp Business
                Cloud API (Meta) et un fournisseur e-mail, avec suivi de statut (envoyé, livré,
                lu) dans le journal d’audit.
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                <li>• Nécessite un compte Meta Business vérifié & modèles approuvés</li>
                <li>• Facturation à la conversation au-delà du quota mensuel gratuit</li>
                <li>• Idéal pour les réseaux multi-agences à fort volume</li>
              </ul>
            </div>
          </div>

          <div className="acorn-card bg-white dark:bg-[#1E222A] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Pourquoi privilégier WhatsApp + Email avant le SMS ?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              En RDC, les passerelles SMS exigent souvent un agrément d’opérateur, coûtent cher par
              message et souffrent parfois de retards de livraison. WhatsApp est déjà utilisé au
              quotidien par les clients comme par les équipes (et accepte des messages riches et
              lisibles), tandis que l’e-mail offre une archive légale gratuite ou très peu chère
              pour les reçus PDF, OTP et Rapports Z.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
