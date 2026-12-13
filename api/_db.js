const crypto = require('crypto');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
const ADMIN_USER = process.env.ADMIN_USER || 'greendreams';
const DEFAULT_PASS = process.env.ADMIN_PASSWORD || 'greendreams2026';
const TOKEN_SECRET = SERVICE_KEY || process.env.ADMIN_SECRET || 'green-dreams-fallback-secret-change-me';

function isConfigured() {
  return Boolean(SUPABASE_URL && SERVICE_KEY);
}

async function sb(path, { method = 'GET', body, prefer } = {}) {
  if (!isConfigured()) {
    const err = new Error('Supabase ulanmagan (SUPABASE_URL yoki SUPABASE_SERVICE_ROLE_KEY topilmadi).');
    err.status = 503;
    throw err;
  }
  const headers = {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const msg = (data && (data.message || data.error || data.hint)) || `Supabase xatosi (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({ user, exp: Date.now() + 12 * 3600 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

module.exports = {
  ADMIN_USER,
  DEFAULT_PASS,
  isConfigured,
  sb,
  sha256Hex,
  signToken,
  verifyToken,
};
