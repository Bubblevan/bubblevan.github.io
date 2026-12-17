---
date: 2026-12-09
title: 我终于搞懂了 Go 的方法接收者：它和继承不是一回事
authors: [bubblevan]
tags: [Go, Python, 编程语言]
---

我第一次从 Python、Java 的写法切到 Go，看到这行代码时停了好一会儿：

```go
func (s Solution) dailyTemperatures(temperatures []int) []int {
    ...
}
```

函数名前面怎么多了一对括号？我当时把它想成了“函数里面再套一个函数”，也怀疑过它是不是 Go 的继承语法。后来我把声明从左到右拆开，才发现括号里写的是一个**方法接收者（receiver）**：它把这个方法和一个类型关联起来，并在方法体内给接收者起名。

我把自己理顺的过程写下来。刚接触 Go、又带着 Python 或 Java 经验的人，很容易在这里把几种不同概念混在一起。

## 我先把方法声明从左到右读一遍

```go
func (s Solution) dailyTemperatures(temperatures []int) []int {
    ...
}
```

| 代码片段 | 名称 | 含义 |
| --- | --- | --- |
| `func` | 关键字 | 声明函数或方法 |
| `(s Solution)` | 接收者 | 说明方法关联到 `Solution` 类型；方法体内用 `s` 表示接收者 |
| `dailyTemperatures` | 方法名 | 方法的名称 |
| `(temperatures []int)` | 参数列表 | 调用方法时传入的普通参数 |
| `[]int` | 返回值 | 方法返回的类型 |

所以，`s Solution` 不是另一个函数，也不是继承关系。它表达的是：**这个方法关联到 `Solution` 类型；调用时传入一个 `Solution` 值，在方法体里用 `s` 访问这个接收者。** 调用 `sol.dailyTemperatures(...)` 时，`sol` 就是接收者。

接收者写在普通参数列表前面，是 Go 语法专门留出的槽位。它回答“这个方法关联到哪个类型”，而后面的参数列表才回答“这次调用还传入了哪些业务数据”。

## 我为什么会把它和 Python 的 `self` 联系起来

Python 里常见的方法写法是：

```python
class Solution:
    def dailyTemperatures(self, temperatures):
        ...
```

这里的 `self` 是方法的第一个显式参数，通常指向调用方法的实例。通过实例访问方法时，Python 的描述符机制会把实例绑定到这个参数上。

Go 的接收者和 Python 的 `self` **作用相近，但语法和方法系统不同**：Python 把实例写在普通参数列表里；Go 把接收者放进方法声明的专用位置，并在编译期把方法登记到接收者类型的方法集合中。接收者名也不是关键字，`s`、`u`、`c` 都可以，只要方法体里保持一致。

我会想到继承，是因为 Java、C++ 常把方法写在类的大括号内部。Go 没有类体这种容器；类型声明和方法声明可以分开写，接收者把方法和类型关联起来。**方法写在类型声明之外，不等于它和类型毫无关系；接收者也不等于父类。**

## `Solution` 接收者是模板约定，不是 Go 的要求

有些在线判题或课程框架会提供这样的类型：

```go
type Solution struct{}

func (s Solution) dailyTemperatures(temperatures []int) []int {
    ...
}
```

如果 `Solution` 是空结构体，算法不访问 `s`，它就只是框架要求保留的接收者。也有判题模板直接使用包级函数：

```go
func dailyTemperatures(temperatures []int) []int {
    ...
}
```

两种写法都可以表达算法。是否要有 `Solution`、评测器通过方法还是普通函数调用，取决于具体模板；这不是 Go 语言要求每道算法题都定义一个 `Solution`。

接收者变量名在方法体里完全用不到时，可以省略：

```go
func (Solution) dailyTemperatures(temperatures []int) []int {
    ...
}
```

这也能看出接收者槽位的作用：它负责声明方法和类型的关联，接收者变量名只是方法体中引用该值的名字。

## 值接收者和指针接收者会不会改到原对象

接收者的值类型或指针类型，决定了方法拿到什么：

```go
func (c Counter) IncByValue() { c.n++ } // 值接收者：方法拿到 Counter 的副本
func (c *Counter) IncByPtr()  { c.n++ } // 指针接收者：方法拿到原对象的地址
```

