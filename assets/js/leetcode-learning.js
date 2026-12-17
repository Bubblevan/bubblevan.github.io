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
    root.querySelector('[data-lc-progress-caption]').textContent = score >= 75
      ? `已完成 ${count} / ${tasks.length} 题 · 当前掌握度达到建议推进标准。`
      : `已完成 ${count} / ${tasks.length} 题 · 进度仅保存在当前浏览器。`;
  };

  document.querySelectorAll('[data-lc-demo]').forEach((root) => {
    root.dataset.step = '0';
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

  document.querySelectorAll('[data-lc-quiz="queue"]').forEach((root) => {
    const key = 'leetcode-queue-feynman-check';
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
})();
