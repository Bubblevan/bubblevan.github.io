---
title: "07 · Interface｜明明返回了 nil，为什么还进了错误分支？"
weight: 7
description: "从一次余额检查开始，拆开 error 里的类型和值，试着给支付渠道换接收者、做类型断言，再给订单服务写一组不会真的扣钱的测试。"
---

{{< go-paper >}}

[完整学习](#开始学习) · [费曼复盘](#费曼复盘) · [临场追问](#临场追问) · [收尾速记](#收尾速记)

**用同一份订单接不同渠道**

先掌握隐式实现、方法集、typed nil。再试着解释断言和转换。想往下追，可以看接口方法分派。

<a id="开始学习"></a>


我给下单加了个余额检查。账户里有 500 分，买一件 100 分的商品，钱肯定够。我把余额不足的情况交给一个专门的错误类型来描述，这样页面上还能告诉用户差多少钱。

```go
package main

import "fmt"

type PaymentError struct {
    Short int64
}

func (e *PaymentError) Error() string {
    return fmt.Sprintf("余额还差 %d 分", e.Short)
}

func check(balance, amount int64) error {
    var e *PaymentError
    if balance < amount {
        e = &PaymentError{Short: amount - balance}
    }
    return e
}

func main() {
    err := check(500, 100)
    if err != nil {
        fmt.Println("余额检查失败")
        return
    }
    fmt.Println("可以支付")
}
```

这段程序会打印 `余额检查失败`。

我先怀疑自己把小于号写反了。顺着条件往下走，`500 < 100` 不成立，整个函数里只有一行会给 `e` 赋值，偏偏这一行还跳过去了。于是我在 `return e` 前面打了一行日志，又在拿到 `err` 的地方打了一行。

```go
// check 里，返回之前
fmt.Printf("e   %T  %t\n", e, e == nil)

// main 里，接到返回值之后
fmt.Printf("err %T  %t\n", err, err == nil)
```

```text
e   *main.PaymentError  true
err *main.PaymentError  false
```

这两行里我最容易忽略的地方在函数签名。`e` 是个指针，`check` 承诺返回的却是 `error`。把中间省掉的那次赋值补出来，就只剩两行代码要看了。

```go
var e *PaymentError
var err error = e
```

## 第一讲　从一根空指针到一个有内容的 error

第一章写函数时，遇到错误我已经会用 `if err != nil` 了。当时经常跟它一起出现的是 `errors.New("余额不足")`。现在换成自己写的 `PaymentError`，我连 `errors` 包都没导入，Go 怎么知道它也能当错误用？

### 我给它加了哪个方法

Go 里 `error` 的定义很短。

```go
type error interface {
    Error() string
}
```

读这几行，我会先把自己放到接收错误的那一边。假设我要把失败原因写到日志里，库存不足可能要显示还剩几件，余额不足可能要显示还差多少钱。要是我得先认识每种错误里的字段，光是打日志就得写一长串判断。

现在我只管调用 `err.Error()`，拿回一段字符串。差额怎么算、用什么单位显示，由写这个方法的人处理。

```go
e := &PaymentError{Short: 80}
var err error = e
fmt.Println(err.Error()) // 余额还差 80 分
```

`*PaymentError` 有一个叫 `Error` 的方法，不需要额外的参数，返回一个字符串。对照着上面的定义看，要求全满足了。Go 把这种关系叫作**实现了接口**。我不用去改 `error` 的定义，也不用在 `PaymentError` 后面写 `implements error`。

把方法名改成 `Message` 试试，即使它返回一模一样的中文，`var err error = e` 也过不了编译。我们俩约好了调用 `Error()`，调用方可不会猜我又给它取了什么新名字。

### 把赋值过程画在纸上

我在纸上给 `err` 留了两栏。左边写这次交进来的具体类型，右边写这个类型的值。先用刚才差 80 分的错误试一下，再把它换成开头的空指针。

| 赋给 err 的东西 | 具体类型 | 具体值 | err == nil |
| --- | --- | --- | --- |
| 刚声明，还没赋值 | 无 | 无 | true |
| `&PaymentError{Short: 80}` | `*PaymentError` | 指向那条错误的指针 | false |
| `(*PaymentError)(nil)` | `*PaymentError` | 空指针 | false |
| 直接赋 `nil` | 无 | 无 | true |

我漏掉的是第三行的左半边。哪怕指针暂时没指向任何东西，`var e *PaymentError` 已经写明它是哪种指针。交给 `err` 的时候，这个信息也跟过去了。

回看日志，两次 `%T` 都打印了 `*main.PaymentError`。在第二行，`%T` 把接口里面的具体类型打印了出来。至于外面那个变量声明成了什么类型，还得回去看 `check` 的返回值。

{{< go-interface-model >}}

先在图里轮流点一下返回空指针和返回 nil。第二栏看起来都空空的，第一栏的变化就足以改变 `if` 的结果。

### 从哪一行改起

我把两条返回路径拆开。余额不足时才去算还差多少钱，钱够就直接返回 `nil`。

```go
func check(balance, amount int64) error {
    if balance < amount {
        return &PaymentError{Short: amount - balance}
    }
    return nil
}
```

改完再跑两次。`check(500, 100)` 让程序走到可以支付，`check(20, 100)` 返回差 80 分的错误。我会保留这两个例子做测试。只测余额不足，前后两个版本都能通过。

{{< go-fold "如果保留原来的写法，直接调 err.Error() 会打印什么？" >}}

先把调用展开，`err` 里记着 `*PaymentError`，所以能找到它的 `Error` 方法。接收者 `e` 拿到的是空指针。执行到 `e.Short`，程序要沿着这个指针去读字段，才会 panic。

可以在方法开头加一句 `fmt.Println(e == nil)`，先看到 true，再看到报错。哪怕方法里专门判断了空指针，返回一段友善的提示，订单依旧会被 `err != nil` 拦下来。余额充足时该改的是 `check` 的返回值。

{{< /go-fold >}}

## 第二讲　把订单用得上的方法写下来

上一章我从 `r.Context()` 拿到一份上下文，又用 `context.WithTimeout` 给它加期限。前后传给查价函数的参数都叫 `ctx`，它只要会调 `ctx.Done()` 和 `ctx.Err()` 就能处理取消。这正好是我想在订单代码里做到的事。

假设我已经会调支付宝了，接下来还想接微信支付。我先列一下下单函数要做的事。它得知道付多少钱，得把这笔钱交给选好的渠道，还得知道有没有付成功。至于不同平台用哪个地址、怎么拼参数，都可以留在各自的方法里。

```go
type Payment interface {
    Pay(amount int64) error
}

type Alipay struct{}
type WeChat struct{}

func (Alipay) Pay(amount int64) error {
    fmt.Println("支付宝", amount)
    return nil
}

func (WeChat) Pay(amount int64) error {
    fmt.Println("微信", amount)
    return nil
}

func checkout(p Payment, amount int64) error {
    return p.Pay(amount)
}
```

我先让两个方法把渠道名和金额打出来，方便看执行顺序。

```go
checkout(Alipay{}, 100) // 支付宝 100
checkout(WeChat{}, 100) // 微信 100
```

如果 `WeChat` 的方法写成 `Pay(yuan float64) error`，调用 `checkout(WeChat{}, 100)` 会报错。这里有两个容易混的地方。参数名换成 `n` 没关系，参数类型改成 `float64` 就对不上了。更麻烦的是，就算两边都写 `int64`，一家按元算，另一家按分算，编译器也看不出来。我的习惯是先在订单这边约好单位，统一传分，到了渠道那边再做换算。

### p 会换人，能写在 p 后面的方法却没变

给支付宝再加个退款方法，这次先让它打印一行字。

```go
func (Alipay) Refund(amount int64) error {
    fmt.Println("原路退回", amount)
    return nil
}
```

```go
a := Alipay{}
a.Refund(100) // 可以

var p Payment = a
p.Pay(100)    // 可以
// p.Refund(100) 编译不过

p = WeChat{}
p.Pay(200)
```

我刚把 `a` 赋给 `p`，就在下一行调退款，为什么编译器还不肯放行？把两次赋值放在一起看就明白了。后面 `p` 随时能换成微信，而上面的微信只写了支付。只看 `Payment` 的定义，能保证每个渠道都有的就只有 `Pay`。

这里面有两个面试经常一起问的词。

- **静态类型**由声明或编译时推导确定。`a` 是 `Alipay`，`p` 是 `Payment`。写 `p.` 的时候，可以直接调哪些方法，看这一层。
- **动态类型**是接口这次装进来的具体类型。第一次是 `Alipay`，第二次是 `WeChat`。执行 `p.Pay` 时，走哪个实现，看这一层。

还有一个动态值。两个支付宝账号的类型可以一样，账号字段却不同。方法拿到哪个账号，得看这次放进去的值。

{{< go-walk "同一句 p.Pay(100)，跟着两次赋值走一遍" >}}
var p Payment|声明:Payment/具体类型:无/可调用的方法:Pay|刚声明时还没有渠道。此时直接调用会 panic。
p = Alipay{}|声明:Payment/具体类型:*Alipay/可调用的方法:Pay|支付宝还有 Refund，但 Payment 只约定了 Pay。
p.Pay(100)|声明:Payment/具体类型:Alipay/输出:*支付宝 100|执行的是 Alipay 的方法。
p = WeChat{}|声明:Payment/具体类型:*WeChat/可调用的方法:Pay|换掉具体值，变量声明没有变。
p.Pay(100)|声明:Payment/具体类型:WeChat/输出:*微信 100|相同的调用，接收者换成了 WeChat。
{{< /go-walk >}}

### any 什么都能接，拿出来怎么用

```go
var p Payment = Alipay{}
var x any = p
fmt.Printf("%T %T\n", p, x) // main.Alipay main.Alipay

p = WeChat{}
fmt.Printf("%T %T\n", p, x) // main.WeChat main.Alipay
```

这里我一开始会把 `x` 画成一个套着 `Payment` 的小盒子，`Payment` 里面再装着支付宝。可要是 `x` 一直连着 `p`，第二行输出就该一起变成微信了。

实际赋值时，`x` 拿到了当时的 `Alipay` 和对应的值。后来我重新给 `p` 赋值，`x` 里那一份还在。和第二章复制切片时一样，碰到指针还得多看一步。复制一根指针，两个变量就都能找到它指向的同一个对象。

`any` 是 `interface{}` 的别名，花括号里一个方法都没写。整数、字符串、渠道都符合这份要求。我可以继续写 `x = 100`，所以哪怕在上一行我刚把支付宝放进去，也不能直接写 `x.Pay(100)`。

这让我想通了一点。要是下单函数的参数写成 `any`，连价格数字都能传到渠道的位置上。函数进来以后我还得检查一遍对方会不会支付。写成 `Payment`，这件事在调用处就能检查出来。

{{< go-fold "面试里听到 eface、iface 和 itab，分别对应上面哪一步？" >}}

拿 `var x any = 100` 和 `var p Payment = Alipay{}` 对照着看。Go 运行时里，空接口的表示常叫 `eface`，会保存具体类型信息和数据。`Payment` 这样有方法要求的接口对应 `iface`，会用到一张叫 `itab` 的表。

我把这张表记在 `Payment` 和 `Alipay` 这一对类型旁边。`Payment` 要求的 `Pay` 应该去找 `Alipay` 的哪个实现，就能从这里找到。换成 `WeChat`，对应关系也换了。开头判断错误是不是 nil，直接看类型和值就可以推出来。

{{< /go-fold >}}

## 第三讲　给渠道加一个计数器

我想在测试结束后检查支付方法调用了几次。最省事的办法是在渠道里放个 `Calls`，每进一次 `Pay` 就加一。下面把前面那个只打印名字的支付宝换掉，重新跑一遍。

```go
type Alipay struct {
    Calls int
}

func (a Alipay) Pay(amount int64) error {
    a.Calls++
    fmt.Println("方法里", a.Calls)
    return nil
}
```

```go
a := Alipay{}
a.Pay(100)
a.Pay(200)
fmt.Println("方法外", a.Calls)
```

我想看到 1、2、2，实际是 1、1、0。先把接口放一边，这里连 `Payment` 都还没用上。

第一章说过，函数拿到的是参数的一份拷贝。方法名左边那对括号里的 `a` 也一样。第一次传进来一个 `Calls` 为 0 的结构体，改到 1，方法结束。第二次还是从外面那个 0 开始。把接收者改成指针，方法里就能顺着地址改到外面那个计数器。

```go
func (a *Alipay) Pay(amount int64) error {
    a.Calls++
    fmt.Println("方法里", a.Calls)
    return nil
}
```

调用的三行一字不改，这回能看到 1、2、2 了。可我把它接回下单函数，原来好好的 `checkout(a, 100)` 又过不了编译。

### 这两处到底差在哪

```go
a := Alipay{}
a.Pay(100)           // 可以
// checkout(a, 100)  // Alipay 缺少 Pay
checkout(&a, 100)    // 可以
```

先单看 `a.Pay(100)`。变量 `a` 在那里，我能拿到它的地址。Go 发现 `*Alipay` 上有 `Pay`，允许把 `(&a).Pay(100)` 简写成 `a.Pay(100)`。平时省掉的那个 `&`，在这里给我留下了一个错觉，好像 `Alipay` 自己也有了这个方法。

再把 `checkout` 的传参单独写出来。

```go
// 第一种传法相当于
// var p Payment = a

// 第二种传法相当于
var p Payment = &a
```

这一步是在选一个值放进接口里。交出去的是 `a`，就检查 `Alipay` 有哪些方法。交出去的是 `&a`，就检查 `*Alipay` 有哪些方法。Go 把一个类型拥有的这些方法合起来叫**方法集**。

| 只保留左边这一种写法 | `Alipay` 能交给 Payment 吗 | `*Alipay` 能交给 Payment 吗 |
| --- | --- | --- |
| `func (a Alipay) Pay(n int64) error` | 能 | 能 |
| `func (a *Alipay) Pay(n int64) error` | 不能 | 能 |

第一行的右边我也容易写反。手里有指针就能找到它指向的值，拿这个值的副本去执行值接收者的方法。因此第一次的计数器即使写成 `checkout(&a, 100)`，只要方法仍然收的是值，外面的计数还是 0。

{{< go-walk "只换一个接收者，两次付款后还剩下什么" >}}
a := Alipay{}|外面的 Calls:0/方法里的 Calls:还没调用|先用值接收者。
a.Pay(100)|外面的 Calls:0/方法里的 Calls:*1|传入副本，改动留在副本里。
a.Pay(200)|外面的 Calls:0/方法里的 Calls:*1|第二次复制的仍然是零。
改用指针接收者，重新运行|外面的 Calls:*0/方法里的 Calls:还没调用|从同样的初始状态出发。
a.Pay(100)|外面的 Calls:*1/方法里的 Calls:1|沿指针找到外面的字段。
a.Pay(200)|外面的 Calls:*2/方法里的 Calls:2|这次从一开始加，方法返回后还能读到二。
{{< /go-walk >}}

### 放进 map 以后，连简写也用不了了

我打算按渠道名查支付方式，顺手把第三章的 map 搬过来。`Pay` 继续用指针接收者。

```go
channels := map[string]Alipay{"ali": {}}
// channels["ali"].Pay(100) 编译不过
```

前面那句简写有个条件，得能取地址。第三章给商品改库存时，`&products[id]` 就没法写。这里要是编译器帮我补上 `&`，得到的也正是这么一句。

我可以把渠道取到一个局部变量里。

```go
a := channels["ali"]
a.Pay(100)
fmt.Println(a.Calls, channels["ali"].Calls) // 1 0
```

这次能调了，可我只改了取出来的副本。想让后面查到的还是那个计数器，干脆把指针存进去。

```go
channels := map[string]*Alipay{"ali": &Alipay{}}
a, ok := channels["ali"]
if ok && a != nil {
    a.Pay(100)
    fmt.Println(channels["ali"].Calls) // 1
}
```

以后微信也接进来，表的值类型就可以换成 `Payment`，再把 `&Alipay{}` 和 `WeChat{}` 分别放进去。

{{< go-fold "代码里单独放一行 var _ Payment = (*Alipay)(nil) 有什么用？" >}}

我可以在渠道定义旁边写一次赋值，让编译器帮我验证 `*Alipay` 还满足 `Payment`。右边是指定了类型的空指针，左边的下划线表示不用保留这个值。整行不会发起支付。

假设以后我给接口多加了一个订单号参数，忘记改支付宝的方法，编译时这里就会报错。和开头的空指针是同一个道理，指针指向哪里和指针属于什么类型可以分开看。

{{< /go-fold >}}

## 第四讲　我从接口里拿到的到底是什么

前面下单只需要知道能不能付。现在用户付完想退款，有的渠道支持原路退回，有的要人工处理。我可以把 `Refund` 加进 `Payment`，代价是所有只负责收钱的渠道也得跟着改。

我先把退款单独写出来。

```go
type Refunder interface {
    Refund(amount int64) error
}

func refund(p Payment, amount int64) error {
    r, ok := p.(Refunder)
    if !ok {
        return errors.New("该渠道需要人工退款")
    }
    return r.Refund(amount)
}
```

`p.(Refunder)` 叫**类型断言**。它问的是，`p` 里这个具体值能不能按 `Refunder` 来用？前面支付宝有 `Refund` 方法，传 `&Alipay{}` 可以走到最后一行。微信只写了 `Pay`，所以拿到的 `ok` 为 false。

`r, ok` 的写法很像第三章查 map。只拿第一个结果，容易忽略第二个结果里藏着的信息。不过失败时两者差别挺大。查不到 `m[key]` 会拿到零值，直接写 `r := p.(Refunder)` 碰到不支持退款的渠道会 panic。

### 为什么不用 p.(*Alipay)

```go
a, ok := p.(*Alipay)
```

这句话也能让我在成功后调用 `a.Refund`。区别要等接入第三家渠道时才能看出来。

| 传入的渠道 | `p.(*Alipay)` | `p.(Refunder)` |
| --- | --- | --- |
| `*Alipay`，能退款 | 成功 | 成功 |
| `WeChat`，只能付款 | 失败 | 失败 |
| `BankCard`，能付款也能退款 | 失败 | 成功 |

右边填的是具体类型，要求类型完全一致。填的是接口，就看它有没有要求的方法。我只需要退款，银行卡当然也可以。要是我要读支付宝替身里的 `Calls` 字段，单靠 `Refunder` 就不够了。

还有一个细节。假设 `p` 里放着一根 `*Alipay` 空指针，`p.(*Alipay)` 仍会成功。这时候 `ok` 是 true，`a` 却是 nil。`ok` 回答的是类型对不对，和指针有没有指向一个账号是两件事。

### 数字长得一样，为什么断言会失败

我从函数里拿到一笔金额，打印出来是 100，用 `int` 去接却得到 0。

```go
var x any = int64(100)
fmt.Println(x) // 100

a, ok := x.(int)
fmt.Println(a, ok) // 0 false
```

如果这是优惠金额，忽略 `ok` 就会把本来能减掉的一块钱算丢。换成 `fmt.Printf("%T", x)` 就能看到 `int64`。我得先按实际类型取出来，再决定需不需要换成另一种数字类型。

```go
b, ok := x.(int64)
if ok {
    n := int(b)
    fmt.Println(n) // 100
}
```

我现在会把这两种括号读成两个动作。`x.(int64)` 是检查里面已经装了什么，`int(b)` 是拿手里的数做一次类型转换。金额本来就约好了用 `int64`，后面也都收 `int64`，第二步就可以省掉。

要是输入确实有好几种，我会用 `type switch`，让每个分支拿自己认识的类型处理。

```go
func parseCents(x any) (int64, error) {
    switch v := x.(type) {
    case int64:
        return v, nil
    case string:
        return strconv.ParseInt(v, 10, 64)
    case nil:
        return 0, errors.New("缺少金额")
    default:
        return 0, fmt.Errorf("不支持的金额类型 %T", v)
    }
}
```

`parseCents("100")` 会按十进制解析字符串，`parseCents(int64(100))` 直接返回原值。换成 `parseCents(100)`，传给 `any` 的这个整数默认是 `int`，会走到最后一个分支。想接收它，就得再写一个 `case int`。

### 两个 any 能不能直接用 == 比

```go
var a any = 100
var b any = int64(100)
fmt.Println(a == b) // false
```

两个数字打印出来一样，接口里的类型却已经不同了。换成两个切片更有意思。

```go
var x any = []int{1, 2}
var y any = []int{1, 2}
fmt.Println(x == nil) // false
fmt.Println(x == a)   // false
fmt.Println(x == y)   // panic
```

第二章里两个切片不能直接用 `==` 比内容。装进接口后，编译时只知道两边是 `any`，这段代码能编译。运行起来，前两次连具体值都不用比就知道答案了。最后一次两边都是 `[]int`，轮到比较两个切片，程序就 panic 了。

{{< go-interface-compare >}}

我会在图里固定左边为切片，右边依次选 nil、整数和切片。只有最后一次走到了比较切片那一步。再把两边都改成 `*Product` 空指针，它们既同类型，指针值也相等，结果就是 true。

这件事还会影响到第三章写过的 map。`map[any]int` 能声明出来，往里面放一串商品编号 `[]int{1, 2}` 当键却会 panic。按商品编号查销量，我还是喜欢把键写成 `string`，省得等请求到了才发现传错类型。

## 第五讲　五道接口练习

这五道题可以放在一起做。前三道分别改方法、改接收者、改金额类型，第四道回到开头的空指针。最后一道我会把订单和支付拆开，跑一遍测试。每道题里的类型声明都单独看。

### 1. 支付宝怎么就成了 Payment

```go
type Payment interface{ Pay(amount int64) error }
type Alipay struct{}
func (Alipay) Pay(amount int64) error { return nil }

var a any = 100
var p Payment = Alipay{}
```

不写 `implements`，哪一行能证明支付宝满足了要求？分别说出 `a` 和 `p` 的静态类型、动态类型和动态值。把 `p` 赋给 `a` 后还能直接写 `a.Pay(100)` 吗？

{{< go-fold "我的回答" >}}

最后一行就是一次检查。编译器看 `Alipay` 有没有 `Pay(int64) error`，签名对上了，赋值就能通过。

| 变量 | 静态类型 | 动态类型 | 动态值 |
| --- | --- | --- | --- |
| a | any | int | 100 |
| p | Payment | Alipay | Alipay{} |
| 执行 a = p 后的 a | any | Alipay | Alipay{} |

`a` 的静态类型还是 `any`，不能直接调 `Pay`。我可以写 `pay, ok := a.(Payment)`，成功后用 `pay.Pay(100)`。如果函数从头到尾都要调支付，我会直接让它收 `Payment`。

{{< /go-fold >}}

### 2. 三行代码，哪行编译不过

```go
type Alipay struct{}
func (a *Alipay) Pay(amount int64) error { return nil }

func try() {
    var p1 Payment = Alipay{}  // A
    var p2 Payment = &Alipay{} // B
    a := Alipay{}
    a.Pay(100)                 // C
    _, _ = p1, p2
}
```

沿用第一题的接口。分开判断 A、B、C，再试着把方法接收者里的星号去掉。

{{< go-fold "我的回答" >}}

A 不通过，B 和 C 能通过。A 拿值去满足接口，值的方法集里没有这个 `Pay`。B 拿指针，正好有。C 是一次方法调用，`a` 可以取地址，所以能写成 `(&a).Pay(100)`。

去掉星号，三行都能通过。要是方法里还打算修改 `a.Calls`，我会把星号加回来，用 B 的方式传参。

{{< /go-fold >}}

### 3. 先写输出，再解释两个 100 的来历

```go
var x any = int64(100)
a, ok1 := x.(int)
b, ok2 := x.(int64)
fmt.Println(a, ok1)
fmt.Println(b, ok2)
fmt.Println(int(b))
```

如果把第二行换成 `a := x.(int)`，同时去掉后面对 `ok1` 的使用，能不能走到最后一行？

{{< go-fold "我的回答" >}}

```text
0 false
100 true
100
```

第一个 0 是断言失败后 `int` 的零值。第二行的 100 从接口里原样取出来，还是 `int64`。第三行的 100 是转换得到的 `int`。如果省掉 `ok1`，断言失败时直接 panic，第一行输出都看不到。

我会再试一下 `var x any = int(0)`。这时第一行变成 `0 true`，正好能看出为什么不能用数值是否为零来判断断言成没成功。

{{< /go-fold >}}

### 4. 两个 nil，两个切片

```go
type Product struct{ ID string }
var a any = 100
var b any = int64(100)
fmt.Println(a == b)

var p *Product
var c any = p
fmt.Println(p == nil)
fmt.Println(c == nil)

var x any = []int{1, 2}
var y any = []int{1, 2}
fmt.Println(x == y)
```

写出程序停下来以前的输出。再想想，最后一行改成 `fmt.Println(x == nil)` 会怎样？

{{< go-fold "我的回答" >}}

前三行依次是 false、true、false。第一行的类型不同。第二行看指针本身。第三行看整个接口，里面已经有 `*Product` 了。

最后一行要比较两个 `[]int`，发生 panic。换成 `x == nil` 得到 false。把 `x` 里面的切片换成 `[]int(nil)` 也一样，接口仍记着切片类型。

回到开头，`check` 的成功分支直接写 `return nil`，调用方原来的判断可以保留。

{{< /go-fold >}}

### 5. 一次都不扣钱，怎么测下单

我接手的下单函数长这样。

```go
func (s OrderService) Place(amount int64) error {
    pay := Alipay{}
    return pay.Pay(amount)
}
```

现在要验证三件事。金额为零时，渠道一次都不该收到请求。正常买一件 100 分的商品，渠道收到一次 100。余额不足时，下单的人能拿到那条错误。我在哪儿换掉支付宝？又怎么知道方法调了几次？

{{< go-fold "我的做法，先把创建渠道的那一行挪出去" >}}

我想在开始测试之前选好这次用什么渠道。现在每次进 `Place` 都重新创建一个支付宝，外面准备什么都没用。把渠道变成订单服务的一个字段，创建服务时传进来，后面 `Place` 直接用它。这种从外面把依赖传进来的做法就叫**依赖注入**。

新建一个目录，下面两段分别放进 `order.go` 和 `order_test.go`。

```go
package order

import "errors"

type Payment interface {
    Pay(amount int64) error
}

type OrderService struct {
    pay Payment
}

func NewOrderService(pay Payment) *OrderService {
    return &OrderService{pay: pay}
}

func (s *OrderService) Place(amount int64) error {
    if amount <= 0 {
        return errors.New("金额必须大于零")
    }
    return s.pay.Pay(amount)
}
```

测试里我写一个替身 `fakePayment`。`calls` 和 `amount` 记下订单服务做过的事情，`err` 留给我提前填好，想看余额不足就让它返回余额不足。

```go
package order

import (
    "errors"
    "testing"
)

type fakePayment struct {
    calls  int
    amount int64
    err    error
}

func (f *fakePayment) Pay(n int64) error {
    f.calls++
    f.amount = n
    return f.err
}

func TestPlace(t *testing.T) {
    t.Run("金额为零", func(t *testing.T) {
        f := &fakePayment{}
        err := NewOrderService(f).Place(0)
        if err == nil || f.calls != 0 {
            t.Fatalf("err=%v calls=%d", err, f.calls)
        }
    })

    t.Run("正常付款", func(t *testing.T) {
        f := &fakePayment{}
        err := NewOrderService(f).Place(100)
        if err != nil || f.calls != 1 || f.amount != 100 {
            t.Fatalf("err=%v calls=%d amount=%d", err, f.calls, f.amount)
        }
    })

    t.Run("余额不足", func(t *testing.T) {
        short := errors.New("余额不足")
        f := &fakePayment{err: short}
        err := NewOrderService(f).Place(100)
        if !errors.Is(err, short) || f.calls != 1 {
            t.Fatalf("err=%v calls=%d", err, f.calls)
        }
    })
}
```

在目录里执行 `go test -v order.go order_test.go`。`t.Run` 把三种情况分别列出来，哪种失败能直接从名字看出来。每次重新创建替身，第二个测试的调用记录就不会带进第三个。

我会故意把 `return s.pay.Pay(amount)` 改成 `return s.pay.Pay(amount * 100)` 再跑一次。渠道仍然返回成功，可正常付款那组会打印 `amount=10000`。前面约好的分和元，终于有一处能帮我检查了。

再把 `fakePayment` 的接收者改成值。这个版本能编译，余额不足的错误也能传出来，但外面的 `calls` 一直是 0。第三讲的计数器问题在这里又出现了一遍。

{{< /go-fold >}}

## 第六讲　同一个服务，换掉存储和支付两边

我以前看 Java 项目时，常常先看到一排接口，再去找名字后面带 Impl 的类。到了 Go，声明一个结构体、写好几个方法，订单服务就可以把它当成一个支付渠道。对我影响最大的地方是，我现在可以先把调用处写出来，再决定门口要留几个方法。

这次我给订单多加一个要求。用户只传商品号，实际付款要用服务端查到的价格。测试时既不连 MySQL，也不真的转出一分钱。

```go
type Catalog interface {
    Price(ctx context.Context, id string) (int64, error)
}

type Charger interface {
    Charge(ctx context.Context, orderID string, cents int64) error
}

type Checkout struct {
    items Catalog
    pay   Charger
}

func (s Checkout) Buy(ctx context.Context, orderID, sku string) error {
    price, err := s.items.Price(ctx, sku)
    if err != nil {
        return fmt.Errorf("读取商品 %s: %w", sku, err)
    }
    if price <= 0 {
        return errors.New("这个付费入口只接受正金额")
    }
    return s.pay.Charge(ctx, orderID, price)
}
```

这里我把 `orderID` 和 `sku` 分开了。同一件商品明天可以再买一次，商品号没变，购买却是两笔。把商品号直接当作支付重试的依据，会连下一次正常购买都挡住。

### 我能不能拿一张 map 来测试

```go
type FixedPrices map[string]int64

func (f FixedPrices) Price(ctx context.Context, id string) (int64, error) {
    if err := ctx.Err(); err != nil {
        return 0, err
    }
    p, ok := f[id]
    if !ok {
        return 0, errors.New("商品不存在")
    }
    return p, nil
}
```

我只在 map 外面加了一个定义类型和一个方法。`FixedPrices{"A": 800}` 可以直接给 `Checkout.items` 用。订单不需要知道数据怎么存，`Price` 是它唯一要调用的动作。

以后把数据放到 MySQL，可以另写一个有 `db *sql.DB` 字段的结构体，用上一章的 `QueryRowContext` 实现同一个方法。常说的 Repository 可以这样理解，业务代码在这里交出查询条件，拿回它需要的领域结果。数据库驱动报的记录不存在和一次连接超时，该由这一层分清楚交还上来。

**我会把所有方法塞到一个 Repository 里吗？** 假设目录后台还要上架、下架、改价格、批量导入。测试一个下单函数却要把这四个方法都补成空实现，写起来就很别扭。把只读价格的需求单独放在调用方，测试替身就能继续只写一件事。

### 这次连支付结构体都省掉

```go
type ChargeFunc func(context.Context, string, int64) error

func (f ChargeFunc) Charge(ctx context.Context, id string, n int64) error {
    return f(ctx, id, n)
}
```

第一次看这种写法，我被两个 `func` 绕了一下。第一行给一类函数取了名字。下面那个方法的接收者 `f` 恰好也是个函数值，所以最后可以直接像调用普通函数一样写 `f(ctx, id, n)`。外面的订单照常调用 `Charge`。

```go
func TestCheckout(t *testing.T) {
    var charged []int64
    s := Checkout{
        items: FixedPrices{"A": 800},
        pay: ChargeFunc(func(_ context.Context, id string, n int64) error {
            if id != "O7" {
                t.Fatal(id)
            }
            charged = append(charged, n)
            return nil
        }),
    }
    ctx := context.Background()
    if err := s.Buy(ctx, "O6", "missing"); err == nil {
        t.Fatal("不存在的商品不应该成功")
    }
    if err := s.Buy(ctx, "O7", "A"); err != nil {
        t.Fatal(err)
    }
    if len(charged) != 1 || charged[0] != 800 {
        t.Fatal(charged)
    }
}
```

我会先把 `Buy` 里查价失败的返回删掉，再想想能不能测出来。查不到商品得到零，下面那条正金额检查仍然返回错误。测试看见错误，居然还过了。它只检验没扣款，没检验调用方能否分清商品不存在和金额不符。

要区分错误，我会给缺少商品单独定义 `ErrNotFound`，在 `FixedPrices.Price` 返回这个错误，测试里用第一章的 `errors.Is(err, ErrNotFound)`。外层虽然给它包上了商品号，`%w` 仍然把里面的原因保留下来。

### Java 里的多态到这里还剩下什么

面对同一行 `s.pay.Charge`，把真实渠道换成测试函数，执行行为跟着变了。要根据用户选的渠道切换，可以把不同实现放进 `map[string]Charger`，构造订单时选定。设计模式里常把这种可替换的做法叫策略。查不到对应渠道就返回不支持，不能悄悄切到另一个可能扣钱的账户。

如果业务永远只有一个很短的回调，我直接收一个函数参数也行。保留接口的好处是以后可以传带状态的客户端，函数类型也可以像上面这样适配进去。到底值不值得再加一层，我会先写一个测试替身，看看它是不是真的替我省掉了外部依赖。

{{< study-aside "延伸阅读 · 构造函数和支付策略" >}}

**Go 没有 Spring IOC，怎么做依赖注入？**

Go 里通常不用 Spring 那种运行时 IOC 容器。

最常见方式是构造函数注入。

例如：

```go
repo := NewUserRepo(db)
svc := NewUserService(repo)
handler := NewUserHandler(svc)
```

每一层的依赖都通过构造函数显式传入。

典型分层：

* Handler：负责 HTTP 参数解析和响应
* Service：负责编排业务逻辑
* Repository/DAO：负责数据访问
* Client：负责调用外部服务
* Config：配置
* Logger：日志
* DB/Redis/MQ：基础设施

构造函数注入的优点：

1. 依赖关系清晰
2. 编译期可检查
3. 不依赖反射
4. 方便单元测试
5. 启动过程可控
6. 不容易出现隐藏依赖

缺点是：

1. main 里初始化代码比较长
2. 大项目依赖多时手写 wire-up 比较繁琐

所以大型项目里可以使用 Wire 做编译期依赖注入。

面试里可以这样回答：

Go 里依赖注入通常通过构造函数显式完成，而不是运行时 IOC 容器。这样依赖关系清楚、类型安全、方便测试。项目复杂后可以用 Google Wire 做编译期 DI，生成初始化代码，但本质仍然是显式构造和传参。

**什么是策略模式？**

策略模式的核心思想是：

> 把一组可互相替换的算法或行为抽象出来，在运行时按需选择。

它解决的问题是：同一件事有多种实现，不希望在主流程里写一堆 if-else 或 switch。

典型场景包括：

* 不同支付方式：支付宝、微信、银行卡
* 不同优惠计算：满减、折扣、会员价
* 不同路由规则：按用户、按地区、按权重
* 不同排序规则：按价格、销量、评分
* 不同风控策略：黑名单、频率、设备指纹
* 不同消息发送方式：短信、邮件、站内信

在 Go 里，策略模式有两种常见写法。

第一种，用 interface。
适合策略本身比较复杂，有多个方法，或者需要保存内部状态。

第二种，用函数类型。
适合策略逻辑很轻量，只有一个核心动作。

{{< /study-aside >}}

## 费曼复盘

{{< study-aside "1　var a any = 100，var p Payment = Alipay{}。两者各能调什么？" >}}

**原答摘录 · 20/20**

> Go采用的是隐式实现，不需要像JAVA那样显示声明implement payment，只要某个具体类型的方法接口里面包含了接口规定的全部方法，且每个方法的名称，参数类型，返回值类型都完全匹配，go的编译器就会自动认为它实现了这个接口就是所谓的鸭子法则。

**回看**　我能说出隐式实现，回答时先说代码能否编译会更清晰。

**现在的回答**　a 的静态类型不要求方法，动态类型是 int。p 可调用 Payment 声明的 Pay，执行的是 Alipay 的实现。

**换个条件**　再把 p 赋给 a 呢？

里面仍然是 Alipay，直接写 a.Pay 不通过。

{{< /study-aside >}}

{{< study-aside "2　Pay 只定义在 *Alipay 上，为什么 a.Pay 可行，赋 a 给 Payment 却失败？" >}}

**原答摘录 · 20/20**

> A 不合法（编译错误），因为 Pay 是用指针接收者 \*Alipay 定义的，值类型 Alipay 的方法集里并不包含 Pay，因此 Alipay{} 没有实现 Payment 接口；B 完全合法，&Alipay{} 的类型正是 \*Alipay，满足接口要求；C 也完全合法，…

**回看**　把可取地址和实现接口分开了。

**现在的回答**　变量可取址时调用语法可补 &，赋接口只按实际交出的类型检查。

**换个条件**　换成 map 中的 Alipay 值？

map 元素不能就地取地址，可把值类型改成指针。

{{< /study-aside >}}

{{< study-aside "3　x 装 int64(100)，分别断言 int、int64，再转换成 int。" >}}

**原答摘录 · 18/20**

> 0 false、100 true、100。因为 x 里面装的动态类型是 int64，第一行用 x.(int) 去匹配时类型对不上，所以安全返回 int 类型的零值 0 和 false；第二行用 x.(int64) 匹配成功，取出 int64 类型的 100 和 true；…

**回看**　输出正确。断言到接口还得补一条判断规则。

**现在的回答**　0 false、100 true、100。断言具体类型要求相同，断言接口只检查是否实现。

**换个条件**　省掉第一次断言的 ok？

不匹配会 panic。

{{< /study-aside >}}

{{< study-aside "4　比较 any(100) 和 any(int64(100))，再比较空指针和装它的接口与 nil。" >}}

**原答摘录 · 20/20**

> false、true、false。第 1 行 a == b 输出 false，因为 a 的动态类型是 int、b 的动态类型是 int64，两个接口的动态类型不同就直接不相等；第 2 行 p == nil 输出 true，因为 p 是一个普通的 \*Product 空指针；…

**回看**　我把类型和值都带进了比较。

**现在的回答**　依次为 false、true、false。含空指针的接口保留具体类型。

**换个条件**　两个接口都装 []int 呢？

同一不可比较的动态类型会让比较 panic。

{{< /study-aside >}}

{{< study-aside "5　订单直接构造支付宝，怎么测支付失败？" >}}

**原答摘录 · 20/20**

> 因为订单核心业务他真正关心的只是完成扣款这个动作，不该和某一家具体的支付公司，比如说阿里p斯绑在一起，如果直接依赖具体的结构体，以后每新增微信支付等新渠道都得去改order service的代码，而且跑单元测试的时候也会被迫去连真实的外部支付网关改用payment接口，…

**回看**　我把订单需要的行为提取了出来。

**现在的回答**　让构造函数接收 Payment，传入能记录金额、次数和预设错误的实现。

**换个条件**　要给工具注册表复用这个思路？

主表要求 Run，可选预览独立断言 Previewer。

{{< /study-aside >}}

<a id="临场追问"></a>

## 模拟面试　从订单服务到工具注册

### 订单服务只用支付宝，也要提前抽接口吗？

我会先看调用方有没有需要单独换掉的东西。假如我只是对金额做个换算，写个函数就够了。这里即使线上只接了支付宝，测试也已经需要另一种实现了。我想随时让一次支付成功或失败，还得知道它收到多少钱，所以在订单这边留一个 `Pay` 就很实用。

**追问　接口放在哪个包？**

我会先放在用它的 `order` 包里。支付渠道自己还可能有签名、查单、退款等方法，订单创建这一步只依赖付款。以后做售后，需要退款的地方可以再声明 `Refunder`。支付宝只要方法对得上，就能同时给两边用。

### 你能用这个测试证明不会重复扣款吗？

我能证明在这组输入下，调用一次 `Place`，替身只收到了一个请求。把同一笔订单再传一遍，眼前的 `Place` 就会再付一次。它甚至没收订单号，根本认不出两次调用是不是同一笔交易。

**追问　假设第一次超时，用户又点了一次呢？**

我会给这笔支付一个稳定的编号。第一次提交时把编号、金额和处理状态记下来。第二次带着同一个编号进来，先核对是不是原来那笔请求。已经成功就返回原结果，金额变了就拒绝，结果还没确认就查原单。

上一章里，等到 `ctx.Done()` 只说明本地这边该停止等待了。对方可能已经收到了钱。要测这个场景，我会让替身第一次先记下扣款成功，再返回超时，第二次查单时能查到成功。最后分别检查下单请求次数、实际扣款次数和订单状态。

### 现在要让支付请求跟着用户取消，改哪几处？

我会从 `Place` 的第一个参数接进来 `ctx context.Context`，往下传到渠道。接口也跟着改。

```go
type Payment interface {
    Pay(ctx context.Context, amount int64) error
}
```

旧的支付宝和测试替身还保留 `Pay(int64) error`，现在传给构造函数就会报错。我得把两处一起改掉。渠道里创建 HTTP 请求时用上这份 `ctx`，测试里则可以让替身等在 `<-ctx.Done()`，主动取消以后看 `Place` 会不会返回。

如果只在最外层加个参数，里面继续用 `context.Background()` 发请求，用户已经走了，渠道还会继续等响应。

### 把支付渠道换成 Agent 工具，还能这么写吗？

假设我有查商品、查报价、提交支付三种工具。它们的参数差别挺大，但调度代码做的事很固定，先按名字找到工具，再把这次请求交给它。我会从这两个动作开始写一个小版本。

```go
type Tool interface {
    Run(ctx context.Context, input []byte) (string, error)
}

type Registry map[string]Tool

func (r Registry) Call(ctx context.Context, name string, input []byte) (string, error) {
    tool, ok := r[name]
    if !ok {
        return "", fmt.Errorf("找不到工具 %q", name)
    }
    return tool.Run(ctx, input)
}
```

查商品的工具从输入里读关键词，查报价的工具读商品号。调度这边用第三章的 `ok` 检查名称，再把第六章的 `ctx` 一路传下去。接入第四个工具时，只要它实现 `Run`，启动时就能把它放进表里。

**追问　模型知道支付工具的名字，就可以付款了吗？**

假设用户批了 100 分，重新查到的报价是 120 分。即使工具名完全对，支付也得停下来让用户重新确认。上面那张表只能回答去哪儿找工具。执行支付之前，服务端还要拿这次用户授权，核对商品、金额和有效期，再决定能不能继续。我会专门写一个用例，报价涨到 120 分时，下面的支付替身收到零次调用。

**追问　部分工具允许预览参数，怎么接？**

```go
type Previewer interface {
    Preview(input []byte) (string, error)
}

func preview(t Tool, input []byte) (string, error) {
    p, ok := t.(Previewer)
    if !ok {
        return "", errors.New("该工具不支持预览")
    }
    return p.Preview(input)
}
```

这就是前面的退款问题。预览失败也好，工具没有提供预览也好，我都不会顺手调一次 `Run` 看看效果。要是它刚好是支付工具，这次试运行就可能真的付钱了。

### 什么时候会用泛型？

我会拿查商品结果里的第一项举例。商品列表要拿到 `Product`，报价列表要拿到 `Quote`，取第一项的步骤完全相同。

```go
func First[T any](items []T) (T, bool) {
    if len(items) == 0 {
        var zero T
        return zero, false
    }
    return items[0], true
}
```

`T` 就是这次列表里元素的类型。传进 `[]Product`，出来的就是 `Product`，不用再断言。这里的 `any` 允许我选任意元素类型，一旦选定，输入和输出就对应上了。

回到工具表，同一张表里要同时放查商品和支付两种实现，它们各自去做不同的事，调用处只需要一个共同的 `Run`。这时我会继续用接口。

---

写到工具输入，我又遇到了一个具体问题。把 `[]byte` 里的 JSON 读进商品结构体时，字段叫 `ProductID`，传来的名字却是 `product_id`。我只在字段后面加了一小段标签，解析函数怎么就能找到它？下一章接着看这个例子。



参考 [Go 之旅里的接口值](https://go.dev/tour/methods/11)、[带 nil 具体值的接口](https://go.dev/tour/methods/12)、[类型断言](https://go.dev/tour/methods/15)和 [Go FAQ 里的 nil error](https://go.dev/doc/faq#nil_error)。

## 收尾速记

看声明能调用什么，看实际装的类型执行谁的方法，返回成功直接写 nil。

[回到本章双栏速查纸](../07-interface-a4.html) · [上一章 · Context](../06-context/) · [下一章 · Reflection](../08-reflection/) · [回到目录](../)
