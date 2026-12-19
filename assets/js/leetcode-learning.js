(() => {
  const stackValues = [73, 74, 75, 71, 69, 72, 76, 73];
  const queueValues = [1, 3, -1, -3, 5, 3, 6, 7];
  const clone = (value) => JSON.parse(JSON.stringify(value));

  const buildStackTrace = () => {
    const steps = [{ stack: [], answers: Array(stackValues.length).fill(0), current: -1, operation: '初始化：栈为空，所有答案暂时为 0。' }];
    const stack = [];
    const answers = Array(stackValues.length).fill(0);
    const record = (current, operation) => steps.push({ stack: clone(stack), answers: [...answers], current, operation });

    stackValues.forEach((temperature, i) => {
      while (stack.length && stackValues[stack[stack.length - 1]] < temperature) {
        const previous = stack.pop();
        answers[previous] = i - previous;
        record(i, `当前温度 ${temperature} 高于下标 ${previous} 的 ${stackValues[previous]}：弹出下标 ${previous}，写入 ans[${previous}]=${i}-${previous}=${answers[previous]}。`);
      }
      stack.push(i);
      record(i, `将下标 ${i}（温度 ${temperature}）压入栈。`);
    });
    record(-1, `遍历结束。栈中剩余下标 ${stack.join('、')} 对应的温度没有遇到更高值，答案保持为 0。`);
    return steps;
  };

  const buildQueueTrace = () => {
    const steps = [{ queue: [], answers: [], current: -1, operation: '初始化空队列和空答案数组。' }];
    const queue = [];
    const answers = [];
    const record = (current, operation) => steps.push({ queue: [...queue], answers: [...answers], current, operation });
    const k = 3;

    queueValues.forEach((value, i) => {
      record(i, `读取下标 ${i} 的新元素 ${value}。`);
      while (queue.length && queue[0] <= i - k) {
        const expired = queue.shift();
        record(i, `队头下标 ${expired}（值 ${queueValues[expired]}）满足 ${expired} ≤ ${i}-${k}，已离开窗口，从队头删除。`);
      }
      while (queue.length && queueValues[queue[queue.length - 1]] <= value) {
        const dominated = queue.pop();
        record(i, `队尾下标 ${dominated}（值 ${queueValues[dominated]}）不大于新值 ${value}，从队尾删除。`);
      }
      queue.push(i);
      record(i, `将下标 ${i}（值 ${value}）加入队尾。`);
      if (i >= k - 1) {
        answers.push(queueValues[queue[0]]);
        record(i, `窗口 ${i - k + 1} 到 ${i} 已形成，队头下标 ${queue[0]} 对应最大值 ${queueValues[queue[0]]}，记录答案。`);
      }
    });
    return steps;
  };

  const traces = { stack: buildStackTrace(), queue: buildQueueTrace() };

  const addCell = (host, value, index, { current = false, queued = false, answer = false, solved = false } = {}) => {
    const cell = document.createElement('span');
    cell.className = 'lc-cell';
    if (current) cell.classList.add('is-current');
    if (queued) cell.classList.add('is-queued');
    if (answer) cell.classList.add('is-answer');
    if (solved) cell.classList.add('is-solved');
    const main = document.createElement('strong');
    main.textContent = String(value);
    cell.append(main);
    if (index !== null && index !== undefined) {
      const small = document.createElement('small');
      small.textContent = String(index);
      cell.append(small);
    }
    host.append(cell);
  };

  const renderTrace = (root) => {
    const kind = root.dataset.lcDemo;
    const values = kind === 'stack' ? stackValues : queueValues;
    const steps = traces[kind];
    const stepIndex = Math.max(0, Math.min(steps.length - 1, Number(root.dataset.step || 0)));
    root.dataset.step = String(stepIndex);
    const state = steps[stepIndex];
    const structure = kind === 'stack' ? state.stack : state.queue;
    const array = root.querySelector('[data-lc-array]');
    const structureHost = root.querySelector('[data-lc-structure]');
    const answersHost = root.querySelector('[data-lc-answers]');
    array.replaceChildren();
    structureHost.replaceChildren();
    answersHost.replaceChildren();

    values.forEach((value, i) => addCell(array, value, i, {
      current: i === state.current,
      queued: structure.includes(i),
      solved: kind === 'stack' && state.answers[i] > 0,
    }));
    structure.forEach((i) => addCell(structureHost, values[i], i, { queued: true, current: i === state.current }));
    if (!structure.length) {
      const empty = document.createElement('span');
      empty.className = 'lc-demo__empty';
      empty.textContent = kind === 'stack' ? '栈为空' : '队列为空';
      structureHost.append(empty);
    }
    if (!state.answers.length && kind === 'queue') {
      const empty = document.createElement('span');
      empty.className = 'lc-demo__empty';
      empty.textContent = '尚无完整窗口';
      answersHost.append(empty);
    } else {
      state.answers.forEach((answer, i) => addCell(answersHost, answer, kind === 'stack' ? i : null, { answer: true }));
      if (kind === 'stack') answersHost.querySelectorAll('.lc-cell').forEach((cell, i) => {
        cell.classList.toggle('is-pending', state.answers[i] === 0);
      });
    }

    root.querySelector('[data-lc-operation]').textContent = state.operation;
    root.querySelector('[data-lc-count]').textContent = `步骤 ${stepIndex} / ${steps.length - 1}`;
    root.querySelector('.lc-scrub').value = stepIndex;
    root.querySelector('[data-lc-action="prev"]').disabled = stepIndex === 0;
    root.querySelector('[data-lc-action="next"]').disabled = stepIndex === steps.length - 1;
  };

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    if (!copied) throw new Error('clipboard unavailable');
  };

  const updateProgress = (root) => {
    const tasks = [...root.querySelectorAll('[data-lc-task]')];
    const completed = tasks.filter((task) => task.checked);
    const score = completed.reduce((sum, task) => sum + Number(task.dataset.weight), 0);
    const count = completed.length;
    root.querySelector('[data-lc-score]').textContent = `${score}%`;
    root.querySelector('[data-lc-score-count]').textContent = `${count} / ${tasks.length} 题`;
    root.querySelector('[data-lc-meter]').style.width = `${score}%`;
    const bar = root.querySelector('[role="progressbar"]');
    bar.setAttribute('aria-valuenow', String(score));
    const target = Number(root.dataset.lcTarget || 75);
    root.querySelector('[data-lc-progress-caption]').textContent = score >= target
      ? `已完成 ${count} / ${tasks.length} 题 · 当前掌握度达到建议推进标准。`
      : `已完成 ${count} / ${tasks.length} 题 · 进度仅保存在当前浏览器。`;
  };

  document.querySelectorAll('[data-lc-demo]').forEach((root) => {
    root.dataset.step = '0';
    const slider = root.querySelector('.lc-scrub');
    slider.max = traces[root.dataset.lcDemo].length - 1;
    slider.addEventListener('input', () => {
      root.dataset.step = slider.value;
      renderTrace(root);
    });
    renderTrace(root);
    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-lc-action]');
      if (!button) return;
      const max = traces[root.dataset.lcDemo].length - 1;
      const step = Number(root.dataset.step || 0);
      if (button.dataset.lcAction === 'next') root.dataset.step = String(Math.min(max, step + 1));
      if (button.dataset.lcAction === 'prev') root.dataset.step = String(Math.max(0, step - 1));
      if (button.dataset.lcAction === 'reset') root.dataset.step = '0';
      renderTrace(root);
    });
  });

  document.querySelectorAll('[data-lc-progress]').forEach((root) => {
    const key = root.dataset.lcProgress;
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) { saved = []; }
    root.querySelectorAll('[data-lc-task]').forEach((task) => {
      task.checked = saved.includes(task.value);
      task.addEventListener('change', () => {
        const checked = [...root.querySelectorAll('[data-lc-task]:checked')].map((item) => item.value);
        localStorage.setItem(key, JSON.stringify(checked));
        updateProgress(root);
      });
    });
    root.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-lc-copy-progress]');
      if (!button) return;
      const tasks = [...root.querySelectorAll('[data-lc-task]')];
      const completed = tasks.filter((task) => task.checked);
      const score = completed.reduce((sum, task) => sum + Number(task.dataset.weight), 0);
      const lines = [`${root.querySelector('h3').textContent}：${score}%（${completed.length}/${tasks.length}）`, ...tasks.map((task) => `${task.checked ? '✓' : '□'} ${task.value}（${task.dataset.weight}分）`)];
      try {
        await copyText(lines.join('\n'));
        button.textContent = '已复制';
        window.setTimeout(() => { button.textContent = '复制学习进度'; }, 1600);
      } catch (_) { button.textContent = '复制失败'; }
    });
    updateProgress(root);
  });

  document.querySelectorAll('[data-lc-quiz]').forEach((root) => {
    const kind = root.dataset.lcQuiz || 'queue';
    const key = `leetcode-${kind}-feynman-check`;
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) { saved = []; }
    const items = [...root.querySelectorAll('[data-lc-quiz-item]')];
    const update = () => {
      root.querySelector('[data-lc-quiz-count]').textContent = String(items.filter((item) => item.checked).length);
      localStorage.setItem(key, JSON.stringify(items.map((item, i) => item.checked ? i : -1).filter((i) => i >= 0)));
    };
    items.forEach((item, i) => {
      item.checked = saved.includes(i);
      item.addEventListener('change', update);
    });
    update();
  });

  document.querySelectorAll('[data-lc-copy-card]').forEach((button) => {
    button.addEventListener('click', async () => {
      const body = button.closest('[data-lc-cheat]').querySelector('.lc-cheat__body');
      try {
        await copyText(body.innerText.trim());
        button.textContent = '已复制';
        window.setTimeout(() => { button.textContent = '复制速记卡'; }, 1600);
      } catch (_) { button.textContent = '复制失败'; }
    });
  });

  /* Unified Recursion & Binary Tree Interactive Traces */
  const traceConfigs = {
    factorial: {
      eyebrow: '调用栈递与归 · 可交互演示',
      title: 'factorial(3) 调用栈演化',
      mode: 'stack',
      stackLabel: '调用栈（自底向上）',
      resultLabel: '阶段与返回值',
      steps: [
        { frames: [{ label: 'factorial(3)', note: '等待 factorial(2)', state: 'top' }], pills: [{ text: '阶段：递（向下调用）' }, { text: '尚无返回值' }], op: '调用 factorial(3)，需要先计算 factorial(2)，当前调用帧暂停并压栈。' },
        { frames: [{ label: 'factorial(3)', note: '等待 2!' }, { label: 'factorial(2)', note: '等待 factorial(1)', state: 'top' }], pills: [{ text: '阶段：递' }, { text: '栈深：2' }], op: '调用 factorial(2)，继续等待 factorial(1)，压入新栈帧。' },
        { frames: [{ label: 'factorial(3)', note: '等待 2!' }, { label: 'factorial(2)', note: '等待 1!' }, { label: 'factorial(1)', note: '等待 factorial(0)', state: 'top' }], pills: [{ text: '阶段：递' }, { text: '栈深：3' }], op: '调用 factorial(1)，继续等待 factorial(0)，压入新栈帧。' },
        { frames: [{ label: 'factorial(3)', note: '等待 2!' }, { label: 'factorial(2)', note: '等待 1!' }, { label: 'factorial(1)', note: '等待 0!' }, { label: 'factorial(0)', note: '命中终止条件 → 1', state: 'ret' }], pills: [{ text: '触发基准条件', ok: true }, { text: 'return 1', ok: true }], op: '到达 factorial(0)，直接返回 1，开始进入「归」的逐层返回阶段。' },
        { frames: [{ label: 'factorial(3)', note: '等待 2!' }, { label: 'factorial(2)', note: '等待 1!' }, { label: 'factorial(1)', note: '1 × 1 = 1', state: 'ret' }], pills: [{ text: '阶段：归' }, { text: 'return 1', ok: true }], op: 'factorial(0) 出栈；factorial(1) 恢复执行，计算 1 × 1 = 1 并返回。' },
        { frames: [{ label: 'factorial(3)', note: '等待 2!' }, { label: 'factorial(2)', note: '2 × 1 = 2', state: 'ret' }], pills: [{ text: '阶段：归' }, { text: 'return 2', ok: true }], op: 'factorial(1) 出栈；factorial(2) 恢复执行，计算 2 × 1 = 2 并返回。' },
        { frames: [{ label: 'factorial(3)', note: '3 × 2 = 6', state: 'ret' }], pills: [{ text: '阶段：归' }, { text: 'return 6', ok: true }], op: 'factorial(2) 出栈；factorial(3) 恢复执行，计算 3 × 2 = 6 并返回。' },
        { frames: [], pills: [{ text: '调用栈已清空', ok: true }, { text: '最终结果 = 6', ok: true }], op: '调用全部结束，得到最终结果 6。' },
      ],
    },
    maxdepth: {
      eyebrow: '自底向上递归 · 可交互演示',
      title: '104. 二叉树的最大深度（后序返回）',
      mode: 'tree',
      viewBox: '0 0 360 220',
      nodes: [
        { id: '3', val: '3', x: 180, y: 36 },
        { id: '9', val: '9', x: 100, y: 108 },
        { id: '20', val: '20', x: 260, y: 108 },
        { id: '15', val: '15', x: 210, y: 180 },
        { id: '7', val: '7', x: 310, y: 180 },
      ],
      edges: [['3', '9'], ['3', '20'], ['20', '15'], ['20', '7']],
      stackLabel: '当前调用栈',
      resultLabel: '已返回高度',
      steps: [
        { active: ['3'], done: [], badges: {}, stack: ['dfs(3)'], pills: [{ text: '等待左子树 dfs(9)' }], op: '进入根节点 3，先递归计算左子树 dfs(9)。' },
        { active: ['9'], done: [], badges: { '9': 'l=0, r=0 → 1' }, stack: ['dfs(3)', 'dfs(9)'], pills: [{ text: 'dfs(9) 返回 1', ok: true }], op: '进入叶子节点 9：左右空孩子都返回 0，max(0, 0) + 1 = 1，返回给根节点 3。' },
        { active: ['3', '20'], done: ['9'], badges: { '9': '1' }, stack: ['dfs(3) [l=1]', 'dfs(20)'], pills: [{ text: '节点 3 记住 left=1' }], op: '根节点 3 保存局部变量 left = 1，继续递归右子树 dfs(20)。' },
        { active: ['15'], done: ['9'], badges: { '9': '1', '15': '→ 1' }, stack: ['dfs(3) [l=1]', 'dfs(20)', 'dfs(15)'], pills: [{ text: 'dfs(15) 返回 1', ok: true }], op: '进入 20 的左孩子 15：叶子节点返回 1。' },
        { active: ['7'], done: ['9', '15'], badges: { '9': '1', '15': '1', '7': '→ 1' }, stack: ['dfs(3) [l=1]', 'dfs(20) [l=1]', 'dfs(7)'], pills: [{ text: 'dfs(7) 返回 1', ok: true }], op: '20 记住 left = 1，进入右孩子 7：叶子节点返回 1。' },
        { active: ['20'], done: ['9', '15', '7'], badges: { '9': '1', '15': '1', '7': '1', '20': '→ 2' }, stack: ['dfs(3) [l=1]', 'dfs(20) [l=1, r=1]'], pills: [{ text: 'dfs(20) 返回 2', ok: true }], op: '节点 20 拿到 left = 1、right = 1，返回 max(1, 1) + 1 = 2。' },
        { active: ['3'], done: ['9', '15', '7', '20'], badges: { '9': '1', '15': '1', '7': '1', '20': '2', '3': '→ 3' }, stack: ['dfs(3) [l=1, r=2]'], pills: [{ text: '最终最大深度 = 3', ok: true }], op: '根节点 3 汇总 left = 1、right = 2，返回 max(1, 2) + 1 = 3。' },
      ],
    },
    sametree: {
      eyebrow: '双节点同步递归 · 可交互演示',
      title: '100. 相同的树（同步比较与短路）',
      mode: 'tree',
      viewBox: '0 0 380 180',
      nodes: [
        { id: 'p1', val: '1', x: 95, y: 38 },
        { id: 'p2', val: '2', x: 48, y: 122 },
        { id: 'p3', val: '3', x: 142, y: 122 },
        { id: 'q1', val: '1', x: 285, y: 38 },
        { id: 'q2', val: '2', x: 238, y: 122 },
        { id: 'q4', val: '4', x: 332, y: 122 },
      ],
      edges: [['p1', 'p2'], ['p1', 'p3'], ['q1', 'q2'], ['q1', 'q4']],
      stackLabel: '同步递归调用栈',
      resultLabel: '比较结果',
      steps: [
        { active: ['p1', 'q1'], done: [], badges: { p1: 'p', q1: 'q' }, stack: ['dfs(1, 1)'], pills: [{ text: '1 == 1，继续比左右子树', ok: true }], op: '比较根节点 (1, 1)：值相等，先同步递归左子树 dfs(2, 2)。' },
        { active: ['p2', 'q2'], done: [], badges: { p2: '2==2', q2: '→ True' }, stack: ['dfs(1, 1)', 'dfs(2, 2)'], pills: [{ text: '左子树返回 True', ok: true }], op: '比较 (2, 2)：值相等且左右空孩子均为 (None, None) → True，返回 True。' },
        { active: ['p3', 'q4'], done: ['p2', 'q2'], err: ['p3', 'q4'], badges: { p3: '3', q4: '4 ≠ 3' }, stack: ['dfs(1, 1)', 'dfs(3, 4)'], pills: [{ text: '3 != 4 → False', err: true }], op: '比较右子树 (3, 4)：值不等，直接返回 False（若有更深子树也无需再比）。' },
        { active: ['p1', 'q1'], done: ['p2', 'q2'], err: ['p3', 'q4'], badges: { p1: 'T and F', q1: '→ False' }, stack: ['dfs(1, 1)'], pills: [{ text: '最终结果：False', err: true }], op: '回到根调用：True and False = False，整棵树不相同。' },
      ],
    },
    symmetric: {
      eyebrow: '镜像配对递归 · 可交互演示',
      title: '101. 对称二叉树（外侧配外侧，内侧配内侧）',
      mode: 'tree',
      viewBox: '0 0 380 210',
      nodes: [
        { id: 'r', val: '1', x: 190, y: 34 },
        { id: 'l2', val: '2', x: 110, y: 102 },
        { id: 'r2', val: '2', x: 270, y: 102 },
        { id: 'l3', val: '3', x: 64, y: 174 },
        { id: 'l4', val: '4', x: 152, y: 174 },
        { id: 'r4', val: '4', x: 228, y: 174 },
        { id: 'r3', val: '3', x: 316, y: 174 },
      ],
      edges: [['r', 'l2'], ['r', 'r2'], ['l2', 'l3'], ['l2', 'l4'], ['r2', 'r4'], ['r2', 'r3']],
      stackLabel: '镜像递归调用栈',
      resultLabel: '配对状态',
      steps: [
        { active: ['l2', 'r2'], done: ['r'], badges: { l2: 'p=2', r2: 'q=2' }, stack: ['dfs(root.left=2, root.right=2)'], pills: [{ text: '2 == 2，拆成外侧 + 内侧', ok: true }], op: '从根的左右孩子 (2, 2) 启动：值相等，接下来必须交叉比较 (p.left, q.right) 与 (p.right, q.left)。' },
        { active: ['l3', 'r3'], done: ['r'], badges: { l3: 'p.left=3', r3: 'q.right=3' }, stack: ['dfs(2, 2)', '外侧 dfs(3, 3)'], pills: [{ text: '外侧配对 3 == 3 → True', ok: true }], op: '比较外侧 (p.left=3, q.right=3)：值相等且均为叶子，返回 True。' },
        { active: ['l4', 'r4'], done: ['r', 'l3', 'r3'], badges: { l4: 'p.right=4', r4: 'q.left=4' }, stack: ['dfs(2, 2)', '内侧 dfs(4, 4)'], pills: [{ text: '内侧配对 4 == 4 → True', ok: true }], op: '比较内侧 (p.right=4, q.left=4)：值相等且均为叶子，返回 True。' },
        { active: ['r'], done: ['r', 'l2', 'r2', 'l3', 'r3', 'l4', 'r4'], badges: { r: '→ True' }, stack: ['dfs(2, 2) → True'], pills: [{ text: '最终结果：True（镜像对称）', ok: true }], op: '外侧与内侧都返回 True，最终判定为对称二叉树。' },
      ],
    },
    balanced: {
      eyebrow: '自底向上剪枝 · 可交互演示',
      title: '110. 平衡二叉树（-1 哨兵值向上传播）',
      mode: 'tree',
      viewBox: '0 0 360 230',
      nodes: [
        { id: '1', val: '1', x: 180, y: 32 },
        { id: '2a', val: '2', x: 112, y: 92 },
        { id: '2b', val: '2', x: 248, y: 92 },
        { id: '3a', val: '3', x: 64, y: 152 },
        { id: '3b', val: '3', x: 154, y: 152 },
        { id: '4a', val: '4', x: 34, y: 204 },
        { id: '4b', val: '4', x: 96, y: 204 },
      ],
      edges: [['1', '2a'], ['1', '2b'], ['2a', '3a'], ['2a', '3b'], ['3a', '4a'], ['3a', '4b']],
      stackLabel: '调用栈与返回值',
      resultLabel: '剪枝状态',
      steps: [
        { active: ['4a', '4b'], done: [], badges: { '4a': '1', '4b': '1' }, stack: ['dfs(1)', 'dfs(2)', 'dfs(3)', 'dfs(4)'], pills: [{ text: '叶子节点高度 = 1', ok: true }], op: '递归深入到最底层叶子 4 和 4，各自返回高度 1。' },
        { active: ['3a'], done: ['4a', '4b'], badges: { '4a': '1', '4b': '1', '3a': 'h=2' }, stack: ['dfs(1)', 'dfs(2)', 'dfs(3)'], pills: [{ text: '|1-1| ≤ 1 → 返回 2', ok: true }], op: '左边的节点 3 拿到 l=1、r=1，平衡，返回高度 2。' },
        { active: ['3b'], done: ['4a', '4b', '3a'], badges: { '3a': '2', '3b': 'h=1' }, stack: ['dfs(1)', 'dfs(2)', 'dfs(3右)'], pills: [{ text: '节点 3(右) 高度 = 1', ok: true }], op: '节点 2 的右孩子 3 是叶子，返回高度 1。' },
        { active: ['2a'], done: ['4a', '4b', '3a', '3b'], badges: { '3a': '2', '3b': '1', '2a': 'h=3' }, stack: ['dfs(1)', 'dfs(2左)'], pills: [{ text: '|2-1| ≤ 1 → 返回 3', ok: true }], op: '左边的节点 2 拿到 l=2、r=1，依然平衡，返回高度 3。' },
        { active: ['2b'], done: ['4a', '4b', '3a', '3b', '2a'], badges: { '2a': '3', '2b': 'h=1' }, stack: ['dfs(1)', 'dfs(2右)'], pills: [{ text: '右子树高度 = 1', ok: true }], op: '根节点 1 的右孩子 2 是叶子，返回高度 1。' },
        { active: ['1'], done: ['4a', '4b', '3a', '3b', '2a', '2b'], err: ['1'], badges: { '2a': 'l=3', '2b': 'r=1', '1': '→ -1' }, stack: ['dfs(1) → -1'], pills: [{ text: '|3 - 1| = 2 > 1 → 返回 -1', err: true }, { text: '最终：False', err: true }], op: '根节点 1 发现 |3 - 1| > 1，返回 -1；若在更深子树触发 -1，父节点拿到 l == -1 后会立刻剪枝跳过右子树！' },
      ],
    },
    rightview: {
      eyebrow: '右优先 DFS · 可交互演示',
      title: '199. 二叉树的右视图（先右后左 + depth == len(ans)）',
      mode: 'tree',
      viewBox: '0 0 360 240',
      nodes: [
        { id: '1', val: '1', x: 180, y: 30 },
        { id: '2', val: '2', x: 112, y: 92 },
        { id: '3', val: '3', x: 248, y: 92 },
        { id: '4', val: '4', x: 158, y: 154 },
        { id: '5', val: '5', x: 118, y: 212 },
      ],
      edges: [['1', '2'], ['1', '3'], ['2', '4'], ['4', '5']],
      stackLabel: '访问节点与深度',
      resultLabel: 'ans 数组',
      steps: [
        { active: ['1'], done: [], badges: { '1': 'd=0 ✓' }, stack: ['dfs(1, depth=0)'], pills: [{ text: 'ans = [1]', ok: true }], op: '访问 1（depth=0）：depth == len(ans)=0，首次到达第 0 层，记录 1。下一步先去右子树！' },
        { active: ['3'], done: ['1'], badges: { '1': 'd=0 ✓', '3': 'd=1 ✓' }, stack: ['dfs(1, 0)', 'dfs(3, depth=1)'], pills: [{ text: 'ans = [1, 3]', ok: true }], op: '先访问右孩子 3（depth=1）：depth == len(ans)=1，记录 3。3 无子节点，回退到 1。' },
        { active: ['2'], done: ['1', '3'], badges: { '1': 'd=0 ✓', '3': 'd=1 ✓', '2': 'd=1 跳过记录' }, stack: ['dfs(1, 0)', 'dfs(2, depth=1)'], pills: [{ text: 'ans = [1, 3]' }, { text: '1 != 2，不记录但继续向下' }], op: '访问左孩子 2（depth=1）：第 1 层已有答案，跳过记录，但必须继续递归它的子树！' },
        { active: ['4'], done: ['1', '3', '2'], badges: { '4': 'd=2 ✓' }, stack: ['dfs(1, 0)', 'dfs(2, 1)', 'dfs(4, depth=2)'], pills: [{ text: 'ans = [1, 3, 4]', ok: true }], op: '进入 2 的右孩子 4（depth=2）：depth == len(ans)=2，首次到达第 2 层，记录 4！' },
        { active: ['5'], done: ['1', '3', '2', '4'], badges: { '5': 'd=3 ✓' }, stack: ['dfs(1, 0)', 'dfs(2, 1)', 'dfs(4, 2)', 'dfs(5, depth=3)'], pills: [{ text: 'ans = [1, 3, 4, 5]', ok: true }], op: '进入 4 的左孩子 5（depth=3）：depth == len(ans)=3，首次到达第 3 层，记录 5！完成右视图。' },
      ],
    },
    bst_pre: {
      eyebrow: '前序传区间 · 可交互演示',
      title: '98. 验证二叉搜索树（自顶向下传递合法开区间）',
      mode: 'tree',
      viewBox: '0 0 360 220',
      nodes: [
        { id: '5', val: '5', x: 180, y: 36 },
        { id: '4', val: '4', x: 100, y: 108 },
        { id: '6', val: '6', x: 260, y: 108 },
        { id: '3', val: '3', x: 210, y: 180 },
        { id: '7', val: '7', x: 310, y: 180 },
      ],
      edges: [['5', '4'], ['5', '6'], ['6', '3'], ['6', '7']],
      stackLabel: '调用参数 (node, low, high)',
      resultLabel: '合法性检查',
      steps: [
        { active: ['5'], done: [], badges: { '5': '(-∞, +∞)' }, stack: ['dfs(5, -∞, +∞)'], pills: [{ text: '-∞ < 5 < +∞ ✓', ok: true }], op: '根节点 5 没有祖先限制，合法区间 (-∞, +∞)，验证通过。' },
        { active: ['4'], done: ['5'], badges: { '5': '✓', '4': '(-∞, 5)' }, stack: ['dfs(5, -∞, +∞)', 'dfs(4, -∞, 5)'], pills: [{ text: '-∞ < 4 < 5 ✓', ok: true }], op: '进入左子树更新上界为 5：节点 4 落在 (-∞, 5)，通过。' },
        { active: ['6'], done: ['5', '4'], badges: { '5': '✓', '4': '✓', '6': '(5, +∞)' }, stack: ['dfs(5, -∞, +∞)', 'dfs(6, 5, +∞)'], pills: [{ text: '5 < 6 < +∞ ✓', ok: true }], op: '进入右子树更新下界为 5：节点 6 落在 (5, +∞)，通过。' },
        { active: ['3'], done: ['5', '4', '6'], err: ['3'], badges: { '6': '(5, +∞)', '3': '(5, 6) ✗' }, stack: ['dfs(5, -∞, +∞)', 'dfs(6, 5, +∞)', 'dfs(3, 5, 6)'], pills: [{ text: '3 不在 (5, 6) → False', err: true }], op: '进入 6 的左子树更新上界为 6，但下界 5 仍保留！3 不满足 5 < 3 < 6，立刻发现祖先约束违规并返回 False！' },
      ],
    },
    bst_in: {
      eyebrow: '中序严格递增 · 可交互演示',
      title: '98. 验证二叉搜索树（中序遍历 + prev 前驱）',
      mode: 'tree',
      viewBox: '0 0 360 220',
      nodes: [
        { id: '5', val: '5', x: 180, y: 36 },
        { id: '4', val: '4', x: 100, y: 108 },
        { id: '6', val: '6', x: 260, y: 108 },
        { id: '3', val: '3', x: 210, y: 180 },
        { id: '7', val: '7', x: 310, y: 180 },
      ],
      edges: [['5', '4'], ['5', '6'], ['6', '3'], ['6', '7']],
      stackLabel: '中序访问序列',
      resultLabel: 'prev 与判断',
      steps: [
        { active: ['4'], done: [], badges: { '4': '① prev=-∞' }, stack: ['已访问：[4]'], pills: [{ text: '4 > -∞ ✓', ok: true }, { text: 'prev ← 4' }], op: '中序最先访问最左节点 4：4 > -∞ 合法，更新 prev = 4。' },
        { active: ['5'], done: ['4'], badges: { '4': '①', '5': '② prev=4' }, stack: ['已访问：[4, 5]'], pills: [{ text: '5 > 4 ✓', ok: true }, { text: 'prev ← 5' }], op: '回到根节点 5：5 > 4 合法，更新 prev = 5，转向右子树。' },
        { active: ['3'], done: ['4', '5'], err: ['3'], badges: { '4': '①', '5': '②', '3': '③ 3≤5 ✗' }, stack: ['已访问：[4, 5, 3]'], pills: [{ text: '3 <= 5 → False', err: true }, { text: '6 和 7 无需再访问' }], op: '进入 6 的左孩子 3：此时 prev = 5，发现 3 <= 5 破坏严格递增，提前返回 False！' },
      ],
    },
    bst_post: {
      eyebrow: '后序返回极值 · 可交互演示',
      title: '98. 验证二叉搜索树（向上返回 valid, min, max）',
      mode: 'tree',
      viewBox: '0 0 360 220',
      nodes: [
        { id: '5', val: '5', x: 180, y: 36 },
        { id: '4', val: '4', x: 100, y: 108 },
        { id: '6', val: '6', x: 260, y: 108 },
        { id: '3', val: '3', x: 210, y: 180 },
        { id: '7', val: '7', x: 310, y: 180 },
      ],
      edges: [['5', '4'], ['5', '6'], ['6', '3'], ['6', '7']],
      stackLabel: '子树返回值 (valid, min, max)',
      resultLabel: '当前合并判断',
      steps: [
        { active: ['4'], done: [], badges: { '4': '(T, 4, 4)' }, stack: ['节点 4 → (True, 4, 4)'], pills: [{ text: '-∞ < 4 < +∞ ✓', ok: true }], op: '叶子节点 4 的左右空子树返回 (True, +∞, -∞)，合并后向上返回 (True, 4, 4)。' },
        { active: ['3', '7'], done: ['4'], badges: { '4': '(T,4,4)', '3': '(T,3,3)', '7': '(T,7,7)' }, stack: ['节点 3 → (True, 3, 3)', '节点 7 → (True, 7, 7)'], pills: [{ text: '3、7 均为合法单节点 BST', ok: true }], op: '节点 6 的左右叶子 3 和 7 分别返回 (True, 3, 3) 和 (True, 7, 7)。' },
        { active: ['6'], done: ['4', '3', '7'], badges: { '4': '(T,4,4)', '6': '(T, 3, 7)' }, stack: ['节点 6 → (True, 3, 7)'], pills: [{ text: 'lmax=3 < 6 < rmin=7 ✓', ok: true }], op: '节点 6 自身子树是合法 BST，将整棵子树的极值 [3, 7] 向上汇报给根节点 5。' },
        { active: ['5'], done: ['4', '3', '7', '6'], err: ['5'], badges: { '4': 'lmax=4', '6': 'rmin=3', '5': '→ False' }, stack: ['节点 5 → (False, 0, 0)'], pills: [{ text: '4 < 5 < 3 不成立 → False', err: true }], op: '根节点 5 检查 lmax(4) < 5 < rmin(3) 失败！整棵树返回 False。' },
      ],
    },
    lca_236: {
      eyebrow: '后序递归合并 · 可交互演示',
      title: '236. 二叉树的最近公共祖先（查找 p=6, q=4）',
      mode: 'tree',
      viewBox: '0 0 380 245',
      nodes: [
        { id: '3', val: '3', x: 190, y: 28 },
        { id: '5', val: '5', x: 108, y: 88 },
        { id: '1', val: '1', x: 272, y: 88 },
        { id: '6', val: '6', x: 56, y: 150 },
        { id: '2', val: '2', x: 158, y: 150 },
        { id: '0', val: '0', x: 232, y: 150 },
        { id: '8', val: '8', x: 320, y: 150 },
        { id: '7', val: '7', x: 124, y: 212 },
        { id: '4', val: '4', x: 192, y: 212 },
      ],
      edges: [['3', '5'], ['3', '1'], ['5', '6'], ['5', '2'], ['1', '0'], ['1', '8'], ['2', '7'], ['2', '4']],
      stackLabel: '后序返回汇报',
      resultLabel: '当前判定',
      steps: [
        { active: ['6'], done: [], badges: { '6': '命中 p → 6' }, stack: ['dfs(3)', 'dfs(5)', 'dfs(6) → 6'], pills: [{ text: 'node is p，直接返回 6', ok: true }], op: '一路向左到达节点 6：命中目标 p，直接返回 6，不再向下递归。' },
        { active: ['7', '4'], done: ['6'], badges: { '6': '→ 6', '7': 'None', '4': '命中 q → 4' }, stack: ['dfs(3)', 'dfs(5)', 'dfs(2)', 'dfs(4) → 4'], pills: [{ text: 'node is q，直接返回 4', ok: true }], op: '进入节点 5 的右子树 2：左孩子 7 返回 None，右孩子 4 命中目标 q 返回 4。' },
        { active: ['2'], done: ['6', '4'], badges: { '6': '→ 6', '2': 'None or 4 → 4' }, stack: ['dfs(3)', 'dfs(5)', 'dfs(2) → 4'], pills: [{ text: '只在一侧找到，原样上传 4' }], op: '节点 2 收到 left=None、right=4，将非空结果 4 原样汇报给节点 5。' },
        { active: ['5'], done: ['6', '4', '2'], badges: { '5': 'left=6 & right=4 → 5' }, stack: ['dfs(3)', 'dfs(5) → 5 (LCA!)'], pills: [{ text: '左右均非空 → 返回 5', ok: true }], op: '节点 5 收到 left=6 和 right=4：两个目标分居左右子树，5 就是最近公共祖先！' },
        { active: ['3'], done: ['6', '4', '2', '5', '1', '0', '8'], badges: { '5': '→ 5', '1': '→ None', '3': '最终 → 5' }, stack: ['dfs(3) → 5'], pills: [{ text: '最终答案：节点 5', ok: true }], op: '右子树 1 整体返回 None；根节点 3 返回 left or right，即最终答案节点 5。' },
      ],
    },
    lca_235: {
      eyebrow: 'BST 方向剪枝 · 可交互演示',
      title: '235. 二叉搜索树的最近公共祖先（查找 p=3, q=5）',
      mode: 'tree',
      viewBox: '0 0 380 245',
      nodes: [
        { id: '6', val: '6', x: 190, y: 28 },
        { id: '2', val: '2', x: 108, y: 88 },
        { id: '8', val: '8', x: 272, y: 88 },
        { id: '0', val: '0', x: 56, y: 150 },
        { id: '4', val: '4', x: 158, y: 150 },
        { id: '7', val: '7', x: 232, y: 150 },
        { id: '9', val: '9', x: 320, y: 150 },
        { id: '3', val: '3', x: 124, y: 212 },
        { id: '5', val: '5', x: 192, y: 212 },
      ],
      edges: [['6', '2'], ['6', '8'], ['2', '0'], ['2', '4'], ['8', '7'], ['8', '9'], ['4', '3'], ['4', '5']],
      stackLabel: '迭代指针 root',
      resultLabel: '大小关系判断',
      steps: [
        { active: ['6'], done: [], badges: { '6': '3<6 且 5<6' }, stack: ['root = 6'], pills: [{ text: 'p, q 都小于 6 → 向左' }], op: '在根节点 6：3 < 6 且 5 < 6，右子树整块剪枝，root = root.left。' },
        { active: ['2'], done: ['6'], badges: { '2': '3>2 且 5>2' }, stack: ['root = 2'], pills: [{ text: 'p, q 都大于 2 → 向右' }], op: '到达节点 2：3 > 2 且 5 > 2，左子树剪枝，root = root.right。' },
        { active: ['4'], done: ['6', '2', '3', '5'], badges: { '4': '3 < 4 < 5 → LCA!' }, stack: ['root = 4 (分叉点)'], pills: [{ text: '找到分叉点：节点 4', ok: true }, { text: '空间复杂度 O(1)', ok: true }], op: '到达节点 4：3 < 4 < 5，p 和 q 分别位于两侧，直接返回节点 4！' },
      ],
    },
  };

  const renderSvgTree = (cfg, step) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', cfg.viewBox || '0 0 360 220');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', cfg.title);
    const byId = Object.fromEntries(cfg.nodes.map((n) => [n.id, n]));
    const activeSet = new Set(step.active || []);
    const doneSet = new Set(step.done || []);
    const errSet = new Set(step.err || []);

    cfg.edges.forEach(([a, b]) => {
      const n1 = byId[a];
      const n2 = byId[b];
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', n1.x);
      line.setAttribute('y1', n1.y);
      line.setAttribute('x2', n2.x);
      line.setAttribute('y2', n2.y);
      line.setAttribute('class', activeSet.has(a) && activeSet.has(b) ? 'lc-tree-edge is-active' : 'lc-tree-edge');
      svg.append(line);
    });

    cfg.nodes.forEach((n) => {
      const g = document.createElementNS(ns, 'g');
      let cls = 'lc-tree-node';
      if (errSet.has(n.id)) cls += ' is-err';
      else if (activeSet.has(n.id)) cls += ' is-active';
      else if (doneSet.has(n.id)) cls += ' is-done';
      g.setAttribute('class', cls);
      const circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', n.x);
      circle.setAttribute('cy', n.y);
      circle.setAttribute('r', '20');
      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', n.x);
      txt.setAttribute('y', n.y);
      txt.textContent = n.val;
      g.append(circle, txt);
      if (step.badges && step.badges[n.id]) {
        const badge = document.createElementNS(ns, 'text');
        badge.setAttribute('x', n.x);
        badge.setAttribute('y', n.y + 32);
        badge.setAttribute('class', 'lc-node-badge');
        badge.textContent = step.badges[n.id];
        g.append(badge);
      }
      svg.append(g);
    });
    return svg;
  };

  document.querySelectorAll('[data-lc-trace]').forEach((root) => {
    const cfg = traceConfigs[root.dataset.lcTrace];
    if (!cfg) return;
    root.querySelector('[data-lc-trace-eyebrow]').textContent = cfg.eyebrow;
    root.querySelector('[data-lc-trace-title]').textContent = cfg.title;
    root.querySelector('[data-lc-trace-stack-label]').textContent = cfg.stackLabel;
    root.querySelector('[data-lc-trace-result-label]').textContent = cfg.resultLabel;
    const slider = root.querySelector('[data-lc-trace-slider]');
    slider.max = String(cfg.steps.length - 1);

    const render = (idx) => {
      const i = Math.max(0, Math.min(cfg.steps.length - 1, idx));
      root.dataset.step = String(i);
      slider.value = String(i);
      const step = cfg.steps[i];
      const visual = root.querySelector('[data-lc-trace-visual]');
      const stackHost = root.querySelector('[data-lc-trace-stack]');
      const resHost = root.querySelector('[data-lc-trace-result]');
      visual.replaceChildren();
      stackHost.replaceChildren();
      resHost.replaceChildren();

      if (cfg.mode === 'stack') {
        const tower = document.createElement('div');
        tower.className = 'lc-stack-tower';
        if (!step.frames.length) {
          const empty = document.createElement('span');
          empty.className = 'lc-demo__empty';
          empty.textContent = '调用栈已清空';
          tower.append(empty);
        } else {
          step.frames.forEach((f) => {
            const box = document.createElement('div');
            box.className = 'lc-stack-box' + (f.state === 'top' ? ' is-top' : f.state === 'ret' ? ' is-ret' : '');
            const title = document.createElement('strong');
            title.textContent = f.label;
            const note = document.createElement('span');
            note.textContent = f.note;
            box.append(title, note);
            tower.append(box);
          });
        }
        visual.append(tower);
        (step.frames.length ? step.frames : [{ label: '（空栈）', note: '已返回 6' }]).forEach((f) => {
          const item = document.createElement('div');
          item.className = 'lc-frame' + (f.state === 'top' ? ' is-top' : '');
          item.innerHTML = `<span>${f.label}</span><small>${f.note}</small>`;
          stackHost.append(item);
        });
      } else {
        visual.append(renderSvgTree(cfg, step));
        (step.stack || []).forEach((line, k, arr) => {
          const item = document.createElement('div');
          item.className = 'lc-frame' + (k === arr.length - 1 ? ' is-top' : '');
          item.textContent = line;
          stackHost.append(item);
        });
      }

      (step.pills || []).forEach((p) => {
        const pill = document.createElement('span');
        pill.className = 'lc-pill' + (p.ok ? ' is-ok' : p.err ? ' is-err' : '');
        pill.textContent = p.text;
        resHost.append(pill);
      });

      root.querySelector('[data-lc-trace-op]').textContent = step.op;
      root.querySelector('[data-lc-trace-count]').textContent = `步骤 ${i + 1} / ${cfg.steps.length}`;
      root.querySelector('[data-lc-trace-action="prev"]').disabled = i === 0;
      root.querySelector('[data-lc-trace-action="next"]').disabled = i === cfg.steps.length - 1;
    };

    root.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-lc-trace-action]');
      if (!btn) return;
      const cur = Number(root.dataset.step || 0);
      if (btn.dataset.lcTraceAction === 'prev') render(cur - 1);
      if (btn.dataset.lcTraceAction === 'next') render(cur + 1);
      if (btn.dataset.lcTraceAction === 'reset') render(0);
    });
    slider.addEventListener('input', () => render(Number(slider.value)));
    render(0);
  });

  /* 1.2 BST Search Target = 6 Interactive Stepper */
  document.querySelectorAll('[data-lc-bst-search]').forEach((root) => {
    const nodes = [
      { id: '8', val: '8', x: 200, y: 34 },
      { id: '3', val: '3', x: 115, y: 98 },
      { id: '10', val: '10', x: 285, y: 98 },
      { id: '1', val: '1', x: 65, y: 162 },
      { id: '6', val: '6', x: 165, y: 162 },
      { id: '14', val: '14', x: 335, y: 162 },
    ];
    const edges = [['8', '3'], ['8', '10'], ['3', '1'], ['3', '6'], ['10', '14']];
    const steps = [
      { active: ['8'], pruned: ['10', '14'], found: [], msg: '6 小于 8，排除整个右子树，向左查找。' },
      { active: ['3'], pruned: ['10', '14', '1'], found: [], msg: '6 大于 3，排除左子树 1，向右查找。' },
      { active: [], pruned: ['10', '14', '1'], found: ['6'], msg: '命中目标值 6！仅访问 3 个节点就完成查找。' },
    ];
    const slider = root.querySelector('[data-bst-slider]');
    const ns = 'http://www.w3.org/2000/svg';
    const render = (i) => {
      const idx = Math.max(0, Math.min(steps.length - 1, i));
      root.dataset.step = String(idx);
      slider.value = String(idx);
      const st = steps[idx];
      const host = root.querySelector('[data-bst-svg]');
      host.replaceChildren();
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 400 195');
      const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
      edges.forEach(([a, b]) => {
        const l = document.createElementNS(ns, 'line');
        l.setAttribute('x1', byId[a].x); l.setAttribute('y1', byId[a].y);
        l.setAttribute('x2', byId[b].x); l.setAttribute('y2', byId[b].y);
        l.setAttribute('class', 'lc-tree-edge');
        if (st.pruned.includes(b)) l.setAttribute('opacity', '0.25');
        svg.append(l);
      });
      nodes.forEach((n) => {
        const g = document.createElementNS(ns, 'g');
        let cls = 'lc-v-node';
        if (st.found.includes(n.id)) cls += ' is-green';
        else if (st.active.includes(n.id)) cls += ' is-blue';
        else if (st.pruned.includes(n.id)) cls += ' is-pruned';
        g.setAttribute('class', cls);
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', n.x); c.setAttribute('cy', n.y); c.setAttribute('r', '20');
        const t = document.createElementNS(ns, 'text');
        t.setAttribute('x', n.x); t.setAttribute('y', n.y); t.textContent = n.val;
        g.append(c, t);
        svg.append(g);
      });
      host.append(svg);
      root.querySelector('[data-bst-step]').textContent = `${idx + 1} / ${steps.length}`;
      root.querySelector('[data-bst-msg]').textContent = st.msg;
      root.querySelector('[data-bst-act="prev"]').disabled = idx === 0;
      root.querySelector('[data-bst-act="next"]').disabled = idx === steps.length - 1;
    };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bst-act]');
      if (!b) return;
      const cur = Number(root.dataset.step || 0);
      if (b.dataset.bstAct === 'prev') render(cur - 1);
      if (b.dataset.bstAct === 'next') render(cur + 1);
      if (b.dataset.bstAct === 'reset') render(0);
    });
    slider.addEventListener('input', () => render(Number(slider.value)));
    render(0);
  });

  /* 2476 Closest Nodes Number-Line Slider */
  document.querySelectorAll('[data-lc-closest]').forEach((root) => {
    const nums = [1, 3, 6, 8, 9, 14];
    const slider = root.querySelector('[data-cl-slider]');
    const ns = 'http://www.w3.org/2000/svg';
    const xOf = (v) => 36 + (v / 15) * 388;
    const render = () => {
      const q = Number(slider.value);
      let floor = -1;
      let ceil = -1;
      nums.forEach((v) => {
        if (v <= q) floor = v;
        if (ceil === -1 && v >= q) ceil = v;
      });
      root.querySelector('[data-cl-q]').textContent = `q = ${q}`;
      root.querySelector('[data-cl-floor]').textContent = String(floor);
      root.querySelector('[data-cl-ceil]').textContent = String(ceil);

      const host = root.querySelector('[data-cl-svg]');
      host.replaceChildren();
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 460 115');
      const axis = document.createElementNS(ns, 'line');
      axis.setAttribute('x1', '26'); axis.setAttribute('y1', '68');
      axis.setAttribute('x2', '434'); axis.setAttribute('y2', '68');
      axis.setAttribute('stroke', 'currentColor'); axis.setAttribute('stroke-opacity', '0.35'); axis.setAttribute('stroke-width', '2');
      svg.append(axis);

      const qx = xOf(q);
      const qTxt = document.createElementNS(ns, 'text');
      qTxt.setAttribute('x', qx); qTxt.setAttribute('y', '20');
      qTxt.setAttribute('text-anchor', 'middle'); qTxt.setAttribute('fill', '#16a34a');
      qTxt.setAttribute('font-size', '15'); qTxt.setAttribute('font-weight', '800');
      qTxt.textContent = String(q);
      const arrow = document.createElementNS(ns, 'path');
      arrow.setAttribute('d', `M${qx} 26 V52 M${qx - 6} 45 L${qx} 53 L${qx + 6} 45`);
      arrow.setAttribute('fill', 'none'); arrow.setAttribute('stroke', '#16a34a');
      arrow.setAttribute('stroke-width', '2.5'); arrow.setAttribute('stroke-linecap', 'round');
      svg.append(qTxt, arrow);

      nums.forEach((v) => {
        const cx = xOf(v);
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', cx); c.setAttribute('cy', '68'); c.setAttribute('r', '8.5');
        let fill = '#94a3b8';
        if (v === floor && v === ceil) fill = '#16a34a';
        else if (v === floor) fill = '#2563eb';
        else if (v === ceil) fill = '#d97706';
        c.setAttribute('fill', fill);
        const lbl = document.createElementNS(ns, 'text');
        lbl.setAttribute('x', cx); lbl.setAttribute('y', '98');
        lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('fill', 'currentColor');
        lbl.setAttribute('font-size', '14'); lbl.setAttribute('font-weight', '650');
        lbl.textContent = String(v);
        svg.append(c, lbl);
      });
      host.append(svg);
    };
    slider.addEventListener('input', render);
    render();
  });

  /* 230 Kth Smallest Interactive Strip */
  document.querySelectorAll('[data-lc-kth]').forEach((root) => {
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('.lc-kth-item');
      if (!btn) return;
      root.querySelectorAll('.lc-kth-item').forEach((b) => b.classList.toggle('is-active', b === btn));
      root.querySelector('[data-kth-msg]').textContent = `k = ${btn.dataset.k}，因此答案为 ${btn.dataset.val}（点击任意位置可切换 k）`;
    });
  });

  /* Lecture 07 Interactive BFS Lab (102 / 103 / 513) */
  document.querySelectorAll('[data-lc-bfs-lab]').forEach((root) => {
    const nodes = [
      { v: 3, x: 160, y: 26, d: 0, l: 1, r: 2 },
      { v: 9, x: 74, y: 91, d: 1, l: 3 },
      { v: 20, x: 246, y: 91, d: 1, l: 4, r: 5 },
      { v: 8, x: 33, y: 157, d: 2 },
      { v: 15, x: 205, y: 157, d: 2, l: 6 },
      { v: 7, x: 286, y: 157, d: 2 },
      { v: 6, x: 162, y: 224, d: 3 },
    ];
    let mode = 0;
    let step = 0;
    let frames = [];
    let timer = null;
    const ns = 'http://www.w3.org/2000/svg';
    const range = root.querySelector('[data-bfs-range]');
    const playBtn = root.querySelector('[data-bfs-act="play"]');

    const stop = () => {
      if (timer) { clearInterval(timer); timer = null; }
      playBtn.textContent = '自动播放';
    };

    const build = () => {
      const queue = [0];
      const visited = [];
      let ans = [];
      let layer = [];
      let depth = 0;
      let size = 1;
      let left = 1;
      frames = [];
      const save = (cur, msg) => frames.push({
        cur, msg, q: [...queue], visited: [...visited], ans: JSON.parse(JSON.stringify(ans)), layer: [...layer], depth, size, left,
      });
      save(-1, '初始化队列 [3]。根节点先入队。');
      while (queue.length) {
        size = queue.length;
        left = size;
        layer = [];
        save(-1, mode === 2 ? `进入深度 ${depth}。演示标注层数，实际简化算法无需记录 size。` : `记录 size = ${size}，本轮只处理这 ${size} 个节点。`);
        for (let i = 0; i < size; i += 1) {
          const id = queue.shift();
          const n = nodes[id];
          visited.push(id);
          left -= 1;
          layer.push(n.v);
          if (mode === 2) ans = [n.v];
          save(id, `队头出队 ${n.v}。` + (mode === 2 ? '暂时将其作为最后访问值。' : '将该节点值写入本层列表。'));
          const kids = mode === 2 ? [n.r, n.l] : [n.l, n.r];
          kids.forEach((child) => {
            if (child !== undefined) {
              queue.push(child);
              save(id, `将${child === n.r ? '右' : '左'}孩子 ${nodes[child].v} 加入队尾。` + (mode === 2 ? '右孩子优先。' : '本层剩余数量不变。'));
            }
          });
        }
        if (mode !== 2) {
          const rev = mode === 1 && depth % 2 === 1;
          const fin = rev ? [...layer].reverse() : [...layer];
          ans.push(fin);
          layer = fin;
          save(-1, rev ? '当前层下标为奇数，反转本层输出并加入 ans。' : '当前层处理结束，将本层结果加入 ans。');
        }
        depth += 1;
      }
      depth -= 1;
      save(-1, mode === 2 ? '队列为空，最后出队的是 6。它就是最深一层最左侧节点。' : '队列为空，全部层处理完毕。');
      range.max = String(frames.length - 1);
      step = 0;
      render();
    };

    const render = () => {
      const f = frames[step];
      const host = root.querySelector('[data-bfs-tree]');
      host.replaceChildren();
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 340 258');
      [26, 91, 157, 224].forEach((y) => {
        const l = document.createElementNS(ns, 'line');
        l.setAttribute('x1', '7'); l.setAttribute('y1', String(y)); l.setAttribute('x2', '325'); l.setAttribute('y2', String(y));
        l.setAttribute('stroke', 'currentColor'); l.setAttribute('stroke-opacity', '0.14'); l.setAttribute('stroke-dasharray', '4 4');
        svg.append(l);
      });
      nodes.forEach((n) => {
        [n.l, n.r].forEach((c) => {
          if (c === undefined) return;
          const l = document.createElementNS(ns, 'line');
          l.setAttribute('x1', String(n.x)); l.setAttribute('y1', String(n.y));
          l.setAttribute('x2', String(nodes[c].x)); l.setAttribute('y2', String(nodes[c].y));
          l.setAttribute('class', 'lc-tree-edge');
          svg.append(l);
        });
      });
      nodes.forEach((n, i) => {
        const g = document.createElementNS(ns, 'g');
        let cls = 'lc-v-node';
        if (step === frames.length - 1 && mode === 2 && n.v === 6) cls += ' is-green';
        else if (f.cur === i) cls += ' is-blue';
        else if (f.q.includes(i)) cls += n.d > f.depth ? ' is-green' : ' is-blue';
        else if (f.visited.includes(i)) cls += ' is-pruned';
        g.setAttribute('class', cls);
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', String(n.x)); c.setAttribute('cy', String(n.y)); c.setAttribute('r', '19');
        const t = document.createElementNS(ns, 'text');
        t.setAttribute('x', String(n.x)); t.setAttribute('y', String(n.y)); t.textContent = String(n.v);
        g.append(c, t);
        svg.append(g);
      });
      host.append(svg);

      root.querySelector('[data-bfs-depth]').textContent = String(f.depth);
      root.querySelector('[data-bfs-size]').textContent = String(f.size);
      root.querySelector('[data-bfs-remain]').textContent = String(f.left);
      const qHost = root.querySelector('[data-bfs-queue]');
      qHost.replaceChildren();
      if (!f.q.length) {
        const em = document.createElement('span'); em.className = 'lc-demo__empty'; em.textContent = '空'; qHost.append(em);
      } else {
        f.q.forEach((id) => {
          const sp = document.createElement('span');
          sp.className = 'lc-bfs__chip' + (nodes[id].d > f.depth ? ' is-next' : '');
          sp.textContent = String(nodes[id].v);
          qHost.append(sp);
        });
      }
      const cHost = root.querySelector('[data-bfs-current]');
      cHost.replaceChildren();
      if (!f.layer.length) {
        const em = document.createElement('span'); em.className = 'lc-demo__empty'; em.textContent = '空'; cHost.append(em);
      } else {
        f.layer.forEach((v) => {
          const sp = document.createElement('span'); sp.className = 'lc-bfs__chip'; sp.textContent = String(v); cHost.append(sp);
        });
      }
      root.querySelector('[data-bfs-cur-label]').textContent = mode === 2 ? '本层已访问（仅演示）' : '本层列表 level';
      root.querySelector('[data-bfs-res-label]').textContent = mode === 2 ? '最后出队节点' : '已完成的答案 ans';
      root.querySelector('[data-bfs-result]').textContent = mode === 2 ? (f.ans.length ? String(f.ans[0]) : '尚未出队') : JSON.stringify(f.ans);
      root.querySelector('[data-bfs-status]').textContent = f.msg;
      root.querySelector('[data-bfs-insight]').textContent = [
        '102 · 每轮外层循环开始时，队列中恰好是当前层的全部节点。',
        '103 · 实际入队顺序与 102 相同，只反转奇数层的输出。',
        '513 · 右孩子先入队，最后出队的节点就是最深层最左侧节点。',
      ][mode];
      range.value = String(step);
      root.querySelector('[data-bfs-progress]').textContent = `${step} / ${frames.length - 1}`;
      root.querySelector('[data-bfs-act="prev"]').disabled = step === 0;
      root.querySelector('[data-bfs-act="next"]').disabled = step === frames.length - 1;
    };

    root.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-bfs-mode]');
      if (tab) {
        stop();
        mode = Number(tab.dataset.bfsMode);
        root.querySelectorAll('[data-bfs-mode]').forEach((b) => b.classList.toggle('is-active', b === tab));
        build();
        return;
      }
      const btn = e.target.closest('[data-bfs-act]');
      if (!btn) return;
      const act = btn.dataset.bfsAct;
      if (act === 'prev') { stop(); step = Math.max(0, step - 1); render(); }
      if (act === 'next') { stop(); step = Math.min(frames.length - 1, step + 1); render(); }
      if (act === 'reset') { stop(); step = 0; render(); }
      if (act === 'play') {
        if (timer) { stop(); return; }
        if (step === frames.length - 1) { step = 0; render(); }
        playBtn.textContent = '暂停';
        timer = setInterval(() => {
          if (step < frames.length - 1) { step += 1; render(); } else { stop(); }
        }, 1050);
      }
    });
    range.addEventListener('input', () => { stop(); step = Number(range.value); render(); });
    build();
  });
})();

