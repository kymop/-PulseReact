import { DatabaseSync } from "node:sqlite";
import { existsSync, copyFileSync, constants } from "node:fs";
const path = process.env.DB || "pulse.sqlite";
const db = new DatabaseSync(path);
db.exec("PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON");
const old = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='state'")
  .get();
if (old && path !== ":memory:" && !existsSync(path + ".bak"))
  copyFileSync(path, path + ".bak", constants.COPYFILE_EXCL);
db.exec(`
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,disabled INTEGER NOT NULL, profile TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS credentials(id TEXT PRIMARY KEY REFERENCES users(id), salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, id TEXT NOT NULL REFERENCES users(id), until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES users(id), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages(seq INTEGER PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id), recipient TEXT NOT NULL REFERENCES users(id), data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY, data TEXT NOT NULL);
`);
if (
  db
    .prepare("PRAGMA table_info(users)")
    .all()
    .some((c) => c.name === "role")
) {
  if (path !== ":memory:" && !existsSync(path + ".pre-profile.bak"))
    copyFileSync(path, path + ".pre-profile.bak", constants.COPYFILE_EXCL);
  db.exec("ALTER TABLE users DROP COLUMN role");
}
const all = (table) =>
  db.prepare("SELECT * FROM " + table + " ORDER BY rowid").all();
export function load(seed) {
  if (old || !db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
    const s = old
      ? JSON.parse(db.prepare("SELECT data FROM state WHERE id=1").get().data)
      : seed();
    for (const u of s.users) {
      delete u.role;
      u.disabled = false;
    }
    s.audit = [];
    save(s, null, !!old);
    return s;
  }
  return {
    users: all("users").map((r) => ({
      ...JSON.parse(r.profile),

      disabled: !!r.disabled,
    })),
    auth: Object.fromEntries(
      all("credentials").map(({ id, salt, hash }) => [id, { salt, hash }]),
    ),
    sessions: Object.fromEntries(
      all("sessions")
        .filter((x) => x.until > Date.now())
        .map(({ token, id, until }) => [token, { id, until }]),
    ),
    posts: all("posts")
      .reverse()
      .map((r) => JSON.parse(r.data)),
    messages: all("messages").map((r) => JSON.parse(r.data)),
    audit: all("audit").map((r) => JSON.parse(r.data)),
  };
}
export function save(s, prev, migrate = false) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const upsert = db.prepare(
      "INSERT INTO users VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET disabled=excluded.disabled, profile=excluded.profile",
    );
    const before = new Map(prev?.users.map((u) => [u.id, JSON.stringify(u)]));
    for (const u of s.users) {
      if (before.get(u.id) === JSON.stringify(u)) continue;
      const { disabled, ...profile } = u;
      upsert.run(u.id, +!!disabled, JSON.stringify(profile));
    }
    const cred = db.prepare("INSERT OR REPLACE INTO credentials VALUES(?,?,?)");
    for (const [id, c] of Object.entries(s.auth))
      if (prev?.auth[id]?.hash !== c.hash) cred.run(id, c.salt, c.hash);
    db.exec("DELETE FROM sessions");
    const session = db.prepare("INSERT INTO sessions VALUES(?,?,?)");
    for (const [token, x] of Object.entries(s.sessions))
      if (x.until > Date.now()) session.run(token, x.id, x.until);
    const existing = new Map(prev?.posts.map((p) => [p.id, JSON.stringify(p)]));
    const post = db.prepare(
      "INSERT INTO posts VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
    );
    for (const p of [...s.posts].reverse()) {
      const data = JSON.stringify(p);
      if (data !== existing.get(p.id)) post.run(p.id, p.by, data);
      existing.delete(p.id);
    }
    for (const id of existing.keys())
      db.prepare("DELETE FROM posts WHERE id=?").run(id);
    const msg = db.prepare("INSERT OR REPLACE INTO messages VALUES(?,?,?,?)");
    s.messages.forEach((m, i) => {
      if (!prev?.messages[i] || prev.messages[i].seen !== m.seen)
        msg.run(i, m.by, m.to, JSON.stringify(m));
    });
    const log = db.prepare("INSERT INTO audit VALUES(?,?)");
    for (let i = prev?.audit.length || 0; i < s.audit.length; i++)
      log.run(i, JSON.stringify(s.audit[i]));
    if (migrate) db.exec("DROP TABLE state");
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
