(() => {
  const fmt = (n) => Number(n).toLocaleString('en-US');

  document.querySelectorAll('[data-cdn-flow]').forEach((root) => {
    const modes = {
      miss: {
        originCount: '1 次',
        path: '从源站获取数据',
        edgeDesc: '边缘缓存未命中 → 发起回源',
        originDesc: '返回原始资源并写入边缘缓存',
        note: '首次请求时边缘节点没有缓存（Cache Miss），必须回源拉取资源；同时边缘节点会按缓存策略将资源保存下来，供后续用户复用。',
        edgeClass: 'is-miss',
        originClass: 'is-miss',
      },
      hit: {
        originCount: '0 次',
        path: '边缘节点直接命中返回',
        edgeDesc: '边缘缓存命中（Cache Hit）→ 直接返回',
        originDesc: '无需回源（零压力）',
        note: '再次请求时边缘节点已缓存且在 TTL 有效期内，直接返回给用户浏览器，完全不访问源站。',
        edgeClass: 'is-hit',
        originClass: 'is-idle',
      },
    };
    const render = (mode) => {
      const m = modes[mode] || modes.miss;
      root.querySelectorAll('[data-cdn-mode]').forEach((b) => b.classList.toggle('is-active', b.dataset.cdnMode === mode));
      root.querySelector('[data-cdn-origin-count]').textContent = m.originCount;
      root.querySelector('[data-cdn-path]').textContent = m.path;
      const edge = root.querySelector('[data-cdn-node="edge"]');
      const origin = root.querySelector('[data-cdn-node="origin"]');
      edge.className = 'cdn-node ' + m.edgeClass;
      origin.className = 'cdn-node ' + m.originClass;
      edge.querySelector('span').textContent = m.edgeDesc;
      origin.querySelector('span').textContent = m.originDesc;
      root.querySelector('[data-cdn-flow-note]').textContent = m.note;
    };
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cdn-mode]');
      if (btn) render(btn.dataset.cdnMode);
    });
    render('miss');
  });

  document.querySelectorAll('[data-cdn-hitrate]').forEach((root) => {
    const slider = root.querySelector('[data-cdn-slider]');
    let total = 1000000;
    const render = () => {
      const rate = Number(slider.value);
      const hit = Math.round((total * rate) / 100);
      const miss = total - hit;
      root.querySelector('[data-cdn-rate-val]').textContent = `${rate}%`;
      root.querySelector('[data-cdn-hit-num]').textContent = fmt(hit);
      root.querySelector('[data-cdn-miss-num]').textContent = fmt(miss);
      root.querySelector('[data-cdn-bar-hit]').style.width = `${rate}%`;
      root.querySelector('[data-cdn-bar-miss]').style.width = `${100 - rate}%`;
    };
    slider.addEventListener('input', render);
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cdn-total]');
      if (!btn) return;
      total = Number(btn.dataset.cdnTotal);
      root.querySelectorAll('[data-cdn-total]').forEach((b) => b.classList.toggle('is-active', b === btn));
      render();
    });
    render();
  });

  document.querySelectorAll('[data-cdn-feynman]').forEach((root) => {
    const checkKey = 'cdn-feynman-checks';
    const noteKey = 'cdn-feynman-answer';
    const checks = [...root.querySelectorAll('[data-cdn-q-check]')];
    const box = root.querySelector('[data-cdn-answer]');
    const scoreEl = root.querySelector('[data-cdn-score]');
    let savedChecks = [];
    try { savedChecks = JSON.parse(localStorage.getItem(checkKey) || '[]'); } catch (_) { savedChecks = []; }
    try { box.value = localStorage.getItem(noteKey) || ''; } catch (_) {}

    const update = () => {
      const score = checks.reduce((s, c) => s + (c.checked ? Number(c.dataset.points || 0) : 0), 0);
      scoreEl.textContent = `${score} / 100 分`;
      localStorage.setItem(checkKey, JSON.stringify(checks.map((c, i) => (c.checked ? i : -1)).filter((i) => i >= 0)));
    };
    checks.forEach((c, i) => {
      c.checked = savedChecks.includes(i);
      c.addEventListener('change', update);
    });
    box.addEventListener('input', () => {
      try { localStorage.setItem(noteKey, box.value); } catch (_) {}
    });
    root.querySelector('[data-cdn-copy]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const text = box.value.trim() || '（尚未填写费曼作答）';
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = '已复制作答';
        window.setTimeout(() => { btn.textContent = '复制我的作答'; }, 1600);
      } catch (_) { btn.textContent = '复制失败'; }
    });
    update();
  });
})();
