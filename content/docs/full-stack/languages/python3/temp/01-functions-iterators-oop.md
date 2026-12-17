---
title: "Python 第一章：函数、迭代器与面向对象"
description: "从 ChatGPT 学习对话整理的五讲原文，包含代码示例、费曼题、回答与批改。"
---

> 原始对话整理稿：按五讲顺序保留提问、讲解、示例代码、费曼考核与批改；原网页中的代码执行控件转为 Markdown 代码块，交互实验以可展开的原文状态记录放回对应位置。

11月21日周六 15:46  
**你说：**  
Python面试题 _ 小林coding.pdf  
PDF  
Python的话，我稍微会一点，你这样给我组织章节，然后我来去做复习和新学习吧，首先是把这个我发给你的PDF的第四部分函数作用域闭包和第五部分迭代器和生成器，还有第六部分的面向对象给打包成一个章节，然后供我来学习。第二章节就是异常处理第七部分，上下文管理，还有第八部分的模块类型，注解和工程实践。第三部分是我真正想学的对应这个PDF的第九。因此后面就可以这样一步一步对应下去，第三部分是这个gil，第10部分是这个async io异步编程，第十一步是内存管理和垃圾回收啊，第12部分是C Python.  
**ChatGPT 说：**  

我们就以你上传的《小林coding Python 面试题》为主教材，重新组织成 6 大章。前面的第 1～3 部分（基础类型、List/Tuple、Dict/Set）暂时视为你已经掌握的基础，后续发现知识漏洞再补。  

学习目标不只是背 Python 八股，而是逐渐达到：能够解释代码行为、理解底层机制，并在 Python 后端与 Agent 开发中正确使用这些机制。  

### 一、Python 六大学习章节

学习路线  

对应 PDF 第 4～12 部分  

各章所含原 PDF 面试题数量，总计约 84 道。第一、二章是基础铺垫，第三章起重点深入。  

01  

函数、迭代器与面向对象  

5 讲 · 30 题

原 PDF 第 4、5、6 部分  

函数参数、LEGB、闭包、装饰器、yield、迭代协议、类、继承、MRO、描述符  

02  

异常处理与 Python 工程实践  

3 讲 · 18 题

原 PDF 第 7、8 部分  

异常传播、with、上下文管理器、import、虚拟环境、类型注解、Pydantic、文件与 JSON  

03  

多线程、多进程与 GIL  

3 讲 · 10 题

原 PDF 第 9 部分  

并发与并行、GIL、线程安全、Lock/RLock、线程池、进程池、Future、自由线程构建  

04  

asyncio 异步编程  

4 讲 · 12 题

原 PDF 第 10 部分  

事件循环、await、Task、Future、gather、TaskGroup、超时、取消、Semaphore、contextvars  

05  

内存管理与垃圾回收  

3 讲 · 8 题

原 PDF 第 11 部分  

对象布局、引用计数、循环引用、分代 GC、内存占用、对象生命周期、tracemalloc  

06  

CPython 执行原理与性能优化  

2 讲 · 6 题

原 PDF 第 12 部分  

代码执行流程、字节码、.pyc、dis、对象缓存、性能分析、lru_cache  

第 3～6 章会比 PDF 讲得更深入，尤其是 GIL、asyncio、GC 和 CPython；它们相互联系，也与操作系统知识有交叉。  

### 二、第一章具体拆成五讲

原 PDF 的 4～6 部分共有 30 道题，如果一次讲完，复习效果反而不好。我们拆成以下五讲，每讲先学习再费曼测试。

讲次  

主题  

对应 PDF  

1.1  

函数对象、参数、默认值和作用域  

4.1～4.5  

1.2  

闭包、lambda、装饰器及调用顺序  

4.6～4.11  

1.3  

迭代协议、生成器、yield、惰性计算  

5.1～5.8  

1.4  

类、实例、方法、继承、多态与 MRO  

6.1～6.6  

1.5  

property、描述符、特殊方法、slots  

6.7～6.11  

每讲采用固定流程：基础概念 → 代码例子 → 实际业务场景 → 面试易错点 → 费曼考核。你提交答案后，我按题评分，区分概念错误、遗漏和表达问题，然后直接推进下一讲，不要求补考。

## 第一章 · 第 1.1 讲：函数与作用域

教材范围：PDF 4.1～4.5，约第 25～28 页  

这一讲先搞清楚五个知识点。  

### 1. Python 的函数也是对象

在 Go 等语言里你也见过把函数传给其他函数的写法。Python 的函数更是标准的一等对象，可以赋值、传参、返回、放入容器。  

```python
def hello():
    print("Hello!")

a = hello
b = hello()

print(a)
print(b)
```

关键区别：  

hello 是函数对象本身。  

hello() 是调用函数，得到它的返回值。  

a = hello 不执行函数。  

b = hello() 会执行函数；由于没有显式 return，b 是 None。  

这就是为什么 Agent 的 Tool Registry 可以这样设计：  

```python
def search(query):
    return f"搜索: {query}"

def calculate(expression):
    return eval(expression)  # 仅示意；不要对不可信输入使用 eval

tools = {
    "search": search,
    "calculate": calculate
}

result = tools["search"]("Python GIL")
```

字典保存的是可调用函数，而不是预先执行的结果。需要调用哪个工具时，再通过名称获取并调用它。  

### 2. 位置参数、关键字参数、*args 和 **kwargs

看下面这个函数：  

```python
def example(a, b, *args, **kwargs):
    print(a)
    print(b)
    print(args)
    print(kwargs)

example(1, 2, 3, 4, name="Tom", age=20)
```

输出：  

```text
1
2
(3, 4)
{'name': 'Tom', 'age': 20}
```

可以这样理解：  

参数  

作用  

a, b  

普通形参，可按位置传入  

*args  

收集多余的位置参数，形成 tuple  

**kwargs  

收集多余的关键字参数，形成 dict  

还有个容易混淆的地方：在函数定义中，*args 表示收集；在函数调用中，*items 表示展开。  

```python
def add(a, b):
    return a + b

nums = [10, 20]
print(add(*nums))  # 30
```

PDF 还涉及 / 与 * 限制参数传递方式，例如：  

```python
def request(url, /, *, timeout=5):
    pass
```

url 只能按位置传入，timeout 只能按关键字传入。  

### 3. 为什么可变默认参数是经典陷阱？
```python
def append_item(x, items=[]):
    items.append(x)
    return items

print(append_item(1))
print(append_item(2))
```

输出：  

```text
[1]
[1, 2]
```

原因在于：默认参数在函数定义执行时求值，而不是每次调用时重新创建。  

第一次调用和第二次调用共享同一个默认列表。  

推荐写法：  

```python
def append_item(x, items=None):
    if items is None:
        items = []
    items.append(x)
    return items
```

这个区别在 Agent 开发里尤其重要。如果某个工具函数意外共享默认的 history=[]，不同调用之间就可能串数据。  

### 4. LEGB：Python 查找变量的顺序

变量查找：从内向外  

L  

Local  

当前函数  
E  

Enclosing  

外层函数  
G  

Global  

模块全局  
B  

Builtins  

内置名称  
在普通函数中，名字按 L → E → G → B 的顺序查找，找到即停止。  

例如：  

```python
x = 10

def outer():
    x = 20

    def inner():
        x = 30
        print(x)

    inner()

outer()
```

输出 30，因为当前函数的局部作用域已经找到 x。  

但是注意下面的陷阱：  

```python
x = 10

def test():
    print(x)
    x = 20

test()
```

这里不是输出 10，而是抛出 UnboundLocalError。  

因为 Python 在编译函数代码时就会根据赋值语句判断普通局部变量。既然函数内部有 x = 20，那么 x 被认定为局部变量，前面的 print(x) 读取了尚未绑定的局部变量。  

### 5. global 与 nonlocal

这两个关键字都与重新绑定外部变量有关，但目标作用域不同。  

```python
count = 0

def change():
    global count
    count += 1

change()
print(count)  # 1

global 指向函数所属模块的全局变量。
```

而 nonlocal 用来修改外层函数中的变量：  

```python
def outer():
    count = 0

    def increment():
        nonlocal count
        count += 1
        return count

    return increment

counter = outer()

print(counter())  # 1
print(counter())  # 2
```

这里还顺带预习了一个重要概念：闭包。虽然 outer() 已经执行结束，但 counter 仍然能够访问其捕获的 count 绑定。下一讲会系统解释这种机制。  

另外，修改外部列表的内容不等于重新绑定列表名字，因此下面通常不需要 global：  

```python
items = []

def add_item(x):
    items.append(x)
```
### 三、第 1.1 讲费曼考核

请先不要运行代码，根据自己的理解回答。共 5 题，每题 20 分，总分 100 分。重点在于说清楚为什么，而不只是给出结果。  

第一讲 · 费曼答题卡  

可以只回答已掌握的部分，不需要一次写得很完美。  

5/5  

#### Q1 · 函数对象（20 分）

解释 `f` 和 `f()` 的区别。为什么工具注册表通常存储函数对象，而不是函数调用后的结果？  

#### Q2 · 参数机制（20 分）

对于 `def f(a, *args, **kwargs)`，调用 `f(1, 2, 3, name='A')` 时三个参数各是什么？调用处使用 `*items` 又代表什么？  

#### Q3 · 可变默认参数（20 分）

连续两次调用 `add(1)`、`add(2)` 为什么可能共享一个列表？应该怎么修改？为什么 `items or []` 与 `items is None` 不完全等价？  

#### Q4 · LEGB 与局部变量（20 分）

`x = 10; def f(): print(x); x = 20`，调用 `f()` 会得到什么结果？为什么 Python 不直接读取全局变量 x？  

#### Q5 · global、nonlocal（20 分）

`global` 和 `nonlocal` 分别修改哪个作用域的名字？为什么函数中执行 `items.append(1)` 通常不需要声明，而 `items = [1]` 可能需要？  

提交答案，批改并进入第 1.2 讲  

第一章学完后，我们会再做一次跨知识点综合考核，例如让你分析一个 Agent 工具注册与调用的小型 Python 实现，解释里面为什么使用闭包、装饰器、生成器和类。这样就能把分散的八股知识真正串起来。  

---

星期二 15:57  
**你说：**  
这是我的 Python 第一章第 1.1 讲费曼答案。请按后端初学者标准逐题评分（每题20分），区分概念错误、知识遗漏和表达问题，讲解薄弱点。无论是否通过，不要补考；批改后直接进入第 1.2 讲闭包、lambda 和装饰器，先讲概念及代码与业务例子，再出费曼题。不要考尚未讲过的知识。  

#### Q1 · 函数对象（20 分）
解释 f 和 f() 的区别。为什么工具注册表通常存储函数对象，而不是函数调用后的结果？  
我的回答：f 代表函数对象本身的引用，可以直接被赋值给变量、放入容器或作为参数传递，而 f() 则是立即执行该函数并得到其返回值（若没有显式 return 则返回 None）。工具注册表（Tool Registry）通常存储函数对象 f 而不是调用结果，是因为注册阶段并不知道运行时的用户输入和动态参数，存储函数对象能实现“延迟调用”，让 Agent 在真正需要时先通过名称检索到可调用对象，再结合运行时解析出的参数动态触发执行；如果存成 f()，就相当于在初始化时把函数写死执行了一遍，既无法接收动态参数，也无法在后续被反复按需触发。  

#### Q2 · 参数机制（20 分）
对于 def f(a, *args, **kwargs)，调用 f(1, 2, 3, name='A') 时三个参数各是什么？调用处使用 *items 又代表什么？  
我的回答：对于 def f(a, *args, **kwargs)，当执行 f(1, 2, 3, name='A') 时，普通形参 a 会按位置接收到 1，*args 会把多余的位置参数收集打包成一个元组 (2, 3)，而 **kwargs 会把多余的关键字参数收集打包成一个字典 {'name': 'A'}。与函数定义处“收集”参数的作用相反，在函数调用处使用 *items（如 f(*items)）代表序列解包（展开），即把 items 这个可迭代对象内部的元素逐一拆解出来，作为独立的位置参数依次传递给函数。  

#### Q3 · 可变默认参数（20 分）
连续两次调用 add(1)、add(2) 为什么可能共享一个列表？应该怎么修改？为什么 items or [] 与 items is None 不完全等价？  
我的回答：连续调用 add(1) 和 add(2) 会共享同一个列表，是因为 Python 函数的默认参数是在执行 def 定义语句时一次性求值并绑定到函数对象上的，而不是在每次调用函数时重新创建，因此默认列表对象会在多次调用间被原地保留和持续修改。正确的修改方法是将默认值设为不可变的 None，并在函数体内部通过 if items is None: items = [] 按需创建新列表。之所以不能用 items or [] 完全替代 items is None，是因为 or 判断的是对象的真假值（truthiness）：如果调用方明确传入了一个外部的空列表 [] 并希望函数原地向其追加元素，由于空列表的布尔值为假，items or [] 会误判并丢弃调用方传入的列表、另建一个新列表，而 items is None 只在确实未传参或传入 None 时才新建列表，逻辑更准确。  

#### Q4 · LEGB 与局部变量（20 分）
x = 10; def f(): print(x); x = 20，调用 f() 会得到什么结果？为什么 Python 不直接读取全局变量 x？  
我的回答：得到unboundlocalerror。因为 Python 在编译函数代码块时就会静态确定每个名字的作用域：只要函数内部存在对变量 x 的赋值语句（如 x = 20）且没有使用 global 或 nonlocal 声明，编译器就会把 x 标记为整个函数体内的局部变量；因此当运行时执行到赋值语句之前的 print(x) 时，解释器只会去局部作用域寻找 x，发现它尚未被绑定值，便直接抛出 UnboundLocalError，而不会回退到全局作用域读取外部的 x。  

#### Q5 · global、nonlocal（20 分）
global 和 nonlocal 分别修改哪个作用域的名字？为什么函数中执行 items.append(1) 通常不需要声明，而 items = [1] 可能需要？  
我的回答：global 用于在函数内部声明变量名指向当前模块的全局（Global）作用域，而 nonlocal 用于声明变量名指向外层嵌套函数（Enclosing）的作用域，两者的核心作用都是让内部函数能够对外部作用域的变量名进行重新绑定。在函数内执行 items.append(1) 通常不需要声明，是因为代码只是按照 LEGB 顺序查找到外部 items 指向的列表对象，并通过方法原地修改该可变对象的内容，并没有重新绑定 items 这个变量名本身；而执行 items = [1] 是对变量名的赋值重绑定操作，Python 默认会将其视作创建局部变量，若你的真实意图是让外部作用域的 items 指向这个新列表，就必须显式使用 global 或 nonlocal 进行声明。  
**ChatGPT 说：**  
### Python 第一章 · 第 1.1 讲费曼批改

最终成绩 · 函数基础与作用域  

99  

/ 100 分  

通过  

五道题全部掌握核心机制，没有实质性概念错误。仅 Q1 有一处不够严谨的绝对化表达。  

### 一、逐题评分

题目  

得分  

判断  

Q1 函数对象与 Tool Registry  

19/20  

轻微表达过度  

Q2 *args、**kwargs  

20/20  

完全正确  

Q3 可变默认参数  

20/20  

完全正确  

Q4 LEGB 与局部变量  

20/20  

完全正确  

Q5 global、nonlocal  

20/20  

完全正确  

总分  

99/100  

通过  

#### Q1 · 函数对象：19/20

你准确解释了函数是一等对象、注册与调用阶段分离，以及 Tool Registry 的动态参数绑定。这已经是合格的后端面试答案。  

唯一扣分点在于：  

如果存成 f()，就无法在后续被反复按需触发。  

这一表述并非在所有情况下都成立。因为 f() 的返回值也有可能恰好是另一个函数对象。  

```python
def factory():
    def tool(query):
        return f"Searching {query}"
    return tool

registry = {
    "search": factory()
}

print(registry["search"]("Python"))
```

这里 factory() 在注册阶段已经调用了，但它返回的是可以重复执行的函数。  

更准确的说法： 普通 Tool Registry 通常保存工具函数本身，以便运行时使用动态参数调用；若保存函数调用结果，则其后续行为取决于这个结果是否仍然可调用。  

这不影响你对核心机制的掌握。  

#### Q2 · 参数机制：20/20

你准确区分了定义处的参数收集与调用处的参数展开，并且明确 args 是 tuple，kwargs 是 dict。  

没有需要纠正的概念。  

#### Q3 · 可变默认参数：20/20

这题回答得非常完整，尤其解释了 items or [] 会破坏调用者显式传入空列表的对象身份。  

你理解的是对象共享和名字绑定，而不只是记住了“不要使用 [] 作为默认值”的面试口诀。  

#### Q4 · LEGB：20/20

你正确指出了 UnboundLocalError，并且区分了编译阶段的局部变量判定与运行阶段的实际取值。  

这是非常重要的区分。Python 并不是执行到 x = 20 那一行才临时决定 x 属于局部变量。  

#### Q5 · global 与 nonlocal：20/20

正确区分了修改对象和重新绑定变量名。  

补充一个小规则：nonlocal x 要求外层某个非全局函数作用域中已经存在 x 的绑定。如果找不到，代码会出现 SyntaxError；它不能直接指向模块全局变量。  

这一点是补充条件，不属于你原答案的错误。  

### 二、本讲薄弱点总结

实际上没有需要重新学习的大块内容，只有两个值得带到后续课程里的边界条件：  

函数对象与函数返回值不能简单等同于“可调用”与“不可调用”。 函数调用结果本身也可能是可调用对象。  

作用域声明与对象修改是不同层次的机制。 global、nonlocal 修改的是名字解析和绑定规则，并不提供线程安全或共享状态同步。  

这两个边界恰好会在接下来的闭包、函数工厂和装饰器里再次出现。  

按照约定，不补考，直接进入第 1.2 讲。  

## 第一章 · 第 1.2 讲：闭包、lambda 与装饰器

教材范围：PDF 4.6～4.11，约第 28～33 页  

这一讲比上一讲更接近 Python 的核心特性。我们不仅要知道语法，还要能回答三个问题：  

外层函数已经执行结束了，为什么内部函数还能访问它的变量？  

装饰器为什么可以在不修改原函数代码的情况下增强其行为？  

为什么多个装饰器叠加时，定义、包装和实际执行的顺序并不相同？  

