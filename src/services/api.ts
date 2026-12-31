import type {
  AdminOrganisationSummary,
  AdminOverviewKpis,
  AdminUsageAnalytics,
  AgenceRecord,
  AgenceZoneSummary,
  AlerteConformiteRecord,
  AuditAdminEntry,
  AuditLogEntry,
  AuthStatus,
  BackupInfo,
  BillingCurrencyRdc,
  BillingCycle,
  CaisseSession,
  CalculEchangeResult,
  ClientKycRecord,
  ClientTypeRdc,
  CoffreMouvementRecord,
  DashboardSummary,
  DeclarationBccSummary,
  Devise,
  EmailOption2Mode,
  EmailQuotaStatus,
  GeneratedQrKeyPayload,
  MouvementCaisse,
  PaiementAbonnementRecord,
  PaymentOperatorRdc,
  PermissionCode,
  PieceIdentiteType,
  PublicShopShowcase,
  RapportZSummary,
  SaasPlanRecord,
  SaasPricingCatalog,
  ShopModulesConfig,
  ShopProfile,
  ShopUser,
  SubscriptionPlan,
  SuperAdminStatus,
  SuperAdminUser,
  TauxEchange,
  TenantContextSummary,
  TransactionRecord,
  TransfertInterAgenceRecord,
  TreasuryOverview,
  TvDisplayPayload,
  TypeMouvementCaisse,
  TypeMouvementCoffre,
  UserRole,
  VaultOverview,
} from '../types/exchange';

// Jeton Bearer conservé uniquement en mémoire JavaScript (jamais dans localStorage/sessionStorage)
let inMemoryToken: string | null = null;
let sessionReplacedListener: ((message: string) => void) | null = null;
let adminSessionReplacedListener: ((message: string) => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function onSessionReplaced(listener: ((message: string) => void) | null): void {
  sessionReplacedListener = listener;
}

export function onAdminSessionReplaced(listener: ((message: string) => void) | null): void {
  adminSessionReplacedListener = listener;
}

function handleUserSessionReplaced(res: Response, payload: { error?: string; code?: string }): void {
  if (res.status === 401 && payload?.code === 'SESSION_REPLACED') {
    inMemoryToken = null;
    sessionReplacedListener?.(
      payload.error || 'Votre compte a été ouvert sur un autre appareil. Cette session a été fermée.'
    );
  }
}

function handleAdminSessionReplaced(res: Response, payload: { error?: string; code?: string }): void {
  if (res.status === 401 && payload?.code === 'SESSION_REPLACED') {
    inMemoryAdminToken = null;
    adminSessionReplacedListener?.(
      payload.error || 'La console éditeur a été ouverte sur un autre appareil. Cette session a été fermée.'
    );
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) ?? {}),
  };

  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    handleUserSessionReplaced(res, payload);
    throw new Error(payload?.error || `Erreur serveur (${res.status})`);
  }
  return payload as T;
}

