import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_LOGIN_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const SCRYPT_KEYLEN = 64;

interface StoredCredential {
  username: string;
  salt: string;
  hash: Buffer;
}

interface SessionEntry {
  username: string;
  expiresAt: number;
}

interface AttemptBucket {
  count: number;
  resetAt: number;
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: Buffer } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  return { salt, hash };
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Burn comparable time before returning false
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualHash(password: string, stored: StoredCredential): boolean {
  const derived = crypto.scryptSync(password, stored.salt, SCRYPT_KEYLEN);
  if (derived.length !== stored.hash.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, stored.hash);
}

function readEnvCredential(): StoredCredential | null {
  const envPassword = (process.env.HOST_ADMIN_PASSWORD ?? '').trim();
  if (!envPassword) {
    return null;
  }
  const envUsername = (process.env.HOST_ADMIN_USERNAME ?? '').trim() || 'admin';
  const { salt, hash } = hashPassword(envPassword);
  return { username: envUsername, salt, hash };
}

// Optional Supabase server client for persistent Host credential storage (salted scrypt hashes only)
const SUPABASE_HOST_TABLE = (() => {
  const raw = (process.env.SUPABASE_HOST_TABLE ?? '').trim();
  return /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(raw) ? raw : 'host_credentials';
})();
const SUPABASE_CREDENTIAL_ID = 'primary';

function createSupabaseAdminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL ?? '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ''
  ).trim();
  if (!url || !key) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
      return null;
    }
  } catch {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const supabaseAdmin = createSupabaseAdminClient();

// A configured process.env passcode always provides a fallback/override if Supabase is empty/unset.
let claimedCredential: StoredCredential | null = null;
const envCredential: StoredCredential | null = readEnvCredential();

const sessions = new Map<string, SessionEntry>();
const loginAttempts = new Map<string, AttemptBucket>();

interface SupabaseHostCredentialRow {
  username: string;
  password_salt: string;
  password_hash: string;
}

async function fetchSupabaseCredential(): Promise<StoredCredential | null> {
  if (!supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin
    .from(SUPABASE_HOST_TABLE)
    .select('username, password_salt, password_hash')
    .eq('id', SUPABASE_CREDENTIAL_ID)
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  const row = data as SupabaseHostCredentialRow;
  if (
    typeof row.username !== 'string' ||
    typeof row.password_salt !== 'string' ||
    typeof row.password_hash !== 'string'
  ) {
    return null;
  }
  const hashBuf = Buffer.from(row.password_hash, 'hex');
  if (hashBuf.length !== SCRYPT_KEYLEN) {
    return null;
  }
  return {
    username: row.username,
    salt: row.password_salt,
    hash: hashBuf,
  };
}

async function saveSupabaseCredential(username: string, salt: string, hash: Buffer): Promise<void> {
  if (!supabaseAdmin) {
    throw new Error('Supabase is not configured on the server.');
  }
  const { error } = await supabaseAdmin.from(SUPABASE_HOST_TABLE).upsert(
    {
      id: SUPABASE_CREDENTIAL_ID,
      username,
      password_salt: salt,
      password_hash: hash.toString('hex'),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) {
    throw new Error(error.message || 'Unable to save host credentials to Supabase.');
  }
}

async function getActiveCredential(): Promise<{
  credential: StoredCredential | null;
  source: 'supabase' | 'env' | 'setup' | 'none';
}> {
  if (supabaseAdmin) {
    const dbCred = await fetchSupabaseCredential().catch(() => null);
    if (dbCred) {
      return { credential: dbCred, source: 'supabase' };
    }
  }
  if (envCredential) {
    return { credential: envCredential, source: 'env' };
  }
  if (claimedCredential) {
    return { credential: claimedCredential, source: 'setup' };
  }
  return { credential: null, source: 'none' };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function getValidSession(req: Request): SessionEntry | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const entry = sessions.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return entry;
}

function createSession(username: string): string {
  // Prune expired entries occasionally
  const now = Date.now();
  for (const [k, v] of sessions.entries()) {
    if (now > v.expiresAt) sessions.delete(k);
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username, expiresAt: now + SESSION_TTL_MS });
  return token;
}

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function isRateLimited(clientKey: string): boolean {
  const bucket = loginAttempts.get(clientKey);
  if (!bucket) return false;
  if (Date.now() > bucket.resetAt) {
    loginAttempts.delete(clientKey);
    return false;
  }
  return bucket.count >= MAX_LOGIN_ATTEMPTS;
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const existing = loginAttempts.get(clientKey);
  if (!existing || now > existing.resetAt) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
    return;
  }
  existing.count += 1;
}

function clearAttempts(clientKey: string): void {
  loginAttempts.delete(clientKey);
}

interface ServerSheetsConfig {
  webhookUrl: string;
  spreadsheetUrl: string | null;
  title: string;
}

const DEFAULT_SHEET_TITLE = 'Diversion Transient House — Reservations';
const ALLOWED_REDIRECT_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

function isValidAppsScriptWebhookUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      /^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(parsed.pathname) &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function isValidSheetsViewUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'docs.google.com' &&
      /^\/spreadsheets\/d\/[a-zA-Z0-9_-]+/.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function sanitizeSheetText(value: unknown, maxLen = 400): string {
  const str = typeof value === 'string' ? value : String(value ?? '');
  const clean = str.replace(/\r?\n/g, ' ').trim().slice(0, maxLen);
  if (/^[=+\-@\t\r]/.test(clean)) {
    return `'${clean}`;
  }
  return clean;
}

function sanitizeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : fallback;
}

