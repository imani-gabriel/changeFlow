import type {
  CalculEchangeResult,
  DashboardSummary,
  Devise,
  TauxEchange,
  TransactionRecord,
} from '../types/exchange';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || `Erreur serveur (${res.status})`);
  }
  return payload as T;
}

export const ApiService = {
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

  // Transactions
  async getTransactions(filters?: {
    dateDebut?: string;
    dateFin?: string;
    devise?: string;
    caissier?: string;
    search?: string;
    limit?: number;
  }): Promise<{ data: TransactionRecord[]; caissiers: string[] }> {
    const params = new URLSearchParams();
    if (filters?.dateDebut) params.set('dateDebut', filters.dateDebut);
    if (filters?.dateFin) params.set('dateFin', filters.dateFin);
    if (filters?.devise) params.set('devise', filters.devise);
    if (filters?.caissier) params.set('caissier', filters.caissier);
    if (filters?.search) params.set('search', filters.search);
    if (filters?.limit) params.set('limit', String(filters.limit));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<{ data: TransactionRecord[]; caissiers: string[] }>(`/api/transactions${qs}`);
  },

  async createTransaction(input: {
    id_devise_source: number;
    id_devise_cible: number;
    montant_source: string;
    nom_caissier: string;
    nom_client?: string;
  }): Promise<TransactionRecord> {
    const res = await request<{ data: TransactionRecord }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.data;
  },
};