export const ApiService = {
  // Authentification, Clé QR & PIN Opérateur
  async getAuthStatus(): Promise<AuthStatus> {
    const res = await request<{ data: AuthStatus }>('/api/auth/status');
    return res.data;
  },

  async adminLogin(pin: string): Promise<{ token: string; user: ShopUser }> {
    const res = await request<{ data: { token: string; user: ShopUser } }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    setAuthToken(res.data.token);
    return res.data;
  },

  async qrLogin(qrKey: string): Promise<{ token: string; user: ShopUser }> {
    const res = await request<{ data: { token: string; user: ShopUser } }>('/api/auth/qr-login', {
      method: 'POST',
      body: JSON.stringify({ qr_key: qrKey }),
    });
    setAuthToken(res.data.token);
    return res.data;
  },

  async userPinLogin(identifiant: string, pin: string): Promise<{ token: string; user: ShopUser }> {
    const res = await request<{ data: { token: string; user: ShopUser } }>('/api/auth/user-login', {
      method: 'POST',
      body: JSON.stringify({ identifiant, pin }),
    });
    setAuthToken(res.data.token);
    return res.data;
  },

  async setOwnPin(pin: string): Promise<ShopUser> {
    const res = await request<{ data: ShopUser }>('/api/auth/set-pin', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  // Contexte Organisation, Quotas & Essai 14j
  async ownerLogin(
    email: string,
    password: string
  ): Promise<{ token: string; user: ShopUser; organisation: TenantContextSummary | null }> {
    const res = await request<{
      data: { token: string; user: ShopUser; organisation: TenantContextSummary | null };
    }>('/api/auth/owner-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.data.token);
    return res.data;
  },

  async requestSignupOtp(payload: {
    canal: 'email' | 'whatsapp';
    destinataire: string;
    email?: string;
  }): Promise<{
    canal: 'email' | 'whatsapp';
    destinataire: string;
    expires_at: string;
    delivery_mode: 'PREVIEW' | 'PROVIDER';
    reason?: string;
    quota_alert_level?: string;
    preview_code?: string;
  }> {
    const res = await request<{
      data: {
        canal: 'email' | 'whatsapp';
        destinataire: string;
        expires_at: string;
        delivery_mode: 'PREVIEW' | 'PROVIDER';
        reason?: string;
        quota_alert_level?: string;
        preview_code?: string;
      };
    }>('/api/auth/signup/request-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async completeSaasSignup(payload: {
    nom_enseigne: string;
    proprietaire_nom: string;
    email: string;
    telephone: string;
    password: string;
    password_confirmation?: string;
    plan_abonnement: SubscriptionPlan;
    cycle_facturation: BillingCycle;
    canal: 'email' | 'whatsapp';
    destinataire: string;
    otp_code: string;
    nom_agence: string;
    code_agence: string;
    ville: string;
    commune: string;
  }): Promise<{
    token: string;
    user: ShopUser;
    organisation: TenantContextSummary | null;
    agency: AgenceRecord;
  }> {
    const res = await request<{
      data: {
        token: string;
        user: ShopUser;
        organisation: TenantContextSummary | null;
        agency: AgenceRecord;
      };
    }>('/api/auth/signup/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.data.token);
    return res.data;
  },

  async getOrganisationContext(): Promise<TenantContextSummary | null> {
    const res = await request<{ data: TenantContextSummary | null }>('/api/organisation/context');
    return res.data;
  },

  async getOrganisationPayments(): Promise<PaiementAbonnementRecord[]> {
    const res = await request<{ data: PaiementAbonnementRecord[] }>('/api/organisation/payments');
    return res.data;
  },

  async getPublicPlans(): Promise<SaasPricingCatalog> {
    const res = await request<{ data: SaasPricingCatalog }>('/api/plans/public');
    return res.data;
  },

  async requestPaymentActivation(payload: {
    plan_abonnement: SubscriptionPlan;
    cycle_facturation: BillingCycle;
    devise_paiement: BillingCurrencyRdc;
    operateur: PaymentOperatorRdc;
    numero_source: string;
  }): Promise<PaiementAbonnementRecord> {
    const res = await request<{ data: PaiementAbonnementRecord }>(
      '/api/organisation/payment-request',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  },

  // Modules activables & Abonnement
  async getModulesConfig(): Promise<ShopModulesConfig> {
    const res = await request<{ data: ShopModulesConfig }>('/api/modules');
    return res.data;
  },

  async updateModulesConfig(
    input: Partial<ShopModulesConfig> & { apply_preset?: SubscriptionPlan }
  ): Promise<ShopModulesConfig> {
    const res = await request<{ data: ShopModulesConfig }>('/api/modules', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Dashboard
  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await request<{ data: DashboardSummary }>('/api/dashboard/summary');
    return res.data;
  },

  // Devises
  async getDevises(onlyActive = false): Promise<Devise[]> {
    const query = onlyActive ? '?actif=1' : '';
    const res = await request<{ data: Devise[] }>(`/api/devises${query}`);
    return res.data;
  },

  async createDevise(input: {
    code_devise: string;
    nom_devise: string;
    symbole: string;
    actif?: boolean;
  }): Promise<Devise> {
    const res = await request<{ data: Devise }>('/api/devises', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updateDevise(
    id: number,
    input: { code_devise?: string; nom_devise?: string; symbole?: string; actif?: boolean }
  ): Promise<Devise> {
    const res = await request<{ data: Devise }>(`/api/devises/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Taux d'échange
  async getActiveRates(): Promise<TauxEchange[]> {
    const res = await request<{ data: TauxEchange[] }>('/api/taux/actifs');
    return res.data;
  },

  async getRateHistory(filters?: { source?: number; cible?: number }): Promise<TauxEchange[]> {
    const params = new URLSearchParams();
    if (filters?.source) params.set('source', String(filters.source));
    if (filters?.cible) params.set('cible', String(filters.cible));
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await request<{ data: TauxEchange[] }>(`/api/taux/historique${qs}`);
    return res.data;
  },

  async calculateExchange(
    source: number,
    cible: number,
    montant: string | number
  ): Promise<CalculEchangeResult> {
    const params = new URLSearchParams({
      source: String(source),
      cible: String(cible),
      montant: String(montant),
    });
    const res = await request<{ data: CalculEchangeResult }>(`/api/taux/calculer?${params.toString()}`);
    return res.data;
  },

  async createRate(input: {
    id_devise_source: number;
    id_devise_cible: number;
    taux_conversion: string;
    date_effet?: string;
  }): Promise<TauxEchange> {
    const res = await request<{ data: TauxEchange }>('/api/taux', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Transactions & Extourne
  async getTransactions(filters?: {
    dateDebut?: string;
    dateFin?: string;
    devise?: string;
    caissier?: string;
    search?: string;
    limit?: number;
    idAgence?: number;
  }): Promise<{ data: TransactionRecord[]; caissiers: string[] }> {
    const params = new URLSearchParams();
    if (filters?.dateDebut) params.set('dateDebut', filters.dateDebut);
    if (filters?.dateFin) params.set('dateFin', filters.dateFin);
    if (filters?.devise) params.set('devise', filters.devise);
    if (filters?.caissier) params.set('caissier', filters.caissier);
    if (filters?.search) params.set('search', filters.search);
    if (filters?.limit) params.set('limit', String(filters.limit));
    if (filters?.idAgence) params.set('idAgence', String(filters.idAgence));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<{ data: TransactionRecord[]; caissiers: string[] }>(`/api/transactions${qs}`);
  },

  async createTransaction(input: {
    id_devise_source: number;
    id_devise_cible: number;
    montant_source: string;
    nom_caissier: string;
    nom_client?: string;
    id_client?: number | null;
    taux_negocie?: string;
    frais_commission?: string;
    motif_taux_negocie?: string;
  }): Promise<TransactionRecord> {
    const res = await request<{ data: TransactionRecord }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async cancelTransaction(id: number, motif: string): Promise<TransactionRecord> {
    const res = await request<{ data: TransactionRecord }>(`/api/transactions/${id}/annuler`, {
      method: 'POST',
      body: JSON.stringify({ motif }),
    });
    return res.data;
  },

  async fetchTransactionPdfBlobUrl(id: number, download = false): Promise<string> {
    const headers: Record<string, string> = {};
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
    const qs = download ? '?download=1' : '';
    const res = await fetch(`/api/transactions/${id}/pdf${qs}`, { headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      handleUserSessionReplaced(res, payload);
      throw new Error(payload?.error || `Impossible de générer le PDF (${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  // Caisse & Trésorerie
  async getTreasuryOverview(filters?: {
    idSession?: number;
    idDevise?: number;
    idAgence?: number;
  }): Promise<TreasuryOverview> {
    const params = new URLSearchParams();
    if (filters?.idSession) params.set('idSession', String(filters.idSession));
    if (filters?.idDevise) params.set('idDevise', String(filters.idDevise));
    if (filters?.idAgence) params.set('idAgence', String(filters.idAgence));
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await request<{ data: TreasuryOverview }>(`/api/treasury/overview${qs}`);
    return res.data;
  },

  async openTreasurySession(input: {
    notes_ouverture?: string;
    reporter_soldes?: boolean;
    dotations?: Array<{ id_devise: number; montant: string }>;
  }): Promise<CaisseSession> {
    const res = await request<{ data: CaisseSession }>('/api/treasury/open', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async addTreasuryMovement(input: {
    id_devise: number;
    type_mouvement: TypeMouvementCaisse;
    sens?: 'ENTREE' | 'SORTIE';
    montant: string;
    motif: string;
    reference_liee?: string;
  }): Promise<MouvementCaisse> {
    const res = await request<{ data: MouvementCaisse }>('/api/treasury/movements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async closeTreasurySession(input: {
    notes_cloture?: string;
    billetages?: Array<{
      id_devise: number;
      coupures: Array<{ coupure: number; quantite: number }>;
    }>;
  }): Promise<CaisseSession> {
    const res = await request<{ data: CaisseSession }>('/api/treasury/close', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Audit & Sauvegarde BDD
  async getAuditLogs(limit = 120): Promise<AuditLogEntry[]> {
    const res = await request<{ data: AuditLogEntry[] }>(`/api/audit?limit=${limit}`);
    return res.data;
  },

  // Lot 2 : Répertoire Clients & Conformité KYC
  async getClients(filters?: { search?: string; actif?: boolean }): Promise<ClientKycRecord[]> {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.actif) params.set('actif', '1');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await request<{ data: ClientKycRecord[] }>(`/api/clients${qs}`);
    return res.data;
  },

  async getClientById(
    id: number
  ): Promise<{ client: ClientKycRecord; transactions: TransactionRecord[] }> {
    const res = await request<{
      data: { client: ClientKycRecord; transactions: TransactionRecord[] };
    }>(`/api/clients/${id}`);
    return res.data;
  },

  async createClient(input: {
    nom_complet: string;
    type_client: ClientTypeRdc;
    telephone?: string;
    email?: string;
    adresse?: string;
    type_piece?: PieceIdentiteType;
    numero_piece?: string;
    date_expiration_piece?: string;
    statut_vip?: boolean;
    bonus_taux_pct?: string;
    notes?: string;
    actif?: boolean;
  }): Promise<ClientKycRecord> {
    const res = await request<{ data: ClientKycRecord }>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updateClient(
    id: number,
    input: Partial<{
      nom_complet: string;
      type_client: ClientTypeRdc;
      telephone: string;
      email: string;
      adresse: string;
      type_piece: PieceIdentiteType;
      numero_piece: string;
      date_expiration_piece: string;
      statut_vip: boolean;
      bonus_taux_pct: string;
      notes: string;
      actif: boolean;
    }>
  ): Promise<ClientKycRecord> {
    const res = await request<{ data: ClientKycRecord }>(`/api/clients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Lot 2 : Alertes Conformité LBC/FT
  async getComplianceAlerts(statut = 'TOUTES'): Promise<AlerteConformiteRecord[]> {
    const params = new URLSearchParams();
    if (statut && statut !== 'TOUTES') params.set('statut', statut);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await request<{ data: AlerteConformiteRecord[] }>(`/api/compliance/alerts${qs}`);
    return res.data;
  },

  async resolveComplianceAlert(
    id: number,
    input: { statut: 'VERIFIEE' | 'CLASSEE'; note_traitement: string }
  ): Promise<AlerteConformiteRecord> {
    const res = await request<{ data: AlerteConformiteRecord }>(
      `/api/compliance/alerts/${id}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    return res.data;
  },

  // Lot 2 : Rapport Z & Rentabilité
  async getRapportZ(date?: string): Promise<RapportZSummary> {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    const res = await request<{ data: RapportZSummary }>(`/api/reports/rapport-z${qs}`);
    return res.data;
  },

  async fetchRapportZPdfBlobUrl(date?: string, download = false): Promise<string> {
    const headers: Record<string, string> = {};
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (download) params.set('download', '1');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`/api/reports/rapport-z/pdf${qs}`, { headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      handleUserSessionReplaced(res, payload);
      throw new Error(payload?.error || `Impossible de générer le Rapport Z PDF (${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async getBackupInfo(): Promise<BackupInfo> {
    const res = await request<{ data: BackupInfo }>('/api/backup/info');
    return res.data;
  },

  async downloadDatabaseBackupBlob(): Promise<{ blobUrl: string; filename: string }> {
    const headers: Record<string, string> = {};
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
    const res = await fetch('/api/backup/download', { headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      handleUserSessionReplaced(res, payload);
      throw new Error(payload?.error || `Échec de la sauvegarde (${res.status})`);
    }
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || 'changeflow-backup.sqlite';
    const blob = await res.blob();
    return { blobUrl: URL.createObjectURL(blob), filename };
  },

  // Utilisateurs & Clés QR
  async getUsers(): Promise<{
    data: ShopUser[];
    role_defaults: Record<UserRole, PermissionCode[]>;
  }> {
    return request<{
      data: ShopUser[];
      role_defaults: Record<UserRole, PermissionCode[]>;
    }>('/api/users');
  },

  async createUser(input: {
    nom_complet: string;
    identifiant: string;
    telephone?: string;
    guichet?: string;
    role: UserRole;
    permissions: PermissionCode[];
    plafond_operation: string;
    plafond_journalier: string;
    client_obligatoire_seuil: string;
    peut_imprimer_duplicata: boolean;
    actif: boolean;
    id_agence?: number | null;
    acces_toutes_agences?: boolean;
  }): Promise<ShopUser> {
    const res = await request<{ data: ShopUser }>('/api/users', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updateUser(
    id: number,
    input: Partial<{
      nom_complet: string;
      identifiant: string;
      telephone: string;
      guichet: string;
      role: UserRole;
      permissions: PermissionCode[];
      plafond_operation: string;
      plafond_journalier: string;
      client_obligatoire_seuil: string;
      peut_imprimer_duplicata: boolean;
      actif: boolean;
      id_agence: number | null;
      acces_toutes_agences: boolean;
    }>
  ): Promise<ShopUser> {
    const res = await request<{ data: ShopUser }>(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async generateUserQr(id: number): Promise<GeneratedQrKeyPayload> {
    const res = await request<{ data: GeneratedQrKeyPayload }>(`/api/users/${id}/qr`, {
      method: 'POST',
    });
    return res.data;
  },

  async resetUserPin(id: number): Promise<ShopUser> {
    const res = await request<{ data: ShopUser }>(`/api/users/${id}/reset-pin`, {
      method: 'POST',
    });
    return res.data;
  },

  // Fiche Commerciale & Vitrine Publique (RDC)
  async getPublicShopShowcase(): Promise<PublicShopShowcase> {
    const res = await request<{ data: PublicShopShowcase }>('/api/shop/public');
    return res.data;
  },

  async getShopProfile(): Promise<ShopProfile> {
    const res = await request<{ data: ShopProfile }>('/api/shop');
    return res.data;
  },

  async updateShopProfile(input: Partial<ShopProfile>): Promise<ShopProfile> {
    const res = await request<{ data: ShopProfile }>('/api/shop', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async getShopPublicQr(): Promise<{ qr_data_url: string; url: string }> {
    const res = await request<{ data: { qr_data_url: string; url: string } }>('/api/shop/qr');
    return res.data;
  },

  // Lot 3 : Multi-Agences & Transferts Inter-Sites
  async getAgencies(): Promise<AgenceRecord[]> {
    const res = await request<{ data: AgenceRecord[] }>('/api/agencies');
    return res.data;
  },

  async getAgencySummaries(): Promise<AgenceZoneSummary[]> {
    const res = await request<{ data: AgenceZoneSummary[] }>('/api/agencies/summary');
    return res.data;
  },

  async createAgency(input: {
    code_agence: string;
    nom_agence: string;
    ville?: string;
    commune?: string;
    adresse?: string;
    telephone?: string;
    responsable?: string;
    est_siege?: boolean;
    taux_independant?: boolean;
    actif?: boolean;
  }): Promise<AgenceRecord> {
    const res = await request<{ data: AgenceRecord }>('/api/agencies', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updateAgency(
    id: number,
    input: Partial<{
      code_agence: string;
      nom_agence: string;
      ville: string;
      commune: string;
      adresse: string;
      telephone: string;
      responsable: string;
      est_siege: boolean;
      taux_independant: boolean;
      actif: boolean;
    }>
  ): Promise<AgenceRecord> {
    const res = await request<{ data: AgenceRecord }>(`/api/agencies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async getAgencyTransfers(): Promise<TransfertInterAgenceRecord[]> {
    const res = await request<{ data: TransfertInterAgenceRecord[] }>('/api/agencies/transfers');
    return res.data;
  },

  async createAgencyTransfer(input: {
    id_agence_source: number;
    id_agence_cible: number;
    id_devise: number;
    montant: string;
    motif: string;
  }): Promise<TransfertInterAgenceRecord> {
    const res = await request<{ data: TransfertInterAgenceRecord }>('/api/agencies/transfers', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async resolveAgencyTransfer(
    id: number,
    statut: 'RECU' | 'ANNULE',
    note_reception: string
  ): Promise<TransfertInterAgenceRecord> {
    const res = await request<{ data: TransfertInterAgenceRecord }>(
      `/api/agencies/transfers/${id}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ statut, note_reception }),
      }
    );
    return res.data;
  },

  // Lot 3 : Coffre-Fort & Réserves de Devises
  async getVaultOverview(): Promise<VaultOverview> {
    const res = await request<{ data: VaultOverview }>('/api/vault/overview');
    return res.data;
  },

  async addVaultMovement(input: {
    id_agence?: number | null;
    id_devise: number;
    type_mouvement: TypeMouvementCoffre;
    sens?: 'ENTREE' | 'SORTIE';
    montant: string;
    motif: string;
    reference_piece?: string;
  }): Promise<CoffreMouvementRecord> {
    const res = await request<{ data: CoffreMouvementRecord }>('/api/vault/movements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updateVaultThreshold(
    idDevise: number,
    input: { seuil_alerte_bas: string; reserve_cible: string }
  ): Promise<VaultOverview> {
    const res = await request<{ data: VaultOverview }>(`/api/vault/thresholds/${idDevise}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Lot 3 : Écran TV Cours du Jour
  async getTvDisplay(): Promise<TvDisplayPayload> {
    const res = await request<{ data: TvDisplayPayload }>('/api/tv/display');
    return res.data;
  },

  async updateTvSettings(input: {
    message_defilant?: string;
    spread_pct?: string;
  }): Promise<TvDisplayPayload> {
    const res = await request<{ data: TvDisplayPayload }>('/api/tv/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  // Lot 3 : Exports Réglementaires BCC / DGI
  async getBccSummary(dateDebut?: string, dateFin?: string): Promise<DeclarationBccSummary> {
    const params = new URLSearchParams();
    if (dateDebut) params.set('dateDebut', dateDebut);
    if (dateFin) params.set('dateFin', dateFin);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await request<{ data: DeclarationBccSummary }>(`/api/exports/bcc/summary${qs}`);
    return res.data;
  },

  async downloadBccCsvBlob(
    dateDebut?: string,
    dateFin?: string
  ): Promise<{ blobUrl: string; filename: string }> {
    const headers: Record<string, string> = {};
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
    const params = new URLSearchParams();
    if (dateDebut) params.set('dateDebut', dateDebut);
    if (dateFin) params.set('dateFin', dateFin);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`/api/exports/bcc/csv${qs}`, { headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      handleUserSessionReplaced(res, payload);
      throw new Error(payload?.error || `Échec export CSV (${res.status})`);
    }
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || 'Registre-Changes-BCC.csv';
    const blob = await res.blob();
    return { blobUrl: URL.createObjectURL(blob), filename };
  },

  async fetchBccPdfBlobUrl(
    dateDebut?: string,
    dateFin?: string,
    download = false
  ): Promise<string> {
    const headers: Record<string, string> = {};
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
    const params = new URLSearchParams();
    if (dateDebut) params.set('dateDebut', dateDebut);
    if (dateFin) params.set('dateFin', dateFin);
    if (download) params.set('download', '1');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`/api/exports/bcc/pdf${qs}`, { headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      handleUserSessionReplaced(res, payload);
      throw new Error(payload?.error || `Impossible de générer le PDF BCC (${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
};

// Session Bearer Super-Admin strictement séparée de celle des bureaux de change
let inMemoryAdminToken: string | null = null;

async function adminRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) ?? {}),
  };
  if (inMemoryAdminToken) {
    headers['Authorization'] = `Bearer ${inMemoryAdminToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    handleAdminSessionReplaced(res, payload);
    throw new Error(payload?.error || `Erreur console éditeur (${res.status})`);
  }
  return payload as T;
}

export const SuperAdminApiService = {
  async getStatus(): Promise<SuperAdminStatus> {
    const res = await adminRequest<{ data: SuperAdminStatus }>('/api/admin/status');
    return res.data;
  },

  async login(passcode: string, email?: string, nomComplet?: string): Promise<{ token: string; admin: SuperAdminUser }> {
    const res = await adminRequest<{ data: { token: string; admin: SuperAdminUser } }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: JSON.stringify({ passcode, email, nom_complet: nomComplet }),
      }
    );
    inMemoryAdminToken = res.data.token;
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await adminRequest('/api/admin/logout', { method: 'POST' });
    } finally {
      inMemoryAdminToken = null;
    }
  },

  async getOverview(): Promise<AdminOverviewKpis> {
    const res = await adminRequest<{ data: AdminOverviewKpis }>('/api/admin/overview');
    return res.data;
  },

  async getAnalytics(days = 14): Promise<AdminUsageAnalytics> {
    const res = await adminRequest<{ data: AdminUsageAnalytics }>(
      `/api/admin/analytics?days=${days}`
    );
    return res.data;
  },

  async listOrganisations(): Promise<AdminOrganisationSummary[]> {
    const res = await adminRequest<{ data: AdminOrganisationSummary[] }>('/api/admin/organisations');
    return res.data;
  },

  async updateOrganisation(
    id: number,
    input: {
      plan_abonnement?: SubscriptionPlan;
      statut_abonnement?: string;
      max_shops?: number | null | '';
      prolonger_jours?: number;
      notes_support?: string;
    }
  ): Promise<AdminOrganisationSummary> {
    const res = await adminRequest<{ data: AdminOrganisationSummary }>(
      `/api/admin/organisations/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      }
    );
    return res.data;
  },

  async listPayments(): Promise<PaiementAbonnementRecord[]> {
    const res = await adminRequest<{ data: PaiementAbonnementRecord[] }>('/api/admin/payments');
    return res.data;
  },

  async resolvePayment(
    id: number,
    action: 'VALIDE' | 'ECHOUE',
    noteAdmin = ''
  ): Promise<PaiementAbonnementRecord> {
    const res = await adminRequest<{ data: PaiementAbonnementRecord }>(
      `/api/admin/payments/${id}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ action, note_admin: noteAdmin }),
      }
    );
    return res.data;
  },

  async getPlans(): Promise<SaasPricingCatalog> {
    const res = await adminRequest<{ data: SaasPricingCatalog }>('/api/admin/plans');
    return res.data;
  },

  async updatePlansConfig(input: {
    devise_facturation_defaut: BillingCurrencyRdc;
    taux_usd_cdf_saas: string | number;
    auto_recalc_cdf?: boolean;
  }): Promise<SaasPricingCatalog> {
    const res = await adminRequest<{ data: SaasPricingCatalog }>('/api/admin/plans-config', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async updatePlan(
    plan: SubscriptionPlan,
    input: {
      label?: string;
      description?: string;
      devise_defaut?: BillingCurrencyRdc;
      prix_mensuel_usd?: string | number;
      prix_annuel_usd?: string | number;
      prix_mensuel_cdf?: string | number;
      prix_annuel_cdf?: string | number;
      max_shops?: number | null | '';
      actif?: boolean;
    }
  ): Promise<SaasPlanRecord> {
    const res = await adminRequest<{ data: SaasPlanRecord }>(`/api/admin/plans/${plan}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async listAudit(limit = 100): Promise<AuditAdminEntry[]> {
    const res = await adminRequest<{ data: AuditAdminEntry[] }>(`/api/admin/audit?limit=${limit}`);
    return res.data;
  },

  async listBackups(): Promise<{
    info: BackupInfo;
    files: Array<{ filename: string; size_bytes: number; created_at: string }>;
  }> {
    const res = await adminRequest<{
      data: {
        info: BackupInfo;
        files: Array<{ filename: string; size_bytes: number; created_at: string }>;
      };
    }>('/api/admin/backups');
    return res.data;
  },

  async runBackup(): Promise<{ filename: string; size_bytes: number; created_at: string }> {
    const res = await adminRequest<{
      data: { filename: string; size_bytes: number; created_at: string };
    }>('/api/admin/backups/run', { method: 'POST' });
    return res.data;
  },

  async downloadBackupBlob(filename: string): Promise<string> {
    const headers: Record<string, string> = {};
    if (inMemoryAdminToken) {
      headers['Authorization'] = `Bearer ${inMemoryAdminToken}`;
    }
    const res = await fetch(`/api/admin/backups/${encodeURIComponent(filename)}/download`, {
      headers,
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      handleAdminSessionReplaced(res, payload);
      throw new Error(payload?.error || `Échec téléchargement (${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async getEmailQuota(): Promise<EmailQuotaStatus> {
    const res = await adminRequest<{ data: EmailQuotaStatus }>('/api/admin/email-quota');
    return res.data;
  },

  async updateEmailQuota(input: {
    quota_mensuel?: number;
    quota_journalier?: number;
    seuil_alerte_pct?: number;
    seuil_reserve_otp_pct?: number;
    mode_option2?: EmailOption2Mode;
    whatsapp_otp_actif?: boolean;
  }): Promise<EmailQuotaStatus> {
    const res = await adminRequest<{ data: EmailQuotaStatus }>('/api/admin/email-quota', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },
};
