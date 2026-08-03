/**
 * getHospitalOrgFhirId.ts
 *
 * Resolves the hospital organization FHIR id for the currently logged-in
 * Hospital Admin (Sub-System Admin, RoleId 3 in the backend).
 *
 * Why this replaces the old inline version:
 *   The previous helper only inspected whatever happened to already be
 *   sitting in the `fdh_user` AsyncStorage blob (hospitalOrgFhirId /
 *   organizationFhirId / orgFhirId / hospitalId / hospital.organizationFhirId).
 *   If the login response doesn't actually carry any of those flat keys —
 *   which is likely, since the backend models this link as a separate FHIR
 *   resource association (fdh_user_fhir_resource_associations), not a field
 *   on the user record — every candidate is undefined and the function
 *   silently returns null. Every screen built on top of it then either never
 *   fires its fetch, or fetches `.../undefined`, and `loading` never clears.
 *
 * This version:
 *   1. Tries the same flat-field guesses first (cheap, no network call).
 *   2. Falls back to GET /api/v{version}/SubSystemAdmin/{userId}, which is
 *      the actual backend source of truth for this linkage.
 *   3. Caches the resolved id in AsyncStorage so subsequent screens don't
 *      re-hit the network on every mount.
 *
 * Import this everywhere the old per-screen inline copy was used, and
 * delete the duplicated inline versions.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = 'http://68.178.167.169/fdh';
const API_VERSION = '1';
const CACHE_KEY = 'fdh_hospital_org_fhir_id';

let inFlightResolution: Promise<number | null> | null = null;

function pickFirst(source: Record<string, any> | undefined | null, keys: string[]): any {
  if (!source) return undefined;
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

async function readCachedId(): Promise<number | null> {
  try {
    const cached = await AsyncStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed = Number(cached);
      if (!Number.isNaN(parsed)) return parsed;
    }
  } catch {
    // ignore — fall through to resolution
  }
  return null;
}

async function readFdhUser(): Promise<Record<string, any> | null> {
  try {
    const raw = await AsyncStorage.getItem('fdh_user');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.warn('[getHospitalOrgFhirId] fdh_user is not valid JSON', err);
    return null;
  }
}

/**
 * Clears the cached org id — call this on logout, or if you suspect the
 * cached value is stale (e.g. after switching hospital assignment).
 */
export async function clearHospitalOrgFhirIdCache(): Promise<void> {
  await AsyncStorage.removeItem(CACHE_KEY);
}

/**
 * Resolves the hospital org FHIR id for the current user.
 * Returns null (and logs why) if it genuinely cannot be resolved —
 * callers should treat null as "show an error state", not "keep loading".
 */
export async function getHospitalOrgFhirId(): Promise<number | null> {
  // 1. Cache
  const cached = await readCachedId();
  if (cached !== null) return cached;

  // De-dupe concurrent calls from multiple screens mounting at once.
  if (inFlightResolution) return inFlightResolution;

  inFlightResolution = (async () => {
    const user = await readFdhUser();
    if (!user) {
      console.warn('[getHospitalOrgFhirId] no fdh_user found in AsyncStorage — is the user logged in?');
      return null;
    }

    // 2. Cheap local guesses first (covers the case where login *does*
    //    already embed this — keep updating this list as you confirm the
    //    real shape from the console.log below).
    const flatCandidate = pickFirst(user, [
      'hospitalOrgFhirId',
      'organizationFhirId',
      'orgFhirId',
      'hospitalId',
    ]) ?? pickFirst(user?.hospital, ['organizationFhirId', 'id']);

    if (flatCandidate !== undefined) {
      const id = Number(flatCandidate);
      if (!Number.isNaN(id)) {
        await AsyncStorage.setItem(CACHE_KEY, String(id));
        return id;
      }
    }

    // 3. Server-side resolution via the Sub-System Admin association.
    const userId = pickFirst(user, ['userId', 'id', 'sub']);
    if (!userId) {
      console.warn('[getHospitalOrgFhirId] fdh_user has no userId/id field — cannot resolve org via API. Raw user:', user);
      return null;
    }

    try {
      const token = await AsyncStorage.getItem('fdh_access_token');
      const res = await fetch(`${API_BASE}/api/v${API_VERSION}/SubSystemAdmin/${userId}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok) {
        console.warn(`[getHospitalOrgFhirId] SubSystemAdmin/${userId} returned ${res.status}`);
        return null;
      }

      const data = await res.json().catch(() => ({}));
      const source = { ...(data ?? {}), ...(data?.data ?? {}) };
      const resolved = pickFirst(source, [
        'organizationFhirId',
        'hospitalOrgFhirId',
        'organizationId',
        'orgFhirId',
      ]);

      if (resolved === undefined) {
        console.warn('[getHospitalOrgFhirId] SubSystemAdmin response had no recognizable org id field. Raw response:', data);
        return null;
      }

      const id = Number(resolved);
      if (Number.isNaN(id)) return null;

      await AsyncStorage.setItem(CACHE_KEY, String(id));
      return id;
    } catch (err) {
      console.warn('[getHospitalOrgFhirId] network error resolving org id', err);
      return null;
    }
  })();

  try {
    return await inFlightResolution;
  } finally {
    inFlightResolution = null;
  }
}