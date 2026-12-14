export type AppEdition = 'full' | 'lip-only';

const rawEdition = (
  import.meta as unknown as { env?: Record<string, string | undefined> }
).env?.VITE_APP_EDITION;

export const APP_EDITION: AppEdition =
  String(rawEdition || '').trim().toLowerCase() === 'lip-only' ? 'lip-only' : 'full';

export const IS_LIP_ONLY_EDITION = APP_EDITION === 'lip-only';
