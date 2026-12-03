import { one, query } from './db.js';

/*
 * Roles and permissions.
 *
 * - Super admin: exactly one account (SUPER_ADMIN_EMAIL, default shahnawaz@sustainablesolution360.com),
 *   stored as role 'admin'. Can do everything, and is the only one who can grant permissions.
 * - Members (role 'manager'): their own work, plus any permissions below that the super admin grants.
 * - Viewers: read-only; they cannot hold permissions.
 *
 * Some areas are never grantable and stay with the super admin: certificates and joining letters,
 * NDAs, AI keys and system settings, permissions themselves, deleting members, password resets,
 * account passwords and private details, the security activity log.
 */

export const PERMISSIONS = [
  { key: 'team.manage', label: 'Manage team members', desc: 'Add members, edit names, job titles and messaging, and enable or disable accounts.' },
  { key: 'tasks.manage', label: 'Assign and manage tasks', desc: 'Create, edit, send, remind, cancel and delete tasks for any member, see drafts and all tasks, and use AI task suggestions.' },
  { key: 'products.manage', label: 'Products and social accounts', desc: 'Add, edit and remove products and social accounts (not their login emails, private notes or API tokens).' },
  { key: 'kpis.manage', label: 'Targets, KPIs and checklists', desc: 'Set up KPIs and targets, and edit product checklists.' },
  { key: 'performance.view', label: 'Team performance', desc: 'See and download every member’s performance report and work time.' },
  { key: 'announcements.manage', label: 'Announcements and team messages', desc: 'Post, edit and resend announcements and meetings, message every member, and mark messages important.' },
  { key: 'activity.view', label: 'Team activity feed', desc: 'See the feed of everything happening in the team.' },
  { key: 'reports.manage', label: 'Reports', desc: 'Delete saved reports.' },
];
export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

/** Shown in Settings so it's clear what is never delegated. */
export const SUPER_ADMIN_ONLY = [
  'Certificates and joining letters (issuing, CVs, CEO signature)',
  'NDAs (records, asking to sign again)',
  'Permissions and roles',
  'Deleting members and resetting passwords',
  'AI keys, email, backups and system settings',
  'Account passwords, login emails and private notes',
  'Security activity log',
];

export const SUPER_ADMIN_EMAIL = String(process.env.SUPER_ADMIN_EMAIL || 'shahnawaz@sustainablesolution360.com').trim().toLowerCase();

export const isSuperAdmin = (user) => user?.role === 'admin';

/** Whether a user may do something: the super admin always; members when granted. */
export function can(user, perm) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'manager') return false;
  return Array.isArray(user.permissions) && user.permissions.includes(perm);
}
export const canAny = (user, perms) => perms.some((p) => can(user, p));

/** Express middleware: requirePerm('tasks.manage') or requirePerm(['a', 'b']) for any of several. */
export function requirePerm(perm) {
  const list = Array.isArray(perm) ? perm : [perm];
  return (req, res, next) => {
    if (!canAny(req.user, list)) return res.status(403).json({ error: 'You do not have permission to do this.' });
    next();
  };
}
export function requireSuperAdmin(req, res, next) {
  if (!isSuperAdmin(req.user)) return res.status(403).json({ error: 'Only the super admin can do this.' });
  next();
}

/** Keeps only known permission keys, without duplicates. */
export const cleanPermissions = (list) => [...new Set((list || []).filter((k) => PERMISSION_KEYS.includes(k)))];

/**
 * At start-up: the account with SUPER_ADMIN_EMAIL is the super admin; any other admin becomes a
 * member (their sessions end so the change applies at once). If that account doesn't exist yet,
 * nothing changes, so the app is never left without an admin.
 */
export async function setupSuperAdmin() {
  const sa = await one('SELECT id FROM users WHERE lower(email) = $1 AND deleted_at IS NULL', [SUPER_ADMIN_EMAIL]);
  if (!sa) {
    console.warn(`[roles] ${SUPER_ADMIN_EMAIL} has no account yet; existing admins are kept until it exists.`);
    return null;
  }
  await query("UPDATE users SET role = 'admin', active = TRUE, permissions = '{}' WHERE id = $1 AND (role <> 'admin' OR active = FALSE OR permissions <> '{}')", [sa.id]);
  const r = await query(
    `UPDATE users SET role = 'manager', token_version = token_version + 1
     WHERE role = 'admin' AND id <> $1 AND deleted_at IS NULL RETURNING email`, [sa.id]
  );
  if (r.rowCount) console.log(`[roles] ${r.rowCount} other admin account(s) changed to member: ${r.rows.map((x) => x.email).join(', ')}`);
  return sa.id;
}