### 1. 闭包（Closure）：函数怎样保存状态？

先看一个最简单的例子。  

```python
def outer():
    count = 0

    def increment():
        nonlocal count
        count += 1
        return count

    return increment

counter = outer()

print(counter())  # 1
print(counter())  # 2
print(counter())  # 3
```

你可能会疑惑：  

outer() 明明已经执行结束，局部变量 count 为什么没有消失？  

原因是 outer() 返回的内部函数 increment 仍然引用了 count 所在的变量绑定。  

这就形成了闭包。  

闭包 = 函数 + 它捕获的外层函数变量绑定。  

闭包的执行与状态保留  

CPython 会使用 cell 对象保存捕获的绑定。外层调用结束，不代表被闭包引用的状态立即消失。  

这里有三个要点。  

第一，闭包保存的不是定义时的数值快照。 它保存的是变量绑定，后续读取可能得到变化后的值。  

第二，每次调用外层函数通常创建独立状态。  

```python
counter_a = outer()
counter_b = outer()

print(counter_a())  # 1
print(counter_a())  # 2
print(counter_b())  # 1
```

两个计数器互不影响。  

第三，闭包不一定需要 nonlocal。 如果只是读取外层变量，或者修改其指向的列表内容，就不需要重新绑定名字，因此也通常不需要 nonlocal。  

业务实例：Agent 的工具调用计数器  
```python
def make_tool_counter(tool_name):
    count = 0

    def record():
        nonlocal count
        count += 1
        print(f"{tool_name}: {count} calls")

    return record

search_counter = make_tool_counter("search")
memory_counter = make_tool_counter("memory")

search_counter()  # search: 1 calls
search_counter()  # search: 2 calls
memory_counter()  # memory: 1 calls
```

闭包可以很方便地为不同工具保存独立的计数状态。  

不过，它不自动保证线程安全。如果多个线程并发修改共享计数器，仍可能发生竞争，这留到第三章 GIL 再深入讲。  

### 2. lambda 与循环变量的延迟绑定

lambda 是创建匿名函数的一种语法。  

```python
square = lambda x: x * x

print(square(5))  # 25
```

它与下面的普通函数在计算行为上基本相同：  

```python
def square(x):
    return x * x
```

主要区别是 lambda 只能写一个表达式，不适合复杂逻辑。  

经典陷阱：为什么三个 lambda 都返回 2？  
```python
funcs = [lambda: i for i in range(3)]

print([f() for f in funcs])
```

结果：  

```text
[2, 2, 2]
```

问题不在 lambda 本身，而在延迟绑定（Late Binding）。  

这三个函数引用了同一个外部变量 i。等它们真正执行时，循环已经结束，i 最后的值是 2。  

可以使用默认参数修复：  

```python
funcs = [lambda i=i: i for i in range(3)]

print([f() for f in funcs])
# [0, 1, 2]
```

区别在于：默认参数的表达式在每次创建函数时求值，因此不同函数的默认参数各自保存对应的值。  

这与上一讲的可变默认参数机制实际上是同一条规则。  

Agent 场景：批量创建工具回调  
```python
tool_names = ["search", "memory", "calculator"]

callbacks = []

for name in tool_names:
    callbacks.append(lambda: print(name))

for callback in callbacks:
    callback()
```

三个回调都会打印 calculator。  

正确写法：  

```python
for name in tool_names:
    callbacks.append(
        lambda name=name: print(name)
    )
```

这在创建延迟执行的回调、定时任务和工具注册函数时很容易遇到。  

### 3. 装饰器（Decorator）：不修改原函数，增强其行为

装饰器最常见的形式是一个高阶函数，它接收原函数，返回包装后的新函数。  

```python
from functools import wraps

def logger(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        print("Before calling")

        result = func(*args, **kwargs)

        print("After calling")
        return result

    return wrapper

@logger
def search(query):
    print(f"Searching {query}")
    return "success"

search("Python GIL")
```

输出：  

```text
Before calling
Searching Python GIL
After calling
```

这里最重要的是理解：  

```python
@logger
def search(query):
    ...
```

相当于：  

```python
def search(query):
    ...

search = logger(search)
```

装饰器的两个阶段  

定义 / 装饰阶段  

创建 search 原函数 → logger(search) → 返回 wrapper → 名字 search 绑定新函数  

运行 / 调用阶段  

调用 search("Python GIL") → 进入 wrapper → 调用原函数 → 返回结果  

装饰器在函数定义执行时应用，而包装函数的主体通常在之后实际调用时运行。  

装饰器最容易混淆的地方，就是把这两个阶段当成同一件事。  

业务实例：工具注册装饰器  

回到上一讲的 Tool Registry，我们可以这样组织：  

```python
TOOLS = {}

def register(name):
    def decorator(func):
        TOOLS[name] = func
        return func

    return decorator

@register("search")
def search(query):
    return f"Results for {query}"

@register("memory")
def memory(query):
    return f"Memories for {query}"

print(TOOLS.keys())

result = TOOLS["search"]("Python")
print(result)
```

这里 register("search") 是一个装饰器工厂，它返回真正接收函数的装饰器。  

在定义 search 时，装饰器就把它加入 TOOLS 字典；但这时没有执行任何搜索业务。  

之后由 Agent 根据工具名称，才真正调用搜索函数。  

这说明：装饰器不一定要返回新的包装函数，也可以完成注册之后原样返回原函数。  

### 4. 带参数装饰器与多个装饰器的执行顺序
### 4.1 带参数装饰器

下面实现一个简单的重试装饰器：  

```python
from functools import wraps

def retry(times):
    def decorator(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(times):
                try:
                    return func(*args, **kwargs)
                except TimeoutError:
                    if attempt == times - 1:
                        raise

        return wrapper

    return decorator

@retry(3)
def call_tool():
    print("Calling tool...")
    return "OK"
```

注意这里有三层函数：  

层级  

函数  

职责  

1  

retry(times)  

接收配置参数  

2  

decorator(func)  

接收被装饰函数  

3  

wrapper(*args, **kwargs)  

接收真正的业务调用参数  

等价关系：  

```python
call_tool = retry(3)(call_tool)
```

其中 retry(3) 先生成装饰器，随后这个装饰器才包装 call_tool。  

生产级重试还要考虑退避策略、超时预算、幂等性及哪些异常允许重试。这里先只关注装饰器机制。  

### 4.2 多个装饰器的顺序
```python
@A
@B
def task():
    ...
```

最终等价于：  

```python
task = A(B(task))
```

要区分三个顺序：  

阶段  

顺序  

装饰器表达式求值  

从上到下，先 A 后 B  

装饰器应用  

从下到上，先 B 后 A  

正常调用  

从外到内，A → B → 原函数  

正常返回  

从内到外，原函数 → B → A  

因此，如果 A、B 都在包装函数执行前后打印日志，正常调用顺序就是：  

```text
A before
B before
task
B after
A after
```

要记住这个结论的前提：每层都正常调用下一层，且没有异常或提前返回。比如缓存装饰器命中缓存后，可能根本不会执行里面的函数。  

### 5. functools.wraps 有什么作用？

在前面的装饰器例子里，我们已经多次使用：  

```python
@wraps(func)
```

它的作用是让包装函数尽可能保留原函数的名称、文档、注解等元信息，并设置 __wrapped__ 指向原函数。  

如果没有使用 wraps：  

```python
def decorator(func):
    def wrapper():
        return func()
    return wrapper

@decorator
def hello():
    """Say hello."""
    print("Hello")

print(hello.__name__)
```

你得到的通常是：  

```text
wrapper
```

而不是：  

```text
hello
```

使用 @wraps(func) 后，外部检查函数信息时就能看到原来的名称等元数据。  

这对后端框架、API 文档、日志记录、函数签名检查和调试工具非常有用。  

但要注意：wraps 不会自动让包装函数与原函数拥有完全相同的实际参数签名，也不会自动处理异常或异步执行。  

PDF 的 4.10 还涉及异步函数装饰器：包装 async def 时通常需要异步包装并等待原协程执行。这部分我们将在第四章 asyncio 系统讲解，本讲不考。  

### 6. lambda、map、filter 与推导式怎么选择？

最后补全 PDF 4.11。  

```python
numbers = [1, 2, 3, 4]
```
map：转换  
```python
result = map(lambda x: x * 2, numbers)

print(list(result))
# [2, 4, 6, 8]
```
filter：筛选  
```python
result = filter(lambda x: x % 2 == 0, numbers)

print(list(result))
# [2, 4]
```
列表推导式：直接构造结果  
```python
result = [x * 2 for x in numbers if x % 2 == 0]

print(result)
# [4, 8]
```

三者并不是简单的语法替换关系。  

map() 和 filter() 在 Python 3 中返回按需计算的迭代器；列表推导式则立即构造完整列表。  

另外还有生成器表达式：  

```python
result = (x * 2 for x in numbers if x % 2 == 0)
```

它不会立即计算并保存完整结果，而是按需产生数据。  

下一讲我们会系统解释 iter()、next()、yield 以及迭代器为什么会耗尽。这里先理解使用场景即可。  

本讲知识点总结  

核心概念  

最应该记住的机制  

Closure  

函数保留对外层变量绑定的引用  

Late Binding  

闭包通常在调用时读取捕获变量的当前值  

lambda  

用表达式创建函数，不天然比 def 更快  

Decorator  

接收原函数并返回装饰结果  

Parameterized Decorator  

工厂 → 装饰器 → 包装函数  

Multiple Decorators  

应用从下到上，调用从外到内  

functools.wraps  

保留元信息与原函数引用  

map / filter  

按需转换与筛选  

### 第 1.2 讲 · 费曼测试

总分 100 分，共六题。这次会更重视代码输出推理与执行顺序。  

### 第 1.2 讲答题卡

100 分

#### Q1 · 闭包与 nonlocal

20 分

什么是闭包？为什么 outer() 已经返回，内部函数仍能访问 count？两次调用 outer() 产生的两个计数器会共享同一个 count 吗？  

#### Q2 · lambda 与延迟绑定

20 分

预测 `funcs = [lambda: i for i in range(4)]`，随后 `[f() for f in funcs]` 的输出。解释原因，并用默认参数修复。  

#### Q3 · 装饰器的定义与调用

20 分

解释 `@logger` 与 `func = logger(func)` 的关系。装饰器什么时候应用？包装函数什么时候执行？为什么装饰器可以在不修改原函数主体的情况下打印日志？  

#### Q4 · 带参数与叠加装饰器

20 分

解释 `@retry(3)` 为什么需要三层函数，以及配置、原函数和调用参数分别在哪一层接收。再说明 `@A` 写在 `@B` 上方时，装饰器应用、正常调用和返回顺序。  

#### Q5 · functools.wraps

10 分

如果不使用 `@wraps(func)`，装饰后的函数名可能是什么？使用它有什么作用？它会自动让原函数与包装函数具有完全相同的实际执行行为吗？  

#### Q6 · map、filter 与推导式

10 分

`map()` 和 `filter()` 分别做什么？它们与列表推导式在结果类型和计算时机上有什么主要区别？  

填写你的答案  

提交费曼答案并进入第 1.3 讲  

下一讲将转入 迭代器与生成器。它与前两讲有很强的联系：生成器同样能保留局部变量与执行位置，但它不是普通闭包，而是一种可以暂停、恢复并逐步产出数据的迭代器。这也是理解后续 asyncio 协程机制的重要基础。  

---

星期二 17:08  
**你说：**  
这是我的 Python 第一章第 1.2 讲费曼答案。请按后端初学者标准逐题严格评分，总分100，区分概念错误、遗漏与表达问题，重点核对闭包状态、延迟绑定、装饰器的定义和调用时序。无论是否通过都不补考，批改后直接进入第1.3讲迭代器与生成器，先讲基础概念和代码实例，再出只考已讲知识的费曼测试。

本轮题目：  
Q1（20分）闭包与 nonlocal：什么是闭包？为什么 outer() 已经返回，内部函数仍能访问 count？两次调用 outer() 产生的两个计数器会共享同一个 count 吗？  
Q2（20分）lambda 与延迟绑定：预测 funcs = [lambda: i for i in range(4)]，随后 [f() for f in funcs] 的输出。解释原因，并用默认参数修复。  
Q3（20分）装饰器的定义与调用：解释 @logger 与 func = logger(func) 的关系。装饰器什么时候应用？包装函数什么时候执行？为什么装饰器可以在不修改原函数主体的情况下打印日志？  
Q4（20分）带参数与叠加装饰器：解释 @retry(3) 为什么需要三层函数，以及配置、原函数和调用参数分别在哪一层接收。再说明 @A 写在 @B 上方时，装饰器应用、正常调用和返回顺序。  
Q5（10分）functools.wraps：如果不使用 @wraps(func)，装饰后的函数名可能是什么？使用它有什么作用？它会自动让原函数与包装函数具有完全相同的实际执行行为吗？  
Q6（10分）map、filter 与推导式：map() 和 filter() 分别做什么？它们与列表推导式在结果类型和计算时机上有什么主要区别？  

我的回答：  
闭包本质上是函数对象与它所捕获的外层函数作用域变量绑定的组合。当 outer() 执行结束并销毁自身的调用栈帧后，内部函数依然能够访问 count，是因为 Python 在编译阶段就识别出 count 是被内部函数引用的自由变量，在运行时会将其存放在一个独立的单元对象（cell object）中并由内部函数持续持有引用，使得该变量绑定的生命周期得以延长，不会随外层函数返回而消失。两次调用 outer() 产生的两个计数器不会共享同一个 count，因为每次调用外层函数都会开辟全新的局部作用域并生成各自独立的变量绑定，两个闭包分别持有互不干扰的状态。  
这段代码的输出是 [3, 3, 3, 3]。原因在于 Python 闭包的延迟绑定（Late Binding）机制：列表推导式在循环期间创建了四个 lambda 函数，它们捕获的都是外层作用域中同一个循环变量 i 的绑定引用，而不是创建函数那一瞬间 i 的数值快照；等到后续执行 [f() for f in funcs] 真正调用这些函数时，循环早已全部结束，此时 i 的最终值为 3，因此所有函数读取到的都是 3。要修复这个问题，可以利用函数默认参数在函数定义时立即求值的特性，将代码改写为 funcs = [lambda i=i: i for i in range(4)]，这样每次迭代创建 lambda 时都会把当前 i 的值绑定为各自独立的默认参数，最终就能正常输出 [0, 1, 2, 3]。  
@logger 是一种语法糖，在语义上等价于在定义好 func 之后紧接着执行 func = logger(func)，即把原函数作为参数传给 logger，并用返回的包装函数重新绑定 func 这个名字。装饰器是在函数定义阶段（代码执行到 def 语句时）立即应用的，而包装函数内部的代码逻辑则是在未来调用阶段（真正执行 func(...) 时）才会被运行。装饰器之所以能在不修改原函数主体的情况下打印日志，是因为它利用高阶函数和闭包，在原函数外层套了一层包装函数：调用方通过原函数名实际触发的是包装函数，包装函数得以在内部调用原函数的前后插入打印日志等额外逻辑，再将原函数的执行结果返回  
@retry(3) 需要三层函数，是因为 @ 语法后面必须是一个能直接接收被装饰函数的可调用对象，而 retry(3) 本身是一次带参调用，整个装饰过程等价于 func = retry(3)(func)；因此第一层函数 retry(times) 负责接收配置参数（如 3）并生成装饰器，第二层函数 decorator(func) 负责接收被装饰的原函数并返回包装函数，第三层函数 wrapper(*args, **kwargs) 则负责在实际调用时接收业务参数并执行重试逻辑。当 @A 写在 @B 上方时，等价于 task = A(B(task))：在装饰器应用阶段是从下到上，先用 B 包装 task，再用 A 包装 B 的结果；在正常调用阶段是从外到内，先进入 A 的包装逻辑，再进入 B 的包装逻辑，最后执行原函数 task；在正常返回阶段则是从内到外，原函数返回后依次经过 B 和 A 的收尾逻辑。  
如果不使用 @wraps(func)，装饰后的函数实际上指向内部返回的包装函数，因此查看其 __name__ 属性时，得到的通常是包装函数的名字（如 'wrapper'），而非原函数的名称。使用 @wraps(func) 的作用是将原函数的名称（__name__）、文档字符串（__doc__）、类型注解等元数据复制到包装函数上，并设置 __wrapped__ 属性指向原函数，这在日志追踪、调试、API 文档生成和框架反射中非常关键。但它并不会自动让包装函数与原函数拥有完全相同的实际执行行为，它只负责同步元信息，具体的参数接收、异常处理或异步等待等实际运行行为，仍然完全取决于包装函数自身的代码实现。  
map() 负责把指定的转换函数依次应用到可迭代对象的每个元素上以生成新的映射结果，而 filter() 负责根据判断函数的真假值从可迭代对象中筛选出符合条件的元素。它们与列表推导式在结果类型和计算时机上存在明显区别：在 Python 3 中，map() 和 filter() 返回的是惰性计算的迭代器对象，在定义时不会立刻算出所有结果，而是在真正遍历或取用时才按需逐个计算，节省内存；相比之下，列表推导式采用的是即时求值策略，会在执行时立刻计算出所有元素并在内存中构造出一个完整的 list 对象，若想在推导式语法下获得与 map/filter 同等的惰性计算效果，则需改用圆括号的生成器表达式。  
**ChatGPT 说：**  
### Python 第一章 · 第 1.2 讲费曼批改

最终成绩 · 闭包、lambda 与装饰器  

100  

/ 100 分  

通过  

六道题全部正确，既解释了 Python 的机制，也能准确分析运行时序。没有发现需要扣分的概念错误。  

### 一、逐题严格评分

题目  

得分  

评价  

Q1 闭包与 nonlocal  

20/20  

准确解释 cell 与状态生命周期  

Q2 lambda 延迟绑定  

20/20  

输出、原因、修复完全正确  

Q3 装饰器定义与调用  

20/20  

准确区分装饰与实际调用  

Q4 参数化与叠加装饰器  

20/20  

三层函数和执行顺序全部正确  

Q5 functools.wraps  

10/10  

元信息与运行行为区分正确  

Q6 map、filter、推导式  

10/10  

惰性计算与结果类型正确  

合计  

100/100  

全部掌握  

#### Q1 · 闭包与 nonlocal：20/20

