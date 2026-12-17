## 01　一次查价经过哪些函数

**从入口接着传**　HTTP 处理函数拿 r.Context()，传给业务函数的第一个参数 ctx，再传给数据库 QueryRowContext 或出站请求 NewRequestWithContext。中途换 Background 会切断请求的取消信号和期限。

**自己启动任务**　Background 没有期限和取消信号。TODO 用来标出暂时不知道该接哪份上下文的地方。两者的 Done 都是 nil，直接接收会一直等，在 select 里该分支不会就绪。

**四个方法**　Deadline 返回截止时刻和是否设置。Done 返回只读通道，关闭表示应当停下来。Err 在取消前为 nil，取消后说明是 Canceled 还是 DeadlineExceeded。Value 按键取请求附带的信息。

```go
ctx, cancel := context.WithTimeout(parent, 200*time.Millisecond)
defer cancel()
select {
case out <- result:
    return nil
case <-ctx.Done():
    return ctx.Err()
}
```

**容易漏掉的等待**　查询函数、重试前的等待、发送结果、从队列收下一项，每一处都可能阻塞。只给最后一次发送加 select 救不了前面那个五秒的慢查询。多个分支同时就绪时，取消没有优先权。

## 02　截止时间先对齐起点

**WithCancel**　手动发出停止信号，继承父级期限。WithTimeout 给一段时长，WithDeadline 给绝对时刻。创建派生上下文后尽早安排 cancel，提前返回也清理计时器。重复 cancel 安全。

```text
请求：0 ms 进入 ───────────────── 300 ms 到期
查价：             220 ms 开始 ── 仅剩 80 ms
本想等到 220 + 200 = 420 ms，实际最晚到 300 ms。
```

**树形传播**　取消父级会传到后代。取消库存查询不影响同级查价。库存第 50ms 超时，父级第 70ms 手动取消，库存仍是 DeadlineExceeded，其他仍在等的分支收到 Canceled。

**循环里用 defer**　放在大循环内会积累到外层函数结束。把单次查询写成短函数。返回还在读的响应体时，取消要覆盖实际读取过程。

## 03　Value 只向上找

```text
root → a(name=Tom) → b(role=admin) → c(name=Jerry)
a.name   Tom       b.name  Tom       c.name Jerry
c.role   admin     a.role  nil
```

**规则**　先查当前键，再向父级走。近处的同名键遮住远处的值，父级不变。共享上下文可并发使用，里面放的可变对象仍要自己协调。

<!-- column -->

## 04　哪些信息适合跟着请求走

**键**　用未导出类型隔离不同包的键。键必须可比较。取值用逗号 ok 区分缺失和空串。追踪号可以随请求走，商品号、金额、业务必填参数显式传入。

```go
type traceKey struct{}
ctx := context.WithValue(parent, traceKey{}, id)
v, ok := ctx.Value(traceKey{}).(string)
```

**服务复用**　Service 可长期持有数据库连接池、HTTP 客户端。每次请求单独传 ctx，避免把一个用户的截止时间和身份带给另一个用户。跨进程由协议、中间件传递约定字段。

## 05　通知、等待、报错

**单个任务**　cancel 通知下游，任务自己退出。ctx.Done() 可让多个等待者看见取消。另设 finished 表示已经收尾。把两个通道混用，调用方会过早回收共享资源。

**多项任务**　先 Add，再启动，任务 defer Done。停止时先 cancel 再 Wait。若 Worker 等取消，主流程先 Wait 就会互等。WaitGroup 只管计数，错误需要另传。

```go
g, groupCtx := errgroup.WithContext(ctx)
g.Go(func() error { return stock(groupCtx) })
g.Go(func() error { return price(groupCtx) })
err := g.Wait()
```

**错误传播**　golang.org/x/sync/errgroup 收到第一个非 nil 错误时取消派生上下文。Wait 等所有已启动任务返回，再交回第一个错误。任务全成功，Wait 返回也会取消 groupCtx。后续工作使用仍有效的父级。

**限并发**　运行前 SetLimit(10)。已有十项时，下一次 Go 调用阻塞等名额。限制针对这一组。多个请求各有一组，进程总并发仍可超过 10。

**业务取舍**　库存与价格缺一个都不能结算，一项失败就通知其余退出。多商家报价允许部分成功时，每家单独保存结果和错误，别让一家失败取消所有人。

## 06　面试里的三条时间线

**库存 1 秒失败，价格要 5 秒**　价格响应取消时，可提前收尾。价格忽略取消，Wait 仍可能等满 5 秒。超时约束等待意愿，不保证外部调用已结束。

**调用支付后超时**　若结果未知，先查原交易。支付已成功、权益未开，修复履约。支付未确定就再发起一笔，可能重复扣款。

**请求结束后的工作**　关键任务先持久化。后台按交易号领取任务，使用自己的生命周期和单次期限，记录重试结果，重复执行保持幂等。


