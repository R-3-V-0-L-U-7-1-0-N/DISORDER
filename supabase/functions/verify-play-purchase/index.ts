// DISORDER — Server-Authoritative Google Play Billing Receipt Verifier (Supabase Edge Function)
// Verifies purchaseToken directly with Google Play Android Publisher API v3 before crediting
// Diamonds or VIP entitlements via service_role-only RPC `wallet_record_play_purchase_verified`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const DEFAULT_PACKAGE_NAME = 'com.revolutiongames.disorder';
const ANDROID_PUBLISHER_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const GOOGLE_TOKEN_URI = 'https://oauth2.googleapis.com/token';

const ALLOWED_SKUS = new Set([
  'disorder_remove_ads',
  'disorder_sandbox_pro',
  'disorder_founder_pack',
  'disorder_diamonds_50',
  'disorder_diamonds_160',
  'disorder_diamonds_280',
  'disorder_diamonds_600',
  'disorder_diamonds_1250',
  'disorder_diamonds_3300',
]);

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

let cachedGoogleToken: { accessToken: string; expiresAtMs: number } | null = null;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncodeJson(obj: Record<string, unknown>): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(obj)));
}

function pemToPkcs8ArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGooglePlayAccessToken(sa: ServiceAccountKey): Promise<string> {
  const nowMs = Date.now();
  if (cachedGoogleToken && cachedGoogleToken.expiresAtMs - 60_000 > nowMs) {
    return cachedGoogleToken.accessToken;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const tokenUri = sa.token_uri || GOOGLE_TOKEN_URI;

  const headerB64 = base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT' });
  const claimB64 = base64UrlEncodeJson({
    iss: sa.client_email,
    scope: ANDROID_PUBLISHER_SCOPE,
    aud: tokenUri,
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const signingInput = `${headerB64}.${claimB64}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToPkcs8ArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );

  const assertion = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;

  const tokenRes = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status}): ${errText.slice(0, 180)}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new Error('Google OAuth response missing access_token');
  }

  cachedGoogleToken = {
    accessToken: tokenJson.access_token,
    expiresAtMs: nowMs + (Number(tokenJson.expires_in) || 3500) * 1000,
  };
  return cachedGoogleToken.accessToken;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, code: 'method_not_allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const serviceAccountRaw = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON') || '';
  const packageName = (Deno.env.get('GOOGLE_PLAY_PACKAGE_NAME') || DEFAULT_PACKAGE_NAME).trim();

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey || !serviceAccountRaw) {
    return jsonResponse(
      {
        ok: false,
        code: 'verification_unavailable',
        error: 'Server purchase verification secrets are not configured yet.',
      },
      503
    );
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ ok: false, code: 'unauthenticated' }, 401);
  }

  // 1) Authenticate caller JWT using anon client bound to caller's Authorization header
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user?.id) {
    return jsonResponse({ ok: false, code: 'unauthenticated' }, 401);
  }
  const userId = userData.user.id;

  // 2) Parse and validate request payload
  let body: { skuId?: unknown; purchaseToken?: unknown; orderId?: unknown };
  try {
    body = (await req.json()) as { skuId?: unknown; purchaseToken?: unknown; orderId?: unknown };
  } catch {
    return jsonResponse({ ok: false, code: 'invalid_payload' }, 400);
  }

  const skuId = typeof body.skuId === 'string' ? body.skuId.trim() : '';
  const purchaseToken = typeof body.purchaseToken === 'string' ? body.purchaseToken.trim() : '';
  const clientOrderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';

  if (!ALLOWED_SKUS.has(skuId)) {
    return jsonResponse({ ok: false, code: 'invalid_sku' }, 400);
  }
  if (purchaseToken.length < 12) {
    return jsonResponse({ ok: false, code: 'invalid_receipt' }, 400);
  }

  // 3) Verify purchase directly with Google Play Android Publisher API v3
  let sa: ServiceAccountKey;
  try {
    sa = JSON.parse(serviceAccountRaw) as ServiceAccountKey;
    if (!sa.client_email || !sa.private_key) {
      throw new Error('Missing client_email or private_key');
    }
  } catch {
    return jsonResponse(
      { ok: false, code: 'verification_unavailable', error: 'Invalid service account JSON secret.' },
      503
    );
  }

  let verifiedOrderId = clientOrderId || null;
  try {
    const accessToken = await getGooglePlayAccessToken(sa);
    const verifyUrl =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}` +
      `/purchases/products/${encodeURIComponent(skuId)}/tokens/${encodeURIComponent(purchaseToken)}`;

    const playRes = await fetch(verifyUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (playRes.status === 400 || playRes.status === 404 || playRes.status === 410) {
      return jsonResponse({ ok: false, code: 'invalid_receipt' }, 400);
    }
    if (!playRes.ok) {
      const detail = await playRes.text().catch(() => '');
      return jsonResponse(
        {
          ok: false,
          code: 'verification_failed',
          error: `Google Play API returned ${playRes.status}: ${detail.slice(0, 160)}`,
        },
        502
      );
    }

    const playData = (await playRes.json()) as {
      purchaseState?: number;
      orderId?: string;
    };

    // Google Play purchaseState: 0 = Purchased, 1 = Canceled, 2 = Pending
    if (playData.purchaseState === 2) {
      return jsonResponse({ ok: false, code: 'purchase_pending' }, 200);
    }
    if (playData.purchaseState === 1) {
      return jsonResponse({ ok: false, code: 'purchase_cancelled' }, 200);
    }
    if (playData.purchaseState !== 0) {
      return jsonResponse({ ok: false, code: 'invalid_receipt' }, 400);
    }

    if (typeof playData.orderId === 'string' && playData.orderId.trim().length > 0) {
      verifiedOrderId = playData.orderId.trim();
    }
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        code: 'verification_failed',
        error: err instanceof Error ? err.message : 'Google Play verification error',
      },
      502
    );
  }

  // 4) Credit wallet & entitlements atomically via service_role-only RPC
  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: rpcData, error: rpcErr } = await adminClient.rpc(
    'wallet_record_play_purchase_verified',
    {
      p_user_id: userId,
      p_sku_id: skuId,
      p_purchase_token: purchaseToken,
      p_order_id: verifiedOrderId,
    }
  );

  if (rpcErr || !rpcData || typeof rpcData !== 'object') {
    return jsonResponse(
      {
        ok: false,
        code: 'rpc_error',
        error: rpcErr?.message || 'Could not credit verified purchase.',
      },
      500
    );
  }

  const payload = rpcData as Record<string, unknown>;
  return jsonResponse({
    ...payload,
    verified: true,
    orderId: verifiedOrderId,
  });
});