你的回答不仅包含了闭包的定义，而且正确指出了 CPython 的 cell object、自由变量以及不同外层函数调用之间的状态隔离。  

特别值得肯定的是，你没有把闭包解释成简单的“保存一份变量的值”。闭包保存的是对绑定的引用，而不是定义时的值快照。  

有一个实现层面的细节需要区分：count 在 outer 中是 cell variable，在 increment 中是 free variable。外层调用结束后，闭包需要的 cell 仍然存活，但不意味着整个外层调用帧必须继续存活。  

这属于术语精确化，不扣分。  

#### Q2 · lambda 延迟绑定：20/20

你准确预测了：  

```python
[3, 3, 3, 3]
```

而且说明四个 lambda 捕获了同一个循环变量的绑定，调用时才读取最终值。  

使用 lambda i=i: i 修复也完全正确。  

#### Q3 · 装饰器定义与调用：20/20

正确区分了：  

执行到 def 语句时：应用装饰器，重新绑定函数名称。  

后续调用函数时：进入包装函数，执行增强逻辑和原函数。  

你的解释也没有错误地认为装饰器一定会立即执行原函数。  

#### Q4 · 带参数与叠加装饰器：20/20

三层函数解释准确：  

retry(times) → decorator(func) → wrapper(*args, **kwargs)。  

你也正确区分了应用时的 B → A、调用时的 A → B → 原函数，以及正常返回时的反向顺序。  

补充一个容易被高级面试官追问的细节：  

装饰器表达式的求值顺序与装饰器的应用顺序不同。  

例如：  

```python
@A(1)
@B(2)
def task():
    pass
```

会先计算 A(1)，再计算 B(2)，但应用时先由 B 包装原函数，再由 A 包装结果。  

这一点原题没有要求，因此不扣分。  

#### Q5 · functools.wraps：10/10

你准确说出了 __name__、__doc__、__annotations__ 与 __wrapped__ 的作用，并明确 wraps 不会自动改变包装函数的执行逻辑。  

没有遗漏。  

#### Q6 · map、filter 与推导式：10/10

完全正确。你还主动指出了生成器表达式这一替代方案。  

需要保留的边界认识是：惰性计算不等于完全没有内存开销，生成器仍需要保存其状态和必要的引用。  

### 二、前两讲学习记录

第 1.1 讲  

99  
函数基础与作用域  

第 1.2 讲  

100  
闭包与装饰器  

当前平均分  

99.5  
满分 100  

当前判断： 函数、作用域、闭包、装饰器这些知识已经具备较强的概念理解。下一步应该增加代码执行过程分析，而不是继续重复定义题。  

按照约定，不补考，直接进入新内容。  

## 第一章 · 第 1.3 讲：迭代器与生成器

教材范围：PDF 第 5 部分，5.1～5.8，约第 33～38 页  

这一讲有八个知识点，但它们实际上围绕一个核心问题展开：  

Python 怎样在不一次性生成全部数据的情况下，逐个获取和处理元素？  

对于 EviEpoch 这样的 Agent Memory 系统，这涉及批量读取记忆、流式处理文档、遍历检索结果，以及控制中间结果的内存占用。  

### 1. Iterable 与 Iterator：可迭代对象和迭代器

最重要的区别是：  

Iterable（可迭代对象）：提供遍历入口。  

Iterator（迭代器）：保存遍历进度，负责逐个取值。  

例如：  

```python
numbers = [10, 20, 30]

iterator = iter(numbers)

print(next(iterator))  # 10
print(next(iterator))  # 20
print(next(iterator))  # 30
print(next(iterator))  # StopIteration
```

numbers 是可迭代对象，iterator 是从它创建的迭代器。  

<details class="python-interaction">
<summary>交互实验：观察迭代器如何推进游标</summary>

<pre>10
下一个
20
未读取
30
未读取

游标位置：0

最近一次 next()：尚未调用

next()
重置演示</pre>
</details>  

为什么同一个列表可以遍历很多次？  
```python
numbers = [10, 20, 30]

a = iter(numbers)
b = iter(numbers)

print(next(a))  # 10
print(next(a))  # 20
print(next(b))  # 10
```

因为每次调用 iter(numbers) 通常都会创建一个新的列表迭代器，每个迭代器独立保存自己的位置。  

但是：  

```python
a = iter(numbers)
b = a

print(next(a))  # 10
print(next(b))  # 20
```

这里 a 和 b 引用同一个迭代器，共享进度。  

面试常考：iter(iterator) is iterator  

对于迭代器：  

```python
it = iter([1, 2, 3])

print(iter(it) is it)  # True
```

迭代器自身也必须是可迭代的，它的 __iter__() 通常返回自己。  

因此，Iterable 不一定是 Iterator，但 Iterator 一定是 Iterable。  

### 2. for 循环的底层执行过程

你已经非常熟悉：  

```python
for x in [10, 20, 30]:
    print(x)
```

但 Python 的 for 不一定通过下标遍历。  

它主要依赖迭代协议（Iteration Protocol）。  

for 循环如何工作  

调用 iter(iterable)  

得到迭代器，调用 next()  

是否抛出 StopIteration？  

否  

执行循环体，再取值  

是  

正常结束循环  

简化后的等价代码是：  

```python
it = iter([10, 20, 30])

while True:
    try:
        x = next(it)
    except StopIteration:
        break

    print(x)
```

所以，一个对象即使没有 len()、不支持 obj[0]，也可以被 for 遍历。  

补充：for ... else  

PDF 还专门介绍了这个语法。  

```python
for x in [1, 2, 3]:
    if x == 5:
        break
else:
    print("Not found")
```

输出：  

```text
Not found
```

因为循环没有通过 break 中断，而是正常耗尽。  

如果 x == 2 就 break，else 则不会执行。  

记住：for ... else 的 else 并不是“循环条件为假时执行”，而是没有通过 break 提前退出时执行。  

### 3. __iter__() 与 __next__()：如何自己实现迭代器？

这是第 5.3 节的核心。  

我们实现一个最简单的迭代器：  

```python
class NumberIterator:
    def __init__(self, limit):
        self.limit = limit
        self.current = 0

    def __iter__(self):
        return self

    def __next__(self):
        if self.current >= self.limit:
            raise StopIteration

        value = self.current
        self.current += 1
        return value

it = NumberIterator(3)

for x in it:
    print(x)
```

输出：  

```text
0
1
2
```

分别理解：  

方法  

职责  

__iter__()  

返回迭代器  

__next__()  

返回下一个元素、更新进度  

raise StopIteration  

表示取值结束  

为什么不能通过 return None 表示结束？  

因为 None 本身完全可以是一个合法元素。  

```python
values = [1, None, 3]
```

所以需要一个专门的异常来表达“已经没有下一个元素”。  

还有一点：上面的 NumberIterator 自身就是迭代器。完整遍历一次后，它不会自动恢复位置。  

如果希望一个自定义容器能够反复遍历，可以让其 __iter__() 每次返回新的迭代器。  

```python
class Numbers:
    def __init__(self, values):
        self.values = values

    def __iter__(self):
        return iter(self.values)

numbers = Numbers([10, 20])

print(list(numbers))  # [10, 20]
print(list(numbers))  # [10, 20]
4. Generator：为什么生成器能节省内存？
```

刚才的 NumberIterator 需要自己维护 current，实现 __next__()，还要手动抛出 StopIteration。  

Python 提供了更简便的方式：Generator（生成器）。  

```python
def generate_numbers():
    yield 10
    yield 20
    yield 30

g = generate_numbers()

print(next(g))  # 10
print(next(g))  # 20
print(next(g))  # 30
```

这里 yield 是关键。  

对于普通包含 yield 的生成器函数，调用 generate_numbers() 时，并不会立即执行函数体，而是先返回生成器对象。  

只有开始迭代时，才真正执行代码。  

生成器的暂停与恢复  
```python
def demo():
    print("Start")
    yield 1

    print("Middle")
    yield 2

    print("End")

g = demo()
print("Created")

print(next(g))
print(next(g))
print(next(g))
```

程序执行顺序是：  

```text
Created
Start
1
Middle
2
End
StopIteration
```

第三次 next(g) 会执行 print("End")，然后函数结束，抛出 StopIteration。  

你可以理解为：生成器函数拥有一个可暂停的执行状态。  

yield 会保存当前位置、局部变量以及后续恢复执行所需的状态。下一次 next() 会从暂停的位置继续，而不是重新调用整个函数。  

为什么节省内存？  

假设 EviEpoch 要处理一百万条 Memory Record。  

列表方式  

Record 1  

Record 2  

Record 3  

Record 4  

Record 5  

先产生并保存全部结果，再开始消费  

生成器方式  

按需生成 Record  

交给消费者处理  

继续请求下一条  

逐条生成与处理，避免保存完整中间结果  

列表通常需要保存全部结果的引用和相关对象；生成器通常只需要保存当前执行状态与必要的引用。  

但是有两个重要前提：生成器内部不能先把所有数据加载出来；消费者也不能又把全部数据收集到列表中。  

所以不能简单地说生成器的内存复杂度一定是 O(1)，还要看它保留了什么数据。  

### 5. yield、return 与 send()

第 5.5 节比一般 Python 入门内容稍深，我们认真区分一下。  

### 5.1 yield 和 return

yield  

return  

暂停执行  

结束函数执行  

交出一个元素  

结束迭代  

保存执行位置  

不再从该位置恢复  

可以多次出现和执行  

执行到后结束  

生成器内部也可以使用：  

```python
def sample():
    yield 1
    yield 2
    return 99

99 不会作为第三个迭代元素出现。
```

```python
print(list(sample()))
# [1, 2]
```

不过，生成器最终返回值会作为 StopIteration.value 保存。  

```python
g = sample()

next(g)  # 1
next(g)  # 2

try:
    next(g)
except StopIteration as e:
    print(e.value)  # 99
5.2 send()：不仅取值，还能向生成器传值
```

普通 next() 只负责请求下一个值。  

send(value) 可以在恢复生成器时，将一个值送回上次暂停的 yield 表达式。  

```python
def accumulator():
    total = 0

    while True:
        value = yield total
        total += value

g = accumulator()

print(next(g))     # 0
print(g.send(5))   # 5
print(g.send(10))  # 15
```

具体时序：  

next(g) 启动生成器，执行到 yield total，交出 0 并暂停。  

g.send(5) 恢复生成器，让暂停的 yield 表达式得到 5，于是 value = 5。  

total += value 得到 5，循环再次 yield total。  

之后发送 10，就得到累计值 15。  

首次启动时一般只能使用 next(g) 或 g.send(None)，因为还没有一个暂停的 yield 可以接收非 None 的值。  

你会发现，生成器不只是“逐条返回数据”，它甚至可以在暂停与恢复之间进行双向交互。  

### 6. 生成器表达式与列表推导式

这是对上一讲 map()、filter() 的进一步深化。  

```python
numbers = [1, 2, 3, 4]

a = [x * 2 for x in numbers]
b = (x * 2 for x in numbers)
```

区别：  

特征  

列表推导式 []  

生成器表达式 ()  

结果对象  

list  

generator  

计算  

立即计算全部  

按需计算  

下标访问  

支持  

不支持  

len()  

支持  

通常不支持  

重复遍历  

支持  

耗尽后不能重来  

内存  

保存全部结果  

保存状态与必要引用  

还需要注意延迟计算与外部状态的关系：  

```python
factor = 2

g = (x * factor for x in [1, 2, 3])

factor = 10

print(list(g))
```

结果是：  

```text
[10, 20, 30]
```

因为真正计算 x * factor 时，factor 已经变成了 10。  

但生成器表达式也不是所有部分都延迟执行。例如：  

```python
g = (x for x in get_data())
```

其中最左侧 for 的可迭代对象表达式 get_data() 会在创建生成器表达式时立即求值，后续逐个取元素的过程才是惰性的。  

### 7. yield from：委托另一个可迭代对象

普通 yield 与 yield from 的区别非常直观：  

```python
def a():
    yield [1, 2, 3]

def b():
    yield from [1, 2, 3]

print(list(a()))
print(list(b()))
```

输出：  

```text
[[1, 2, 3]]
[1, 2, 3]
```

yield [1, 2, 3] 把整个列表作为一个元素交出。  

yield from [1, 2, 3] 则委托列表的迭代过程，逐个交出其元素。  

它可以用来组合数据流。  

```python
def local_memory():
    yield "local-1"
    yield "local-2"

def remote_memory():
    yield "remote-1"
    yield "remote-2"

def all_memory():
    yield from local_memory()
    yield from remote_memory()

print(list(all_memory()))
```

输出：  

```text
['local-1', 'local-2', 'remote-1', 'remote-2']
```

在委托给子生成器时，yield from 还有更完整的交互机制，包括转发 send()、throw()、close()，以及接收子生成器的 return 值。  

例如：  

```python
def child():
    yield 1
    return 42

def parent():
    result = yield from child()
    yield result

print(list(parent()))
# [1, 42]
```

这里的 42 不是 child() 直接 yield 出来的元素，而是 parent() 接住其返回值后再次 yield 出来的。  

### 8. 为什么生成器遍历一次后就没有数据了？
```python
g = (x * 2 for x in range(3))

print(list(g))  # [0, 2, 4]
print(list(g))  # []
```

这并不是生成器发生错误，而是同一个生成器已经耗尽。  

生成器不会因为你重新使用 for 或 list() 就自动复位。  

如果需要再次遍历，应重新创建生成器：  

```python
def get_results():
    return (x * 2 for x in range(3))

print(list(get_results()))
print(list(get_results()))
```

PDF 还提到 itertools.tee()，它可以让多个迭代器拥有独立的消费进度，但背后可能缓存尚未被其他消费者读取的数据。  

因此，tee() 不是免费的复制，也不是重新执行上游生成器。  

Agent Memory 实战：流式处理检索记录  

假设 EviEpoch 需要从一个很大的 JSONL 文件中读取记忆数据。  

不建议：  

```python
import json

with open("memories.jsonl", encoding="utf-8") as f:
    records = f.readlines()

results = [json.loads(line) for line in records]
```

这样会先把全部行读入列表，再构造第二个结果列表。  

更合理的方式是：  

```python
import json

def iter_memories(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                yield json.loads(line)

for memory in iter_memories("memories.jsonl"):
    process_memory(memory)
```

这里的数据流是：  

JSONL 文件：大量 Memory Records  

文件迭代器：逐行读取  

生成器：逐条解析 JSON  

消费者：逐条处理 Memory  

需要强调：即使采用生成器，如果 process_memory() 把全部记录保存在一个不断增长的列表里，整体内存仍然可能持续增加。  

生成器主要解决的是避免一次性保存所有中间结果，并不能自动限制整个系统的内存占用。  

本讲总结：八个核心知识点  

PDF 小节  

面试必须解释清楚的内容  

5.1  

Iterable 提供入口，Iterator 保存进度  

5.2  

for 使用 iter()、next()、StopIteration  

5.3  

__iter__() 与 __next__()  

5.4  

生成器按需产生元素，保留状态  

5.5  

yield 暂停、return 结束、send() 传值  

5.6  

列表推导式立即计算，生成器表达式惰性计算  

5.7  

yield from 委托子迭代过程  

5.8  

生成器耗尽后不能自动重新遍历  

### 第 1.3 讲 · 费曼考核

总分 100 分，共 6 题。这次我会重点考查运行过程、对象状态和内存行为，而不仅是定义。  

### 第 1.3 讲费曼答题卡

按题号作答，可以先写出自己的执行时序，再解释机制。  

0/6  

#### Q1 · Iterable 与 Iterator

15 分

解释可迭代对象与迭代器的区别。为什么 `a = iter(nums); b = iter(nums)` 通常有独立进度，而 `b = a` 会共享进度？`iter(iterator) is iterator` 为什么通常成立？  

#### Q2 · for 循环和迭代协议

15 分

解释 for 循环如何依次调用 `iter()`、`next()`，以及如何知道循环结束。自己实现迭代器时 `__iter__()` 和 `__next__()` 各负责什么？为什么不能用返回 None 表示结束？  

#### Q3 · 生成器的执行时序

20 分

阅读代码并预测完整输出（最后一次 next 的异常也需说明）：  

 def gen():  
     print('A')  
     yield 1  
     print('B')  
     yield 2  
     print('C')  

 g = gen()  
 print('Created')  
 print(next(g))  
 print(next(g))  
 print(next(g))  

解释生成器函数调用时发生了什么，为什么第二次 next 不从函数开头重新执行。  

#### Q4 · yield、return 与 send

20 分

`yield` 和 `return` 有什么区别？生成器执行 `return 99` 时，99 会成为下一个迭代元素吗？解释 `send(value)` 如何将值传回暂停的 yield 表达式，以及为什么首次启动通常不能直接 send(5)。  

#### Q5 · yield from 与迭代器耗尽

15 分

`yield [1, 2]` 与 `yield from [1, 2]` 的输出有何不同？为什么同一个生成器第一次 `list(g)` 有数据，第二次 `list(g)` 却可能是空列表？有哪些办法满足重复遍历需求？  

#### Q6 · 生成器与内存

15 分

EviEpoch 要处理一百万条 JSONL 记录。比较 `readlines()` 后统一解析与使用生成器逐行解析的内存差异。为什么使用 yield 之后，程序的总内存占用仍然可能很高？另外，生成器表达式中的计算是否全部延迟到第一次 next() 才发生？  

提交答案，批改并进入第 1.4 讲  

下一讲我们将进入面向对象，重点研究 self、类属性与实例属性、__new__ / __init__、三种方法、鸭子类型，以及多继承中的 MRO 和 super()。这些机制会直接联系到 Python 后端中的工具抽象与可扩展设计。  

---

