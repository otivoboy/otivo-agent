export type AiProviderId = 'gemini' | 'openrouter';
export type AiProviderPreference = 'auto' | AiProviderId;

export interface ProviderEnvInput {
  AI_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
}

export interface ProviderAvailability {
  gemini: boolean;
  openrouter: boolean;
  activeProvider: AiProviderId | null;
  preference: AiProviderPreference;
  openRouterModel: string;
}

const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';

export function isConfiguredKey(value: string | undefined, placeholders: string[]): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return !placeholders.includes(trimmed);
}

export function normalizePreference(raw: string | undefined): AiProviderPreference {
  const lower = raw?.trim().toLowerCase();
  if (lower === 'gemini' || lower === 'openrouter') return lower;
  return 'auto';
}

export function resolveProviderConfig(
  env: ProviderEnvInput,
  requestedOverride?: string
): ProviderAvailability {
  const gemini = isConfiguredKey(env.GEMINI_API_KEY, ['MY_GEMINI_API_KEY']);
  const openrouter = isConfiguredKey(env.OPENROUTER_API_KEY, ['MY_OPENROUTER_API_KEY']);
  const preference = normalizePreference(requestedOverride ?? env.AI_PROVIDER);
  const openRouterModel = env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;

  let activeProvider: AiProviderId | null = null;
  if (preference === 'gemini') {
    activeProvider = gemini ? 'gemini' : null;
  } else if (preference === 'openrouter') {
    activeProvider = openrouter ? 'openrouter' : null;
  } else {
    activeProvider = gemini ? 'gemini' : openrouter ? 'openrouter' : null;
  }

  return {
    gemini,
    openrouter,
    activeProvider,
    preference,
    openRouterModel,
  };
}
