(() => {
  const $ = (root, selector) => root.querySelector(selector);
  const $$ = (root, selector) => [...root.querySelectorAll(selector)];
  const setPressed = (buttons, value, dataKey) => buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset[dataKey] === value)));

  const initIndex = (root) => {
    const docs = [
      { id: 1, title: '苹果无线耳机', terms: ['苹果', '无线', '耳机'] },
      { id: 2, title: '小米无线耳机', terms: ['小米', '无线', '耳机'] },
      { id: 3, title: '苹果手机保护壳', terms: ['苹果', '手机'] },
      { id: 4, title: '索尼有线耳机', terms: ['索尼', '有线', '耳机'] },
    ];
    const postings = { 苹果: [1, 3], 小米: [2], 索尼: [4], 无线: [1, 2], 有线: [4], 耳机: [1, 2, 4], 手机: [3] };
    const termButtons = $$ (root, '[data-es-term]');
    let mode = 'AND';
    const fmt = (ids) => ids.length ? ids.map((id) => String(id).padStart(2, '0')).join(', ') : '∅';
    const render = () => {
      const terms = termButtons.filter((button) => button.getAttribute('aria-pressed') === 'true').map((button) => button.dataset.esTerm);
      const selectedSets = terms.map((term) => postings[term]);
      const hits = selectedSets.length ? selectedSets.slice(1).reduce((result, next) => mode === 'AND' ? result.filter((id) => next.includes(id)) : [...new Set([...result, ...next])].sort((a, b) => a - b), [...selectedSets[0]]) : [];
      setPressed($$(root, '[data-es-mode]'), mode, 'esMode');
      root.querySelector('[data-es-query]').textContent = terms.length ? terms.join(` ${mode} `) : '选择词项开始搜索';
      root.querySelector('[data-es-equation]').textContent = terms.length ? `${terms.map((term) => `${term} {${fmt(postings[term])}}`).join(mode === 'AND' ? ' ∩ ' : ' ∪ ')} = {${fmt(hits)}}` : '尚未选择查询词项。选择词项后，这里会显示 Posting List 的集合运算。';
      root.querySelector('[data-es-hit-count]').textContent = `${String(hits.length).padStart(2, '0')} ${hits.length === 1 ? 'MATCH' : 'MATCHES'}`;
      root.querySelector('[data-es-empty]').hidden = hits.length > 0;
      root.querySelector('[data-es-documents]').innerHTML = docs.map((doc) => `<div class="es-lab__doc${hits.includes(doc.id) ? ' is-hit' : ''}"><span class="es-lab__doc-id">${String(doc.id).padStart(2, '0')}</span><div><strong>${doc.title}</strong><small>${doc.terms.join(' · ')}</small></div><span class="es-lab__doc-state">${hits.includes(doc.id) ? 'HIT' : ''}</span></div>`).join('');
      root.querySelector('[data-es-postings]').innerHTML = Object.entries(postings).map(([term, ids]) => `<div class="es-lab__posting${terms.includes(term) ? ' is-selected' : ''}"><code>${term}</code><span>${ids.map((id) => `<i>${String(id).padStart(2, '0')}</i>`).join('')}</span></div>`).join('');
      root.querySelector('[data-es-results]').innerHTML = hits.map((id) => { const doc = docs.find((item) => item.id === id); return `<div class="es-lab__result"><span>${String(id).padStart(2, '0')}</span><div><strong>${doc.title}</strong><small>命中所选词项</small></div><b>相关</b></div>`; }).join('');
    };
    termButtons.forEach((button) => button.addEventListener('click', () => { button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true')); render(); }));
    $$(root, '[data-es-mode]').forEach((button) => button.addEventListener('click', () => { mode = button.dataset.esMode; render(); }));
    render();
  };

  const initStorage = (root) => {
    const buttons = $$(root, '[data-es-storage]');
    const rows = $$(root, '[data-es-storage-row]');
    const render = (mode) => {
      setPressed(buttons, mode, 'esStorage');
      rows.forEach((row) => {
        row.classList.toggle('is-row-hit', mode === 'document' && row.dataset.esStorageRow === '1');
        [...row.children].forEach((cell, index) => cell.classList.toggle('is-column-hit', mode === 'aggregate' && index === 3));
      });
      const aggregate = mode === 'aggregate';
      root.querySelector('[data-es-storage-label]').textContent = aggregate ? 'COLUMN ORIENTED · DOC VALUES' : 'ROW LOOKUP · _SOURCE';
      root.querySelector('[data-es-storage-title]').textContent = aggregate ? '按库存字段扫描各文档' : '从文档 ID 读取一行';
      root.querySelector('[data-es-storage-copy]').textContent = aggregate ? '只读取库存这一列，可避免为聚合把每条完整文档都取回。' : '命中文档后取回该文档的字段内容，适合返回完整记录。';
      root.querySelector('[data-es-storage-result]').textContent = aggregate ? '库存合计：123 件' : '返回：无线耳机 · 音频 · 42 · ¥799';
      root.querySelector('[data-es-storage-scan]').innerHTML = aggregate ? '<i>42</i><i>18</i><i>63</i><b>Σ 123</b>' : '<i>_id 01</i><i>name</i><i>category</i><i>stock</i><i>price</i>';
    };
    buttons.forEach((button) => button.addEventListener('click', () => render(button.dataset.esStorage)));
    render('document');
  };

  const initSegment = (root) => {
    let segments = [{ docs: 3, deleted: 0 }];
    let pendingNew = 0;
    let pendingUpdates = 0;
    let visible = 3;
    let commit = '初始状态';
    const message = root.querySelector('[data-es-segment-message]');
    const render = () => {
      const pending = pendingNew + pendingUpdates;
      root.querySelector('[data-es-segment-buffer]').textContent = `${pending} 篇待 refresh`;
      root.querySelector('[data-es-segment-buffer-dots]').innerHTML = pending ? Array.from({ length: Math.min(pending, 8) }, () => '<i></i>').join('') : '<span>缓冲区为空</span>';
      root.querySelector('[data-es-segment-blocks]').innerHTML = segments.map((segment, index) => `<div class="es-segment__block"><b>S${index + 1}</b><span>${segment.docs} 条</span>${segment.deleted ? `<small>${segment.deleted} 条旧版本待清理</small>` : ''}</div>`).join('');
      root.querySelector('[data-es-segment-status]').textContent = `${segments.length} 个可搜索 Segment`;
      root.querySelector('[data-es-segment-commit]').textContent = `最近一次 Lucene commit：${commit}`;
      root.querySelector('[data-es-segment-visible]').textContent = `搜索可见文档：${visible}`;
    };
    root.querySelectorAll('[data-es-segment-action]').forEach((button) => button.addEventListener('click', () => {
      switch (button.dataset.esSegmentAction) {
        case 'write': pendingNew += 1; message.textContent = '新文档进入 Indexing Buffer，并写入 Translog；普通搜索暂时看不到它。'; break;
        case 'update': pendingUpdates += 1; message.textContent = '更新会写入新版本；旧版本先标记删除，等后台 merge 清理。'; break;
        case 'refresh':
          if (!pendingNew && !pendingUpdates) { message.textContent = '缓冲区为空，没有新的操作需要 refresh。'; break; }
          segments.push({ docs: pendingNew + pendingUpdates, deleted: pendingUpdates }); visible += pendingNew; pendingNew = 0; pendingUpdates = 0;
          message.textContent = 'Refresh 打开了新的可搜索 Segment；这一步不等于 Lucene commit 或强制 fsync。'; break;
        case 'merge':
          if (pendingNew || pendingUpdates) { message.textContent = '先执行 Refresh，再合并已可搜索的 Segment。'; break; }
          if (segments.length < 2 && !segments.some((segment) => segment.deleted)) { message.textContent = '当前只有一个 Segment，没有需要合并的段。'; break; }
          segments = [{ docs: visible, deleted: 0 }]; message.textContent = 'Merge 合并多个段并回收旧版本；主分片数量不变。'; break;
        case 'reset': segments = [{ docs: 3, deleted: 0 }]; pendingNew = 0; pendingUpdates = 0; visible = 3; commit = '初始状态'; message.textContent = '已恢复初始状态。'; break;
      }
      render();
    }));
    root.querySelectorAll('[data-es-segment-action="commit"]').forEach((button) => button.addEventListener('click', () => { commit = '刚刚'; message.textContent = 'Flush 执行 Lucene commit 并滚动 Translog；它与 Refresh 的搜索可见性不同。'; render(); }));
    render();
  };

  const initShards = (root) => {
    let mode = 'cluster';
    const failure = root.querySelector('[data-es-node-failure]');
    const render = () => {
      const nodes = mode === 'single' ? ['n1'] : ['n1', 'n2', 'n3'];
      const failed = mode === 'single' ? 'none' : failure.value;
      const assignments = mode === 'single'
        ? { n1: [['P0', 'primary']] }
        : { n1: [['P0', 'primary'], ['R2', 'replica']], n2: [['R0', 'replica'], ['P1', 'primary']], n3: [['R1', 'replica'], ['P2', 'primary']] };
      let promoted = '';
      if (failed === 'n1') promoted = 'R0';
      if (failed === 'n2') promoted = 'R1';
      if (failed === 'n3') promoted = 'R2';
      root.querySelector('[data-es-shards-view]').innerHTML = nodes.map((node, index) => {
        const offline = node === failed;
        const copies = (assignments[node] || []).map(([name, kind]) => {
          const activePrimary = name === promoted || kind === 'primary';
          return `<span class="es-shards__copy ${activePrimary ? 'is-primary' : 'is-replica'} ${offline ? 'is-lost' : ''}">${name === promoted ? `${name} → P` : name}${name === promoted ? '<small>已提升</small>' : ''}</span>`;
        }).join('');
        const extra = mode === 'single' ? '<span class="es-shards__copy is-unassigned">R0 未分配</span>' : '';
        return `<article class="es-shards__node ${offline ? 'is-offline' : ''}"><header><strong>Node ${index + 1}</strong><span>${offline ? 'OFFLINE' : 'ONLINE'}</span></header><div>${copies || '<span class="es-shards__empty">此节点未分配 shard</span>'}${node === 'n1' ? extra : ''}</div></article>`;
      }).join('');
      const health = mode === 'single' ? (failed === 'n1' ? 'RED · 唯一主分片不可用' : 'YELLOW · 副本因同节点规则未分配') : (failed === 'none' ? 'GREEN · 主副分片均已分配' : 'YELLOW · 主分片已接管，冗余减少');
      root.querySelector('[data-es-shards-health]').textContent = health;
      root.querySelector('[data-es-shards-copy]').textContent = mode === 'single'
        ? (failed === 'n1' ? '单节点故障时没有其他副本可接管主分片。' : '单节点承载主分片，但副本不能与主分片放在同一节点，因此保持 Yellow。')
        : (failed === 'none' ? '每组 shard 的主副本分散在不同节点；搜索可由可用副本承接，主分片故障后可提升 in-sync replica。' : `Node ${failed.slice(1)} 离线后，若该节点承载的主分片有存活的 in-sync replica，集群会提升副本；恢复冗余仍需重新分配副本。`);
    };
    root.querySelectorAll('[data-es-shards-mode]').forEach((button) => button.addEventListener('click', () => {
      mode = button.dataset.esShardsMode; setPressed($$(root, '[data-es-shards-mode]'), mode, 'esShardsMode');
      root.querySelector('[data-es-node-control]').hidden = mode === 'single'; failure.value = 'none'; render();
    }));
    failure.addEventListener('change', render);
    render();
  };

  const initWrite = (root) => {
    const states = [
      ['准备写入', 'Indexing Buffer 为空，新文档尚未提交。'],
      ['操作追加到 Translog', '主分片接收操作并按 durability 配置记录到 Translog；索引缓冲中也有待处理内容。'],
      ['复制确认，写入响应返回', '当前复制模型确认写入操作；普通搜索仍可能看不到这条文档。'],
      ['Refresh 打开新 Segment', '新文档现在可搜索；Refresh 本身不等同于 Lucene commit。'],
      ['Flush 完成 commit', 'Lucene commit point 更新，Translog generation 滚动；它是不同于 Refresh 的持久化步骤。'],
    ];
    let step = 0;
    const render = () => {
      root.querySelector('[data-es-write-step]').textContent = `步骤 ${step} / ${states.length - 1}`;
      root.querySelector('[data-es-write-timeline]').innerHTML = states.slice(1).map(([title], index) => `<div class="es-write__step ${step >= index + 1 ? 'is-done' : ''} ${step === index + 1 ? 'is-current' : ''}"><span>${String(index + 1).padStart(2, '0')}</span><strong>${title}</strong></div>`).join('');
      root.querySelector('[data-es-write-next]').textContent = step === 0 ? '开始写入' : step === states.length - 1 ? '流程完成' : '下一步 →';
      root.querySelector('[data-es-write-next]').disabled = step === states.length - 1;
      root.querySelector('[data-es-write-visible]').dataset.esWriteVisible = String(step >= 3);
      root.querySelector('[data-es-write-visible]').querySelector('strong').textContent = step >= 3 ? 'Refresh 后可搜索' : '尚不可搜索';
      root.querySelector('[data-es-write-durable]').dataset.esWriteDurable = String(step >= 4);
      root.querySelector('[data-es-write-durable]').querySelector('strong').textContent = step >= 4 ? 'Flush 已提交' : '尚未提交';
      root.querySelector('[data-es-write-translog]').dataset.esWriteTranslog = String(step >= 1);
      root.querySelector('[data-es-write-translog]').querySelector('strong').textContent = step >= 1 ? '操作已记录' : '操作未记录';
    };
    root.querySelector('[data-es-write-next]').addEventListener('click', () => { step = Math.min(states.length - 1, step + 1); render(); });
    root.querySelector('[data-es-write-reset]').addEventListener('click', () => { step = 0; render(); });
    render();
  };

  const initQueryFetch = (root) => {
    const steps = [
      ['请求到达协调节点', '协调节点根据目标索引和路由信息确定相关分片。', ['客户端 → coordinator']],
      ['分片并行执行 Query', '相关分片各自从倒排索引找候选并计算分数。', ['Shard A · 01 / 04 / 07', 'Shard B · 02 / 03 / 08', 'Shard C · 05 / 06 / 09']],
      ['协调节点归并候选', '把不同分片返回的局部 top hits 合并，得到全局排序。', ['A: 01 (0.91)', 'B: 02 (0.88)', 'C: 05 (0.76)', 'A: 04 (0.64)']],
      ['Fetch 只读取最终命中', '假设 size=2，只向对应分片取回 01 与 02 的文档内容。', ['Shard A → fetch 01', 'Shard B → fetch 02']],
      ['组装响应并返回', '协调节点组装命中文档及排序信息，返回客户端。', ['01 · 完整 _source', '02 · 完整 _source']],
    ];
    let step = 0;
    const render = () => {
      const [title, copy, items] = steps[step];
      root.querySelector('[data-es-query-step]').textContent = `步骤 ${step + 1} / ${steps.length}`;
      root.querySelector('[data-es-query-title]').textContent = title;
      root.querySelector('[data-es-query-copy]').textContent = copy;
      root.querySelector('[data-es-query-flow]').innerHTML = items.map((item, index) => `<div class="es-query__item ${step === 3 && index > 1 ? 'is-dimmed' : ''}"><span>${String(index + 1).padStart(2, '0')}</span><strong>${item}</strong></div>`).join('');
      root.querySelector('[data-es-query-prev]').disabled = step === 0;
      root.querySelector('[data-es-query-next]').disabled = step === steps.length - 1;
    };
    root.querySelector('[data-es-query-prev]').addEventListener('click', () => { step = Math.max(0, step - 1); render(); });
    root.querySelector('[data-es-query-next]').addEventListener('click', () => { step = Math.min(steps.length - 1, step + 1); render(); });
    render();
  };

  const initBm25 = (root) => {
    const N = 10000, averageLength = 100, k1 = 1.2, b = 0.75;
    const tf = root.querySelector('[data-es-bm25-tf]');
    const df = root.querySelector('[data-es-bm25-df]');
    const length = root.querySelector('[data-es-bm25-length]');
    const render = () => {
      const termFrequency = Number(tf.value), docFrequency = Number(df.value), docLength = Number(length.value);
      const idf = Math.log(1 + (N - docFrequency + 0.5) / (docFrequency + 0.5));
      const tfNorm = termFrequency * (k1 + 1) / (termFrequency + k1 * (1 - b + b * docLength / averageLength));
      root.querySelector('[data-es-bm25-tf-value]').textContent = termFrequency;
      root.querySelector('[data-es-bm25-df-value]').textContent = docFrequency;
      root.querySelector('[data-es-bm25-length-value]').textContent = docLength;
      root.querySelector('[data-es-bm25-idf]').textContent = idf.toFixed(3);
      root.querySelector('[data-es-bm25-tfnorm]').textContent = tfNorm.toFixed(3);
      root.querySelector('[data-es-bm25-score]').textContent = (idf * tfNorm).toFixed(3);
    };
    [tf, df, length].forEach((input) => input.addEventListener('input', render));
    render();
  };

  const initRrf = (root) => {
    const cases = {
      error: { query: '“SIGN_VERIFY_FAILED 怎么处理？”', bmCopy: '精确错误码通常能快速定位包含同一词项的记忆。', denseCopy: '向量召回也会带回语义相近的验签排查记录。', bm: ['M1', 'M4', 'M2'], dense: ['M2', 'M1', 'M4'] },
      semantic: { query: '“上次接入支付平台时遇到什么身份校验问题？”', bmCopy: '关键词可能与原记录用词不同，稀疏召回容易漏掉同义表达。', denseCopy: '语义相似度更容易找回描述方式不同的相关记忆。', bm: ['M2', 'M4', 'M1'], dense: ['M2', 'M1', 'M3'] },
    };
    const memories = { M1: '验签错误码', M2: '身份校验排查', M3: '消息消费重试', M4: '支付回调进度' };
    let selected = 'error';
    const render = () => {
      const data = cases[selected]; const k = Number(root.querySelector('[data-es-rrf-k]').value);
      root.querySelector('[data-es-hybrid-query]').textContent = data.query;
      root.querySelector('[data-es-bm25-preview]').textContent = data.bmCopy;
      root.querySelector('[data-es-dense-preview]').textContent = data.denseCopy;
      root.querySelector('[data-es-rrf-k-value]').textContent = String(k);
      setPressed($$(root, '[data-es-case]'), selected, 'esCase');
      const rankMap = (items) => Object.fromEntries(items.map((id, index) => [id, index + 1]));
      const bm = rankMap(data.bm), dense = rankMap(data.dense);
      const items = Object.keys(memories).map((id) => ({ id, bm: bm[id] || null, dense: dense[id] || null, score: (bm[id] ? 1 / (k + bm[id]) : 0) + (dense[id] ? 1 / (k + dense[id]) : 0) })).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
      const max = Math.max(...items.map((item) => item.score), 0.0001);
      root.querySelector('[data-es-rrf-rows]').innerHTML = items.map((item) => `<tr><td data-label="记忆"><b>${item.id}</b> ${memories[item.id]}</td><td data-label="BM25 名次">${item.bm || '—'}</td><td data-label="向量名次">${item.dense || '—'}</td><td data-label="融合分">${item.score.toFixed(4)}</td><td data-label="RRF"><span class="es-lab__bar"><i style="width:${(item.score / max) * 100}%"></i></span></td></tr>`).join('');
    };
    $$(root, '[data-es-case]').forEach((button) => button.addEventListener('click', () => { selected = button.dataset.esCase; render(); }));
    root.querySelector('[data-es-rrf-k]').addEventListener('input', render);
    render();
  };

  const initVersion = (root) => {
    const render = (guarded) => {
      setPressed($$(root, '[data-es-version]'), guarded ? 'on' : 'off', 'esVersion');
      const stale = root.querySelector('[data-es-event="v1"]');
      const current = root.querySelector('[data-es-current]');
      if (guarded) {
        stale.classList.remove('is-applied'); stale.classList.add('is-rejected');
        current.classList.remove('is-stale'); current.classList.add('is-safe');
        root.querySelector('[data-es-event-v2]').textContent = '先写入 ES';
        root.querySelector('[data-es-event-v1]').textContent = '旧版本被拒绝';
        root.querySelector('[data-es-current-price]').textContent = '¥799';
        root.querySelector('[data-es-current-version]').textContent = 'version 2 · 与 MySQL 一致';
        root.querySelector('[data-es-version-note]').textContent = '比较单调递增的业务版本，拒绝晚到的旧事件。消费者还要处理重复事件、删除标记和重试。';
      } else {
        stale.classList.remove('is-rejected'); stale.classList.add('is-applied');
        current.classList.remove('is-safe'); current.classList.add('is-stale');
        root.querySelector('[data-es-event-v2]').textContent = '先写入 ES';
        root.querySelector('[data-es-event-v1]').textContent = '覆盖成旧价格';
        root.querySelector('[data-es-current-price]').textContent = '¥899';
        root.querySelector('[data-es-current-version]').textContent = 'version 1 · 已落后于 MySQL';
        root.querySelector('[data-es-version-note]').textContent = '没有顺序或版本保护时，晚到的 v1 可能覆盖 v2；关键业务在结算前仍应回查权威数据源。';
      }
    };
    $$(root, '[data-es-version]').forEach((button) => button.addEventListener('click', () => render(button.dataset.esVersion === 'on')));
    render(true);
  };

  const initQuiz = (root) => {
    const answers = $$(root, '[data-es-quiz-answer]');
    const scores = $$(root, '[data-es-quiz-score]');
    const progress = root.querySelector('[data-es-quiz-progress]');
    const totalOutput = root.querySelector('[data-es-quiz-total]');
    const count = () => answers.filter((answer) => answer.value.trim().length > 0).length;
    const total = () => scores.reduce((sum, input) => sum + Number(input.value || 0), 0);
    const update = () => {
      progress.textContent = `已作答 ${count()} / ${answers.length} 题`;
      totalOutput.textContent = `自评总分 ${total()} / ${root.dataset.esQuizMax || 100}`;
    };
    answers.forEach((answer) => answer.addEventListener('input', update));
    scores.forEach((input) => input.addEventListener('input', () => {
      const max = Number(input.max);
      const value = Math.min(max, Math.max(0, Math.round(Number(input.value) || 0)));
      input.value = String(value);
      update();
    }));
    root.querySelector('[data-es-quiz-submit]').addEventListener('click', () => {
      root.querySelectorAll('details').forEach((detail) => { detail.open = true; });
      progress.textContent = `自测完成：已作答 ${count()} / ${answers.length} 题`;
      totalOutput.textContent = `自评总分 ${total()} / ${root.dataset.esQuizMax || 100}（按参考要点自评）`;
    });
    update();
  };

  const initializers = { index: initIndex, storage: initStorage, segment: initSegment, shards: initShards, 'write-lifecycle': initWrite, 'query-fetch': initQueryFetch, bm25: initBm25, rrf: initRrf, 'version-order': initVersion, quiz: initQuiz };
  const boot = () => document.querySelectorAll('[data-es-widget]').forEach((root) => {
    if (root.dataset.esReady) return;
    root.dataset.esReady = 'true';
    initializers[root.dataset.esWidget]?.(root);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
