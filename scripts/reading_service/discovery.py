"""Evidence-only repeated citations; never activates a subscription or infers author identity."""
from collections import defaultdict
from urllib.parse import urlsplit

from .catalog import safe_url


def citation_candidates(observations, catalog):
    publishers={r['source_id']:urlsplit(r['homepage_url']).hostname for r in catalog if r.get('selected')}
    evidence=defaultdict(dict)
    for obs in observations:
        publisher=publishers.get(obs.get('source_id'))
        original=obs.get('metadata',{}).get('entry_url')
        if not publisher or not original:
            continue
        for candidate in obs.get('artifact_candidates',[]):
            if candidate.get('mention',{}).get('role')!='referenced' or candidate.get('artifact_type') not in {'blog','technical_report'}:
                continue
            url=candidate.get('canonical_url')
            try: safe_url(url)
            except (ValueError,TypeError): continue
            host=urlsplit(url).hostname
            if host==publisher or host in {'github.com','twitter.com','x.com','news.ycombinator.com','youtube.com','www.youtube.com'}:
                continue
            evidence[url][publisher]={'publisher':publisher,'source_id':obs['source_id'],'citing_url':original}
    result=[]
    for url,publishers in evidence.items():
        if len(publishers)>=2:
            result.append({'url':url,'evidence':list(publishers.values()),'status':'needs_human_review',
                           'note':'两个不同发布站点引用了此链接；仍需人工排除转载、确认作者与订阅地址。'})
    return sorted(result,key=lambda r:(-len(r['evidence']),r['url']))[:30]
