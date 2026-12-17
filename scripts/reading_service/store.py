from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import secrets
import sqlite3
import time


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Store:
    def __init__(self, root: Path):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.path = self.root / "reading.sqlite3"
        with self.db() as c:
            c.executescript('''
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS articles(id TEXT PRIMARY KEY, source_id TEXT, title TEXT, url TEXT UNIQUE, published_at TEXT, observed_at TEXT, summary TEXT);
            CREATE TABLE IF NOT EXISTS health(source_id TEXT PRIMARY KEY, verified_at TEXT, attempted_at TEXT, status TEXT, error_class TEXT);
            CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, kind TEXT, idem TEXT UNIQUE, payload TEXT, status TEXT, attempts INTEGER DEFAULT 0, created_at TEXT, lease REAL DEFAULT 0, result TEXT);
            CREATE TABLE IF NOT EXISTS cards(id TEXT PRIMARY KEY, capture_id TEXT, article_id TEXT, source_url TEXT, title TEXT, claim TEXT, evidence TEXT, next_action TEXT, action_status TEXT, action_result TEXT, read_at TEXT, revision INTEGER DEFAULT 1);
            CREATE TABLE IF NOT EXISTS marks(article_id TEXT PRIMARY KEY, saved INTEGER DEFAULT 0, is_read INTEGER DEFAULT 0);
            CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, csrf TEXT, expires REAL);
            CREATE TABLE IF NOT EXISTS login_attempts(ip TEXT, at REAL);
            CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
            ''')
            columns={r[1] for r in c.execute('PRAGMA table_info(articles)')}
            for name,declaration in [('section',"TEXT DEFAULT 'blog'"),('metadata',"TEXT DEFAULT '{}' ")]:
                if name not in columns:
                    try:c.execute('ALTER TABLE articles ADD COLUMN '+name+' '+declaration)
                    except sqlite3.OperationalError as exc:
                        if 'duplicate column' not in str(exc):raise

    @contextmanager
    def db(self):
        c = sqlite3.connect(self.path, timeout=5)
        c.row_factory = sqlite3.Row
        try:
            yield c
            c.commit()
        except BaseException:
            c.rollback()
            raise
        finally:
            c.close()

    def rows(self, sql, args=()):
        with self.db() as c:
            return [dict(r) for r in c.execute(sql, args)]

    def enqueue(self, kind: str, payload: dict, idem: str) -> str:
        encoded = json.dumps(payload, ensure_ascii=False, sort_keys=True)
        with self.db() as c:
            previous = c.execute("SELECT id,kind,payload FROM jobs WHERE idem=?", (idem,)).fetchone()
            if previous:
                if previous["kind"] != kind or previous["payload"] != encoded:
                    raise ValueError("重复提交标识已用于不同内容")
                return previous["id"]
            job = "job-" + secrets.token_hex(12)
            c.execute("INSERT INTO jobs(id,kind,idem,payload,status,created_at) VALUES(?,?,?,?,?,?)",
                      (job, kind, idem, encoded, "queued", now()))
            return job

    def claim_job(self):
        with self.db() as c:
            c.execute("BEGIN IMMEDIATE")
            c.execute("UPDATE jobs SET status='queued' WHERE status='running' AND lease<? AND attempts<3", (time.time(),))
            c.execute("UPDATE jobs SET status='failed',result=? WHERE status='running' AND lease<? AND attempts>=3", ('{"error":"retry_exhausted"}', time.time()))
            r = c.execute("SELECT * FROM jobs WHERE status='queued' ORDER BY created_at,id LIMIT 1").fetchone()
            if not r:
                return None
            c.execute("UPDATE jobs SET status='running',attempts=attempts+1,lease=? WHERE id=?", (time.time()+1200, r["id"]))
            return dict(r)

    def finish(self, job: str, result: dict, failed=False):
        with self.db() as c:
            c.execute("UPDATE jobs SET status=?,result=?,lease=0 WHERE id=?",
                      ("failed" if failed else "succeeded", json.dumps(result, ensure_ascii=False), job))

    def session(self, raw: str):
        token = hashlib.sha256(raw.encode()).hexdigest()
        rows = self.rows("SELECT * FROM sessions WHERE token=? AND expires>?", (token, time.time()))
        return rows[0] if rows else None

    def create_session(self):
        raw, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(24)
        with self.db() as c:
            c.execute("DELETE FROM sessions WHERE expires<?", (time.time(),))
            c.execute("INSERT INTO sessions VALUES(?,?,?)", (hashlib.sha256(raw.encode()).hexdigest(), csrf, time.time()+7*86400))
        return raw, csrf
