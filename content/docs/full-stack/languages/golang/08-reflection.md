---
title: "08 · 反射｜JSON 怎么知道该把价格填到哪儿？"
weight: 8
description: "从商品编号丢失开始，手写一个只会填价格的解码器，再给 Agent 工具校验参数。"
---

{{< go-paper >}}

[完整学习](#开始学习) · [费曼复盘](#费曼复盘) · [临场追问](#临场追问) · [收尾速记](#收尾速记)

**从一个 JSON 键找到能写的字段**

先掌握Type、Kind、Value。再试着解释取地址和结构体标签。想往下追，可以看字段缓存和工具描述。

<a id="开始学习"></a>


第七章最后，查商品和付款两个工具都收一串 `[]byte`。我先试着把商家发回来的商品读出来。

```go
package main

import (
    "encoding/json"
    "fmt"
)

type Product struct {
    ProductID string
    Price     int64
}

func main() {
    data := []byte(`{"product_id":"A17","price":800}`)
    var p Product
    err := json.Unmarshal(data, &p)
    fmt.Printf("编号=%q 价格=%d 错误=%v\n", p.ProductID, p.Price, err)
}
```

```text
编号="" 价格=800 错误=<nil>
```

价格读到了，商品编号却空着。要是两项都没读到，我还会怀疑传错了地址。现在同一个 `&p`，两项的待遇居然不同。

## 第一讲　改三次商品名

我把 `Price` 这一行留着，只改 JSON 左边的键，每次都从一个新商品开始。

| 商家发的键 | ProductID | Price |
| --- | --- | --- |
| `ProductID` | A17 | 800 |
| `productid` | A17 | 800 |
| `product_id` | 空 | 800 |

这里用的 `encoding/json` 会优先找完全匹配的名字，也接受大小写差异。`price` 和 `Price` 就差个大写。到了 `product_id`，中间还多了一条下划线。这一项没找到去处，默认就跳过去了。

既然商家的接口定好了，我就在自己这边把名字对应上。

```go
type Product struct {
    ProductID string `json:"product_id"`
    Price     int64  `json:"price"`
}
```

再跑一次，编号出来了。字段后面那小段字符串叫结构体标签，平常也叫 Tag。我最初以为它给字段改了名，试着写 `p.product_id` 才发现，Go 代码里仍得写 `p.ProductID`。

这就有意思了。我自己写个函数，明明连 `product_id` 这个字段都访问不到，怎么读出那段标签？再往前走一步，写 `Unmarshal` 的人甚至连我会声明 `Product` 都不知道。

### 我知道类型时会怎么写

```go
func printID(x any) {
    p, ok := x.(Product)
    if ok {
        fmt.Println(p.ProductID)
    }
}
```

上一章的断言很顺手，前提是我已经知道要试 `Product`。换成订单，我得加个分支。再换成用户，又要回来改。现在我想写一个通用的小工具，传进来什么结构体，它就把字段名和标签列给我看。这正是反射能帮忙的地方。程序运行到这里，才去问手里的值是什么类型、这个类型有哪些字段。

## 第二讲　给商品列一张字段表

先从一个金额开始。金额要按分算，我怕和商品数量混起来，给它单独起个类型。

```go
type Cents int64
var price Cents = 800
t := reflect.TypeOf(price)
v := reflect.ValueOf(price)
fmt.Println(t, t.Kind(), v.Int()) // main.Cents int64 800
```

第一项保留我起的名字。第二项叫 `Kind`，告诉我它属于哪一类。第三项才是这一次拿到的金额。明天这件商品涨到 900 分，前两项都不会变。

我用同样的办法去看开头的商品。这次 `p` 已经带了标签。

```go
func fields(x any) {
    t := reflect.TypeOf(x)
    if t == nil || t.Kind() != reflect.Struct {
        return
    }
    v := reflect.ValueOf(x)
    for i := 0; i < t.NumField(); i++ {
        f := t.Field(i)
        if !f.IsExported() {
            continue
        }
        fmt.Println(f.Name, f.Type, f.Tag.Get("json"), v.Field(i).Interface())
    }
}
```

```go
fields(Product{ProductID: "A17", Price: 800})
```

```text
ProductID string product_id A17
Price int64 price 800
```

我把两次 `Field(i)` 分开读。`t.Field(1)` 拿到第二个字段的说明，知道它叫 Price，类型是 int64，标签里写了 price。`v.Field(1)` 拿到这件商品的那个格子，调 `Interface()` 就能把格子里的东西作为 `any` 交给 `Println`。

{{< go-walk "换一件商品，哪些内容能沿用" >}}
fields(A17)|字段:ProductID,Price/外部名:product_id,price/值:*A17,*800|第一次看见 Product，按声明顺序读两行。
fields(B20)|字段:ProductID,Price/外部名:product_id,price/值:*B20,*1200|名字和字段位置都能沿用。新商品有自己的价格。
fields(Order)|字段:*OrderID,*Amount/外部名:*order_id,*amount/值:*O1,*900|换了类型，上一张字段表也该换掉。
{{< /go-walk >}}

假设有一万件商品，我可以按 `reflect.Type` 存一张表，里面放外部名字和字段位置。下一件来了，直接按位置取值。要是把第一件商品的 `v.Field(1)` 也一起存进去，后面改价格就可能一直改到 A17 头上。

### 标签里有逗号怎么办

```go
type Offer struct {
    Price int64  `json:"price,omitempty" db:"price_cents"`
    Note  string `json:"-"`
}
```

`Tag.Get("json")` 拿到的是 `price,omitempty` 这一整段。用 `strings.Cut(tag, ",")` 能分出名字和后面的选项。再调 `Tag.Get("db")` 拿到的是 `price_cents`。同一个字段，JSON 库和读数据库的程序各读各的约定。

我把一件免费商品发给前端时才发现 `omitempty` 的影响。用 `json.Marshal(Offer{Price: 0})` 得到 `{}`。一眼看过去，免费和商家没报价格又混到了一起。要让页面显示免费，我就把价格上的 `omitempty` 去掉。`Note` 的 `-` 则让这个字段不参与 JSON 编解码。

## 第三讲　从读到 800 到改成 900

先把结构体放一边，我连一个整数都试了三次。

```go
price := 800
v := reflect.ValueOf(price)
p := reflect.ValueOf(&price)
fmt.Println(v.CanSet(), p.CanSet(), p.Elem().CanSet())
p.Elem().SetInt(900)
fmt.Println(price)
```

```text
false false true
900
```

第一次给的是 800 的一份拷贝。第二次给的是地址的拷贝。我能沿着这个地址找到原来的变量，可地址本身仍是我传进去的那个值。第三次 `Elem()` 才沿着地址走到 `price`。

{{< go-reflection-lab >}}

在图里先选传值，再选传地址。我的判断办法是把最后想写的那句普通 Go 代码写出来。手里有 `ptr := &price`，我要做的是 `*ptr = 900`，所以反射那边也要先走一次 `Elem`。

### 把几个常见的失败放在一块

| 输入 | 拿到什么 | 接下来怎么走 |
| --- | --- | --- |
| `nil` | 无效 Value | `IsValid()` 为假，先返回 |
| `(*Product)(nil)` | 有类型的空指针 | 确认是指针后，`IsNil()` 为真 |
| `Product{}` | 结构体副本 | 可以列字段，不能改原商品 |
| `&Product{}` | 指针 | `Elem()` 得到可修改的结构体 |
| 找一个不存在的字段 | 无效 Value | 检查 `IsValid()` 再看具体内容 |

还有一种错误我很容易写成 `if v.IsNil()`。假如传进来的是整数，整数压根就没有 nil 这种取值，这一问本身就会 panic。先看是哪一类，再决定接下来问什么。

### 写一个只填价格的函数

我把需求缩到一行。上游已经给我一个以分为单位的整数和外部字段名，我要把它填到对应的有符号整数字段。这样既能试试标签，又能看清每个错误在哪儿发生。

```go
func putNumber(dst any, key string, n int64) error {
    v := reflect.ValueOf(dst)
    if !v.IsValid() || v.Kind() != reflect.Pointer || v.IsNil() {
        return errors.New("需要一个非空指针")
    }
    s := v.Elem()
    if s.Kind() != reflect.Struct {
        return errors.New("指针要指向结构体")
    }
    t := s.Type()
    for i := 0; i < t.NumField(); i++ {
        f := t.Field(i)
        name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
        if name == "-" || !f.IsExported() {
            continue
        }
        if name == "" {
            name = f.Name
        }
        if name != key {
            continue
        }
        field := s.Field(i)
        if !field.CanSet() {
            return fmt.Errorf("%s 无法修改", key)
        }
        switch field.Kind() {
        case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
            if field.OverflowInt(n) {
                return fmt.Errorf("%d 超出 %s 的范围", n, field.Type())
            }
            field.SetInt(n)
            return nil
        default:
            return fmt.Errorf("%s 需要 %s", key, field.Type())
        }
    }
    return fmt.Errorf("找不到字段 %s", key)
}
```

我先拿 `putNumber(&p, "price", 900)` 走一次循环。第一个字段标签是 `product_id`，跳过。第二个是 `price`，这个格子能写，`int64` 也装得下 900，写入后返回。接着每次只改一个地方。

| 调用时的改动 | 我希望看见的结果 |
| --- | --- |
| 把 `&p` 改成 `p` | 在入口就提示需要指针 |
| 把键改成 `"product_id"` | 能找到，但字段要字符串 |
| 把价格字段改成 `int8` | 900 超过了 127，旧值保留 |
| 把传入的金额改成 -1 | 成功写入 -1 |

最后一行让我重新看了看自己的需求。`int64` 当然装得下 -1，可用户不该拿着负价格去付款。这个判断该由了解商品规则的代码来做。

## 第四讲　给 Agent 的工具参数做一次检查

我给查价工具传 `{"product_id":"A17"}`，没有价格很正常。换成一个专门让用户确认报价的工具，我得知道用户看见的价格是多少。商品可能免费，这次不能靠 `price == 0` 猜有没有填。

```go
type Confirm struct {
    ID    string `json:"product_id"`
    Price *int64 `json:"price"`
}

func decodeConfirm(data []byte) (Confirm, error) {
    var c Confirm
    d := json.NewDecoder(bytes.NewReader(data))
    d.DisallowUnknownFields()
    if err := d.Decode(&c); err != nil {
        return Confirm{}, err
    }
    if err := d.Decode(new(any)); err != io.EOF {
        return Confirm{}, errors.New("只接受一份报价")
    }
    if c.ID == "" || c.Price == nil || *c.Price < 0 {
        return Confirm{}, errors.New("请填写商品号和非负价格")
    }
    return c, nil
}
```

这里第二次 `Decode` 是因为解码器能连续读多份数据。第一份读完，我只希望后面剩下空白，接下来读到文件末尾 `io.EOF` 才符合预期。

{{< go-walk "保持商品号 A17 不变，轮流换掉 price" >}}
缺少 price|指针:*nil/处理:提示补填|新建的 Confirm 里，指针初始值是 nil。显式 null 也走这一条。
price 为 0|指针:*指向 0/处理:*接受报价|这次确实传了零，允许免费。
price 为 -1|指针:*指向负一/处理:*金额不合法|解码成功，在业务检查处返回。
price 为字符串 800|指针:不采用结果/处理:*解码错误|约定的字段是整数，解码失败就丢弃这次结果。
{{< /go-walk >}}

即使输入完全合格，收到 800 也只能说明用户确认过的数是 800。结算前我还要查商品当前的价格，和用户授权记录对照。第十二章那笔从八元涨到九元的交易，就停在这里。

写完再看最初的问题，我自己用反射的地方反倒少了。写通用的字段检查工具时，我确实需要列出一份事先不知道的结构体。到了明确知道输入长什么样的确认接口，声明好 `Confirm` 再交给 JSON 库，代码短了很多。

## 第五讲　同一个对象读两遍，第二次少了字段

我把确认报价的请求连着发两次。第一份有价格，第二份只有商品编号。为了省一次声明，我把 `var c Confirm` 放到了循环外面。

```go
var c Confirm
for _, data := range []string{
    `{"product_id":"A17","price":800}`,
    `{"product_id":"B20"}`,
} {
    if err := json.Unmarshal([]byte(data), &c); err != nil {
        panic(err)
    }
    if c.Price != nil {
        fmt.Println(c.ID, *c.Price)
    }
}
```

我原本以为第二次会跳过打印。运行结果却是两行。

```text
A17 800
B20 800
```

我回去看开头的例子。`product_id` 认不出来，商品编号就空着。当时我顺手记成了没读到会填零。现在看来，第一次之所以空着，原因是我刚声明完 `p`，里面本来就是空字符串。没匹配到字段，解码器就没动那一格。

这次 `c.Price` 已经有一根指向 800 的指针。第二份输入只要求更新商品号，旧价格就这样跟着 B20 出来了。我把声明挪回循环里面，再试一次，第二行才消失。

| 第二份报价 | 复用上一次的 c | 每次新建 c |
| --- | --- | --- |
| 缺少 price | 沿用 800 | nil |
| `"price":null` | nil | nil |
| `"price":0` | 指向 0 | 指向 0 |

指针帮我分开了零和没传。可要是真有一个编辑商品的接口，用户不填备注表示保留原内容，显式发 `null` 表示删除，传空字符串表示清空成一段空文本，这三种状态怎么接？

### 先保留每个字段原来的写法

我会先用一个 map 把这次出现过的键记下来。值的类型 `json.RawMessage` 能把那一小段 JSON 留到下一步再解码。

```go
func noteAction(data []byte) (string, string, error) {
    var fields map[string]json.RawMessage
    if err := json.Unmarshal(data, &fields); err != nil {
        return "", "", err
    }
    if fields == nil {
        return "", "", errors.New("需要一个对象")
    }
    raw, ok := fields["note"]
    if !ok {
        return "保留", "", nil
    }
    if bytes.Equal(bytes.TrimSpace(raw), []byte("null")) {
        return "删除", "", nil
    }
    var s string
    if err := json.Unmarshal(raw, &s); err != nil {
        return "", "", err
    }
    return "更新", s, nil
}
```

{{< go-walk "同一条备注的三种编辑请求" >}}
输入 {}|找到 note:否/动作:*保留/旧备注:晚上配送|第三章的逗号 ok 先判断键有没有出现。
输入 {"note":null}|找到 note:是/动作:*删除/结果:没有备注|这次用户明确传了 null。
输入 {"note":""}|找到 note:是/动作:*更新/结果:空字符串|这是合法字符串，长度刚好为零。
输入 {"note":123}|找到 note:是/动作:*报错/结果:保持原样|类型不合要求，不能把失败当成用户要清空。
{{< /go-walk >}}

这里又用回了第三章的 map。遇到字段是否出现这样的问题，我现在会先想想输入经过解码以后还剩多少信息。假如一开头就把它们全塞进一个 `string`，拿到空字符串才开始猜用户原来传的是什么，用反射也找不回丢掉的区别。

### 断言读到的数字，为什么又和第七章不一样

```go
var input map[string]any
err := json.Unmarshal([]byte(`{"price":800}`), &input)
if err == nil {
    fmt.Printf("%T\n", input["price"]) // float64
    n, ok := input["price"].(int64)
    fmt.Println(n, ok) // 0 false
}
```

这里我没有指定字段类型，标准库解码到 `any` 时默认把 JSON 数字放成 `float64`。换成上面的 `Confirm`，它知道目标是 `*int64`，就按整数规则读。两次输入长得一样，落到 Go 里的类型却由接收它的变量一起决定。

要是工具参数确实要到运行时才能知道，我还可以在 `Decoder` 上调用 `UseNumber()`。数字会以 `json.Number` 的形式保留下来，要整数时调用 `Int64()` 并检查错误。直接把小数强转成整数会截掉小数部分。用户传了 8.99，落库只剩 8，后面再严格地检查整数范围也没用。

## 第六讲　给查价工具生成一份参数说明

我在第七章给工具留了一个共同的 `Run`。模型第一次见到工具时还不知道该传哪些字段。假设只有一个工具，我完全可以手写一段 JSON。后来我把商品号从 `id` 改成 `product_id`，请求结构体改好了，工具说明还在要求模型交 `id`。开头那个商品编号丢失的问题就这样绕回来了。

我想试试让结构体同时提供名字、字段说明和必填要求。

```go
type QuoteInput struct {
    SKU string `json:"product_id" help:"详情中返回的商品号" required:"yes"`
    Pages int64 `json:"pages,omitempty" help:"文件页数"`
    Trace string `json:"-"`
}
```

我想得到的是下面这份输入说明。这里额外的 `help` 和 `required` 是我自己的约定，标准库在编解码时会忽略它们。

```json
{
  "type": "object",
  "properties": {
    "product_id": {"type": "string", "description": "详情中返回的商品号"},
    "pages": {"type": "integer", "description": "文件页数"}
  },
  "required": ["product_id"],
  "additionalProperties": false
}
```

`properties` 列允许出现的字段，`required` 列必须出现的名字，最后一项表示不允许未知字段。这里我没从 `omitempty` 猜必填。一个字段在输出时要不要省略和请求进来时是否必须给，完全可以有不同要求。

### 先支持两种类型

```go
type Property struct {
    Type string `json:"type"`
    Description string `json:"description"`
}

type Schema struct {
    Type string `json:"type"`
    Properties map[string]Property `json:"properties"`
    Required []string `json:"required,omitempty"`
    Extra bool `json:"additionalProperties"`
}

func describe(x any) (Schema, error) {
    t := reflect.TypeOf(x)
    if t != nil && t.Kind() == reflect.Pointer {
        t = t.Elem()
    }
    if t == nil || t.Kind() != reflect.Struct {
        return Schema{}, errors.New("请传结构体或它的指针")
    }
    out := Schema{Type: "object", Properties: make(map[string]Property)}
    for i := 0; i < t.NumField(); i++ {
        f := t.Field(i)
        if !f.IsExported() {
            continue
        }
        name, _, _ := strings.Cut(f.Tag.Get("json"), ",")
        if name == "-" {
            continue
        }
        if name == "" {
            name = f.Name
        }
        if _, exists := out.Properties[name]; exists {
            return Schema{}, fmt.Errorf("参数名重复 %s", name)
        }
        var kind string
        switch f.Type.Kind() {
        case reflect.String:
            kind = "string"
        case reflect.Int, reflect.Int64:
            kind = "integer"
        default:
            return Schema{}, fmt.Errorf("%s 暂不支持 %s", name, f.Type)
        }
        out.Properties[name] = Property{kind, f.Tag.Get("help")}
        if f.Tag.Get("required") == "yes" {
            out.Required = append(out.Required, name)
        }
    }
    return out, nil
}
```

如果看着有点长，我会先遮住 `switch`，只看最外层循环。它和第二讲列字段表的代码一样。多出来的部分主要是给 Go 类型找外部叫法，再把说明保存到 `properties`。

第一次运行我给它传 `QuoteInput{}`。第二次传 `(*QuoteInput)(nil)`。两次都会生成说明。这回我只从 `reflect.Type` 取字段定义，用不着真的沿着指针去读某一份商品。换成第三讲的 `putNumber`，空指针就完全没地方可写。

| 我改的地方 | 生成说明时的变化 | 调用工具时还要检查 |
| --- | --- | --- |
| Pages 改成自定义整数 PagesCount | Kind 仍是 int64 | 页数必须大于零 |
| Pages 和 SKU 都写 product_id | 直接返回重复名 | 在注册时就报告错误 |
| 给结构体加一个私有字段 | 不出现在说明里 | 内部数据由服务端取得 |
| 增加数组类型的商品列表 | 返回暂不支持 | 先明确元素类型和数量限制 |

我会在注册工具时跑一次 `describe`，遇到不支持的字段直接定位到工具定义。等模型已经准备下单才告诉它字段名字重复，用户根本没法帮我修这个错误。

### 把同一份输入送进三道检查

假设用户发来 `{"product_id":"A17","pages":-3}`。从类型看，负三的确是整数。查价工具还得知道文件页数不能小于一。页数改成三以后，每页五元，总价十五元，仍然可能超过用户的十元预算。

第一步根据结构判断能不能读。第二步按商品规则判断能不能报价。第三步按照已经批准的花费判断能不能继续执行。这三步里需要反射的，是帮不同工具把参数的结构说明列出来。页数怎么收费、用户同意花多少，都得由了解这笔业务的代码回答。

**换成泛型能省掉反射吗？** 写一个 `Decode[T any]`，可以让查价工具拿到 `QuoteInput`，确认工具拿到 `Confirm`，每次都不用再做类型断言。但我要在运行时读取一个事先不知道的 T 有哪些标签，单靠 `T any` 仍然拿不到字段清单。可以用反射，也可以在构建时生成说明，再用测试保证它与定义一致。

### 实际注册两个工具以后，字段表放在哪儿

假设同一个查价工具每分钟收到上万次调用。我每次都跑一遍上面的循环，读到的还是那三个字段。第一次注册时已经拿到的结果，可以和执行函数一起存下来。模型列工具时读说明，调用时找到同一条记录里的执行函数。

```go
type ToolSpec struct {
    Input Schema
    Run func(context.Context, []byte) (string, error)
}

func register(reg map[string]ToolSpec, name string,
    sample any, run func(context.Context, []byte) (string, error)) error {
    if name == "" || run == nil || reg == nil {
        return errors.New("工具注册信息不完整")
    }
    if _, ok := reg[name]; ok {
        return fmt.Errorf("工具 %s 已注册", name)
    }
    input, err := describe(sample)
    if err != nil {
        return err
    }
    reg[name] = ToolSpec{Input: input, Run: run}
    return nil
}
```

我把注册安排在服务开始接请求之前。这样启动时能检查重名，运行时只需要按名字读。如果以后支持在线更新，写入新版本就得和第五章的并发读写一起考虑。尤其是 `Input.Properties` 自己也是一张 map，外面那层表换了，里面的字段表仍可能被旧版本共用。

我还想给这个函数挖个坑。注册时我传了查价的 `QuoteInput{}`，后面一不小心接上了确认付款的 `Run`。一个负责描述参数，一个负责处理原始字节，编译器没有理由发现这两样东西搭错了。字段表再快也救不了这种错误。

### 让描述和执行从同一份类型里来

```go
func bind[T any](handle func(context.Context, T) (string, error)) (ToolSpec, error) {
    var sample T
    schema, err := describe(sample)
    if err != nil {
        return ToolSpec{}, err
    }
    if handle == nil {
        return ToolSpec{}, errors.New("缺少处理函数")
    }
    run := func(ctx context.Context, data []byte) (string, error) {
        var in T
        if err := json.Unmarshal(data, &in); err != nil {
            return "", err
        }
        return handle(ctx, in)
    }
    return ToolSpec{Input: schema, Run: run}, nil
}
```

当 `handle` 明确收 `QuoteInput`，`T` 就是 `QuoteInput`。生成字段表用这一个 T，接收请求也用这一个 T。下一家工具接收另外一种结构体，`bind` 的处理步骤可以原样复用。第七章写 `First` 时，输入和返回类型也是这样连在一起的。

**把这段和前面严格解码的版本放在一起看，哪几处还没接上？** 我会特意拿一份多出来 `discount` 的参数试它。生成的说明说不允许其他字段，普通 `json.Unmarshal` 却会忽略多出来的键。再拿一个空对象，说明里标了商品号必填，解码完却只是空字符串。只靠泛型统一了输入类型，仍然不能保证每一条描述都执行过。

所以我会把前面的严格解码和具体字段检查接进执行入口，在账户和订单环境里再做授权。这也是我给工具做回归时喜欢保留的两组用例。一组从结构体生成说明，检查模型看到了哪些名称。另一组真的把错误输入传给 `Run`，用一个只会计数的假处理函数，确认禁止的请求没有走到执行那一步。

### 回到 ORM，同样一列价格，写零元为什么更麻烦

假设我用结构体接收编辑商品的请求，然后让 ORM 按非零字段生成更新语句。编辑商品名时这很方便，没给价格就不改价格。可运营同学现在要把八元改成免费，传进来明明有一个零，我却可能在第二次映射时又把它筛掉了。

我会在第一道入口区分有没有传价格。确认有值、用户可以改、金额合法之后，把要更新的列明确交给数据库。比如只更新这两个字段。

```sql
UPDATE products
SET price_minor = ?, version = version + 1
WHERE id = ? AND version = ?;
```

这条语句给价格传零也照样能把价格改成零。版本条件还解决了两个人同时打开后台编辑的问题。后提交的人手里仍是旧版本，影响零行，就先重新加载商品，不能直接把别人刚提交的变化盖回去。

我现在会把数据的路走完再判断有没有丢信息。前端传来的 JSON 里有零，解码以后指针还在，生成工具参数时也认得这个键，最后写库的更新语句里有没有这一列？少看其中一步，都可能把一个免费商品写回原价。

### 我会用一张表把参数说明和执行结果放在一起测

我给查价工具加一个规则。商品号不能为空，页数可省略，明确给出时至少为一。这样写完我才发现，`Pages int64` 把两种输入都落成了零。想严格执行这条规则，得给页数保留是否出现的信息。

| 输入 | 解码进普通 int64 | 我期望工具怎么做 |
| --- | --- | --- |
| 没有 pages | 0 | 如果按件计费，可以继续 |
| pages 是 0 | 0 | 提示页数至少为一 |
| pages 是 3 | 3 | 用三页报价 |
| pages 是 3.5 | 解码报错 | 提示整数页数 |

如果我把字段改成 `*int64`，生成说明的 `switch` 也得跟着看指针指向的类型。现在多了一处需要维护的对应关系。所以我会给工具注册写一个很小的测试，确保一边修改字段类型以后，另一边没有悄悄产出一份过时的说明。

```go
func TestQuoteFields(t *testing.T) {
    spec, err := describe(QuoteInput{})
    if err != nil {
        t.Fatal(err)
    }
    if spec.Properties["pages"].Type != "integer" {
        t.Fatal("页数没有按整数描述")
    }
    if _, ok := spec.Properties["Trace"]; ok {
        t.Fatal("内部字段被带到了工具说明里")
    }
    if len(spec.Required) != 1 || spec.Required[0] != "product_id" {
        t.Fatal(spec.Required)
    }
}
```

跑通这组测试后，我还会实际交一份没有商品号的输入给执行端。上面的测试只读了说明，一个严格的文字约定，完全可能对应一个宽松的处理函数。两边都验过，才知道模型收到的要求和程序会执行的规则是一致的。

## 口述练习

### 1. 断言、反射和普通接口调用怎么选？

{{< go-fold "展开我的回答" >}}

我只想付款就调 Payment.Pay。要试试这个渠道能否退款，就断言 Refunder。我要给一批事先不认识的工具列参数名和类型，才用反射逐个看字段。三种做法取决于调用前已经知道多少信息。

{{< /go-fold >}}

### 2. Cents 和 int64 的 Type、Kind 各有什么差别？

{{< go-fold "展开我的回答" >}}

用 `type Cents int64` 定义新类型后，两个 Type 不相等，Kind 都是 Int64。装进 any 的 Cents 不能直接断言成 int64。若写成 `type Cents = int64`，那是给原类型起别名，两者的 Type 也相同。

{{< /go-fold >}}

### 3. 传地址了，为什么有些字段仍然不能改？

{{< go-fold "展开我的回答" >}}

我会先看是不是沿着指针走到了原结构体，再看字段是否导出。`CanAddr` 表示能取地址，`CanSet` 才回答能否通过反射赋值。小写字段即使能定位到，也不能直接 Set。读取为接口前还可以检查 CanInterface。

{{< /go-fold >}}

### 4. 怎么区分标签没写和特意留空？

{{< go-fold "展开我的回答" >}}

`Get` 两次都可能给我空字符串。`Lookup` 还多给一个布尔值，标签存在但内容为空时它为真。做工具参数表时，我可以约定缺失就沿用字段名，显式留空就提示配置有误。

{{< /go-fold >}}

### 5. 两个报价单用 DeepEqual 比较就够了吗？

{{< go-fold "展开我的回答" >}}

假设优惠券一边是 nil 切片，另一边是长度为零的非 nil 切片，DeepEqual 会判不同，可用户两次都没拿到优惠。我会先列出影响付款的商品、币种、金额、版本，再按约定比较。两个非 nil 函数值也不会被 DeepEqual 判为相等。

{{< /go-fold >}}

### 6. 数据库和工具为什么能共用一个结构体？

{{< go-fold "展开我的回答" >}}

字段名、类型和标签都能从类型信息里取。数据库映射按列名找接收位置，工具描述按参数名生成输入说明。两边读的标签键可以不同。涉及内部成本这类字段，我会单独定义对外结构体，避免新增字段被一起暴露。

{{< /go-fold >}}

{{< study-aside "延伸阅读 · 从动态方法调用到泛型" >}}

**Go 反射可以调用方法吗？**

可以。

可以通过 `MethodByName` 找到方法，再通过 `Call` 调用。

不过反射调用方法性能较差，也没有编译期类型检查，业务代码里不推荐频繁使用。它更多用于框架、插件、测试工具、RPC 分发等场景。

**反射调用方法**

```go
package main

import (
    "fmt"
    "reflect"
)

type Calculator struct{}

func (Calculator) Add(a, b int) int {
    return a + b
}

func main() {
    c := Calculator{}

    v := reflect.ValueOf(c)
    method := v.MethodByName("Add")

    args := []reflect.Value{
        reflect.ValueOf(10),
        reflect.ValueOf(20),
    }

    results := method.Call(args)

    fmt.Println(results[0].Int())
}
```

**Go 泛型是什么？解决了什么问题？**

Go 1.18 引入了泛型。

泛型的核心作用是：让函数、结构体、接口可以使用类型参数，从而在保持类型安全的前提下复用代码。

没有泛型之前，如果我们想写一个通用函数，要么为每种类型写一份，要么用 interface{}，要么用反射。

比如求两个 int 的最大值：

```go
func MaxInt(a, b int) int
```

求两个 float64 的最大值：

```go
func MaxFloat64(a, b float64) float64
```

逻辑一样，但类型不同，就要重复写。

有泛型之后，可以写成：

```go
func Max[T Ordered](a, b T) T
```

这样同一份代码可以用于 int、float64、string 等支持比较的类型。

面试里可以这样回答：

Go 泛型通过类型参数和类型约束，让我们能写出类型安全的通用代码。它主要解决容器、算法、工具函数中大量重复代码的问题，调用处也能保留具体的类型信息。

{{< /study-aside >}}

## 费曼复盘

{{< study-aside "1　type Money int64，x 装 Money(100)。类型、种类和可取回的值是什么？" >}}

**原答摘录 · 25/25**

> main.Money、int64、true。因为变量 x 里保存的动态类型是 main 包中自定义的 Money 类型，所以直接打印 t 会输出精确的类型名 main.Money；第二行调用 t.Kind() 获取的是它所属的基础分类 int64；…

**回看**　我能区分自定义类型和它所属的整数类别。

**现在的回答**　类型是 main.Money，Kind 是 Int64。Interface() 取回后断言 Money 能成功。

**换个条件**　断言 int64？

失败，取出 Money 再转换。

{{< /study-aside >}}

{{< study-aside "2　x=100，分别对 ValueOf(x) 和 ValueOf(&x).Elem() 判断 CanSet，后者设成 200。" >}}

**原答摘录 · 25/25**

> false、true、200。因为 v1 是直接把值 x 传进 reflect.ValueOf(x) 得到的反射值，不可修改，所以 v1.CanSet() 为 false；v2 是先把地址 &x 传进去再调用 .Elem() 取出指针指向的原变量，…

**回看**　我找到了写回原件需要的那一步。

**现在的回答**　false、true、200。拷贝不能直接改原件，沿指针走到 x 才能写。

**换个条件**　x 是 string 还能 SetInt 吗？

不能，CanSet 和种类匹配都要检查。

{{< /study-aside >}}

{{< study-aside "3　商品编号 1001，名称 apple，零价格设置 omitempty。JSON 有几项？" >}}

**原答摘录 · 25/25**

> 最终输出的 JSON 字符串是：{"id":1001,"name":"apple"}。其中 Stock 没有出现，是因为它的标签里写了 omitempty（意思是“如果字段值等于该类型的零值，序列化时就省略不输出”），而 p.Stock 恰好是 int 的零值 0，于是被自动省掉了；…

**回看**　我读出了标签，还可以把省略与零价格的含义说清。

**现在的回答**　只剩 id 和 name。若零表示免费，就别把零和缺少字段编码成同一种结果。

**换个条件**　工具也能用这些标签吗？

能借用外部字段名，必填和授权需要另定规则。

{{< /study-aside >}}

{{< study-aside "4　nil 切片与非 nil 空切片做 DeepEqual，两个相同内容的切片呢？" >}}

**原答摘录 · 24/25**

> false、true、false。第 1 行输出 false，因为 var a []int 是没有分配底层数组的 nil 切片，而 b := []int{} 是已经初始化过的非 nil 空切片，尽管它们长度都是 0，…

**回看**　我想到了读者真正要比较的业务字段。

**现在的回答**　第一组 false，第二组同类型同元素时 true。订单比较前先约定 nil 和空代表什么。

**换个条件**　两个非 nil 函数做 DeepEqual？

返回 false，即使传入同一个函数。

{{< /study-aside >}}

<a id="临场追问"></a>

## 模拟面试

### 给你一段通用更新代码，允许客户端指定字段名，你敢直接调 Set 吗？

假如商品有 `Price` 和 `OwnerID`，只检查字段存在、能写、类型一致，用户就可能连归属都改掉。我会先把允许修改的字段列出来，核对当前用户能编辑这件商品，再检查金额范围。能通过 `CanSet` 只说明 Go 允许我改这块数据。

**追问　一次改五个字段，最后一个出错怎么办？**

如果我边检查边写，前四个可能已经变了。简单的商品我会先解码到新对象，全部检查完再提交。碰到切片、map 或指针，直接复制结构体还会共享下面的数据，得把要修改的那部分也单独复制。

### 你说反射慢，准备怎么测？

我会拿同一批商品分别跑三种写法。第一种直接访问 `p.Price`，第二种每次 `FieldByName("Price")`，第三种先查好字段下标再循环。都把读到的价格累加到一个能检查的结果里，先验证三个总价相同。

```go
var total int64

func BenchmarkReadPrice(b *testing.B) {
    p := Product{Price: 800}
    v := reflect.ValueOf(&p).Elem()
    f, _ := v.Type().FieldByName("Price")
    b.ReportAllocs()
    b.ResetTimer()
    var sum int64
    for i := 0; i < b.N; i++ {
        sum += v.FieldByIndex(f.Index).Int()
    }
    total = sum
}
```

把循环里的表达式分别换成另外两种，执行 `go test -bench=. -benchmem -count=5`。我会看每次操作花多少时间，分配多少字节、几次。若只有字段查找贵，缓存位置就够了。要是整条接口都慢，我还得去看查商品的网络请求排了多久。

我把三种写法放在一起跑了五遍。环境是 Windows、Go 1.26.1、i9-13900HX，每组基准时间设成 200 毫秒，固定读同一件商品。

| 循环里读价格的方法 | 五次结果的中位数 | 每次额外分配 |
| --- | ---: | ---: |
| `p.Price` | 0.20 ns | 0 次 |
| `v.FieldByIndex(f.Index).Int()` | 2.33 ns | 0 次 |
| `v.FieldByName("Price").Int()` | 58.73 ns | 0 次 |

按名字找的五次结果从 35.89 到 98.36 ns，波动挺大。直接访问同一个固定字段，编译器又很容易把循环简化。我会从这张表带走两件事。反复按名字找的位置值得先缓存，三种写法都没测出每次额外的堆分配。要判断接口能快多少，还得把不同商品、解码和网络耗时放回去。

### 解析 JSON 很快，一百个商品一起查为什么还慢？

假设十毫秒就能解析完一批结果，可商家要两百毫秒才回一条。下一章我会把发请求、等网络、解析响应分开计时，再看看 `go fetch()` 这一行实际帮了我什么。

参考 [Go 反射三法则](https://go.dev/blog/laws-of-reflection)、[reflect](https://pkg.go.dev/reflect) 和 [encoding/json](https://pkg.go.dev/encoding/json#Unmarshal)。



## 收尾速记

以后我再看到工具报参数错误，会先把输入、结构体、字段表和最终执行的参数排成四列。在输入那一栏写一份缺失、一份 null、一份数字零、一份字符串零。若两行从某一列开始再也分不开，就回到那一列之前找原因。最后的执行函数拿到一个零，已经没有办法知道用户当初到底发了什么。

先找出字段约定，再走到原变量，解码成功以后仍要核对权限。

[回到本章双栏速查纸](../08-reflection-a4.html) · [上一章](../07-interface/) · [下一章](../09-gmp/) · [回到目录](../)
