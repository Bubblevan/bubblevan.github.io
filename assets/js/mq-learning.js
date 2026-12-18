(() => {
  document.querySelectorAll('[data-mq-exchange]').forEach((root) => {
    const configs = {
      direct: {
        rk: 'order.paid',
        exName: 'Direct Exchange',
        exSub: '精确匹配 RoutingKey',
        queues: [
          { name: '库存队列', bind: 'order.paid', hit: true },
          { name: '积分队列', bind: 'order.refund', hit: false },
          { name: '通知队列', bind: 'user.login', hit: false },
        ],
        note: 'Direct 交换机按 RoutingKey 精确相等匹配：只有 BindingKey == "order.paid" 的库存队列会收到消息。',
      },
      fanout: {
        rk: '（忽略 RoutingKey）',
        exName: 'Fanout Exchange',
        exSub: '广播给所有绑定队列',
        queues: [
          { name: '库存队列', bind: '*', hit: true },
          { name: '积分队列', bind: '*', hit: true },
          { name: '通知队列', bind: '*', hit: true },
        ],
        note: 'Fanout 交换机完全忽略 RoutingKey，把同一条消息复制投递到所有已绑定的队列，典型场景是订单支付后的多下游广播。',
      },
      topic: {
        rk: 'order.paid.vip',
        exName: 'Topic Exchange',
        exSub: '通配符匹配（* 单段 / # 多段）',
        queues: [
          { name: '全部订单队列', bind: 'order.#', hit: true },
          { name: 'VIP 支付队列', bind: '*.paid.vip', hit: true },
          { name: '退款专用队列', bind: 'order.refund.*', hit: false },
        ],
        note: 'Topic 交换机按点分段通配符匹配：order.#（# 匹配零或多个词）和 *.paid.vip（* 匹配一个词）均命中，退款队列不命中。',
      },
    };
    const render = (mode) => {
      const cfg = configs[mode] || configs.direct;
      root.querySelectorAll('[data-mq-mode]').forEach((b) => b.classList.toggle('is-active', b.dataset.mqMode === mode));
      root.querySelector('[data-mq-rk]').textContent = `RoutingKey: ${cfg.rk}`;
      root.querySelector('[data-mq-ex-name]').textContent = cfg.exName;
      root.querySelector('[data-mq-ex-sub]').textContent = cfg.exSub;
      const qHost = root.querySelector('[data-mq-queues]');
      qHost.replaceChildren();
      cfg.queues.forEach((q) => {
        const div = document.createElement('div');
        div.className = 'mq-q ' + (q.hit ? 'is-hit' : 'is-miss');
        div.innerHTML = `<span>${q.hit ? '✓ ' : '× '}${q.name}</span><small>Binding: ${q.bind}</small>`;
        qHost.append(div);
      });
      root.querySelector('[data-mq-note]').textContent = cfg.note;
    };
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mq-mode]');
      if (btn) render(btn.dataset.mqMode);
    });
    render('direct');
  });
})();