**你说：**  
可迭代对象（Iterable）是实现了 __iter__() 方法（或序列下标协议）的容器，它只负责提供遍历的入口，自身通常不保存遍历进度；而迭代器（Iterator）是同时实现了 __iter__() 和 __next__() 方法的对象，它专门负责保存当前游标状态并逐个产出元素。当执行 a = iter(nums) 和 b = iter(nums) 时，容器 nums 每次都会创建并返回一个全新的、带有独立游标的迭代器实例，因此 a 和 b 的遍历进度互不干扰；而执行 b = a 只是让两个变量指向内存中的同一个迭代器对象，两者共享同一份游标状态，通过任一变量推进取值都会影响另一个。至于 iter(iterator) is iterator 通常成立，是因为迭代协议要求迭代器本身也必须是可迭代的（这样它才能直接用于 for 循环等场景），所以迭代器的 __iter__() 方法在标准实现上就是直接返回 self 自身。  
for 循环在底层并不依赖整数索引，而是通过迭代协议驱动：循环启动前先自动调用一次 iter(iterable) 拿到迭代器对象，随后进入循环体不断调用 next(iterator) 获取下一个元素并赋值给循环变量，直到 next() 抛出 StopIteration 异常时捕获该异常并正常终止循环。自己实现迭代器类时，__iter__() 负责返回迭代器对象本身（通常是 return self），而 __next__() 负责推进内部游标并返回下一个元素，并在所有元素遍历完毕后显式执行 raise StopIteration。之所以不能通过 return None 来表示遍历结束，是因为 None 本身完全可以是容器中的一个合法数据元素（例如 [1, None, 3]），如果用 None 作为结束标志，调用方就无法分辨究竟是“取到了一个值为 None 的有效元素”还是“迭代已经彻底终止”，因此必须借助专门的 StopIteration 异常来明确划分控制流边界  
这段代码的完整输出顺序依次是 Created、A、1、B、2、C，紧接着最后一次执行 print(next(g)) 会在打印完 C 之后因函数执行完毕且没有更多 yield 而抛出 StopIteration 异常导致程序中断。当执行 g = gen() 调用生成器函数时，函数体内部的代码并不会立即运行（因此先打印了 Created 而没有打印 A），而是由解释器构造并返回一个处于挂起准备状态的生成器对象 g。当第一次调用 next(g) 时，函数体才开始执行直到遇到 yield 1，此时它交出返回值 1 并暂停运行，同时将其当前的执行位置（指令指针）和局部变量全部冻结保存在生成器栈帧中；因此第二次调用 next(g) 时，生成器会直接从上次暂停的 yield 1 之后恢复运行（即从 print('B') 继续），而不会重新从函数开头执行。  
yield 与 return 的核心差异在于：yield 会暂停函数执行、交出一个元素并保留当前执行现场与局部变量以供后续恢复，且在函数中可多次触发；而 return 会彻底结束函数执行并销毁执行状态，迭代也随之终止。当生成器执行 return 99 时，99 不会作为下一个迭代元素出现，而是会被作为 value 属性附着在最终抛出的 StopIteration 异常对象上（可通过捕获 StopIteration as e 后访问 e.value 取得，或在 yield from 委托时由外层接住）。send(value) 能在恢复生成器继续执行的同时，将传入的 value 送回上次暂停处的 yield 表达式，使其成为该 yield 表达式的求值结果并赋给左侧变量。首次启动刚创建的生成器时通常不能直接调用 send(5)，是因为函数体尚未开始执行，还没有停留在任何一个 yield 表达式上等待接收数据，直接传入非 None 值会触发 TypeError，必须先通过 next(g) 或 g.send(None) 将生成器推进到第一个 yield 暂停点后才能发送数据。  
yield [1, 2] 会把整个列表 [1, 2] 当作单个元素一次性交出（最终 list() 收集到的是 [[1, 2]]），而 yield from [1, 2] 则是将迭代过程委托给该列表，逐个交出其中的子元素（最终收集到 [1, 2]），且在委托子生成器时还支持转发 send()、throw()、close() 并捕获子生成器的 return 返回值。同一个生成器第一次 list(g) 有数据、第二次却变成空列表，是因为生成器是一次性消费的状态机，内部执行状态在第一次遍历结束后已经到达终点并耗尽，再次遍历时不会自动复位重头再来。若要满足重复遍历需求，可以通过定义一个每次调用都返回新生成器的工厂函数、编写一个 __iter__() 每次返回新迭代器的自定义可迭代类来按需重建，或者在数据量允许时转为 list/tuple 缓存复用，亦或使用 itertools.tee() 衍生多个独立进度条的迭代器（但需注意 tee 会在内存中缓存慢消费者尚未读取的元素）。  
面对一百万条 JSONL 记录，先调用 readlines() 再通过列表推导式统一解析，会在内存中同时构造出包含一百万行原始字符串的列表和包含一百万个解析后字典的结果列表，峰值内存开销极高；而使用 yield 逐行读取并解析的生成器方案，在任一时刻只需在内存中保留当前正在读取的那一行文本和解析出的单个对象，用完即释放，大幅削减了中间结果集占用的内存。但即便用了 yield，程序总内存依然可能很高，因为生成器只解决了“生产端按需产出”的问题，如果生成器内部本身先预加载了全量数据，或者下游消费端在循环时把产出的记录逐条 append 到一个不断膨胀的列表里保存下来，整体内存依然会居高不下。此外，生成器表达式（如 (x for x in get_data())）的计算并不是全部延迟到第一次 next() 才发生：最左侧 for ... in 之后的可迭代对象表达式（即 get_data()）在创建生成器表达式的瞬间就会立即求值，只有后续遍历取数以及元素的映射和过滤逻辑才是惰性延迟执行的  
**ChatGPT 说：**  
### Python 第一章 · 第 1.3 讲费曼批改

最终成绩 · 迭代器与生成器  

97  

/ 100 分  

通过  

迭代协议、生成器执行时序、send、yield from 全部掌握。扣分主要来自可迭代对象的定义范围，以及生成器状态和内存释放的边界条件。  

### 一、逐题评分

题目  

满分  

得分  

扣分原因  

Q1 Iterable 与 Iterator  

15  

14  

定义范围略窄  

Q2 for 循环与迭代协议  

15  

15  

无  

Q3 生成器执行时序  

20  

20  

无  

Q4 yield、return、send  

20  

19  

执行状态销毁表述过于绝对  

Q5 yield from 与耗尽  

15  

15  

无  

Q6 生成器与内存  

15  

14  

对内存释放存在过度保证  

总计  

100  

97  

通过  

#### Q1 · Iterable 与 Iterator：14/15

你的核心理解正确，特别是区分了创建独立迭代器和共享迭代器引用。  

概念错误（-1）： Iterable 不一定是容器。  

例如文件对象、生成器对象、map() 返回的对象都是 Iterable，但它们并不属于通常意义上的数据容器，而且自身就保存遍历进度。  

更严格地说：  

Iterable：能够通过 iter(obj) 获得迭代器的对象。  

Iterator：能够通过 next(obj) 推进迭代，并且 iter(obj) 返回自身的对象。  

Container：主要承担存储或成员管理职责的对象，与 Iterable 不是完全等价的概念。  

你关于 nums 是列表时创建独立游标的解释完全正确。  

#### Q2 · for 循环与迭代协议：15/15

完全正确。你准确理解了 StopIteration 是迭代结束的控制流信号，而不是普通数据值。  

补充一个面试边界：for 只会把取值阶段的 StopIteration 当成正常结束信号。如果循环体中的业务代码抛出 StopIteration，它不会因此被自动吞掉。  

#### Q3 · 生成器执行时序：20/20

输出顺序完全正确。  

```text
Created
A
1
B
2
C
StopIteration
```

你准确区分了生成器对象的创建、首次执行、暂停和恢复。  

不过，“冻结局部变量”可以换成更精确的“保留局部变量绑定与执行状态”。冻结不代表生成器所引用的可变对象不能被外部修改。  

这是措辞上的优化，不扣分。  

#### Q4 · yield、return 与 send：19/20

send(value)、首次启动限制、StopIteration.value 以及 yield from 接收返回值的解释全部正确。  

表达问题（-1）： return 会结束生成器执行，但不能直接推导为“销毁全部执行状态和相关对象”。  

生成器终止后，某些对象仍可能被其他引用持有。结束执行与对象实际被释放属于不同层次的问题。  

这个区别将在第五章内存管理中变得非常重要。  

#### Q5 · yield from 与迭代器耗尽：15/15

回答完整，甚至主动覆盖了 send()、throw()、close() 的委托机制和子生成器的返回值。  

对于 itertools.tee()，你也没有误认为它能够无成本地复制数据流，而是指出了慢消费者带来的缓存开销。  

没有扣分项。  

#### Q6 · 生成器与内存：14/15

你准确指出了生成器无法解决上游预加载和下游持续累积的问题，也正确解释了生成器表达式最左侧可迭代对象的立即求值。  

表达问题（-1）： “任一时刻只保留一行文本和一个解析对象，用完即释放”不是生成器提供的严格保证。  

实际上还可能存在文件读取缓冲区、生成器局部变量、消费者持有的引用，以及尚未释放的上一条记录。  

更准确的表述是：在上下游均采用有界内存的流式处理时，生成器可以让额外内存开销不随记录总数线性增长。  

### 二、前三讲学习进度
前三讲平均成绩  
98.7 / 100  
第一章完成进度  
60%  

### 1.1 函数与作用域

99/100  

### 1.2 闭包与装饰器

100/100  

### 1.3 迭代器与生成器

97/100  

### 1.4 面向对象基础与 MRO

待学习  

### 1.5 描述符与对象模型

待学习  

目前从你的书面答案来看，前三讲的核心知识没有明显短板。但有一个反复出现的细微问题，值得在后续学习中留意：  

变量绑定的生命周期、函数执行的生命周期、对象的生命周期、内存实际释放的时机，是四件不同的事情。  

这次不额外补考，直接进入面向对象部分。  

## 第一章 · 第 1.4 讲：面向对象基础与 MRO

教材范围：原 PDF 6.1～6.6，第 38～42 页 · 第一章第 4/5 讲  

这一讲开始进入 Python 面向对象编程（Object-Oriented Programming，OOP）。  

你已经有一定 Python 编程基础，因此我们不会花太多时间讲如何定义类，而是重点研究 Python 面向对象机制中容易被忽略的底层行为。  

小节  

学习内容  

面试重要性  

6.1  

self 与方法绑定  

高  

6.2  

__new__ 与 __init__  

高  

6.3  

类属性与实例属性  

高  

6.4  

实例方法、类方法、静态方法  

高  

6.5  

鸭子类型与多态  

高  

6.6  

多继承、MRO、C3、super  

重点难点  

### 1. self 到底是什么？方法是如何绑定的？
### 1.1 类与实例

先看最基本的代码：  

```python
class Agent:
    def __init__(self, name):
        self.name = name

    def run(self, query):
        return f"{self.name}: {query}"

a = Agent("SearchAgent")
b = Agent("MemoryAgent")

print(a.run("Hello"))
print(b.run("Hello"))
```

输出：  

```text
SearchAgent: Hello
MemoryAgent: Hello
```

这里：  

Agent 是类（Class）。  

a、b 是实例（Instance）。  

self 代表当前调用所对应的实例。  

name 是各实例自己的属性。  

但是，为什么我们定义方法时需要写两个参数：  

```python
def run(self, query):
```

调用时却只需要传入一个参数？  

```python
a.run("Hello")
1.2 Bound Method：绑定方法
```

对于上面的普通实例方法，下面两种调用方式是等价的：  

```python
a.run("Hello")

Agent.run(a, "Hello")
```

Python 在通过实例访问普通方法时，会自动完成实例绑定。  

多个实例共享类上的原函数，通过绑定不同的实例，访问各自的对象状态。  

我们甚至可以直接检查这个绑定关系：  

```python
method = a.run

print(method.__self__ is a)
# True

print(method.__func__ is Agent.run)
# True

print(method("Hello"))
# SearchAgent: Hello
```

绑定方法主要保存两样东西：  

属性  

含义  

__func__  

原始函数  

__self__  

已绑定的实例  

调用绑定方法时，Python 自动把已绑定的实例作为原函数的第一个参数传入。  

其底层依赖描述符协议（Descriptor Protocol），我们下一讲详细学习。  

### 1.3 self 是 Python 关键字吗？

不是。  

下面的代码也可以正常运行：  

```python
class Agent:
    def run(this, query):
        return query

a = Agent()
print(a.run("Hello"))
```

self 只是大家遵循的命名约定，而不是 Python 强制规定的关键字。  

实际开发应该继续使用 self，没有必要违反惯例。  

### 1.4 self 与闭包有什么区别？

这可以充分复用你上一讲学过的知识。  

闭包保存状态：  

```python
def make_counter():
    count = 0

    def increment():
        nonlocal count
        count += 1
        return count

    return increment
```

类实例保存状态：  

```python
class Counter:
    def __init__(self):
        self.count = 0

    def increment(self):
        self.count += 1
        return self.count
```

特征  

闭包  

实例方法  

状态保存位置  

捕获的外层变量绑定  

实例属性  

访问状态  

通过自由变量  

通过 self  

重新绑定状态  

可能需要 nonlocal  

直接修改实例属性  

常用场景  

回调、函数工厂、装饰器  

复杂对象、服务、组件  

二者都能够实现状态保留，但使用了不同机制。  

### 2. __new__() 与 __init__()：对象是怎样创建出来的？

这是一道非常经典的 Python 面试题。  

许多初学者会直接说 __init__() 是构造函数，但严格来说，创建对象和初始化对象是不同的过程。  

### 2.1 两者的职责
```python
class Agent:
    def __new__(cls, name):
        print("1. __new__")
        obj = super().__new__(cls)
        return obj

    def __init__(self, name):
        print("2. __init__")
        self.name = name

a = Agent("MemoryAgent")
```

输出：  

```text
1. __new__
2. __init__
```

对比  

__new__()  

__init__()  

职责  

创建并返回对象  

初始化已创建的对象  

第一个参数  

cls，当前类  

self，当前实例  

执行顺序  

先执行  

后执行  

返回值  

对象  

必须为 None  

是否经常重写  

较少  

经常  

### 2.2 完整对象创建流程

对于使用默认元类调用机制的普通类，执行：  

```python
a = Agent("MemoryAgent")
```

大致会经过以下流程：  

调用 Agent("MemoryAgent")  

type.call()  

Agent.new()  

创建并返回对象  

返回的是 Agent 或其子类实例？  

是  

执行初始化  

init(self, ...)  

否  

跳过初始化  

直接使用返回对象  
返回对象给调用方  

PDF 第 40 页的流程图尤其强调了 __new__() 返回对象的类型检查。  

### 2.3 如果 __new__() 返回另一个类型呢？
```python
class Agent:
    def __new__(cls):
        print("new")
        return 123

    def __init__(self):
        print("init")

a = Agent()

print(a)
print(type(a))
```

输出：  

```text
new
123
<class 'int'>
```

__init__() 不会执行，因为 __new__() 返回的不是 Agent 或其子类的实例。  

### 2.4 为什么有时候必须重写 __new__()？

一个常见场景是继承不可变类型，例如 int、str。  

```python
class PositiveInt(int):
    def __new__(cls, value):
        return super().__new__(cls, abs(value))

x = PositiveInt(-100)

print(x)        # 100
print(type(x))  # PositiveInt
```

因为整数对象的数值在创建之后不能被原地修改，所以必须在对象创建阶段决定其值。  

如果只在 __init__() 里尝试修改整数本身，就已经太晚了。  

另一个常被提到的场景是单例模式（Singleton），不过需要注意，单纯在 __new__() 中复用同一个实例，并不会自动保证 __init__() 只执行一次，也不会自动保证线程安全。  

对于普通的后端业务类，绝大多数情况下只需要编写 __init__()。  

### 3. 类属性与实例属性：为什么不同 Agent 会串数据？

这个知识点与第一讲的可变默认参数高度相关，而且在真实项目中比 __new__() 更容易制造严重 Bug。  

### 3.1 类属性（Class Attribute）
```python
class Agent:
    model = "Qwen"

    def __init__(self, name):
        self.name = name

a = Agent("Search")
b = Agent("Memory")

print(a.model)  # Qwen
print(b.model)  # Qwen
```

model 是类属性，而 name 是实例属性。  

对于这里的普通属性，实例访问一个自身没有的属性时，会继续沿着类的继承体系查找。  

```python
print(Agent.__dict__["model"])
# Qwen

print(a.__dict__)
# {'name': 'Search'}
3.2 可变类属性的陷阱
```

假设 EviEpoch 有一个用于维护对话消息的类：  

```python
class Session:
    messages = []

    def add(self, message):
        self.messages.append(message)

a = Session()
b = Session()

a.add("User A: My name is Alice")

print(b.messages)
```

输出：  

```text
['User A: My name is Alice']
```

这是一个非常严重的会话隔离问题。  

因为 messages 是在类定义阶段创建的列表，不是在实例创建时分别创建的。  

<details class="python-interaction">
<summary>交互演示：类属性与实例属性</summary>

<pre>类属性 messages
实例属性 self.messages

结果：Session B 也能访问 Session A 的消息，产生数据串扰。</pre>
</details>  

修复方法：  

```python
class Session:
    def __init__(self):
        self.messages = []

    def add(self, message):
        self.messages.append(message)
```

每次实例初始化都会创建一个新的列表。  

### 3.3 修改对象与重新绑定属性

再看这个例子：  

```python
class Agent:
    tools = []

a = Agent()
b = Agent()

a.tools.append("search")

a.tools = ["calculator"]

print(a.tools)
print(b.tools)
print(Agent.tools)
```

输出：  

```text
['calculator']
['search']
['search']
```

为什么？  

第一步：  

```python
a.tools.append("search")
```

通过 a 查找到类属性所引用的共享列表，并原地修改它。  

第二步：  

```python
a.tools = ["calculator"]
```

为 a 创建了一个新的实例属性，遮蔽（Shadow）同名类属性。  

这并没有修改类本身的 tools 属性。  

执行完两条语句之后  

你可以把它和前面的 global、nonlocal、可变默认参数联系起来：  

修改一个对象，与让一个名字或属性指向另一个对象，永远是两种不同的操作。  

不过，这里讲的是普通属性。property 等描述符可以改变属性查找优先级，下一讲再深入研究。  

### 4. 实例方法、类方法与静态方法

Python 提供三种常见的方法形式。  

```python
class Agent:
    default_model = "Qwen"

    def __init__(self, name, model):
        self.name = name
        self.model = model

    def run(self, query):
        return f"{self.name}: {query}"

    @classmethod
    def from_default(cls, name):
        return cls(name, cls.default_model)

    @staticmethod
    def validate_query(query):
        return isinstance(query, str) and bool(query.strip())
4.1 三种方法的对比
```

特征  

实例方法  

类方法  

静态方法  

