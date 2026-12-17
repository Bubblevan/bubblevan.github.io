"""A small, transparent project shelf from GitHub's public repository search."""
from __future__ import annotations

from datetime import datetime,timedelta,timezone
import json
import re
from urllib.parse import urlencode

from scripts.intelligence.models import new_source,new_observation
from scripts.intelligence.connectors.base import ConnectorCheckpoint,ConnectorSpec,FetchResult,ConnectorDeferred
from scripts.intelligence.connectors.privacy import redact_private_text

GROUPS={'agents':('Agent 与 AI','topic:ai-agents'),
        'tools':('开发工具','topic:developer-tools'),
        'systems':('系统构建','topic:distributed-systems')}


def engineering_catalog():
    source=new_source(identity='github|engineering|popular',source_type='curator',platform='github',
                      name='GitHub Star 热门',canonical_url='https://github.com/explore',connector='github-popular',mode='api')
    return [{'source_id':source['source_id'],'source':source,'name':source['name'],
             'homepage_url':'https://github.com/explore','feed_url':'https://github.com/explore',
             'tier':'curator','topics':['Agent 与 AI','开发工具','系统构建'],'reason':'近30天有更新的开源项目，按累计 Star 排序。',
             'feed_kind':'official','selected':True,'public':True,'section':'engineering'}]


class GitHubPopularConnector:
    spec=ConnectorSpec(connector_id='github-popular',version='1',modes=('api',),capabilities=frozenset({'pull'}))

    def fetch(self,source,checkpoint,context):
        today=datetime.fromisoformat(context.now().replace('Z','+00:00'))
        since=(today-timedelta(days=30)).date().isoformat()
        snapshot=today.strftime('%Y-%m-%d')+'-'+str(today.hour//6)
        projects={}
        for group,(_,topic) in GROUPS.items():
            query=f'{topic} stars:>=1000 archived:false fork:false pushed:>={since}'
            url='https://api.github.com/search/repositories?'+urlencode({'q':query,'sort':'stars','order':'desc','per_page':12})
            response=context.http.get(url,headers={'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})
            if response.status in {403,429}:raise ConnectorDeferred(retry_after_seconds=3600)
            if response.status!=200:raise RuntimeError('GitHub search unavailable')
            for repo in json.loads(response.body).get('items',[])[:12]:
                full=repo.get('full_name','')
                if not re.fullmatch(r'[\w.-]+/[\w.-]+',full):continue
                repo=dict(repo)
                repo['reading_group']=group
                projects.setdefault(full,repo)
        observations=[]
        for full,repo in sorted(projects.items()):
            url='https://github.com/'+full
            summary=redact_private_text(str(repo.get('description') or ''))
            license=repo.get('license') or {}
            metadata={'entry_url':url,'kind':'repository','repo_full_name':full,'stars':int(repo.get('stargazers_count') or 0),
                      'forks':int(repo.get('forks_count') or 0),'language':repo.get('language'),
                      'license':license.get('spdx_id'),'pushed_at':repo.get('pushed_at'),'group':repo['reading_group'],
                      'topics':repo.get('topics',[])[:8],'snapshot_at':context.now()}
            primary={'artifact_type':'repository','title':full,'canonical_url':url,'identifiers':{'github':full.lower()},
                     'authors':[],'organizations':[],'summary':summary,'published_at':repo.get('created_at'),'topics':[],
                     'mention':{'role':'primary','evidence_level':'api_metadata','origin':'github_search','confidence':1.0}}
            observations.append(new_observation(identity='github-popular|'+full+'|'+snapshot,source_id=source['source_id'],
                platform='github',platform_object_id=full+'|'+snapshot,kind='indexed_work',title=full,text=summary,urls=[url],
                media=[],published_at=repo.get('created_at'),observed_at=context.now(),topics=[],
                provenance={'retrieval_mode':'public_api','evidence_level':'api_metadata','source_url':url,'collector':'github-popular'},
                metadata=metadata,artifact_candidates=[primary]))
        if not observations:raise RuntimeError('No matching GitHub projects')
        return FetchResult(observations,ConnectorCheckpoint(last_success_at=context.now()),True,{'entries_fetched':len(observations)})


def repository_metadata(observation):
    fields=('kind','repo_full_name','stars','forks','language','license','pushed_at','group','topics','snapshot_at')
    return {key:observation.get('metadata',{}).get(key) for key in fields}
