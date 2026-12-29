export type UserRole = 'ADMIN' | 'SUPERVISEUR' | 'CAISSIER' | 'AUDITEUR';

export type PermissionCode =
  | 'DASHBOARD_VOIR'
  | 'CAISSE_OPERER'
  | 'CAISSE_TRESORERIE'
  | 'JOURNAL_VOIR'
  | 'JOURNAL_EXPORTER'
  | 'TRANSACTIONS_ANNULER'
  | 'TAUX_VOIR'
  | 'TAUX_MODIFIER'
  | 'DEVISES_GERER'
  | 'UTILISATEURS_GERER'
  | 'SHOP_GERER';

export type SubscriptionPlan = 'ESSENTIEL' | 'PRO' | 'ENTREPRISE';

export type ModuleKey =
  | 'caisse_tresorerie'
  | 'controle_solde_strict'
  | 'billetage_cloture'
  | 'extourne_annulation'
  | 'pin_operateur'
  | 'sauvegarde_bdd'
  | 'vitrine_publique'
  | 'repertoire_clients_kyc'
  | 'frais_taux_negocie'
  | 'alertes_conformite_aml'
  | 'comptabilite_rapports_z'
  | 'multi_agences'
  | 'coffre_reserve'
  | 'affichage_ecran_tv'
  | 'exports_reglementaires_bcc';

export interface ShopModulesConfig {
  plan_abonnement: SubscriptionPlan;
  caisse_tresorerie: boolean;
  controle_solde_strict: boolean;
  billetage_cloture: boolean;
  extourne_annulation: boolean;
  pin_operateur: boolean;
  sauvegarde_bdd: boolean;
  vitrine_publique: boolean;
  repertoire_clients_kyc: boolean;
  frais_taux_negocie: boolean;
  alertes_conformite_aml: boolean;
  comptabilite_rapports_z: boolean;
  multi_agences: boolean;
  coffre_reserve: boolean;
  affichage_ecran_tv: boolean;
  exports_reglementaires_bcc: boolean;
  updated_at: string;
}

export type FormeJuridiqueRdc = 'ETS' | 'SARL' | 'SARLU' | 'SA' | 'SAS' | 'SNC' | 'SCS';

export interface ShopProfile {
  id_shop: number;
  nom_commercial: string;
  slogan: string;
  description: string;
  forme_juridique: FormeJuridiqueRdc;
  rccm: string;
  id_nat: string;
  nif: string;
  agrement_bcc: string;
  adresse_physique: string;
  commune: string;
  ville: string;
  province: string;
  telephone: string;
  whatsapp: string;
  email: string;
  site_web: string;
  horaires: string;
  devises_acceptees: string;
  services_proposes: string;
  vitrine_publique_active: boolean;
  afficher_taux_public: boolean;
  updated_at: string;
}

export interface PublicShopShowcase {
  vitrine_publique_active: boolean;
  shop: ShopProfile | null;
  taux_indicatifs: TauxEchange[];
}

export interface ShopUser {
  id_utilisateur: number;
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
  premiere_connexion_requise: boolean;
  has_pin: boolean;
  has_pending_qr: boolean;
  qr_token_expires_at: string | null;
  qr_generated_at: string | null;
  derniere_connexion: string | null;
  created_at: string;
  operations_aujourd_hui?: number;
  operations_total?: number;
  id_organisation?: number;
  id_agence?: number | null;
  acces_toutes_agences?: boolean;
}

export interface GeneratedQrKeyPayload {
  user: ShopUser;
  qr_key: string;
  qr_data_url: string;
  expires_at: string;
}

export interface AuthStatus {
  admin_pin_configured: boolean;
  using_env_pin: boolean;
  pin_operateur_actif: boolean;
  mode_deploiement?: DeploymentMode;
  whatsapp_otp_actif?: boolean;
  authenticated: boolean;
  user: ShopUser | null;
  organisation?: TenantContextSummary | null;
}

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
  taux_standard?: string;
  taux_applique?: string;
  frais_commission?: string;
  montant_cible: string;
  date_effet: string;
}

export type TransactionStatut = 'VALIDEE' | 'ANNULEE';

