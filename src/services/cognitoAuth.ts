import { Amplify } from 'aws-amplify';
import {
  confirmSignUp,
  fetchUserAttributes,
  getCurrentUser,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth';

const USER_POOL_ID = (import.meta.env?.VITE_COGNITO_USER_POOL_ID as string | undefined) ?? '';
const USER_POOL_CLIENT_ID =
  (import.meta.env?.VITE_COGNITO_USER_POOL_CLIENT_ID as string | undefined) ?? '';

let configured = false;

export function isCognitoConfigured(): boolean {
  return Boolean(USER_POOL_ID.trim() && USER_POOL_CLIENT_ID.trim());
}

export function ensureAmplifyAuthConfigured(): boolean {
  if (!isCognitoConfigured()) return false;
  if (!configured) {
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId: USER_POOL_ID.trim(),
          userPoolClientId: USER_POOL_CLIENT_ID.trim(),
          loginWith: { email: true },
        },
      },
    });
    configured = true;
  }
  return true;
}

/**
 * Matches Terraform aws_cognito_user_pool.floorpulse password_policy:
 * >= 8 chars, lowercase, uppercase, digit, symbol.
 */
export function validateCognitoPassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[a-z]/.test(password)) return 'Include at least one lowercase letter.';
  if (!/[A-Z]/.test(password)) return 'Include at least one uppercase letter.';
  if (!/\d/.test(password)) return 'Include at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Include at least one symbol (e.g., !@#$).';
  return null;
}

export async function cognitoSignUp(input: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ nextStep: string }> {
  if (!ensureAmplifyAuthConfigured()) {
    throw new Error('Amazon Cognito User Pool is not configured in this local build.');
  }
  const result = await signUp({
    username: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      userAttributes: {
        email: input.email.trim().toLowerCase(),
        name: input.fullName.trim(),
      },
    },
  });
  return { nextStep: result.nextStep.signUpStep };
}

export async function cognitoConfirmSignUp(input: {
  email: string;
  code: string;
}): Promise<void> {
  if (!ensureAmplifyAuthConfigured()) {
    throw new Error('Amazon Cognito User Pool is not configured.');
  }
  await confirmSignUp({
    username: input.email.trim().toLowerCase(),
    confirmationCode: input.code.trim(),
  });
}

export async function cognitoSignIn(input: {
  email: string;
  password: string;
}): Promise<{ email: string; fullName: string }> {
  if (!ensureAmplifyAuthConfigured()) {
    throw new Error('Amazon Cognito User Pool is not configured.');
  }
  await signIn({
    username: input.email.trim().toLowerCase(),
    password: input.password,
  });
  const attrs = await fetchUserAttributes().catch(() => ({} as Record<string, string | undefined>));
  const email = attrs.email ?? input.email.trim().toLowerCase();
  const fullName = attrs.name ?? email.split('@')[0];
  return { email, fullName };
}

export async function cognitoSignOut(): Promise<void> {
  if (!ensureAmplifyAuthConfigured()) return;
  await signOut();
}

export async function getActiveCognitoUser(): Promise<{ email: string; fullName: string } | null> {
  if (!ensureAmplifyAuthConfigured()) return null;
  try {
    await getCurrentUser();
    const attrs = await fetchUserAttributes();
    const email = attrs.email ?? '';
    if (!email) return null;
    return { email, fullName: attrs.name ?? email.split('@')[0] };
  } catch {
    return null;
  }
}
