import type { CustomRule, Lang } from '../shared/types';
import { useStore, type Place } from '../store';
import { API_URL, ApiError, getJson } from './api';
import { isSupabaseConfigured, supabase } from './supabase';
import { deleteUserPlace, fetchUserPlaces, fetchUserRules, saveUserPlace, syncUserRules, updateUserProfile } from './supabaseSync';

type UserProfile = {
  id: string;
  email: string;
  lang: Lang;
  isPro: boolean;
  tempUnit: 'C' | 'F';
  windUnit: 'kmh' | 'mph';
};

type AuthPayload = {
  token: string;
  user: UserProfile;
  places: Place[];
  rules: CustomRule[];
};

type MePayload = {
  user: UserProfile;
  places: Place[];
  rules: CustomRule[];
};

export const isAccountConfigured = Boolean(isSupabaseConfigured || API_URL);

function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

function mergeCloudState(places: Place[], rules: CustomRule[]) {
  const s = useStore.getState();
  for (const p of places) s.addPlace(p);
  if (rules.length > 0 && s.prefs.rules.length === 0) {
    s.setPrefs({ rules });
  }
}

async function pushUnsyncedLocalToApi(token: string, cloudPlaces: Place[], cloudRules: CustomRule[]) {
  const s = useStore.getState();
  await getJson(`${API_URL}/v1/me/profile`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({
      lang: s.lang,
      isPro: s.isPro,
      tempUnit: s.units.temp,
      windUnit: s.units.wind,
    }),
  }).catch(() => undefined);

  const cloudIds = new Set(cloudPlaces.map((p) => p.id));
  for (const p of s.places) {
    if (!cloudIds.has(p.id)) {
      await getJson(`${API_URL}/v1/me/places`, {
        method: 'PUT',
        headers: authHeaders(token),
        body: JSON.stringify(p),
      }).catch(() => undefined);
    }
  }
  if (cloudRules.length === 0 && s.prefs.rules.length > 0) {
    await getJson(`${API_URL}/v1/me/rules`, {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify({ rules: s.prefs.rules }),
    }).catch(() => undefined);
  }
}

async function syncLocalToSupabase(userId: string, cloudPlaces: Place[], cloudRules: CustomRule[]) {
  const s = useStore.getState();
  await updateUserProfile(userId, {
    lang: s.lang,
    isPro: s.isPro,
    tempUnit: s.units.temp,
    windUnit: s.units.wind,
  }).catch(() => undefined);

  const cloudIds = new Set(cloudPlaces.map((p) => p.id));
  for (const p of s.places) {
    if (!cloudIds.has(p.id)) {
      await saveUserPlace(userId, p).catch(() => undefined);
    }
  }
  if (cloudRules.length === 0 && s.prefs.rules.length > 0) {
    await syncUserRules(userId, s.prefs.rules).catch(() => undefined);
  }
}

export async function signInAccount(email: string, password: string): Promise<void> {
  const cleanEmail = email.trim();
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) throw error;
    if (data.user) {
      useStore.getState().setAuth(data.session?.access_token ?? null, data.user.email ?? cleanEmail);
      const [places, rules] = await Promise.all([
        fetchUserPlaces(data.user.id).catch(() => []),
        fetchUserRules(data.user.id).catch(() => []),
      ]);
      mergeCloudState(places, rules);
      await syncLocalToSupabase(data.user.id, places, rules);
    }
    return;
  }
  if (!API_URL) throw new Error('Account server is not configured.');
  const res = await getJson<AuthPayload>(`${API_URL}/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cleanEmail, password }),
  });
  useStore.getState().setAuth(res.token, res.user.email);
  mergeCloudState(res.places, res.rules);
  await pushUnsyncedLocalToApi(res.token, res.places, res.rules);
}

export async function signUpAccount(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const cleanEmail = email.trim();
  const s = useStore.getState();
  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password });
    if (error) throw error;
    if (data.session) {
      s.setAuth(data.session.access_token, data.session.user.email ?? cleanEmail);
      await syncLocalToSupabase(data.session.user.id, [], []);
      return { needsConfirmation: false };
    }
    return { needsConfirmation: true };
  }
  if (!API_URL) throw new Error('Account server is not configured.');
  const res = await getJson<AuthPayload>(`${API_URL}/v1/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: cleanEmail,
      password,
      lang: s.lang,
      isPro: s.isPro,
      tempUnit: s.units.temp,
      windUnit: s.units.wind,
    }),
  });
  s.setAuth(res.token, res.user.email);
  await pushUnsyncedLocalToApi(res.token, [], []);
  return { needsConfirmation: false };
}

