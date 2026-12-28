import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';

export interface AppUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  providerData: { providerId: string }[];
  metadata: Record<string, unknown>;
}

export function toAppUser(user: SupabaseUser | null | undefined): AppUser | null {
  if (!user) return null;
  const providers = Array.isArray(user.app_metadata?.providers)
    ? (user.app_metadata.providers as string[])
    : user.app_metadata?.provider
    ? [String(user.app_metadata.provider)]
    : [];
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const normalizedProviders = providers.map((p) => (p === 'email' ? 'password' : p));
  if (meta.has_local_password === true && !normalizedProviders.includes('password')) {
    normalizedProviders.push('password');
  }
  const displayName =
    (typeof meta.display_name === 'string' && meta.display_name) ||
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    null;
  return {
    uid: user.id,
    email: user.email ?? null,
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
    displayName,
    providerData: normalizedProviders.map((p) => ({ providerId: p })),
    metadata: meta,
  };
}

export async function getCurrentAppUser(): Promise<AppUser | null> {
  const { data } = await supabase.auth.getSession();
  return toAppUser(data.session?.user);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface DbErrorInfo {
  error: string;
  code?: string;
  operationType: OperationType;
  path: string | null;
}

function extractMessage(error: unknown): { message: string; code?: string } {
  if (error instanceof Error) return { message: error.message };
  if (error && typeof error === 'object') {
    const e = error as { message?: unknown; code?: unknown; details?: unknown };
    const message = String(e.message ?? e.details ?? JSON.stringify(error));
    return { message, code: e.code ? String(e.code) : undefined };
  }
  return { message: String(error) };
}

export function handleDbError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const { message, code } = extractMessage(error);
  let friendly = message;
  if (code === '42501' || /row-level security|permission denied/i.test(message)) {
    friendly = 'insufficient permissions: ' + message;
  } else if (/failed to fetch|networkerror|load failed/i.test(message)) {
    friendly = 'network error: ' + message;
  }
  const errInfo: DbErrorInfo = { error: friendly, code, operationType, path };
  console.error('Supabase Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
