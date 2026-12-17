(() => {
  const createCells = (values, options = {}) => {
    const { start = -1, end = -1, secondary = [], written = [], isNew = false } = options;
    return values.map((value, index) => {
      const classes = ['go-array__cell'];
      if (index >= start && index < end) classes.push('is-slice');
      if (secondary.includes(index)) classes.push('is-slice-secondary');
      if (written.includes(index)) classes.push('is-written');
      if (isNew) classes.push('is-new');
      return `<span class="${classes.join(' ')}">${value}<small>${index}</small></span>`;
    }).join('');
  };

  const renderSliceLab = (root) => {
    const mode = root.dataset.mode || 'shared';
    const appended = root.dataset.appended === 'true';
    const original = [10, 20, 30, 40];
    const b = [20, 30];
    const aAfter = original.slice();
    const bAfter = b.slice();
    let status = '尚未 append：b 从 a[1] 开始，当前 len=2。';
    let capText = `cap(b) = ${mode === 'shared' ? 3 : 2}`;

    if (appended && mode === 'shared') {
      aAfter[3] = 100;
      bAfter.push(100);
      status = 'len(b) < cap(b)：append 复用原数组，a[3] 和 b[2] 指向同一格。';
      capText = 'cap(b) = 3';
    } else if (appended) {
      bAfter.push(100);
      status = 'len(b) = cap(b)：append 改用新数组，原来的 a 不变。';
      capText = 'cap(b) ≥ 3（具体容量由 Runtime 决定）';
    }

    root.querySelector('[data-go-array="a"]').innerHTML = createCells(
      aAfter,
      { start: 1, end: mode === 'shared' && appended ? 4 : 3, written: mode === 'shared' && appended ? [3] : [] }
    );
    root.querySelector('[data-go-array="b"]').innerHTML = createCells(
      bAfter,
      { start: 0, end: 2, isNew: mode === 'capped' && appended, written: appended ? [2] : [] }
    );
    root.querySelector('[data-go-a-caption]').textContent = `a · len=4 · cap=4${mode === 'shared' && appended ? ' · index 3 被写入' : ''}`;
    root.querySelector('[data-go-b-caption]').textContent = `b · len=${bAfter.length} · ${capText}`;
    root.querySelector('[data-go-slice-status]').textContent = status;

    root.querySelectorAll('[data-go-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.goMode === mode));
    });
    root.querySelectorAll('[data-go-action="append"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(appended));
    });
  };

  const renderSliceTrace = (root) => {
    const step = Number(root.dataset.step || 0);
    const original = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    if (step >= 1) original[8] = 100;
    if (step >= 3) original[4] = 20;
    const migrated = [4, 5, 6, 7, 100, 200];
    const steps = [
      ['建立 s1 与 s2', 's1=a[2:5]，len=3、cap=8；s2=s1[2:6:7]，len=4、cap=5。两者仍指向 A。'],
      ['append(s2, 100)', '新长度 5 没有超过 cap=5。100 写入 A[8]；此时 s2 与 s1 仍共享数组。'],
      ['append(s2, 200)', '新长度 6 超过 cap=5。Runtime 分配新数组并复制 s2 的 5 个元素，再追加 200。'],
      ['s1[2] = 20', 's1 仍指向 A，所以修改 A[4]。s2 已经分离，仍保留自己那份 4。'],
    ];
    const shared = step < 2;
    const aArray = root.querySelector('[data-go-trace-array="a"]');
    const bArray = root.querySelector('[data-go-trace-array="b"]');
    aArray.innerHTML = createCells(original, {
      start: 2,
      end: 5,
      secondary: shared ? (step === 1 ? [4, 5, 6, 7, 8] : [4, 5, 6, 7]) : [],
      written: [ ...(step >= 1 ? [8] : []), ...(step >= 3 ? [4] : []) ],
    });
    bArray.innerHTML = createCells(shared ? original.slice(4, step >= 1 ? 9 : 8) : migrated, {
      start: 0,
      end: shared ? (step >= 1 ? 5 : 4) : 0,
      isNew: !shared,
      written: shared && step >= 1 ? [4] : [],
    });

    root.querySelector('[data-go-trace-title]').textContent = `${step + 1} / ${steps.length} · ${steps[step][0]}`;
    root.querySelector('[data-go-trace-explanation]').textContent = steps[step][1];
    root.querySelector('[data-go-trace-a-caption]').textContent = `数组 A · ${step >= 1 ? 'A[8]=100' : '原始数据'}${step >= 3 ? '，A[4]=20' : ''}`;
    root.querySelector('[data-go-trace-b-caption]').textContent = shared
      ? `s2 视图 · 共享 A[4:${step >= 1 ? 9 : 8}]`
      : 's2 的新底层数组 · cap 至少为 6，实际值由 Runtime 决定';
    root.querySelector('[data-go-trace-state]').innerHTML = [
      `<div class="go-slice-trace__state-item"><span>s1</span><code>[2 3 ${step >= 3 ? '20' : '4'}] · len 3 · cap 8</code></div>`,
      `<div class="go-slice-trace__state-item"><span>s2</span><code>${shared ? (step >= 1 ? '[4 5 6 7 100]' : '[4 5 6 7]') : '[4 5 6 7 100 200]'}</code></div>`,
      `<div class="go-slice-trace__state-item"><span>底层数组</span><code>${shared ? '共享 A' : 'A 与 s2 已分离'}</code></div>`,
    ].join('');
    root.querySelector('[data-go-trace-prev]').disabled = step === 0;
    root.querySelector('[data-go-trace-next]').disabled = step === steps.length - 1;
    root.querySelectorAll('[data-go-trace-step]').forEach((button) => {
      button.setAttribute('aria-current', Number(button.dataset.goTraceStep) === step ? 'step' : 'false');
    });
  };

  const renderScheduler = (root) => {
    const mode = root.dataset.mode || 'concurrent';
    root.querySelectorAll('[data-go-scheduler-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.goSchedulerMode === mode));
    });
    root.querySelector('[data-go-scheduler-status]').textContent = mode === 'concurrent'
      ? '并发强调多个任务都能推进；示意为 G1、G2 在同一个执行通道上分时运行。'
      : '并行强调同一时刻有多个任务运行；这里示意两个 P 分别承载 G，并由 M 执行。';
  };

  const renderSwiss = (root) => {
    const step = Number(root.dataset.step || 0);
    const slots = [
      ['cherry', '12'], ['banana', '42'], ['orange', '05'], ['grape', '42'],
      ['—', 'Empty'], ['plum', '71'], ['—', 'Empty'], ['pear', '19'],
    ];
    root.querySelector('[data-go-swiss-slots]').innerHTML = slots.map(([key, hash], index) => {
      let state = '';
      if (step === 1 && hash === '42') state = 'go-map__slot--candidate';
      if (step === 2 && hash === '42') state = key === 'grape' ? 'go-map__slot--match' : 'go-map__slot--miss';
      return `<div class="go-map__slot ${state} ${key === '—' ? 'go-map__slot--empty' : ''}">${key}<small>${hash === 'Empty' ? hash : `H2 ${hash}`}</small></div>`;
    }).join('');
    root.querySelector('[data-go-swiss-status]').textContent = [
      '目标 Key：grape；先读取其 H2 指纹，再并行筛选 Group 中的控制字节。',
      'H2=42 筛出 banana 与 grape 两个候选。H2 只做快速过滤，不证明 Key 相等。',
      '完整比较后，banana 被排除，grape 命中。短指纹减少完整 Key 比较次数。',
    ][step];
    root.querySelector('[data-go-swiss-next]').disabled = step >= 2;
    root.querySelector('[data-go-swiss-reset]').disabled = step === 0;
    root.querySelector('[data-go-swiss-next]').textContent = step === 0 ? '批量匹配 H2' : '精确比较 Key';
  };

  const renderGrowth = (root) => {
    const kind = root.dataset.kind || 'double';
    const cases = {
      double: {
        bucket: '8（B=3）', count: '53', overflow: '2', factor: '6.625',
        result: '双倍扩容：元素数量超过装载因子阈值，B 增至 4，主桶数从 8 变为 16。',
      },
      same: {
        bucket: '8（B=3）', count: '24', overflow: '8', factor: '3.000',
        result: '等量扩容：元素数量没有超过装载因子，但溢出桶达到阈值；B 保持 3，整理桶与元素布局。',
      },
      none: {
        bucket: '8（B=3）', count: '20', overflow: '2', factor: '2.500',
        result: '不扩容：装载因子和溢出桶数量都未达到触发条件。',
      },
    };
    const item = cases[kind];
    root.querySelector('[data-go-growth-buckets]').textContent = item.bucket;
    root.querySelector('[data-go-growth-count]').textContent = item.count;
    root.querySelector('[data-go-growth-overflow]').textContent = item.overflow;
    root.querySelector('[data-go-growth-factor]').textContent = item.factor;
    const result = root.querySelector('[data-go-growth-result]');
    result.textContent = item.result;
    result.dataset.kind = kind === 'same' ? 'same' : kind === 'none' ? 'none' : 'double';
    root.querySelectorAll('[data-go-growth-case]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.goGrowthCase === kind));
    });
  };

  const renderEvacuation = (root) => {
    const step = Number(root.dataset.step || 0);
    const oldBucket = (index) => `<span class="go-evacuation__bucket ${index < step ? 'is-done' : index === step && step < 4 ? 'is-current' : ''}">旧 B${index}${index < step ? ' · 已迁移' : ''}</span>`;
    const newBucket = (index) => {
      const oldIndex = index < 4 ? index : index - 4;
      const moved = oldIndex < step;
      const current = oldIndex === step && step < 4;
      const state = moved ? 'is-done' : current ? 'is-current' : '';
      return `<span class="go-evacuation__bucket ${state}">新 B${index}${moved || current ? ' · 可能目标' : ''}</span>`;
    };
    root.querySelector('[data-go-evac-old]').innerHTML = [0, 1, 2, 3].map(oldBucket).join('');
    root.querySelector('[data-go-evac-new]').innerHTML = [0, 1, 2, 3, 4, 5, 6, 7].map(newBucket).join('');
    root.querySelector('[data-go-evac-status]').textContent = [
      '先建立新桶数组并保留旧数组；此时还没有旧桶完成迁移。',
      '旧 B0 的元素根据新增哈希位分流到新 B0 或新 B4。',
      '后续操作继续推进旧 B1，它可能分流到新 B1 或新 B5。',
      '继续迁移旧 B2；旧、新数组会在一段时间内并存。',
      '旧 B0～B3 全部迁移完成。顺序仅为教学示意，并非 Runtime 固定的推进次序。',
    ][step];
    root.querySelector('[data-go-evac-prev]').disabled = step === 0;
    root.querySelector('[data-go-evac-next]').disabled = step === 4;
  };
  const initialize = () => {
    document.querySelectorAll('[data-go-slice]').forEach(renderSliceLab);
    document.querySelectorAll('[data-go-slice-trace]').forEach(renderSliceTrace);
    document.querySelectorAll('[data-go-scheduler]').forEach(renderScheduler);
    document.querySelectorAll('[data-go-swiss]').forEach(renderSwiss);
    document.querySelectorAll('[data-go-growth]').forEach(renderGrowth);
    document.querySelectorAll('[data-go-evacuation]').forEach(renderEvacuation);

    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;

      const slice = button.closest('[data-go-slice]');
      if (slice) {
        if (button.dataset.goMode) {
          slice.dataset.mode = button.dataset.goMode;
          slice.dataset.appended = 'false';
        }
        if (button.dataset.goAction === 'append') slice.dataset.appended = 'true';
        if (button.dataset.goAction === 'reset') slice.dataset.appended = 'false';
        renderSliceLab(slice);
      }

      const trace = button.closest('[data-go-slice-trace]');
      if (trace) {
        let step = Number(trace.dataset.step || 0);
        if (button.dataset.goTraceStep !== undefined) step = Number(button.dataset.goTraceStep);
        if (button.dataset.goTraceAction === 'prev') step -= 1;
        if (button.dataset.goTraceAction === 'next') step += 1;
        trace.dataset.step = String(Math.max(0, Math.min(3, step)));
        renderSliceTrace(trace);
      }

      const scheduler = button.closest('[data-go-scheduler]');
      if (scheduler && button.dataset.goSchedulerMode) {
        scheduler.dataset.mode = button.dataset.goSchedulerMode;
        renderScheduler(scheduler);
      }

      const swiss = button.closest('[data-go-swiss]');
      if (swiss) {
        let step = Number(swiss.dataset.step || 0);
        if (button.dataset.goSwissAction === 'next') step += 1;
        if (button.dataset.goSwissAction === 'reset') step = 0;
        swiss.dataset.step = String(Math.max(0, Math.min(2, step)));
        renderSwiss(swiss);
      }

      const growth = button.closest('[data-go-growth]');
      if (growth && button.dataset.goGrowthCase) {
        growth.dataset.kind = button.dataset.goGrowthCase;
        renderGrowth(growth);
      }

      const evacuation = button.closest('[data-go-evacuation]');
      if (evacuation) {
        let step = Number(evacuation.dataset.step || 0);
        if (button.dataset.goEvacAction === 'prev') step -= 1;
        if (button.dataset.goEvacAction === 'next') step += 1;
        evacuation.dataset.step = String(Math.max(0, Math.min(4, step)));
        renderEvacuation(evacuation);
      }
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();

/* Supplementary Go chapter diagrams: channel, sync, scheduler, memory and GC. */
(() => {
  const one = (root, selector) => root.querySelector(selector);
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const timeline = (el, items, index) => {
    if (!el) return;
    el.innerHTML = items.map((item, i) => `<div class="go-step-lab__step ${i === index ? 'is-active' : ''} ${i < index ? 'is-complete' : ''}"><span>${i + 1}</span><strong>${item[0]}</strong><small>${item[1]}</small></div>`).join('');
  };
  const status = (root, selector, message) => { const node = one(root, selector); if (node) node.textContent = message; };

  const channelState = (mode) => ({ mode, sender: false, receiver: false, buffer: mode === 'close' ? [10, 20] : [], waiting: [], next: 1, closed: false, result: '—', counts: { a: 0, b: 0, default: 0 }, parked: false, winner: '' });
  function renderChannelDetail(root) {
    const mode = root.dataset.goChannelDetail;
    const state = root._channelDetail || (root._channelDetail = channelState(mode));
    if (mode === 'unbuffered') {
      [['sender', state.sender], ['receiver', state.receiver]].forEach(([name, active]) => {
        const node = one(root, `[data-go-unbuffered-node="${name}"]`);
        node.classList.toggle('is-active', active);
        node.querySelector('span').textContent = active ? (state.sender && state.receiver ? '通信完成' : '已到达，等待对端') : '尚未开始';
      });
      status(root, '[data-go-unbuffered-status]', state.sender && state.receiver ? '发送与接收已经会合；无缓冲 Channel 的这次通信完成。' : state.sender || state.receiver ? '先到的一方停在等待状态，另一方到达后才能完成通信。' : '无缓冲 Channel 没有保存数据的槽位。');
    } else if (mode === 'buffered') {
      one(root, '[data-go-buffer-count]').textContent = state.buffer.length;
      one(root, '[data-go-buffer-waiting]').textContent = state.waiting.length;
      one(root, '[data-go-buffer-slots]').innerHTML = Array.from({ length: 3 }, (_, i) => `<li class="go-step-lab__slot ${state.buffer[i] !== undefined ? 'has-value' : ''}"><strong>${state.buffer[i] ?? '·'}</strong><small>slot ${i}</small></li>`).join('');
      status(root, '[data-go-buffer-status]', state.waiting.length ? `缓冲区已满；${state.waiting.length} 个发送者等待。接收一个值后，队首发送值会进入空出的槽位。` : state.buffer.length === 3 ? '缓冲区已满；下一次发送会阻塞，直到接收腾出空间。' : `缓冲区有 ${state.buffer.length}/3 个值；发送可先入队，不必与接收者同时运行。`);
    } else if (mode === 'close') {
      one(root, '[data-go-close-closed]').textContent = String(state.closed);
      one(root, '[data-go-close-values]').textContent = state.buffer.length ? state.buffer.join(', ') : '空';
      one(root, '[data-go-close-result]').textContent = state.result;
      root.dataset.closed = String(state.closed);
      status(root, '[data-go-close-status]', state.message || 'Channel 已创建，容量 3，缓冲区中有两个值。');
    } else if (mode === 'select-ready') {
      one(root, '[data-go-select-a]').textContent = state.counts.a;
      one(root, '[data-go-select-b]').textContent = state.counts.b;
      one(root, '[data-go-select-default]').textContent = state.counts.default;
      status(root, '[data-go-select-ready-status]', state.message || 'A、B 当前都可执行；有 default 时它不会优先于已就绪的 case。');
    } else {
      [['a', 'chA.recvq'], ['g', 'Gselect'], ['b', 'chB.sendq']].forEach(([key]) => {
        const node = one(root, `[data-go-select-node="${key}"]`);
        node.classList.toggle('is-active', state.parked || state.winner === key);
        node.querySelector('span').textContent = state.winner ? (state.winner === key ? '本次获胜并唤醒' : '清理未获胜等待') : state.parked ? '登记等待记录' : key === 'g' ? '运行中' : '没有登记';
      });
      status(root, '[data-go-select-wakeup-status]', state.winner ? `case ${state.winner.toUpperCase()} 就绪，G 被唤醒；另一边的等待记录需要清理。` : state.parked ? 'G 已挂起，两个 Channel 都登记了等待记录。' : '阻塞 select 会在相关 Channel 上登记等待记录。');
    }
  }

  const mutexScenarios = {
    normal: [
      ['G1 解锁', '锁状态变为可竞争，唤醒一个等待者 G2。'],
      ['G2 被唤醒', 'G2 需要重新参与调度和锁竞争。'],
      ['G4 插队成功', '新到达者可能先取得锁；这是可能时序，不是保证。'],
      ['G2 继续等待', '持续竞争失败的等待者可能推动 Mutex 转入饥饿模式。'],
    ],
    starvation: [
      ['等待超过阈值', 'G2 等待时间过长，Mutex 进入饥饿模式。'],
      ['G1 解锁', '解锁方将锁直接移交给队首等待者。'],
      ['G2 获得所有权', '新到达的 G4 不再插到 G2 前面。'],
      ['队列逐步清空', '等待者完成后，Mutex 可回到正常模式。'],
    ],
  };
  const deleteSteps = [
    ['有效条目', 'read 中 A → entryA → 100；dirty 尚未创建。'],
    ['Delete(A)', '逻辑删除：entryA.p 被置为 nil，read 的索引项可以暂时保留。'],
    ['重建 dirty', '扫描 read 时发现 nil，将 A 标为 expunged，并排除在 dirty 外。'],
    ['Store(A, 999)', '获取锁，把 expunged 恢复为 nil，并把 entryA 加回 dirty。'],
    ['写入新值', 'entryA.p 指向 999；A 重新成为有效条目。'],
  ];
  const trieSteps = [
    ['根节点', '取哈希首个十六进制位 2；目标分支非空。'],
    ['第二层', '再取下一位 F，沿着该子指针继续。'],
    ['候选 entry', '到达候选键 B；Hash 路径只定位候选，不代表 Key 已相等。'],
    ['完整 Key 比较', '比较完整 Key；相等则命中，不等则返回未找到或继续碰撞链。'],
  ];
  const trieInsertSteps = [
    '还没有 Key；根节点的 16 个子指针都为空。',
    '插入 A（2A15…）：哈希首位是 2，放在根节点的第 2 个分支。',
    '插入 B（2F31…）：首位也为 2；第二位 A 与 F 不同，因此只在该分支下新增内部节点。',
    '插入 C（71B2…）：首位是 7，直接挂到根节点第 7 个分支。',
  ];
  const allocStages = [
    ['mcache', '当前 P 的缓存中查找相应 Size Class 的可用 span。'],
    ['mcentral', '本地没有可用 span 时，向对应类别的中心缓存补充。'],
    ['mheap', '中心缓存也没有时，由堆管理器准备所需页并切分 span。'],
    ['操作系统', '堆页不足时才进一步向操作系统申请内存。'],
  ];
  const gcCycle = [
    ['Sweep Termination', '短暂 STW：完成上一轮清扫并准备新一轮标记。'],
    ['Concurrent Mark', '并发扫描 Roots 和对象引用；Mutator 继续运行，写屏障协助维持正确性。'],
    ['Mark Termination', '短暂 STW：结束标记并完成必要的标记收尾。'],
    ['Concurrent Sweep', '并发清扫未标记对象占用的 span，使空间可供后续分配复用。'],
  ];
  const gcMarkSteps = [
    ['Roots → Root', '从根集合发现 Root，将它标灰，等待扫描其引用。'],
    ['扫描 Root', '发现 A：A 由白转灰；Root 扫描完成后转黑。'],
    ['扫描 A', '发现 B、C：两者由白转灰；A 转黑。'],
    ['扫描 B', '发现 D：D 转灰；B 转黑。'],
    ['扫描 C', '没有新的白色对象；C 转黑。'],
    ['扫描 D', '没有新的白色对象；D 转黑。'],
    ['标记结束', 'E 仍为白色，且从 Root 不可达，因此是回收候选。'],
  ];
  const gcObjects = (root, colors, edges, step, total) => {
    const host = one(root, '[data-go-gc-mark-nodes], [data-go-gc-hiding-nodes]');
    if (!host) return;
    host.innerHTML = Object.keys(colors).map((name) => `<span class="go-step-lab__gc-node is-${colors[name] || 'white'}">${name}<small>${colors[name] || 'white'}</small></span>`).join('');
    host.dataset.edges = edges;
    host.dataset.step = `${step}/${total}`;
    const edgeLabel = one(root, '[data-go-gc-mark-edges]');
    if (edgeLabel) edgeLabel.textContent = edges;
  };
  function renderExtras(root) {
    const channel = root.dataset.goChannelDetail;
    if (channel) { renderChannelDetail(root); return; }
    const sync = root.dataset.goSyncDetail;
    if (sync === 'cas') {
      const s = root._cas || (root._cas = { value: 0, g1: '待执行', g2: '待执行' });
      one(root, '[data-go-cas-state]').textContent = s.value;
      one(root, '[data-go-cas-g1]').textContent = s.g1;
      one(root, '[data-go-cas-g2]').textContent = s.g2;
      status(root, '[data-go-cas-status]', s.message || 'CAS 只有在当前值仍等于期望值时才会写入新值。');
    } else if (sync === 'mutex') {
      const s = root._mutexDetail || (root._mutexDetail = { mode: 'normal', step: 0 });
      const steps = mutexScenarios[s.mode];
      timeline(one(root, '[data-go-mutex-detail-timeline]'), steps, s.step);
      status(root, '[data-go-mutex-detail-status]', `${s.mode === 'normal' ? '正常模式' : '饥饿模式'}：${steps[s.step][1]}`);
    } else if (sync === 'promotion') {
      const s = root._promotion || (root._promotion = { misses: 0, promoted: false });
      one(root, '[data-go-promotion-read]').textContent = s.promoted ? 'A · B · C' : 'A · B';
      one(root, '[data-go-promotion-dirty]').textContent = s.promoted ? '已晋升并清空' : 'A · B · C';
      one(root, '[data-go-promotion-misses]').textContent = `${s.misses} / 3`;
      one(root, '[data-go-promotion-amended]').textContent = String(!s.promoted);
      status(root, '[data-go-promotion-status]', s.message || 'C 只在 dirty 中；访问它需要走慢路径并计入 misses。');
    } else if (sync === 'delete') {
      const s = root._delete || (root._delete = { step: 0 });
      timeline(one(root, '[data-go-delete-timeline]'), deleteSteps, s.step);
      status(root, '[data-go-delete-status]', deleteSteps[s.step][1]);
    } else if (sync === 'trie') {
      const s = root._trie || (root._trie = { step: 0 });
      const path = one(root, '[data-go-trie-path]');
      path.innerHTML = trieSteps.slice(0, s.step + 1).map((item, i) => `<span class="go-step-lab__card ${i === s.step ? 'is-active' : 'is-complete'}"><strong>${i === 0 ? '2' : i === 1 ? 'F' : item[0]}</strong><span>${item[1]}</span></span>`).join('<b class="go-step-lab__arrow">→</b>');
      status(root, '[data-go-trie-status]', `目标哈希前缀 2F31…：${trieSteps[s.step][1]}`);
    } else if (sync === 'trie-insert') {
      const s = root._trieInsert || (root._trieInsert = { step: 0 });
      const view = one(root, '[data-go-trie-insert-view]');
      if (s.step === 0) view.innerHTML = '<div class="go-step-lab__trie-root"><strong>Root</strong><span>16 个子指针均为空</span></div>';
      else if (s.step === 1) view.innerHTML = '<div class="go-step-lab__trie-root"><strong>Root</strong><span>分支 2 ↓</span></div><div class="go-step-lab__trie-node"><strong>A</strong><span>hash = 2A15…</span></div>';
      else view.innerHTML = `<div class="go-step-lab__trie-branch"><div class="go-step-lab__trie-root"><strong>Root</strong><span>2 ↓${s.step >= 3 ? '　　7 ↓' : ''}</span></div><div class="go-step-lab__trie-node"><strong>内部节点（取下一位）</strong><span>A → slot A　｜　B → slot F</span><div class="go-step-lab__trie-leaves"><span>slot A · Key A<small>2A15…</small></span><span>slot F · Key B<small>2F31…</small></span></div></div>${s.step >= 3 ? '<div class="go-step-lab__trie-node"><strong>Key C</strong><span>hash = 71B2…</span></div>' : ''}</div>`;
      status(root, '[data-go-trie-insert-status]', trieInsertSteps[s.step]);
    }
    if (root.hasAttribute('data-go-interface-compare')) {
      const left = one(root, '[data-go-iface-left]'), right = one(root, '[data-go-iface-right]');
      const detail = { nil: ['nil', true, 'nil'], typednil: ['*Product', true, 'nil pointer'], int1: ['int', true, '1'], int2: ['int', true, '2'], str1: ['string', true, '1'], slice1: ['[]int', false, '[1 2]'], slice2: ['[]int', false, '[1 2]'] };
      const a = detail[left.value], b = detail[right.value];
      const result = a[0] !== b[0] ? 'false：动态类型不同' : !a[1] ? 'panic：动态类型 []int 不可比较' : `${a[2] === b[2]}`;
      status(root, '[data-go-iface-compare-status]', root._ifaceResult || `比较结果：${result}`);
    }
    if (root.hasAttribute('data-go-gmp-queue')) renderGmpQueue(root);
    if (root.hasAttribute('data-go-memory-allocator')) renderAllocator(root);
    if (root.hasAttribute('data-go-memory-profile')) renderProfile(root);
    if (root.hasAttribute('data-go-gc-mark')) renderGcMark(root);
    if (root.hasAttribute('data-go-gc-hiding')) renderGcHiding(root);
    if (root.hasAttribute('data-go-gc-cycle')) renderGcCycle(root);
    if (root.hasAttribute('data-go-gc-tuning')) renderGcTuning(root);
  }
  function renderGmpQueue(root) {
    const s = root._gmpQueue || (root._gmpQueue = { mode: 'procs', procs: 2, stolen: 0 });
    all(root, '[data-go-gmp-queue-view]').forEach((view) => { view.hidden = view.dataset.goGmpQueueView !== s.mode; });
    all(root, '[data-go-gmp-queue-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goGmpQueueMode === s.mode)));
    const input = one(root, '[data-go-gmp-procs]');
    if (input) {
      input.value = s.procs;
      one(root, '[data-go-gmp-procs-value]').textContent = s.procs;
      one(root, '[data-go-gmp-running]').textContent = Math.min(12, s.procs);
      one(root, '[data-go-gmp-queued]').textContent = 12 - Math.min(12, s.procs);
      one(root, '[data-go-gmp-proc-tiles]').innerHTML = Array.from({ length: 12 }, (_, i) => `<span class="go-step-lab__tile ${i < s.procs ? 'is-active' : ''}">G${i + 1}<small>${i < s.procs ? `P${i}` : '等待'}</small></span>`).join('');
    }
    const donor = one(root, '[data-go-steal-donor]'), thief = one(root, '[data-go-steal-thief]');
    if (donor) { const remaining = 8 - s.stolen; donor.textContent = remaining ? Array.from({ length: remaining }, (_, i) => `G${i + 1 + s.stolen}`).join(' · ') : '空'; thief.textContent = s.stolen ? Array.from({ length: s.stolen }, (_, i) => `G${i + 1}`).join(' · ') : '空'; }
    status(root, '[data-go-steal-status]', s.stolen ? `P1 窃取了 ${s.stolen} 个可运行 G。正在执行的 G 不会被这种队列操作抢走。` : 'P1 空闲时，可从 P0 的可运行队列取走一部分 G；它不会抢占正在执行的 G。');
  }
  function renderAllocator(root) {
    const s = root._alloc || (root._alloc = { size: 35, step: 0 });
    const large = s.size > 32768, cls = s.size <= 24 ? 24 : s.size <= 48 ? 48 : s.size <= 64 ? 64 : 32768;
    one(root, '[data-go-alloc-request]').textContent = `${s.size} B`;
    one(root, '[data-go-alloc-route]').textContent = large ? '大对象路径' : '小对象';
    one(root, '[data-go-alloc-class]').textContent = large ? '不走小对象 Size Class' : `${cls} B class`;
    const steps = large ? [['mheap', '大对象直接按所需页数向 mheap 请求 span。'], ['操作系统', '若堆中没有足够空闲页，Runtime 再向操作系统申请。']] : allocStages;
    s.step = Math.min(s.step, steps.length - 1);
    timeline(one(root, '[data-go-alloc-timeline]'), steps, s.step);
    status(root, '[data-go-alloc-status]', steps[s.step][1]);
  }
  function renderProfile(root) {
    const mode = root._profileMode || 'inuse';
    const rows = mode === 'inuse' ? [['QuoteCache.Store', 780, 'MB'], ['Catalog.loadHeader', 400, 'MB'], ['其他', 65, 'MB'], ['Search.buildResults', 35, 'MB'], ['encoding/json.Marshal', 20, 'MB']] : [['encoding/json.Marshal · 累计分配', 12, 'GB']];
    one(root, '[data-go-profile-chart]').innerHTML = rows.map(([name, value, unit]) => `<div class="go-step-lab__bar-row"><strong>${name}</strong><div><i style="--go-bar:${mode === 'inuse' ? `${Math.max(5, value / 8)}%` : '100%'}"></i></div><span>${value} ${unit}</span></div>`).join('');
    status(root, '[data-go-profile-status]', mode === 'inuse' ? '当前保留：QuoteCache.Store 780 MB、Catalog.loadHeader 400 MB 优先检查引用与缓存边界。' : '累计分配：encoding/json.Marshal 为 12 GB；当前仅保留 20 MB。高累计分配不等于 12 GB 泄漏。');
    all(root, '[data-go-profile-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goProfileMode === mode)));
  }
  function renderGcMark(root) {
    const s = root._gcMark || (root._gcMark = { step: 0 });
    const colorsByStep = [
      { Root: 'gray', A: 'white', B: 'white', C: 'white', D: 'white', E: 'white' },
      { Root: 'black', A: 'gray', B: 'white', C: 'white', D: 'white', E: 'white' },
      { Root: 'black', A: 'black', B: 'gray', C: 'gray', D: 'white', E: 'white' },
      { Root: 'black', A: 'black', B: 'black', C: 'gray', D: 'gray', E: 'white' },
      { Root: 'black', A: 'black', B: 'black', C: 'black', D: 'gray', E: 'white' },
      { Root: 'black', A: 'black', B: 'black', C: 'black', D: 'black', E: 'white' },
      { Root: 'black', A: 'black', B: 'black', C: 'black', D: 'black', E: 'white' },
    ];
    s.step = Math.min(s.step, gcMarkSteps.length - 1);
    const colors = colorsByStep[s.step];
    gcObjects(root, colors, 'Root→A · A→B,C · B→D', s.step, 6);
    one(root, '[data-go-gc-mark-step]').textContent = `${s.step} / 6`;
    one(root, '[data-go-gc-gray]').textContent = Object.keys(colors).filter((key) => colors[key] === 'gray').join(', ') || '无';
    one(root, '[data-go-gc-mark-result]').textContent = s.step === 6 ? 'E 为回收候选' : '进行中';
    status(root, '[data-go-gc-mark-status]', gcMarkSteps[s.step][1]);
  }
  function renderGcHiding(root) {
    const s = root._gcHiding || (root._gcHiding = { step: 0, mode: 'none' });
    const protect = s.mode === 'barrier';
    const colors = {Root:'black', C:'black', A:s.step >= 2 ? 'black' : 'gray',
      B:protect && s.step ? (s.step === 3 ? 'black' : 'gray') : 'white'};
    const edges = ['Root→C→A→B','Root→C→A→B，C→B','Root→C→A，C→B','Root→C→A，C→B'][s.step];
    gcObjects(root, colors, edges, s.step, 3);
    one(root, '[data-go-gc-hiding-step]').textContent = s.step + ' / 3';
    one(root, '[data-go-gc-hiding-edges]').textContent = edges;
    all(root, '[data-go-gc-hiding-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.goGcHidingMode === s.mode)));
    status(root, '[data-go-gc-hiding-status]', [
      'C 已扫完，A 等待扫描，沿 A 还能找到 B。',
      protect ? '新增 C 到 B 的引用时，图中把 B 加入待扫描队列。' : 'C 新增了到 B 的引用。沿 A 仍能找到 B。',
      '删除 A 到 B 的引用再扫描 A。现在扫描 A 已经找不到 B。',
      protect ? '扫完 B，仍在使用的对象都标记到了。' : 'B 仍是白色，可从 C 还能找到它。漏标了。'
    ][s.step]);
  }
  function renderGcCycle(root) {
    const s = root._gcCycle || (root._gcCycle = { step: 0 });
    timeline(one(root, '[data-go-gc-cycle-timeline]'), gcCycle, s.step);
    status(root, '[data-go-gc-cycle-status]', `${gcCycle[s.step][0]}：${gcCycle[s.step][1]}`);
  }
  function renderGcTuning(root) {
    const s = root._gcTune || (root._gcTune = { value: '100' });
    const data = { '50': ['180 次', '420 MB', '185 ms'], '100': ['95 次', '580 MB', '125 ms'], '200': ['48 次', '870 MB', '105 ms'] }[s.value];
    one(root, '[data-go-gc-freq]').textContent = data[0];
    one(root, '[data-go-gc-rss]').textContent = data[1];
    one(root, '[data-go-gc-p99]').textContent = data[2];
    all(root, 'button[data-go-gc-tuning]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goGcTuning === s.value)));
    status(root, '[data-go-gc-tuning-status]', `GOGC=${s.value}：对照右侧延迟和峰值内存，哪一组能放进 768 MB 的容器？`);
  }

  function initialize() {
    const roots = [...document.querySelectorAll('[data-go-channel-detail], [data-go-sync-detail], [data-go-interface-compare], [data-go-gmp-queue], [data-go-memory-allocator], [data-go-memory-profile], figure[data-go-gc-mark], figure[data-go-gc-hiding], figure[data-go-gc-cycle], figure[data-go-gc-tuning]')];
    roots.forEach(renderExtras);
    document.addEventListener('input', (event) => {
      const input = event.target.closest('[data-go-gmp-procs]');
      if (!input) return;
      const root = input.closest('[data-go-gmp-queue]');
      root._gmpQueue.procs = Number(input.value);
      renderGmpQueue(root);
    });
    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const channel = button.closest('[data-go-channel-detail]');
      if (channel) {
        const s = channel._channelDetail;
        const action = button.dataset.goUnbuffered || button.dataset.goBufferAction || button.dataset.goCloseAction || button.dataset.goSelectReady || button.dataset.goSelectWakeup;
        if (!action) return;
        if (button.dataset.goUnbuffered) {
          if (action === 'reset') channel._channelDetail = channelState('unbuffered');
          else if (action === 'send') s.sender = true;
          else s.receiver = true;
        } else if (button.dataset.goBufferAction) {
          if (action === 'reset') channel._channelDetail = channelState('buffered');
          else if (action === 'send') { if (s.buffer.length < 3) s.buffer.push(s.next++); else s.waiting.push(s.next++); }
          else if (s.buffer.length) { s.buffer.shift(); if (s.waiting.length) s.buffer.push(s.waiting.shift()); }
        } else if (button.dataset.goCloseAction) {
          if (action === 'reset') channel._channelDetail = channelState('close');
          else if (action === 'close') { if (s.closed) s.message = 'panic 示意：close of closed channel。'; else { s.closed = true; s.message = '已关闭；缓冲区中的 10、20 仍可依次读出。'; } }
          else if (action === 'receive') { if (s.buffer.length) { s.result = `(${s.buffer.shift()}, true)`; s.message = '缓冲值仍在；收到真实数据，ok=true。'; } else if (s.closed) { s.result = '(0, false)'; s.message = '缓冲已耗尽；关闭后的接收返回零值和 ok=false。'; } else { s.result = '阻塞'; s.message = '缓冲区为空且未关闭，接收会等待。'; } }
          else if (s.closed) s.message = 'panic 示意：send on closed channel。';
          else if (s.buffer.length < 3) { s.buffer.push(99); s.message = '发送 99 成功进入缓冲区。'; }
          else s.message = '缓冲区已满；发送会阻塞。';
        } else if (button.dataset.goSelectReady) {
          if (action === 'reset') channel._channelDetail = channelState('select-ready');
          else { const picked = Math.random() < 0.5 ? 'a' : 'b'; s.counts[picked] += 1; s.message = `本次随机选择 case ${picked.toUpperCase()}。多个分支就绪时，不保证按固定顺序轮询。`; }
        } else {
          if (action === 'reset') channel._channelDetail = channelState('select-wakeup');
          else if (action === 'park') { s.parked = true; s.winner = ''; }
          else if (s.parked) { s.winner = action; s.parked = false; }
          else s.message = '先登记并挂起 select，再让一个 Channel 分支就绪。';
        }
        renderChannelDetail(channel); return;
      }
      const sync = button.closest('[data-go-sync-detail]');
      if (sync) {
        const mode = sync.dataset.goSyncDetail;
        if (mode === 'cas') {
          const s = sync._cas;
          const action = button.dataset.goCasRace;
          if (action === 'reset') sync._cas = { value: 0, g1: '待执行', g2: '待执行' };
          else { const actor = action.toUpperCase(); if (s.value === 0) { s.value = action === 'g1' ? 1 : 2; s[action] = '成功'; } else s[action] = '失败（旧值已变化）'; s.message = `${actor} 的 CAS${s[action].startsWith('成功') ? ' 成功写入 ' + s.value : ' 失败：state 已不再是期望值 0'}。`; }
        } else if (mode === 'mutex') {
          const s = sync._mutexDetail;
          if (button.dataset.goMutexDetailMode) { s.mode = button.dataset.goMutexDetailMode; s.step = 0; }
          if (button.dataset.goMutexDetail === 'reset') s.step = 0;
          if (button.dataset.goMutexDetail === 'next') s.step = Math.min(mutexScenarios[s.mode].length - 1, s.step + 1);
        } else if (mode === 'promotion') {
          const s = sync._promotion, action = button.dataset.goPromotion;
          if (action === 'reset') sync._promotion = { misses: 0, promoted: false };
          else if (!s.promoted && action !== 'A') { s.misses += 1; if (s.misses >= 3) { s.promoted = true; s.message = 'misses 达到 len(dirty)=3：dirty 被发布为新的 read，dirty 清空，misses 归零。'; s.misses = 0; } else s.message = `Load("${action}") 走 dirty 慢路径；即使没找到 Z，也累计一次 miss。`; }
          else if (action === 'A') s.message = 'Load("A") 命中 read，不增加 misses。';
          else s.message = '已完成晋升；本演示重置后可观察下一轮。';
        } else if (mode === 'delete') {
          const s = sync._delete;
          s.step = button.dataset.goDeleteStep === 'reset' ? 0 : Math.min(deleteSteps.length - 1, s.step + 1);
        } else if (mode === 'trie') {
          const s = sync._trie;
          s.step = button.dataset.goTrie === 'reset' ? 0 : Math.min(trieSteps.length - 1, s.step + 1);
        } else if (mode === 'trie-insert') {
          const s = sync._trieInsert;
          s.step = button.dataset.goTrieInsert === 'reset' ? 0 : Math.min(trieInsertSteps.length - 1, s.step + 1);
        }
        renderExtras(sync); return;
      }
      const iface = button.closest('[data-go-interface-compare]');
      if (iface && button.hasAttribute('data-go-iface-compare')) {
        const values = { nil: ['nil', true, 'nil'], typednil: ['*Product', true, 'nil pointer'], int1: ['int', true, '1'], int2: ['int', true, '2'], str1: ['string', true, '1'], slice1: ['[]int', false, '[1 2]'], slice2: ['[]int', false, '[1 2]'] };
        const a = values[one(iface, '[data-go-iface-left]').value], b = values[one(iface, '[data-go-iface-right]').value];
        iface._ifaceResult = `比较结果：${a[0] !== b[0] ? 'false（动态类型不同）' : !a[1] ? 'panic（动态类型 []int 不可比较）' : String(a[2] === b[2])}`;
        renderExtras(iface); iface._ifaceResult = ''; return;
      }
      const gmp = button.closest('[data-go-gmp-queue]');
      if (gmp) { const s = gmp._gmpQueue; if (button.dataset.goGmpQueueMode) s.mode = button.dataset.goGmpQueueMode; if (button.dataset.goSteal === 'reset') s.stolen = 0; if (button.dataset.goSteal === 'step') s.stolen = s.stolen ? 0 : 4; renderGmpQueue(gmp); return; }
      const alloc = button.closest('[data-go-memory-allocator]');
      if (alloc) { const s = alloc._alloc; if (button.dataset.goAllocSize) { s.size = Number(button.dataset.goAllocSize); s.step = 0; } if (button.dataset.goAllocAction === 'reset') s.step = 0; if (button.dataset.goAllocAction === 'next') s.step += 1; renderAllocator(alloc); return; }
      const profile = button.closest('[data-go-memory-profile]');
      if (profile && button.dataset.goProfileMode) { profile._profileMode = button.dataset.goProfileMode; renderProfile(profile); return; }
      const mark = button.closest('figure[data-go-gc-mark]');
      if (mark) { const s = mark._gcMark; s.step = button.dataset.goGcMark === 'reset' ? 0 : Math.min(6, s.step + 1); renderGcMark(mark); return; }
      const hiding = button.closest('figure[data-go-gc-hiding]');
      if (hiding) { const s = hiding._gcHiding; if (button.dataset.goGcHidingMode) { s.mode = button.dataset.goGcHidingMode; s.step = 0; } else if (button.dataset.goGcHiding === 'reset') s.step = 0; else s.step = Math.min(3, s.step + 1); renderGcHiding(hiding); return; }
      const cycle = button.closest('figure[data-go-gc-cycle]');
      if (cycle) { const s = cycle._gcCycle; s.step = button.dataset.goGcCycle === 'reset' ? 0 : (s.step + 1) % gcCycle.length; renderGcCycle(cycle); return; }
      const tune = button.closest('figure[data-go-gc-tuning]');
      if (tune && button.dataset.goGcTuning) { tune._gcTune.value = button.dataset.goGcTuning; renderGcTuning(tune); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true }); else initialize();
})();

/* Chapter 6–8: compact interactive explainers */
(() => {
  const ctxNodes = [
    { id: 'c', name: 'Jerry', role: null },
    { id: 'b', name: null, role: 'admin' },
    { id: 'a', name: 'Tom', role: null },
    { id: 'root', name: null, role: null },
  ];

  function renderContextChain(root) {
    const start = root.querySelector('[data-go-ctx-start]').value;
    const key = root.querySelector('[data-go-ctx-key]').value;
    const ids = ctxNodes.map((node) => node.id);
    const result = root.querySelector('[data-go-ctx-result]');
    const status = root.querySelector('[data-go-ctx-status]');
    const current = Number(root.dataset.step || -1);
    root.querySelectorAll('[data-go-ctx-node]').forEach((node) => node.classList.remove('is-current', 'is-found', 'is-checked'));

    if (current < 0) {
      result.textContent = '尚未查询';
      status.textContent = '选择起点与键，再开始查找。';
      root.querySelector('[data-go-ctx-action="next"]').disabled = true;
      return;
    }

    const pathStart = ids.indexOf(start);
    let foundAt = -1;
    const cursor = Math.min(pathStart + current, ctxNodes.length - 1);
    for (let i = pathStart; i <= cursor; i += 1) {
      if (ctxNodes[i][key] !== null && ctxNodes[i][key] !== undefined) { foundAt = i; break; }
    }
    for (let i = pathStart; i < cursor; i += 1) root.querySelector('[data-go-ctx-node="' + ids[i] + '"]').classList.add('is-checked');
    const cursorNode = root.querySelector('[data-go-ctx-node="' + ids[cursor] + '"]');
    if (foundAt >= 0) {
      root.querySelector('[data-go-ctx-node="' + ids[foundAt] + '"]').classList.add('is-found');
      result.textContent = ctxNodes[foundAt][key];
      status.textContent = '在 ' + ids[foundAt] + ' 首次找到 ' + key + '，停止向上查找。';
      root.querySelector('[data-go-ctx-action="next"]').disabled = true;
    } else {
      cursorNode.classList.add('is-current');
      result.textContent = '查找中…';
      status.textContent = ids[cursor] + ' 没有 ' + key + '，下一步继续访问 parent。';
      root.querySelector('[data-go-ctx-action="next"]').disabled = cursor === ctxNodes.length - 1;
      if (cursor === ctxNodes.length - 1) {
        result.textContent = '<nil>';
        status.textContent = '已经到达根 Context，仍未找到 ' + key + '，结果为 nil。';
      }
    }
  }

  const cancelSteps = {
    deadlock: {
      events: [['主协程', '调用 wg.Wait()，等待计数归零'], ['Worker', '等待 ctx.Done() 关闭'], ['主协程', '卡在 Wait，走不到 cancel()'], ['结果', '双方互等，任务无法推进']],
      status: '先 Wait 会造成循环等待：主协程等 Worker，Worker 又等主协程发取消信号。',
    },
    ordered: {
      events: [['主协程', '调用 cancel()，关闭 Done'], ['Worker', '收到通知并开始清理'], ['Worker', 'defer wg.Done()，任务计数归零'], ['主协程', 'wg.Wait() 返回后释放资源']],
      status: '先通知、后等待。Wait 返回才表示 Worker 的清理逻辑也完成了。',
    },
    notify: {
      events: [['主协程', '调用 cancel()，立即返回'], ['Worker', '等待调度并读到 Done'], ['Worker', '停止 ticker、刷日志等收尾'], ['主协程', 'Wait 确认任务真正退出']],
      status: 'cancel 只广播取消，不等待 goroutine 退出；需要安全收尾时仍要 Wait。',
    },
  };

  function renderCancel(root) {
    const mode = cancelSteps[root.dataset.mode] ? root.dataset.mode : 'deadlock';
    root.querySelector('[data-go-ctx-cancel-timeline]').innerHTML = cancelSteps[mode].events.map(([title, detail], index) =>
      '<div class="go-context-cancel__event ' + (mode === 'deadlock' && index > 1 ? 'is-blocked' : mode !== 'deadlock' && index < 3 ? 'is-good' : '') + '"><strong>' + title + '</strong><span>' + detail + '</span></div>').join('');
    root.querySelector('[data-go-ctx-cancel-status]').textContent = cancelSteps[mode].status;
    root.querySelectorAll('[data-go-ctx-cancel-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goCtxCancelMode === mode)));
  }

  const interfaceCases = {
    nil: { type: '无', typeNote: '没有装入任何具体类型。', value: '无', valueNote: '没有要返回的错误。', status: '直接 return nil，调用方得到 err == nil。' },
    empty: { type: 'int', typeNote: 'any 没有要求实现的方法。', value: '100', valueNote: '这里放进去的是一个整数。', status: 'var a any = 100，断言 a.(int) 可以取到 100。' },
    method: { type: 'Alipay', typeNote: 'Alipay 实现了 Payment 要求的方法。', value: 'Alipay{}', valueNote: '实际执行支付的对象。', status: 'var p Payment = Alipay{}，通过接口调用时会执行 Alipay 对应的方法。' },
    'typed-nil': { type: '*PaymentError', typeNote: '类型信息仍然存在。', value: 'nil pointer', valueNote: '这根指针没有指向任何对象。', status: '将空的 *PaymentError 作为 error 返回，调用方得到 err != nil。' },
  };

  function renderInterface(root) {
    const item = interfaceCases[root.dataset.case] || interfaceCases['typed-nil'];
    root.querySelector('[data-go-iface-slot-a]').textContent = item.type;
    root.querySelector('[data-go-iface-slot-a-note]').textContent = item.typeNote;
    root.querySelector('[data-go-iface-slot-b]').textContent = item.value;
    root.querySelector('[data-go-iface-slot-b-note]').textContent = item.valueNote;
    root.querySelector('[data-go-iface-status]').textContent = item.status;
    root.querySelectorAll('[data-go-iface-case]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goIfaceCase === root.dataset.case)));
  }

  function renderReflection(root) {
    const canSet = root.dataset.mode === 'pointer';
    root.querySelector('[data-go-reflect-value]').textContent = root.dataset.value;
    root.querySelector('[data-go-reflect-can-set]').textContent = 'CanSet = ' + canSet;
    root.querySelector('[data-go-reflect-addressable]').textContent = canSet ? '可寻址：从 &x.Elem() 得到' : '不可寻址：只拿到了传入值';
    root.querySelector('[data-go-reflect-set]').disabled = !canSet || root.querySelector('[data-go-reflect-input]').value === '';
    root.querySelector('[data-go-reflect-status]').textContent = canSet
      ? 'ValueOf(&x).Elem() 指向原变量，CanSet 为 true；确认类型匹配后可以 SetInt。'
      : 'ValueOf(x) 得到的反射值不能设置原变量；请改为传入 &x 并调用 Elem()。';
  }

  function initializeChapter678() {
    document.querySelectorAll('[data-go-context-chain]').forEach(renderContextChain);
    document.querySelectorAll('[data-go-context-cancel]').forEach(renderCancel);
    document.querySelectorAll('[data-go-interface-model]').forEach(renderInterface);
    document.querySelectorAll('[data-go-reflection-lab]').forEach(renderReflection);

    document.addEventListener('change', (event) => {
      const root = event.target.closest('[data-go-context-chain]');
      if (root && (event.target.matches('[data-go-ctx-start]') || event.target.matches('[data-go-ctx-key]'))) {
        root.dataset.step = '-1';
        renderContextChain(root);
      }
    });
    document.addEventListener('input', (event) => {
      const root = event.target.closest('[data-go-reflection-lab]');
      if (root && event.target.matches('[data-go-reflect-input]')) root.querySelector('[data-go-reflect-set]').disabled = root.dataset.mode !== 'pointer' || event.target.value === '';
    });
    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const chain = button.closest('[data-go-context-chain]');
      if (chain && button.dataset.goCtxAction) {
        if (button.dataset.goCtxAction === 'reset') chain.dataset.step = '-1';
        else if (button.dataset.goCtxAction === 'find') chain.dataset.step = '0';
        else if (button.dataset.goCtxAction === 'next') chain.dataset.step = String(Number(chain.dataset.step || 0) + 1);
        renderContextChain(chain);
      }
      const cancel = button.closest('[data-go-context-cancel]');
      if (cancel && button.dataset.goCtxCancelMode) { cancel.dataset.mode = button.dataset.goCtxCancelMode; renderCancel(cancel); }
      const iface = button.closest('[data-go-interface-model]');
      if (iface && button.dataset.goIfaceCase) { iface.dataset.case = button.dataset.goIfaceCase; renderInterface(iface); }
      const reflect = button.closest('[data-go-reflection-lab]');
      if (reflect && button.dataset.goReflectMode) { reflect.dataset.mode = button.dataset.goReflectMode; renderReflection(reflect); }
      if (reflect && button.hasAttribute('data-go-reflect-set')) {
        const input = reflect.querySelector('[data-go-reflect-input]');
        if (input.value !== '' && reflect.dataset.mode === 'pointer') reflect.dataset.value = String(Number(input.value));
        renderReflection(reflect);
      }
      if (reflect && button.hasAttribute('data-go-reflect-reset')) { reflect.dataset.value = '100'; renderReflection(reflect); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeChapter678, { once: true });
  else initializeChapter678();
})();

/* Chapter 4, 5 and 9: Channel, Sync and GMP explainers */
(() => {
  function makeChannelState(mode) {
    const buffered = mode !== 'unbuffered';
    return {
      mode: buffered ? 'buffered' : 'unbuffered',
      slots: buffered ? [10, 20, null, null] : [],
      count: buffered ? 2 : 0,
      sendx: buffered ? 2 : 0,
      recvx: 0,
      nextValue: buffered ? 30 : 10,
      sendq: [],
      recvWaiters: 0,
      closed: false,
      status: buffered
        ? '初始缓冲区已有 10、20；下一次发送会写入 slot 2。'
        : '无缓冲 Channel 没有暂存空间；发送和接收必须会合。',
    };
  }

  function renderChannel(root) {
    const state = root._goChannelState || (root._goChannelState = makeChannelState(root.dataset.mode));
    const buffered = state.mode === 'buffered';
    root.querySelectorAll('[data-go-channel-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.goChannelMode === state.mode));
    });
    root.querySelector('[data-go-channel-count]').textContent = String(state.count);
    root.querySelector('[data-go-channel-sendx]').textContent = String(state.sendx);
    root.querySelector('[data-go-channel-recvx]').textContent = String(state.recvx);
    root.querySelector('[data-go-channel-closed]').textContent = state.closed ? 'closed' : 'open';
    root.querySelector('[data-go-channel-buffer-title]').textContent = buffered ? 'hchan.buf · 环形缓冲区' : '无缓冲 · 等待会合';
    root.querySelector('[data-go-channel-cap]').textContent = buffered ? '容量 4' : '容量 0';
    const slots = root.querySelector('[data-go-channel-slots]');
    slots.hidden = !buffered;
    slots.innerHTML = buffered ? state.slots.map((value, index) => {
      const classes = ['go-channel-lab__slot'];
      if (index === state.sendx) classes.push('is-send-index');
      if (index === state.recvx && state.count > 0) classes.push('is-recv-index');
      if (value !== null) classes.push('has-value');
      return `<li class="${classes.join(' ')}"><strong>${value === null ? '—' : value}</strong><small>slot ${index}</small></li>`;
    }).join('') : '';
    root.querySelector('[data-go-channel-sendq]').textContent = state.sendq.length
      ? state.sendq.map((value, index) => `G${index + 1} · ${value}`).join('  →  ')
      : '空';
    root.querySelector('[data-go-channel-recvq]').textContent = state.recvWaiters
      ? `${state.recvWaiters} 个 Goroutine 等待接收`
      : '空';
    root.querySelector('[data-go-channel-status]').textContent = state.status;
    root.dataset.closed = String(state.closed);
  }

  function channelSend(state) {
    if (state.closed) {
      state.status = 'panic: send on closed channel。发送已关闭的 Channel 会触发 panic。';
      return;
    }
    const value = state.nextValue;
    state.nextValue += 10;
    if (state.mode === 'unbuffered') {
      if (state.recvWaiters > 0) {
        state.recvWaiters -= 1;
        state.status = `发送 ${value} 与一个等待接收者直接会合；数据不经过缓冲区。`;
      } else {
        state.sendq.push(value);
        state.status = `没有接收者，发送者携带 ${value} 进入 sendq 并等待。`;
      }
      return;
    }
    if (state.count === 0 && state.recvWaiters > 0) {
      state.recvWaiters -= 1;
      state.status = `缓冲区为空且 recvq 有等待者；${value} 直接交给接收者。`;
      return;
    }
    if (state.count < state.slots.length) {
      state.slots[state.sendx] = value;
      state.sendx = (state.sendx + 1) % state.slots.length;
      state.count += 1;
      state.status = `发送 ${value} 写入 slot ${(state.sendx + state.slots.length - 1) % state.slots.length}；sendx 前进。`;
      return;
    }
    state.sendq.push(value);
    state.status = `缓冲区已满，发送者携带 ${value} 进入 sendq 等待；qcount 仍为 ${state.count}。`;
  }

  function channelReceive(state) {
    if (state.mode === 'unbuffered') {
      if (state.sendq.length > 0 && !state.closed) {
        const value = state.sendq.shift();
        state.status = `接收者与 sendq 中的 ${value} 直接交接；发送者随后被唤醒。`;
      } else if (state.closed) {
        state.status = '接收结果为零值，ok=false；Channel 已关闭且没有缓冲数据。';
      } else {
        state.recvWaiters += 1;
        state.status = '没有发送者，接收者进入 recvq 等待。下一次发送会与它会合。';
      }
      return;
    }
    if (state.count > 0) {
      const index = state.recvx;
      const value = state.slots[index];
      state.slots[index] = null;
      state.recvx = (state.recvx + 1) % state.slots.length;
      state.count -= 1;
      if (state.sendq.length > 0 && !state.closed) {
        const waitingValue = state.sendq.shift();
        const writeIndex = state.sendx;
        state.slots[writeIndex] = waitingValue;
        state.sendx = (state.sendx + 1) % state.slots.length;
        state.count += 1;
        state.status = `接收 ${value} 后，把等待发送者的 ${waitingValue} 放入腾出的 slot ${writeIndex}，并唤醒发送者。`;
      } else {
        state.status = `从 slot ${index} 接收 ${value}；recvx 前进，qcount 减 1。`;
      }
      return;
    }
    if (state.closed) {
      state.status = '接收结果为零值，ok=false；关闭不会清空缓冲区，但缓冲区已经排空。';
      return;
    }
    state.recvWaiters += 1;
    state.status = '缓冲区为空，接收者进入 recvq 等待。下一次发送可以直接交接。';
  }

  function closeChannel(state) {
    if (state.closed) {
      state.status = 'panic: close of closed channel。重复关闭会触发 panic。';
      return;
    }
    const senders = state.sendq.length;
    const receivers = state.recvWaiters;
    state.closed = true;
    state.sendq = [];
    state.recvWaiters = 0;
    if (senders > 0) {
      state.status = `Channel 已关闭：${senders} 个等待发送者会因发送到已关闭 Channel 而 panic；缓冲区中的值仍可接收。`;
    } else if (receivers > 0 && state.count === 0) {
      state.status = `Channel 已关闭：唤醒 ${receivers} 个等待接收者，它们会读到零值和 ok=false。`;
    } else {
      state.status = 'Channel 已关闭；已有缓冲数据保留，后续接收会先排空再返回零值。';
    }
  }

  const mutexSteps = {
    normal: [
      ['锁空闲', 'G1、G2 尚未进入临界区；互斥锁当前无人持有。'],
      ['G1 获锁', 'G1 成功 Lock 并进入临界区；G2 竞争失败，进入等待。'],
      ['G1 解锁', 'G1 Unlock 后唤醒等待者。正常模式下，G2 与新到的 G3 仍可能竞争锁。'],
      ['G3 可能先获锁', '正常模式不承诺严格 FIFO；被唤醒的 G2 可能再次等待。'],
    ],
    starvation: [
      ['等待队列形成', 'G1 持锁，G2 在队列中等待；持续等待会推动 Mutex 进入饥饿模式。'],
      ['直接移交', 'G1 Unlock 时把锁直接交给队首等待者 G2，减少新来者反复插队。'],
      ['G2 获锁', 'G2 获得锁后运行临界区；新到的 G3 不能抢走这次移交。'],
      ['返回正常模式', '等待队列清空或等待者等待时间不再过长时，Mutex 可回到正常模式。'],
    ],
  };

  function renderSync(root) {
    const state = root._goSyncState || (root._goSyncState = { mode: 'mutex', mutexMode: 'normal', mutexStep: 0, onceCalls: 0, onceRuns: 0, onceDone: false, wgCount: 0, wgWait: false, wgStatus: '先 Add(3)，再调用 Wait，最后逐个 Done。' });
    root.querySelectorAll('[data-go-sync-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goSyncMode === state.mode)));
    root.querySelectorAll('[data-go-sync-view]').forEach((view) => { view.hidden = view.dataset.goSyncView !== state.mode; });
    root.querySelectorAll('[data-go-sync-mutex-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goSyncMutexMode === state.mutexMode)));
    const steps = mutexSteps[state.mutexMode];
    root.querySelector('[data-go-sync-mutex-timeline]').innerHTML = steps.map(([title, detail], index) =>
      `<div class="go-sync-lab__step ${index === state.mutexStep ? 'is-active' : index < state.mutexStep ? 'is-complete' : ''}"><span>${index + 1}</span><strong>${title}</strong><small>${detail}</small></div>`
    ).join('');
    root.querySelector('[data-go-sync-mutex-status]').textContent = steps[state.mutexStep][1];
    root.querySelectorAll('[data-go-sync-mutex-action="next"]').forEach((button) => { button.disabled = state.mutexStep >= steps.length - 1; });
    root.querySelector('[data-go-sync-once-calls]').textContent = String(state.onceCalls);
    root.querySelector('[data-go-sync-once-runs]').textContent = String(state.onceRuns);
    root.querySelector('[data-go-sync-once-state]').textContent = state.onceDone ? 'done=true' : '未执行';
    root.querySelector('[data-go-sync-once-status]').textContent = state.onceCalls
      ? `累计 ${state.onceCalls} 次 Do 调用，初始化函数只执行了 ${state.onceRuns} 次。`
      : '还没有调用 Do。';
    root.querySelector('[data-go-sync-wg-count]').textContent = String(state.wgCount);
    root.querySelector('[data-go-sync-wg-state]').textContent = state.wgWait ? (state.wgCount === 0 ? 'Wait 已返回' : 'Goroutine 阻塞') : '未等待';
    root.querySelector('[data-go-sync-wg-tasks]').textContent = state.wgCount ? `${state.wgCount} 个未完成` : '无';
    root.querySelector('[data-go-sync-wg-status]').textContent = state.wgStatus;
  }

  function gmpMode(root, mode) {
    const data = {
      run: {
        labels: { g1: '运行中', g2: 'P0 本地队列', g3: '全局队列', g4: '等待网络 I/O', p0: '绑定 M0', p1: '空闲', m0: '执行 G1', m1: '空闲' },
        local: 'G2', global: 'G3', netpoll: 'G4 等待就绪',
        active: ['g1', 'p0', 'm0'], blocked: ['g4'],
        status: 'M 持有 P 才能执行 Go 代码；G 从 P 的本地队列、全局队列或其他 P 的队列中被调度。',
      },
      syscall: {
        labels: { g1: '阻塞在 syscall', g2: 'P0 本地队列', g3: '等待运行', g4: '等待网络 I/O', p0: '移交给 M1', p1: '空闲', m0: '阻塞在系统调用', m1: '接管 P0，执行 G2' },
        local: 'G3', global: '空', netpoll: 'G4 等待就绪',
        active: ['g2', 'p0', 'm1'], blocked: ['g1', 'm0', 'g4'],
        status: 'M0 阻塞在系统调用时，Runtime 可让 P0 与 M0 分离，再交给 M1 继续执行其他 G；系统调用返回后，G1 还要重新进入调度。',
      },
      netpoll: {
        labels: { g1: 'I/O 就绪，待调度', g2: 'M1 正在运行', g3: 'M0 正在运行', g4: '等待网络 I/O', p0: '绑定 M0', p1: '绑定 M1', m0: '执行 G3', m1: '执行 G2' },
        local: '空', global: 'G1 · 已就绪', netpoll: '收到就绪事件 → 唤醒 G1',
        active: ['g1', 'g2', 'g3', 'p0', 'p1', 'm0', 'm1'], blocked: ['g4'],
        status: '网络 I/O 等待通常由 Netpoll 管理，不必让一个 M 长时间阻塞在每个连接上；事件就绪后，等待的 G 被唤醒并重新参与调度。',
      },
    }[mode];
    root.dataset.mode = mode;
    root.querySelectorAll('[data-go-gmp-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.goGmpMode === mode)));
    root.querySelectorAll('[data-go-gmp-label]').forEach((node) => { node.textContent = data.labels[node.dataset.goGmpLabel]; });
    root.querySelector('[data-go-gmp-local]').textContent = data.local;
    root.querySelector('[data-go-gmp-global]').textContent = data.global;
    root.querySelector('[data-go-gmp-netpoll]').textContent = data.netpoll;
    root.querySelectorAll('[data-go-gmp-node]').forEach((node) => {
      node.classList.toggle('is-active', data.active.includes(node.dataset.goGmpNode));
      node.classList.toggle('is-blocked', data.blocked.includes(node.dataset.goGmpNode));
    });
    root.querySelector('[data-go-gmp-status]').textContent = data.status;
  }

  function initializeChapter459() {
    document.querySelectorAll('[data-go-channel-lab]').forEach(renderChannel);
    document.querySelectorAll('[data-go-sync-lab]').forEach(renderSync);
    document.querySelectorAll('[data-go-gmp-lab]').forEach((root) => gmpMode(root, root.dataset.mode || 'run'));
    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const channel = button.closest('[data-go-channel-lab]');
      if (channel) {
        let state = channel._goChannelState || (channel._goChannelState = makeChannelState(channel.dataset.mode));
        if (button.dataset.goChannelMode) {
          state = makeChannelState(button.dataset.goChannelMode);
          channel._goChannelState = state;
          channel.dataset.mode = state.mode;
        }
        if (button.dataset.goChannelAction === 'send') channelSend(state);
        if (button.dataset.goChannelAction === 'receive') channelReceive(state);
        if (button.dataset.goChannelAction === 'close') closeChannel(state);
        if (button.dataset.goChannelAction === 'reset') channel._goChannelState = makeChannelState(state.mode);
        renderChannel(channel);
      }
      const sync = button.closest('[data-go-sync-lab]');
      if (sync) {
        const state = sync._goSyncState || (sync._goSyncState = { mode: 'mutex', mutexMode: 'normal', mutexStep: 0, onceCalls: 0, onceRuns: 0, onceDone: false, wgCount: 0, wgWait: false, wgStatus: '先 Add(3)，再调用 Wait，最后逐个 Done。' });
        if (button.dataset.goSyncMode) state.mode = button.dataset.goSyncMode;
        if (button.dataset.goSyncMutexMode) { state.mutexMode = button.dataset.goSyncMutexMode; state.mutexStep = 0; }
        if (button.dataset.goSyncMutexAction === 'next') state.mutexStep = Math.min(mutexSteps[state.mutexMode].length - 1, state.mutexStep + 1);
        if (button.dataset.goSyncMutexAction === 'reset') state.mutexStep = 0;
        if (button.dataset.goSyncOnceAction === 'call') { state.onceCalls += 5; if (!state.onceDone) { state.onceRuns = 1; state.onceDone = true; } }
        if (button.dataset.goSyncOnceAction === 'reset') { state.onceCalls = 0; state.onceRuns = 0; state.onceDone = false; }
        if (button.dataset.goSyncWgAction === 'add') { state.wgCount += 3; state.wgStatus = `Add(3)：counter 变为 ${state.wgCount}。必须先登记任务，再启动或等待它们。`; }
        if (button.dataset.goSyncWgAction === 'wait') { state.wgWait = state.wgCount > 0; state.wgStatus = state.wgCount > 0 ? `Wait 阻塞；还剩 ${state.wgCount} 个任务未完成。` : 'counter 已为 0，Wait 立即返回。'; }
        if (button.dataset.goSyncWgAction === 'done') {
          if (state.wgCount === 0) state.wgStatus = '错误示意：counter 已为 0，额外 Done 会使计数变成负数并 panic。';
          else { state.wgCount -= 1; state.wgStatus = state.wgCount === 0 && state.wgWait ? '最后一次 Done 将 counter 减到 0，唤醒 Wait 中的 Goroutine。' : `Done() 等价于 Add(-1)：还剩 ${state.wgCount} 个任务。`; if (state.wgCount === 0) state.wgWait = false; }
        }
        if (button.dataset.goSyncWgAction === 'reset') { state.wgCount = 0; state.wgWait = false; state.wgStatus = '已重置；先 Add(3)，再调用 Wait，最后逐个 Done。'; }
        renderSync(sync);
      }
      const gmp = button.closest('[data-go-gmp-lab]');
      if (gmp && button.dataset.goGmpMode) gmpMode(gmp, button.dataset.goGmpMode);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeChapter459, { once: true });
  else initializeChapter459();
})();
