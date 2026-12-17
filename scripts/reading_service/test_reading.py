from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import patch
from xml.etree import ElementTree as ET

try:
    from fastapi.testclient import TestClient
    from scripts.reading_service.app import make_app,password_hash
except ImportError:
    TestClient=None

from scripts.reading_service.catalog import ROOT,load_catalog,public_sources,opml,safe_url
from scripts.reading_service.store import Store
from scripts.reading_service.transport import public_addresses


@unittest.skipIf(TestClient is None,"install requirements-reading.txt and httpx for reading integration tests")
class ReadingTests(unittest.TestCase):
    def setUp(self):
        (ROOT/'.cache').mkdir(exist_ok=True)
        self.tmp=tempfile.TemporaryDirectory(dir=ROOT/'.cache')
        self.root=Path(self.tmp.name)
        self.salt="ab"*16
        self.config={"origin":"http://testserver","salt":self.salt,"hash":password_hash("test-password",self.salt),"secure":False}
        self.app=make_app(self.root,self.config)
        self.store=self.app.state.store
        self.client=TestClient(self.app)
        self.headers={"Origin":"http://testserver"}
        self.source=load_catalog()[0]
        with self.store.db() as c:
            c.execute("INSERT INTO articles(id,source_id,title,url,published_at,observed_at,summary) VALUES(?,?,?,?,?,?,?)",("art-test",self.source["source_id"],"<script>untrusted</script>","https://example.org/article",None,"2026-11-26T00:00:00+00:00","Sample excerpt"))

    def tearDown(self): self.tmp.cleanup()

    def login(self):
        r=self.client.post('/reading/api/session',json={"password":"test-password"},headers=self.headers)
        self.assertEqual(r.status_code,200)
        self.headers["X-CSRF-Token"]=r.json()["csrf"]
        self.headers["Idempotency-Key"]="test-key-"+str(time.time_ns())

    def test_public_private_boundary(self):
        self.assertEqual(self.client.get('/reading/').status_code,200)
        self.assertEqual(self.client.get('/reading/api/private').status_code,401)
        public=self.client.get('/reading/api/articles').json()
        self.assertEqual(public['total'],1)
        self.assertNotIn('cards',public)
        self.assertNotIn('password',self.client.get('/reading/api/sources').text)

    def test_sections_and_verified_paper_metadata(self):
        from scripts.reading_service.research import research_catalog
        source=research_catalog()[0]
        with self.store.db() as c:
            c.execute('INSERT INTO articles(id,source_id,title,url,published_at,observed_at,summary,section,metadata) VALUES(?,?,?,?,?,?,?,?,?)',
                      ('paper-test',source['source_id'],'Research paper','https://arxiv.org/abs/2611.12345',None,'2026-11-26T00:00:00Z','Abstract','research',json.dumps({'kind':'frontier','venue':None})))
        self.assertEqual(self.client.get('/reading/api/articles').json()['total'],1)
        research=self.client.get('/reading/api/articles?section=research').json()
        self.assertEqual(research['total'],1)
        self.assertIsNone(research['items'][0]['metadata']['venue'])
        self.assertEqual(self.client.get('/reading/api/articles?section=research&kind=accepted').json()['total'],0)
        self.assertEqual(self.client.get('/reading/api/articles?section=engineering').json()['total'],0)
        self.assertEqual(len(ET.fromstring(self.client.get('/reading/feed.xml?section=research').content).findall('.//item')),1)

    def test_engineering_stars_order_and_group(self):
        from scripts.reading_service.engineering import engineering_catalog
        source=engineering_catalog()[0]
        with self.store.db() as c:
            for identity,stars,group in [('small',1200,'tools'),('large',5000,'agents')]:
                metadata={'kind':'repository','stars':stars,'group':group,'pushed_at':datetime.now(timezone.utc).isoformat()}
                c.execute('INSERT INTO articles(id,source_id,title,url,observed_at,summary,section,metadata) VALUES(?,?,?,?,?,?,?,?)',
                          (identity,source['source_id'],identity,'https://github.com/test/'+identity,'2026-11-26T00:00:00Z','Project','engineering',json.dumps(metadata)))
        result=self.client.get('/reading/api/articles?section=engineering').json()
        self.assertEqual([r['id'] for r in result['items']],['large','small'])
        self.assertEqual(self.client.get('/reading/api/articles?section=engineering&group=tools').json()['total'],1)
        self.assertEqual(self.client.get('/reading/api/articles').json()['total'],1)

    def test_github_popular_deduplicates_projects(self):
        from scripts.reading_service.engineering import engineering_catalog,GitHubPopularConnector
        from scripts.intelligence.connectors.base import ConnectorContext
        from scripts.intelligence.connectors.http import HttpResponse
        from scripts.intelligence.schema_validator import validate_record
        class Http:
            def get(self,url,headers=None):
                return HttpResponse(200,{},json.dumps({'items':[{'id':1,'full_name':'test/project','description':'Useful tool','stargazers_count':2000,'forks_count':20,'created_at':'2025-01-01T00:00:00Z','pushed_at':'2026-11-25T00:00:00Z','language':'Python','license':{'spdx_id':'MIT'}}]}).encode())
        result=GitHubPopularConnector().fetch(engineering_catalog()[0]['source'],None,ConnectorContext(http=Http()))
        self.assertEqual(len(result.observations),1)
        validate_record('observation',result.observations[0])
        self.assertEqual(result.observations[0]['metadata']['stars'],2000)

    def test_proceedings_evidence_uses_official_directory(self):
        from scripts.reading_service.research import AcceptedProceedingsConnector,research_catalog,paper_metadata,VENUE_API
        from scripts.intelligence.connectors.base import ConnectorContext
        from scripts.intelligence.connectors.http import HttpResponse
        from scripts.intelligence.schema_validator import validate_record
        class Http:
            def get(self,url):
                body=(b'<a href="/content/CVPR2026/html/Test_paper.html">Spatial reasoning</a>' if url==VENUE_API else
                      b'<meta name="citation_author" content="Test Author"><div id="abstract">Paper abstract.</div>')
                return HttpResponse(200,{},body)
        result=AcceptedProceedingsConnector().fetch(research_catalog()[1]['source'],None,ConnectorContext(http=Http()))
        self.assertEqual(len(result.observations),1)
        observation=result.observations[0]
        validate_record('observation',observation)
        metadata=paper_metadata(observation)['metadata']
        self.assertEqual(metadata['venue'],'CVPR 2026')
        self.assertEqual(metadata['kind'],'accepted')
        self.assertTrue(metadata['venue_url'].startswith('https://openaccess.thecvf.com/'))

    def test_csrf_and_origin(self):
        self.assertEqual(self.client.post('/reading/api/session',json={"password":"test-password"}).status_code,403)
        self.login()
        self.assertEqual(self.client.post('/reading/api/cards',json={},headers={"Origin":"http://testserver"}).status_code,403)
        self.assertEqual(self.client.post('/reading/api/cards',json={},headers={**self.headers,"Origin":"https://evil.example"}).status_code,403)

    def test_login_rate_limit(self):
        for _ in range(8):
            self.assertEqual(self.client.post('/reading/api/session',json={"password":"wrong"},headers=self.headers).status_code,401)
        self.assertEqual(self.client.post('/reading/api/session',json={"password":"wrong"},headers=self.headers).status_code,429)

    def test_cookie_and_logout(self):
        self.login()
        self.assertEqual(self.client.get('/reading/api/private').status_code,200)
        self.assertEqual(self.client.delete('/reading/api/session',headers=self.headers).status_code,200)
        self.assertEqual(self.client.get('/reading/api/private').status_code,401)

    def test_card_capture_idempotency_and_action(self):
        from scripts.reading_service.worker import process_one
        self.login()
        data={"title":"Test","source_url":"https://example.org/article","claim":"My claim","evidence":"My evidence","next_action":"Try it","human_confirmed":True}
        first=self.client.post('/reading/api/cards',json=data,headers=self.headers)
        self.assertEqual(first.status_code,202)
        second=self.client.post('/reading/api/cards',json=data,headers=self.headers)
        self.assertEqual(first.json(),second.json())
        self.assertTrue(process_one(self.store))
        self.assertFalse(process_one(self.store))
        card=self.client.get('/reading/api/private').json()['cards'][0]
        self.assertTrue(card['capture_id'].startswith('cap-'))
        self.assertEqual(len(list((self.root/'pkb/data/captures').glob('*.jsonl'))),1)
        h={**self.headers,"Idempotency-Key":"action-test-key"}
        self.assertEqual(self.client.patch('/reading/api/cards/'+card['id']+'/action',json={"revision":1,"action_status":"tried","action_result":"worked"},headers=h).status_code,202)
        process_one(self.store)
        self.assertEqual(self.client.patch('/reading/api/cards/'+card['id']+'/action',json={"revision":1,"action_status":"tried"},headers=h).status_code,409)
        self.assertNotIn('My claim',self.client.get('/reading/feed.xml').text)

    def test_card_requires_human_and_valid_url(self):
        self.login()
        data={"title":"Test","source_url":"javascript:alert(1)","claim":"claim","evidence":"evidence","next_action":"action","human_confirmed":True}
        self.assertEqual(self.client.post('/reading/api/cards',json=data,headers=self.headers).status_code,400)

    def test_queue_restart_and_payload_conflict(self):
        job=self.store.enqueue('mark',{"article_id":"art-test","saved":True,"is_read":False},'restart-key')
        self.store.claim_job()
        with self.store.db() as c: c.execute('UPDATE jobs SET lease=0 WHERE id=?',(job,))
        reopened=Store(self.root)
        self.assertEqual(reopened.claim_job()['id'],job)
        with self.assertRaises(ValueError): self.store.enqueue('mark',{},'restart-key')

    def test_marks_are_private(self):
        from scripts.reading_service.worker import process_one
        self.login()
        self.assertEqual(self.client.post('/reading/api/marks',json={"article_id":"art-test","saved":True,"is_read":False},headers=self.headers).status_code,202)
        process_one(self.store)
        self.assertEqual(len(self.client.get('/reading/api/saved').json()['items']),1)
        self.assertNotIn('saved',self.client.get('/reading/api/articles').json()['items'][0])

    def test_collection_uses_real_connector_offline(self):
        from scripts.reading_service.worker import collect
        from scripts.intelligence.connectors.http import HttpResponse,SharedHttpClient
        stamp=datetime.now(timezone.utc).strftime('%a, %d %b %Y %H:%M:%S +0000')
        xml=f'<rss version="2.0"><channel><title>Test</title><item><title>Original article</title><link>https://example.org/news</link><guid>test-1</guid><pubDate>{stamp}</pubDate><description>Original excerpt</description></item></channel></rss>'.encode()
        class Transport:
            def send(self,*args): return HttpResponse(200,{},xml)
        http=SharedHttpClient(transport=Transport(),max_attempts=1)
        first=collect(self.store,[self.source],http)
        second=collect(self.store,[self.source],http)
        self.assertEqual(first['sources'][0]['new'],1)
        self.assertEqual(second['sources'][0]['new'],0)
        self.assertEqual(self.store.rows('SELECT COUNT(*) AS n FROM articles')[0]['n'],2)


