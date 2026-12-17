from __future__ import annotations

import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import time
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from email.utils import format_datetime
from datetime import datetime, timezone, timedelta

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response

from .catalog import CATALOG, ROOT, generation, load_catalog, opml, public_sources, safe_url
from .store import Store, now
from .research import research_catalog,research_topics
from .engineering import engineering_catalog

WEB = Path(__file__).parent / "web"


def password_hash(password: str, salt: str) -> str:
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()


def make_app(root: Path | None = None, config: dict | None = None) -> FastAPI:
    settings = config or {"origin":os.environ.get("READING_ORIGIN", "http://127.0.0.1:8787"),
                          "salt":os.environ.get("READING_PASSWORD_SALT", ""),
                          "hash":os.environ.get("READING_PASSWORD_HASH", ""),
                          "secure":os.environ.get("READING_SECURE_COOKIE", "1") == "1"}
    store = Store(root or Path(os.environ.get("READING_DATA", "data/intelligence/private/reading")))
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store = store
    rows = load_catalog()
    papers=research_catalog()
    projects=engineering_catalog()
    public_ids = {r["source_id"] for r in rows+papers+projects if r["selected"] and r["public"]}
    base = "/reading"

    def session(request: Request):
        return store.session(request.cookies.get("reading_session", ""))

    def require(request: Request):
        value = session(request)
        if not value:
            raise HTTPException(401, "请先登录私人空间")
        return value

    def origin_check(request):
        if request.headers.get("origin") != settings["origin"]:
            raise HTTPException(403, "请从本站重新提交")

    def write_check(request):
        value = require(request)
        origin_check(request)
        if not hmac.compare_digest(request.headers.get("x-csrf-token", ""), value["csrf"]):
            raise HTTPException(403, "请刷新页面后重试")
        return value

    async def payload(request):
        data = await request.body()
        if len(data) > 16000:
            raise HTTPException(413, "内容过长")
        try:
            value = json.loads(data)
            if not isinstance(value, dict):
                raise ValueError
            return value
        except (ValueError, UnicodeError):
            raise HTTPException(400, "请求格式错误")

    def enqueue(request, kind, data):
        key = request.headers.get("idempotency-key", "")
        if not 8 <= len(key) <= 120:
            raise HTTPException(400, "缺少提交标识")
        try:
            job = store.enqueue(kind, data, key)
        except ValueError as exc:
            raise HTTPException(409, str(exc))
        return JSONResponse({"job_id":job}, status_code=202)

    @app.middleware("http")
    async def security(request, call_next):
        if request.headers.get("content-length", "0").isdigit() and int(request.headers.get("content-length", "0")) > 16000:
            return JSONResponse({"detail":"内容过长"}, status_code=413)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        response.headers["Cache-Control"] = "no-store" if "/api/" in request.url.path else "public, max-age=60"
        return response

    @app.get(base+"/")
    def home():
        return FileResponse(WEB / "index.html")

    @app.get(base+"/assets/{name}")
    def asset(name: str):
        files = {"app.js":WEB/"app.js", "translate.js":WEB/"translate.js", "reading.css":ROOT/"assets/css/reading.css",
                 "components.css":ROOT/"assets/css/components.css"}
        if name not in files:
            raise HTTPException(404)
        return FileResponse(files[name])

    @app.get(base+"/api/session")
    def get_session(request: Request):
        value = session(request)
        return {"authenticated":bool(value), "csrf":value["csrf"] if value else None}

    @app.post(base+"/api/session")
    async def login(request: Request):
        origin_check(request)
        body = await payload(request)
        ip = request.client.host
        with store.db() as c:
            c.execute("DELETE FROM login_attempts WHERE at<?", (time.time()-900,))
            if c.execute("SELECT COUNT(*) FROM login_attempts WHERE ip=?", (ip,)).fetchone()[0] >= 8:
                raise HTTPException(429, "尝试次数较多，请 15 分钟后再试")
            c.execute("INSERT INTO login_attempts VALUES(?,?)", (ip,time.time()))
        password = body.get("password", "")
        if not isinstance(password,str) or len(password)>200 or not settings["hash"] or not hmac.compare_digest(password_hash(password, settings["salt"]),settings["hash"]):
            raise HTTPException(401, "请检查密码后再试")
        token, csrf = store.create_session()
        response = JSONResponse({"authenticated":True,"csrf":csrf})
        response.set_cookie("reading_session",token,httponly=True,secure=settings["secure"],samesite="strict",path=base,max_age=7*86400)
        return response

    @app.delete(base+"/api/session")
    def logout(request: Request):
        value = write_check(request)
        with store.db() as c:
            c.execute("DELETE FROM sessions WHERE token=?",(value["token"],))
        response = JSONResponse({"ok":True})
        response.delete_cookie("reading_session",path=base)
        return response

    @app.get(base+"/api/sources")
    def sources(section: str='blog'):
        health = {r["source_id"]:r for r in store.rows("SELECT * FROM health")}
        selected=rows if section=='blog' else papers if section=='research' else projects if section=='engineering' else []
        # Public operational status contains no errors, credentials or private preferences.
        return {"sources":[{**r,"status":health.get(r["source_id"],{}).get("status","never_run")}
                           for r in public_sources(selected,health)]}

    @app.get(base+"/api/articles")
    def articles(source: str = "", q: str = "", offset: int = 0, section: str='blog', kind: str='', group: str=''):
        if offset<0 or offset>10000 or len(q)>120:
            raise HTTPException(400)
        if section not in {'blog','research','engineering'} or kind not in {'','frontier','accepted'}:
            raise HTTPException(400)
        if group not in {'','agents','tools','systems'}:raise HTTPException(400)
        filters, args = ['section=?'], [section]
        if section=='engineering':
            filters.append("json_extract(metadata,'$.pushed_at')>=?")
            args.append((datetime.now(timezone.utc)-timedelta(days=30)).date().isoformat())
        if group:
            filters.append("json_extract(metadata,'$.group')=?");args.append(group)
        if kind:
            filters.append("json_extract(metadata,'$.kind')=?");args.append(kind)
        if source:
            filters.append("source_id=?"); args.append(source)
        if q:
            filters.append("(title LIKE ? OR summary LIKE ?)"); args.extend(["%"+q+"%"]*2)
        if public_ids:
            filters.append("source_id IN ("+",".join("?" for _ in public_ids)+")"); args.extend(sorted(public_ids))
        else:
            filters.append("0")
        where = " WHERE "+" AND ".join(filters)
        total = store.rows("SELECT COUNT(*) AS n FROM articles"+where,args)[0]["n"]
        ordering="CAST(json_extract(metadata,'$.stars') AS INTEGER) DESC,id" if section=='engineering' else "COALESCE(published_at,observed_at) DESC,id"
        items = store.rows("SELECT * FROM articles"+where+" ORDER BY "+ordering+" LIMIT 30 OFFSET ?",[*args,offset])
        for item in items:
            item['metadata']=json.loads(item.get('metadata') or '{}')
            if item.get('section')=='research':item['metadata']['topics']=research_topics(item['title']+' '+item['summary'])
        last = store.rows("SELECT value FROM meta WHERE key='last_collection'")
        return {"items":items,"total":total,"last_collection":last[0]["value"] if last else None}

    @app.get(base+"/subscriptions.opml")
    def subscriptions():
        health = {r["source_id"]:r for r in store.rows("SELECT * FROM health")}
        return Response(opml(public_sources(rows,health)),media_type="text/x-opml",headers={"Content-Disposition":"attachment; filename=bubblevan-reading.opml"})

    @app.get(base+"/feed.xml")
    def feed(section: str='blog'):
        rss = ET.Element("rss",version="2.0")
        channel = ET.SubElement(rss,"channel")
        ET.SubElement(channel,"title").text="Bubblevan · "+{'blog':'Blog','research':'Research','engineering':'Engineering'}.get(section,'Blog')
        ET.SubElement(channel,"link").text=settings["origin"]+base+"/"
        ET.SubElement(channel,"description").text="精选来源的原始标题与短摘录。"
        for r in articles(section=section)["items"]:
            item = ET.SubElement(channel,"item")
            for key,value in [("title",r["title"]),("link",r["url"]),("guid",r["url"]),("description",r["summary"][:400])]:
                ET.SubElement(item,key).text=value
            try:
                date=datetime.fromisoformat((r["published_at"] or r["observed_at"]).replace("Z","+00:00"))
                ET.SubElement(item,"pubDate").text=format_datetime(date)
            except ValueError:
                pass
        return Response(ET.tostring(rss,encoding="utf-8",xml_declaration=True),media_type="application/rss+xml")

    @app.get(base+"/api/private")
    def private(request: Request):
        require(request)
        return {"cards":store.rows("SELECT * FROM cards ORDER BY read_at DESC"),"marks":store.rows("SELECT * FROM marks")}

    @app.get(base+"/api/saved")
    def saved(request: Request, section: str='blog'):
        require(request)
        items=store.rows("SELECT a.* FROM articles a JOIN marks m ON a.id=m.article_id WHERE m.saved=1 AND a.section=? ORDER BY COALESCE(a.published_at,a.observed_at) DESC,a.id",(section,))
        for item in items:item['metadata']=json.loads(item.get('metadata') or '{}')
        return {"items":items}

    @app.get(base+"/api/cards-export")
    def cards_export(request: Request):
        require(request)
        lines=["# 我的阅读卡", "", "私人导出，请在发布前检查内容。", ""]
        for card in store.rows("SELECT * FROM cards ORDER BY read_at DESC"):
            lines += ["## "+card["title"], "", "原文："+card["source_url"], "", "判断："+card["claim"], "",
                      "证据："+card["evidence"], "", "下一步："+card["next_action"], "",
                      "行动状态："+card["action_status"], "", "结果："+card["action_result"], "", "---", ""]
        return Response("\n".join(lines),media_type="text/markdown",headers={"Content-Disposition":"attachment; filename=reading-cards.md","Cache-Control":"no-store"})

    @app.post(base+"/api/cards")
    async def card(request: Request):
        write_check(request)
        data=await payload(request)
        for field in ("source_url","title","claim","evidence","next_action"):
            if not isinstance(data.get(field),str) or not data[field].strip() or len(data[field])>3000:
                raise HTTPException(400,"请完整填写原文与三句话，每项不超过 3000 字")
        if data.get("human_confirmed") is not True:
            raise HTTPException(400,"请确认三句话是你自己的理解")
        try: safe_url(data["source_url"])
        except ValueError as exc: raise HTTPException(400,str(exc))
        clean={k:data[k].strip() for k in ("source_url","title","claim","evidence","next_action")}
        clean["article_id"]=str(data.get("article_id") or "")[:80]
        return enqueue(request,"card",clean)

    @app.patch(base+"/api/cards/{card_id}/action")
    async def action(card_id: str, request: Request):
        write_check(request)
        data=await payload(request)
        found=store.rows("SELECT revision FROM cards WHERE id=?",(card_id,))
        if not found: raise HTTPException(404)
        if data.get("revision")!=found[0]["revision"]: raise HTTPException(409,"内容已更新，请刷新后重试")
        if data.get("action_status") not in {"planned","tried","deferred","dropped"} or not isinstance(data.get("action_result",""),str) or len(data.get("action_result",""))>3000:
            raise HTTPException(400)
        return enqueue(request,"action",{"id":card_id,"revision":data["revision"],"action_status":data["action_status"],"action_result":data.get("action_result","")})

    @app.post(base+"/api/marks")
    async def mark(request: Request):
        write_check(request)
        data=await payload(request)
        if not store.rows("SELECT id FROM articles WHERE id=?",(str(data.get("article_id","")),)):
            raise HTTPException(404)
        if type(data.get("saved")) is not bool or type(data.get("is_read")) is not bool: raise HTTPException(400)
        return enqueue(request,"mark",{k:data[k] for k in ("article_id","saved","is_read")})

    @app.post(base+"/api/collection-runs")
    def refresh(request: Request):
        write_check(request)
        job=store.enqueue("collect",{},"manual-collect-"+str(int(time.time()//900)))
        return JSONResponse({"job_id":job},status_code=202)

    @app.get(base+"/api/jobs/{job_id}")
    def job_status(job_id: str,request: Request):
        require(request)
        found=store.rows("SELECT id,status,result FROM jobs WHERE id=?",(job_id,))
        if not found: raise HTTPException(404)
        return found[0]

    @app.get(base+"/api/health")
    def health(request: Request):
        require(request)
        return {"sources":store.rows("SELECT * FROM health"),"queue":store.rows("SELECT status,COUNT(*) AS n FROM jobs GROUP BY status")}

    @app.get(base+"/api/source-candidates")
    def candidates(request: Request):
        require(request)
        path=store.root/'citation-candidates.json'
        return {"candidates":json.loads(path.read_text(encoding='utf-8')) if path.exists() else []}

    return app