function readEnvSheetsConfig(): ServerSheetsConfig | null {
  const envWebhook = (process.env.GOOGLE_SHEETS_WEBHOOK_URL ?? '').trim();
  if (!envWebhook || !isValidAppsScriptWebhookUrl(envWebhook)) {
    return null;
  }
  const envView = (process.env.GOOGLE_SHEETS_VIEW_URL ?? '').trim();
  return {
    webhookUrl: envWebhook,
    spreadsheetUrl: envView && isValidSheetsViewUrl(envView) ? envView : null,
    title: DEFAULT_SHEET_TITLE,
  };
}

const envSheetsConfig = readEnvSheetsConfig();
let runtimeSheetsConfig: ServerSheetsConfig | null = null;

function getActiveSheetsConfig(): ServerSheetsConfig | null {
  return envSheetsConfig ?? runtimeSheetsConfig;
}

function buildSanitizedSheetPayload(raw: Record<string, unknown>): Record<string, string | number> {
  return {
    timestamp: sanitizeSheetText(raw.createdAt || new Date().toISOString(), 64),
    referenceCode: sanitizeSheetText(raw.referenceCode, 32),
    status: sanitizeSheetText(raw.status, 24),
    roomLabel: sanitizeSheetText(raw.roomLabel, 32),
    roomTypeName: sanitizeSheetText(raw.roomTypeName, 64),
    checkIn: sanitizeSheetText(raw.checkIn, 16),
    checkOut: sanitizeSheetText(raw.checkOut, 16),
    nights: sanitizeNumber(raw.nights),
    weekdayNights: sanitizeNumber(raw.weekdayNights),
    weekendNights: sanitizeNumber(raw.weekendNights),
    guests: sanitizeNumber(raw.guests, 1),
    bringPets: raw.bringPets ? 'Yes' : 'No',
    guestName: sanitizeSheetText(raw.guestName, 100),
    guestPhone: sanitizeSheetText(raw.guestPhone, 32),
    guestEmail: sanitizeSheetText(raw.guestEmail, 120),
    roomSubtotal: sanitizeNumber(raw.roomSubtotal),
    totalAmount: sanitizeNumber(raw.totalAmount),
    quoteRequired: raw.quoteRequired ? 'Yes (confirm final rate)' : 'No',
    notes: sanitizeSheetText(raw.notes, 400),
  };
}

