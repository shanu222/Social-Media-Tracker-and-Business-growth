import express from 'express';
import { applyBucketCors } from './storage.js';
import { setupSuperAdmin } from './permissions.js';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import cron from 'node-cron';
import { config } from './config.js';
import { pool, one, tx } from './db.js';
import { migrate } from './migrate.js';
import { requireAuth } from './auth.js';
import { runBackup } from './services/backup.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import accountRoutes from './routes/accounts.js';
import snapshotRoutes from './routes/snapshots.js';
import checklistRoutes from './routes/checklist.js';
import metricRoutes from './routes/metrics.js';
import reviewRoutes from './routes/reviews.js';
import dashboardRoutes from './routes/dashboard.js';
import reportRoutes from './routes/reports.js';
import fileRoutes from './routes/files.js';
import systemRoutes from './routes/system.js';
import productRoutes from './routes/products.js';
import { productTasks, globalTasks, sendDueReminders } from './routes/tasks.js';
import libraryRoutes from './routes/library.js';
import aiRoutes from './routes/ai.js';
import postRoutes from './routes/posts.js';
import messageRoutes from './routes/messages.js';
import { upgradeToProductKpis } from './services/kpiTemplates.js';
import { upgradeToProductChecklists } from './services/checklistTemplates.js';
import { ensureAllJoiningLetters } from './services/letters.js';
import ndaRoutes, { requireNda } from './routes/nda.js';
import letterRoutes, { verifyRouter, autoIssueCertificates } from './routes/letters.js';
import credentialRoutes from './routes/credentials.js';
import { watchCredentialsSite } from './services/credentialLinks.js';
import teamRoutes, { sendEventReminders } from './routes/team.js';
import timeRoutes, { capStaleTimers } from './routes/time.js';
import performanceRoutes from './routes/performance.js';
import notificationRoutes from './routes/notifications.js';
import { syncAll, enableYoutubeSync } from './services/sync.js';
import { importEnvKeys } from './services/aiProviders.js';