英文  

Instance Method  

Class Method  

Static Method  

装饰器  

无  

@classmethod  

@staticmethod  

自动绑定  

实例 self  

类 cls  

无  

直接访问实例状态  

可以  

无已绑定实例  

无已绑定实例  

典型用途  

业务行为  

工厂方法、替代构造入口  

辅助函数  

这里所说的不能直接访问实例状态，是因为没有自动绑定实例，并不是 Python 禁止你手动传入实例对象。  

### 4.2 Instance Method：操作具体实例
```python
a = Agent("Search", "Qwen")
a.run("Hello")

run() 需要知道自己是哪一个 Agent，因此需要绑定 self。

4.3 Class Method：替代构造入口
```
```python
a = Agent.from_default("Search")

print(a.model)
# Qwen
```

相当于类方法获得了当前类 Agent，然后使用：  

```python
return cls(name, cls.default_model)
```

创建实例。  

为什么不直接写：  

```python
return Agent(name, Agent.default_model)
```

主要是为了兼容继承。  

```python
class MemoryAgent(Agent):
    default_model = "DeepSeek"

a = Agent.from_default("Search")
b = MemoryAgent.from_default("Memory")

print(type(a).__name__)  # Agent
print(type(b).__name__)  # MemoryAgent
print(b.model)           # DeepSeek
```

子类调用继承来的类方法时，cls 会绑定子类，而不是固定绑定最初定义方法的父类。  

这就是类方法在工厂设计中特别有用的原因。  

### 4.4 Static Method：不需要对象状态
```python
print(Agent.validate_query("Hello"))
# True

print(Agent.validate_query(""))
# False
```

这个函数只需要 query，不依赖任何实例或类状态。  

它被放进 Agent 类里，主要是为了代码组织，让相关的辅助操作属于同一命名空间。  

即使通过实例访问静态方法：  

```python
a.validate_query("Hello")
```

Python 也不会自动给它传入 self。  

### 4.5 如何选择三种方法？
是否需要当前实例的状态？  
是  

实例方法  

self  
否  

是否需要当前类？  

是  

类方法  

cls  
否  

静态方法  

无绑定  
如果完全不依赖类或实例，也可以直接写成模块级普通函数，并不一定要放进类里。  
### 5. Duck Typing：鸭子类型与多态

这是 Python 与 Java、Go 等语言在接口设计上的一个重要区别。  

### 5.1 什么是鸭子类型？

鸭子类型（Duck Typing）的经典思想是：  

如果一个对象能够表现出我们需要的行为，就可以按照这种行为使用它，而不必先检查它具体属于哪个类。  

例如：  

```python
class SearchTool:
    def run(self, query):
        return f"Web search: {query}"

class MemoryTool:
    def run(self, query):
        return f"Memory search: {query}"

class DatabaseTool:
    def run(self, query):
        return f"Database search: {query}"

def execute_tool(tool, query):
    return tool.run(query)
```

调用：  

```python
execute_tool(SearchTool(), "Python")
execute_tool(MemoryTool(), "Python")
execute_tool(DatabaseTool(), "Python")
```

三个类没有共同的业务父类，也没有显式实现同一个接口，但都可以传入 execute_tool()。  

因为调用方只要求对象具有符合约定的 run() 行为。  

### 5.2 什么是多态（Polymorphism）？

多态指的是同一调用方式能够根据实际对象表现出不同的行为。  

Agent Executor  

tool.run(query)  

SearchTool  

网页检索  

run(query)  

MemoryTool  

长期记忆  

run(query)  

DatabaseTool  

数据库查询  

run(query)  

调用接口相同，具体行为由实际传入的对象决定。  

传统继承和方法重写能够实现多态，鸭子类型也可以实现多态。  

所以，多态并不一定依赖继承。  

### 5.3 与 Go Interface 的区别

你可以结合 Go 的接口机制理解：  

Go  
type Tool interface {  
    Run(query string) string  
}  

Go 的类型只要实现了接口要求的方法，就可以隐式满足这个接口，不需要显式写 implements。  

Python 的鸭子类型也具有类似的结构化思想，但是检查时机不同。  

对比  

Python Duck Typing  

Go Interface  

是否要求显式继承  

否  

否  

是否要求行为兼容  

是  

是  

主要检查阶段  

运行时  

静态类型检查  

不满足要求  

调用时可能报错  

通常无法通过编译  

Python 也可以通过 typing.Protocol 进行静态结构化类型检查，这会在第二章类型注解中学习。  

### 5.4 鸭子类型不等于只检查函数名称

下面两个类虽然都拥有 run()：  

```python
class ToolA:
    def run(self, query):
        return "result"

class ToolB:
    def run(self, query, timeout):
        return "result"
```

但执行：  

```python
execute_tool(ToolB(), "Python")
```

会因为缺少 timeout 参数而出现 TypeError。  

因此，接口兼容不仅意味着方法名称相同，还意味着参数、返回值以及实际行为都符合约定。  

### 6. 多继承、MRO 与 super()

这是本讲最值得深入理解的部分，也是 Python 面向对象八股中的经典难点。  

### 6.1 单继承

普通继承比较简单：  

```python
class Animal:
    def speak(self):
        print("Animal")

class Dog(Animal):
    def speak(self):
        print("Dog")
        super().speak()

Dog().speak()
```

输出：  

```text
Dog
Animal
```

这种情况下，你可能会认为 super() 就是调用父类方法。  

但是在多继承中，这种理解会出现问题。  

### 6.2 菱形继承（Diamond Inheritance）

假设我们有四个类：  

```python
class A:
    def run(self):
        print("A")

class B(A):
    def run(self):
        print("B")
        super().run()

class C(A):
    def run(self):
        print("C")
        super().run()

class D(B, C):
    def run(self):
        print("D")
        super().run()
```

继承关系如下：  

B、C 共同继承 A，而 D 同时继承 B 和 C。  

现在调用：  

```python
D().run()
```

你可能会猜测下面几种结果：  

D → B → A  

D → B → A → C → A  

D → B → C → A  

正确的是第三种。  

```text
D
B
C
A
```

为什么 B 中的 super().run() 没有直接去找它的父类 A，反而执行了 C？  

这就涉及 MRO。  

### 6.3 什么是 MRO？

MRO（Method Resolution Order，方法解析顺序）是 Python 为一个类计算出来的继承查找顺序。  

可以通过以下方式查看：  

```python
print(D.__mro__)
```

结果大致为：  

```python
(D, B, C, A, object)
```

或者：  

```python
print(D.mro())
```

返回对应的类列表。  

Python 在多继承情况下，不是简单地沿着某一个父类分支一直查找，而是先把继承关系计算成一个线性顺序。  

D 的 MRO  

D  

B  

C  

A  

object  

方法解析顺序在类创建阶段计算完成，供之后的属性和方法查找使用。  
### 6.4 C3 线性化算法

Python 使用 C3 Linearization 来计算 MRO。  

作为后端初学者，首先理解它需要满足的三个主要原则：  

原则  

含义  

子类优先  

子类应出现在其父类之前  

局部优先顺序  

class D(B, C) 中 B 应在 C 之前  

单调性  

子类的继承顺序应保持已有父类 MRO 的相对约束  

对于刚才的例子：  

```python
class A: ...
class B(A): ...
class C(A): ...
class D(B, C): ...
```

已有：  

```text
MRO(A) = [A, object]
MRO(B) = [B, A, object]
MRO(C) = [C, A, object]
```

那么：  

𝑀  
𝑅  
𝑂  
(  
𝐷  
)  
=  
[  
𝐷  
]  
+  
merge  
⁡  
(  
[  
𝐵  
,  
𝐴  
,  
𝑜  
𝑏  
𝑗  
𝑒  
𝑐  
𝑡  
]  
,  

[  
𝐶  
,  
𝐴  
,  
𝑜  
𝑏  
𝑗  
𝑒  
𝑐  
𝑡  
]  
,  

[  
𝐵  
,  
𝐶  
]  
)  
MRO(D)=[D]+merge  
	​  

[B,A,object],  
[C,A,object],  
[B,C]  
	​  

	​  

C3 合并的核心规则是：从各候选列表的头部寻找一个没有出现在任何其他候选列表尾部的元素，将它加入结果，再从候选列表中移除。  

<details class="python-interaction">
<summary>交互实验：手推 C3 线性化</summary>

<pre>步骤 1/5

MRO(B)

B

A

object

MRO(C)

C

A

object

父类表

B

C

当前 MRO 结果

D

B 是第一个列表的头部，而且不在其他候选列表的尾部，可以选择 B。

上一步
下一步

最终：

𝑀
𝑅
𝑂
(
𝐷
)
=
[
𝐷
,
𝐵
,
𝐶
,
𝐴
,
𝑜
𝑏
𝑗
𝑒
𝑐
𝑡
]
MRO(D)=[D,B,C,A,object]</pre>
</details>  

C3 的手推过程是我在原 PDF 的三个约束原则基础上增加的教学补充。普通 Agent 开发面试能解释 MRO 与 super() 的关系就已经足够，暂时不需要背诵复杂的 C3 实现代码。  

### 6.5 super() 到底是什么？

super() 不是简单地调用当前类的直接父类，而是按照实际实例所属类的 MRO，从指定类之后继续查找属性或方法。  

对于：  

```python
D().run()
```

执行过程如下。  

<details class="python-interaction">
<summary>交互实验：super() 的调用链</summary>

<pre>尚未调用
D
未执行
B
未执行
C
未执行
A
未执行
控制台输出

（空）

准备调用 D().run()。

开始调用
重置</pre>
</details>  

最关键的时刻发生在 B 中：  

```python
class B(A):
    def run(self):
        super().run()
```

尽管 B 直接继承的是 A，但此时 self 仍然是 D 的实例。  

因此，此处的零参数 super() 可以近似理解为：  

```python
super(B, self)
```

它要使用 self 对应的实际继承体系，从 MRO 中 B 的后面继续查找。  

所以找到的是 C。  

### 6.6 MRO 与 super() 的区别

这两个概念需要严格区分。  

概念  

负责什么  

MRO  

决定类属性和方法的查找顺序  

super()  

从 MRO 中指定类的后面继续查找  

C3 Linearization  

计算 MRO 的算法  

MRO 并不会自动执行所有父类的方法。  

例如：  

```python
class A:
    def run(self):
        print("A")

class B(A):
    def run(self):
        print("B")

class C(A):
    def run(self):
        print("C")

class D(B, C):
    pass

D().run()
```

只会输出：  

```text
B
```

虽然 D 的 MRO 仍然是：  

```text
D → B → C → A → object
```

但方法查找到 B 的 run() 后，就会执行它。因为 B 没有调用 super()，所以后续的 C、A 都不会执行。  

### 7. Agent 后端场景：Mixins 与协作式多继承

为了把 MRO 与实际工程联系起来，我们设计一个简化的 Agent Tool。  

假设所有工具都应该具有：  

日志记录能力。  

权限检查能力。  

具体业务执行能力。  

我们可以使用 Mixin（混入类）为工具组合额外行为。  

```python
class BaseTool:
    def run(self, query):
        print(f"Execute: {query}")
        return "result"

class LoggingMixin:
    def run(self, query):
        print("Log: start")

        result = super().run(query)

        print("Log: finish")
        return result

class AuthMixin:
    def run(self, query):
        print("Check permission")
        return super().run(query)

class SearchTool(
    LoggingMixin,
    AuthMixin,
    BaseTool
):
    pass
```

执行：  

```python
tool = SearchTool()
tool.run("Python Memory")
```

输出：  

```text
Log: start
Check permission
Execute: Python Memory
Log: finish
```

业务调用链  

这个模式被称为协作式多继承（Cooperative Multiple Inheritance）。  

它要求参与调用链的类使用相互兼容的方法参数，并且正确地使用 super() 继续调用。  

你可能已经发现，它与上一讲学习的装饰器很像。  

对比  

装饰器  

Mixin + super()  

行为组合  

包装函数  

继承体系  

调用顺序  

嵌套包装关系  

MRO  

状态来源  

闭包或包装对象  

实例、类属性  

常用场景  

日志、计时、重试  

组件行为复用  

主要风险  

包装顺序错误  

继承关系和调用链复杂  

当然，这里只是为了演示 MRO 而编写的简化代码，不是 EviEpoch 现有实现，也不是真实的权限检查逻辑。  

真实 Agent 系统不应该为了展示面向对象能力，就强行使用复杂的多继承。很多情况下，装饰器、显式组件组合和中间件会更容易维护。  

### 8. 补充：MRO 冲突

Python 允许多继承，但并不是任何继承关系都合法。  

例如：  

```python
class A:
    pass

class B:
    pass

class X(A, B):
    pass

class Y(B, A):
    pass

class Z(X, Y):
    pass
```

这段代码在定义 Z 时就会报错。  

因为：  

```text
X 要求 A 在 B 前面
Y 要求 B 在 A 前面
```

这两个顺序无法同时满足。  

Python 会抛出类似：  

```text
TypeError: Cannot create a consistent
method resolution order (MRO)
```

的异常。  

这说明 C3 不仅负责决定方法查找顺序，还能够判断当前继承关系是否存在无法协调的顺序冲突。  

本讲面试速记表  

面试问题  

核心回答  

self 是什么？  

自动绑定的当前实例参数，不是关键字  

Bound Method 是什么？  

原函数与实例的绑定组合  

__new__ 与 __init__ 区别？  

创建对象与初始化对象  

为什么可变类属性危险？  

多个实例可能共享同一个可变对象  

修改实例属性会修改类属性吗？  

重新赋值普通实例属性通常只产生遮蔽  

classmethod 有什么用？  

绑定当前类，适合替代构造入口和类级操作  

staticmethod 有什么用？  

不自动绑定实例或类的辅助方法  

什么是鸭子类型？  

根据对象提供的行为使用对象，而非强制要求继承关系  

什么是多态？  

同一接口在不同对象上表现出不同的行为  

什么是 MRO？  

继承体系中的方法解析顺序  

C3 是什么？  

计算 MRO 的线性化算法  

super() 是什么？  

沿 MRO 从指定类之后继续查找  

MRO 会执行全部方法吗？  

不会，需要方法主动继续调用  

### 第 1.4 讲 · 费曼考核

本轮共六题，总分 100 分。  

相比前几讲，这次建议你先自己推演 Q3 和 Q6 的代码结果。这两题最容易暴露仅仅记忆概念、但没有真正理解运行机制的问题。  

### 第 1.4 讲 · 费曼答题卡

总分 100 · 不补考 · 不考未讲知识  

0/6  

#### Q1 · self 与方法绑定

15 分

self 是 Python 的关键字吗？为什么定义实例方法时需要 self，调用 obj.run(query) 时却不需要显式传入？解释绑定方法中的 __func__ 和 __self__，以及 obj.run(query) 与 Class.run(obj, query) 的关系（假设 run 是 Class 中定义的普通方法）。  

#### Q2 · 对象创建与初始化

15 分

解释 __new__() 和 __init__() 的职责、参数、返回值及执行顺序。如果 __new__() 返回一个普通整数，而不是当前类或其子类的实例，__init__() 还会执行吗？为什么继承不可变类型时有时需要重写 __new__()？  

#### Q3 · 类属性与实例属性

20 分

预测下方代码三个 print 的输出。解释 append() 和重新赋值对类属性及实例属性的不同影响。如果希望每个 Agent 拥有独立的 tools 列表，应该如何修改代码？  

class Agent:  
    tools = []  

a = Agent()  
b = Agent()  

a.tools.append('search')  
b.tools.append('memory')  
a.tools = ['calculator']  
a.tools.append('weather')  

print(a.tools)  
print(b.tools)  
print(Agent.tools)  

#### Q4 · 三种方法

15 分

比较实例方法、类方法与静态方法的自动绑定对象和适用场景。假设 Agent 定义了类方法 from_default(cls)，内部返回 cls(...)，那么 MemoryAgent 子类调用该方法时会创建哪个类的实例？为什么不推荐直接把 Agent 类名写死在这个工厂方法里？  

#### Q5 · 鸭子类型与多态

15 分

什么是 Duck Typing？为什么 SearchTool 和 MemoryTool 不继承同一个业务基类，也能够传入同一个 execute_tool(tool, query) 函数？这与多态有什么关系？为什么仅仅拥有同名 run() 方法并不足以保证接口兼容？可以结合 Go Interface 对比。  

#### Q6 · 多继承、MRO 与 super()

20 分

写出下方代码中 D 的 MRO 和完整输出顺序。为什么 B 中的 super().run() 会进入 C 而不是直接进入 A？如果删除 B 中的 super().run()，输出又会变成什么？最后简述 C3 线性化需要满足的三个主要原则。  

class A:  
    def run(self):  
        print('A')  

class B(A):  
    def run(self):  
        print('B')  
        super().run()  

class C(A):  
    def run(self):  
        print('C')  
        super().run()  

class D(B, C):  
    def run(self):  
        print('D')  
        super().run()  

D().run()  

提交答案，批改并进入第 1.5 讲  
后续学习路线  

第一章：函数、迭代器与面向对象  

剩余第 1.5 讲：描述符与对象模型  

学习中  

第二章：异常处理与工程实践  

3 讲 · with、import、类型注解

第三章：多线程、多进程与 GIL  

3 讲 · 正式进入重点学习阶段

第四章：asyncio 异步编程  

4 讲 · 事件循环、Task、Future、取消

第五章：内存管理与垃圾回收  

3 讲 · 引用计数、循环引用、GC

第六章：CPython 执行原理  

2 讲 · 字节码与性能优化

下一讲的描述符（Descriptor）是第一章中相对抽象的部分。它会把今天学过的方法绑定、实例属性查找，以及 property、特殊方法、__slots__ 等机制统一起来。  

完成之后，我们就可以结束 Python 语言基础与面向对象阶段，逐渐进入你真正想深入学习的 GIL、asyncio 和解释器底层机制。  

---