async function postToAppsScriptSafely(
  webhookUrl: string,
  payload: unknown
): Promise<{ ok: boolean; status: number }> {
  if (!isValidAppsScriptWebhookUrl(webhookUrl)) {
    throw new Error('Configured Google Sheets webhook URL is invalid.');
  }

  let res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    redirect: 'manual',
  });

  // Google Apps Script Web Apps respond with a 302 redirect to script.googleusercontent.com
  if ([301, 302, 303, 307, 308].includes(res.status)) {
    const location = res.headers.get('location');
    if (location) {
      const nextUrl = new URL(location, webhookUrl);
      if (
        nextUrl.protocol === 'https:' &&
        ALLOWED_REDIRECT_HOSTS.has(nextUrl.hostname)
      ) {
        res = await fetch(nextUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
        });
      }
    }
  }

  return { ok: res.ok || [301, 302, 303].includes(res.status), status: res.status };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/host/auth/status', async (req: Request, res: Response) => {
    const { source } = await getActiveCredential();
    const session = getValidSession(req);
    res.json({
      configured: source !== 'none',
      source,
      supabaseConfigured: supabaseAdmin !== null,
      tableName: SUPABASE_HOST_TABLE,
      authenticated: session !== null,
      username: session?.username ?? null,
    });
  });

  app.post('/api/host/auth/setup', async (req: Request, res: Response) => {
    const { source } = await getActiveCredential();
    if (source !== 'none') {
      res.status(409).json({
        error: 'Host account is already configured. Please sign in instead.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';

    if (rawUsername.length < 2 || rawUsername.length > 64) {
      res.status(400).json({ error: 'Username must be between 2 and 64 characters.' });
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(rawPassword);
    // Atomic claim check before assigning in single-threaded JS turn
    if (claimedCredential !== null || envCredential !== null) {
      res.status(409).json({ error: 'Host account has already been set up.' });
      return;
    }

    let savedTo: 'supabase' | 'memory' = 'memory';
    if (supabaseAdmin) {
      try {
        await saveSupabaseCredential(rawUsername, salt, hash);
        savedTo = 'supabase';
      } catch {
        // Keep in-memory fallback so setup does not brick preview if table is not created yet
        claimedCredential = { username: rawUsername, salt, hash };
      }
    } else {
      claimedCredential = { username: rawUsername, salt, hash };
    }

    const token = createSession(rawUsername);
    res.status(201).json({ token, username: rawUsername, savedTo });
  });

  app.post('/api/host/auth/login', async (req: Request, res: Response) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const { credential } = await getActiveCredential();
    if (!credential) {
      res.status(400).json({
        error: 'Host account has not been set up yet.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';

    const usernameOk = safeEqualText(rawUsername, credential.username);
    const passwordOk = rawPassword.length > 0 && safeEqualHash(rawPassword, credential);

    if (!usernameOk || !passwordOk) {
      recordFailedAttempt(clientKey);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearAttempts(clientKey);
    const token = createSession(credential.username);
    res.json({ token, username: credential.username });
  });

  // Host-only endpoint to update and persist Host username + salted scrypt password hash in Supabase
  app.post('/api/host/auth/credentials', async (req: Request, res: Response) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({ error: 'Host sign-in required.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';

    if (rawUsername.length < 2 || rawUsername.length > 64) {
      res.status(400).json({ error: 'Username must be between 2 and 64 characters.' });
      return;
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    if (!supabaseAdmin) {
      res.status(400).json({
        error:
          'Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Settings -> Secrets first.',
      });
      return;
    }

    const { salt, hash } = hashPassword(rawPassword);
    try {
      await saveSupabaseCredential(rawUsername, salt, hash);
      // Update current session username label
      const token = extractBearerToken(req);
      if (token) {
        const entry = sessions.get(token);
        if (entry) entry.username = rawUsername;
      }
      res.json({ ok: true, username: rawUsername, source: 'supabase' });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to save credentials to Supabase.',
      });
    }
  });

  app.post('/api/host/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.json({ ok: true });
  });

  // Google Sheets webhook status (never exposes the secret webhook URL)
  app.get('/api/sheets/status', (_req: Request, res: Response) => {
    const cfg = getActiveSheetsConfig();
    res.json({
      configured: cfg !== null,
      source: envSheetsConfig ? 'env' : runtimeSheetsConfig ? 'host' : 'none',
      spreadsheetUrl: cfg?.spreadsheetUrl ?? null,
      title: cfg?.title ?? DEFAULT_SHEET_TITLE,
    });
  });

  // Host-only endpoint to save Google Apps Script Web App URL
  app.post('/api/host/sheets-config', (req: Request, res: Response) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({ error: 'Host sign-in required.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const webhookUrl = typeof body?.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
    const spreadsheetUrl =
      typeof body?.spreadsheetUrl === 'string' ? body.spreadsheetUrl.trim() : '';
    const title =
      typeof body?.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : DEFAULT_SHEET_TITLE;

    if (!isValidAppsScriptWebhookUrl(webhookUrl)) {
      res.status(400).json({
        error:
          'Please paste a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
      });
      return;
    }
    if (spreadsheetUrl && !isValidSheetsViewUrl(spreadsheetUrl)) {
      res.status(400).json({
        error:
          'Please enter a valid Google Sheet link (https://docs.google.com/spreadsheets/d/...).',
      });
      return;
    }

    runtimeSheetsConfig = {
      webhookUrl,
      spreadsheetUrl: spreadsheetUrl || null,
      title,
    };

    res.json({
      configured: true,
      spreadsheetUrl: runtimeSheetsConfig.spreadsheetUrl,
      title: runtimeSheetsConfig.title,
    });
  });

  app.delete('/api/host/sheets-config', (req: Request, res: Response) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({ error: 'Host sign-in required.' });
      return;
    }
    runtimeSheetsConfig = null;
    res.json({ ok: true });
  });

  // Public single-booking auto-sync (uses server-trusted webhook only)
  app.post('/api/sheets/sync', async (req: Request, res: Response) => {
    const cfg = getActiveSheetsConfig();
    if (!cfg) {
      res.json({ synced: false, configured: false });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const booking =
      body?.booking && typeof body.booking === 'object'
        ? (body.booking as Record<string, unknown>)
        : null;

    if (!booking || typeof booking.referenceCode !== 'string' || !booking.referenceCode.trim()) {
      res.status(400).json({ error: 'Missing booking details.' });
      return;
    }

    try {
      const row = buildSanitizedSheetPayload(booking);
      const result = await postToAppsScriptSafely(cfg.webhookUrl, {
        mode: 'append',
        rows: [row],
      });
      if (!result.ok) {
        res.status(502).json({
          synced: false,
          configured: true,
          error: `Google Sheets webhook returned status ${result.status}.`,
        });
        return;
      }
      res.json({
        synced: true,
        configured: true,
        spreadsheetUrl: cfg.spreadsheetUrl,
        title: cfg.title,
      });
    } catch (err) {
      res.status(502).json({
        synced: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Unable to reach Google Sheets webhook.',
      });
    }
  });

  // Host-only batch sync for existing local bookings
  app.post('/api/host/sheets-sync-batch', async (req: Request, res: Response) => {
    const session = getValidSession(req);
    if (!session) {
      res.status(401).json({ error: 'Host sign-in required.' });
      return;
    }
    const cfg = getActiveSheetsConfig();
    if (!cfg) {
      res.status(400).json({ error: 'Google Sheets webhook is not configured yet.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawList = Array.isArray(body?.bookings) ? body.bookings.slice(0, 250) : [];
    const rows = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map(buildSanitizedSheetPayload);

    if (rows.length === 0) {
      res.json({ synced: true, count: 0 });
      return;
    }

    try {
      const result = await postToAppsScriptSafely(cfg.webhookUrl, {
        mode: 'batch',
        rows,
      });
      if (!result.ok) {
        res.status(502).json({
          error: `Google Sheets webhook returned status ${result.status}.`,
        });
        return;
      }
      res.json({ synced: true, count: rows.length });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Google Sheets webhook.',
      });
    }
  });

  // Unknown API routes return clean JSON 404
  app.all('/api/{*splat}', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (indexFile.startsWith(distDir + path.sep) && fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
        return;
      }
      res.status(404).send('Build not found.');
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err: unknown) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