const app = express();
app.set('trust proxy', 1); // Railway sits behind a proxy
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  })
);
app.use(
  cors({
    origin(origin, cb) {
      // Allow server-to-server / curl (no Origin) and the configured frontends only
      if (!origin || config.corsOrigins.includes(origin.replace(/\/$/, ''))) return cb(null, true);
      return cb(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);
app.use(compression());
// Signature and CNIC images need more room
app.use('/api/nda', express.json({ limit: '10mb' }));
app.use('/api/letters', express.json({ limit: '10mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.API_RATE_LIMIT || 600),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Per signed-in person (their session), so a team sharing one office/mobile network doesn't share a limit
    keyGenerator: (req) => {
      const h = req.headers.authorization || '';
      return h.startsWith('Bearer ') ? `t:${h.slice(-32)}` : `ip:${req.ip}`;
    },
    message: { error: 'Too many requests. Wait a minute and try again.' },
  })
);
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Public credential pages: /verify and /verify/<code> (share links and QR codes on letters and certificates)
app.use('/verify', rateLimit({ windowMs: 15 * 60 * 1000, limit: 3000, standardHeaders: 'draft-7', legacyHeaders: false }), credentialRoutes);
// On the dedicated credentials address (CREDENTIALS_URL), the bare domain opens the lookup page
app.get('/', (req, res, next) => {
  try {
    const host = new URL(process.env.CREDENTIALS_URL || 'http://-').host;
    if (host && host === req.get('host')) return res.redirect(302, '/verify');
  } catch { /* not configured */ }
  next();
});

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.use('/api/auth', authRoutes);
// Public: anyone can check a letter or certificate by its verification code
app.use('/api/verify', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }), verifyRouter);

// Everything below needs a signed-in user who has replaced their first password.
function requireFreshPassword(req, res, next) {
  if (req.user?.must_change_password && req.user.role === 'admin') {
    return res.status(403).json({ error: 'Change your password to continue.', code: 'PASSWORD_CHANGE_REQUIRED' });
  }
  next();
}
const auth = [requireAuth, requireFreshPassword, requireNda];
app.use('/api/nda', requireAuth, ndaRoutes);
app.use('/api/products/:productId(\\d+)/tasks', auth, productTasks);
app.use('/api/products/:productId(\\d+)/posts', auth, postRoutes);
app.use('/api/products/:productId(\\d+)/messages', auth, messageRoutes);
app.use('/api/products/:productId(\\d+)/library', auth, libraryRoutes);
app.use('/api/products/:productId(\\d+)/ai', auth, aiRoutes);
app.use('/api/products', auth, productRoutes);
app.use('/api/tasks', auth, globalTasks);
app.use('/api/notifications', auth, notificationRoutes);
app.use('/api/team', auth, teamRoutes);
app.use('/api/letters', auth, letterRoutes);
app.use('/api/time', auth, timeRoutes);
app.use('/api/performance', auth, performanceRoutes);
app.use('/api/users', auth, userRoutes);
app.use('/api/accounts', auth, accountRoutes);
app.use('/api/snapshots', auth, snapshotRoutes);
app.use('/api/checklist', auth, checklistRoutes);
app.use('/api/metrics', auth, metricRoutes);
app.use('/api/reviews', auth, reviewRoutes);
app.use('/api/dashboard', auth, dashboardRoutes);
app.use('/api/reports', auth, reportRoutes);
app.use('/api/files', auth, fileRoutes);
app.use('/api/system', auth, systemRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({
    error:
      status === 413
        ? `File is larger than ${config.maxUploadMb} MB.`
        : status >= 500
        ? 'Something went wrong on the server. Try again; if it keeps happening, check the Railway logs.'
        : err.message,
  });
});

/** Creates the Social Media Manager login from MANAGER_* variables (once). Forced password change on first sign-in. */
async function bootstrapManager() {
  const email = process.env.MANAGER_EMAIL?.trim().toLowerCase();
  const password = process.env.MANAGER_PASSWORD;
  if (!email || !password) return;
  // Skip if the account exists, or was removed by the admin (never recreate a removed member)
  const exists = await one('SELECT 1 FROM users WHERE lower(email) = $1 OR lower(former_email) = $1', [email]);
  if (exists) return;
  await one(
    'INSERT INTO users (email, name, role, password_hash, must_change_password) VALUES ($1,$2,$3,$4,FALSE) RETURNING id',
    [email, process.env.MANAGER_NAME || 'Social Media Manager', 'manager', await bcrypt.hash(password, 12)]
  );
  console.log(`[setup] Created Social Media Manager login ${email}.`);
}

/** ADMIN_NOTIFY_EMAIL / MANAGER_NOTIFY_EMAIL fill in notification addresses once (UI changes win afterwards). */
async function bootstrapNotifyEmails() {
  const pairs = [
    [process.env.ADMIN_EMAIL, process.env.ADMIN_NOTIFY_EMAIL, process.env.ADMIN_NAME],
    [process.env.MANAGER_EMAIL, process.env.MANAGER_NOTIFY_EMAIL, process.env.MANAGER_NAME],
  ];
  for (const [login, notifyTo, name] of pairs) {
    if (!login || !notifyTo) continue;
    const u = await one(
      `UPDATE users SET notify_email = lower($2), name = CASE WHEN name IN ('Owner', 'Social Media Manager') AND $3::text IS NOT NULL THEN $3 ELSE name END
       WHERE lower(email) = lower($1) AND notify_email IS NULL RETURNING email`,
      [login.trim(), notifyTo.trim(), name || null]
    );
    if (u) console.log(`[setup] Notifications for ${u.email} will go to ${notifyTo}`);
  }
}

async function bootstrapAdmin() {
  const { n } = await one('SELECT count(*)::int AS n FROM users');
  if (n > 0) return;
  if (!config.adminEmail || !config.adminPassword || config.adminPassword.length < 10) {
    console.warn('[setup] No users yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ chars) to create the first admin.');
    return;
  }
  await one('INSERT INTO users (email, name, role, password_hash) VALUES ($1,$2,$3,$4) RETURNING id', [
    config.adminEmail.toLowerCase(),
    config.adminName,
    'admin',
    await bcrypt.hash(config.adminPassword, 12),
  ]);
  console.log(`[setup] Created first admin ${config.adminEmail}. You can now remove ADMIN_PASSWORD from Railway variables.`);
}

async function start() {
  await migrate();
  await upgradeToProductKpis(tx).then((r) => r && console.log('[setup] KPIs moved to per-product sets')).catch((e) => console.error('[setup] KPI upgrade failed', e.message));
  await upgradeToProductChecklists(tx).then((r) => r && console.log('[setup] Checklists moved to per-product routines')).catch((e) => console.error('[setup] checklist upgrade failed', e.message));
  await ensureAllJoiningLetters().then((n) => n && console.log(`[setup] Joining letters created for ${n} team member(s) who signed the NDA`)).catch((e) => console.error('[setup] joining letters failed', e.message));
  await bootstrapAdmin();
  await bootstrapManager();
  await setupSuperAdmin().catch((e) => console.error('[roles] super admin setup failed', e.message));
  await bootstrapNotifyEmails();
  await importEnvKeys().catch((e) => console.error('[ai] env import failed', e.message));
  const tz = { timezone: config.timezone };
  // YouTube channels added earlier: switch sync on once, then sync everything shortly after start-up
  await enableYoutubeSync().then((n) => n && console.log(`[sync] automatic sync switched on for ${n} YouTube channel(s)`)).catch(() => {});
  setTimeout(() => syncAll().then((r) => console.log('[sync] start-up', r)).catch((e) => console.error('[sync] failed', e.message)), 60_000).unref();
  // Pull follower counts from official APIs every 6 hours
  cron.schedule(process.env.SYNC_CRON || '15 */6 * * *', () =>
    syncAll().then((r) => console.log('[sync]', r)).catch((e) => console.error('[sync] failed', e.message)), tz);
  // Deadline reminders every morning
  cron.schedule(process.env.REMINDER_CRON || '0 9 * * *', () =>
    sendDueReminders().then((n) => console.log('[reminders]', n)).catch((e) => console.error('[reminders] failed', e.message)), tz);
  // Meeting, deadline and reminder notifications; caps forgotten timers
  cron.schedule(process.env.EVENT_REMINDER_CRON || '*/5 * * * *', () => {
    sendEventReminders().then((n) => n && console.log('[events] reminders sent', n)).catch((e) => console.error('[events] failed', e.message));
    capStaleTimers().catch(() => {});
  }, tz);
  // Certificates are issued automatically the day after an internship ends, when the requirement is met
  const autoCerts = () => autoIssueCertificates().then((n) => n && console.log(`[certificates] issued ${n} automatically`)).catch((e) => console.error('[certificates] auto issue failed', e.message));
  cron.schedule(process.env.CERT_CRON || '10 9 * * *', autoCerts, tz);
  setTimeout(autoCerts, 90_000).unref();
  if (cron.validate(config.backupCron)) {
    cron.schedule(
      config.backupCron,
      () => runBackup('scheduled').then((r) => console.log('[backup]', r.skipped ? r.reason : r.storage_key)).catch((e) => console.error('[backup] failed', e.message)),
      { timezone: config.timezone }
    );
  }
  app.listen(config.port, () => {
    console.log(`Growth Desk API listening on :${config.port}`);
    watchCredentialsSite();
    applyBucketCors(config.corsOrigins).catch(() => {});
  });
}

start().catch((e) => {
  console.error('Failed to start', e);
  process.exit(1);
});