**你说：**  
这之后把费曼的框只给一个不要每个问题一个  
**Q1 · self 与方法绑定**  
self 并不是 Python 的保留关键字，而只是一个社区广泛遵循的约定俗成的参数命名（理论上写成 this 等其他名字也能运行）。定义实例方法时必须把 self 放在第一个形参位置，是因为类上的函数被所有实例共享，函数体需要借助这个引用来区分并操作当前调用的具体实例状态；而在通过 obj.run(query) 调用时无需显式传入，是因为 Python 在通过实例访问普通方法时会自动触发方法绑定机制（底层依赖描述符协议），生成并返回一个绑定方法（Bound Method）对象。该绑定方法内部封装了两个关键属性：其中 __func__ 指向定义在类上的原始函数对象 Class.run，而 __self__ 指向当前实例 obj；当调用这个绑定方法时，解释器会自动把 __self__ 作为第一个位置参数传递给 __func__，因此 obj.run(query) 在执行语义上完全等价于通过类直接调用未绑定函数并手动传入实例的 Class.run(obj, query)。  

**Q2 · 对象创建与初始化**  
在 Python 对象的创建流程中，__new__() 负责分配内存、真正创建并返回一个新对象，它接收当前类 cls 作为第一个参数，最先执行且必须返回创建出的实例对象；而 __init__() 则负责对已经创建好的对象进行属性初始化，它接收实例 self 作为第一个参数，在 __new__() 之后执行且必须返回 None。如果 __new__() 返回的不是当前类或其子类的实例（例如直接返回一个普通整数），那么外层的类调用流程在进行类型检查时会跳过初始化阶段，__init__() 将根本不会执行。当继承 int、str、tuple 等不可变类型时，由于这些对象一旦在内存中构造完成，其底层值就无法再被原地修改，等到 __init__() 阶段再去改值已经来不及了，因此必须通过重写 __new__() 在对象创建的源头就决定并传入最终的不可变值。  

**Q3 · 类属性与实例属性**  
三条 print 语句的输出依次为 ['calculator', 'weather']、['search', 'memory'] 和 ['search', 'memory']。原因在于 tools = [] 是定义在类上的可变类属性：执行前两句 a.tools.append('search') 和 b.tools.append('memory') 时，由于实例 a 和 b 自身均没有名为 tools 的实例属性，它们会沿着属性查找链找到 Agent.tools 指向的同一个共享列表并原地追加元素，使类属性列表变成 ['search', 'memory']；随后的 a.tools = ['calculator'] 则是对实例 a 的属性进行赋值重绑定，它在 a 的实例字典中新建了一个独立的 tools 属性，从而遮蔽（Shadow）了同名类属性，并未修改 Agent.tools 本身；最后 a.tools.append('weather') 修改的便是 a 自己新绑定的独立列表，而 b.tools 和 Agent.tools 依然指向原共享列表。要让每个 Agent 拥有独立的 tools 列表，应删除类属性 tools = []，改为在 __init__(self) 中通过 self.tools = [] 为每个实例单独创建列表。  

**Q4 · 三种方法**  
实例方法会自动绑定当前实例 self，适合处理依赖特定对象状态的业务行为；类方法（@classmethod）会自动绑定当前类 cls，适合作为替代构造入口（工厂方法）或操作类级状态；静态方法（@staticmethod）则不自动绑定任何实例或类对象，适合作为仅与该类逻辑相关、放置在类命名空间下的无状态辅助工具函数。假设 Agent 定义了类方法 from_default(cls) 并返回 cls(...)，当子类 MemoryAgent 调用这个继承来的方法时，Python 会将 cls 自动绑定为实际发起调用的子类 MemoryAgent，从而创建出 MemoryAgent 的实例。之所以不建议在工厂方法里把类名硬编码为 Agent(...)，是因为写死父类名会导致子类在继承并调用该工厂方法时依然只能产出父类 Agent 的实例，无法复用工厂逻辑来构造子类自身，从而破坏了继承体系的扩展性与多态性。  

**Q5 · 鸭子类型与多态**  
鸭子类型（Duck Typing）是一种基于对象行为而非继承关系的动态多态思想，即只要一个对象具备调用方所需的方法和行为特征，就可以直接使用它，而不必检查它是否继承自某个特定基类。因此 SearchTool 和 MemoryTool 即使没有共同的业务父类，只要都实现了符合预期的 run(query) 方法，就能顺利传入 execute_tool(tool, query) 中执行，这正体现了多态的核心——同一调用接口可以根据实际传入对象的不同而表现出不同的行为，说明多态在 Python 中并不强制依赖类继承。与 Go 语言的 Interface 相比，两者都采用结构化隐式匹配而无需显式声明实现关系，但 Go 在编译期做静态类型检查，而 Python 的鸭子类型主要在运行时调用阶段才暴露不兼容问题；此外，仅仅方法同名 run() 并不足以保证接口兼容，如果某个类的 run 方法参数签名不一致（如缺少或多了必填参数）、返回值结构不符或实际业务语义不同，在调用时依然会抛出 TypeError 或产生逻辑错误。  

**Q6 · 多继承、MRO 与 super()**  
在这段菱形继承代码中，D 的 MRO（方法解析顺序）为 (D, B, C, A, object)，执行 D().run() 的完整输出顺序依次是 D、B、C、A。B 中的 super().run() 之所以会进入 C 而不是直接进入 B 的父类 A，是因为 super() 的本质并非“直接调用当前类的父类”，而是“按照当前实例 self 所属类的 MRO 序列，从当前类之后继续向后查找方法”；由于此时 self 依然是 D 的实例，其 MRO 为 [D, B, C, A, object]，在 B 之后紧挨着的是 C，因此控制权转入了 C.run()。如果删除 B 中的 super().run()，虽然 D 的 MRO 序列保持不变，但方法调用链在执行完 B 之后就会停止向下委托，最终输出将只剩下 D 和 B。计算这种继承序列的 C3 线性化算法必须满足三个主要原则：子类优先（子类必须排在其所有父类之前）、局部优先顺序（类定义 class D(B, C) 中写在前面的基类 B 必须排在 C 之前）以及单调性（子类计算出的 MRO 必须保持所有父类各自既有 MRO 中的相对前后顺序不发生矛盾）。  
**ChatGPT 说：**  

以后所有费曼考核统一采用一份完整题目清单 + 一个总答案输入框的形式，你直接按照题号连续作答即可，不再为每道题单独设置输入框。

### Python 第一章 · 第 1.4 讲费曼批改
最终成绩 · 面向对象基础与 MRO  
98  

/ 100 分  

通过  

方法绑定、类属性、三种方法、鸭子类型和 MRO 均已掌握。唯一扣分项是对 new 的职责和返回值存在两处绝对化描述。  

### 一、逐题评分

题目  

满分  

得分  

评价  

Q1 self 与方法绑定  

15  

15  

完全正确  

Q2 对象创建与初始化  

15  

13  

两处机制描述不够严谨  

Q3 类属性与实例属性  

20  

20  

输出与引用关系正确  

Q4 三种方法  

15  

15  

完全正确  

Q5 鸭子类型与多态  

15  

15  

完全正确  

Q6 MRO 与 super  

20  

20  

调用时序与 C3 原则正确  

总计  

100  

98  

通过  

#### Q1 · self 与方法绑定：15/15

正确解释了普通实例方法的绑定机制，以及 __func__、__self__ 的职责。  

补充一个 CPython 实现细节：直接执行 obj.run(query) 时，解释器可能通过优化避免实际创建临时的 Bound Method 对象，但在语言语义层面，你的解释完全正确。  

这部分将在第六章 CPython 性能优化中再讲，不扣分。  

#### Q2 · 对象创建与初始化：13/15

这里有两处问题。  

概念错误（-1）：__new__() 不一定分配内存，也不一定返回新创建的实例。  

你前面说它必须返回创建出的实例对象，但后面又正确解释了它可以返回整数。这两处描述存在矛盾。  

例如：  

```python
class Singleton:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)

        return cls._instance

a = Singleton()
b = Singleton()

print(a is b)  # True
```

第二次调用 Singleton() 时，__new__() 直接返回已有对象，而没有创建新的实例。  

因此，准确的定义是：  

__new__() 负责决定类调用过程中返回哪个对象，通常负责创建实例，但也可以返回已有对象或其他类型的对象。  

表达问题（-1）：继承不可变类型并不意味着必须重写 __new__()。  

```python
class MyInt(int):
    pass

x = MyInt(10)
```

这段代码完全合法。  

只有当你希望自定义不可变对象的值是如何构造出来的，才通常需要重写 __new__()。  

#### Q3 · 类属性与实例属性：20/20

三个输出完全正确：  

```python
['calculator', 'weather']
['search', 'memory']
['search', 'memory']
```

你已经准确理解了以下三个层次：  

属性查找找到哪个对象。  

append() 修改的是哪个对象。  

重新赋值改变的是哪个属性绑定。  

这一题与可变默认参数、闭包和对象共享机制相互关联。从前四讲来看，你已经比较牢固地掌握了这套思维方式。  

#### Q4 · 三种方法：15/15

准确区分了三种方法的自动绑定对象及使用场景，并解释了为什么类方法使用 cls(...) 能够支持子类构造。  

无扣分项。  

#### Q5 · 鸭子类型与多态：15/15

你不仅解释了 Python 的动态行为匹配，还正确对比了 Go Interface 的静态结构化匹配。  

特别是你指出，接口兼容不仅意味着方法名称相同，还包括参数、返回值和业务语义。这一点在 Agent Tool、Retriever、Memory Store 等组件抽象中非常重要。  

无扣分项。  

#### Q6 · 多继承、MRO 与 super：20/20

全部正确，包括 MRO、正常调用顺序、删除 super() 后的行为，以及 C3 的三个原则。  

你已经避免了两个常见面试错误：  

把 super() 理解为直接调用父类。  

把 MRO 理解为自动执行所有父类方法。  

这道题已经达到了后端面试所要求的掌握程度。  

### 二、当前学习成绩
前四讲平均分  
98.5  
满分 100  
第一章学习进度  
80%  
已完成 4/5 讲  

### 1.1 函数与作用域

99/100  

### 1.2 闭包与装饰器

100/100  

### 1.3 迭代器与生成器

97/100  

### 1.4 面向对象与 MRO

98/100  

### 1.5 描述符与对象模型

即将学习  

目前出现的扣分主要集中在语言语义与具体实现机制的边界，而不是基础知识本身。例如对象创建不一定分配新内存，结束执行不一定意味着对象释放，生成器也不保证恒定内存占用。  

后续学习 GIL、内存管理和 CPython 时，要特别注意区分语言规范提供的保证、CPython 的具体实现，以及通常情况下观察到的行为。  

按照约定，不补考，直接进入第一章最终讲。  

## 第一章 · 第 1.5 讲：描述符与 Python 对象模型

教材范围：原 PDF 6.7～6.11，第 42～46 页 · 第一章最终讲  

这一讲应该是第一章中最抽象的一讲。前面我们学习了怎么使用 Python 的面向对象机制，现在则需要研究 Python 究竟是如何实现这些机制的。  

比如，你可能已经写过很多次 obj.name，但这行简单的代码背后究竟发生了什么？  

小节  

学习内容  

面试重要性  

6.7  

@property 与描述符协议  

★★★★★  

6.8  

属性查找、__getattr__、__getattribute__  

★★★★★  

6.9  

特殊方法与 Python 内置协议  

★★★★  

6.10  

__slots__ 与对象内存优化  

★★★★  

6.11  

下划线命名与 Name Mangling  

★★★  

1. @property：为什么访问属性也可以执行函数？  
### 1.1 从一个真实的业务问题出发

假设 StablePay 中有一个采购预算对象，预算不能为负数。  

最简单的实现是：  

```python
class Budget:
    def __init__(self, amount):
        self.amount = amount

budget = Budget(1000)

budget.amount = -500
```

这段代码可以正常执行，但显然违反了业务约束。  

我们可以通过 getter 和 setter 解决问题：  

```python
class Budget:
    def __init__(self, amount):
        self.set_amount(amount)

    def get_amount(self):
        return self._amount

    def set_amount(self, value):
        if value < 0:
            raise ValueError("Invalid amount")

        self._amount = value
```

调用时需要这样写：  

```python
budget = Budget(1000)

budget.set_amount(500)
print(budget.get_amount())
```

不过，Python 提供了更加自然的解决方式：@property。  

### 1.2 property 的基本用法
```python
class Budget:
    def __init__(self, amount):
        self.amount = amount

    @property
    def amount(self):
        return self._amount

    @amount.setter
    def amount(self, value):
        if value < 0:
            raise ValueError("Invalid amount")

        self._amount = value
```

现在可以直接写：  

```python
budget = Budget(1000)

print(budget.amount)  # 1000

budget.amount = 500

print(budget.amount)  # 500

budget.amount = -100  # ValueError
```

看上去是普通的属性访问和赋值，实际却执行了函数。  

property 的读写流程  

读取属性  

budget.amount  

property getter  

return self._amount  

写入属性  

budget.amount = 500  

property setter  

校验并写入 _amount  

调用方保持属性访问语法，类内部却拥有控制读取和写入行为的能力。  

这就是 property 的核心价值：将属性的访问接口与实际存储、计算和校验逻辑分离。  

### 1.3 property 不一定有实际存储字段

例如 EviEpoch 中的检索结果：  

```python
class SearchResult:
    def __init__(self, records):
        self.records = records

    @property
    def count(self):
        return len(self.records)

    @property
    def is_empty(self):
        return len(self.records) == 0
```

使用：  

```python
result = SearchResult(["memory1", "memory2"])

print(result.count)     # 2
print(result.is_empty)  # False

result.records.append("memory3")

print(result.count)     # 3
```

这里的 count 并没有独立保存数值，每次读取时都是动态计算出来的。  

由于没有定义 setter：  

```python
result.count = 100
```

会抛出 AttributeError。  

但是这不意味着整个对象不可变，只意味着这个 property 不提供赋值接口。  

### 1.4 property 的经典递归错误

下面的写法是错误的：  

```python
class Budget:
    @property
    def amount(self):
        return self.amount
```

因为读取 self.amount 会再次触发 getter。  

读取 obj.amount  
执行 property getter  
读取 self.amount  

最终产生 RecursionError。  

正确写法是通过另一个内部字段保存实际数据：  

```python
@property
def amount(self):
    return self._amount
```

setter 中也存在相同的问题，因此应该写 self._amount = value，而不是再次给 self.amount 赋值。  

### 2. Descriptor：描述符到底是什么？

这是本讲最重要的概念之一。  

前面学过：  

普通实例方法能够自动绑定 self。  

类方法能够自动绑定 cls。  

静态方法不绑定任何对象。  

property 能够让属性访问执行函数。  

这些看起来是完全不同的功能，实际上都与描述符协议有关。  

### 2.1 描述符协议

如果一个对象实现了以下特殊方法中的一个或多个，它就具备描述符协议相关能力：  

方法  

作用  

__get__(self, instance, owner)  

控制属性读取  

__set__(self, instance, value)  

控制属性赋值  

__delete__(self, instance)  

控制属性删除  

当描述符对象被放在类上时，它可以参与该类实例的属性访问过程。  

先看最简单的描述符：  

```python
class MyDescriptor:
    def __get__(self, instance, owner):
        print("Descriptor called")
        return 100

class Agent:
    score = MyDescriptor()

a = Agent()

print(a.score)
```

输出：  

```text
Descriptor called
100
```

这里发生的不是简单的“取出类属性”。  

因为 Agent.score 对应一个实现了 __get__() 的描述符对象，所以属性访问会调用该描述符的 __get__()。  

### 2.2 get 的三个参数
```python
def __get__(self, instance, owner):
    ...
```

这里容易混淆，因为同时涉及描述符实例与业务实例。  

对于 a.score：  

self 是 MyDescriptor 实例。  

instance 是 Agent 的实例 a。  

owner 是 Agent 类。  

如果通过类访问描述符，例如 Agent.score，那么 instance 通常是 None。  

### 2.3 自己实现一个数据校验描述符

假设有很多业务类都需要限制字段必须是非负数。  

如果每一个字段都手写 property，会出现大量重复代码。  

可以把校验逻辑提取成描述符：  

```python
class NonNegative:
    def __init__(self, storage_name):
        self.storage_name = storage_name

    def __get__(self, instance, owner):
        if instance is None:
            return self

        return instance.__dict__[self.storage_name]

    def __set__(self, instance, value):
        if value < 0:
            raise ValueError("Must be non-negative")

        instance.__dict__[self.storage_name] = value
```

然后在业务类中复用：  

```python
class Budget:
    amount = NonNegative("_amount")
    spent = NonNegative("_spent")

    def __init__(self, amount):
        self.amount = amount
        self.spent = 0
```

测试：  

```python
a = Budget(1000)
b = Budget(2000)

a.spent = 100
b.spent = 300

print(a.spent)  # 100
print(b.spent)  # 300

a.spent = -10  # ValueError
```

注意这里有一个非常重要的设计细节。  

描述符对象本身属于类，因而通常由多个实例共享。但是具体业务值保存在各个实例的 __dict__ 中。  

如果你错误地在描述符内部写：  

```python
def __set__(self, instance, value):
    self.value = value
```

那么多个 Budget 实例就可能共享同一份数据。  

这与上一讲的可变类属性问题本质相同。  

### 2.4 Data Descriptor 与 Non-data Descriptor

描述符可以分为两大类：  

对比  

Data Descriptor 数据描述符  

Non-data Descriptor 非数据描述符  

协议  

实现 __set__ 或 __delete__，通常也有 __get__  

实现 __get__，但没有前两者  

常见例子  

property、slots 属性  

普通函数、classmethod、staticmethod  

属性查找优先级  

高于实例字典  

低于实例字典  

能否被同名实例属性遮蔽  

对可读数据描述符，通常不能  

可以  

为什么要分成这两种？  

因为 Python 需要允许不同类型的属性拥有不同的访问控制能力。  

例如普通方法可以被实例属性遮蔽，而 property 则可以强制控制属性读写。  

接下来正式学习完整的属性查找顺序。  

### 3. Python 属性查找机制
### 3.1 上一讲的规则其实是简化版

之前我们说：  

```text
实例属性 → 类属性 → 父类属性
```

这对普通属性基本适用，但并不完整。  

考虑描述符之后，默认的实例属性读取优先级应当是：  

普通实例属性读取的完整优先级  

1  

Data Descriptor  

沿类的 MRO 找到的可读数据描述符，例如 property  

2  

Instance Dictionary  

实例自己的 __dict__  

3  

Non-data Descriptor / Class Attribute  

此前沿 MRO 找到的普通方法或普通类属性  

4  

__getattr__()  

