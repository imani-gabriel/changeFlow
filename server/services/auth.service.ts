import crypto from 'node:crypto';
import db from '../config/database.ts';
import { AgencyModel } from '../models/agency.model.ts';
import { AuditModel } from '../models/audit.model.ts';
import { ModuleModel } from '../models/module.model.ts';
import { OrganisationModel, SAAS_PLAN_QUOTAS } from '../models/organisation.model.ts';
import { PlanModel } from '../models/plan.model.ts';
import { UserModel } from '../models/user.model.ts';
import { EmailService } from './email.service.ts';
import { ModuleService } from './module.service.ts';
import { OrganisationService } from './organisation.service.ts';
import { ROLE_DEFAULT_PERMISSIONS } from './user.service.ts';
import type {
  AgenceRecord,
  AuthStatus,
  BillingCycle,
  ShopUser,
  SubscriptionPlan,
  TenantContextSummary,
  UserRole,
} from '../../src/types/exchange.ts';
import { evaluatePasswordStrength } from '../../src/utils/passwordStrength.ts';
import { AppError } from '../utils/errors.ts';

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function hashPinScrypt(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPinScrypt(pin: string, stored: string): boolean {
  const [salt, hex] = stored.split(':');
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(pin, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function safeComparePlain(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function formatSqlDateOffsetHours(hours: number): string {
  const row = db
    .prepare("SELECT datetime('now', 'localtime', ?) AS dt")
    .get(`+${hours} hours`) as { dt: string };
  return row.dt;
}

function formatSqlDateOffsetMinutes(minutes: number): string {
  const row = db
    .prepare("SELECT datetime('now', 'localtime', ?) AS dt")
    .get(`+${minutes} minutes`) as { dt: string };
  return row.dt;
}

function buildOwnerIdentifiant(email: string): string {
  const local = email
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 18) || 'owner';
  let candidate = local;
  let attempt = 1;
  while (UserModel.findByIdentifiant(candidate)) {
    attempt += 1;
    candidate = `${local}.${attempt}`;
  }
  return candidate;
}

function toCodeSegment(raw: string, length: number): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, length);
}

function deriveBaseAgencyCode(ville: string, commune: string, nomAgence: string): string {
  const citySeg = toCodeSegment(ville, 3);
  const communeSeg = toCodeSegment(commune, 3);
  if (citySeg.length >= 2 && communeSeg.length >= 2) {
    return `${citySeg}-${communeSeg}`;
  }
  const single = toCodeSegment(ville || commune || nomAgence, 6);
  return single.length >= 2 ? single : 'SIEGE';
}

function buildUniqueAgencyCode(rawCode: string): string {
  const base =
    rawCode
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 12) || 'SIEGE';
  const normalizedBase = base.length >= 2 ? base : 'SIEGE';

  const existsStmt = db.prepare(
    'SELECT 1 FROM AGENCE WHERE UPPER(code_agence) = UPPER(?) LIMIT 1'
  );
  if (!existsStmt.get(normalizedBase)) {
    return normalizedBase;
  }

  for (let attempt = 2; attempt <= 99; attempt += 1) {
    const suffix = `-${attempt}`;
    const candidate = `${normalizedBase.slice(0, 16 - suffix.length).replace(/-$/g, '')}${suffix}`;
    if (!existsStmt.get(candidate)) {
      return candidate;
    }
  }

  for (let i = 0; i < 10; i += 1) {
    const suffix = `-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const candidate = `${normalizedBase.slice(0, 16 - suffix.length).replace(/-$/g, '')}${suffix}`;
    if (!existsStmt.get(candidate)) {
      return candidate;
    }
  }

  throw new AppError("Impossible d'attribuer un code d'agence unique. Veuillez réessayer.", 409);
}

function buildUniqueOrgCode(): string {
  const existsStmt = db.prepare(
    'SELECT 1 FROM ORGANISATION WHERE UPPER(code_org) = UPPER(?) LIMIT 1'
  );
  for (let i = 0; i < 10; i += 1) {
    const candidate = `ORG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    if (!existsStmt.get(candidate)) {
      return candidate;
    }
  }
  throw new AppError("Impossible de générer un code d'organisation unique.", 500);
}