class CatalogTests(unittest.TestCase):
    def test_repeated_citations_require_different_publishers(self):
        from scripts.reading_service.discovery import citation_candidates
        rows=load_catalog()[:2]
        def observation(row,post):
            return {'source_id':row['source_id'],'metadata':{'entry_url':post},'artifact_candidates':[{'canonical_url':'https://example.org/essay','artifact_type':'blog','mention':{'role':'referenced'}}]}
        a=observation(rows[0],'https://news.ycombinator.com/item?id=1')
        b=observation(rows[0],'https://news.ycombinator.com/item?id=2')
        self.assertEqual(citation_candidates([a,b],rows),[])
        c=observation(rows[1],'https://simonwillison.net/article')
        found=citation_candidates([a,b,c],rows)
        self.assertEqual(len(found),1)
        self.assertEqual(found[0]['status'],'needs_human_review')

    def test_opml_privacy_and_xml(self):
        rows=load_catalog()
        rows[0]['public']=False
        health={r['source_id']:{'verified_at':'2026-11-26T00:00:00+00:00'} for r in rows}
        out=public_sources(rows,health)
        self.assertNotIn(rows[0]['source_id'],[r['source_id'] for r in out])
        self.assertNotIn('source',out[0])
        parsed=ET.fromstring(opml(out))
        self.assertEqual(len(parsed.findall('.//outline[@type="rss"]')),len(out))
        self.assertEqual(opml(out),opml(list(reversed(out))))

    def test_unverified_not_exported(self):
        self.assertEqual(len(ET.fromstring(opml(public_sources(load_catalog(),{}))).findall('.//outline[@type="rss"]')),0)

    def test_unsafe_urls(self):
        for url in ['file:///etc/passwd','https://u:p@example.org/feed','https://example.org:9090/']:
            with self.assertRaises(ValueError): safe_url(url)

    def test_ssrf_mixed_dns_rejected(self):
        with patch('socket.getaddrinfo',return_value=[(2,1,6,'',('127.0.0.1',443))]):
            with self.assertRaises(ValueError): public_addresses('example.org',443)

    def test_proxy_rejects_unreviewed_host_before_connect(self):
        from scripts.reading_service.transport import SafeTransport
        with self.assertRaises(ValueError):
            SafeTransport(proxy_port=7892).send('https://127.0.0.1/',{},1)
        with self.assertRaises(ValueError):
            SafeTransport(proxy_port=7892).send('https://unreviewed.example.org/',{},1)


if __name__=='__main__': unittest.main()