默认查找抛出 AttributeError 后的补救机制  

5  

AttributeError  

仍然无法提供该属性时，向调用方报告错误  
这里的前三级属于默认 getattribute 的处理逻辑；getattr 是属性访问失败后的额外补救机制。  

还有一个更加严谨的细节：Python 会先沿 MRO 找到第一个同名类属性，再判断这个属性属于哪种描述符，而不是在整个继承体系里无条件优先寻找数据描述符。  

### 3.2 实验一：普通类属性可以被遮蔽
```python
class Agent:
    name = "default"

a = Agent()
a.__dict__["name"] = "custom"

print(a.name)
```

输出：  

```text
custom
```

因为实例字典的优先级高于普通类属性。  

### 3.3 实验二：property 不会被实例字典遮蔽
```python
class Agent:
    @property
    def name(self):
        return "property value"

a = Agent()
a.__dict__["name"] = "instance value"

print(a.name)
```

输出：  

```text
property value
```

明明实例字典里有 name，为什么不返回实例属性？  

因为 property 是数据描述符，优先级高于实例字典。  

<details class="python-interaction">
<summary>交互实验：属性访问优先级</summary>

<pre>数据描述符
非数据描述符
普通类属性

1. 数据描述符

property value

2. 实例 __dict__

instance value

3. 非数据描述符 / 类属性

不存在
print(obj.name)
property value</pre>
</details>  

数据描述符优先于实例字典，即使实例拥有同名属性也无法遮蔽它。  

### 3.4 为什么只读 property 仍然是数据描述符？

这是比较容易被追问的细节。  

即使我们没有为 property 编写 setter：  

```python
class Agent:
    @property
    def name(self):
        return "Agent"
```

property 类型本身仍然实现了 __set__()，只是在没有配置 setter 时，该方法会抛出 AttributeError。  

因此它仍然属于数据描述符，不能通过创建同名实例属性来绕开只读限制。  

### 4. __getattribute__() 与 __getattr__()

这两个特殊方法名称非常相似，但职责完全不同。  

### 4.1 getattribute：每次属性读取的入口
```python
class Agent:
    def __init__(self):
        self.name = "MemoryAgent"

    def __getattribute__(self, name):
        print(f"Accessing: {name}")

        return object.__getattribute__(self, name)

a = Agent()

print(a.name)
```

输出：  

```text
Accessing: name
MemoryAgent
```

即使属性真实存在，__getattribute__() 也会被调用。  

它负责普通实例属性的查找过程。  

注意，这里我们最终调用了：  

```python
object.__getattribute__(self, name)
```

这是在使用默认的属性查找实现。  

### 4.2 getattr：找不到属性时的补救方法
```python
class Agent:
    def __init__(self):
        self.name = "MemoryAgent"

    def __getattr__(self, name):
        return f"Unknown attribute: {name}"

a = Agent()

print(a.name)
print(a.model)
```

输出：  

```text
MemoryAgent
Unknown attribute: model
```

当读取 a.name 时，正常查找已经成功，不需要执行 __getattr__()。  

只有当读取不存在的 a.model，默认属性查找抛出 AttributeError 时，才进入补救机制。  

### 4.3 两者的完整关系
obj.name  

__getattribute__  

普通属性查找入口  

查找是否成功？  

成功  
返回属性值  
抛出 AttributeError  

__getattr__  

如果已定义  

返回动态属性值，或继续抛出异常  

对比  

__getattribute__  

__getattr__  

触发时机  

普通属性每次读取  

正常属性查找失败  

是否影响已有属性  

是  

通常否  

是否容易引起递归  

非常容易  

也可能  

常见用途  

全局属性拦截、代理机制  

动态属性、延迟加载、代理  

这里讨论的是普通属性访问。某些内置操作对特殊方法的隐式查找会绕过实例的 __getattribute__()，后面马上讲到。  

### 4.4 经典递归陷阱
```python
class Agent:
    def __getattribute__(self, name):
        return self.name
```

执行：  

```python
a = Agent()
print(a.name)
```

在 __getattribute__() 内部访问 self.name，又会重新触发 __getattribute__()。  

最终出现 RecursionError。  

正确访问方式：  

```python
return object.__getattribute__(self, name)
```

或者在合适的继承体系中使用：  

```python
return super().__getattribute__(name)
4.5 业务实例：工具代理对象
```

假设 Agent 有很多第三方工具，但我们希望在不修改第三方 SDK 的情况下，将工具包装成自己的对象。  

```python
class ToolProxy:
    def __init__(self, tool):
        self._tool = tool

    def __getattr__(self, name):
        return getattr(self._tool, name)

class SearchTool:
    def search(self, query):
        return f"Searching {query}"

proxy = ToolProxy(SearchTool())

print(proxy.search("Python"))
```

输出：  

```text
Searching Python
```

ToolProxy 自身没有 search() 方法，但通过 __getattr__() 把访问转发给了内部真实工具对象。  

这个模式能够用于普通属性和方法代理、SDK 包装、动态接口，以及部分延迟初始化场景。  

不过，它不会自动代理所有特殊方法。例如 len(proxy) 不一定能转发到内部对象的 __len__()。  

这就涉及下面的知识。  

### 5. Magic Methods：Python 的特殊方法与协议

你在前几讲已经接触了很多双下划线方法：  

```python
__init__()
__new__()
__iter__()
__next__()
__get__()
__set__()
__getattr__()
```

它们不是彼此孤立的语法，而是 Python 数据模型所定义的各种协议。  

实现相应的特殊方法，自定义对象就可以参与 Python 的内置操作。  

### 5.1 __str__() 与 __repr__()
```python
class Memory:
    def __init__(self, memory_id, content):
        self.memory_id = memory_id
        self.content = content

    def __str__(self):
        return self.content

    def __repr__(self):
        return (
            f"Memory(memory_id={self.memory_id!r}, "
            f"content={self.content!r})"
        )
```

测试：  

```python
m = Memory(123, "User likes Python")

print(str(m))
print(repr(m))
```

输出：  

```text
User likes Python
Memory(memory_id=123, content='User likes Python')
```

区别：  

方法  

面向对象  

设计目的  

__str__  

用户、业务输出  

可读性  

__repr__  

开发者、调试器  

明确的对象表示  

默认情况下，如果没有自定义 __str__()，对象的字符串表示会使用 __repr__()。  

二者都必须返回字符串。  

### 5.2 常见特殊方法

特殊方法  

对应操作  

__len__()  

len(obj)  

__getitem__()  

obj[key]  

__setitem__()  

obj[key] = value  

__iter__()  

iter(obj)、for 循环  

__next__()  

next(obj)  

__contains__()  

item in obj  

__call__()  

obj(...)  

__eq__()  

obj == other  

__hash__()  

hash(obj)  

掌握这些协议后，自定义类就可以表现得像容器、函数或者其他内置对象。  

### 5.3 实战：实现一个 MemoryCollection
```python
class MemoryCollection:
    def __init__(self, records):
        self._records = records

    def __len__(self):
        return len(self._records)

    def __getitem__(self, index):
        return self._records[index]

    def __iter__(self):
        return iter(self._records)

    def __contains__(self, item):
        return item in self._records

    def __repr__(self):
        return (
            f"MemoryCollection("
            f"count={len(self)})"
        )
```

使用：  

```python
memories = MemoryCollection([
    "memory1",
    "memory2",
    "memory3"
])

print(len(memories))          # 3
print(memories[0])            # memory1
print("memory2" in memories)  # True

for memory in memories:
    print(memory)

print(memories)
# MemoryCollection(count=3)
```

我们没有继承 list，却实现了类似容器的访问行为。  

这也是鸭子类型与 Python 数据模型相结合的体现。  

### 5.4 call：让对象变得像函数

前几讲的 Tool Registry 主要存储普通函数。  

其实，也可以存储实现了 __call__() 的实例对象。  

```python
class SearchTool:
    def __init__(self, top_k):
        self.top_k = top_k
        self.call_count = 0

    def __call__(self, query):
        self.call_count += 1

        return {
            "query": query,
            "top_k": self.top_k
        }
```

调用：  

```python
search = SearchTool(top_k=10)

print(search("Python"))
print(search("Redis"))

print(search.call_count)  # 2
```

这里 search 不是普通函数，而是具有状态的可调用对象。  

这能与第一讲的函数对象和第二讲的闭包形成对照：  

状态化可调用方案  

状态保存位置  

普通函数与全局变量  

模块作用域  

闭包  

捕获的变量绑定  

实例的绑定方法  

实例属性  

实现 __call__ 的对象  

实例属性  

对于需要维护复杂配置、缓存和统计信息的 Agent Tool，使用可调用对象也是一种合理选择。  

### 5.5 特殊方法的查找陷阱

考虑下面的代码：  

```python
class Agent:
    pass

a = Agent()

a.__len__ = lambda: 10

print(a.__len__())  # 10

print(len(a))       # TypeError
```

为什么 a.__len__() 能执行，而 len(a) 却不行？  

因为许多内置操作在隐式调用特殊方法时，会从对象的类型上查找，而不是按照普通实例属性访问方式查找。  

正确实现应该把特殊方法定义在类上：  

```python
class Agent:
    def __len__(self):
        return 10

a = Agent()

print(len(a))  # 10
```

普通属性访问与特殊方法的隐式查找，不完全遵循同一套流程。  

这一点在代理对象、动态方法注册以及 Python 数据模型相关面试中很重要。  

### 6. __slots__：Python 对象为什么占用这么多内存？

这是第五章内存管理之前的一次预习。  

### 6.1 普通 Python 对象如何保存属性？
```python
class Memory:
    def __init__(self, memory_id, score):
        self.memory_id = memory_id
        self.score = score

m = Memory(1, 0.95)

print(m.__dict__)
```

输出：  

```python
{
    "memory_id": 1,
    "score": 0.95
}
```

普通 Python 实例通常支持动态添加属性：  

```python
m.source = "database"
m.timestamp = 12345
```

这种动态性非常灵活，但需要额外的属性存储机制。  

假设 EviEpoch 要创建一百万个结构完全相同的候选证据对象，就值得考虑减少每个对象的额外开销。  

### 6.2 使用 slots
```python
class Memory:
    __slots__ = ("memory_id", "score")

    def __init__(self, memory_id, score):
        self.memory_id = memory_id
        self.score = score
```

现在：  

```python
m = Memory(1, 0.95)

print(m.memory_id)  # 1
print(m.score)      # 0.95
```

仍然可以正常读写已有属性。  

但如果执行：  

```python
m.source = "database"
```

会抛出 AttributeError，因为没有声明这个属性，而且当前实例没有普通的动态属性字典。  

普通实例与 slots 实例的概念性内存布局  

从概念上理解：  

普通实例需要支持动态属性管理。  

__slots__ 为预先声明的属性提供固定槽位。  

在满足相应条件时，可以省去实例字典，从而减少内存开销。  

槽位在 CPython 中通常保存对象引用，并不意味着 Python 会把整数、浮点数直接以内联原始数值的形式存储进去。  

### 6.3 内存节省的规模效应

<details class="python-interaction">
<summary>交互实验：大量对象的内存节省估算</summary>

<pre>对象数量

1,000,000

10 万
250 万
500 万
假设每个对象节省的内存

64 B

16 B
64 B
128 B
理论累计节省
61.04 MiB
按对象数量 × 假设的单对象节省量计算。这是规模效应演示，不是实际 CPython 内存实测。</pre>
</details>  

对于普通业务对象，可能没有必要进行这种优化。  

但对于大量 Memory Record、Evidence Candidate、AST Node、图节点或者其他同构小对象，__slots__ 就可能具有实际价值。  

具体收益需要结合 Python 版本、实例属性数量、继承关系和内存测量工具判断。  

### 6.4 slots 的限制

限制  

含义  

动态属性  

没有实例字典时不能随意添加未声明的属性  

__dict__  

可以主动加入 slots，以恢复动态属性能力  

弱引用  

未从基类获得支持时，可加入 __weakref__  

继承  

父类已有实例字典时，子类的 slots 无法将其消除  

多继承  

多个非空 slots 布局可能发生冲突  

类型检查  

slots 不负责检查属性的数据类型  

特别注意继承：  

```python
class Base:
    __slots__ = ("x",)

class Child(Base):
    pass
```

由于 Child 没有声明自己的 __slots__，普通情况下会重新获得实例字典。  

如果希望子类不新增属性槽位，并继续避免实例字典，可以写：  

```python
class Child(Base):
    __slots__ = ()
6.5 slots 不代表不可变
```
```python
class Memory:
    __slots__ = ("score",)

    def __init__(self, score):
        self.score = score

m = Memory(0.9)

m.score = 0.5
m.score = "hello"
```

这两次修改都是合法的。  

__slots__ 主要限制属性布局，并不自动限制属性值的修改，也不负责类型校验。  

### 7. _name、__name 与 __name__

在 Python 源代码中，你会频繁遇到各种下划线名称。  

它们的含义并不一样。  

### 7.1 单下划线：约定上的内部成员
```python
class Agent:
    def __init__(self):
        self._config = {}
```

_config 表示这是一个内部实现细节，外部调用方不应该随意依赖它。  

但是：  

```python
a = Agent()
print(a._config)
```

完全合法。  

它不是 Java 中的 private，只是一种命名约定。  

对于模块级名称，单下划线还有一个特殊行为：在没有显式 __all__ 时，星号导入默认不会导入这些内部名称。  

### 7.2 双下划线前缀：Name Mangling
```python
class Agent:
    def __init__(self):
        self.__secret = "token"
```

执行：  

```python
a = Agent()

print(a.__secret)
```

通常会抛出 AttributeError。  

这是否说明 Python 真的拥有私有成员权限机制？  

不是。  

```python
print(a.__dict__)
```

输出：  

```python
{"_Agent__secret": "token"}
```

也可以直接访问：  

```python
print(a._Agent__secret)
# token
```

Python 在处理类定义中的双下划线前缀名称时，会进行名称改写（Name Mangling）。  

大致规则：  

```text
__secret → _Agent__secret
```

它的主要目的是避免继承体系中的意外命名冲突，而不是阻止外部读取数据。  

### 7.3 为什么需要名字改写？

看下面的继承例子：  

```python
class Parent:
    def __init__(self):
        self.__value = 100

    def get_parent_value(self):
        return self.__value

class Child(Parent):
    def __init__(self):
        super().__init__()
        self.__value = 200

    def get_child_value(self):
        return self.__value
```

执行：  

```python
c = Child()

print(c.get_parent_value())
print(c.get_child_value())
print(c.__dict__)
```

输出：  

```python
100
200
{'_Parent__value': 100, '_Child__value': 200}
```

同一个 Child 实例中的两个内部成员  

父类与子类虽然使用了相同的源码名称，但实际保存的是不同字段。  

这样父类和子类就不会意外覆盖对方的内部成员。  

### 7.4 双下划线前缀和后缀

例如：  

Python  
运行  
__init__  
__len__  
__str__  
__call__  

这类名称通常是 Python 预定义的特殊方法或特殊属性，不会按照前面的规则进行名字改写。  

我们通常称它们为 Dunder Methods（Double Underscore Methods）。  

不要随意发明类似 __my_method__ 的名称，因为这类命名形式通常留给 Python 自身的协议和特殊用途。  

三种下划线速记  

形式  

名称  

实际作用  

_name  

内部成员约定  

提示外部不应直接使用  

__name  

Name Mangling  

避免继承中的命名冲突  

__name__  

Dunder Name  

Python 特殊协议或属性  

name  

普通名称  

正常访问  

Python 的双下划线成员不是安全边界，不能用来保护 API Key、数据库密码或用户敏感数据。  

### 8. 将五讲知识串联起来

第一章的知识虽然看起来非常分散，但实际上可以归纳为四个层次。  

第一层：名字与对象  

变量绑定、函数参数、LEGB、默认参数  

第二层：函数及执行状态  

闭包、装饰器、迭代器、生成器、yield  

第三层：类与实例  

方法绑定、类属性、实例属性、继承、MRO  

第四层：Python 数据模型  

描述符、属性查找、特殊方法、slots、名字改写  

其中最重要的联系是：Python 的很多语法，本质上都是对底层对象协议的封装。  

例如：  

Python 语法  

背后涉及的机制  

@decorator  

函数对象、重新绑定  

for x in obj  

迭代协议  

obj.method()  

属性查找、描述符、方法绑定  

obj.property  

数据描述符  

super().method()  

MRO 与方法查找  

obj()  

可调用对象协议  

len(obj)  

特殊方法查找  

with obj  

上下文管理协议（下一章）  

这也是为什么第一章要先于 GIL 和 asyncio 学习。  

如果不理解函数对象、执行状态、迭代协议和对象生命周期，那么到了协程、事件循环和垃圾回收时，很多知识就只能死记硬背。  

本讲以 PDF 6.7～6.11 为主，额外增加了自定义校验描述符、ToolProxy、可调用工具对象以及属性查找实验。这些都是教学用的简化示例，并非对 StablePay 或 EviEpoch 当前仓库实现的断言。  

### 第 1.5 讲 · 最终费曼考核

总分 100 分，共六题。本轮完成后，将正式结束第一章，并给出五讲最终成绩、薄弱点总结和面试速查清单。  

#### Q1 · property 与描述符（20 分）

什么是 @property？为什么读取和赋值一个 property 属性时能够执行函数？什么是描述符协议？__get__()、__set__()、__delete__() 分别负责什么？  

为什么在 property 的 getter 中写 return self.amount 可能引发无限递归？  

#### Q2 · 数据描述符与属性查找（20 分）

解释 Data Descriptor 与 Non-data Descriptor 的区别，并写出普通实例属性读取时的完整优先级。  

预测下面三个 print() 的输出，并解释原因。  

```python
class Agent:
    model = "class model"

    @property
    def name(self):
        return "property name"

    def run(self):
        return "method run"

a = Agent()

a.__dict__["model"] = "instance model"
a.__dict__["name"] = "instance name"
a.__dict__["run"] = "instance run"

print(a.model)
print(a.name)
print(a.run)
```

为什么即使没有定义 setter，只读 property 仍然不会被实例字典中的同名属性遮蔽？  

#### Q3 · 属性访问拦截（15 分）

__getattribute__() 和 __getattr__() 有什么区别？分别在什么时候触发？  

