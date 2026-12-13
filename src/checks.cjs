const path = require('node:path');
const os = require('node:os');

// Desktop stores the actual (potentially staggered) dispatch separately from
// the nominal rule. Never infer a future run from a stale or expired rule.
function nextChecks(home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), now = Date.now()) {
  const checks = new Map();
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(path.join(home, 'sqlite', 'codex.db'), { readOnly: true });
    try {
      const rows = db.prepare(`
        SELECT target_thread_id AS thread, name, next_run_at AS at
        FROM automations
        WHERE status='ACTIVE' AND target_thread_id IS NOT NULL
          AND next_run_at > ? AND next_run_at < 8640000000000000
        ORDER BY next_run_at, name
      `).all(now);
      for (const {thread, name, at} of rows) {
        if (Number.isSafeInteger(at) && !checks.has(thread))
          checks.set(thread, { name: name || 'Scheduled check', at });
      }
    } finally { db.close(); }
  } catch { /* Missing or incompatible desktop schedule store. */ }
  return checks;
}
module.exports = { nextChecks };
