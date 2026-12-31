export interface PasswordRuleCheck {
  id: 'length' | 'lower' | 'upper' | 'number' | 'special';
  label: string;
  passed: boolean;
}

export type PasswordStrengthLevel = 'EMPTY' | 'WEAK' | 'MEDIUM' | 'GOOD' | 'STRONG';

export interface PasswordStrengthResult {
  score: number;
  maxScore: number;
  percent: number;
  level: PasswordStrengthLevel;
  label: string;
  isValid: boolean;
  rules: PasswordRuleCheck[];
}

export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const value = String(password || '');
  const rules: PasswordRuleCheck[] = [
    { id: 'length', label: '8 caractères minimum', passed: value.length >= 8 },
    { id: 'lower', label: '1 lettre minuscule (a-z)', passed: /[a-z]/.test(value) },
    { id: 'upper', label: '1 lettre majuscule (A-Z)', passed: /[A-Z]/.test(value) },
    { id: 'number', label: '1 chiffre (0-9)', passed: /\d/.test(value) },
    {
      id: 'special',
      label: '1 caractère spécial (!@#$…)',
      passed: /[^A-Za-z0-9\s]/.test(value),
    },
  ];

  const score = rules.filter((r) => r.passed).length;
  const maxScore = rules.length;
  const isValid = STRONG_PASSWORD_REGEX.test(value);

  if (!value) {
    return {
      score: 0,
      maxScore,
      percent: 0,
      level: 'EMPTY',
      label: '',
      isValid: false,
      rules,
    };
  }

  if (score <= 2) {
    return {
      score,
      maxScore,
      percent: 25,
      level: 'WEAK',
      label: 'Faible',
      isValid,
      rules,
    };
  }

  if (score === 3) {
    return {
      score,
      maxScore,
      percent: 50,
      level: 'MEDIUM',
      label: 'Moyen',
      isValid,
      rules,
    };
  }

  if (score === 4) {
    return {
      score,
      maxScore,
      percent: 75,
      level: 'GOOD',
      label: 'Bon',
      isValid,
      rules,
    };
  }

  return {
    score,
    maxScore,
    percent: 100,
    level: 'STRONG',
    label: 'Fort',
    isValid,
    rules,
  };
}
