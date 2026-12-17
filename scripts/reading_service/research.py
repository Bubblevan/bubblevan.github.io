"""Paper discovery from HF curation and official CVF proceedings."""
from __future__ import annotations

import json
import re
from html import unescape
from urllib.parse import urlencode

from scripts.intelligence.models import new_source,new_observation
from scripts.intelligence.canonicalize import extract_arxiv_id
from scripts.intelligence.connectors.base import ConnectorCheckpoint,ConnectorSpec,FetchResult
from scripts.intelligence.connectors.huggingface_daily import HuggingFaceDailyPapersConnector
from scripts.intelligence.connectors.rss_atom import strip_html

VENUE='CVPR 2026'
VENUE_API='https://openaccess.thecvf.com/CVPR2026?day=all'


def research_catalog():
    definitions=[
        ('huggingface|daily-papers','HF Daily Papers','https://huggingface.co/papers','huggingface-daily-papers',
         '每天从社区精选论文进入前沿问题，沿论文页继续看代码、模型和讨论。'),
        ('cvf|cvpr|2026|proceedings','CVPR 2026 · CVF 论文集',VENUE_API,'cvf-accepted',
         '从正式会议论文集精选多模态、空间理解与模型推理工作，回看经过评审的方法。')]
    result=[]
    for identity,name,url,connector,reason in definitions:
        source=new_source(identity=identity,source_type='curator' if connector=='huggingface-daily-papers' else 'publication',
                          platform='huggingface' if connector=='huggingface-daily-papers' else 'cvf',name=name,
                          canonical_url=url,connector=connector,mode='api')
        result.append({'source_id':source['source_id'],'source':source,'name':name,'homepage_url':url,'feed_url':url,
                       'tier':'lab','topics':['前沿论文'] if connector=='huggingface-daily-papers' else ['正式录用'],
                       'reason':reason,'feed_kind':'official','selected':True,'public':True,'section':'research'})
    return result


def research_topics(text):
    text=text.casefold()
    if any(term in text for term in ('gene expression','histology','histopathology','molecular','protein')):
        return ['AI 与科学']
    rules=[('Agent 与推理',('agent','reasoning','planning','tool use')),
           ('训练与对齐',('reinforcement','alignment','post-training','reward','fine-tun')),
           ('多模态与具身',('vision','multimodal','robot','spatial','video','embodied')),
           ('模型与系统',('transformer','attention','inference','efficient','language model')),
           ('理解与评估',('interpretability','benchmark','evaluation','mechanistic'))]
    return [name for name,terms in rules if any(term in text for term in terms)][:3] or ['研究探索']


class AcceptedProceedingsConnector:
    spec=ConnectorSpec(connector_id='cvf-accepted',version='1',modes=('api',),capabilities=frozenset({'pull'}))

    def fetch(self,source,checkpoint,context):
        response=context.http.get(VENUE_API)
        if response.status!=200:raise RuntimeError('CVF endpoint unavailable')
        text=response.body.decode('utf-8','replace')
        links=[]
        for url,label in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',text,re.S):
            if '/content/CVPR2026/html/' in url and url.endswith('.html'):
                title=strip_html(label)
                if title and (url,title) not in links:links.append((url,title))
        terms=('reason','language','agent','multimodal','world model','spatial','foundation','reinforcement')
        focused=[r for r in links if any(term in r[1].casefold() for term in terms)]
        chosen=(focused or links)[:12]
        observations=[]
        for path,title in chosen:
            url='https://openaccess.thecvf.com'+path if path.startswith('/') else path
            response=context.http.get(url)
            if response.status!=200:continue
            page=response.body.decode('utf-8','replace')
            match=re.search(r'<div[^>]+id="abstract"[^>]*>(.*?)</div>',page,re.S)
            abstract=strip_html(match.group(1)) if match else ''
            authors=[unescape(a) for a in re.findall(r'<meta[^>]+name="citation_author"[^>]+content="([^"]+)"',page)]
            primary={'artifact_type':'paper','title':title,'canonical_url':url,'identifiers':{},
                     'authors':authors,'organizations':[],'summary':abstract[:4000],'published_at':None,'topics':[],
                     'mention':{'role':'primary','evidence_level':'explicit_source_link','origin':'cvf_proceedings','confidence':1.0}}
            observations.append(new_observation(identity='cvf|'+url,source_id=source['source_id'],
                platform='cvf',platform_object_id=path,kind='indexed_work',title=title,text=abstract[:4000],urls=[url],
                media=[],published_at=None,observed_at=context.now(),topics=[],authors=authors,
                provenance={'retrieval_mode':'public_html','evidence_level':'rendered_page','source_url':url,'collector':'cvf-accepted'},
                metadata={'entry_url':url,'venue':VENUE,'venue_id':'CVPR2026','venue_url':url},artifact_candidates=[primary]))
        if not observations:raise RuntimeError('No proceedings entries found')
        return FetchResult(observations,ConnectorCheckpoint(last_success_at=context.now()),True,{'entries_fetched':len(observations)})


def paper_metadata(obs):
    metadata=obs.get('metadata',{})
    primary=next((a for a in obs.get('artifact_candidates',[]) if a.get('mention',{}).get('role')=='primary'),{})
    url=primary.get('canonical_url') or metadata.get('entry_url')
    if not url:return None
    venue=metadata.get('venue')
    arxiv=extract_arxiv_id(url)
    return {'url':url,'metadata':{'kind':'accepted' if venue else 'frontier','venue':venue,'venue_url':metadata.get('venue_url'),
                'authors':obs.get('authors',[])[:8],'arxiv_id':arxiv,'topics':research_topics(obs.get('title','')+' '+obs.get('text','')),
                'curation_url':'https://huggingface.co/papers/'+str(metadata.get('hf_paper_id')) if metadata.get('hf_paper_id') else url,
                'code_url':metadata.get('github_url'),'project_url':metadata.get('project_url')}}