document.querySelectorAll('.lc-walk:not(.lc-pack)').forEach((root) => {
  const find = selector => root.querySelector(selector);
  const topics = [...root.querySelectorAll('[data-steps]')];
  const slider = find('input');
  const track = find('[data-track]');
  let frames;
  function render(index) {
    slider.value = index;
    find('output').textContent = frames[index];
    slider.setAttribute('aria-valuetext', frames[index]);
    find('[data-prev]').disabled = find('[data-reset]').disabled = index === 0;
    find('[data-next]').disabled = index === frames.length - 1;
    [...track.children].forEach((button, i) => {
      button.setAttribute('aria-pressed', i === index);
      button.classList.toggle('past', i < index);
    });
  }
  function select(topic) {
    topics.forEach(b => b.setAttribute('aria-pressed', b === topic));
    frames = JSON.parse(topic.dataset.steps);
    find('[data-origin]').textContent = topic.textContent + ' · ' + frames[0];
    slider.max = frames.length - 1;
    track.replaceChildren(...frames.map((frame, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = i || '起点';
      b.setAttribute('aria-label', i ? '第 ' + i + ' 步' : '起点');
      b.onclick = () => render(i);
      return b;
    }));
    render(0);
  }
  topics.forEach(b => b.onclick = () => select(b));
  slider.oninput = () => render(+slider.value);
  find('[data-prev]').onclick = () => render(+slider.value - 1);
  find('[data-next]').onclick = () => render(+slider.value + 1);
  find('[data-reset]').onclick = () => render(0);
  select(topics[0]);
});