用一个完整例子看结果：

```go
package main

import "fmt"

type Counter struct{ n int }

func (c Counter) IncByValue() { c.n++ }
func (c *Counter) IncByPtr()  { c.n++ }

func main() {
    c := Counter{}

    c.IncByValue()
    fmt.Println(c.n) // 0：改的是值接收者的副本

    c.IncByPtr()
    fmt.Println(c.n) // 1：改到了原对象
}
```

值接收者会复制整个接收者值。对 `c.n` 这样的普通字段做修改，只影响这份副本；指针接收者拿到原对象地址，因此可以修改原对象的字段。这里说的“复制”是浅复制：若结构体字段里有 slice、map 或指针，副本中的字段可能仍指向共享的数据，不能把值接收者简单理解成“任何修改都与原对象无关”。

我现在按这几条来选：

1. 方法需要修改接收者的字段时，通常用指针接收者 `*T`。
2. 接收者很小、按值传递符合类型语义且方法不需要改原对象时，可以用值接收者 `T`。结构体较大时，指针接收者也能避免复制整份接收者。
3. 类型含有 `sync.Mutex` 等不应复制的状态时，要避免复制它。`bytes.Buffer` 也不应在开始使用后再复制。此类类型通常使用指针接收者；复制锁会破坏同步语义，导致难以排查的问题。
4. 若 `Solution` 没有状态，方法也不修改它，那么使用值接收者还是指针接收者通常不会影响算法结果；具体仍要符合题目模板和项目的一致约定。

## Go 的接口和结构体嵌入为什么也不是继承

我最初会把方法接收者理解成继承，另一个原因是 Go 确实有一些看起来像“类型拿到了别人的行为”的机制。不过它们有自己的规则。

### 接口：类型隐式满足一组方法

```go
type Stringer interface {
    String() string
}

type User struct{ Name string }

func (u User) String() string {
    return u.Name
}
```

`User` 不需要写 `implements Stringer`。只要它的方法集合满足接口要求，就可以在需要 `Stringer` 的地方使用。这个关系是隐式建立的，赋值或传参时由编译器检查。

这和继承的方向不同：继承通常先声明父子关系，再从父级获得行为；Go 中，类型各自声明方法，接口描述需要的方法集合，类型满足接口后即可参与多态调用。若方法使用指针接收者，`*User` 和 `User` 的方法集合不同，具体哪个满足接口也会不同。

### 结构体嵌入：组合字段，并提升部分选择器

```go
type Animal struct{ Name string }

func (a Animal) Speak() string { return "..." }

type Dog struct {
    Animal
    Breed string
}

func example() {
    d := Dog{Animal: Animal{Name: "旺财"}, Breed: "柴犬"}
    _ = d.Speak() // 看起来像继承了 Speak
}
```

`Dog` 里面实际包含一个匿名字段 `Animal`。通过 `d.Speak()` 调用时，Go 将嵌入字段的方法提升为外层的选择器；从含义上看，它仍然是通过 `d.Animal` 访问嵌入字段的方法。

这不是子类型关系。下面的赋值不会通过编译：

```go
func example(d Dog) {
    var a Animal = d // 编译错误：Dog 不是 Animal
    _ = a
}
```

如果 `Dog` 的方法集合满足某个接口，它可以通过接口被使用；这来自接口满足关系，不是因为 `Dog` 继承自 `Animal`。

## `sol.f()` 为什么有时会自动取地址或解引用

初学时很容易只看调用形式：`sol.f()`。值接收者和指针接收者的方法有时都能这样调用，实际差异藏在接收者类型和方法集合里。

- 如果方法使用指针接收者，而 `sol` 是可取地址的变量，`sol.f()` 可以简写为 `(&sol).f()`。
- 如果方法使用值接收者，而调用对象是指针，`p.f()` 可以简写为 `(*p).f()`。
- 这类自动调整有适用条件，例如变量需要可取地址；不能据此推断所有表达式都能互换调用。

因此，调用语法看起来相同，不代表方法收到的东西相同。修改行为、结构体是否被复制，以及接口满足条件，都仍然由值/指针接收者和方法集合决定。

