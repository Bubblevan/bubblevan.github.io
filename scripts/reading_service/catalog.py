from __future__ import annotations

import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

from scripts.intelligence.models import new_source

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "data/reading_catalog.json"
TIERS = {"curator": "策展与发现", "lab": "实验室直连", "practitioner": "一线实战"}


def safe_url(value: str) -> str:
    if not isinstance(value, str) or len(value) > 2048 or any(ord(c) < 33 for c in value):
        raise ValueError("无效链接")
    p = urlsplit(value)
    if p.scheme not in {"https", "http"} or not p.hostname or p.username or p.password:
        raise ValueError("仅支持不含认证信息的 HTTP(S) 链接")
    if p.port not in {None, 80, 443}:
        raise ValueError("不支持此端口")
    return value


def load_catalog(path: Path = CATALOG) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("schema") != "bubblevan/reading-catalog/v1" or set(data) != {"schema","max_active","entries"}:
        raise ValueError("无效阅读清单契约")
    rows = data["entries"]
    allowed={"identity","name","feed_url","homepage_url","tier","topics","reason","feed_kind","selected","public"}
    if sum(bool(r.get("selected")) for r in rows) > min(data["max_active"], 20):
        raise ValueError("阅读清单最多 20 个来源")
    seen = set()
    for row in rows:
        if set(row)!=allowed or type(row["selected"]) is not bool or type(row["public"]) is not bool:
            raise ValueError("无效来源字段")
        safe_url(row["feed_url"])
        safe_url(row["homepage_url"])
        if row["tier"] not in TIERS or row["feed_kind"] not in {"official", "community"}:
            raise ValueError("无效来源分类")
        source = new_source(identity=row["identity"], source_type="feed", platform=urlsplit(row["homepage_url"]).hostname,
                            name=row["name"], canonical_url=row["feed_url"], connector="rss-atom", mode="rss")
        row["source_id"] = source["source_id"]
        row["source"] = source
        if row["feed_url"] in seen:
            raise ValueError("重复订阅")
        seen.add(row["feed_url"])
    return rows


def public_sources(rows: list[dict], health: dict) -> list[dict]:
    fields = ("source_id", "name", "homepage_url", "feed_url", "tier", "topics", "reason", "feed_kind")
    return [{**{k: row[k] for k in fields}, "verified_at": health.get(row["source_id"], {}).get("verified_at")}
            for row in rows if row.get("selected") and row.get("public")]


def opml(rows: list[dict]) -> bytes:
    root = ET.Element("opml", version="2.0")
    head = ET.SubElement(root, "head")
    ET.SubElement(head, "title").text = "Bubblevan · 一手信息阅读"
    body = ET.SubElement(root, "body")
    for tier, title in TIERS.items():
        group = ET.SubElement(body, "outline", text=title, title=title)
        for row in sorted(rows, key=lambda r: r["source_id"]):
            if row["tier"] == tier and row.get("verified_at"):
                ET.SubElement(group, "outline", text=row["name"], title=row["name"], type="rss",
                              xmlUrl=row["feed_url"], htmlUrl=row["homepage_url"])
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def generation(rows: list[dict]) -> str:
    return hashlib.sha256(json.dumps(rows, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]
