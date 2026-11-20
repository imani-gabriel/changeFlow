export interface Devise {
  id_devise: number;
  code_devise: string;
  nom_devise: string;
  symbole: string;
  actif: number;
  created_at: string;
}

export interface TauxEchange {
  id_taux: number;
  id_devise_source: number;
  id_devise_cible: number;
  code_source: string;
  nom_source: string;
  symbole_source: string;
  code_cible: string;
  nom_cible: string;
  symbole_cible: string;
  taux_conversion: string;
  date_effet: string;
  created_at: string;
  est_actif_actuellement?: boolean;
}

export interface CalculEchangeResult {
  id_taux: number;
  code_source: string;
  symbole_source: string;
  code_cible: string;
  symbole_cible: string;
  montant_source: string;
  taux_conversion: string;
  montant_cible: string;
  date_effet: string;
}

export interface TransactionRecord {
  id_transaction: number;
  reference: string;
  id_taux: number;
  id_devise_source: number;
  id_devise_cible: number;
  code_source: string;
  nom_source: string;
  symbole_source: string;
  code_cible: string;
  nom_cible: string;
  symbole_cible: string;
  taux_conversion: string;
  date_effet_taux: string;
  montant_source: string;
  montant_cible: string;
  date_transaction: string;
  nom_caissier: string;
  nom_client: string;
}

export interface VolumeDeviseJour {
  id_devise: number;
  code_devise: string;
  nom_devise: string;
  symbole: string;
  total_entrees: string;
  total_sorties: string;
  nombre_operations: number;
}

export interface FluxJourSerie {
  jour: string;
  label: string;
  nombre_operations: number;
  volumes_par_devise: Record<string, number>;
}

export interface DashboardSummary {
  date_jour: string;
  total_operations_jour: number;
  total_operations_global: number;
  volumes_aujourd_hui: VolumeDeviseJour[];
  dernieres_transactions: TransactionRecord[];
  taux_actifs: TauxEchange[];
  serie_7_jours: FluxJourSerie[];
}