| 维度 | 裸函数 | 值接收者方法 | 指针接收者方法 |
| --- | --- | --- | --- |
| 声明示例 | `func f(t []int) []int` | `func (s Solution) f(...)` | `func (s *Solution) f(...)` |
| 调用示例 | `f(t)` | `sol.f(t)` | 可取地址的 `sol.f(t)` |
| 是否关联到类型 | 否，属于包级函数 | 是，关联到 `Solution` | 是，关联到 `*Solution` |
| 方法体收到的接收者 | 无 | 接收者值的副本 | 接收者地址 |
| 能否改原结构体字段 | 不适用 | 直接改字段只作用于副本 | 可以 |

## Go 和 Python 的方法系统差在哪

Python 的类可以在运行时动态挂载方法。函数作为类属性被实例访问时，会通过描述符机制绑定实例：

```python
class Solution:
    def f(self, x):
        return x + 1

def g(self, x):
    return x * 2

Solution.g = g  # 运行时把函数挂到类上

s = Solution()
print(s.g(3))   # 6；访问实例属性时，s 被绑定为 self
```

Go 的方法则需要在接收者类型所在的包中声明。它没有 Python 那种给另一个包已有类型做 monkey patch 的机制。Go 可以给自己定义的新类型添加方法：

```go
type Celsius float64

func (c Celsius) ToFahrenheit() float64 {
    return float64(c)*9/5 + 32
}

type Weekday int

func (w Weekday) String() string {
    return [...]string{"Mon", "Tue"}[w]
}
```

接收者的基础类型必须是当前包里定义的类型。因此不能在自己的包里直接给 `time.Time` 或 `int` 添加方法；可以定义一个新类型或包装类型，再为这个新类型声明方法。

| 维度 | Python | Go |
| --- | --- | --- |
| 方法如何关联 | 类属性与运行时描述符绑定 | 接收者声明与类型的方法集合 |
| 归属何时确定 | 运行时查找属性 | 编译期检查方法声明与方法集合 |
| 扩展内置类型 | 不能直接给 `int` 等内置类型增加实例方法 | 可先声明基于内置类型的新定义类型，再添加方法 |
| 给别的包已有类型加方法 | 可对部分对象或类动态改写，需谨慎 | 不允许在类型所属包之外声明该类型的方法 |
| 多态主要机制 | 继承和运行时属性查找 | 接口隐式满足与编译期方法集合检查 |

## Go 的同名方法是遮蔽，不是继承链里的覆盖

Python 的类继承有运行时方法解析顺序，子类可以用 `super()` 调用父类实现。Go 没有这个继承链。嵌入类型的方法被提升后，外层类型也可以声明同名方法；外层方法会遮蔽嵌入字段提升上来的方法：

```go
package main

import "fmt"

type Animal struct{ Name string }

func (a Animal) Speak() string { return "generic" }

type Dog struct {
    Animal
    Breed string
}

func (d Dog) Speak() string { return "woof" }

func main() {
    d := Dog{Animal: Animal{Name: "旺财"}}
    fmt.Println(d.Speak())        // woof：选择 Dog 自己的方法
    fmt.Println(d.Animal.Speak()) // generic：显式调用嵌入字段的方法
}
```

这里没有 `super`，也没有父类方法被动态覆盖的关系。`d.Speak()` 选择外层方法；需要嵌入字段的实现时，代码通过 `d.Animal.Speak()` 明确访问。

## 我现在用这四个点判断接收者

1. 函数名前的括号是接收者位置，`(变量名 类型)` 说明方法关联哪个类型，以及方法体内用什么名字访问接收者。
2. 它和 Python 的 `self` 都代表方法调用中的实例/接收者，但 Python 将它作为普通参数，Go 将它放在专门的语法位置。
3. 值接收者拿到接收者值的副本；指针接收者拿到地址。是否会影响原对象，先看接收者类型和字段本身的引用语义。
4. Go 用接口满足关系和结构体组合表达复用与多态；接收者语法本身不表示继承。

进一步阅读：[Go 规范：方法声明](https://go.dev/ref/spec#Method_declarations)、[Go 规范：方法集合](https://go.dev/ref/spec#Method_sets)、[Effective Go：Embedding](https://go.dev/doc/effective_go#embedding)。