export interface TransactionRecord {
  id_transaction: number;
  reference: string;
  id_taux: number;
  id_utilisateur: number | null;
  id_client: number | null;
  id_devise_source: number;
  id_devise_cible: number;
  code_source: string;
  nom_source: string;
  symbole_source: string;
  code_cible: string;
  nom_cible: string;
  symbole_cible: string;
  taux_conversion: string;
  taux_standard: string;
  taux_applique: string;
  frais_commission: string;
  motif_taux_negocie: string;
  date_effet_taux: string;
  montant_source: string;
  montant_cible: string;
  date_transaction: string;
  nom_caissier: string;
  nom_client: string;
  statut: TransactionStatut;
  annulee_at: string | null;
  motif_annulation: string | null;
  id_agence?: number | null;
  code_agence?: string | null;
  nom_agence?: string | null;
}

export type TypeMouvementCaisse =
  | 'OUVERTURE'
  | 'APPROVISIONNEMENT'
  | 'VERSEMENT_BANQUE'
  | 'DEPENSE'
  | 'AJUSTEMENT'
  | 'ECHANGE_ENTREE'
  | 'ECHANGE_SORTIE'
  | 'EXTOURNE_ENTREE'
  | 'EXTOURNE_SORTIE';

export interface CaisseSession {
  id_session: number;
  date_jour: string;
  statut: 'OUVERTE' | 'CLOTUREE';
  id_utilisateur_ouverture: number | null;
  nom_ouverture: string;
  id_utilisateur_cloture: number | null;
  nom_cloture: string | null;
  notes_ouverture: string;
  notes_cloture: string;
  opened_at: string;
  closed_at: string | null;
  id_agence?: number | null;
}

export interface SoldeDeviseCaisse {
  id_devise: number;
  code_devise: string;
  nom_devise: string;
  symbole: string;
  total_entrees: string;
  total_sorties: string;
  solde_actuel: string;
}

export interface MouvementCaisse {
  id_mouvement: number;
  id_session: number;
  id_devise: number;
  code_devise: string;
  symbole: string;
  type_mouvement: TypeMouvementCaisse;
  sens: 'ENTREE' | 'SORTIE';
  montant: string;
  motif: string;
  reference_liee: string;
  id_utilisateur: number | null;
  nom_operateur: string;
  created_at: string;
}

export interface BilletageLigne {
  coupure: number;
  quantite: number;
  sous_total: string;
}

export interface BilletageCloture {
  id_billetage: number;
  id_session: number;
  id_devise: number;
  code_devise: string;
  symbole: string;
  details_coupures: BilletageLigne[];
  total_compte: string;
  solde_theorique: string;
  ecart: string;
  created_at: string;
}

export interface TreasuryOverview {
  session_active: CaisseSession | null;
  dernieres_sessions: CaisseSession[];
  soldes: SoldeDeviseCaisse[];
  mouvements_recents: MouvementCaisse[];
  billetages_recents: BilletageCloture[];
}

export interface AuditLogEntry {
  id_audit: number;
  id_utilisateur: number | null;
  nom_utilisateur: string;
  action: string;
  cible_type: string;
  cible_id: string;
  details: string;
  created_at: string;
}

