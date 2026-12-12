import { useEffect, useState } from 'react';
import { createInternalNeonAuth } from '@neondatabase/neon-js/auth';
import { BetterAuthReactAdapter } from '@neondatabase/neon-js/auth/react/adapters';
import type { ReactBetterAuthClient } from '@neondatabase/neon-js/auth';

let neonAuth: ReturnType<typeof createInternalNeonAuth> | null = null;
let neonClient: ReactBetterAuthClient | null = null;
const MANUAL_TRIAL_REQUESTED = import.meta.env.VITE_PKE_MANUAL_TRIAL_MODE === 'true';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const MANUAL_TRIAL_ALLOWED = MANUAL_TRIAL_REQUESTED && typeof window !== 'undefined' && LOOPBACK_HOSTS.has(window.location.hostname);
const DEMO_SESSION_KEY = 'pke.manual-trial.session';
const DEMO_API_BASE = (import.meta.env.VITE_API_BASE || '/api/v1').replace(/\/$/, '');
type DemoSession = { token: string; user: Record<string, any> };
let demoSession: DemoSession | null = MANUAL_TRIAL_ALLOWED ? readStoredDemoSession() : null;
const demoSessionListeners = new Set<(session: DemoSession | null) => void>();

function readStoredDemoSession(): DemoSession | null {
  if (!MANUAL_TRIAL_ALLOWED || typeof window === 'undefined') return null;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(DEMO_SESSION_KEY) || 'null');
    return parsed && typeof parsed.token === 'string' && parsed.user && typeof parsed.user === 'object' ? parsed : null;
  } catch { return null; }
}
function setDemoSession(session: DemoSession | null) {
  demoSession = session;
  if (typeof window !== 'undefined') {
    if (session) window.sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(DEMO_SESSION_KEY);
  }
  demoSessionListeners.forEach(listener => listener(session));
}
function getNeon() {
  if (!neonAuth) {
    const authUrl = import.meta.env.VITE_NEON_AUTH_URL;
    if (!authUrl) throw new Error('VITE_NEON_AUTH_URL belum diatur pada frontend/.env.local.');
    neonAuth = createInternalNeonAuth(authUrl, { adapter: BetterAuthReactAdapter() });
    neonClient = neonAuth.adapter as unknown as ReactBetterAuthClient;
  }
  return { neonAuth: neonAuth!, neonClient: neonClient! };
}
function safeAuthMessage(err: any, fallback: string) {
  const msg = err?.message || err?.error?.message;
  if (typeof msg !== 'string') return fallback;
  const lower = msg.toLowerCase();
  if (lower.includes('invalid') || lower.includes('credential') || lower.includes('password') || lower.includes('user not found')) return 'Email atau password tidak sesuai, atau akun belum dapat digunakan.';
  if (lower.includes('verify') || lower.includes('verification')) return 'Akun memerlukan verifikasi email sebelum dapat masuk.';
  if (lower.includes('rate') || lower.includes('too many')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.';
  return fallback;
}
async function manualTrialLogin(role: string) {
  if (!MANUAL_TRIAL_ALLOWED) return { data: null, error: { message: 'Manual Trial Mode hanya boleh berjalan pada localhost/loopback.' } };
  try {
    const response = await fetch(`${DEMO_API_BASE}/demo/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) return { data: null, error: { message: payload?.error || 'Login simulasi gagal.' } };
    setDemoSession({ token: payload.token, user: payload.user });
    return { data: payload, error: null };
  } catch (e: any) {
    return { data: null, error: { message: e?.message || 'Manual Trial API tidak dapat dihubungi. Pastikan server demo aktif.' } };
  }
}

export const manualTrialMode = MANUAL_TRIAL_ALLOWED;
export const manualTrialRequested = MANUAL_TRIAL_REQUESTED;
export const manualTrialBlocked = MANUAL_TRIAL_REQUESTED && !MANUAL_TRIAL_ALLOWED;

export const authClient = {
  useSession: () => {
    if (MANUAL_TRIAL_REQUESTED) {
      const [session, setSession] = useState<DemoSession | null>(demoSession);
      useEffect(() => {
        const listener = (next: DemoSession | null) => setSession(next);
        demoSessionListeners.add(listener);
        setSession(readStoredDemoSession());
        return () => { demoSessionListeners.delete(listener); };
      }, []);
      return { data: session ? { user: session.user } : null, isPending: false };
    }
    const { neonClient } = getNeon();
    return neonClient.useSession();
  },
  signUp: {
    email: async (args: { email: string; password: string; name: string; callbackURL?: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Neon Auth sign-up tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonClient as any;
      if (typeof client.signUp?.email !== 'function') {
        return { data: null, error: { message: 'Neon Auth sign-up email tidak tersedia pada SDK ini.' } };
      }
      try {
        return await client.signUp.email({
          email: String(args.email || '').trim().toLowerCase(),
          password: args.password,
          name: String(args.name || '').trim(),
          callbackURL: args.callbackURL,
        });
      } catch (e: any) {
        return { data: null, error: { message: safeAuthMessage(e, 'Pendaftaran Admin UAT tidak dapat diproses.') } };
      }
    },
  },
  emailOtp: {
    verifyEmail: async (args: { email: string; otp: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Verifikasi OTP Neon Auth tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonClient as any;
      if (typeof client.emailOtp?.verifyEmail !== 'function') {
        return { data: null, error: { message: 'Verifikasi Email OTP tidak tersedia pada SDK ini.' } };
      }
      try {
        return await client.emailOtp.verifyEmail({
          email: String(args.email || '').trim().toLowerCase(),
          otp: String(args.otp || '').trim(),
        });
      } catch (e: any) {
        return { data: null, error: { message: safeAuthMessage(e, 'Kode OTP tidak dapat diverifikasi.') } };
      }
    },
    sendVerificationOtp: async (args: { email: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Pengiriman OTP Neon Auth tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonClient as any;
      if (typeof client.emailOtp?.sendVerificationOtp !== 'function') {
        return { data: null, error: { message: 'Pengiriman Email OTP tidak tersedia pada SDK ini.' } };
      }
      try {
        return await client.emailOtp.sendVerificationOtp({
          email: String(args.email || '').trim().toLowerCase(),
          type: 'email-verification',
        });
      } catch (e: any) {
        return { data: null, error: { message: safeAuthMessage(e, 'Kode OTP tidak dapat dikirim ulang.') } };
      }
    },
  },
  signIn: {
    email: async (args: { email: string; password: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Gunakan pemilih akun pada Manual Trial Mode; autentikasi Neon tidak digunakan.' } };
      const { neonClient } = getNeon();
      const email = String(args.email || '').trim().toLowerCase();
      const password = String(args.password ?? '');
      try { return await neonClient.signIn.email({ email, password }); }
      catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Login tidak berhasil. Periksa kredensial Anda.') } }; }
    },
    social: async (args: { provider: string; callbackURL: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Login OAuth tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonClient as any;
      if (typeof client.signIn?.social !== 'function') {
        return { data: null, error: { message: 'Login OAuth tidak tersedia pada SDK Neon Auth ini.' } };
      }
      try {
        return await client.signIn.social({
          provider: String(args.provider || '').trim(),
          callbackURL: args.callbackURL,
        });
      } catch (e: any) {
        return { data: null, error: { message: safeAuthMessage(e, 'Login Google tidak dapat dimulai.') } };
      }
    },
    manualTrial: manualTrialLogin,
  },
  signOut: async () => {
    if (MANUAL_TRIAL_REQUESTED) {
      const current = demoSession;
      if (current?.token && MANUAL_TRIAL_ALLOWED) {
        try { await fetch(`${DEMO_API_BASE}/demo/logout`, { method: 'POST', headers: { Authorization: `Bearer ${current.token}` } }); } catch { /* local token is still cleared */ }
      }
      setDemoSession(null);
      return { data: { success: true } };
    }
    const { neonClient } = getNeon();
    return neonClient.signOut();
  },
  requestPasswordReset: async (args: { email: string; redirectTo?: string }) => {
    if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Password reset tidak tersedia untuk akun simulasi.' } };
    const { neonClient } = getNeon();
    const email = String(args.email || '').trim().toLowerCase();
    const client: any = neonClient as any;
    try {
      if (typeof client.requestPasswordReset === 'function') return await client.requestPasswordReset({ email, redirectTo: args.redirectTo });
      if (typeof client.forgetPassword === 'function') return await client.forgetPassword({ email, redirectTo: args.redirectTo });
      return { data: null, error: { message: 'Fitur reset password tidak tersedia pada klien autentikasi saat ini.' } };
    } catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Permintaan reset password tidak dapat diproses saat ini.') } }; }
  },
  resetPassword: async (args: { newPassword: string; token?: string }) => {
    if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Password reset tidak tersedia untuk akun simulasi.' } };
    const { neonClient } = getNeon();
    const client: any = neonClient as any;
    try {
      if (typeof client.resetPassword === 'function') return await client.resetPassword({ newPassword: args.newPassword, token: args.token });
      return { data: null, error: { message: 'Fitur reset password tidak tersedia pada klien autentikasi saat ini.' } };
    } catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Reset password tidak dapat diproses. Token mungkin tidak valid atau kedaluwarsa.') } }; }
  },
  admin: {
    createUser: async (args: { email: string; password: string; name: string; role?: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Neon Auth Admin tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonAuth as any;
      const admin = client.admin || (neonClient as any).admin || client;
      if (typeof admin.createUser !== 'function') return { data: null, error: { message: 'Neon Auth Admin createUser tidak tersedia pada SDK ini.' } };
      try { return await admin.createUser(args); }
      catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Pembuatan identitas Auth gagal.') } }; }
    },
    banUser: async (args: { userId: string; banReason?: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Neon Auth Admin tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonAuth as any;
      const admin = client.admin || (neonClient as any).admin || client;
      if (typeof admin.banUser !== 'function') return { data: null, error: { message: 'Neon Auth Admin banUser tidak tersedia pada SDK ini.' } };
      try { return await admin.banUser(args); }
      catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Penonaktifan identitas Auth gagal.') } }; }
    },
    unbanUser: async (args: { userId: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Neon Auth Admin tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonAuth as any;
      const admin = client.admin || (neonClient as any).admin || client;
      if (typeof admin.unbanUser !== 'function') return { data: null, error: { message: 'Neon Auth Admin unbanUser tidak tersedia pada SDK ini.' } };
      try { return await admin.unbanUser(args); }
      catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Reaktivasi identitas Auth gagal.') } }; }
    },
    revokeUserSessions: async (args: { userId: string }) => {
      if (MANUAL_TRIAL_REQUESTED) return { data: null, error: { message: 'Neon Auth Admin tidak tersedia dalam Manual Trial Mode.' } };
      const { neonClient } = getNeon();
      const client: any = neonAuth as any;
      const admin = client.admin || (neonClient as any).admin || client;
      if (typeof admin.revokeUserSessions !== 'function') return { data: null, error: { message: 'Neon Auth Admin revokeUserSessions tidak tersedia pada SDK ini.' } };
      try { return await admin.revokeUserSessions(args); }
      catch (e: any) { return { data: null, error: { message: safeAuthMessage(e, 'Pencabutan sesi Auth gagal.') } }; }
    },
  }
};

export async function getBearerToken(): Promise<string> {
  if (MANUAL_TRIAL_REQUESTED) {
    if (!MANUAL_TRIAL_ALLOWED) throw new Error('Manual Trial Mode diblokir: frontend harus berjalan di localhost/loopback.');
    const session = demoSession || readStoredDemoSession();
    if (!session?.token) throw new Error('Sesi simulasi tidak tersedia. Silakan pilih akun dan masuk kembali.');
    return session.token;
  }
  const { neonAuth } = getNeon();
  const token = await neonAuth.getJWTToken();
  if (!token || typeof token !== 'string') throw new Error('Sesi autentikasi tidak tersedia. Silakan masuk kembali.');
  return token;
}