function normalizeEmail(raw?: string): string {
  return String(raw || '').trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export class AuthService {
  static hashToken(token: string): string {
    return sha256Hex(token);
  }

  static getStatus(bearerToken?: string | null): AuthStatus {
    const envPin = (process.env.SHOP_ADMIN_PIN || '').trim();
    const storedPinHash = UserModel.getShopConfig('admin_pin_hash');
    const adminConfigured = Boolean(envPin || storedPinHash);
    const modules = ModuleModel.getConfig();

    let user: ShopUser | null = null;
    if (bearerToken) {
      user = UserModel.findSessionUser(sha256Hex(bearerToken)) ?? null;
    }

    const organisation = user
      ? OrganisationService.getContext(user.id_organisation ?? 1)
      : null;

    return {
      admin_pin_configured: adminConfigured,
      using_env_pin: Boolean(envPin),
      pin_operateur_actif: modules.pin_operateur,
      mode_deploiement: OrganisationService.getDeploymentMode(),
      whatsapp_otp_actif: EmailService.isWhatsAppOtpEnabled(),
      authenticated: Boolean(user),
      user,
      organisation,
    };
  }

  static getMaxSessionsForRole(role: UserRole): number {
    // Gérant / propriétaire : jusqu'à 3 terminaux (bureau + téléphone + tablette).
    // Caissiers, superviseurs, auditeurs : 1 seul terminal actif à la fois.
    return role === 'ADMIN' ? 3 : 1;
  }

  static resolveSessionUser(bearerToken?: string | null): ShopUser | undefined {
    if (!bearerToken) return undefined;
    return UserModel.findSessionUser(sha256Hex(bearerToken));
  }

  static resolveSessionRevocationReason(bearerToken?: string | null): string | null {
    if (!bearerToken) return null;
    return UserModel.findSessionRevocationReason(sha256Hex(bearerToken));
  }

  private static issueSessionWithLimit(user: ShopUser, contextLabel: string): string {
    const maxSessions = this.getMaxSessionsForRole(user.role);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const expiresAt = formatSqlDateOffsetHours(12);

    const replacedCount = db.transaction(() => {
      const replaced = UserModel.enforceUserSessionLimit(user.id_utilisateur, maxSessions);
      UserModel.createSession(sha256Hex(rawToken), user.id_utilisateur, expiresAt);
      return replaced;
    })();

    if (replacedCount > 0) {
      AuditModel.log({
        id_organisation: user.id_organisation ?? 1,
        id_utilisateur: user.id_utilisateur,
        nom_utilisateur: user.nom_complet,
        action: 'SESSION_REMPLACEE_AUTRE_TERMINAL',
        cible_type: 'UTILISATEUR',
        cible_id: user.identifiant,
        details: `${replacedCount} session(s) précédente(s) fermée(s) suite à une connexion (${contextLabel}) — limite ${maxSessions} terminal(aux) pour le rôle ${user.role}`,
      });

      const org = OrganisationModel.findById(user.id_organisation ?? 1);
      if (org?.email_proprietaire) {
        void EmailService.sendSecurityAlert({
          to: org.email_proprietaire,
          title: `Nouvelle connexion détectée (${user.nom_complet})`,
          details: `${replacedCount} session(s) précédente(s) du compte ${user.identifiant} (${user.role}) a été fermée suite à une nouvelle connexion (${contextLabel}).`,
          id_organisation: org.id_organisation,
        }).catch(() => {});
      }
    }

    return rawToken;
  }

  static adminLoginOrClaim(rawPin: string): { token: string; user: ShopUser } {
    const pin = (rawPin || '').trim();
    if (pin.length < 4 || pin.length > 64) {
      throw new AppError('Le code PIN Gérant doit contenir entre 4 et 64 caractères.', 400);
    }

    const envPin = (process.env.SHOP_ADMIN_PIN || '').trim();
    const storedPinHash = UserModel.getShopConfig('admin_pin_hash');

    if (envPin) {
      if (!safeComparePlain(pin, envPin)) {
        throw new AppError('Code PIN Gérant invalide.', 401);
      }
    } else if (storedPinHash) {
      if (!verifyPinScrypt(pin, storedPinHash)) {
        throw new AppError('Code PIN Gérant invalide.', 401);
      }
    } else {
      // Première initialisation sécurisée : stockage atomique du PIN haché par scrypt
      const hash = hashPinScrypt(pin);
      const inserted = UserModel.setShopConfigIfAbsent('admin_pin_hash', hash);
      if (!inserted) {
        const currentHash = UserModel.getShopConfig('admin_pin_hash');
        if (!currentHash || !verifyPinScrypt(pin, currentHash)) {
          throw new AppError('Code PIN Gérant invalide.', 401);
        }
      }
    }

    const admin = UserModel.findFirstActiveAdmin();
    if (!admin) {
      throw new AppError('Aucun compte administrateur actif disponible.', 500);
    }

    UserModel.touchLastLogin(admin.id_utilisateur);
    const rawToken = this.issueSessionWithLimit(admin, 'PIN Gérant');

    AuditModel.log({
      id_organisation: admin.id_organisation ?? 1,
      id_utilisateur: admin.id_utilisateur,
      nom_utilisateur: admin.nom_complet,
      action: 'CONNEXION_ADMIN',
      cible_type: 'UTILISATEUR',
      cible_id: admin.identifiant,
      details: 'Ouverture session Gérant par PIN',
    });

    return {
      token: rawToken,
      user: UserModel.findById(admin.id_utilisateur)!,
    };
  }

  static loginWithQrKey(rawQrKey: string): { token: string; user: ShopUser } {
    const qrKey = (rawQrKey || '').trim();
    if (!qrKey || qrKey.length < 16) {
      throw new AppError('Clé QR invalide ou incomplète.', 400);
    }

    const hash = sha256Hex(qrKey);
    const user = UserModel.findByQrTokenHash(hash);
    if (!user) {
      throw new AppError('Clé QR non reconnue ou déjà utilisée.', 401);
    }

    if (!user.actif) {
      throw new AppError('Ce compte utilisateur est actuellement désactivé.', 403);
    }

    if (user.qr_token_expires_at) {
      const checkRow = db
        .prepare("SELECT CASE WHEN ? <= datetime('now', 'localtime') THEN 1 ELSE 0 END AS expired")
        .get(user.qr_token_expires_at) as { expired: number };
      if (checkRow.expired === 1) {
        throw new AppError('Cette clé QR a expiré. Demandez un nouveau QR au gérant.', 401);
      }
    }

    // Activation atomique : valide la 1ère connexion et invalide la clé QR à usage unique
    const updatedUser = UserModel.completeQrLogin(user.id_utilisateur)!;
    const rawToken = this.issueSessionWithLimit(updatedUser, `Clé QR ${updatedUser.guichet}`);

    AuditModel.log({
      id_organisation: updatedUser.id_organisation ?? 1,
      id_utilisateur: updatedUser.id_utilisateur,
      nom_utilisateur: updatedUser.nom_complet,
      action: 'CONNEXION_QR',
      cible_type: 'UTILISATEUR',
      cible_id: updatedUser.identifiant,
      details: `Première connexion / activation QR (${updatedUser.guichet})`,
    });

    return {
      token: rawToken,
      user: updatedUser,
    };
  }

  static loginWithUserPin(rawIdentifiant: string, rawPin: string): { token: string; user: ShopUser } {
    ModuleService.assertModuleEnabled('pin_operateur', 'PIN Personnel Opérateur');

    const identifiant = (rawIdentifiant || '').trim().toLowerCase();
    const pin = (rawPin || '').trim();

    if (!identifiant || pin.length < 4) {
      throw new AppError('Veuillez saisir votre identifiant et votre code PIN (4 chiffres min.).', 400);
    }

    const found = UserModel.findRawByIdentifiantWithPinHash(identifiant);
    if (!found) {
      throw new AppError('Identifiant ou code PIN personnel incorrect.', 401);
    }

    if (!found.user.actif) {
      throw new AppError('Ce compte utilisateur est actuellement désactivé.', 403);
    }

    if (!found.pin_hash) {
      throw new AppError(
        "Aucun PIN personnel configuré pour ce compte. Effectuez d'abord votre première connexion par Clé QR.",
        401
      );
    }

    if (!verifyPinScrypt(pin, found.pin_hash)) {
      throw new AppError('Identifiant ou code PIN personnel incorrect.', 401);
    }

    UserModel.touchLastLogin(found.user.id_utilisateur);
    const rawToken = this.issueSessionWithLimit(found.user, `PIN ${found.user.guichet}`);

    AuditModel.log({
      id_organisation: found.user.id_organisation ?? 1,
      id_utilisateur: found.user.id_utilisateur,
      nom_utilisateur: found.user.nom_complet,
      action: 'CONNEXION_PIN_OPERATEUR',
      cible_type: 'UTILISATEUR',
      cible_id: found.user.identifiant,
      details: `Connexion quotidienne par PIN (${found.user.guichet})`,
    });

    return {
      token: rawToken,
      user: UserModel.findById(found.user.id_utilisateur)!,
    };
  }

  static setOwnPin(actor: ShopUser, rawNewPin: string): ShopUser {
    ModuleService.assertModuleEnabled('pin_operateur', 'PIN Personnel Opérateur');

    const pin = (rawNewPin || '').trim();
    if (pin.length < 4 || pin.length > 32) {
      throw new AppError('Le code PIN personnel doit contenir entre 4 et 32 caractères.', 400);
    }

    const hash = hashPinScrypt(pin);
    const updated = UserModel.setPinHash(actor.id_utilisateur, hash);
    if (!updated) {
      throw new AppError('Utilisateur introuvable.', 404);
    }

    AuditModel.log({
      id_organisation: actor.id_organisation ?? 1,
      id_utilisateur: actor.id_utilisateur,
      nom_utilisateur: actor.nom_complet,
      action: 'PIN_CONFIGURE',
      cible_type: 'UTILISATEUR',
      cible_id: actor.identifiant,
      details: 'Code PIN personnel défini/modifié par l’opérateur',
    });

    return updated;
  }

  static logout(bearerToken?: string | null): void {
    if (!bearerToken) return;
    UserModel.deleteSession(sha256Hex(bearerToken));
  }

  static loginOwnerByEmail(
    rawEmail: string,
    rawPassword: string
  ): { token: string; user: ShopUser; organisation: TenantContextSummary | null } {
    const email = normalizeEmail(rawEmail);
    const password = String(rawPassword || '');

    if (!isValidEmail(email) || password.length < 4) {
      throw new AppError('Veuillez saisir une adresse email et un mot de passe valides.', 400);
    }

    const found = OrganisationModel.findRawByEmail(email);
    if (!found || !found.password_hash) {
      throw new AppError('Identifiants propriétaire invalides.', 401);
    }

    if (!verifyPinScrypt(password, found.password_hash)) {
      throw new AppError('Identifiants propriétaire invalides.', 401);
    }

    const admin = UserModel.findFirstActiveAdmin(found.organisation.id_organisation);
    if (!admin) {
      throw new AppError(
        'Aucun compte administrateur actif trouvé pour cette organisation.',
        403
      );
    }

    UserModel.touchLastLogin(admin.id_utilisateur);
    const rawToken = this.issueSessionWithLimit(admin, `Email ${email}`);

    AuditModel.log({
      id_organisation: found.organisation.id_organisation,
      id_utilisateur: admin.id_utilisateur,
      nom_utilisateur: admin.nom_complet,
      action: 'CONNEXION_PROPRIETAIRE',
      cible_type: 'ORGANISATION',
      cible_id: found.organisation.code_org,
      details: `Connexion propriétaire par email (${email})`,
    });

    return {
      token: rawToken,
      user: UserModel.findById(admin.id_utilisateur, found.organisation.id_organisation)!,
      organisation: OrganisationService.getContext(found.organisation.id_organisation),
    };
  }

  static async requestSignupOtp(input: {
    canal?: string;
    destinataire?: string;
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
    if (OrganisationService.getDeploymentMode() === 'MONO_SHOP') {
      throw new AppError(
        "L'inscription SaaS publique est désactivée sur cette installation dédiée (MONO_SHOP).",
        403
      );
    }

    const canal: 'email' | 'whatsapp' = input.canal === 'whatsapp' ? 'whatsapp' : 'email';
    if (canal === 'whatsapp' && !EmailService.isWhatsAppOtpEnabled()) {
      throw new AppError(
        "L'OTP WhatsApp officiel est réservé pour une activation ultérieure (API Meta payante dès le 1er message). Utilisez l'e-mail pour recevoir votre code OTP gratuitement.",
        400
      );
    }

    const email = normalizeEmail(input.email || (canal === 'email' ? input.destinataire : ''));
    const destinataire = String(input.destinataire || email || '').trim();

    if (email && !isValidEmail(email)) {
      throw new AppError('Adresse email invalide.', 400);
    }
    if (email && OrganisationModel.findByEmail(email)) {
      throw new AppError('Un bureau de change est déjà enregistré avec cette adresse email.', 409);
    }

    if (canal === 'email') {
      if (!isValidEmail(destinataire)) {
        throw new AppError('Indiquez une adresse email valide pour recevoir le code OTP.', 400);
      }
    } else {
      const digits = destinataire.replace(/\D/g, '');
      if (digits.length < 9 || digits.length > 15) {
        throw new AppError('Indiquez un numéro WhatsApp valide (ex: +243 81 000 0000).', 400);
      }
    }

    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = formatSqlDateOffsetMinutes(10);
    OrganisationModel.createOtp({
      canal,
      destinataire,
      code_hash: sha256Hex(code),
      expires_at: expiresAt,
    });

    if (canal === 'email') {
      const mailResult = await EmailService.sendOtpEmail({
        to: destinataire,
        code,
        expiresMinutes: 10,
      });

      const allowPreviewCode = !mailResult.sent && process.env.NODE_ENV !== 'production';
      return {
        canal,
        destinataire,
        expires_at: expiresAt,
        delivery_mode: mailResult.delivery_mode,
        reason: mailResult.reason,
        quota_alert_level: mailResult.quota_alert_level,
        ...(allowPreviewCode ? { preview_code: code } : {}),
      };
    }

    const hasExternalProvider = Boolean((process.env.OTP_PROVIDER || '').trim());
    const allowPreviewCode = !hasExternalProvider && process.env.NODE_ENV !== 'production';
    return {
      canal,
      destinataire,
      expires_at: expiresAt,
      delivery_mode: hasExternalProvider ? 'PROVIDER' : 'PREVIEW',
      ...(allowPreviewCode ? { preview_code: code } : {}),
    };
  }

  static completeSaasSignup(input: {
    nom_enseigne?: string;
    proprietaire_nom?: string;
    email?: string;
    telephone?: string;
    password?: string;
    password_confirmation?: string;
    plan_abonnement?: string;
    cycle_facturation?: string;
    canal?: string;
    destinataire?: string;
    otp_code?: string;
    nom_agence?: string;
    code_agence?: string;
    ville?: string;
    commune?: string;
  }): {
    token: string;
    user: ShopUser;
    organisation: TenantContextSummary | null;
    agency: AgenceRecord;
  } {
    if (OrganisationService.getDeploymentMode() === 'MONO_SHOP') {
      throw new AppError(
        "L'inscription SaaS publique est désactivée sur cette installation dédiée (MONO_SHOP).",
        403
      );
    }

    const nomEnseigne = String(input.nom_enseigne || '').trim();
    const proprietaireNom = String(input.proprietaire_nom || '').trim();
    const email = normalizeEmail(input.email);
    const telephone = String(input.telephone || '').trim();
    const password = String(input.password || '');
    const canal: 'email' | 'whatsapp' = input.canal === 'whatsapp' ? 'whatsapp' : 'email';
    const destinataire = String(
      input.destinataire || (canal === 'whatsapp' ? telephone : email)
    ).trim();
    const otpCode = String(input.otp_code || '').trim();

    const nomAgence = String(input.nom_agence || nomEnseigne || 'Agence Principale').trim();
    const ville = String(input.ville || 'Kinshasa').trim() || 'Kinshasa';
    const commune = String(input.commune || 'Gombe').trim() || 'Gombe';
    const providedCodeAgence = String(input.code_agence || '').trim();
    const rawCodeAgence = providedCodeAgence || deriveBaseAgencyCode(ville, commune, nomAgence);

    if (nomEnseigne.length < 2) {
      throw new AppError("Indiquez le nom commercial de votre bureau de change.", 400);
    }
    if (proprietaireNom.length < 2) {
      throw new AppError('Indiquez le nom complet du propriétaire.', 400);
    }
    if (!isValidEmail(email)) {
      throw new AppError('Indiquez une adresse email valide.', 400);
    }
    if (telephone.replace(/\D/g, '').length < 9) {
      throw new AppError('Indiquez un numéro de téléphone RDC valide.', 400);
    }
    if (!evaluatePasswordStrength(password).isValid) {
      throw new AppError(
        'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial.',
        400
      );
    }
    if (
      input.password_confirmation !== undefined &&
      String(input.password_confirmation) !== password
    ) {
      throw new AppError('Les mots de passe ne correspondent pas.', 400);
    }
    if (!/^\d{6}$/.test(otpCode)) {
      throw new AppError('Saisissez le code de vérification OTP à 6 chiffres.', 400);
    }

    const planRaw = String(input.plan_abonnement || 'ESSENTIEL').toUpperCase() as SubscriptionPlan;
    if (!(planRaw in SAAS_PLAN_QUOTAS)) {
      throw new AppError('Formule sélectionnée invalide.', 400);
    }
    const cycle: BillingCycle = input.cycle_facturation === 'annuel' ? 'annuel' : 'mensuel';

    if (OrganisationModel.findByEmail(email)) {
      throw new AppError('Un compte existe déjà avec cette adresse email.', 409);
    }

    const passwordHash = hashPinScrypt(password);
    const livePlan = PlanModel.findByCode(planRaw);
    const maxShops = livePlan ? livePlan.max_shops : SAAS_PLAN_QUOTAS[planRaw].max_shops;

    const runSignup = db.transaction(() => {
      if (OrganisationModel.findByEmail(email)) {
        throw new AppError('Un compte existe déjà avec cette adresse email.', 409);
      }

      const otpValid = OrganisationModel.verifyAndConsumeOtp(destinataire, sha256Hex(otpCode));
      if (!otpValid) {
        throw new AppError(
          'Code OTP invalide, expiré ou déjà utilisé. Demandez un nouveau code.',
          401
        );
      }

      const codeOrg = buildUniqueOrgCode();
      const codeAgence = buildUniqueAgencyCode(rawCodeAgence);

      const org = OrganisationModel.createOrganisation({
        code_org: codeOrg,
        nom_enseigne: nomEnseigne,
        proprietaire_nom: proprietaireNom,
        email_proprietaire: email,
        telephone,
        password_hash: passwordHash,
        plan_abonnement: planRaw,
        cycle_facturation: cycle,
        max_shops: maxShops,
        otp_verifie: true,
        mode_deploiement: 'SAAS',
      });

      const agency = AgencyModel.create({
        id_organisation: org.id_organisation,
        code_agence: codeAgence,
        nom_agence: nomAgence,
        ville,
        commune,
        adresse: '',
        telephone,
        responsable: proprietaireNom,
        est_siege: true,
        taux_independant: false,
        actif: true,
      });

      const identifiant = buildOwnerIdentifiant(email);
      const ownerUser = UserModel.create({
        id_organisation: org.id_organisation,
        id_agence: agency.id_agence,
        acces_toutes_agences: true,
        nom_complet: proprietaireNom,
        identifiant,
        telephone,
        guichet: codeAgence,
        role: 'ADMIN',
        permissions: ROLE_DEFAULT_PERMISSIONS.ADMIN,
        plafond_operation: '0.00',
        plafond_journalier: '0.00',
        client_obligatoire_seuil: '10000.00',
        peut_imprimer_duplicata: true,
        actif: true,
      });

      UserModel.setPinHash(ownerUser.id_utilisateur, passwordHash);
      UserModel.touchLastLogin(ownerUser.id_utilisateur);

      const rawToken = crypto.randomBytes(32).toString('base64url');
      const expiresAt = formatSqlDateOffsetHours(12);
      UserModel.createSession(sha256Hex(rawToken), ownerUser.id_utilisateur, expiresAt);

      AuditModel.log({
        id_organisation: org.id_organisation,
        id_utilisateur: ownerUser.id_utilisateur,
        nom_utilisateur: ownerUser.nom_complet,
        action: 'INSCRIPTION_SAAS',
        cible_type: 'ORGANISATION',
        cible_id: org.code_org,
        details: `Nouvelle organisation ${org.nom_enseigne} (${planRaw} / ${cycle}) — essai 14j activé`,
      });

      return {
        token: rawToken,
        user: UserModel.findById(ownerUser.id_utilisateur, org.id_organisation)!,
        organisation: OrganisationService.getContext(org.id_organisation),
        agency,
      };
    });

    try {
      return runSignup();
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE'
      ) {
        throw new AppError(
          'Un conflit de doublon est survenu lors de la création. Veuillez réessayer.',
          409
        );
      }
      throw error;
    }
  }
}
