'use strict';
const $ = s => document.querySelector(s);
const state = {requestSeq:0,sectionSeq:0,sources:[], items:[], cards:[], marks:{}, csrf:null, authenticated:false, section:['blog','research','engineering'].includes(new URLSearchParams(location.search).get('section'))?new URLSearchParams(location.search).get('section'):'blog', kind:new URLSearchParams(location.search).get('section')==='research'?'frontier':'', group:'', view:'latest', source:'', q:'', offset:0, total:0, cardArticle:null, actionCard:null};
const tiers = {curator:'策展与发现',lab:'实验室直连',practitioner:'一线实战'};
const statuses = {planned:'准备尝试',tried:'已经尝试',deferred:'暂缓',dropped:'放弃'};
function el(tag, cls, text) {const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function toast(text) {$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').hidden=true,4200);}
function link(text,url,cls='') {const n=el('a',cls,text);try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))throw Error();n.href=u.href;}catch{n.href='#';}n.target='_blank';n.rel='noopener noreferrer';return n;}
async function api(path,options={}) {const r=await fetch('/reading/api/'+path,{...options,headers:{'Content-Type':'application/json',...(state.csrf?{'X-CSRF-Token':state.csrf}:{}),...options.headers}});const d=await r.json();if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:'请稍后重试');return d;}
async function submitJob(path,method,data,key=crypto.randomUUID()) {const result=await api(path,{method,body:JSON.stringify(data),headers:{'Idempotency-Key':key}});for(let i=0;i<90;i++){await new Promise(r=>setTimeout(r,1000));const j=await api('jobs/'+result.job_id);if(j.status==='failed')throw Error('请稍后重试保存');if(j.status==='succeeded')return j;}throw Error('任务仍在后台进行，请稍后刷新查看');}
function requireLogin() {if(state.authenticated)return true;$('#login-dialog').showModal();return false;}
function date(value,full=false){if(!value)return '日期未知';const d=new Date(value);return Number.isNaN(+d)?'日期未知':new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',...(full?{hour:'2-digit',minute:'2-digit'}:{})}).format(d);}
function updateAccount(){$('#account-button').textContent=state.authenticated?'退出私人空间':'登录私人空间';$('#export-cards').hidden=!state.authenticated;$('#candidate-panel').hidden=!state.authenticated;}
async function loadPrivate(){if(!state.authenticated){state.cards=[];state.marks={};$('#source-candidates').replaceChildren();$('#card-count').textContent='—';return;}const d=await api('private');state.cards=d.cards;state.marks=Object.fromEntries(d.marks.map(r=>[r.article_id,r]));const monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-((monday.getDay()+6)%7));$('#card-count').textContent=state.cards.filter(c=>new Date(c.read_at)>=monday).length;const candidates=(await api('source-candidates')).candidates;const panel=$('#source-candidates');panel.replaceChildren();if(!candidates.length)panel.append(el('p','rd-helper','新的引用线索会在这里汇集，沿着喜欢的文章继续发现。'));for(const c of candidates.slice(0,5)){const section=el('div','rd-card-section');section.append(link(c.url,c.url,'rd-text-button'));const refs=el('p','rd-helper');for(const evidence of c.evidence){refs.append(link(evidence.publisher,evidence.citing_url),document.createTextNode(' · '));}section.append(refs);panel.append(section);}}
function renderSources(){const target=$('#sources');target.replaceChildren();for(const [tier,title] of Object.entries(tiers)){target.append(el('h3','rd-tier-label',title));for(const s of state.sources.filter(s=>s.tier===tier)){const b=el('button','rd-source');b.type='button';b.setAttribute('aria-pressed',String(state.source===s.source_id));b.append(el('span','rd-source-name',s.name));b.append(el('span','rd-source-detail'+(s.status==='failing'?' rd-source-warning':''),s.status==='failing'?'暂时连接失败 · 保留上次文章':s.feed_kind==='community'?'社区转源 · '+s.topics.join(' / '):s.topics.join(' / ')));b.title=s.reason;b.onclick=()=>{state.source=s.source_id;state.view='latest';updateTabs();renderSources();loadArticles();};target.append(b);}}$('#source-count').textContent=state.sources.length;const select=$('#source-select');select.replaceChildren();const all=el('option','','全部来源');all.value='';select.append(all);for(const s of state.sources){const option=el('option','',s.name);option.value=s.source_id;select.append(option);}select.value=state.source;}
function empty(title,desc,login=false){const box=el('div','rd-empty bv-card');box.append(el('h3','',title),el('p','',desc));if(login){const b=el('button','rd-button','登录私人空间');b.onclick=()=>$('#login-dialog').showModal();box.append(b);}return box;}
function renderArticles() {
  const target=$('#articles'); target.replaceChildren(); $('#load-more').hidden=true;
  if(state.view!=='latest'&&!state.authenticated) {
    target.append(empty('留给自己的阅读空间','登录后，收藏和阅读卡会在你的设备间保留。',true)); return;
  }
  if(state.view==='cards'){renderCards(target);return;}
  const items=state.view==='saved'?state.items.filter(r=>state.marks[r.id]?.saved):state.items;
  if(!items.length){target.append(empty(state.view==='saved'?'把值得深入的文章留在这里':'下一篇，正在路上',state.view==='saved'?'点文章下的「收藏」，下次接着读。':'选择一个来源，或稍后回来看本栏更新。'));return;}
  for(const a of items) {
    const mark=state.marks[a.id]||{saved:0,is_read:0};
    const s=state.sources.find(s=>s.source_id===a.source_id);
    const paper=typeof a.metadata==='string'?JSON.parse(a.metadata||'{}'):(a.metadata||{});
    const box=el('article','bv-card rd-article'+(mark.is_read?' rd-article-read':''));
    const meta=el('div','rd-article-meta');
    meta.append(el('span','rd-source-label',s?.name||'原始来源'),el('span','',state.section==='engineering'?'更新 '+date(paper.pushed_at):date(a.published_at||a.observed_at)+(a.published_at?'':' · 收录')));
    if(state.section==='engineering')meta.append(el('span','rd-pill','★ '+new Intl.NumberFormat('en-US').format(paper.stars||0)+' Star'));
    if(state.section==='research')meta.append(el('span','rd-pill',paper.kind==='accepted'?(paper.venue+' · 会议论文'):'前沿精选 · arXiv'));
    const h=el('h3');h.append(link(a.title,a.url));
    const translated=el('p','rd-translation-title',readingTranslation.cached(a.title,'title'));
    translated.hidden=!translated.textContent;
    const excerpt=el('p','rd-article-excerpt',a.summary||'打开原文，继续阅读作者的完整论述。');
    const translatedExcerpt=el('p','rd-translation-excerpt',readingTranslation.cached((a.summary||'').slice(0,600),'excerpt'));
    translatedExcerpt.hidden=!translatedExcerpt.textContent;
    const language=el('div','rd-language-actions');
    const translateTitle=el('button','rd-text-button','中文标题');translateTitle.dataset.translateTitle=a.id;
    translateTitle.onclick=async()=>{const value=await readingTranslation.translate(a.title,'title',translateTitle);if(value){translated.textContent=value;translated.hidden=false;}};
    if(state.section!=='engineering')language.append(translateTitle);
    if(a.summary){const b=el('button','rd-text-button',state.section==='engineering'?'中文简介':'中文摘录');if(state.section==='engineering')b.dataset.translateTitle=a.id;b.onclick=async()=>{const value=await readingTranslation.translate(a.summary,'excerpt',b);if(value){translatedExcerpt.textContent=value;translatedExcerpt.hidden=false;}};language.append(b);}
    const topics=el('div','rd-paper-topics');
    if(state.section==='engineering'){for(const label of [paper.language,{agents:'Agent 与 AI',tools:'开发工具',systems:'系统构建'}[paper.group],paper.license&&paper.license!=='NOASSERTION'?paper.license:null].filter(Boolean))topics.append(el('span','bv-tag',label));}
    if(state.section==='research')for(const topic of paper.topics||[])topics.append(el('span','bv-tag',topic));
    const actions=el('div','rd-article-actions');actions.append(link(state.section==='engineering'?'打开项目':state.section==='research'?'阅读论文':'阅读原文',a.url));
    if(state.section==='research'&&paper.curation_url&&paper.curation_url!==a.url)actions.append(link('讨论与资源',paper.curation_url));
    for(const [field,label,active] of [['saved','收藏','已收藏'],['is_read','标为已读','已读']]) {
      const b=el('button','',mark[field]?active:label);b.type='button';b.setAttribute('aria-pressed',String(Boolean(mark[field])));
      b.onclick=async()=>{if(!requireLogin())return;b.disabled=true;try{await submitJob('marks','POST',{article_id:a.id,saved:Boolean(field==='saved'?!mark.saved:mark.saved),is_read:Boolean(field==='is_read'?!mark.is_read:mark.is_read)});await loadPrivate();renderArticles();}catch(e){toast(e.message);b.disabled=false;}};actions.append(b);
    }
    const card=el('button','','写阅读卡');card.onclick=()=>openCard(a);actions.append(card);
    box.append(meta,h,translated,topics,language,excerpt,translatedExcerpt,actions);target.append(box);
  }
  $('#load-more').hidden=state.view!=='latest'||state.items.length>=state.total;
}
function renderCards(target){if(!state.cards.length){target.append(empty('留下一点自己的理解','读完一篇原文后，用三句话记录判断、证据和下一步动作。'));return;}for(const c of state.cards){const box=el('article','bv-card rd-article');const meta=el('div','rd-article-meta');meta.append(el('span','rd-pill',statuses[c.action_status]),el('span','',date(c.read_at)));const h=el('h3');h.append(link(c.title,c.source_url));box.append(meta,h);for(const [label,value] of [['判断',c.claim],['证据',c.evidence],['下一步',c.next_action],...(c.action_result?[['结果 / 原因',c.action_result]]:[])]){const section=el('div','rd-card-section');section.append(el('strong','',label),el('p','',value));box.append(section);}const b=el('button','rd-text-button','更新行动进展');b.onclick=()=>{state.actionCard=c;$('#action-status').value=c.action_status;$('#action-result').value=c.action_result;$('#action-dialog').showModal();};box.append(b);target.append(box);}}
async function loadArticles(append=false){const request=++state.requestSeq;try{const offset=append?state.items.length:0;const d=await api('articles?'+new URLSearchParams({source:state.source,q:state.q,offset,section:state.section,kind:state.kind,group:state.group}));if(request!==state.requestSeq)return;state.items=append?state.items.concat(d.items):d.items;state.total=d.total;$('#article-count').textContent=d.total;$('#last-update').textContent=d.last_collection?date(d.last_collection,true):'等待首次采集';$('#filter-status').textContent=[state.source?state.sources.find(s=>s.source_id===state.source)?.name:'所有来源',state.q?'搜索：'+state.q:state.section==='engineering'?'累计 Star 排序 · 近30天有更新':'按发布时间排序'].join(' · ');renderArticles();}catch(e){$('#articles').replaceChildren(empty('暂时无法加载',e.message));}}
function updateTabs(){document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view===state.view)));$('#view-title').textContent={latest:state.section==='research'?'最新论文':state.section==='engineering'?'Star 热门项目':'最新文章',saved:'我的收藏',cards:'阅读卡'}[state.view];$('#search-form').hidden=state.view!=='latest';$('#filter-status').hidden=state.view!=='latest';}
async function selectView(view){state.view=view;updateTabs();if(view==='saved'&&state.authenticated){state.items=(await api('saved?section='+state.section)).items;}else if(view==='latest'){await loadArticles();return;}renderArticles();}
function openCard(article=null){if(!requireLogin())return;state.cardArticle=article;state.cardKey=crypto.randomUUID();$('#card-form').reset();$('#card-title').value=article?.title||'';$('#card-url').value=article?.url||'';$('#card-error').textContent='';$('#card-dialog').showModal();}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).close());
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>selectView(b.dataset.view).catch(e=>toast(e.message)));
$('#new-card').onclick=()=>openCard();$('#all-sources').onclick=()=>{state.source='';state.view='latest';updateTabs();renderSources();loadArticles();};
$('#search-form').onsubmit=e=>{e.preventDefault();state.q=$('#search-input').value.trim();loadArticles();};$('#load-more').onclick=()=>loadArticles(true);
$('#account-button').onclick=async()=>{if(!state.authenticated){$('#login-dialog').showModal();return;}try{await api('session',{method:'DELETE'});state.authenticated=false;state.csrf=null;updateAccount();await loadPrivate();renderArticles();toast('已退出私人空间');}catch(e){toast(e.message);}};
$('#login-form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const d=await api('session',{method:'POST',body:JSON.stringify({password:$('#password').value})});state.authenticated=true;state.csrf=d.csrf;$('#password').value='';$('#login-error').textContent='';$('#login-dialog').close();updateAccount();await loadPrivate();renderArticles();toast('已进入私人空间');}catch(e){$('#login-error').textContent=e.message;}finally{b.disabled=false;}};
$('#card-form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{await submitJob('cards','POST',{title:$('#card-title').value,source_url:$('#card-url').value,claim:$('#card-claim').value,evidence:$('#card-evidence').value,next_action:$('#card-action').value,human_confirmed:$('#card-confirm').checked,article_id:state.cardArticle?.id||''},state.cardKey);$('#card-dialog').close();await loadPrivate();await selectView('cards');toast('阅读卡已保存，保持私人可见');}catch(e){$('#card-error').textContent=e.message;}finally{b.disabled=false;}};
$('#action-form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const c=state.actionCard;await submitJob('cards/'+c.id+'/action','PATCH',{revision:c.revision,action_status:$('#action-status').value,action_result:$('#action-result').value});$('#action-dialog').close();await loadPrivate();renderArticles();toast('行动进展已保存');}catch(e){toast(e.message);}finally{b.disabled=false;}};
$('#refresh-button').onclick=async()=>{if(!requireLogin())return;const b=$('#refresh-button');b.disabled=true;toast('正在检查各来源，可能需要一两分钟。');try{await submitJob('collection-runs','POST',{});await loadArticles();toast('检查完成，最新文章与来源状态已更新。');}catch(e){toast(e.message);}finally{b.disabled=false;}};
function setTheme(dark){document.documentElement.classList.toggle('dark',dark);$('#theme-toggle').textContent=dark?'浅色':'深色';localStorage.setItem('reading-theme',dark?'dark':'light');}
setTheme(localStorage.getItem('reading-theme')?localStorage.getItem('reading-theme')==='dark':matchMedia('(prefers-color-scheme: dark)').matches);$('#theme-toggle').onclick=()=>setTheme(!document.documentElement.classList.contains('dark'));
(async()=>{try{const [s,session]=await Promise.all([api('sources?section='+state.section),api('session')]);state.sources=s.sources;state.authenticated=session.authenticated;state.csrf=session.csrf;renderSources();updateAccount();updateChannelCopy();await loadPrivate();await loadArticles();}catch(e){$('#articles').replaceChildren(empty('暂时无法连接',e.message));}})();

$('#source-select').onchange=()=>{state.source=$('#source-select').value;state.view='latest';updateTabs();renderSources();loadArticles();};

function updateChannelCopy() {
  const copy={blog:{eyebrow:'Blog · 与实践者同行',title:['少刷一点，','读懂一点。'],description:'让值得关注的文章来到这里。先看标题，感兴趣再读原文；每周留一两篇，写下自己的判断。'},research:{eyebrow:'Research · 给思考添新问题',title:['沿着论文，','打开新问题。'],description:'从 arXiv 前沿精选到正式会议论文，把研究问题、方法和证据放在一起读。'},engineering:{eyebrow:'Engineering · 把系统搭起来',title:['把理解，','变成可用的系统。'],description:'从热门开源项目出发，看看系统怎么搭、工具怎么用，再挑一个值得动手的方向。'}}[state.section];
  const hero=$('.rd-hero');hero.querySelector('.rd-eyebrow').textContent=copy.eyebrow;
  hero.querySelector('h1').replaceChildren(document.createTextNode(copy.title[0]),document.createElement('br'),document.createTextNode(copy.title[1]));
  hero.querySelector('.rd-hero-copy').textContent=copy.description;
  document.querySelectorAll('[data-section]').forEach(b=>{if(b.dataset.section===state.section)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('#research-kinds').hidden=state.section!=='research';
  $('.rd-source-panel').hidden=false;$('#engineering-groups').hidden=state.section!=='engineering';$('#article-count-label').textContent=state.section==='engineering'?'开源项目':state.section==='research'?'可读论文':'可读文章';
  $('#refresh-button').hidden=false;$('#translate-page').hidden=false;$('#translate-page').textContent=state.section==='engineering'?'本页中文简介':'本页中文标题';
  $('#feed-link').href='/reading/feed.xml?section='+state.section;$('#feed-link').textContent=state.section==='research'?'订阅 Research RSS':state.section==='engineering'?'订阅项目 RSS':'订阅聚合 RSS';$('#opml-link').textContent='Blog 源清单';hero.querySelector('.rd-helper').textContent=state.section==='research'?'订阅本栏 RSS，持续获取前沿精选与会议论文。':state.section==='engineering'?'项目按累计 Star 排序，每六小时刷新；打开仓库查看文档与代码。':'OPML 可导入 Folo、Inoreader 等阅读器，也可以直接在下面开始读。';$('.rd-source-panel>.rd-helper').textContent=state.section==='research'?'社区精选与正式论文集，一起读。':state.section==='engineering'?'Agent、开发工具与系统项目，每六小时刷新。':'从一手发布和少数策展人开始。';document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===state.kind)));hero.querySelector('.rd-hero-actions').hidden=false;
  $('[data-view=latest]').textContent=state.section==='research'?'最新论文':state.section==='engineering'?'项目探索':'最新文章';document.querySelectorAll('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===state.group)));document.title={blog:'Blog',research:'Research',engineering:'Engineering'}[state.section]+' · Bubblevan';updateTabs();
}
async function selectSection(section) {
  const request=++state.sectionSeq;++state.requestSeq;
  state.section=section;state.source='';state.q='';state.kind=section==='research'?'frontier':'';state.group='';state.view='latest';$('#search-input').value='';
  history.replaceState(null,'','/reading/?section='+section);
  const sources=(await api('sources?section='+section)).sources;if(request!==state.sectionSeq)return;state.sources=sources;
  renderSources();updateChannelCopy();await loadArticles();
}
document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>selectSection(b.dataset.section).catch(e=>toast(e.message)));
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{state.kind=b.dataset.kind;document.querySelectorAll('[data-kind]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));loadArticles();});
$('#translate-page').onclick=async()=>{
  const buttons=Array.from(document.querySelectorAll('[data-translate-title]')).slice(0,10);
  if(!buttons.length){toast('先选择几篇感兴趣的文章。');return;}
  if(!('Translator' in self)){buttons[0].click();return;}
  const control=$('#translate-page');control.disabled=true;
  try{for(let i=0;i<buttons.length;i++){control.textContent='中文标题 '+(i+1)+' / '+buttons.length;await buttons[i].onclick();}}finally{control.disabled=false;control.textContent=state.section==='engineering'?'本页中文简介':'本页中文标题';}
};

document.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>{state.group=b.dataset.group;document.querySelectorAll('[data-group]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));loadArticles();});
