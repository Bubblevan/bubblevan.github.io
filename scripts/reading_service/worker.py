from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
import shutil
from pathlib import Path
import time

from scripts.intelligence.connectors.base import ConnectorContext
from scripts.intelligence.connectors.http import SharedHttpClient
from scripts.intelligence.connectors.registry import ConnectorRegistry
from scripts.intelligence.connectors.rss_atom import RssAtomConnector
from scripts.intelligence.connectors.state import ConnectorState, ConnectorStateStore
from scripts.intelligence.runner import run_source
from scripts.intelligence.store import JsonlStore
from scripts.pkb.capture import CaptureInput, create_capture
from .catalog import load_catalog, public_sources, safe_url
from .store import Store, now
from .transport import SafeTransport
from .research import research_catalog,paper_metadata,AcceptedProceedingsConnector
from scripts.intelligence.connectors.huggingface_daily import HuggingFaceDailyPapersConnector
from .engineering import engineering_catalog,GitHubPopularConnector,repository_metadata


def collect(store: Store, catalog=None, http=None, only=None, via_proxy=False) -> dict:
    if os.name == "posix":
        available = next((int(l.split()[1]) for l in Path('/proc/meminfo').read_text().splitlines() if l.startswith('MemAvailable:')), 0)
        if available < 512*1024 or shutil.disk_usage(store.root).free < 8*1024**3:
            raise RuntimeError("resource_admission_denied")
    catalog = catalog if catalog is not None else load_catalog()+research_catalog()+engineering_catalog()
    ri = JsonlStore(store.root / "ri/events")
    states = ConnectorStateStore(store.root / "ri/runtime")
    registry = ConnectorRegistry([RssAtomConnector(),HuggingFaceDailyPapersConnector(),AcceptedProceedingsConnector(),GitHubPopularConnector()])
    http = http or SharedHttpClient(transport=SafeTransport(proxy_port=18792 if via_proxy else None,allow_partial=True), timeout=12, max_attempts=2)
    results = []
    for row in catalog:
        if not row.get("selected"):
            continue
        if only is not None and row['source_id'] not in only:
            continue
        sid, stamp = row["source_id"], now()
        try:
            previous=states.load(sid)
            connector=row['source']['acquisition']['connector']
            cache_seconds={'cvf-accepted':86400,'github-popular':21600}.get(connector,0)
            if cache_seconds and not via_proxy and previous and previous.last_success_at:
                if (datetime.now(timezone.utc)-datetime.fromisoformat(previous.last_success_at.replace('Z','+00:00'))).total_seconds()<cache_seconds:
                    results.append({'source_id':sid,'status':'cached','new':0})
                    continue
            if states.load(sid) is None:
                states.save(ConnectorState(source_id=sid, connector_id=row['source']['acquisition']['connector'], connector_version="1",
                                           high_watermark=(datetime.now(timezone.utc)-timedelta(days=45)).isoformat()))
            if via_proxy:
                state=states.load(sid)
                state.backoff_until=None
                states.save(state)
            result = run_source(row["source"], registry, states, ri, ConnectorContext(store=ri, http=http))
            with store.db() as c:
                c.execute("INSERT INTO health VALUES(?,?,?,?,?) ON CONFLICT(source_id) DO UPDATE SET verified_at=excluded.verified_at,attempted_at=excluded.attempted_at,status=excluded.status,error_class=NULL",
                          (sid, stamp, stamp, "healthy", None))
            results.append({"source_id": sid, "status": "healthy", "new": result["new_observations"]})
        except Exception as exc:
            with store.db() as c:
                c.execute("INSERT INTO health VALUES(?,?,?,?,?) ON CONFLICT(source_id) DO UPDATE SET attempted_at=excluded.attempted_at,status=excluded.status,error_class=excluded.error_class",
                          (sid, None, stamp, "failing", type(exc).__name__))
            results.append({"source_id": sid, "status": "failing"})
    allowed = {r["source_id"] for r in catalog if r.get("public") and r.get("selected")}
    artifact_ids = {a.get("canonical_url"): a["artifact_id"] for a in ri.iter_records("artifact")}
    from .discovery import citation_candidates
    suggestions=citation_candidates(ri.iter_records("observation"),catalog)
    pending=store.root/'citation-candidates.tmp'
    pending.write_text(json.dumps(suggestions,ensure_ascii=False),encoding='utf-8')
    pending.replace(store.root/'citation-candidates.json')
    with store.db() as c:
        # Projection only; RI remains canonical. Never ingest arbitrary referenced links as feed entries.
        observations=sorted(ri.iter_records("observation"),key=lambda obs:(obs['observed_at'],obs['observation_id']))
        for obs in observations:
            if obs["source_id"] not in allowed:
                continue
            source_row=next(r for r in catalog if r['source_id']==obs['source_id'])
            section=source_row.get('section','blog')
            paper=paper_metadata(obs) if section=='research' else None
            url = paper['url'] if paper else obs.get("metadata", {}).get("entry_url")
            try:
                safe_url(url)
            except (ValueError, TypeError):
                continue
            item_id = artifact_ids.get(url) or "entry-" + hashlib.sha256(url.encode()).hexdigest()[:24]
            if section=='blog' and c.execute("SELECT 1 FROM articles WHERE url=? AND section='research'",(url,)).fetchone():
                continue
            c.execute("INSERT INTO articles(id,source_id,title,url,published_at,observed_at,summary,section,metadata) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(url) DO UPDATE SET title=excluded.title,source_id=excluded.source_id,summary=excluded.summary,section=excluded.section,metadata=excluded.metadata",
                      (item_id, obs["source_id"], obs.get("title", "")[:500], url, obs.get("published_at"),
                       obs["observed_at"], obs.get("text", "")[:700],section,json.dumps(paper['metadata'] if paper else repository_metadata(obs) if section=='engineering' else {},ensure_ascii=False)))
        if allowed:
            c.execute("DELETE FROM articles WHERE source_id NOT IN ("+",".join("?" for _ in allowed)+")", tuple(allowed))
        else:
            c.execute("DELETE FROM articles")
        # Bounded display projection; notes and canonical observations are never deleted here.
        c.execute("DELETE FROM articles WHERE id NOT IN (SELECT id FROM articles ORDER BY COALESCE(published_at,observed_at) DESC LIMIT 2500)")
        c.execute("INSERT OR REPLACE INTO meta VALUES('last_collection',?)", (now(),))
    return {"sources": results, "article_count": store.rows("SELECT COUNT(*) AS n FROM articles")[0]["n"]}


