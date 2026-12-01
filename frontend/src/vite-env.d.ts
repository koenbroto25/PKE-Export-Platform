/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_NEON_AUTH_URL: string;
  readonly VITE_API_BASE?: string;
  readonly VITE_PKE_MANUAL_TRIAL_MODE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
