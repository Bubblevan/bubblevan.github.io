(() => {
  const specs = {
    executor: {
      modes: {
        map: {
          lanes: [
            { name: '任务 A (3s)', left: 0, width: 95, label: '运行 3.0s → 第 1 个返回', cls: 'is-warn', meta: '3.0s' },
            { name: '任务 B (1s)', left: 0, width: 32, label: '1s 完成，等待 A…', cls: '', meta: '等待至 3.0s' },
            { name: '任务 C (0.5s)', left: 0, width: 16, label: '0.5s 完成', cls: '', meta: '等待至 3.0s' },
          ],
          m1: ['输出顺序', '固定按提交顺序：A → B → C'],
          m2: ['首个结果可见', '3.0s（被最慢的任务 A 挡住）'],
          note: 'executor.map 保证结果与输入一一对应，但必须等前面的慢任务完成，后面已经算完的结果才能被迭代取出。',
        },
        as_completed: {
          lanes: [
            { name: '任务 C (0.5s)', left: 0, width: 16, label: '第 1 个返回', cls: 'is-ok', meta: '0.5s' },
            { name: '任务 B (1s)', left: 0, width: 32, label: '第 2 个返回', cls: 'is-ok', meta: '1.0s' },
            { name: '任务 A (3s)', left: 0, width: 95, label: '第 3 个返回', cls: '', meta: '3.0s' },
          ],
          m1: ['输出顺序', '按完成顺序：C → B → A'],
          m2: ['首个结果可见', '0.5s（谁先完成谁先处理）'],
          note: 'as_completed 谁先结束就先 yield 谁的 Future，非常适合并行请求多个 API / 工具调用并尽快消费结果。',
        },
      },
    },
    concurrency: {
      modes: {
        serial: {
          lanes: [
            { name: '请求 1 (2s)', left: 0, width: 33, label: '等待 IO', cls: 'is-warn', meta: '0–2s' },
            { name: '请求 2 (2s)', left: 33, width: 33, label: '等待 IO', cls: 'is-warn', meta: '2–4s' },
            { name: '请求 3 (2s)', left: 66, width: 34, label: '等待 IO', cls: 'is-warn', meta: '4–6s' },
          ],
          m1: ['总耗时', '6.0s（线性累加）'],
          m2: ['线程 / 调度开销', '1 线程 · 阻塞等待'],
          note: '串行执行时，每一次网络 IO 等待都在空转，3 个 2 秒请求必须排满 6 秒。',
        },
        thread: {
          lanes: [
            { name: '线程 1', left: 0, width: 35, label: 'IO 释放 GIL', cls: '', meta: '0–2s' },
            { name: '线程 2', left: 0, width: 35, label: 'IO 释放 GIL', cls: '', meta: '0–2s' },
            { name: '线程 3', left: 0, width: 35, label: 'IO 释放 GIL', cls: '', meta: '0–2s' },
          ],
          m1: ['总耗时', '约 2.0s（并发等待）'],
          m2: ['线程 / 调度开销', 'OS 线程栈 + 上下文切换'],
          note: '多线程在阻塞 IO 时会释放 GIL，适合少量同步阻塞库；但并发量到数千时，OS 线程内存与切换成本会迅速上升。',
        },
        asyncio: {
          lanes: [
            { name: '协程 1', left: 0, width: 33, label: 'await 挂起', cls: 'is-ok', meta: '0–2s' },
            { name: '协程 2', left: 0, width: 33, label: 'await 挂起', cls: 'is-ok', meta: '0–2s' },
            { name: '协程 3', left: 0, width: 33, label: 'await 挂起', cls: 'is-ok', meta: '0–2s' },
          ],
          m1: ['总耗时', '约 2.0s（事件循环驱动）'],
          m2: ['线程 / 调度开销', '单线程 · 轻量协程协作切换'],
          note: 'asyncio 在单线程内通过事件循环 + await 协作让出控制权，轻松支撑高并发网络 IO（如同时发起多路 LLM API 请求）。',
        },
      },
    },
    sleep: {
      modes: {
        blocking: {
          lanes: [
            { name: '协程 1', left: 0, width: 33, label: 'time.sleep(2) 锁死循环', cls: 'is-err', meta: '0–2s' },
            { name: '协程 2', left: 33, width: 33, label: '被迫排队', cls: 'is-err', meta: '2–4s' },
            { name: '协程 3', left: 66, width: 34, label: '被迫排队', cls: 'is-err', meta: '4–6s' },
          ],
          m1: ['总耗时', '6.0s（退化为串行！）'],
          m2: ['事件循环状态', '被同步阻塞调用卡死，无法调度其他协程'],
          note: 'time.sleep(2) 是同步阻塞函数，不会把控制权交还给事件循环；即使放在 async def 里，也会把整个事件循环冻住。',
        },
        async: {
          lanes: [
            { name: '协程 1', left: 0, width: 33, label: 'await 交出控制权', cls: 'is-ok', meta: '0–2s' },
            { name: '协程 2', left: 0, width: 33, label: 'await 交出控制权', cls: 'is-ok', meta: '0–2s' },
            { name: '协程 3', left: 0, width: 33, label: 'await 交出控制权', cls: 'is-ok', meta: '0–2s' },
          ],
          m1: ['总耗时', '2.0s（真正并发）'],
          m2: ['事件循环状态', '挂起等待定时事件，立即切换执行下一个协程'],
          note: 'await asyncio.sleep(2) 会立即把控制权交还事件循环，三个协程几乎同时进入等待并在 2 秒后一起恢复。',
        },
      },
    },
  };

  document.querySelectorAll('[data-py-widget]').forEach((root) => {
    const cfg = specs[root.dataset.pyWidget];
    if (!cfg) return;
    const render = (mode) => {
      const m = cfg.modes[mode];
      if (!m) return;
      root.querySelectorAll('[data-py-mode]').forEach((b) => b.classList.toggle('is-active', b.dataset.pyMode === mode));
      const host = root.querySelector('[data-py-lanes]');
      host.replaceChildren();
      m.lanes.forEach((l) => {
        const row = document.createElement('div');
        row.className = 'py-lane';
        row.innerHTML = `<span>${l.name}</span><div class="py-lane__track"><div class="py-lane__bar ${l.cls}" style="left:${l.left}%;width:${l.width}%">${l.label}</div></div><span class="py-lane__meta">${l.meta}</span>`;
        host.append(row);
      });
      root.querySelector('[data-py-m1-l]').textContent = m.m1[0];
      root.querySelector('[data-py-m1-v]').textContent = m.m1[1];
      root.querySelector('[data-py-m2-l]').textContent = m.m2[0];
      root.querySelector('[data-py-m2-v]').textContent = m.m2[1];
      root.querySelector('[data-py-note]').textContent = m.note;
    };
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-py-mode]');
      if (btn) render(btn.dataset.pyMode);
    });
    const first = root.querySelector('[data-py-mode]')?.dataset.pyMode;
    if (first) render(first);
  });
})();