def save_card(store: Store, payload: dict, job_id: str) -> dict:
    card_id = "card-" + job_id.removeprefix("job-")
    found = store.rows("SELECT * FROM cards WHERE id=?", (card_id,))
    if found:
        return {"card_id": card_id, "capture_id": found[0]["capture_id"]}
    # Recover a capture after a crash between PKB append and SQL projection commit.
    existing = None
    for p in (store.root / "pkb/data/captures").glob("*.jsonl"):
        for line in p.read_text(encoding="utf-8").splitlines():
            record = json.loads(line)
            if record.get("source_message_id") == job_id:
                existing = record
                break
    text = "\n".join(["判断："+payload["claim"], "证据："+payload["evidence"], "下一步："+payload["next_action"]])
    capture = existing or create_capture(store.root / "pkb", CaptureInput(
        type_hint="note", text=text, urls=[payload["source_url"]], topics=["reading"], visibility="private",
        source_agent="reading-web", source_platform="web", source_channel="reading", source_message_id=job_id))
    with store.db() as c:
        c.execute("INSERT OR IGNORE INTO cards(id,capture_id,article_id,source_url,title,claim,evidence,next_action,action_status,action_result,read_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                  (card_id, capture["capture_id"], payload.get("article_id"), payload["source_url"], payload["title"],
                   payload["claim"], payload["evidence"], payload["next_action"], "planned", "", now()))
    sidecar = store.root / "cards" / (card_id+".json")
    sidecar.parent.mkdir(exist_ok=True)
    temporary = sidecar.with_suffix(".tmp")
    temporary.write_text(json.dumps({"schema":"bubblevan/reading-card/v1", "human_confirmed":True,
                                    **store.rows("SELECT * FROM cards WHERE id=?", (card_id,))[0]}, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(sidecar)
    return {"card_id": card_id, "capture_id": capture["capture_id"]}


def process_one(store: Store) -> bool:
    job = store.claim_job()
    if not job:
        return False
    try:
        payload = json.loads(job["payload"])
        if job["kind"] == "collect":
            result = collect(store)
        elif job["kind"] == "proxy_collect":
            result = collect(store,only=payload.get('sources',[]),via_proxy=True)
        elif job["kind"] == "card":
            result = save_card(store, payload, job["id"])
        elif job["kind"] == "action":
            with store.db() as c:
                updated = c.execute("UPDATE cards SET action_status=?,action_result=?,revision=revision+1 WHERE id=? AND revision=?",
                                    (payload["action_status"], payload["action_result"], payload["id"], payload["revision"]))
                if updated.rowcount != 1:
                    current=c.execute("SELECT revision,action_status,action_result FROM cards WHERE id=?",(payload["id"],)).fetchone()
                    if not current or current['revision']!=payload['revision']+1 or current['action_status']!=payload['action_status'] or current['action_result']!=payload['action_result']:
                        raise ValueError("revision_conflict")
            result = {"card_id":payload["id"]}
            row = store.rows("SELECT * FROM cards WHERE id=?", (payload["id"],))[0]
            p = store.root / "cards" / (payload["id"]+".json")
            p.write_text(json.dumps({"schema":"bubblevan/reading-card/v1", "human_confirmed":True, **row},ensure_ascii=False,indent=2),encoding="utf-8")
        elif job["kind"] == "mark":
            with store.db() as c:
                c.execute("INSERT INTO marks VALUES(?,?,?) ON CONFLICT(article_id) DO UPDATE SET saved=excluded.saved,is_read=excluded.is_read",
                          (payload["article_id"], int(payload["saved"]), int(payload["is_read"])))
            result = {"ok": True}
        else:
            raise ValueError("unsupported_job")
        store.finish(job["id"], result)
    except Exception as exc:
        store.finish(job["id"], {"error":type(exc).__name__}, failed=True)
    return True


def run_worker(store: Store, once=False):
    # flock protects canonical JSONL against accidentally starting a second worker.
    lock = (store.root / "writer.lock").open("a")
    if os.name == "posix":
        import fcntl
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    try:
        with store.db() as c:
            c.execute("UPDATE jobs SET lease=0 WHERE status='running'")
        while True:
            worked = process_one(store)
            if once and not worked:
                return
            if not worked:
                time.sleep(1)
    finally:
        lock.close()
