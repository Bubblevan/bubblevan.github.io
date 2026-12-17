---
title: "06 · Context｜我不等了，下游知道吗？"
weight: 6
description: "从取消一次商品查询开始，推演父子请求的截止时间、Value 查找、WaitGroup 和 errgroup 的收尾顺序，再看支付超时后怎么查单和履约。"
---

{{< go-paper >}}

[完整学习](#开始学习) · [费曼复盘](#费曼复盘) · [临场追问](#临场追问) · [收尾速记](#收尾速记)

**一条请求从网关传到下游**

先掌握期限和主动取消。再试着解释请求信息与并发收尾。想往下追，可以看错误传播和支付恢复。

<a id="开始学习"></a>


上一章为了最后一件库存，我得保证两个买家里只有一个人能下单。现在往前退一步，假设我只是点进商品详情页，看了一眼图片就退出去了。这时候后台还在给我查价格、库存和优惠券。等三样全查完，结果往哪儿送？

第四章写并发查价时，我已经碰到过这个问题。那时候买家和查价的人之间就隔了一个 Channel，买家走的时候关掉 `done`，查价的人在发送结果的地方加一个 `select` 就能退出。

这次我把查价函数多写了两行，原来的办法就有点不够用了。

```go
func worker(done <-chan struct{}, out chan<- int, id int) {
    price := queryPrice(id)
    select {
    case out <- price:
    case <-done:
        return
    }
}
```

假设 `queryPrice` 要去另一台机器上查，足足等了五秒才回来。我在第十毫秒就关了 `done`，这个 Worker 什么时候才能走？

{{< go-fold "把手指停在第十毫秒正在执行的那一行" >}}

还在 `queryPrice(id)` 里面。外面的 `select` 写得再完整，也得五秒以后才能执行。到那时即使没人接报价，Worker 可以顺利退出，但这五秒钟的查询已经做完了。

如果我想省掉的是那次查询，就得让正在等结果的那一层也知道我走了。

{{< /go-fold >}}

## 第一讲　把取消通知传到查价的人手里

### 从关一个 Channel 开始

我可以给 `queryPrice` 多传一个 `done`，再让它继续往下传。接下来又有个要求，页面即使没关，我最多也只等三百毫秒。那我还得把截止时间带进去。等查价出问题想翻日志时，还得知道是哪一次请求。

Go 的 `context` 包把这些经常跟着一次请求走的信息放到了一起。先只看其中我已经会用的部分，关 Channel。

```go
package main

import (
    "context"
    "fmt"
)

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    finished := make(chan struct{})

    go func() {
        defer close(finished)
        <-ctx.Done()
        fmt.Println("worker:", ctx.Err())
    }()

    cancel()
    <-finished
    fmt.Println("main: finished")
}
```

存成 `main.go`，执行 `go run main.go`，能看到两行。

```text
worker: context canceled
main: finished
```

第一次看这段代码，我觉得 `Done` 和 `finished` 起名起得太像了。把两次接收前面的箭头各翻译一遍，就好区分多了。

`<-ctx.Done()` 是 Worker 在等我。它拿到的是一个只读的 `<-chan struct{}`，一旦关闭，接收就可以继续。我要是同时派了三个 Worker，三个都能从这个关闭的 Channel 上读出来。换成往里面发一个空结构体，就只能让其中一个收到这次发送。

`<-finished` 是我在等 Worker。它打印完才会执行延迟调用里的 `close(finished)`，所以主函数的打印一定排在后面。要是把这次等待去掉，从 `cancel()` 返回后主函数就有机会直接跑完，第一行还来不来得及打印都说不准。

{{< go-fold "如果 main 先执行了 cancel，Worker 后启动，会漏掉这次通知吗？" >}}

不会。第四章里读一个已经关闭且没有剩余数据的 Channel，会立即得到元素零值和 `false`。这里我只需要知道能往下执行了，连那个空结构体都不用接。晚来的 Worker 同样能读到关闭状态。

这也解释了为什么 `Done()` 没有直接返回一个布尔值。我可以把这个接收操作放进 `select`，和等报价、等下一批工作写在一起，不用隔几毫秒醒过来问一次。

{{< /go-fold >}}

### 从哪里拿到第一份 ctx

刚才的 `main` 由我自己决定什么时候开始、什么时候结束，所以用 `context.Background()` 做起点。它本身没有截止时间，也不会主动取消，`Err()` 一直是 `nil`。直接在这里等 `<-context.Background().Done()` 会一直阻塞，因为拿到的 Channel 是 `nil`。放进 `select` 则相当于这一项永远选不上。

`WithCancel` 从这个起点派生出一个新的 Context。两个返回值分开用，我把 `ctx` 交给下游，把 `cancel` 留在有权决定这批工作什么时候结束的人手里。这样查价格的人可以知道请求已经结束，却不用拿到取消整个请求的权限。

写 HTTP 接口时，上游已经给我准备好了一份。

```go
func (s *Server) detail(w http.ResponseWriter, r *http.Request) {
    ctx := r.Context()
    price, err := s.queryPrice(ctx, 42)
    if err != nil {
        s.logError(ctx, err)
        return
    }
    fmt.Fprintln(w, price)
}
```

这里先把商品编号写死，省掉读参数和错误响应的代码。对于服务端收到的请求，连接断开被服务端察觉、HTTP/2 请求被取消，或者处理函数返回，都会让这份请求 Context 被取消。点一下关闭页面只是人在浏览器上的动作，服务端能观察到的是连接或请求的变化，中间如果还有代理，时间也未必对得上。

我之前很容易在 `queryPrice` 里面顺手再写一个 `context.Background()`。代码能编译，正常查价也看不出差别。等我退出页面，外面的 `ctx` 收到通知，里面的查询却是从另一个起点出发的，两个之间根本没关系。开头那五秒又得等完。

重构老函数时如果暂时没弄清该接哪一份，可以先用 `context.TODO()` 标一下。它和 `Background()` 一样不会替我找到当前请求，也用不着拿 `nil` 去碰运气。

### 把四个方法放回查价函数

```go
type Context interface {
    Deadline() (deadline time.Time, ok bool)
    Done() <-chan struct{}
    Err() error
    Value(key any) any
}
```

我现在读这个接口，一般按查价的顺序读。出发前想知道最晚等到几点，调 `Deadline()`，先看 `ok`，有期限才拿那个时间点去算 `time.Until(deadline)`。已经开始等了，就在 `select` 里接 `Done()`。它关掉以后，我用 `Err()` 看这次是主动取消了，还是到了截止时间。最后写日志时，用 `Value` 取这次请求的编号。

这里没有 `Cancel()` 方法。回头看 `ctx, cancel := ...` 就知道，能看到这四个方法的人和能调用那个取消函数的人，可以是两拨人。

## 第二讲　我给查价留了两百毫秒，实际还能等多久

假设整个商品详情页从进服务开始算，最多等三百毫秒。前面查用户信息、算会员等级花了两百二十毫秒。轮到我查价格，我又写了个两百毫秒的超时。

```go
func lookup(parent context.Context, db *sql.DB, id int) (int, error) {
    ctx, cancel := context.WithTimeout(parent, 200*time.Millisecond)
    defer cancel()

    var price int
    err := db.QueryRowContext(ctx,
        "SELECT price FROM goods WHERE id = ?", id).Scan(&price)
    return price, err
}
```

这里用的是支持 `?` 占位符的数据库驱动。`QueryRowContext` 把这份 `ctx` 带进查询，`Scan` 负责把那一列读进 `price`，查询出错也会在这里拿到错误。现在把进入服务的时刻记成 0。

{{< go-walk "把两次超时都换成从请求开始算的时刻" >}}
WithTimeout(request, 300ms)|请求:*0ms 进入,300ms 截止/查价:还没开始|先在同一条时间轴上标出整个请求的截止点。
lookup(parent, db, 42)|请求:已过 220ms,*还剩 80ms/查价:*220ms 开始|前面花掉的时间也算在三百毫秒里面。
WithTimeout(parent, 200ms)|请求:300ms 截止/查价:希望等到 420ms,*实际截止 300ms|从现在往后数两百毫秒会越过父级期限，只能取较早的那个。
到达 300ms，查询还在等|请求:*期限已到/查价:*收到取消通知|从查价开始到父级截止只有八十毫秒。实际返回还要看查询何时能停下来。
{{< /go-walk >}}

我以前容易直接拿 `min(300, 200)` 算出两百毫秒。两个数的起点都不一样，这么比当然不行。要么比绝对时刻 `min(300, 220+200)`，要么比剩余时长 `min(300-220, 200)`。这两个算式一个得三百，一个得八十，讲的是同一件事。

### WithCancel 也会有截止时间吗

我最早记这几个函数时，给 `WithCancel` 写的注释是「手动取消，没有超时」。拿刚才那个 `parent` 传进去，这句注释就少了很重要的半句。

```go
func check(parent context.Context) {
    child, cancel := context.WithCancel(parent)
    defer cancel()

    p, pok := parent.Deadline()
    c, cok := child.Deadline()
    fmt.Println(pok, cok, p.Equal(c))
}
```

{{< go-fold "传入带三百毫秒期限的 parent，三个布尔值分别是什么？" >}}

`true true true`。`WithCancel` 自己没有新增一个截止时间，父级已经有的期限还在。就算我一直不手动调用 `cancel`，父级超时，子级一样会收到通知。

如果我想说「从现在开始最多再等两百毫秒」，用 `WithTimeout`。如果订单上已经有个明确的过期时刻 `expiresAt`，用 `WithDeadline(parent, expiresAt)`，免得每一层都重新从头计时。两种写法都得服从更早的父级期限。

{{< /go-fold >}}

### 同时查库存和价格，只停其中一个

把前面的时间改一下，两项查询从第零毫秒一起做。库存很快能查到，给它五十毫秒。价格需要问商家，给它两百毫秒。

```text
request  300ms
├── stock   50ms
└── price  200ms
    └── merchant  只用了 WithCancel
```

假设库存一直没回来，到第五十毫秒，`stock.Err()` 变成 `context.DeadlineExceeded`。这时候我从 `price` 上看，`Err()` 还是 `nil`，商家也能接着查。库存和价格各自从请求派生，库存这一支超时，消息没有往上走到请求，更不会绕到隔壁去。

再过二十毫秒，假设用户断开连接，服务端取消了 `request`。这次价格和商家都会跟着取消，`Err()` 都是 `context.Canceled`。库存呢？它已经以超时结束了，再查仍然是 `context.DeadlineExceeded`。**同一个 Context 第一次确定下来的取消原因会保留。**

那如果商品缺货我就不想再查价格呢？缺货是库存查询给我的业务结果。得由拿到这个结果的上层决定，取消两项查询共同使用的那份 Context。后面用 `errgroup` 做的就是类似的事。

### 提前查完了，还要执行 defer cancel() 吗

假设查价只用了三毫秒，`Scan` 成功就返回了。我容易觉得既然没超时，`cancel` 留着让它到点自己执行就行。可调用方还在用父级，这次派生出来的计时器、父级为了通知子级保留的关联，都可能继续存在。一次只剩几十毫秒感觉不到，循环里接连做几千次就不一样了。

我会在拿到 `cancel` 后紧跟一句 `defer cancel()`，这样查到价格、没查到商品、扫描出错，走哪个 `return` 都能及时清理。即使已经超时，再调用也没问题。刚才查到的价格已经装进了局部变量，返回时取消这次查询也不会把它清零。

把这两行挪到一个大循环里就得留意了。`defer` 要等所在函数返回才执行。像上面那样把单次查询抽成 `lookup`，每次调用结束就能清理一次。如果函数交出去的是还要继续读的 HTTP 响应体，情况又不同，读到一半就取消会影响后面的读取。谁负责把这次工作做完，谁就得把取消安排在合适的地方。

## 第三讲　日志里那串请求编号，怎么一路传到数据库

假设两个用户同时点进了 42 号商品。第一条日志写着查库存成功，第二条写着查价超时，第三条又说查价只用了三毫秒。只看商品编号，我连超时的是哪个请求都分不出来。

最直接的办法是在入口给每一次请求分个编号，比如这次叫 R17，下次叫 R18。每到一个地方，打日志时把编号也带上。只有商品详情一个接口时，我给三个函数各加个 `requestID string` 参数也能用。再往下看，算折扣的函数只是拿两个数字算结果，现在为了它偶尔调用的日志函数，也要多收一串自己根本用不到的编号。

我在这里才用到了 Context 的第四个方法。

### 同一个名字，怎么前面查出来 Tom，后面变成 Jerry

先拿字符串当键，把查找过程跑一遍。

```go
root := context.Background()
a := context.WithValue(root, "name", "Tom")
b := context.WithValue(a, "role", "admin")
c := context.WithValue(b, "name", "Jerry")

fmt.Println(a.Value("name"))
fmt.Println(b.Value("name"))
fmt.Println(c.Value("name"))
fmt.Println(c.Value("role"))
fmt.Println(a.Value("role"))
```

我最开始把它想成三个函数共用一张 map。照这么想，第三次把 name 改成 Jerry 后，前面两次读取也该是 Jerry。可这段代码里我从来没写过 `a["name"] = "Jerry"` 这样的赋值。每次 WithValue 都交回来一份新的 Context，手里的 a 还是原来的 a。

```text
创建方向   root ───→ a ──────→ b ──────→ c
本层保存   无        name=Tom   role=admin  name=Jerry
查找方向   root ←─── a ←────── b ←────── c
```

我把自己放到最后一个函数里，现在手里只有 c。问它 name 是什么，它自己就存着 Jerry。问它 role 是什么，这一层没有，往回走一步到 b，找到 admin。这两次压根不需要再走到 a。反过来只拿到 a 的函数，连 b 存不存在都不知道。

{{< go-context-chain >}}

我建议把起点换成 a，查一次 role。到 root 都没找到，得到 nil。再选 c 查 missing，这次把中间几层全走完，还是 nil。至于 b 查 name，它自己只记了 role，要退回 a 才能答 Tom。

所以五行依次是 `Tom`、`Tom`、`Jerry`、`admin`、`<nil>`。前面两行还在输出 Tom，是因为后面新增的同名键只对从 c 出发的查找起作用。把 c 交给下游，它读到的是 Jerry。把 b 交给旁边记录审计日志的函数，那里读到的依然是 Tom。

### 两个包都用 id 当键，会发生什么

拿刚才的例子换两个名字。网关想记一次请求的编号，用户模块想记用户编号。写这两个模块的人都觉得自己存的东西就叫 id。

```go
ctx := context.WithValue(context.Background(), "id", "R17")
ctx = context.WithValue(ctx, "id", int64(42))
fmt.Println(ctx.Value("id"))
```

打印 42。R17 没丢，问题在于我再拿这个 ctx 向上问 id，先碰到 42 就停了。日志库要的是字符串，它现在拿到的是整数。如果直接写 `ctx.Value("id").(string)`，这一次日志都没打出来，程序先 panic 了。

`Value` 的返回类型写作 `any`，意思是里面可以装不同类型的值。下游想按字符串用，得检查这次拿到的究竟是不是字符串。`id, ok := value.(string)` 的第二个结果可以告诉我有没有认对。这个写法叫类型断言，第七章拿出来单独讲。

我把请求编号的写入和读取都收进一个小包，调用方连键长什么样都不需要记。

```go
package requestid

import "context"

type key struct{}

func With(ctx context.Context, id string) context.Context {
    return context.WithValue(ctx, key{}, id)
}

func From(ctx context.Context) (string, bool) {
    id, ok := ctx.Value(key{}).(string)
    return id, ok
}
```

为什么每次重新写一个 `key{}`，还能找到上次塞进去的值？我又回到第一章学过的空结构体。这里的 key 是一个自己定义的类型，里面没有字段，同一个类型的两个零值相等。另一个包即便也写 `type key struct{}`，定义出来的类型不同，放进接口比较时就区分开了。

要是两个包都偷懒，直接把 `struct{}{}` 当键，它们用的又是同一种空结构体了。还有个容易忽视的地方，同一个包里要存两个值，也不能两次都用 `key{}`。可以分别定义 `traceKey` 和 `userKey`，也可以用同一个私有类型的两个不同常量。

{{< go-fold "既然每次查找都能用一个键，能不能把请求参数全塞进去？" >}}

我试着把查价的函数签名缩成了 `func Quote(ctx context.Context) (int, error)`。过了一会儿想给它写个测试，光看签名我已经不知道商品号该填在哪儿，币种要用什么类型，漏一个字段又会怎么样。还得进函数里面把每次 Value 调用翻出来。

现在我会把它写成 `func Quote(ctx context.Context, productID string, currency string) (int, error)`。漏传币种的时候编译器直接提醒我。请求编号留在 ctx 里，即使某个测试没设置编号，照样能测价格计算。

判断时我会想一下，单独抽出这次调用，我能不能说清楚它需要什么输入。支付金额、订单号、商品号这些数据本来就要参与业务判断，我更愿意让它们在参数里看得见。

{{< /go-fold >}}

### 同一个 Service 会接待很多人

假设查价客户端建起来比较贵，我在程序启动的时候建一次，后面反复用。为了省去传参数，我还顺手给它加了个字段。

```go
type PriceService struct {
    db  *sql.DB
    ctx context.Context
}
```

第一位用户进来，我把 `r.Context()` 存进 `s.ctx`。第二位进来时又覆盖了一次。第一位刚准备查库，去字段里一拿，已经换成了第二位的 Context。现在第二位把页面关掉，第一位的价格也可能查不出来。

如果两个请求同时读写字段，上一章的数据竞争又回来了。就算给字段读写都上了锁，第一位仍然可能在第二位写完之后才来拿。这个字段只有一个位置，却想同时记下许多不同请求。

解决办法很直接，连接池留给整个服务共用，ctx 跟着每次调用走。

```go
type PriceService struct {
    db *sql.DB
}

func (s *PriceService) Quote(ctx context.Context, id int) (int, error) {
    return lookup(ctx, s.db, id)
}
```

同一次请求里查价格、查库存的两个 goroutine 可以共用一份父 Context。假如我用 WithValue 存进去的是一张 map，两个人再一起改这张 map，仍然要按第三章、第五章的方法管好读写。Context 能让两个任务安全地取到同一个对象，拿到之后怎么改要另外考虑。

## 第四讲　取消以后，我到底什么时候能收工

### 我把 defer cancel 写上了，程序怎么还在等

```go
func run() {
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    var wg sync.WaitGroup
    wg.Add(1)
    go func() {
        defer wg.Done()
        <-ctx.Done()
        fmt.Println("worker 收尾")
    }()
    wg.Wait()
    fmt.Println("finished")
}
```

这几句放在各自的小例子里我都能讲。创建时记得 defer cancel，启动前 Add，退出时 Done，主流程最后 Wait。接起来之后却一句话也印不出来。

{{< go-fold "从 wg.Wait() 往前倒推，谁能让它返回？" >}}

要让 Wait 返回，工人得先执行 `wg.Done()`。它用的是 defer，得等这个匿名函数准备返回。可现在它正卡在 `<-ctx.Done()`，等我调用 cancel。我把 cancel 也放在了 defer 里，得等 run 准备返回。绕了一圈又回到 Wait。

如果单独在 main 里调用这段代码，程序里再没有能推进工作的任务，就可能看到 Go 的死锁报告。放进一个还在处理其他请求的 HTTP 服务里，常见的表现是这一条请求一直挂着。

{{< /go-fold >}}

这里最小的改动是在 `wg.Wait()` 上面加一行 `cancel()`。原来那行 defer 可以继续留着处理其他提前返回的路径。我按「先 Wait」「先 cancel」「只 cancel」三个顺序各走一遍。

{{< go-context-cancel >}}

`ctx.Done()` 返回通道，让工人等通知。`wg.Done()` 则是在工作结束时把计数减一。这两个名字刚好都叫 Done，写错一个，整个等待方向都反了。

还得看 Done 放在什么位置。假设任务退出前要把日志缓冲区里的内容写完，我先登记 `defer wg.Done()`，再登记 `defer flush()`，退出时先 flush 再减计数。两句对调，主流程就可能在日志写完以前继续走。第一章学的 defer 顺序终于在这里用上了。

### 怎么让一个失败的查询叫停另外一个

回到商品详情。价格、库存都得查到才能显示购买按钮。库存查到一半就报错，我想让价格那边也提前结束，还得把库存出错的原因交给调用者。

自己写也行。用 WaitGroup 等两个人，单独存第一份错误，决定谁有权写这份错误，再调用 cancel。第五章讲过 `sync.Once`，用它刚好能让第一个报错的人做一次记录和通知。写了几次这样的组合后，我开始用扩展包 `golang.org/x/sync/errgroup`。

```go
type Detail struct {
    Price int
    Stock int
}

func detail(ctx context.Context, id int) (Detail, error) {
    g, workCtx := errgroup.WithContext(ctx)
    var d Detail

    g.Go(func() error {
        price, err := queryPrice(workCtx, id)
        if err != nil {
            return fmt.Errorf("查价格: %w", err)
        }
        d.Price = price
        return nil
    })
    g.Go(func() error {
        stock, err := queryStock(workCtx, id)
        if err != nil {
            return fmt.Errorf("查库存: %w", err)
        }
        d.Stock = stock
        return nil
    })

    if err := g.Wait(); err != nil {
        return Detail{}, err
    }
    return d, nil
}
```

这里两个查询都接收 Context 和商品号，返回整数与错误。第一次看 `g.Go` 的时候我一直在找外面的 go 关键字。其实任务组收到函数后就会安排它在新的 goroutine 里运行。我只需要在函数结束时告诉它有没有错。

`d` 这一个结构体怎么能让两个 goroutine 同时写？价格只碰 `d.Price`，库存只碰 `d.Stock`，两个位置各有各的写入者。我在 Wait 返回后才把整个 d 交出去。如果两人都往 `d.Messages` 这个切片追加，或者有人为了调试在中途打印整个 d，这个理由就不成立了。

{{< go-walk "库存一秒报错，价格本来要查五秒" >}}
g.Go 启动两项查询|库存:查询中/价格:查询中/主流程:*Wait|两项查询都拿到同一个 workCtx。
第 1 秒库存失败|库存:*连接错误/价格:收到取消信号/主流程:Wait|任务组记下第一个错误，取消派生出来的 workCtx。
价格支持取消|库存:已返回/价格:*清理后返回/主流程:准备返回|价格查询结束，任务都交代完了。Wait 交回先前的库存错误。
换一种写法，价格忽略取消|库存:第 1 秒已返回/价格:*仍在等待/主流程:Wait|从第 1 秒重新推演。价格函数内部若根本没接收取消信号，仍要等它自己结束。
第 5 秒价格终于返回|库存:已返回/价格:已返回/主流程:*拿到库存错误|两次拿到的第一个错误相同，花的时间却可能差了将近四秒。
{{< /go-walk >}}

**什么时候知道出错，什么时候能把整组任务交回去，是两个时间点。** 我原来看到第一个任务报错会触发取消，就以为 Wait 也会立刻返回。其实后面还有人在用 d，主流程得等他们都退出，才能放心拿走结果。

### 两个查询都成功了，怎么下一次调用反而报取消

```go
g, workCtx := errgroup.WithContext(ctx)
// 把价格和库存查询加进 g
if err := g.Wait(); err != nil {
    return err
}
return saveView(workCtx, id)
```

这里有个特别容易在重构时留下的问题。上面两处本来在用 ctx，改成并发后，我把下面的 saveView 也顺手换成了 workCtx。现在两个任务都顺利完成，保存浏览记录却立刻报 `context canceled`。

WithContext 派生出来的这一份只跟这组任务一起用。第一个非 nil 错误会让它取消，**即使全成功，Wait 返回时它也会被取消**。后面还属于当前请求的操作，应该用仍然有效的父级 `ctx`。如果用户已经离开，父级也取消了，那就再考虑这条浏览记录值不值得单独留一个后台任务来写。

再反过来想，父级取消是否就一定会让 `g.Wait()` 返回一个错误？Wait 收集的是任务自己的返回值。如果两项任务都忽略取消、照常返回 nil，Wait 也能是 nil。要把中途放弃这件事告诉调用方，任务得把自己遇到的错误交出来。

### 查一百个商品，十个一批和同时最多十个有什么差别

```go
func allPrices(ctx context.Context, ids []int) ([]int, error) {
    g, workCtx := errgroup.WithContext(ctx)
    g.SetLimit(10)
    prices := make([]int, len(ids))

    for i, id := range ids {
        if workCtx.Err() != nil {
            break
        }
        i, id := i, id
        g.Go(func() error {
            if err := workCtx.Err(); err != nil {
                return err
            }
            p, err := queryPrice(workCtx, id)
            if err != nil {
                return err
            }
            prices[i] = p
            return nil
        })
    }
    if err := g.Wait(); err != nil {
        return nil, err
    }
    if err := ctx.Err(); err != nil {
        return nil, err
    }
    return prices, nil
}
```

我先拿十个名额出去用。前九家都要两秒，第十家只用了五十毫秒，空出来一个位置，第十一家就能开始了。要是每十个一批，每批都先 Wait 再发下一批，第十一家得跟着前九家一起等两秒。

满十个以后，提交下一项的 `g.Go` 本身也会等空位。所以我在提交前看一次取消状态，真的拿到名额进入函数时再看一次。结束后检查父级，能把没提交完就收到取消的情形也处理掉。至于那句 `i, id := i, id`，是在每轮给闭包留自己的副本。采用 Go 1.22 起的循环变量写法，外面已经用了 `:=`，这里可以省掉。

结果有多长一开始就知道。把每个位置留给对应的商品，就不用再抢着 append，后返回的商品也不会被排到列表末尾。第二章那道并发写切片的题，到这里才有了完整的写法。

如果我做的是比价页，五家商户里有一家超时，另外四家依旧能展示。此时我会让每家把自己的报价和错误写进对应的结果项，单家查不到不必让整个任务组失败。什么时候让任务返回非 nil 错误，先看这次失败是不是已经让整批结果没法用了。

### 同一个请求，网关、RPC、数据库各拿多少时间

我给商品详情接口定了 500 毫秒。网关验证身份和解析参数用了 80 毫秒，业务服务先查目录用了 120 毫秒。轮到数据库补价格时，我很容易又写一次 `WithTimeout(ctx, 500*time.Millisecond)`。

我把所有时间都写成从入口起算的毫秒数，马上能看出区别。

| 位置 | 到达时刻 | 自己想要的时长 | 实际最晚到哪 |
| --- | ---: | ---: | ---: |
| 入口 | 0 | 500 | 500 |
| RPC 发起 | 80 | 450 | 500 |
| 目录返回后查库 | 200 | 500 | 500 |
| 再给数据库单独设上限 | 200 | 150 | 350 |

同一个父请求下，往下给五百毫秒，不能把整个请求延长到七百。要是我觉得数据库最多只值得花一百五十毫秒，就能再收紧。留出来的时间可以拿来组装结果、记录失败原因或者返回缺少价格的商品详情。

```go
func lookup(ctx context.Context, db *sql.DB, id string) (int64, error) {
    qctx, cancel := context.WithTimeout(ctx, 150*time.Millisecond)
    defer cancel()
    var cents int64
    err := db.QueryRowContext(qctx,
        "SELECT price_minor FROM products WHERE id = ?", id,
    ).Scan(&cents)
    return cents, err
}
```

我会把这里的 `qctx` 改成 `ctx` 试一次。父请求还在，数据库自己的 150 毫秒预算没传下去。再改成 `context.Background()`，这回连用户离开的信号也丢了。上面虽然创建了一份很漂亮的期限，下面干活的人根本没收到。

### 同一个 ctx 到了另一个进程，还会是原来那份吗

函数调用时传进去的接口值，确实能沿着同一条父链找。RPC 的另一头可能在另一台机器上，它拿不到我进程里那根指针。跨网络要把约好的信息带过去，下游再用自己的请求上下文承接。

例如我手里的请求号叫 `requestID`，发送请求时显式写到双方约定的元数据里。下游从可信入口取得它，再放进自己的上下文。期限和取消要看协议与框架是否支持传递。即使下游日志里有同一个编号，也不能说明下游一定知道上游已经取消。

**我会怎么验证？** 在测试服务里让下游进入处理函数后通知上游已经开始，再等待 `r.Context().Done()`。上游收到开始信号以后主动取消，记录下游有没有退出、用了多久。然后在中间加一层代理再跑一次。这样就能区分同进程的取消已经生效，还是整条网络路径都接通了。

### 页面上的三样信息不一定同生共死

商品详情、库存、推荐列表一起查询。详情不存在，就不用继续展示，其他任务可以停。推荐失败时却没必要让用户连商品都看不到。三件事都塞进同一组，碰见任何错误都返回给 `errgroup`，等于提前把这三个结果约成缺一不可。

我会先给失败分类。详情和当前报价是下单必须的信息，缺失时不能下单。推荐只影响页面丰富程度，可以在自己的任务里记录失败，返回空列表和不可用标记。库存未知不该直接显示成零库存，因为售罄和系统没查到会让用户做不同选择。

{{< study-aside "支付已经受理，能把原请求里的取消去掉继续跑吗？" >}}

假设请求在网关只剩几十毫秒，支付服务已经接受了一笔需要跟进的交易。直接把调用方的退出当成交易取消，可能丢掉后续验单。给一个匿名 goroutine 换成永不取消的上下文，又无法在实例重启后找回它。

我会先把任务标识和现在的状态落到可靠存储。服务自己管理的工作者按标识接手，每次查询有自己的期限，停机时能停止领取新任务。失败后留下一次检查时间。这样即使旧进程倒在查询途中，新进程也知道该查哪笔单。

有时只想在请求结束后多记一条日志，丢了还能接受。`context.WithoutCancel` 可以沿用原有的值，断开父级取消和期限。若用它做短收尾，我还会再加一个明确的 `WithTimeout`，避免把整条请求值链无限期保留下来。

{{< /study-aside >}}

## 第五讲　把四道题连起来做一遍

这四道题放在同一次请求里看。先弄清手里的 ctx 是从哪里来的，再判断取消会传给谁，最后看还有几个任务没退出。

### Q1　同一个键到底读到谁的值

```go
a := context.WithValue(context.Background(), "name", "Tom")
b := context.WithValue(a, "role", "admin")
c := context.WithValue(b, "name", "Jerry")
```

依次从 a、b、c 取 name，再从 c 和 a 取 role，写出五个值。现在我把 `c` 换成 `d := context.WithValue(c, "name", "")`，从 d 查 name，能不能跳过空字符串继续去找 Jerry？

### Q2　两个包拿到同一个请求

日志包用字符串 `"id"` 放入 R17，用户包拿同一个键放入整数 42。取日志编号时写 `id, ok := ctx.Value("id").(string)`。这时两个结果分别是什么？换成两个包各自定义的空结构体类型后呢？要是用切片作为键又会怎样？

### Q3　能不能等任务全结束了再取消

```go
ctx, cancel := context.WithCancel(context.Background())
var wg sync.WaitGroup
wg.Add(1)
go func() {
    defer wg.Done()
    <-ctx.Done()
    fmt.Println("closing")
}()
wg.Wait()
cancel()
fmt.Println("finished")
```

哪一行先卡住？怎么保证先打印 closing 再打印 finished？如果我把 Wait 整行拿掉，能保证哪一行先打印吗？

### Q4　价格、库存和一次后续请求

用 `errgroup.WithContext` 并发查询价格与库存。库存第 1 秒返回错误，价格第 5 秒才能查完。价格分别用 `time.Sleep` 和能监听 Done 的等待方式时，Wait 的返回时间会有什么不同？如果两个都成功，后续记浏览记录应该传哪份 ctx？把查询规模扩大到每次一百个、十个请求同时进来，每组限制十个，服务总共最多可能并发多少项查询？


{{< go-fold "Q1　把没找到和找到了空字符串分开" >}}

五个结果是 Tom、Tom、Jerry、admin、nil。从 d 查 name 能找到一个字符串，只不过它的内容是空的。查找已经结束。用逗号 ok 断言成 string 得到空串和 true。不存在的键返回 nil，断言得到空串和 false。只看第一个返回值，我又分不清免费商品和没有报价了。

{{< /go-fold >}}

{{< go-fold "Q2　两个包都把自己的类型叫 key，可以吗？" >}}

最先找到整数 42，断言成 string 失败，结果为空字符串和 false。换成两个包各自定义的私有类型，它们的键能区分开，日志包用自己的键得到 R17 和 true。切片不可比较，传给 `WithValue` 作键会 panic。第三章判断 map 的键能不能用，这里可以沿用同样的检验方法。

我还会查一眼冲突发生在哪里。换掉本地 Context 的键解决了程序内的覆盖。如果另一个进程压根没收到追踪号，就得看出站请求有没有写入约定的请求头，对端有没有读出来。把一个 Go 值放进 Context 不会自动替我改 HTTP 报文。

{{< /go-fold >}}

{{< go-fold "Q3　两条执行流程谁先跑并不确定，互相等的结果却一样" >}}

主流程卡在 Wait，后台任务卡在 Done。哪一边先到没有保证。先调用 cancel，再 Wait，任务读到关闭信号，打印 closing 后才执行延迟的 Done。主流程等计数归零才打印 finished。

去掉 Wait 就没有第二次交接，主流程可能先打印，甚至可能先退出。一个很短的关闭动作不能用来推断对方已经写完文件、退还连接或者发完最后一条日志。

{{< /go-fold >}}

{{< go-fold "Q4　把第一个错误、最后一次返回和组外工作分三行写" >}}

库存错误先交给任务组，派生 Context 随即取消。`time.Sleep` 不会因为外面调用了 cancel 提前醒，任务组可能要等到第 5 秒。另一种写法在等待时也监听 Done，就有机会在第 1 秒附近结束。两次 Wait 给我的都是最先上报的库存错误。

后续请求继续用原来的父级。每组上限 10，十组可以同时占用 100 个查询名额。要保护同一个商家，还得让不同请求共享针对这个商家的并发限制。例如进程里共用一个容量为 10 的通道，申请名额时也同时等 ctx.Done，拿到后用 defer 归还。

{{< /go-fold >}}

{{< study-aside "延伸阅读 · 从 Gin 请求把取消传到数据库" >}}

**从 Gin 传递标准 context 到 service**

```go
package main

import (
    "context"
    "net/http"

    "github.com/gin-gonic/gin"
)

type UserService struct{}

func (s *UserService) GetUser(ctx context.Context, id string) (string, error) {
    // 这里后续可以把 ctx 传给 DB、Redis、RPC
    return "user-" + id, nil
}

func main() {
    svc := &UserService{}

    r := gin.Default()

    r.GET("/users/:id", func(c *gin.Context) {
        id := c.Param("id")

        user, err := svc.GetUser(c.Request.Context(), id)
        if err != nil {
            c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
            return
        }

        c.JSON(http.StatusOK, gin.H{"user": user})
    })

    r.Run(":8080")
}
```

**GORM 怎么传 context？**

GORM 支持：

```go
db.WithContext(ctx)
```

这样数据库操作就可以感知 context 的取消和超时。

在 Web 请求中，应该把请求的 context 传到 service，再传到 repository。

例如：

```go
func (r *UserRepo) FindByID(ctx context.Context, id uint) (*User, error) {
    err := r.db.WithContext(ctx).First(&user, id).Error
}
```

这样如果客户端断开、请求超时、服务关闭，下游 DB 查询也有机会取消。

面试里可以这样回答：

GORM 操作应该使用 WithContext(ctx)，并且 ctx 应该从 HTTP 请求一路传到 repository。这样可以统一控制超时和取消，避免请求已经结束但数据库查询还在跑。

{{< /study-aside >}}

## 费曼复盘

{{< study-aside "1　a 写 name=Tom，b 加 role=admin，c 再写 name=Jerry。依次查三层名字、c 的角色和 a 的角色。" >}}

**原答摘录 · 25/25**

> 五行依次输出的是：Tom、Tom、Jerry、admin、&lt;nil&gt;。其中 a.Value("name") 直接在 a 身上找到 Tom；b 自己只有 role，顺着父节点往上问 a 找到 Tom；c 自己身上就有新贴的 name = Jerry，直接命中并遮蔽了 a；…

**回看**　我沿着父链找到了最近的值。

**现在的回答**　Tom、Tom、Jerry、admin、nil。子节点的覆盖只影响自己和后代。

**换个条件**　从 b 再派生一条支线呢？

它看见 Tom，不能横着找到 c。

{{< /study-aside >}}

{{< study-aside "2　两个包都用字符串 id，当成用户号和订单号，怎么防止覆盖？" >}}

**原答摘录 · 24/25**

> 三行依次输出的是：user-1001、order-2002、&lt;nil&gt;。因为 WithValue 接收的 key 类型是 any（接口类型），而 Go 判断两个接口值是否相等时，要求“动态类型完全相同”并且“动态值也相等”；…

**回看**　我想到区分名字，还可以用不同的键类型。

**现在的回答**　各包用私有定义类型做键，通过小函数存取。字符串内容一样，动态类型不同也不会相等。

**换个条件**　用 type Key = string 呢？

别名仍是 string，不能靠它隔离。

{{< /study-aside >}}

{{< study-aside "3　worker 等 Done，主函数 defer cancel 后立即 Wait，能退出吗？" >}}

**原答摘录 · 25/25**

> 永久阻塞并触发死锁崩溃（fatal error: all goroutines are asleep - deadlock!）。原因在于主协程和后台 Worker 形成了典型的“循环等待”：主协程先执行了 wg.Wait()，死死等着后台协程跑完触发 defer wg.Done()；…

**回看**　我找到了相互等待，但整个进程是否报死锁还取决于其他任务。

**现在的回答**　没有别的取消来源时两边都在等。先 cancel 再 Wait，通知与等待各管一步。

**换个条件**　只 cancel 就马上读结果？

任务可能还没退出，要等完成同步。

{{< /study-aside >}}

{{< study-aside "4　库存一秒报错，价格查五秒，errgroup 的 Wait 何时返回？" >}}

**原答摘录 · 25/25**

> G.wait不会在第1秒立立刻返回，因为err group严格遵守等所有已派出去的子携程全部退干净再收尾的原则，所以说哪怕库存查询在第1秒就报错，取消了group ctx g.wait依然会老老实实的等价格查询也返回之后才取消阻塞啊，避免子携程还在后台乱跑啊，读写共享变量，…

**回看**　我把发出取消和全部退出分开了。

**现在的回答**　支持取消的价格查询能尽早退出，否则仍可能等到第五秒。

**换个条件**　如果允许缺库存仍显示价格？

把库存失败降为局部结果，别让它取消仍然需要的查询。

{{< /study-aside >}}

<a id="临场追问"></a>

## 模拟面试　从查商品到付款

**面试官：商品页总共只能等 300ms，为什么查价服务也给 300ms 还会超时？**

我会先查这两个数字是从哪个时刻开始算的。网关处理身份信息、路由转发和排队都要花时间。子调用开始时先看父级还有多少时间，再留一点给组装结果、编码和返回。假如只剩八十毫秒，我还准备给前端留二十毫秒，那么这次调用最多再用六十毫秒。我会把实际传下去的截止时刻和耗时放到同一条请求记录里。

**面试官：这次失败了，再试两次？**

我会看错误类型和操作内容。查价这种读取遇到短暂的网络故障，可以在剩余时间里安排一次重试。连第二次请求都等不完就直接返回。重试前那段等待也能写成可以取消的形式。

```go
func pause(ctx context.Context, delay time.Duration) error {
    timer := time.NewTimer(delay)
    defer timer.Stop()
    select {
    case <-ctx.Done():
        return ctx.Err()
    case <-timer.C:
        return nil
    }
}
```

要是入口、商品服务、下游客户端每层都把一次调用做成最多三次尝试，最下面可能接到 `3 × 3 × 3 = 27` 次。我会把重试集中在了解业务含义的一层，确认整条链路受同一份剩余时间约束。

**面试官：换成支付，用户点完确认就关了页面。还沿用刚才那段重试吗？**

查价多读一次，通常只是多了一次访问。支付请求发出去以后，客户端可能赶在确认结果回来前断开。收费方已经处理完，和收费方压根没收到，在我这里都可能只留下一个超时错误。

我会先按原来的订单号或交易标识查状态。已经支付成功，接着核对服务有没有开通。结果仍未知，先保留处理中状态，按原交易继续核对。确认失败以后，再看原授权和业务重试规则允不允许重新发起。一个 `context deadline exceeded` 本身不够决定下一次资金操作。

**面试官：那就另起一个 goroutine，用 Background 接着做验单？**

我最早也会这么写，直到把进程重启加进题目里。后台任务刚启动，进程就被替换，内存里刚才安排的工作谁都不知道。要是交易已经确认，验单又是必须完成的事，服务要先留下能恢复的交易记录和待处理状态。后台消费者拿着交易号去做，自己设置超时，失败能重试，重复收到也能识别已经开通的权益。

现在我会把用户离开商品详情页和付款后离开分开处理。第一种情况，没人在等价格了，把下游还在做的查询停掉就好。后一种情况，用户不再等页面返回，但还在等他买到的服务。两件事有各自的结束时间。

## 下次我会怎么检查自己的代码

我会从入口一路往下找，看看哪一行换掉了父级，哪一次阻塞没有办法离开，谁最后负责等这一批人把东西收拾好。要是到了 HTTP 或数据库那一层，前面传了五六个函数的 ctx 却根本没用上，就先改那里。

这一章一直在传 `context.Context`，我能调它的四个方法，却从来不用管前面拿到的到底是加了期限、带了编号，还是能手动取消的那一种。下一章我想照着这种用法，把订单里的支付渠道也换一换，看看怎样才能在测试里不碰真实的支付平台。



参考 [context 包](https://pkg.go.dev/context)、[请求与 Context](https://pkg.go.dev/net/http#Request.Context)、[取消数据库操作](https://go.dev/doc/database/cancel-operations)、[errgroup](https://pkg.go.dev/golang.org/x/sync/errgroup)。

## 收尾速记

把 ctx 沿调用方向交给下游，返回时释放资源，查清谁负责等退出。

[回到本章双栏速查纸](../06-context-a4.html) · [上一章 · Sync](../05-sync/) · [下一章 · Interface](../07-interface/) · [回到目录](../)