export async function resetPasswordAccount(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (isSupabaseConfigured) {
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    if (error) throw error;
    return;
  }
  throw new Error('Password reset is only available when Supabase authentication is configured.');
}

export async function signOutAccount(): Promise<void> {
  const { authToken, setAuth } = useStore.getState();
  setAuth(null, null);
  if (isSupabaseConfigured) {
    await supabase.auth.signOut().catch(() => undefined);
    return;
  }
  if (API_URL && authToken) {
    await getJson(`${API_URL}/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    }).catch(() => undefined);
  }
}

export async function refreshSession(): Promise<void> {
  const { authToken, setAuth } = useStore.getState();
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    const session = data.session;
    setAuth(session?.access_token ?? null, session?.user.email ?? null);
    if (session?.user) {
      const [places, rules] = await Promise.all([
        fetchUserPlaces(session.user.id).catch(() => []),
        fetchUserRules(session.user.id).catch(() => []),
      ]);
      mergeCloudState(places, rules);
    }
    return;
  }
  if (API_URL && authToken) {
    try {
      const me = await getJson<MePayload>(`${API_URL}/v1/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      setAuth(authToken, me.user.email);
      mergeCloudState(me.places, me.rules);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuth(null, null);
      }
    }
  }
}

export async function syncCloudPlace(place: Place): Promise<void> {
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getSession();
    if (data.session) await saveUserPlace(data.session.user.id, place).catch(() => undefined);
    return;
  }
  const { authToken } = useStore.getState();
  if (API_URL && authToken) {
    await getJson(`${API_URL}/v1/me/places`, {
      method: 'PUT',
      headers: authHeaders(authToken),
      body: JSON.stringify(place),
    }).catch(() => undefined);
  }
}

export async function removeCloudPlace(placeId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getSession();
    if (data.session) await deleteUserPlace(data.session.user.id, placeId).catch(() => undefined);
    return;
  }
  const { authToken } = useStore.getState();
  if (API_URL && authToken) {
    await getJson(`${API_URL}/v1/me/places/${encodeURIComponent(placeId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    }).catch(() => undefined);
  }
}

export async function syncCloudRules(rules: CustomRule[]): Promise<void> {
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getSession();
    if (data.session) await syncUserRules(data.session.user.id, rules).catch(() => undefined);
    return;
  }
  const { authToken } = useStore.getState();
  if (API_URL && authToken) {
    await getJson(`${API_URL}/v1/me/rules`, {
      method: 'PUT',
      headers: authHeaders(authToken),
      body: JSON.stringify({ rules }),
    }).catch(() => undefined);
  }
}

export async function syncCloudProfile(patch: { lang?: Lang; isPro?: boolean; tempUnit?: 'C' | 'F'; windUnit?: 'kmh' | 'mph' }): Promise<void> {
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getSession();
    if (data.session) await updateUserProfile(data.session.user.id, patch).catch(() => undefined);
    return;
  }
  const { authToken } = useStore.getState();
  if (API_URL && authToken) {
    await getJson(`${API_URL}/v1/me/profile`, {
      method: 'PATCH',
      headers: authHeaders(authToken),
      body: JSON.stringify(patch),
    }).catch(() => undefined);
  }
}
