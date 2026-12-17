## 01　程序入口与并发

**启动顺序**　被依赖包先初始化 → 本包变量按依赖初始化 → 本包 init → main。空白导入只要初始化效果。导入 net/http/pprof 不会自己启动 HTTP 服务。

**Go 适合后端**　goroutine 组织大量等待，静态类型提前暴露参数错误，标准库覆盖网络与测试，GC 处理不可达堆对象。代价仍有内存、调度、回收与下游容量。

**进程、线程、G**　进程持有资源。OS 调度线程。Go 运行时把多个 goroutine 分配给线程。并发看多件事能否一起推进，并行看同一时刻是否同时执行。

**先后手**　go hello() 不等调用结束。main 返回程序退出。Hello 可早、可晚、可缺席。等待关闭只能保证看到 close 之前完成的写入。计数器自增仍要同步。

```go
done := make(chan struct{})
go func() { work(); close(done) }()
<-done  // 已执行到关闭，不代表业务成功
```

## 02　声明、作用域、函数

**声明**　var n int 为 0，bool 为 false，string 为空串，未初始化指针、切片、map、channel、接口为 nil。const 声明常量。短声明用于函数内，同作用域至少一个新的非空白变量。

**遮蔽**　if 内的短声明可新建同名 err。要更新外层变量先声明新变量再用 =。多重赋值先算右侧，a, b = b, a 可交换。_ 忽略结果，不能读它。

**控制流**　for 有条件、三段式、range；break 整体退出，continue 跳过本轮。switch 默认不贯穿。函数返回多个值直接分开接。实现可用寄存器或栈。

**可变参数**　func f(xs ...int) 只允许最后一个参数可变。函数内 xs 是切片。f(s...) 可共享原数组。f() 在此例收到 nil 切片。

## 03　值传递与初始化

**先找副本**　数组和结构体复制各元素、字段。指针复制地址。切片复制起点、长度、容量。map 副本能访问同一张表。函数内重绑形参不会替换调用方变量。

```go
x := 100
p := &x          // p 的类型 *int
q := p
*q = 80          // x 和 *p 都能看到 80
q = nil          // p 仍然有效
```

**new / make**　new(T) 返回指向 T 零值的 *T。Go 1.26 起 new(100) 指向初值 100。make 初始化 slice、map、chan 并返回该类型。a := new(map[string]int)，a 非 nil，*a 为 nil，向后者写入 panic。

**方法**　值接收者操作副本，修改原对象通常用 *T。可寻址变量调指针方法能自动取地址。别借此推出 T 满足只由 *T 实现的接口。

<!-- column -->

## 04　集合、字符串与 JSON

**range**　对整数切片，v 是元素副本，写原件用 s[i]。Go 1.22+ 语言语义下 := 声明的循环变量逐轮独立。预先声明再用 = 仍复用同一个变量。&v 不等于 &s[i]。

**字节题**　Go你好 → 8 字节，4 个码点，起点 0、1、2、5。byte 是 uint8，rune 是 int32。s[i] 给字节，range 解码 UTF-8。码点数不一定等于用户看到的字数。

**日志**　短表达式直接 +。多段现成字符串用 strings.Join。循环追加用 strings.Builder，可预估 Grow，使用后不复制非零 Builder。%v 看值，%+v 看字段名，%#v 看 Go 表示，%T 看类型，%p 看指针。

**标签**　encoding/json 解释 `json:"age,omitempty"`。int 为 0 时省略，原字段仍在。区分缺失与显式 0 可用 *int。Tom 年龄 0 的原题输出 `{"name":"Tom"}`。

**空结构体**　struct{} 大小为零；struct{}{} 是值。map[string]struct{} 表达集合，查键用 _, ok。bool 为 false 仍算一个键。关闭 chan struct{} 可作广播。

## 05　返回与错误

**返回三步**　先把表达式赋给结果 → 逆序执行 defer → 交给调用方。实参在登记时求值，闭包可在执行时读外部变量。循环中及时释放资源可抽成单次处理函数。

```go
func f() (x int) {
    defer func() { x += 5 }()
    defer func() { x *= 2 }()
    return 10
} // 10 → 20 → 25。匿名结果只改局部则返回 10
```

**错误链**　fmt.Errorf 用 %w 补上下文。errors.Is 看指定错误，errors.As 取对应类型。var e *StockError，传 &e 才能写回。普通业务失败交还 error。

**panic**　沿当前 G 展开，已登记的 defer 仍执行。recover 应在延迟函数里直接调用，不能跨 G 捕获，也不会回到 panic 那行继续。

## 06　原卷最容易失分的三问

**nil 接口**　具体类型与值都空才是 nil。把空 *StockError 装进 error，比较为 false，成功直接 return nil。两接口类型不同不等；动态类型相同但不可比较会 panic。

**逃逸**　返回局部变量地址合法。编译器分析生命周期，内联可能改变决策。用 go build -gcflags="-m=2" main.go 查看，分配影响用基准验证。堆分配多不等于泄漏。

**地址与值**　unsafe.Pointer 仍是指针，uintptr 只是整数，不能保活对象。q 指向 100，打印 *q 得 100，打印 %T 的 q 才是 *int。