export interface BackupInfo {
  db_size_bytes: number;
  transactions_count: number;
  users_count: number;
  mouvements_count: number;
  last_backup_at: string | null;
  last_backup_by: string | null;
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

export type ClientTypeRdc = 'PARTICULIER' | 'ENTREPRISE';
export type PieceIdentiteType =
  | ''
  | 'CARTE_ELECTEUR'
  | 'PASSEPORT'
  | 'PERMIS'
  | 'CARTE_IDENTITE'
  | 'RCCM';

export interface ClientKycRecord {
  id_client: number;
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
  created_at: string;
  updated_at: string;
  nb_operations?: number;
  volume_usd_cumule?: string;
  derniere_operation_at?: string | null;
}

export type AlerteSeverite = 'INFO' | 'ATTENTION' | 'CRITIQUE';
export type AlerteStatut = 'OUVERTE' | 'VERIFIEE' | 'CLASSEE';

export interface AlerteConformiteRecord {
  id_alerte: number;
  type_alerte: string;
  severite: AlerteSeverite;
  id_transaction: number | null;
  reference_tx: string;
  id_client: number | null;
  nom_client: string;
  montant_usd_equiv: string;
  description: string;
  statut: AlerteStatut;
  traitee_par: string | null;
  note_traitement: string;
  traitee_at: string | null;
  created_at: string;
}

export interface DeviseRapportZRow {
  id_devise: number;
  code_devise: string;
  nom_devise: string;
  symbole: string;
  entrees_change: string;
  sorties_change: string;
  frais_percus: string;
  marge_estimee_devise: string;
  marge_estimee_usd: string;
  solde_caisse_theorique: string;
  ecart_billetage: string;
  nb_operations: number;
}

export interface CaissierRapportZRow {
  nom_caissier: string;
  nb_validees: number;
  nb_annulees: number;
  volume_usd_estime: string;
  frais_usd_estime: string;
}

export interface RapportZSummary {
  date_rapport: string;
  nb_operations_validees: number;
  nb_operations_annulees: number;
  nb_taux_negocies: number;
  volume_usd_estime: string;
  marge_brute_estimee_usd: string;
  total_frais_usd_estime: string;
  alertes_ouvertes_jour: number;
  sessions_cloturees_jour: number;
  par_devise: DeviseRapportZRow[];
  par_caissier: CaissierRapportZRow[];
}

// Lot 3 : Multi-Agences & Transferts Inter-Sites
export interface AgenceRecord {
  id_agence: number;
  code_agence: string;
  nom_agence: string;
  ville: string;
  commune: string;
  adresse: string;
  telephone: string;
  responsable: string;
  est_siege: boolean;
  taux_independant?: boolean;
  actif: boolean;
  created_at: string;
  updated_at: string;
}

export interface AgenceZoneSummary {
  id_agence: number;
  code_agence: string;
  nom_agence: string;
  ville: string;
  est_siege: boolean;
  actif: boolean;
  taux_independant: boolean;
  nb_utilisateurs: number;
  operations_jour: number;
  volume_usd_estime: string;
  caisse_ouverte: boolean;
}

export type TransfertStatut = 'ENVOYE' | 'RECU' | 'ANNULE';

export interface TransfertInterAgenceRecord {
  id_transfert: number;
  reference: string;
  id_agence_source: number;
  id_agence_cible: number;
  code_source: string;
  nom_source: string;
  code_cible: string;
  nom_cible: string;
  id_devise: number;
  code_devise: string;
  symbole: string;
  montant: string;
  motif: string;
  statut: TransfertStatut;
  envoye_par: string;
  recu_par: string | null;
  note_reception: string;
  created_at: string;
  received_at: string | null;
}

// Lot 3 : Coffre-Fort & Réserves de Devises
export type TypeMouvementCoffre =
  | 'ENTREE_COFFRE'
  | 'SORTIE_VERS_GUICHET'
  | 'RETOUR_GUICHET'
  | 'DEPOT_BANQUE'
  | 'RETRAIT_BANQUE'
  | 'INVENTAIRE';

export interface CoffreSoldeDevise {
  id_devise: number;
  code_devise: string;
  nom_devise: string;
  symbole: string;
  total_entrees: string;
  total_sorties: string;
  solde_coffre: string;
  seuil_alerte_bas: string;
  reserve_cible: string;
  niveau: 'OK' | 'BAS' | 'CRITIQUE';
}

export interface CoffreMouvementRecord {
  id_mouvement_coffre: number;
  id_agence: number | null;
  nom_agence: string;
  id_devise: number;
  code_devise: string;
  symbole: string;
  type_mouvement: TypeMouvementCoffre;
  sens: 'ENTREE' | 'SORTIE';
  montant: string;
  motif: string;
  reference_piece: string;
  operateur: string;
  created_at: string;
}

export interface VaultOverview {
  soldes: CoffreSoldeDevise[];
  mouvements: CoffreMouvementRecord[];
}

// Lot 3 : Tableau des Cours Écran TV
export interface TvDisplayRateItem {
  id_taux: number;
  code_source: string;
  code_cible: string;
  nom_source: string;
  nom_cible: string;
  symbole_source: string;
  symbole_cible: string;
  taux_indicatif: string;
  taux_achat: string;
  taux_vente: string;
  date_effet: string;
}

export interface TvDisplayPayload {
  actif: boolean;
  shop: ShopProfile | null;
  message_defilant: string;
  spread_pct: string;
  taux: TvDisplayRateItem[];
  updated_at: string;
}

// Lot 3 : Exports Réglementaires BCC / DGI
export interface DeclarationBccSummary {
  date_debut: string;
  date_fin: string;
  nb_operations_validees: number;
  nb_operations_annulees: number;
  nb_operations_seuil_10k: number;
  volume_total_usd_estime: string;
  commissions_usd_estime: string;
  nb_alertes_ouvertes: number;
  nb_alertes_verifiees: number;
  par_devise: Array<{
    code_devise: string;
    entrees: string;
    sorties: string;
    frais: string;
    nb_operations: number;
  }>;
  grosses_operations: Array<{
    reference: string;
    date_transaction: string;
    nom_client: string;
    paire: string;
    montant_source: string;
    montant_cible: string;
    usd_equiv: string;
  }>;
}

// Phase 1 : Architecture unifiée A + B + C & Admin SaaS
export type SubscriptionStatus = 'ESSAI' | 'ACTIF' | 'EXPIRE' | 'SUSPENDU';
export type BillingCycle = 'mensuel' | 'annuel';
export type DeploymentMode = 'SAAS' | 'MONO_SHOP';
export type PaymentOperatorRdc = 'M-Pesa' | 'Airtel Money' | 'Orange Money' | 'Virement';
export type PaymentStatus = 'EN_ATTENTE' | 'VALIDE' | 'ECHOUE';

export interface OrganisationRecord {
  id_organisation: number;
  code_org: string;
  nom_enseigne: string;
  proprietaire_nom: string;
  email_proprietaire: string;
  telephone: string;
  plan_abonnement: SubscriptionPlan;
  cycle_facturation: BillingCycle;
  statut_abonnement: SubscriptionStatus;
  max_shops: number | null;
  essai_debut_at: string;
  essai_fin_at: string;
  abonnement_fin_at: string | null;
  otp_verifie: boolean;
  mode_deploiement: DeploymentMode;
  notes_support: string;
  created_at: string;
  updated_at: string;
}

export interface TenantContextSummary {
  id_organisation: number;
  code_org: string;
  nom_enseigne: string;
  proprietaire_nom: string;
  email_proprietaire: string;
  plan_abonnement: SubscriptionPlan;
  cycle_facturation: BillingCycle;
  statut_abonnement: SubscriptionStatus;
  mode_deploiement: DeploymentMode;
  jours_restants: number;
  est_lecture_seule: boolean;
  essai_fin_at: string;
  abonnement_fin_at: string | null;
  shops_actifs: number;
  shops_total: number;
  max_shops: number | null;
  quota_atteint: boolean;
  otp_verifie: boolean;
}

export type BillingCurrencyRdc = 'USD' | 'CDF';

export interface SaasPlanRecord {
  plan_abonnement: SubscriptionPlan;
  label: string;
  description: string;
  devise_defaut: BillingCurrencyRdc;
  prix_mensuel_usd: string;
  prix_annuel_usd: string;
  prix_mensuel_cdf: string;
  prix_annuel_cdf: string;
  max_shops: number | null;
  actif: boolean;
  updated_at: string;
}

export interface SaasPricingCatalog {
  devise_facturation_defaut: BillingCurrencyRdc;
  taux_usd_cdf_saas: string;
  plans: SaasPlanRecord[];
}

export interface PaiementAbonnementRecord {
  id_paiement: number;
  reference: string;
  id_organisation: number;
  nom_enseigne?: string;
  code_org?: string;
  plan_abonnement: SubscriptionPlan;
  cycle_facturation: BillingCycle;
  montant_usd: string;
  devise_paiement?: BillingCurrencyRdc;
  montant_devise?: string;
  operateur: PaymentOperatorRdc;
  numero_source: string;
  statut: PaymentStatus;
  valide_par: string | null;
  note_admin: string;
  created_at: string;
  validated_at: string | null;
}

export interface SuperAdminUser {
  id_super_admin: number;
  email: string;
  nom_complet: string;
  derniere_connexion: string | null;
}

export interface SuperAdminStatus {
  passcode_configured: boolean;
  authenticated: boolean;
  admin: SuperAdminUser | null;
}

export interface AdminOrganisationSummary extends OrganisationRecord {
  statut_effectif: SubscriptionStatus;
  jours_restants: number;
  est_lecture_seule: boolean;
  shops_total: number;
  shops_actifs: number;
  nb_utilisateurs: number;
  nb_transactions: number;
}

export interface AdminOverviewKpis {
  total_organisations: number;
  essais_actifs: number;
  abonnes_actifs: number;
  expires: number;
  suspendus: number;
  paiements_en_attente: number;
  mrr_usd: string;
  arr_usd: string;
  arpu_usd: string;
  revenus_encaisses_usd: string;
  revenus_encaisses_cdf: string;
  taux_conversion_pct: string;
  total_shops: number;
  total_utilisateurs: number;
  devise_facturation_defaut: BillingCurrencyRdc;
  taux_usd_cdf_saas: string;
}

export interface AdminUsageAnalytics {
  periode_jours: number;
  activite_14_jours: Array<{
    date: string;
    label: string;
    transactions: number;
    inscriptions: number;
    actions_audit: number;
  }>;
  heures_pointe: Array<{
    heure: number;
    label: string;
    operations: number;
  }>;
  repartition_plans: Array<{
    plan: SubscriptionPlan;
    count: number;
  }>;
  repartition_statuts: Array<{
    statut: SubscriptionStatus;
    count: number;
  }>;
  repartition_operateurs: Array<{
    operateur: PaymentOperatorRdc;
    count: number;
    montant_usd_equiv: string;
  }>;
  repartition_devises_paiement: Array<{
    devise: BillingCurrencyRdc;
    count: number;
    montant_total: string;
  }>;
  adoption_fonctionnalites: Array<{
    code: string;
    label: string;
    count: number;
  }>;
  top_organisations: Array<{
    id_organisation: number;
    nom_enseigne: string;
    plan_abonnement: SubscriptionPlan;
    operations: number;
    utilisateurs: number;
    shops: number;
  }>;
  funnel: Array<{
    etape: string;
    count: number;
    pct: number;
  }>;
  top_paires_devises: Array<{
    paire: string;
    count: number;
  }>;
}

export interface AuditAdminEntry {
  id_audit_admin: number;
  id_super_admin: number | null;
  nom_admin: string;
  action: string;
  cible_type: string;
  cible_id: string;
  details: string;
  created_at: string;
}

// Option 2 (Hybride 0 USD) : Quotas & suivi des emails automatiques (OTP & Sécurité)
export type EmailType = 'OTP' | 'SECURITE' | 'SYSTEME' | 'AUTRE';
export type EmailOption2Mode = 'ACTIF' | 'RESERVE' | 'INDISPONIBLE';
export type EmailAlertLevel = 'OK' | 'PREVENTIF' | 'RESERVE_OTP' | 'ATTEINT';

export interface EmailLogEntry {
  id_email_log: number;
  type_email: EmailType;
  priorite: 'CRITIQUE' | 'STANDARD';
  destinataire: string;
  sujet: string;
  id_organisation: number | null;
  statut: 'ENVOYE' | 'PREVISUALISATION' | 'RESERVE_QUOTA' | 'ECHEC';
  fournisseur: string;
  erreur: string;
  created_at: string;
}

export interface EmailQuotaStatus {
  fournisseur: 'RESEND';
  fournisseur_configure: boolean;
  expediteur_masque: string;
  mode_option2: EmailOption2Mode;
  whatsapp_otp_actif: boolean;
  whatsapp_otp_env_ready: boolean;
  quota_mensuel: number;
  quota_journalier: number;
  seuil_alerte_pct: number;
  seuil_reserve_otp_pct: number;
  utilises_mois: number;
  utilises_jour: number;
  previsualisations_mois: number;
  pct_mois: number;
  pct_jour: number;
  niveau_alerte: EmailAlertLevel;
  repartition_types: Record<EmailType, { total: number; envoyes: number }>;
  journaux_recents: EmailLogEntry[];
}