如果在自定义 __getattribute__() 内部直接访问 self.name，为什么可能产生无限递归？如何解决？  

结合 Agent ToolProxy 说明 __getattr__() 可以如何实现普通属性访问的转发。  

#### Q4 · 特殊方法与对象协议（15 分）

__str__() 和 __repr__() 有什么区别？__call__() 有什么作用？  

预测下面代码的行为：  

```python
class Agent:
    pass

a = Agent()

a.__len__ = lambda: 10

print(a.__len__())
print(len(a))
```

为什么两个调用结果不同？应该如何正确实现 len(a)？  

#### Q5 · slots 与内存优化（15 分）

__slots__ 为什么能够减少大量 Python 实例的内存占用？它与实例的 __dict__ 有什么关系？  

使用 __slots__ 是否意味着实例不可变、属性类型受到检查？如果父类已经拥有实例字典，子类声明 slots 能否消除这个字典？  

#### Q6 · 名称改写（15 分）

解释 _name、__name 和 __name__ 的区别。  

预测以下代码的输出：  

```python
class A:
    def __init__(self):
        self.__x = 10

    def get_a(self):
        return self.__x

class B(A):
    def __init__(self):
        super().__init__()
        self.__x = 20

    def get_b(self):
        return self.__x

b = B()

print(b.get_a())
print(b.get_b())
print(b.__dict__)
```

为什么父类的 __x 没有被子类覆盖？Name Mangling 是不是真正的私有访问权限控制？  

### 第 1.5 讲 · 统一费曼答题卡

六道题 · 满分 100 · 第一章最终讲  
提交答案 · 结束第一章并进入第二章  
接下来的学习路线  

01  

函数、迭代器与面向对象  

5 讲
最终讲已讲解，等待考核  

02  

异常处理与工程实践  

3 讲
异常传播、上下文管理、模块、Pydantic  

03  

多线程、多进程与 GIL  

3 讲
正式进入核心重点  

04  

asyncio 异步编程  

4 讲
协程、事件循环、Task、Future、超时与取消  

05  

内存管理与垃圾回收  

3 讲
引用计数、循环引用、GC、内存泄漏  

06  

CPython 执行原理与性能优化  

2 讲
字节码、执行帧、解释器与性能分析  

考虑到你真正想深入学习的是第三章之后的内容，而目前第一章的掌握情况已经很好，第二章我们继续保持原定的三讲，不再额外扩张基础知识的学习篇幅。把异常处理、资源管理与工程实践掌握之后，就集中攻关 GIL 和 asyncio。  

---

**你说：**  
这是我的 Python 第一章最终讲第1.5讲费曼答案。请按后端初学者标准逐题严格评分，总分100，区分概念错误、知识遗漏和表达问题。Q1 property与描述符20分，Q2数据描述符与属性查找20分，Q3属性访问拦截15分，Q4特殊方法与对象协议15分，Q5 slots与内存优化15分，Q6名称改写15分。重点核对代码输出、属性查找优先级和描述符机制。无论是否通过都不补考。结合前四讲99、100、97、98分，给出第一章最终平均成绩、薄弱点和面试快速复习清单，正式结束第一章。随后直接进入第二章第一讲：异常处理（原PDF 7.1～7.5），先讲基础概念、代码和业务实例，再出不超纲的费曼考核。以后只提供一个统一答案输入框，不要每题一个。

我的回答：  
@property 是 Python 内置的一个装饰器，它允许将类中的方法伪装成普通属性来访问，从而在不破坏调用方简洁的属性读写语法的前提下，让类内部具备校验、拦截或动态计算数据的能力。之所以读取和赋值一个 property 属性时能够执行函数，是因为 @property 在底层把方法封装成了一个遵循描述符协议的 property 对象挂载在类上。所谓描述符协议，是指只要一个对象实现了 __get__(self, instance, owner)、__set__(self, instance, value) 或 __delete__(self, instance) 中的任意一个特殊方法，当它作为类属性存在时就能接管该类实例的属性访问控制权：其中 __get__() 负责拦截属性读取，__set__() 负责拦截属性赋值，__delete__() 负责拦截 del 删除属性操作。如果在 amount 的 getter 方法内部直接写 return self.amount，Python 在求值 self.amount 时会再次沿着属性查找链命中类上的 amount 描述符，从而重新触发 getter 函数本身，如此反复循环调用直至调用栈溢出并抛出 RecursionError，因此实际数据必须存放在另一个不同名的内部字段（如 self._amount）中  
描述符分为两大类：实现了 __set__() 或 __delete__() 方法的称为数据描述符（Data Descriptor），典型代表有 property 和 __slots__ 槽位；仅实现了 __get__() 而没有实现前两者的称为非数据描述符（Non-data Descriptor），典型代表有普通方法、类方法和静态方法。普通实例属性读取的完整优先级顺序为：沿类 MRO 找到的数据描述符最高，其次是实例自身的 __dict__ 字典，接着是非数据描述符或普通类属性，如果前面都未找到则触发兜底的 __getattr__()，仍无结果时抛出 AttributeError。针对题目代码，三个 print 的输出依次为 instance model、property name 和 instance run：因为 model 是普通类属性、run 是普通方法（非数据描述符），两者的优先级都低于实例字典，因此都被 a.__dict__ 中的同名键值对遮蔽了；而 name 是 @property 修饰的数据描述符，优先级高于实例字典，所以即便 a.__dict__ 中强行写入了 "name"，读取 a.name 依然会优先触发描述符并返回 "property name"。即使没有定义 setter，只读的 property 依然不会被实例字典遮蔽，是因为 property 类本身在底层始终实现了 __set__() 方法（只是在未配置 setter 时调用它会直接抛出 AttributeError），因此它依然属于数据描述符，在查找优先级上稳稳压过实例 __dict__  
触发时机不同：__getattribute__() 是每次读取实例普通属性时的无条件总入口，无论该属性是否真实存在都会先经过它；而 __getattr__() 则是默认查找失败后的补救机制，只有当 __getattribute__() 找不到目标属性并抛出 AttributeError 时才会被触发。如果在自定义的 __getattribute__(self, name) 内部直接访问 self.name，相当于在属性访问入口内部又发起了一次普通属性读取，会立刻重新进入 __getattribute__() 本身，从而造成无限递归并抛出 RecursionError；要解决这个问题，必须在内部通过 object.__getattribute__(self, name) 或 super().__getattribute__(name) 来调用基类的默认查找逻辑，绕开当前类的拦截。在 Agent 的 ToolProxy 代理对象设计中，只需在初始化时将真实工具对象保存在 self._tool 中，并定义 def __getattr__(self, name): return getattr(self._tool, name)：当外部访问代理对象自身并不存在的普通属性或方法（如 proxy.search）时，默认查找失败后便会落入 __getattr__()，从而顺畅地将请求转发给内部的真实工具对象  
都用于返回对象的字符串表示，但定位不同：__str__() 面向终端用户和业务展示，注重可读性（被 str() 和 print() 优先调用）；而 __repr__() 面向开发者和调试器，注重精确无歧义的对象描述（在未定义 __str__ 时也会作为后备表示）。__call__() 则实现了可调用对象协议，让类的实例可以像普通函数一样通过 obj(...) 语法直接被调用，非常适合用来实现带有内部配置、缓存或调用计数状态的复杂工具对象。对于题目代码，print(a.__len__()) 会正常打印出 10，而 print(len(a)) 则会抛出 TypeError 异常。两者结果不同的原因在于：a.__len__() 走的是普通实例属性查找流程，能够顺利从 a.__dict__ 中取出绑定的匿名函数并执行；但 len(a) 属于 Python 内置操作对特殊方法的隐式查找，出于性能与协议规范，CPython 会直接绕过实例的 __dict__ 而去对象所属的类型（即 Agent 类及其 MRO）上查找 __len__。要正确支持 len(a)，必须将 def __len__(self): return 10 直接定义在 Agent 类体中，而不是动态挂载到实例上  
普通 Python 实例默认使用一个动态哈希表字典（__dict__）来存储属性，虽然可以随时动态增删属性，但每个字典对象本身会带来较大的内存开销；而声明 __slots__ 后，Python 会在类定义阶段为列出的属性在实例内存布局中分配固定偏移量的槽位来存放对象引用，从而免除了为每个实例单独分配 __dict__ 字典的开销，因此在需要创建百万级同构小对象（如记忆记录或图节点）时能显著减少总内存占用。需要注意的是，使用 __slots__ 既不代表实例变成不可变对象（已声明槽位的属性依然可以被随时重新赋值修改），也不提供任何数据类型校验（槽位中仍可存入任意类型的对象）。此外，如果父类已经拥有 __dict__（即父类没有使用 __slots__），那么子类即使声明了 __slots__ 也无法消除从父类继承而来的实例字典，子类实例依然会携带 __dict__；只有当整条继承链上的祖先类（直至 object）都没有实例字典时，子类的 __slots__ 才能真正省去 __dict__  
单下划线前缀 _name 只是一种约定俗成的内部成员提示，告诉外部调用方不要随意依赖它（同时影响模块级 from mod import * 的默认导入），但在语法上完全允许外部直接访问；双下划线前缀 __name（且不以双下划线结尾）在类定义中会触发 Name Mangling（名称改写），解释器会自动将其改写为 _类名__name；而前后双下划线 __name__（Dunder Name）则是 Python 留给内置协议和特殊方法的专用命名形式，不会触发名称改写，也不应由开发者随意自创。对于题目代码，三个 print 的输出依次为 10、20 和 {'_A__x': 10, '_B__x': 20}。父类 A 的 __x 之所以没有被子类 B 覆盖，是因为编译器在编译两个类时分别将各自代码里的 __x 改写成了 _A__x 和 _B__x，它们在同一个实例 b 的底层 __dict__ 中对应两个完全不同的键，互不干扰。这也说明 Name Mangling 并不是像 Java private 那样的真正私有访问权限控制，它的核心目的是防止继承体系中的内部属性意外重名冲突，外部代码依然可以通过 b._A__x 直接读取或修改该属性你  
**ChatGPT 说：**  
### Python 第一章 · 第 1.5 讲费曼批改
最终成绩 · 描述符与 Python 对象模型  
95  

/ 100 分  

通过  

所有代码输出预测正确，描述符、属性访问拦截、特殊方法和名称改写的核心机制均已掌握。扣分集中在属性查找的精确顺序，以及部分机制的适用条件。  

### 一、逐题严格评分

题目  

满分  

得分  

扣分原因  

Q1 property 与描述符  

20  

19  

表达过于绝对  

Q2 数据描述符与属性查找  

20  

18  

查找顺序存在边界遗漏  

Q3 属性访问拦截  

15  

15  

正确  

Q4 特殊方法与对象协议  

15  

14  

函数绑定与定义位置不够严谨  

Q5 slots 与内存优化  

15  

14  

实例字典存在条件不够准确  

Q6 名称改写  

15  

15  

正确  

合计  

100  

95  

通过  

#### Q1 · property 与描述符：19/20

你准确解释了 property 的本质、三个描述符方法以及 getter 发生递归的原因。  

表达问题（-1）： 实际数据不一定必须存放在另一个内部字段中。  

例如：  

```python
class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    @property
    def area(self):
        return self.width * self.height
```

这里根本不存在用于保存 area 的内部字段，它完全由其他属性动态计算。  

因此，正确的说法是：getter 应避免再次通过相同属性触发自身，可以读取其他字段、动态计算结果，或者通过其他合法方式取得数据。  

#### Q2 · 数据描述符与属性查找：18/20

三个输出全部正确：  

```text
instance model
property name
instance run
```

只读 property 为什么仍然属于数据描述符，你也解释得完全正确。  

但完整属性查找过程有两个细节需要纠正。  

知识遗漏（-1）：必须先沿 MRO 找到第一个同名类属性，再判断其描述符类型。  

不是先搜索所有父类中的数据描述符，再考虑其他类型的属性。  

看下面这个例子：  

```python
class Parent:
    @property
    def name(self):
        return "parent property"

class Child(Parent):
    name = "child attribute"

c = Child()
c.__dict__["name"] = "instance attribute"

print(c.name)
```

结果是：  

```text
instance attribute
```

虽然 Parent 中存在数据描述符，但 Python 沿 MRO 首先找到的是 Child 中的普通类属性，所以 Parent 的 property 不再参与本次查找。  

第一阶段：沿 MRO 查找第一个同名类属性  

Child  

普通类属性  

找到，停止  

Parent  

数据描述符  

不再查找  

object  

不再查找  

第二阶段：判断实例属性的读取优先级  

实例字典  

instance attribute  

优先于  

普通类属性  

child attribute  

知识遗漏（-1）：属性读取时优先于实例字典的是具备 __get__() 的数据描述符。  

仅实现 __set__() 的数据描述符，不能提供读取行为，因此不能不加条件地认为它一定优先控制读取。  

这两点在原 PDF 的属性查找机制中都有涉及。对于普通面试，你原来的回答已经基本够用；但既然本讲专门学习描述符，就应当严格区分。  

#### Q3 · 属性访问拦截：15/15

完全正确。  

你准确解释了 __getattribute__()、__getattr__() 的触发时机、递归问题和 ToolProxy 的代理机制。  

再补充两个边界，不扣分：  

property 的 getter 如果抛出 AttributeError，也可能触发 __getattr__()。  

直接调用 object.__getattribute__(obj, name) 时，不会自动触发外层的 __getattr__() 补救机制。  

#### Q4 · 特殊方法与对象协议：14/15

代码输出正确，特殊方法查找机制也正确。  

表达问题（-1）： 这里从实例字典取出的 lambda 并不是自动绑定了实例的 Bound Method，而只是一个普通函数对象。  

```python
a.__len__ = lambda: 10
```

普通函数直接存放在实例字典中时，不会像存放在类上的函数那样自动完成方法绑定。  

另外，实现 len(a) 也不一定必须在原始类体中定义方法，可以动态给类添加方法：  

```python
class Agent:
    pass

a = Agent()

Agent.__len__ = lambda self: 10

print(len(a))  # 10
```

重点不是静态定义还是动态定义，而是特殊方法必须能够从对象所属的类型上找到。  

#### Q5 · slots 与内存优化：14/15

你正确理解了固定槽位、对象引用、内存开销、可变性以及类型检查。  

表达问题（-1）： “父类拥有实例字典”等同于“父类没有使用 slots”，这个判断并不严格。  

例如：  

```python
class Parent:
    __slots__ = ("x", "__dict__")

class Child(Parent):
    __slots__ = ("y",)

c = Child()
c.extra = 100

print(c.__dict__)
# {'extra': 100}
```

Parent 明明使用了 slots，但也显式保留了实例字典。  

此外，子类自身也可以通过声明 __dict__ 恢复动态属性能力。  

所以应当根据实际的对象布局判断，而不是仅仅判断有没有使用 __slots__。  

#### Q6 · 名称改写：15/15

全部正确，包括名称改写规则、三个输出，以及 Name Mangling 的设计目的。  

```text
10
20
{'_A__x': 10, '_B__x': 20}
```

你没有将双下划线误认为真正的私有权限控制，无扣分项。  

## 第一章结课总结
第一章最终成绩  
97.8  

/ 100  

五讲累计 489 / 500 分  

### 1.1 函数与作用域

99/100  

### 1.2 闭包、lambda 与装饰器

100/100  

### 1.3 迭代器与生成器

97/100  

### 1.4 面向对象与 MRO

98/100  

### 1.5 描述符与对象模型

95/100  

教材覆盖范围  

原 PDF 4～6 部分  

教材面试知识点  

### 30 个

### 一、你的主要薄弱点

从五讲累计扣分情况来看，你目前的问题并不是记不住概念，而是容易把一种常见情况描述为 Python 必然提供的保证。  

薄弱点  

曾经出现的误区  

正确理解  

对象创建  

__new__ 必须创建新对象  

也可以返回已有对象或其他类型  

对象生命周期  

函数结束意味着状态被销毁  

对象可能仍被其他引用持有  

内存管理  

生成器每次只保存一个对象  

取决于执行状态、缓冲区和上下游引用  

迭代协议  

Iterable 就是容器  

生成器、文件对象也是 Iterable  

属性查找  

所有数据描述符都优先  

先沿 MRO 确定第一个同名类属性  

方法绑定  

函数作为属性就会绑定 self  

放在实例字典中的普通函数不会自动绑定  

对象布局  

使用 slots 就不存在字典  

还要考虑继承和显式声明  

这些问题将在第三章 GIL、第五章内存管理和第六章 CPython 执行原理中反复出现。  

尤其需要形成三个层次的思维习惯：  

第一层：Python 语言语义  

语言规范保证了什么行为？  

第二层：CPython 实现机制  

解释器通过什么数据结构和执行过程实现这些行为？  

第三层：实际业务表现  

在特定版本、负载、并发环境下，实际运行会发生什么？  

不要把第三层观察到的行为误认为第一层的语言保证。  

### 二、第一章面试前快速复习清单

下面这份清单可以留到正式面试前，用大约 20～30 分钟快速进行一轮口头回忆。  

第一章 · 面试自查  

0/25  

函数与作用域  

函数对象与调用结果  
args/kwargs 的收集与展开  
可变默认参数与对象共享  
LEGB 与 UnboundLocalError  
global 与 nonlocal  

闭包与装饰器  

闭包、cell 与自由变量  
lambda 延迟绑定及修复  
装饰器的定义与调用阶段  
参数化装饰器与叠加顺序  
functools.wraps  

迭代器与生成器  

Iterable、Iterator 与迭代协议  
for 循环与 StopIteration  
yield 与 return、send  
yield from 与生成器耗尽  
惰性计算与内存开销  

面向对象  

self 与 Bound Method  
__new__ 与 __init__  
类属性与实例属性  
三种方法与鸭子类型  
MRO、C3 与 super  

Python 对象模型  

property 与描述符协议  
数据描述符与属性查找顺序  
__getattribute__ 与 __getattr__  
特殊方法及隐式查找  
__slots__ 与 Name Mangling  
重置复习清单  

至此，正式结束 Python 第一章，不补考、不额外增加课程。  

从书面回答来看，你对这些基础知识的理解已经明显超过单纯背诵八股的程度。不过书面答题成绩并不完全等同于现场口述和独立手写代码能力，后面面试前可以再进行限时模拟。目前没有必要继续在第一章投入大量时间。
