from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sqlite3
import tarfile

from .catalog import ROOT, generation, load_catalog, opml, public_sources
from .store import Store


def export_public(store: Store, target: Path):
    health={r["source_id"]:r for r in store.rows("SELECT * FROM health")}
    sources=public_sources(load_catalog(),health)
    # Never export unverified or failing-with-no-history feeds.
    sources=[s for s in sources if s["verified_at"]]
    gen=generation(sources)
    xml=opml(sources)
    target.mkdir(parents=True,exist_ok=True)
    (target/"reading_public.json").write_text(json.dumps({"generation_id":gen,"sources":sources},ensure_ascii=False,indent=2),encoding="utf-8")
    (target/"subscriptions.opml").write_bytes(xml)
    (target/"manifest.json").write_text(json.dumps({"generation_id":gen,"opml_sha256":hashlib.sha256(xml).hexdigest()},indent=2),encoding="utf-8")
    return {"generation_id":gen,"verified_sources":len(sources)}


def check_public():
    data=json.loads((ROOT/"data/reading_public.json").read_text(encoding="utf-8"))
    manifest=json.loads((ROOT/"static/reading/manifest.json").read_text(encoding="utf-8"))
    xml=(ROOT/"static/reading/subscriptions.opml").read_bytes()
    if data["generation_id"]!=manifest["generation_id"] or hashlib.sha256(xml).hexdigest()!=manifest["opml_sha256"]:
        raise ValueError("公开来源与 OPML 代际不一致")
    allowed={"source_id","name","homepage_url","feed_url","tier","topics","reason","feed_kind","verified_at"}
    if any(set(s)-allowed for s in data["sources"]):
        raise ValueError("公开投影出现非白名单字段")
    return {"generation_id":data["generation_id"],"verified_sources":len(data["sources"])}


def backup(store: Store, output: Path):
    import fcntl
    output=output.resolve()
    if output.is_relative_to(store.root.resolve()):
        raise ValueError("备份目录不能位于数据根目录内")
    output.mkdir(parents=True,exist_ok=True)
    with (store.root/"writer.lock").open("a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX | fcntl.LOCK_NB)
        # No running worker writes JSONL; SQLite backup safely includes concurrent enqueue.
        snapshot=output/"snapshot.sqlite3"
        with sqlite3.connect(store.path) as source, sqlite3.connect(snapshot) as destination:
            source.backup(destination)
        archive=output/(datetime.now(timezone.utc).strftime("reading-%Y%m%d-%H%M%S")+".tar.gz")
        with tarfile.open(archive,"w:gz") as tar:
            tar.add(snapshot,arcname="reading.sqlite3")
            for name in ["ri","pkb","cards"]:
                p=store.root/name
                if p.exists(): tar.add(p,arcname=name)
        snapshot.unlink()
    return {"archive":str(archive),"sha256":hashlib.sha256(archive.read_bytes()).hexdigest()}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("command",choices=["worker","collect","export","check-public","backup","proxy-needed","proxy-retry","job-status"])
    parser.add_argument("--root",type=Path,default=Path("data/intelligence/private/reading"))
    parser.add_argument("--out",type=Path)
    parser.add_argument("--once",action="store_true")
    parser.add_argument("--job-id")
    parser.add_argument("--force",action="store_true",help="operator-requested fallback ignoring cache cooldown")
    args=parser.parse_args()
    if args.command=="check-public":
        print(json.dumps(check_public())); return
    store=Store(args.root)
    if args.command=="worker":
        from .worker import run_worker
        run_worker(store,args.once)
    elif args.command=="collect":
        # CLI enqueues only. The canonical writer is the supervised worker.
        bucket=datetime.now(timezone.utc).strftime("%Y-%m-%d-%H")
        print(json.dumps({"job_id":store.enqueue("collect",{},"timer-collect-"+bucket)}))
    elif args.command=="export":
        if not args.out: parser.error("export requires --out")
        print(json.dumps(export_public(store,args.out)))
    elif args.command=="backup":
        if not args.out: parser.error("backup requires --out")
        print(json.dumps(backup(store,args.out)))
    elif args.command in {"proxy-needed","proxy-retry"}:
        from .research import research_catalog
        from .engineering import engineering_catalog
        active={r['source_id'] for r in load_catalog()+research_catalog()+engineering_catalog() if r['selected']}
        failed=[r['source_id'] for r in store.rows("SELECT source_id,verified_at FROM health WHERE status='failing'")
                if r['source_id'] in active and (args.force or not r['verified_at'] or
                    (datetime.now(timezone.utc)-datetime.fromisoformat(r['verified_at'])).total_seconds()>=6*3600)]
        # Avoid opening a laptop tunnel repeatedly after a proxy has just failed.
        previous=store.rows("SELECT created_at FROM jobs WHERE kind='proxy_collect' ORDER BY created_at DESC LIMIT 1")
        if not args.force and previous and (datetime.now(timezone.utc)-datetime.fromisoformat(previous[0]['created_at'])).total_seconds()<1800:
            failed=[]
        result={'needed':bool(failed),'sources':failed}
        if failed and args.command=='proxy-retry':
            result['job_id']=store.enqueue('proxy_collect',{'sources':failed},'proxy-'+datetime.now(timezone.utc).strftime('%Y-%m-%d-%H-%M'))
        print(json.dumps(result))
    elif args.command=='job-status':
        result=store.rows('SELECT id,status FROM jobs WHERE id=?',(args.job_id,))
        print(json.dumps(result[0] if result else {'status':'missing'}))


if __name__=="__main__": main()
