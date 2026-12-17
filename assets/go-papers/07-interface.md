## 01　返回的 error 为什么不等于 nil

**先查类型**　error 是接口，只要求 Error() string。函数返回 error 时，return 那一行有一次赋值。直接 return nil，接口里没有具体类型。返回值写成空指针，接口照样记下指针类型。

```go
type PaymentError struct{ Msg string }
func (e *PaymentError) Error() string { return e.Msg }
func check() error {
    var e *PaymentError
    return e
}
err := check()
fmt.Printf("%T %t", err, err == nil)
// *main.PaymentError false
```

**修复位置**　失败时构造 &PaymentError{Msg: "余额不足"}，成功路径直接 return nil。接口调用能找到 Error 方法，进入方法后访问空指针的 Msg 才会 panic。排查时先打印 %T，避免被错误文本误导。

## 02　把变量的声明和本次赋值分开看

```go
type Payment interface{ Pay(int64) error }
type Alipay struct{}
func (Alipay) Pay(n int64) error { return nil }
var p Payment = Alipay{}
var x any = p
```

**静态类型**　p 是 Payment，可以调用 Pay。x 是 any，方法要求为空，能接收各种值。即使知道里面有 Alipay，直接写 x.Pay(100) 也编译不过。

**动态类型和值**　两者都装了 Alipay 和那一个结构体值。接口赋给另一个接口时保留原来的具体类型。把 p 改成另一个渠道，x 仍然保留先前的值。若具体值是指针，复制后仍指向同一对象。

**实现条件**　方法名、参数类型、结果类型都要匹配。参数名可以不同。Pay(int) error 和 Pay(int64) error 是两个签名。实现方不用声明 implements。调用方只要求 Pay，渠道可以有额外的 Refund。

## 03　把 Pay 换成指针接收者

```go
func (a *Alipay) Pay(n int64) error { return nil }
var _ Payment = (*Alipay)(nil) // 编译时检查
a := Alipay{}
a.Pay(100)            // 变量可取址，等价于 (&a).Pay(100)
var p Payment = &a    // 可以
// var q Payment = a  // 缺少 Pay
```

**方法集**　T 拥有接收者为 T 的方法，*T 同时拥有 T 和 *T 的方法。调用时的自动取址不会替你改掉接口赋值的类型。若 Pay 采用值接收者，Alipay 和 *Alipay 都满足 Payment。

**从 map 取渠道**　map 元素不能直接取地址。若需修改原渠道，可存 *Alipay，先检查键和指针再调用。取出结构体给局部变量后修改的是副本。

<!-- column -->

## 04　断言、转换与分支

```go
var x any = int64(100)
a, ok1 := x.(int)    // 0 false
b, ok2 := x.(int64)  // 100 true
n := int(b)          // 100
```

**断言具体类型**　x.(T) 要求当前的动态类型就是 T。失败时双返回值得到 T 的零值和 false，单返回值会 panic。成功且值恰好为零时 ok 仍然是 true。

**断言接口**　x.(Payment) 看当前具体类型有没有完整实现 Payment。成功后可以调 Pay。若装着 *Alipay 空指针且它实现了 Payment，断言也会成功。

**转换**　int(b) 按转换规则得到一个 int。接口中装着 int64 时不能直接写 int(x)。自定义 type Cents int64 也是独立类型，断言 int64 会失败。

```go
switch v := x.(type) {
case nil:      // 空接口值
case int64:    // 这里 v 是 int64
case string:   // 这里 v 是 string
default:       // 其他类型
}
```

## 05　比较之前先看动态类型

**与 nil 比**　var p *Product 后，p == nil 成立。var c any = p 后，c == nil 为假。c == (*Product)(nil) 为真。装有切片的接口也能跟 nil 比较。

**两个接口比**　都为 nil 则相等。动态类型不同直接返回 false，例如 int(100) 和 int64(100)。相同才比较具体值。两个 *Product 比地址，两个 []int 即使都为空也会 panic。map、函数也有这个问题。

**作为键**　map[any]int 在编译时合法，实际插入 []int 键会 panic。按商品号查商品时用 map[string]Product，把限制写在声明里。

## 06　让订单测试能控制支付结果

```go
type OrderService struct{ pay Payment }
func (s OrderService) Place(n int64) error {
    if n <= 0 { return errors.New("金额有误") }
    return s.pay.Pay(n)
}
```

**依赖从外部传入**　组装服务时传真实渠道，测试传记录调用次数、收到金额和预设错误的替身。需要修改记录，替身的 Pay 用指针接收者。构造函数收 Payment，返回具体服务。

**三组测试**　非法金额返回错误且调用零次。正常订单调用一次、分数正确、返回 nil。余额不足调用一次、原错误可识别、没有发货。超时若无法确认结果，查原订单再决定下一步。

**工具注册**　按名称查 map[string]Tool，先用 ok 判断是否存在，再调 Run。只有部分工具支持预览时，单独断言 Previewer。相同操作换不同实现用接口，同一算法保留不同输入类型可用泛型。


