---
schema: bubblevan/v1
id: blog-20261227-rust-minecraft-first-principles
content_kind: blog
title: "Rust 真有那么神吗？从两篇 Minecraft 重写骂战出发，讲透语言对比、第一性原理与 JNI/Mixin"
date: 2026-12-27
updated: 2026-12-27
status: draft
visibility: public
summary: "从 cubk 批评 CoreSwap 和 Horizon 的两篇文章出发，把 Go、Python、JS、C、C++、Java 放进同一个坐标系对比，从 CPU 与内存的第一性原理推导 Rust 的三根支柱，再用本地 JNI 与 Go race 实验和官方源码文档拆解这场骂战里的技术细节。"
topics: [Rust, Go, Java, 编程语言, Minecraft, JNI]
projects: []
aliases: []
authors: [bubblevan]
tags: [Rust, 编程语言, Java, Go, Minecraft]
---

2026 年 11 月底到 12 月初，Minecraft 中文社区有两篇火药味很浓的文章传得很广。作者叫 `cubk`，他自己主页的介绍是计算机科学专业学生，主要方向是 Java 反混淆与逆向工程，平时用 Java、JavaScript、C/C++、TypeScript。第一篇开火文是 11 月 26 日的[《别他妈使用 Rust 重写 Minecraft 的东西了》](https://cubk.cn/articles/stop-rewriting-minecraft-stuff-with-llm)（副标题《评价 Core Swap 和 Horizon 两款屎》），第二篇是 12 月 6 日回怼评论区网友的[《回应关于 Rust 性能的评论》](https://cubk.cn/articles/respond-rust-related-comment)。

我把两篇正文都通读了一遍（第一篇同时参考了作者授权 CC BY 4.0 转载的[全文镜像](https://blog.hcha.site/?p=548)核对原文段落）。我先交代自己的技术底子，方便后面解释时对齐深度：我平时写 Go 和 Python 比较多，C++ 只知道名字、说不准它比 C 好在哪，Java 知道是 Minecraft 的语言，但说不清它和 Go 各自适合什么；JNI、Mixin、OpenGL/Vulkan 这些词都见过，真让我拆开讲就卡壳了。

这篇笔记就是按我的疑问顺序写的：先把两门骂战文章说了什么交代清楚，再把常见编程语言放回同一个坐标系对齐，然后从"代码在 CPU 上怎么跑"出发推导 Rust 到底在干什么，最后回到这两篇文章里 CoreSwap 和 Horizon 的具体争议逐条查证。文中区分三类信息：我从官方仓库和原文查到的事实、我在本机实际跑出来的实验结果，以及还没有条件核实的推断。

## 一、先读懂这两篇文章：作者到底在骂什么

### 1.1 黑话先翻译，不然第一段就像听密码

第一篇开头是一段典型的贴吧式抽象修辞：

> 在公园 2026 年，由于狗屁通 6，无损音频 5.5 之类的高端溜溜梅释放，当个创世神社区里突然爆发了一场烈度堪比大炼钢的别样的 Native 重写大战……

原文里的词都带了超链接，对照链接就明白他在调侃什么：

- "狗屁通 6"：谐音 GPT，链接指向 OpenAI 的 GPT-6 Astra 页面。
- "无损音频 5.5"：链接指向 Anthropic 的 Claude Opus 5.5。Opus 本身是一种开源音频编码格式，所以作者把模型名里的 `Opus` 拆出来翻译成"无损音频"。
- "溜溜梅"：一种零食品牌，拼音首字母缩写正好是 `LLM`，指大语言模型。
- "当个创世神"：这里指 Minecraft（MC）玩家社区。"大炼钢"和"公园 2026 年"是在模仿历史宣传口号与纪年口吻，用来嘲讽社区像赶运动一样扎堆搞重写。

他点名的两个靶子是 **CoreSwap** 和 **Horizon**，但这两个项目的做法差别很大：CoreSwap 是一个装进原版 Java 版 MC 里的 Mod，把区块地形生成的一部分交给原生代码算；Horizon 则是用 Rust 从零重写整个 Minecraft 客户端和服务端。把这两个项目放在一起骂，也是这篇文章后来引发争议的原因之一。

### 1.2 第一篇文章（11 月 26 日）的三板斧

剔除脏话之后，第一篇文章的主体只有三节，每节的核心主张可以概括成下面几句话：

1. **"为什么要重写"：换语言不等于性能飞跃。** 作者先拿网上流传的一张"编程语言性能天梯图"开涮，图里同为原生语言的 C 居然比 Fortran 还慢。他原话猜原因是写 benchmark 的 C 代码"不利好优化"，但随后他自己加了修订注记：这段类比 JIT 和 AOT 的例子有错误（鸣谢 tuxzz 指正），并补充链接说明 Fortran 是因为测试时少处理了一批字符才跑赢。接着他给出正片观点：Java 跑在 JVM 上，热点代码经过 JIT 编译后同样变成机器码，虚拟机做运行时统计（Profiling）很方便；MC 的负载大部分是"小而碎"的操作，JIT 在这类场景有优势。全文核心论点一句话："能力（capabilities）是 Minecraft 唯一使用 Native 的理由"，例如 LWJGL、OpenAL 需要调用 Java 运行时本身不提供的声音、图形底层库。
2. **"Core Swap 是他妈什么"：喷营销、拉踩和工程实现。** 他先贴了 CoreSwap 在 B 站宣传视频的简介截图文字："把 Minecraft 区块生成用 C++ 重写，逐位一致 + 10-20 倍性能"，以及 README 里的宣传语"我们把 'Java' 从 Minecraft Java 版里掏了出来"。接着他引用 CoreSwap README 里拉踩其他方案的表格：说 Paper"还是 Java，治标不治本"，说 Cuberite（C++ 重写服务端）性能好但"MOD 生态全灭"，说换基岩版会丢生态又有版本漂移。作者认为 Paper 等社区优化项目是多年迭代的成果，用一句"治标不治本"踩掉它们属于蹭流量炒作。
   到了代码部分，他贴了一棵恶搞的目录树，目录名全是机翻腔，比如"抓哇-核心"，又批评源码里混着不少 JSON 文件，连世界高度和 `blocks.json` 都往 JSON 里写，形容这是"传话太监"，认为一次 JNI 函数调用就能传清的东西非要落盘。他重点喷的另一条是热路径上有"3–10 MB 量级的 `int[][]` 数据交换"，形容像货物反复"过海关"。他还提到有 AI 为了冒烟测试生成的粗糙代码，并用一个小节"你在生成三小"质疑它生成地形的速度和画面质量。
3. **"降临派的旷世神作 Horizon"：核心质疑是测试场景和 Mod 生态。** 作者写了一句判断："在实际场景上，Horizon 打不过 Sodium"（Sodium 是 Java 版著名的渲染优化 Mod）。接着他写测试场景是"在天坑乱斗里挂机"（MC 里一种在坑洞里对打的 PvP 玩法，原地挂机帧率没什么参考性），而真正能检验客户端的大型整合包场景没法测，因为 Rust 版抛弃了 Mod 和整合包生态。文章末尾收在："行了各位别浪费 Token 了，洗洗睡吧，用另一种语言重写 Minecraft 的任何东西都无法带来质的飞跃。"

### 1.3 第二篇回应文（12 月 6 日）：和评论区吵出了哪些新信息

第一篇文章评论区里有人拿 Rust 性能吹捧 Horizon、顺带踩 Java（比如"Java 是虚拟机语言就是狗屎""明月庄主真机测试帧率是你的两倍""启动连进度条都看不见"）。cubk 在回应文里逐条回复，补充了第一篇文章没写明的几个论点：

- **明月庄主的帧率测试没控制图形后端：** 作者指出那条视频里原版 MC 用的是 OpenGL 图形接口，Horizon 默认用的是 Vulkan 图形接口，两边的渲染底层不一样，不能直接把帧率差归因于 Rust。
- **他承认启动快是 Rust 版一个明显的长处：** 原文写"这是唯一一个 Rust 版相对 Java 版的优势就是加载过程很快"，但他认为这主要是 Mojang 原版加载代码写得不够优化，Java 版花时间也能优化到一秒量级。
- **他认为"兼容少量模组"的说法混淆了 Mod 类型：** 评论者说 Horizon 能装一些 Mod 证明生态在建立，cubk 回复说商店里那些能用的模组是 Horizon 团队自己移植的 Rust 模组，名字和图标跟原模组一样，但里面跑的并不是原版 Java 模组代码。评论者反驳"总能兼容 Java 模组，罗马不是一天建成的"，cubk 给出的技术理由是：**90% 以上的 Mod 使用 Mixin 注入字节码 patch 游戏**，Rust 版没有这套字节码体系，除非去 1:1 模拟原版指令再拿 `asmjit` 去改机器码，否则接不住，而且游戏一更新就会失效。
- **一个关于"内存安全"的有争议说法：** 原文写"内存安全指的是有一个包装（Wrap）过的生命周期系统……照你这么说 AutoCloseable 是不是更智能，更文明，本质上和 try-with-resources 是一样的"。这句话把 Java 的资源关闭接口和 Rust 的内存安全画上了等号，后面第四章我会用代码说明这个说法为什么不准确。
- **他的自我定位：** 他强调自己不是 Oracle 或 OpenJDK 的员工，"我又不是只会写 Java"，写 C++ 也不代表 C++ 项目就对；他看不起的是"自己不会，拿个 AI 生成一堆代码，看见 AI 吹得天花乱坠就觉得自己 Vibe 出来的东西很厉害"的做法。

补充一个核查细节：这篇回应文末尾附了一个链接叫《向一名 Rust 粉丝道歉》，cubk 主页 12 月 20 日的文章列表里也确实有同名文章，但我在 12 月 27 日访问它链接指向的 `https://cubk.cn/articles/apologize-to-rust-fans` 时返回了 **HTTP 404**。所以我只记录它存在过这个线索。

读这两篇文章的门槛在于：粗口和梗占了一半篇幅，另一半又默认读者懂 JVM、JNI、Mixin、OpenGL 和区块生成。下面先把语言本身讲清楚，再回来检验他这些话有几分成色。

## 二、先把坐标系摆平：静态/动态、编译/解释、GC/手动内存是三件事

讨论语言时，很多人把三个互不相同的维度揉成一句"某某语言快/慢"。先拆成三根独立的轴，后面所有的语言对比都往这三根轴上落：

| 维度 | 选项 A | 选项 B | 例子与说明 |
| --- | --- | --- | --- |
| **类型什么时候查** | 静态类型：编译时检查变量类型是否匹配 | 动态类型：运行到那一行才知道值是什么类型 | Go、Java、C、C++、Rust 是静态类型；Python、JS 是动态类型。TypeScript 是给 JS 加了编译期静态类型检查，编译后类型标注会被擦掉，运行时跑的仍是 JS。 |
| **机器码什么时候生成** | AOT（Ahead-Of-Time，提前编译）：运行前就把源码编译成 CPU 机器指令 | 解释 / 字节码 + 虚拟机：先转成中间格式，交给解释器或虚拟机边跑边执行 | C、C++、Go、Rust 默认 AOT 成原生可执行文件；Java 由 `javac` 编成 `.class` 字节码，Python 编成 `.pyc` 字节码交给 CPython 解释器。 |
| **JIT 在哪一层** | 纯 AOT 编译，运行期基本不再编译代码（PGO 除外） | JIT（Just-In-Time，即时编译）：程序运行过程中把热点代码现场编译成机器码 | Java HotSpot JVM 和 Chrome V8（跑 JS）都用多层 JIT。注意：**JIT 生成的也是机器码**，所以"Java 是解释执行所以永远跑不过 Native 编译"这句话本身就不成立。 |

还有一个决定运行时开销和编程手感的维度——**内存由谁回收**：

- **手动管理：** 程序员显式调用 `malloc`/`free` 或 `new`/`delete`（C，以及传统写法下的 C++）。没有后台回收线程，但忘了释放或提前释放都会出事。
- **GC（Garbage Collection，垃圾回收器）自动回收：** Java、Go、Python、JS 都有 GC。运行时跟踪哪些对象还被引用着，把没人引用的内存收回来。程序员轻松了，代价是多了一套后台机制与运行时开销。
- **所有权 + RAII 自动析构（无 GC）：** Rust 的做法（C++ 的 `unique_ptr` 路线思路相近）。编译期确定每个值归谁管、活到哪里，离开作用域立刻自动释放内存，不需要后台 GC 线程去扫描堆。

理解了这三根轴，就不会再问"Rust 是编译型语言，Java 是虚拟机语言，所以谁赢"这种混维度的问题。

## 三、把我听过或用过的语言逐个对齐

这一章专门回答我自己原来答不上来的几个问题：C++ 比 C 强在哪、"新时代 C++"是什么、Java 跟 Go 比谁适合什么、Python 背着 GIL 为什么能统治科研、JS 一门脚本语言凭什么霸占前端。

### 3.1 C：一份极简又危险的硬件契约

C 语言 1970 年代为 Unix 而生，它跟硬件之间的契约非常直白：你写的结构体、数组、指针，基本一一对应到内存里的字节块和地址。

```c
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    // 在堆上申请 4 个 int 的空间（16 字节），malloc 不帮你初始化内容
    int *arr = (int *)malloc(4 * sizeof(int));
    if (arr == NULL) return 1;

    arr[0] = 42;
    // 危险点 1：越界。arr[4] 不在申请的 16 字节里，编译器照样让你编过
    arr[4] = 99;

    free(arr);
    // 危险点 2：悬垂指针。arr 里的地址数值还在，但指向的内存已经还给系统了
    printf("%d\n", arr[0]);
    // 危险点 3：如果忘了写上面的 free，这块堆内存就泄漏了
    return 0;
}
```

C 的长处是**没有任何语言强加的运行时黑盒**：编译器直接把代码变成机器指令，结构体字段怎么排布、一个指针几个字节都能算清楚；C 的动态库导出格式（C ABI）成了所有操作系统和语言之间互通的"普通话"——Java 的 JNI、Python 的 C 扩展、Go 的 cgo，底层都靠这套 C 接口跟系统库对话。它的短板也很直白：上面三种错误（越界写、释放后再用、内存泄漏）在编译时全都不会报错，只能靠程序员自律或额外工具去抓。

### 3.2 C++ 比 C 好在哪？以及"新时代 C++"到底指什么

原来别人跟我说"C++ 是 C 的超集、面向对象更强"，我听完还是不知道写代码时到底省了什么劲。看一个具体场景就清楚了：动态维护一组数字。

**在 C 里，你要自己管容量、扩容、内存释放和拷贝：**

```c
int *push_c(int *arr, size_t *len, size_t *cap, int val) {
    if (*len == *cap) {
        size_t new_cap = (*cap == 0) ? 8 : (*cap) * 2;
        int *tmp = (int *)realloc(arr, new_cap * sizeof(int));
        if (tmp == NULL) return arr; // 错误处理得自己安排
        arr = tmp;
        *cap = new_cap;
    }
    arr[*len] = val;
    (*len)++;
    return arr;
}
// 用完必须记得 free(arr)，谁申请谁释放的责任全靠约定
```

**在 C++ 里，同样的事标准库已经写好了：**

```cpp
#include <vector>
#include <string>
#include <memory>

int main() {
    std::vector<int> nums;
    nums.push_back(42);              // 容量不够自动扩容，不需要手写 realloc
    std::string name = "bubblevan";
    name += "_rust";                 // 字符串长度、结尾符由类内部维护

    {                                // 一个普通的代码块
        auto p = std::make_unique<std::vector<int>>(std::vector<int>{1, 2, 3});
        // p 独占这块数据；离开这个大括号时，p 的析构函数自动运行，释放 vector 和堆内存
    }
    // 这里不需要写 delete p; p 已经把内存还了
    return 0;
}
```

拆开看，C++ 比 C 多出来的核心能力主要是这五件事：

1. **类和对象封装：** 可以把数据（成员变量）和操作它的方法（成员函数）打包在一起，用 `private`/`public` 规定哪些内部字段外部不能随便改。C 里只能靠 `struct` 加一堆外部函数手工模拟。
2. **构造与析构函数（RAII）：** 对象创建时自动跑构造函数（申请资源、初始化状态），离开作用域时自动跑析构函数（释放资源）。这条机制不仅管内存，也能管文件句柄、网络套接字、互斥锁——C 里每次提前 `return` 都要小心漏掉某一个 `free` 或 `fclose`。
3. **模板（Template）泛型：** 写一次 `std::vector<T>`，`T` 换成 `int`、`double` 或自定义结构体都能生成对应的强类型代码。C 想做通用容器只能用 `void *` 把类型信息抹掉，用的时候再强转回来，一旦转错类型编译器也不提醒。
4. **运算符重载、引用、函数重载：** 自定义的向量类型可以直接写 `v1 + v2`；函数参数写 `&` 就是传引用（不用像 C 那样手动传指针再写 `*p` 解引用），同一个函数名还能对不同参数类型各写一份实现。
5. **现代 C++（Modern C++）的新设施：** C++11（2011 年标准）之后加了移动语义（`std::move`，把对象内部资源"搬"走而不是深拷贝一份）、`std::unique_ptr` 和 `std::shared_ptr` 智能指针、`auto` 类型推导、lambda 匿名函数、范围 `for` 循环、`constexpr` 编译期常量计算、标准库多线程等。

而 Rust 在底层定位上和 C++ 高度重合：都不要求 GC、都强调 RAII、都编译成原生机器码、都追求零成本抽象、都用 LLVM 做编译后端、都能直接调 C 库。

那 Rust 既然这么像 C++，凭什么敢号称能替代一部分现代 C++？关键区别在于**规则的执行者不同**：

| 对比点 | 现代 C++（C++11 及以后） | Rust |
| --- | --- | --- |
| 内存释放自动化 | `unique_ptr`/`shared_ptr` + RAII，靠程序员选用 | 所有权 + `Drop` 内建在语言核心，所有值默认遵守 |
| 引用和裸指针的安全约束 | 写了 `unique_ptr` 仍可随时取出裸指针到处传，编译器不管它什么时候失效 | 引用 `&T` / `&mut T` 的有效期和数量受借用检查器强制约束，违反即拒绝编译 |
| 多线程共享数据 | `std::shared_ptr` 只保证引用计数加减安全，指向的数据两个线程同时改照样产生数据竞争 | `Send` / `Sync` trait 在编译期限制类型能否跨线程转移或共享 |
| 泛型报错体验 | 模板出错常吐出几十上百行编译模板实例栈 | 用 Trait bound 提前声明约束，参数不满足约束时在调用处直接报错 |
| 历史包袱 | 为兼容 40 年 C 代码保留了裸指针运算、隐式转换、宏、`const_cast` 强转、unchecked 拷贝等机制 | 没有 C 兼容包袱；危险底层操作被统一圈进显式标记的 `unsafe` 块里，方便审计 |

C++ 并没有因此过时：Unreal Engine、大型桌面工业软件（Qt 生态）、图形与物理引擎 SDK、高频交易里跑了很多年的低延迟框架，都依赖 C++ 成熟的运行时多态（虚函数）、庞大的第三方 C++ 库和高度自由的内存控制。只是如果你想从 C++ 存量代码切到 Rust，得先接受它的编译期约束比 C++ 严得多。

### 3.3 Java：Minecraft 为什么用它，和 Go 比优劣在哪

**Minecraft 为什么用 Java 写？** 主要是历史起点和后来的生态锁定，不是 2026 年的人重新投票投出来的。2009 年 Markus Persson（Notch）一个人开发早期 MC 时，用 Java 能快速做出跨 Windows/Linux/macOS 运行的 3D 桌面程序，自带垃圾回收器不用操心手动释放，还能方便地接 LWJGL（Java 调 OpenGL 的图形库）。等游戏火了以后，Java 字节码相对容易反编译、类加载和修改方便，反而催生了庞大的 Mod 开发圈（Fabric、Forge 都是直接改 Java 字节码工作的）。今天 Mojang 维护 Java 版，实际上也是在维护这套 Mod 与整合包生态的底座。

**JVM（Java 虚拟机）里到底有什么？** 普通 Java 程序跑起来时，机器里其实跑着一个不小的运行时软件包：类加载器（Class Loader，把 `.class` 文件读进来并链接）、字节码解释器、JIT 即时编译器（HotSpot 里的 C1 和 C2）、垃圾回收器（G1 是常见默认选择，还有追求低停顿的 ZGC 等），以及连接本地 C/C++ 代码的 JNI。JVM 替你干了大量脏活，所以 Java 服务端程序预热之后吞吐很扎实，代价是启动慢、进程内存占用偏大。

**Java 和 Go 正面比较**——这两个都是我写服务端/系统程序会遇到的选项，直接对比更清楚：

| 对比维度 | Java（OpenJDK / HotSpot，JDK 21 为参照） | Go（go1.26 为参照） |
| --- | --- | --- |
| 编译与分发 | `javac` 编成 `.class` 字节码，目标机器要有 JRE/JDK（可用 `jlink` 或 `jpackage` 打包运行时） | 直接 AOT 编成单个原生二进制文件，扔到服务器上就能跑，目标机器不用装运行时 |
| 启动速度 | JVM 初始化、加载几千个核心类、JIT 预热都要时间。MC 原版启动到标题画面在 Horizon 官方测试里要 7.5–7.7 秒 | 原生二进制直接进 `main`，冷启动通常是毫秒级 |
| 峰值吞吐 | JIT 在运行期根据真实热点做激进内联和去虚拟化，长时间跑的服务端吞吐非常强 | AOT 静态编译，性能稳定可预测，但少了运行期根据真实分支信息再优化的机会 |
| 内存与 GC | 都有 GC。Java 对象默认带对象头、引用间接指向堆对象，堆内存占用通常比 Go 大；G1/ZGC 在大堆和低停顿上有很多调优旋钮 | 结构体可按值平铺，GC 停顿目标压得很短，但整体内存占用也取决于分配速率与切片/map 实现 |
| 并发模型 | 传统线程模型是 1:1 映射操作系统线程（较重）；Java 21 正式引入虚拟线程（Virtual Threads）改善高并发 I/O | `go func()` 原生 goroutine，由 Go runtime 做 M:N 调度（多个 goroutine 映射到少量 OS 线程上），初始栈很小，几行代码起上万个并发任务 |
| 类型与接口设计 | 类继承（单继承）+ `implements` 接口，类写在继承树里 | 结构体组合 + 隐式接口：一个类型只要方法签名对上就自动实现某接口，不用写 `implements`（我自己写接收者时踩过的坑记在[这篇 Go 笔记](../2026-12-09-go-method-receiver/)里） |
| 生态主战场 | 企业后端（Spring）、大数据（Kafka、Flink、Spark、Hadoop、Elasticsearch）、Android 应用、Minecraft Mod 宇宙 | 云原生基础设施（Docker、Kubernetes、etcd、Prometheus）、微服务、网络代理与各类 CLI 工具 |

一句话区分 Java 和 Go 的定位：追求成熟企业框架、大数据生态、复杂对象模型或 JVM 插件机制时 Java 底子厚；追求部署简单、启动快、轻量并发和云原生工具链顺手时 Go 更省力。单比"纯算术算得快"，两边在同一个量级，拉不开代差。

### 3.4 Go 的 goroutine 很爽，但 Go 挡不住数据竞争

Go 的并发确实好用：下面这段代码语法上完全合法，普通 `go build` 编译时一声不吭。

```go
package main

import (
	"fmt"
	"sync"
)

func main() {
	var counter int
	var wg sync.WaitGroup
	for i := 0; i < 2; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := 0; j < 1000; j++ {
				counter++ // 两个 goroutine 同时改同一个变量，没有任何锁
			}
		}()
	}
	wg.Wait()
	fmt.Println("counter =", counter)
}
```

我在本机（`go version go1.26.1 windows/amd64`）用 `go run -race race_demo.go` 跑了一次，加了 `-race` 参数打开竞态检测器后，真实输出如下：

```text
==================
WARNING: DATA RACE
Read at 0x00c00010e078 by goroutine 9:
  main.main.func1()
      .../race_demo.go:16 +0x99

Previous write at 0x00c00010e078 by goroutine 8:
  main.main.func1()
      .../race_demo.go:16 +0xab
...
counter = 2000
Found 2 data race(s)
exit status 66
```

（输出里还有一条 `both GOPATH and GOROOT are the same directory` 的警告，那是我本机 Go 环境目录配置问题，跟这段代码的竞态无关。）

这里有两个值得记住的点。第一，`counter++` 看着只有一行，在 CPU 机器指令层面却是**读旧值 → 加 1 → 写回去**三步。两个 goroutine 交错执行时，B 读到的可能是 A 还没写回的旧值，两次加一最后只算了一次。这次打印碰巧是 `2000`，不代表逻辑没出问题，竞态检测器已经报了两处数据竞争并给出非零退出码 `66`。第二，`-race` 是一个**运行期插桩工具**：它能抓出这次测试运行里真实交错发生的那几次读写冲突，但如果某条并发路径测试时没跑到，漏掉的 race 照样会潜伏到生产环境里。Go 编译器本身并不会像 Rust 那样在编译阶段直接拒掉这段无锁代码。

### 3.5 Python：GIL 这么碍事，为什么前沿科研还拿它当主力

GIL（Global Interpreter Lock，全局解释器锁）是 CPython（最常用的 Python 解释器，本身用 C 写成）里的一把大锁。它的作用是保护 CPython 内部管理对象的引用计数器：Python 里每个对象都记着一个"有几个地方指向我"的数字，多线程同时加减这个数字不加锁会算错。CPython 当年图省事的做法是给整个解释器配一把锁——**同一个进程里，同一时刻只允许一个线程真正执行 Python 字节码**。

所以如果你写两个 Python 线程各自纯算斐波那契数列，它们在多核 CPU 上是轮流执行业务代码的，跑起来不会比单线程快，有时还更慢。（Python 3.13 开始提供了可选的实验性 free-threaded 无 GIL 构建，但目前常规发行版默认配置仍带 GIL。）

既然 GIL 卡死了 Python 多线程的纯计算并行，为什么 2026 年最前沿的大模型、深度学习研究几乎清一色是 Python？因为**在这些工作里，Python 只负责下命令，真正干活的代码根本不在 Python 解释器里跑**：

1. **重活在 C/C++ 和 CUDA kernel 里，且调用时会放开 GIL。** 比如 `torch.matmul(A, B)` 这一行，A 和 B 已经是装在连续显存里的大矩阵，PyTorch 底层直接调用 cuBLAS、cuDNN 等 CUDA 库去 GPU 上算。矩阵乘一次就是几十亿次乘加运算，CPU 上的 Python 线程只花几微秒把参数推给 GPU 驱动就完事了，数值算子执行期间底层 C++ 代码会把 GIL 释放掉，不会一直占着它。
2. **GPU 并行本身不吃 CPU 的 GIL 这一套。** GPU 靠成千上万个硬件线程（SIMT 模型）同时跑矩阵乘法和注意力算子。科研计算的瓶颈在 GPU 的浮点算力和显存带宽，Python 线程那点串行开销在毫秒级 GPU 计算面前只是零头。我在[上一篇 GPU 编程笔记](../2026-11-12-aims5702-gpu-programming/)里梳理过 CUDA 线程层级，跟这里的分工是一回事。
3. **I/O 阻塞和多进程能绕开单线程限制。** Python 线程在等待网络响应、读写文件时会释放 GIL，所以多线程爬虫和异步框架照常并发；真要用纯 Python 算 CPU 密集任务，官方做法是 `multiprocessing` 起多个独立进程，每个进程有自己的解释器和 GIL，只是进程之间传数据要序列化拷贝，成本比线程共享内存高。
4. **科研真正缺的是迭代速度。** 前沿论文改一个注意力结构或损失函数，在 Python 里改五行代码、敲回车就能开始跑实验；如果用 C++ 重写，改一次模板代码要编译几分钟，手写内存管理出错还要调段错误，等工具链折腾完，别人已经跑了十几组消融实验。再加上 PyTorch、JAX、HuggingFace、NumPy 的现成生态，Python 在科研圈的统治地位是工程迭代效率赢下来的，跟解释器算力无关。

### 3.6 JavaScript（和 TypeScript）：脚本语言凭什么统治前端

JS 也是动态类型的脚本语言，如果按"脚本语言 = 性能差 = 不登大雅之堂"的直觉，它最不该统治严肃软件开发。它能拿下前端，靠的是历史入口、运行时模型和后来的性能优化三者叠加：

1. **浏览器官方直通车（历史原因占大头）。** 1995 年 Netscape 为了做网页交互，用很短时间设计出了 JavaScript，把它直接内嵌进浏览器，赋予它操作 DOM（Document Object Model，浏览器里代表网页按钮、表单、节点的对象树）的能力。此后二十多年里，它是唯一被所有主流浏览器默认内建、无需装插件就能直接改页面的通用编程语言。早期微软试过在 IE 里支持 VBScript，早已淘汰lol。今天 Rust、C++、Go 虽然也能编译成 WebAssembly（WASM）跑在浏览器里，但要操作按钮、调 fetch 发请求、操作网页样式，基本还得通过 JS 这层桥。
2. **单线程事件循环天然适合界面交互。** 前端程序处理的事情是典型的"事件驱动"：用户点了按钮、输入框敲了字、网络请求回来了、动画到下一帧了。JS 引擎只有一个主调用栈，靠**事件循环（Event Loop）**从任务队列里轮流取出回调执行，耗时网络请求交给浏览器底层网络栈异步处理。这样做对写界面的人非常友好：你操作某个 DOM 节点时，不用担心另一个线程同时把这个节点删掉，因此写普通 UI 代码基本不用加锁。`async/await` 让你按从上到下的顺序写出异步请求逻辑，背后是 Promise 在事件队列里排队回调。
   跟 Go 对比一下更清楚：Go 的 goroutine 是 runtime 抢占式调度的并发执行体，多个 goroutine 可以同时跑在多个 CPU 核上；普通 JS 主线程里的 `async` 函数则是协作式排队，同一时刻只有一段 JS 代码在跑（Web Worker 可以多线程，但默认不共享 DOM）。
3. **JSON 与胶水生态。** JS 的对象字面量写法直接催生了 JSON 数据交换格式，浏览器收发接口数据天然顺路。npm 包仓库又把 UI 组件、构建工具、协议 SDK 全部打通，Node.js 把 V8 引擎搬出浏览器后，同一门语言能写网页、写服务端接口、写桌面应用（Electron/VS Code）和终端工具。
4. **V8 JIT 让它没那么慢，TS 补齐了大型工程短板。** Chrome 的 V8 引擎同样用多层 JIT（解释器 Ignition、各层优化编译器 Sparkplug/Maglev/TurboFan）把高频执行的 JS 函数编译成机器码，普通业务逻辑足够快。纯 JS 动态弱类型在大项目里容易出 `"1" + 1 === "11"` 这类运行时事故，TypeScript 在编译期加上静态类型检查，正好给团队协作和 AI 生成代码加了一道结构校验。我在[讨论 AI 语言生态位的那篇笔记](../2026-06-15-ai-languages/)里也对比过 TS 壳层和 Rust 底座的组合。

### 3.7 七门语言放在一张表里

| 语言 | 类型系统 | 编译/执行方式 | 内存管理 | 并发模型 | 看家本领 | 主要代价 |
| --- | --- | --- | --- | --- | --- | --- |
| C | 静态、弱约束 | AOT 原生机器码 | 手动 `malloc`/`free` | 系统线程（pthread 等） | 极简硬件控制、通用 ABI | 越界、悬垂、泄漏全靠人盯 |
| C++ | 静态、模板强 | AOT 原生机器码 | RAII + 智能指针 + 手动，复杂混合 | 系统线程、异步/协程库 | 性能与控制力上限高、存量工业生态庞大 | 语言规则极其庞杂，隐患仍多 |
| Java | 静态、类继承 | 字节码 + JVM JIT（另有 GraalVM AOT） | GC 自动回收 | 平台线程 + Java 21 虚拟线程 | 企业后端、大数据、MC 插件生态 | 启动慢、内存占用偏大、运行时较重 |
| Go | 静态、隐式接口 | AOT 单二进制 | GC 自动回收 | 原生 goroutine（M:N 调度）+ channel | 轻量并发、部署极简、云原生生态 | 语法抽象能力克制；无锁共享数据照样竞态 |
| Rust | 静态、强类型 Trait | AOT 原生机器码（LLVM） | 所有权 + 借用检查 + RAII，无 GC | 编译期防数据竞争，async 任务需运行时（如 Tokio） | 无 GC 原生性能 + 编译期内存安全 | 学习曲线陡、编译较慢、所有权设计费脑 |
| Python | 动态 | CPython 字节码解释 | GC / 引用计数 | 受 GIL 限制的多线程 + 多进程 + async | 科研胶水层、AI 与数据生态、极速原型 | 纯解释执行慢；纯 Python 多线程算不快 |
| JS / TS | JS 动态；TS 编译期静态 | V8 等引擎解释 + JIT | GC 自动回收 | 单线程事件循环 + async/await（Web Worker 例外） | 浏览器 DOM 与 UI 事件、全栈与 CLI 胶水层 | 弱类型运行时坑多（TS 缓解）；不适合重 CPU 计算 |

## 四、第一性原理：Rust 的三根支柱是怎么被推出来的

这一章从一台计算机真正执行代码的底层过程往上推。理解这条线以后，Rust 那些看着别扭的规则（所有权、借用、生命周期、`Result`）就会变成"为了解决某个具体故障而不得不拧上的螺丝"。

### 4.1 底层起点：CPU 只认识指令、地址和字节

把程序跑起来，剥到最后只剩三样东西：

1. **内存是一排编了号的字节格子。** 每个字节有一个编号，叫内存地址（比如 `0x7ffee100`）。指针、引用、数组地址，底层本质都是把一个地址数值存进某个变量里。字符串 `"mc"` 在内存里就是 `'m'` 和 `'c'` 两个字符编码字节挨着放，外加程序记得它有多长。
2. **数据主要放在两种地方：栈（stack）和堆（heap）。** 栈是跟着函数调用走的：调用函数时在栈上压出一块栈帧（stack frame）放局部变量和返回地址，函数 `return` 时把栈顶指针 `rsp` 往回一减，整块空间立刻作废，速度快得几乎没有成本，但大小和生命周期都得是编译时或当前调用能确定的。堆是一块可以自由申请的大池子，用 `malloc` 或 `Vec` 这类容器申请，大小可以运行时决定，也能比创建它的函数活得久——但堆内存必须由分配器记账找空闲块，用完必须由某人决定归还。
3. **CPU 核有自己的缓存，而且多个核同时读写。** 现代 CPU 一个核内部的指令可能被乱序执行优化，多核各自缓存（L1/L2）里的数据副本还需要靠硬件缓存一致性协议同步。如果没有语言层面的同步约束，两个核同时改同一个内存地址，结果取决于谁先写到哪一步。

只要程序里允许**两个以上的名字或指针指向同一块堆内存**（术语叫"别名"，aliasing），就一定会冒出四类故障：

- **悬垂指针（Use-After-Free）：** 指针 A 和指针 B 都指着堆上一块数据，A 把这块内存 `free` 了，B 不知道，过一会儿还按老地址去读——如果那块内存已经被分给别的数据，读出来的就是乱码；写进去就会悄悄改坏别人的变量。
- **重复释放（Double Free）：** A 和 B 都以为这块内存归自己管，各自 `free` 一次。堆分配器的元数据被搞坏，程序崩溃或被人利用来执行恶意代码。
- **内存泄漏（Leak）：** 没有任何指针记得这块堆内存了，但它一直没被释放，程序的占用内存持续上涨直到耗尽。
- **数据竞争（Data Race）与越界：** 两个线程不加锁地同时读写同一地址（上一节 Go 的 `counter++` 就是）；或者数组下标写超了，踩到相邻内存块。

### 4.2 人类先想出的三条路线：靠人小心、请清洁工 GC、用智能指针自律

**路线 A：C 的思路——语言给你全部权限，安全你自己负责。** C 的编译器不拦你传指针、拷指针，也不拦你在作用域外保存地址。这在性能上非常自由，但上面四种故障全都可能发生。CoreSwap 如果用纯 C 写核心，内存安全同样取决于开发者自己有没有写对，跟是不是 Native 语言没关系。

**路线 B：Java 和 Go 的思路——养一个自动清洁工（GC）。** 既然人记不清楚哪块内存还有谁指着，那就让运行时定期检查：从栈上的局部变量、全局变量这些"根"出发，顺着所有引用把还摸得到的对象标记出来，剩下的没人指就回收。同时禁掉手动指针算术、加上数组越界检查。

这确实消灭了悬垂指针和绝大部分泄漏，但清洁工不是免费的：GC 本身要占 CPU 时间扫描和整理堆内存；堆要留出额外空闲余地给回收器周转（通常堆塞得越满，GC 跑得越频繁）；回收过程中为了让引用关系不变化，应用线程要么短暂停顿（STW, Stop-The-World），要么在每次读写字段时额外执行一小段同步检查代码（读屏障/写屏障）。Go 和 Java 现在的 GC 已经很先进，停顿可以压到亚毫秒级，但"运行时多养一套回收机制 + 内存开销 + 吞吐折损"始终存在。

**路线 C：C++11 之后的自救——RAII + 智能指针，不请清洁工，让每个对象自己管账。** C++ 的思路是：每个对象在构造函数里拿到资源（内存、锁、文件），在析构函数里必须归还资源；`std::unique_ptr<T>` 表示独占所有权（同一时刻只有一个智能指针管这块数据，离开作用域自动释放），`std::shared_ptr<T>` 表示共享所有权（对象旁边放一个引用计数器，多一个指针指着就加一，指针析构就减一，减到零立刻释放内存）。这叫确定性析构：回收时机精确到代码离开哪一行，不需要后台 GC 去扫整张堆。

那 C++ 为什么还是没根除内存事故？看下面这段完全合法的现代 C++：

```cpp
#include <memory>
#include <thread>

int main() {
    auto shared = std::make_shared<int>(0);
    std::thread t1([shared] { for (int i = 0; i < 10000; ++i) (*shared)++; });
    std::thread t2([shared] { for (int i = 0; i < 10000; ++i) (*shared)++; });
    t1.join();
    t2.join();
}
```

这里 `shared_ptr` 的**引用计数器**加减是原子安全的，它确实不会在两个线程间搞丢引用计数导致内存提前释放。但 `*shared` 指向的那个 `int` 没有任何保护：两个线程同时对 `int` 做 `+1`，跟前面 Go 的 `counter++` 一样会丢更新。更麻烦的是，程序员还能从 `shared_ptr` 里取出一个普通裸指针 `int *raw = shared.get()` 存到别处，`raw` 不受引用计数保护，等 `shared` 全销毁了，`raw` 照样指向已释放内存，编译器一声不吭。

**问题卡在这里：** C++ 的智能指针是"可选的安全外壳"，你可以随便从安全外壳里掏出不受追踪的裸指针；编译器也从来不检查一个引用/指针到底能不能安全地活到某一行。Rust 的设计者要解决的正是这个剩下的难题：**能不能保留无 GC 和 RAII 的好处，但把"裸指针不许乱指、共享和修改不许乱重叠"变成编译器强制执行的法律？**

### 4.3 支柱一：所有权 + 借用检查 + 生命周期，把内存规则写进类型系统

Rust 把一个堆对象（以最常见的 `String` 为例）拆成两部分看：

- **栈上的句柄部分：** 三个机器字——指向堆数据的指针 `ptr`、当前长度 `len`、已分配容量 `capacity`。
- **堆上的字节部分：** 真正存字符串内容的那块连续内存。

#### 规则 1：每个值有且只有一个所有者，赋值默认是"移动（move）"而非拷贝

在 Rust 里写 `let s2 = s1;` 时，如果 `s1` 是 `String` 这种带堆内存的类型，编译器会把 `s1` 栈上的 `(ptr, len, capacity)` 三个字段复制给 `s2`，然后**立刻把 `s1` 标记为"已移出、作废"**。堆上的字符串字节本身并没有复制第二份。此后你想再用 `s1`，编译器直接报错。

这不是纸面规定，我把代码先放到 Rust Playground（stable 频道，edition 2021，debug 模式，2026-12-27 调用其编译接口）跑了一次，随后又在 WSL Ubuntu 的 `rustc 1.94.0 (4a4ef493e 2026-03-02)` 上用 `--edition 2021` 复跑，两处都报 `E0382`（退出码 1）。下面是真实编译输出：

```rust
fn main() {
    let s1 = String::from("world");
    let s2 = s1;
    println!("{}", s1);
}
```

```text
error[E0382]: borrow of moved value: `s1`
 --> src/main.rs:4:20
  |
2 |     let s1 = String::from("world");
  |         -- move occurs because `s1` has type `String`, which does not implement the `Copy` trait
3 |     let s2 = s1;
  |              -- value moved here
4 |     println!("{}", s1);
  |                    ^^ value borrowed here after move
  |
  help: consider cloning the value if the performance cost is acceptable
  |
3 |     let s2 = s1.clone();
  |                ++++++++
```

逐行读编译器这段话，能看懂好几个设计动机：

- **`does not implement the Copy trait`**：Rust 对没有任何堆资源、纯栈上几个字节就能完整表达的简单类型（比如 `i32`、`f64`、`bool`）实现了 `Copy` trait，对它们 `let b = a` 就是普通按位复制，`a` 照常能用。但 `String`、`Vec<T>` 背后连着堆内存，一旦按位浅复制栈上的 `ptr`，栈上就会冒出两个一模一样指针对着同一块堆——那又退化成 C 的 double free 了。所以 Rust **禁止对带资源类型做隐式浅拷贝**，强制你二选一：要么 `let s2 = s1` 把所有权搬走（`s1` 作废），要么写 `s1.clone()` 显式复制堆数据。
- **`help: consider cloning...`**：编译器给的建议 `s1.clone()` 也在传递一个理念：堆内存拷贝是有性能开销的，所以开销必须明明白白写在代码文本里，不许藏在普通 `=` 号背后。
- **为什么这能治 double free 和悬垂：** 因为栈上合法的所有者变量永远只剩一个。离开作用域时 Rust 调用这个类型的 `Drop`（析构逻辑），只有活着且拥有所有权的变量才会被执行 `drop`，释放那块堆内存。

`Drop` 本身的触发时机是完全确定的，不需要 GC。我在 WSL Ubuntu 的 `rustc 1.94.0` 里实际编译运行了一个自定义 `Guard` 结构体（在 `Drop` 里打印释放日志），输出如下：

```text
leaving inner block...
drop: inner-b released
drop: inner-a released
leaving main...
drop: outer released
exit_code=0
```

这段输出把"析构时机"和"析构顺序"都摆在了明面上：`inner-b` 和 `inner-a` 在内层大括号 `{ ... }` 结束的瞬间立刻释放（不用等 `main` 结束），而且后声明的 `inner-b` 比先声明的 `inner-a` 先释放；外层的 `outer` 一直活到 `main` 的最后。原理是编译器在编译期就为每个变量插好了固定的析构调用点：块一结束，按声明的严格逆序依次调用 `Drop`，像弹栈一样，既不依赖后台回收线程的调度，也不产生运行期额外扫描。

#### 规则 2：借用互斥——任意多个只读，或者唯一一个可写

实际写代码时，函数经常只想临时看一眼数据而不想当所有者拿走它。Rust 允许你**借用（borrow）**：用 `&s` 得到一个只读引用 `&T`，用 `&mut s` 得到一个可变引用 `&mut T`。规则只有一句话：

> 在同一个时间段内，一块数据要么可以同时存在任意多个 `&T`（只读），要么只允许存在唯一一个 `&mut T`（独占写），两种状态绝不能重叠。

我用另一个经典反例在 Rust Playground 验证了真实报错：

```rust
fn main() {
    let mut s = String::from("mc");
    let r1 = &s;
    let r2 = &s;
    let r3 = &mut s;
    println!("{}, {}, {}", r1, r2, r3);
}
```

```text
error[E0502]: cannot borrow `s` as mutable because it is also borrowed as immutable
 --> src/main.rs:5:14
  |
3 |     let r1 = &s;
  |              -- immutable borrow occurs here
4 |     let r2 = &s;
5 |     let r3 = &mut s;
  |              ^^^^^^ mutable borrow occurs here
6 |     println!("{}, {}, {}", r1, r2, r3);
  |                            -- immutable borrow later used here
```

![所有权移动与借用时间轴](/blog/2026/rust-minecraft/borrow-rules.svg)

注意报错最后一行 `immutable borrow later used here`，它揭示了现代 Rust 编译器的一个关键机制：**NLL（Non-Lexical Lifetimes，非词法作用域生命周期）**。

按字面语法，`r1` 和 `r2` 所在的大括号 `main` 明明一直到结尾才结束。如果 Rust 死守着"从大括号开始到结束都算存活"，那只要后面任何地方想写 `&mut s` 都会被拒。NLL 改为追踪**变量最后一次真正被读取/使用的位置**：第 6 行的 `println!` 还要打印 `r1` 和 `r2`，所以它们的只读借用区间必须一直延续到第 6 行。而第 5 行的 `let r3 = &mut s` 插在了这个区间里面，于是撞车。

这也直接告诉你修复方法：把最后一次打印 `r1, r2` 的 `println!` 挪到 `let r3 = &mut s;` 之前，那么第 3、4 行的只读借用在使用完就结束了，后面再开独占写，借用区间不再重叠，编译立刻通过。

**这一条规则为什么顺手消灭了 C++ 最头疼的迭代器失效？** C++ 里遍历 `vector` 时如果往里 `push_back` 一个新元素，当容量满了触发扩容时，vector 会申请一块更大的新内存，把旧元素搬过去，再 `free` 掉旧内存——你手里正在遍历用的旧迭代器瞬间变成指向已释放内存的野指针，C++ 编译器不会报错，程序在运行时随机崩溃。Rust 里遍历一个 `Vec` 默认持有它的 `&vec`（只读借用），而调用 `vec.push(...)` 必须要拿到 `&mut vec`（可变借用）。只要遍历循环还没结束、只读借用还在被使用，借出的可写引用就过不了编译器这关。这种 C++ 里要靠测试撞大运才能发现的崩溃，在 Rust 里连编译都过不去。

#### 规则 3：跨线程再加两道闸——Send、Sync 与 Mutex 守卫

借用规则解决的是**单线程内**的引用安全。到了多线程， Rust 在类型系统上再加两个标记 trait（`trait` 类似接口，后面支柱二会细讲）：

- **`Send`：** 这个类型的值能不能安全地**移动（所有权移交）到另一个线程**里用。
- **`Sync`：** 这个类型的引用 `&T` 能不能安全地被多个线程**同时持有**（一般意味着内部有同步保护，或者内部数据不可变）。

举两个对比就很清楚：

- `Rc<T>`（单线程引用计数智能指针）内部就是一个普通的整数计数器加减，没做原子操作。它**没有实现 `Send`**。我在 WSL Ubuntu（`rustc 1.94.0`）里用 `Rc<RefCell<i32>>` 包计数器、`thread::spawn(move || ...)` 把克隆搬进两个新线程，编译器直接拒绝，退出码为 1，关键报错如下：

  ```text
error[E0277]: `Rc<RefCell<i32>>` cannot be sent between threads safely
  --> rc_not_send.rs:9:23
   |
 9 |           thread::spawn(move || {
   |           ------------- ^------
   |           |             |
   |  _________|_____________within this `{closure@rc_not_send.rs:9:23: 9:30}`
   | |         |
   | |         required by a bound introduced by this call
10 | |             *c.borrow_mut() += 1;
11 | |         });
   | |_________^ `Rc<RefCell<i32>>` cannot be sent between threads safely
   |
   = help: within `{closure@rc_not_send.rs:9:23: 9:30}`, the trait `Send` is not implemented for `Rc<RefCell<i32>>`
note: required because it's used within this closure
  --> rc_not_send.rs:9:23
   |
 9 |         thread::spawn(move || {
   |                       ^^^^^^^

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0277`.
```

  报错精确指出了 `thread::spawn` 的参数约束（bound）要求闭包捕获的变量实现 `Send`，而 `Rc<RefCell<i32>>` 没实现。线程根本没机会被创建，计数器撞车的风险在编译期就堵死了。
- `Arc<Mutex<T>>` 是跨线程共享可变状态的标准组合：`Arc<T>` 的原子引用计数实现了 `Send` 和 `Sync`，可以安全克隆给多个线程；`Mutex<T>` 把它包起来的数据保护在互斥锁里，并且**通过类型签名强迫你必须先 `lock()` 拿到一个守卫对象 `MutexGuard`，才能通过守卫拿到内部数据的可变引用**。守卫本身绑定了作用域：离开大括号自动解锁释放，不会出现程序员手动 `unlock()` 漏写导致的死锁；你在持有锁的时候数据被保护起来，别的线程拿不到里面的 `&mut`。

我把同样的并发结构换成 `Arc<Mutex<i32>>` 在 WSL 里编译运行（4 个线程各累加 10,000 次，用 `h.join().unwrap()` 等所有线程结束），编译与运行均通过，结果是精确的 40,000：

```text
final counter = 40000
exit_code=0
```

这样 Rust 就实现了它所谓的 **fearless concurrency（无畏并发）**：在默认的 safe Rust 代码里，**数据竞争（data race）在编译期就不可能构造出来**。这里要把边界说准确：Rust 保证的是"内存访问不会无同步地冲突"，**它不保证程序不会死锁（两个线程各拿一把锁互相等对方放锁，照样卡住），也不保证你的业务逻辑不犯错**（比如先读后写导致的状态逻辑错误）。但光是把 C/C++/Java/Go 里最难查的那一类内存级数据竞争从运行时提前到编译期消灭，就已经是非常大的工程杠杆了。

回头看 4.2 节的 C++ 例子：`shared_ptr<int>` 多线程共享着改 `*shared`，C++ 编译器放行；Rust 里如果用 `Arc<i32>` 拿到手想直接改里面的数，编译器根本不允许（`Arc` 里的值共享后就是不可变的），你必须套一层 `Mutex` 或用原子类型 `AtomicI32` 才能改，编译器把"你得加同步"变成了绕不过去的类型要求。

#### 生命周期（lifetime）到底是什么

很多人会问：函数参数传引用 `fn get_first(v: &Vec<i32>) -> &i32`，编译器怎么知道这个返回出来的引用比外面那个 `Vec` 活得短、不会悬空？

编译器内部就是给每个引用贴了一个"存活区间标签"，写作 `'a`。如果函数要写 `fn longest<'a>(x: &'a str, y: &'a str) -> &'a str`，这句标签的意思只是向编译器声明：**返回值这个引用的存活区间，取自 `x` 和 `y` 两者中较短的那一个**。最重要的点是：**这些 `'a` 标签只在编译期用来检查，编译成机器码后不会留下任何字节或额外指令**，你看到的汇编里完全找不到它们。

原本我以为写一个返回局部变量引用的函数会直接报 `E0515`（cannot return reference to local variable），放到 WSL `rustc 1.94.0` 里实测，拿到的却是 `E0106`（退出码 1），这个"偏差"反而把编译器的检查顺序讲明白了。代码如下：

```rust
fn bad_return() -> &String {
    let local = String::from("short life");
    &local
}
```

真实报错（原文照录，完整日志见文末记录）：

```text
error[E0106]: missing lifetime specifier
 --> dangling_lifetime.rs:1:20
  |
1 | fn bad_return() -> &String {
  |                    ^ expected named lifetime parameter
  |
  = help: this function's return type contains a borrowed value, but there is no value for it to be borrowed from
help: consider using the `'static` lifetime, but this is uncommon unless you're returning a borrowed value from a `const` or a `static`
  |
1 | fn bad_return() -> &'static String {
  |                     +++++++
help: instead, you are more likely to want to return an owned value
  |
1 - fn bad_return() -> &String {
1 + fn bad_return() -> String {
  |

error: aborting due to 1 previous error

For more information about this error, try `rustc --explain E0106`.
```

原因是 Rust 有**生命周期省略（lifetime elision）规则**：函数输入参数里没有引用时，编译器找不到任何输入的生命周期可以赋给返回值的引用。所以它在**看函数体第 2–3 行之前**，就先卡在函数签名第 1 行，问了一个更根本的问题："你返回的这个引用，到底是从哪个活得更久的东西身上借来的？"

这条报错里三条 `help` 建议也值得细读：

- `&'static String` 是编译器机械式地给出"唯一不需要外部来源的引用生命周期"方案——`'static` 表示活到程序结束（比如字符串字面量 `"hello"` 就是 `&'static str`，编译时直接烧在可执行文件的只读数据段里）。局部变量 `local` 在栈帧销毁时就会释放，显然达不到 `'static`，硬加这个标签只会换一个新的编译错误。
- 第三条建议"改成返回拥有所有权的 `String`（去掉 `&`）"才是正解：把字符串的所有权直接移交（move）给调用方，根本不需要返回引用。

那怎么才能触发真正的 `E0515`？给函数签名显式写一个泛型生命周期 `'a`（让签名本身在语法上合法，逼着编译器进去检查函数体），比如 `fn bad_return<'a>() -> &'a String { ... }`。我在 Rust Playground（stable，edition 2021）跑了这段代码，拿到了真实的 `E0515`（注意 `exitCode` 字段在 Playground 编译失败接口里返回空，日志尾部 `could not compile` 表示编译失败）：

```text
   Compiling playground v0.0.1 (/playground)
error[E0515]: cannot return reference to local variable `local`
 --> src/main.rs:3:5
  |
3 |     &local
  |     ^^^^^^ returns a reference to data owned by the current function

For more information about this error, try `rustc --explain E0515`.
error: could not compile `playground` (bin "playground") due to 1 previous error
```

把 `E0106` 和 `E0515` 连起来看，生命周期检查其实是两道门：第一道门先检查**引用标签之间能不能对得上关系**（返回引用必须能追溯到某个输入引用或 `'static`），第二道门再检查**借来的东西能不能活得够 `'a` 那么久**。`local` 出了函数就会被 `Drop` 释放，数据所有者都没了，引用自然不允许带出去。

#### 顺便纠正 cubk 的"内存安全 = AutoCloseable"说法

cubk 在回应文里说 Rust 的内存安全跟 Java 的 `AutoCloseable` / `try-with-resources` 本质一样，只是包了一层的生命周期系统。用一段 5 行 Java 代码就能看出区别在哪：

```java
InputStream in;
try (in = Files.newInputStream(path)) {
    in.read();
} // try 块结束，自动调用了 in.close()
// 关键在这里：编译器允许你继续写下面这行！
byte[] b = in.readAllBytes();
```

`try-with-resources` 确实帮你在离开块时自动调了 `close()`，这一点像 RAII。但 Java 编译器**既不追踪 `in` 变量里的引用还能不能用，也不阻止你在 `close` 之后继续调 `in.read()`**——这行代码照常编译通过，直到运行时才抛 `IOException: Stream Closed`（或者某些自定义资源干脆不抛异常，直接读出脏数据）。同时 Java 也没有 `&T` 与 `&mut T` 的排他借用约束，多个线程同时拿着 `in` 读写照样产生竞态。所以 Java 的资源自动关闭解决的是"忘关资源导致泄漏"的一部分场景，而 Rust 的所有权与借用系统解决的是**"释放后还能不能用、同一时刻谁能改"**的静态证明问题，两者不在一个强度上。

### 4.4 支柱二：零成本抽象（Zero-Cost Abstraction）—— 高级写法凭什么不拖慢机器码

前面解决了"安全"问题，接下来是另一个第一性原理的矛盾：**抽象都要花钱，Rust 怎么做到既写得像高级语言，跑起来又像手写 C？**

从机器执行角度看，任何抽象都有物理成本：多一层间接指针跳转，就多一次内存寻址；多一次运行时类型判断，就多一条分支指令；多一个堆对象，就多一笔分配器开销。C++ 之父 Bjarne Stroustrup 给零成本抽象下过一句定义：**你不用的特性不付代价；你用的特性，不比你自己手写底层实现更差。** Rust 接过了这个设计目标，主要靠三个机制落地：

1. **泛型单态化（monomorphization）+ 内联。** 假设写一个通用函数 `fn find_max<T: PartialOrd>(items: &[T]) -> Option<T>`，编译器遇到你用 `i32` 调用，就专门生成一份只处理 `i32` 的机器码函数；遇到你用 `f64` 调用，再专门生成另一份只处理 `f64` 的机器码。机器码执行时根本不知道什么"泛型 T"，里面全是直接处理 32 位整数的硬指令。紧接着编译器优化器（LLVM）把这些小函数**内联（inline）**——把函数体直接展开塞进调用处，连函数调用的栈帧进出都省了。
   对比一下另外两门熟悉的语言：Java 的泛型为了兼容旧版字节码做了**类型擦除（type erasure）**，`List<Integer>` 在 JVM 里装的真实类型是 `Object` 引用数组，每次取数都得做一次类型转换和拆箱（把堆上的 `Integer` 对象拆成原始 `int`），所以 Java 没法做到 Rust 这种每个基本类型独立一套原生指令；Go 的泛型（1.18 引入）则采用字典/类型形状（dictionary / GC shape）方案，多个同底层类型的参数共享一份机器码并传一个运行时字典指针，内联机会相对受限制。C++ 模板的做法跟 Rust 单态化最接近，区别在于 Rust 要求你在泛型参数上用 Trait 提前写明约束（比如 `PartialOrd` 表示"支持比大小"），编译器能提前检查函数体里有没有违规调用。
2. **Trait：接口能力 + 编译期静态派发，运行时多态要显式写 `dyn`。** Rust 的 `trait` 可以类比 Go 的 `interface`（定义一组方法签名），但有两点不同。第一，Rust 允许你给**别人的类型**实现**你自己的 trait**（只要 trait 和类型至少有一个是在当前 crate/包里定义的，遵守孤儿规则防止冲突），比如你可以给标准库的类型实现你的自定义序列化 trait；Go 不能给非本地类型添加方法。第二，Rust 泛型调用 trait 默认走**静态派发**：编译时根据具体类型直接确定调用哪个函数的地址，`call` 指令一步到位；只有当你显式写出 `&dyn Trait` 这种动态 trait 对象时，编译器才生成存函数指针表的虚表（vtable），在运行时查表调用。把动态派发显式标成 `dyn`，又是一次"性能开销写进代码里"的设计。
3. **值语义平铺与紧凑内存布局。** 在 Java 里，`int` 以外的 `Integer` 对象或者普通自定义 `class` 实例都分配在堆上，每个实例前面还要带一个对象头（在 64 位 JVM 开启压缩指针的常见配置下，mark word 8 字节 + 类型指针 4 字节，加上对齐填充往往占 12–16 字节），字段之间也可能有对齐空隙。Rust 里的 `struct` 默认是**值类型**：把结构体 `B` 作为字段放进结构体 `A` 时，`B` 的字节直接平铺在 `A` 自己的内存块里，不需要单独去堆上分配、不需要额外指针跳转，也没有每个对象一份的类元数据头。当然 Go 的结构体在这一点上和 Rust 类似（Go 的 `struct` 字段同样内联平铺），所以"内存占用紧凑"主要是相比 Java/Python 这类堆对象加包装类模型而言，而不是 Rust 比 C/Go 多出了什么魔法。再加上 Rust 无 GC，进程不需要为回收器预留大量冗余空闲堆空间，稳定工作集内存（working set）常常更小——后面 Horizon 官方 benchmark 里内存占用低四成多，跟这类底层机制有关，但图形后端和资源管理差异同样占一部分，不能全记到语言头上。

### 4.5 支柱三：显式错误与类型建模——Option、Result 和穷举匹配

程序运行不会永远顺风顺水：文件不存在、网络超时、除数为 0、解析字符串失败。不同语言怎么处理"失败"和"没有值"，又是一条从机器控制流推出来的分叉路：

- **C 的做法：返回值里塞错误码**（比如返回 `-1` 或设一个全局 `errno`）。问题是编译器不检查调用者看不看返回值，程序员顺手一调 `fopen` 没判空，下一行用空文件指针读写就崩。
- **C++ 和 Java 的做法：抛异常（exception）。** 异常本质是一种特殊的非局部跳转：抛出那一刻，程序顺着函数调用栈往回翻，找到最近的 `catch` 处理块，途中逐层销毁经过的局部对象（栈展开，stack unwinding）。它对调用方隐藏了跳转路径——你调用一个普通函数，完全看不出它会不会从半空中直接跳去十层外的主函数。很多实时系统、游戏引擎底层和嵌入式项目因为不可预期的控制流与代码体积，干脆禁用 C++ 异常。Java 虽然把空指针这类问题变成了运行时的 `NullPointerException`，但 JVM 里的 `null` 可以赋给几乎任何引用类型变量，编译器默认允许。
- **Go 的做法：多返回值 `(val, err)`。** 比隐藏异常清楚得多，在 Go 项目里也非常实用。但 `err` 终究只是一个普通返回值：你忘了写 `if err != nil`，编译器不会拦你；就算写了，接口/指针返回值的 `val` 在出错时是不是 `nil`、或者别的代码路径返回了未初始化指针，全看运行时执行到哪，写出来才知道。

Rust 把这两件事统一收进**代数数据类型（ enum 枚举 + 模式匹配）**：

- **可空值 `Option<T>`：** Rust 里普通的引用 `&T` 和值类型 `T` **默认不允许为空（没有 `null` 关键字）**。如果你想表达"可能有值也可能没值"，类型签名必须明写 `Option<T>`，它的定义只有两种形态：`Some(T)`（里面有值）或 `None`（没有值）。所以当你拿到一个 `Option` 时，不处理 `None` 分支就取出值是编译不过去的——典型的 `match` 匹配检查器强制要求你穷尽所有可能分支，漏写 `None` 会报错 `non-exhaustive patterns`。这就从类型根源上删掉了空指针解引用（Null Pointer Dereference）这一类运行期崩溃（Tony Hoare 曾公开把发明 null 引用称为自己的"十亿美元错误"）。
- **可失败计算 `Result<T, E>`：** 返回值类型写成 `Result<Config, Error>`（常用枚举值是 `Ok(成功的值)` 或 `Err(错误详情)`），强制把失败可能性挂在函数签名最显眼的地方。为了不让你每行都手写一长串 `match`，Rust 提供了 **`?` 运算符**：在返回 `Result` 的函数里写 `let cfg = load(path)?;`，意思是"这里如果得到 `Ok(v)` 就把 `v` 解出来赋给 `cfg` 接着往下执行；如果得到 `Err(e)` 就立刻从当前函数 `return Err(e)`"。

看一段示意代码（结构说明用，非本次实测程序）：

```rust
use std::fs;
use std::io;

fn load_port(path: &str) -> Result<u16, io::Error> {
    let text = fs::read_to_string(path)?; // 读文件失败就直接把 io::Error 向上返回
    let port: u16 = text.trim().parse().unwrap_or(8080); // 解析失败时给默认值 8080，显式兜底
    Ok(port)
}
```

`?` 跟异常在写法上都省字，但机制完全不同：**它是普通的提前 `return`，目标位置就是你当前函数自己的返回语句，控制流完全写在类型签名和 `Result` 值里，没有任何跨函数暗中跳转。** 调用方想忽略错误？编译器会警告你有个 `Result` 是 `#[must_use]`（必须使用的返回值），忽略它会收到编译警告。

把这三根支柱合起来，还能连上我最近在关心的问题——AI 写代码。我在[另一篇笔记](../2026-06-15-ai-languages/)里写过 TypeScript 类型系统对 AI 生成代码的审稿作用，也写过[认知投降与许愿式科研的反思](../2026-12-13-ai-research-workflow/)。Rust 的思路其实是把这道审稿关直接收紧到编译期硬约束：**所有权/借用挡住内存错误和数据竞争，Trait 挡住接口不匹配，`Option`/`Result`/`match` 挡住空值和漏处理的错误分支**。AI 生成代码再快，只要违反这些规则，编译器就在运行前直接拦下来，逼着你（或者逼着 Agent 修代码）把隐含假设处理干净。这也能解释为什么不少 AI 基础设施和 CLI 工具（例如 Rust 占比很高的 Codex CLI）愿意承受 Rust 编译慢、开发慢的代价来换这层编译期安全网。当然，安全网管不到算法本身写得烂不烂——这正是 cubk 两篇文章反复强调的那一半事实。

下面带着这些原理回到那两篇文章，把 CoreSwap 和 Horizon 的技术争议逐个拆开验证。
## 五、实际研究（一）：CoreSwap、语言天梯图和 JNI"过海关"到底怎么一回事

### 5.1 编程语言天梯图：C 为什么输给 Fortran？cubk 为什么又改口了

先解释背景里的 Fortran（读音"福尔肠"/FORTRAN）：它 1957 年由 IBM 推出，是人类历史上第一批高级编程语言之一，专门给数值计算和科学工程仿真（气象、物理、航空航天）设计。很多超算和传统工业仿真代码至今仍是 Fortran 写的，它的数值数组运算编译优化功底非常深，**不该因为年龄大就被默认"肯定比 C 慢"**。

cubk 引用的那张图（来自 X 上一条帖子 `https://x.com/BenjDicken/status/1869412072318283783`）把多种语言跑同一个算法任务的耗时做成动态排行榜。C 排在 Fortran 后面，看起来像"C 语言性能不如 Fortran"。

为了弄清他后来引用的勘误链接，我去读了 `https://roopekj.github.io/blog/2025/02/16/fortran-out-here-impressing.html`（2025-02-16 发布，标题《Fortran out here impressing》）这篇考据文章。作者把网上流传的同一批排行榜视频里的代码翻出来逐行核对，发现里面至少有三次连环翻车：

1. **Levenshtein 编辑距离测试（衡量两个字符串差几个字符的算法）：** Fortran 那份实现代码里有个 bug，偷偷把输入字符串**截断到 100 个字符**再计算。别的语言老老实实算完整字符串，它只算前 100 个，工作量小得多，自然一马当先。这个代码 bug 被后来做榜单的人反复复制传播，一直没发现，直到某个仓库默默提了一个叫 `Update code.f90` 的单文件修改才悄悄修掉。回头看 cubk 原文里那句让人摸不着头脑的勘误——"Fortran 在测试中储存的更少的字符，所以获得了优势"——**他写的就是"储存了更少的字符"，翻译过来就是代码把字符串截短了**。他写得简略，但指代的确实是这件事。
2. **斐波那契数列递归测试：** 递归斐波那契每次调用会分叉成两个子调用，不加优化时会产生指数级堆栈开销。原文作者去看两者的编译选项和源码，发现：
   - Fortran 语言标准规定：函数要调用自身，必须显式写出 `recursive` 关键字声明自己是递归函数。
   - 测试用的编译器是 GCC 家族（`gfortran` 和 `gcc`/`g++` 本是一家），开 `-O2` 优化时，GCC 对 Fortran 那份代码打开了 `-foptimize-sibling-calls`（兄弟/尾调用优化）相关的优化路径，把递归结构改写成了接近循环的执行方式；而 C 那份代码写成 `return fib(n-1) + fib(n-2)` 的普通双分支递归，没有被变成等价的循环，还在老老实实一层层压栈。作者在不优化模式下反汇编两边代码，反而看到 Fortran 版指令还多一点；一开优化，两边差距立刻拉开。
   - 更绝的是，原文作者把 C 代码拆成两个互相调用的辅助函数（让单函数内的返回形态变成单次调用返回），甚至不开优化跑起来都几乎是瞬时的——**仅仅改写代码结构、让编译器能识别出优化形态，成绩就完全反转**。
3. **非 legacy 版本测试：** 另一个号称在 Apple M4 Max 上测的榜单里，Fortran 直接跑出 `0.00 毫秒`。原文作者调侃说看到这个数字"我放弃挣扎了"——计时精度都测不到数值，说明计时器分辨率、重复次数或编译器把结果优化没了，这些数据根本不能说明语言本身快几个数量级。

cubk 最初的直觉是"写 C 的人代码写得不利好优化，所以 C 输了"，后来他自己修正为具体例子用错，引用了上面这篇考据。这两层的启发合起来才是完整的：

- 语言天梯图测出来的只是**"某份特定实现代码 + 某个编译器版本 + 某组编译参数（如 `-O2`、`-O3`、`-march=native`）+ 特定硬件"**这一组合的表现，无法单独剥离出"语言本身快多少"。
- 顺带补充一个真实存在、跟"代码利不利好优化"直接相关的机制——**指针别名（aliasing）与编译器向量化**。在 C 里如果你写一个函数 `void add(int *a, int *b, int n)`，编译器会担心 `a` 和 `b` 指向同一片内存（别名）：循环里 `a[i] = ...` 刚写完内存，如果 `b[i]` 恰好指向同一个位置，`b[i]` 的值就变了，编译器不敢把 `b[i]` 缓存在寄存器里少读一次内存，每次都得重新加载，向量化（SIMD 单指令多数据并行）也会因此变得保守。而 Fortran 语言标准对数组参数默认禁止这种非显式声明的重叠别名，编译器能大胆假设读写互不干扰、放心做向量化和寄存器缓存；C 程序员如果手写 C99 的 `int * restrict a` 告诉编译器"这些指针互不重叠"，也能拿到类似的优化空间。我在 C/C++ 和 JNI 实验里也再次看到：编译参数和指针约束差一点，机器码效率就差一大截。这比"语言排名"实在得多。

### 5.2 CoreSwap 到底是 Mod 还是重写？官方 README 和宣传话术差多少

先搞清楚它的项目定位（以下信息核对自 CoreSwap 官方仓库 `https://github.com/unknowbug/CoreSwap` 主页 README）：

CoreSwap 是给 Minecraft **1.20.1** 做的一个 Mod（支持 Fabric，通过 Sinytra Connector 也支持 Forge 47.x），设计目标是 README 原话："native performance core + Java mod layer (JNI bridge)"——**原生性能核心 + Java Mod 层（中间用 JNI 桥接）**。它的路线跟 Horizon 正好相反：Horizon 抛弃原版代码从零另写一套，CoreSwap 则是留在原版 Java 生态里，只把底层一部分脏活换成 Native 干。

README 里几个明确的事实：

- **核心语言迁移史：** CoreSwap 最早确实是 C++ 写的（JNI 函数名前缀现在还留着 `Java_wg_CppWorldgen_*` 的历史痕迹），项目在 **2026-08-30** 宣布世界生成核心从 C++ 迁到了 **Rust**，最终打包成一个 `worldgen.dll`，里面同时装 JNI 桥接层和用 `wg_*` C ABI 导出的引擎函数。它还写了一个构建期的"密度函数转译器（vanilla JSON → 专用原生代码）"。
- **只接管地形生成的一部分：** 原生核心接管了主世界（Overworld）的 `density`（密度场噪声计算）→ `aquifer`（含水层）→ `ore veins`（矿脉分布）→ `surface rules`（地表规则）这条链，而下界（Nether）和末地（End）也陆续做了；但是**洞穴雕刻（carvers）和装饰特性（features，比如矿石团簇、树木、植被的放置）仍然留给原版 Java 跑**，README 括号里直接注明理由：`stay vanilla Java for mod compatibility`（为模组兼容性保留原版实现）。这直接解释了后面 Mod hook 问题，先记住这一点。
- **"拉踩 Paper" 确有其事，不是 cubk 编的：** README 原文的对比表写着 `Paper & optimization plugins` → `Still Java — treats symptoms, not causes`（还是 Java，治标不治本），`Cuberite (full C++ rewrite)` → `Fast, but the mod ecosystem dies`，`Switch to Bedrock` → `Ecosystem gone, version drift forever`。跟 cubk 文章里贴的中文截图内容一致。
- **性能数字跟早期宣传视频差了一个量级（宣传口径变了）：**
  - cubk 引用的早期 B 站宣传视频写的是"用 C++ 重写……10–20 倍性能"、"逐位一致"。
  - 到 README 里 **v1.0.28（状态日期 2026-09-11）** 的正式测试表，数字变成了这样（测试环境：Ryzen 9 7845HX 12 核 24 线程、Windows 11、Fabric 1.20.1 专用服务端、用 Chunky 工具预生成新区块、固定种子 `417950215108767439`、每组跑 3–4 次）：

| 测试任务 | 原版 Java 1.20.1 | CoreSwap v1.0.28 | README 报告加速比 |
| --- | --- | --- | --- |
| 预生成 4,225 个区块（全区落盘耗时） | 47–50 s（约 86 区块/秒） | 36–38 s（约 114 区块/秒） | 约 **1.3×** |
| 预生成 16,129 个区块 | 190 s（84.9 区块/秒） | 151 s（106.8 区块/秒） | 约 **1.26×** |
| 同一 jar 内旧路径对比（v1.0.27 单通道 vs v1.0.28 新并行路径） | —（前版自身 202 s） | 36 s | 相对**自己上一版**提升 **5.6×** |

  - 为什么从 1.0.27 到 1.0.28 自己跟自己比能快 5.6 倍？README 把原因写得非常明白：**原版 MC 的世界生成通道（worldgen lane）是串行的，一次只处理一个区块，机器上大约只有 1.4 个 CPU 核在忙；1.0.28 把最重的噪声填充计算挪到了工作线程池（worker pool）上，让机器能持续吃到大约 11.6 个核的世界生成吞吐。** README 自己也诚实加了一句限定："These are bulk-pregeneration numbers — with a client rendering on the same CPU the felt gain differs per machine"（这是批量预生成数据；开客户端同机渲染时体感提升因机器而异）。
  - **一致性指标也有细节：** README 写 v1.0.28 主世界端到端存档方块一致率约 **99.0%**（三次抽样均值 99.01%，差异来自密度函数零交叉浮点残差边缘带，密度场本身对齐到 `<5e-7` 浮点残差）；下界约 `99.9992%`；末地小岛方块 `36/36` 区块做到了逐位一致（bit-exact）。也就是说，早期宣传的"逐位一致 + 10–20 倍"和现在 README 的正式口径"主世界约 99% 方块一致 + 对原版约 1.26–1.3 倍吞吐"并不是同一件事。

**这一节看下来，cubk 的核心论点得到了官方数据的反向印证：** 这次提速的大头来自**把原本只用 1.4 个核的串行流水线改成了吃 11.6 个核的并行线程池**。用 Amadahl 定律（阿姆达尔定律，并行加速受限于不可并行部分的直觉规律）想就明白：十几个区块排队等同一个串行通道时，换什么语言单核优化都只能一点点抠；一旦改成多线程并行，理论吞吐上限直接按核心数翻倍。反过来，Java 自己也完全能写线程池把噪声采样并行化（社区批评 CoreSwap 时也常提到这一点，比如并行执行时如何与依赖单线程顺序的地形规则保持一致就是另一道工程题）。这跟语言是不是 Rust 没有必然因果。

### 5.3 `抓哇-核心` 目录名和"JSON 落盘"：把梗和工程问题分开

读原文时最容易被带节奏的一段就是目录树。我去 CoreSwap 的 GitHub 仓库根目录看了一眼实际文件夹名，看到的是：

```text
.artifacts  .github  .investigations  framework-proposals
java-core   knowledge  scripts  templates  versions  worldgen-core
```

实际目录是 `java-core`（Java 层代码）和 `worldgen-core`（Rust 原生核心）。cubk 原文里的 `抓哇-核心` 是他故意把 `java-core` 用机翻腔/谐音翻成中文来恶搞讽刺（`java` 谐音"抓哇"），后面那串"工作台，模组。""操逼逼桥"同理，是用夸张的机器翻译腔给目录树整活，**并不是作者真的把文件夹起名叫中文**。知道这个修辞手法，就不会误解项目源码本身的中文乱码问题。不过，他后面真正批评的是代码里出现的 JSON 文件——这点值得认真拆一下。

**先解释 JSON 是什么、正常 JNI 怎么传参数。** JSON（JavaScript Object Notation）是一种纯文本键值对格式，例如 `{"min_height": -64, "height": 384}`。它给人看好读、跨语言通用，但机器处理它时要先做**序列化**（把内存里的结构体/对象拼成文本字符串）再做**反序列化**（把文本逐字符解析回整数、字符串和对象），既费 CPU 又占内存空间。cubk 的吐槽是：CoreSwap 的 Native 模块和 Java Mod 明明跑在**同一个进程**里，中间隔的只是一层 JNI 函数调用，直接把参数传过去就行了，为什么还要把地形参数写成 JSON 文件到硬盘上让 Native 去读？他讽刺这像"传话太监"传话——本来直接喊一声就行，非要写成书信绕一圈。一次 JNI 调用传几个整数参数（如 `jni_Call(env, obj, minHeight, height)`）确实比"拼 JSON → 写磁盘 → 读文件 → 解析 JSON"快几个数量级。

**但核查 CoreSwap README 和 MC 原版机制后，我发现这里得把"冷路径数据集"和"热路径参数传递"分开看（这部分包含我的推断，尚未逐行审计源码）：**

1. **Minecraft 原版从 1.18 起，地形生成本身就是 JSON 数据驱动的。** Mojang 在 1.18 的"洞穴与山崖"大更新里重构了世界生成，把密度函数（density functions，比如一堆噪声怎么相加相乘算高度）、噪声参数（noise settings，比如海平面高度、地形基础高度、缩放系数）和地表规则做成了数据包里的 JSON 文件（如 `data/minecraft/worldgen/noise_settings/overworld.json`、对应的 `density_function` 和 `surface_rule` 配置）。所以原版地形参数本来就用 JSON 声明，这在 MC 数据包里是标准格式，不是 CoreSwap 发明的怪癖。
2. **CoreSwap README 明确写了它是怎么处理这批 JSON 的：** 原文说 `the mod jar bundles the complete worldgen dataset (849 files) + the native dll`（模组 jar 自带了完整的世界生成数据集——**849 个文件**——加上原生 dll，提取时按版本哈希自更新）；同时还专门写了一个 `build-time density-function transpiler (vanilla JSON -> specialized native code)`（构建期密度函数转译器，把原版 JSON 转成专门的原生机器代码）。

**我的推断（证据边界写清楚）：** 如果 CoreSwap 那 849 个 JSON 主要是上述原版地形配置数据集的打包/提取副本（用于启动时校验或离线转成原生代码），那它们属于**初始化或构建阶段的冷路径数据**，跟 cubk 描述的"频繁执行的纯算法路径上反复落盘传参"不是一回事。cubk 原文只贴了目录里存在 JSON 文件、`blocks.json` 以及"世界高度写到 JSON 里"的现象截图，没有展示热路径循环里每次读写这些 JSON 的调用栈证据，就据此形容成跨进程 RPC 式的传话，批评画面感很强，但范围有扩大之嫌。**我没有逐行审计 CoreSwap 的 `worldgen-core` 和 `java-core` 源码去确认每个 JSON 的具体读取时机**，所以这里只把两端的证据摆出来，不下"它一定在热路径读盘"或"它一定没在热路径读盘"的定论。看开源项目争议时，区分初始化读配置与循环里反复做序列化，是避免被情绪带着走的关键。

### 5.4 `3–10 MB 的 int[][] 过海关`：我用本地 JNI 实验测了真实的代价

相比于有争议的 JSON 解读，cubk 说的"3–10 MB 量级的 `int[][]` 数据交换"是一个可以直接做对照实验的问题。先把底层概念讲明白，再上我亲手跑出来的数据。

#### JNI 是什么，Java 二维数组在内存里长什么样

**JNI（Java Native Interface）** 是 JVM 提供的一套标准接口，让跑在 JVM 里的 Java 代码能够调用外部 C/C++/Rust 编译出来的动态库函数（在 Java 侧声明 `public native long sumFlat(int[] arr);`，底层链接到 C 函数 `Java_类名_sumFlat(JNIEnv *env, jobject self, jintArray arr)`）。

关键在参数传递：Java 的数组对象住在 JVM 管理的堆内存里，垃圾回收器（GC）可能会移动堆里的对象位置来整理碎片。Native 代码（C/Rust）想去操作这块内存，有两种常见方式：

1. **拷贝模式 `GetIntArrayElements`：** JNI 向 JVM 要一个指针，JVM 可能直接在堆里 pin 住给你，也可能为了保证安全给你**另外 `malloc` 一块原生内存并把数组内容 `memcpy` 复制过去**。你用完之后调 `ReleaseIntArrayElements` 归还指针并释放临时资源。如果你忘了这一步的释放方式或反复调用，就会不断产生大块内存分配与拷贝。
2. **临界区零拷贝模式 `GetPrimitiveArrayCritical`：** JNI 尽量直接返回 JVM 堆里那块原始数组的地址指针，省去复制。代价是你在拿着这个指针的期间属于"临界区"，不能在里面做长时间阻塞操作或乱调其他 JNI 函数，否则可能妨碍 GC 移动对象导致暂停或死锁。所以拿完指针要尽快算完、立刻 `ReleasePrimitiveArrayCritical` 归还。

**`int[][]` 跟 C 的二维数组完全不是同一种内存布局：**

- 在 C 里，`int a[2500][1000]` 是一整块连续的 10 MB 内存，`a[0][0]` 和 `a[1][0]` 紧挨着只差 1000 个整数的位置。
- 在 Java 里，`int[][]` 真实结构是"**一个装着 2500 个引用的数组，每个引用各自指向堆上另一个独立的 `int[1000]` 对象**"。这 2500 个行对象每一个前面都有对象头（常见压缩指针配置下约 16 字节），行与行之间**不保证物理连续**。所以在 Native 侧想处理一个 `int[][]`，你不能拿一个总指针从头扫到尾，必须用 JNI 循环 2500 次：先 `GetObjectArrayElement` 取出第 `r` 行的子数组对象引用，再对这一行 `GetIntArrayElements` 拿数据，用完释放当前行引用（`DeleteLocalRef`）再处理下一行。2500 次跨语言对象查找和局部引用维护，叠加 2500 次小数组拷贝，就是典型的"货物一车车分 2500 次过海关"。

#### 我的第一次本地测试出了个反直觉结果

我本来也先入为主地以为"`int[][]` 在 Java 里肯定比一维数组慢很多"。于是先写了一个纯 Java 对照（10,000 行 × 1,000 列 = 10,000,000 个 `int`），每边先跑 8 次 JIT 预热，再测 5 次取中位数（本机环境：**13th Gen Intel Core i9-13900HX，Windows 11 NT 10.0.26200，Oracle JDK 21.0.4**）：

```text
Java version: 21.0.4
sum2D median (ms): 2
sumFlat median (ms): 3
```

第一次结果 `sum2D` 反而是 2ms、`sumFlat` 是 3ms（单次 microbenchmark 只有毫秒级整数精度，两者基本处于同一水平）。原因想明白后很合理：① 程序刚分配完这 2500/10000 个行数组时，JVM 新生代用 bump-pointer（指针碰撞）方式挨着分配，行与行在物理内存里本来就紧挨着；② 一行 1,000 个 `int` 只有 4 KB，读下一行之前当前行正好留在 CPU 的 L1 数据缓存里，缓存命中率很高；③ HotSpot C2 JIT 预热后把内层循环做了深度优化。**这说明单看纯 Java 内部访问，`int[][]` 的指针间接层根本没那么可怕——一旦跨出 JNI 边界，账就完全变了。**

#### 真正的 JNI 对照实验：拷贝 vs 零拷贝，结果差 17 倍

为了把"跨 JNI 边界本身的开销"和"搬运数据的开销"分开，我又写了一个 Java + C 动态库的测试（C 代码用 `gcc -O3 -march=native -shared` 编译，避免 C 编译器不优化背锅；Java 侧先跑 20 次预热，每轮连续调 50 次取平均值，一共跑 3 轮，下面取 3 轮的中位数，同时把 3 轮范围也列出）。测试数据量统一为 10 MB（`2,500,000` 个 `int`，二维版本为 2,500 行 × 1,000 列），所有方案求和结果在测试前都做了相等性断言，确保算的是同一件事：

| 求和方案（每次完整处理 10 MB） | 3 轮中位数 (ms) | 3 轮原始值范围 (ms) | 与纯 Java 对比 |
| --- | --- | --- | --- |
| 纯 Java 一维 `int[]` 求和（基线） | **0.289** | 0.244 – 0.327 | 1×（基线） |
| JNI 一维 `int[]`，`GetPrimitiveArrayCritical` 零拷贝指针 | **0.317** | 0.292 – 0.443 | 几乎持平（约 1.1×） |
| 纯 Java 二维 `int[][]` 求和（2500 行） | **0.265** | 0.249 – 0.305 | 约 0.9×（跟基线同档） |
| JNI 二维 `int[][]`，逐行取对象 + 拷贝（2500 次 copy） | **1.437** | 1.415 – 1.720 | 比纯 Java 慢约 **5.4 倍** |
| JNI 一维 `int[]`，`GetIntArrayElements` 整块拷贝 | **5.082** | 5.055 – 5.088 | 比纯 Java 慢约 **17.6 倍** |

另外测了空函数调用本身的耗时：JNI 空调用一个 native 函数大约每次 **8.8 – 12.0 纳秒**；Java 空函数被 C2 JIT 内联后每次约 **0.01 – 2.9 纳秒**。也就是说，**跨一次 JNI 边界只花十几纳秒，真正吃掉时间的是跨边界时每次复制 10 MB 数据的那 5 毫秒**。

![跨 JNI 传递数组成本对比](/blog/2026/rust-minecraft/jni-array-cost.svg)

（实验源码与完整编译命令放在文末附录 A。顺带说一句第一次实验的插曲：我第一次 C 侧只开了 `-O2` 没开 `-march=native` 时，`sumFlatNative` 平均耗时是 4.10ms；改成 `-O3 -march=native` 开启本机 AVX 指令向量化后，零拷贝模式从 0.44ms 级进一步稳定到 0.32ms 左右——这又是一个"编译参数影响跟语言标签一样大"的实例。）

为了验证"Rust 原生代码跑这段求和是不是快得多"，我还在同一台机器的 WSL Ubuntu 里用 `rustc 1.94.0 -O`（开启 LLVM 优化）编译了一段纯 Rust 循环，用 `std::hint::black_box` 防止编译器把循环结果直接常量折叠掉，同样先预热 20 次、每轮连续求和 50 次取平均，实测三轮结果为 **0.360 ms / 0.379 ms / 0.404 ms**（中位数 0.379 ms）。

这个数字放进上面的对比里特别能说明问题：

- Rust AOT 编译（0.379 ms 中位数）和 HotSpot C2 JIT 预热后的 Java（0.289 ms 中位数）处在**同一个 0.3 ms 量级**。两边都没有跨数量级的碾压优势。差异里还混着运行环境不同（Rust 跑在 WSL2 Linux 虚拟机内核 `5.15.133.1-microsoft-standard-WSL2` 下，Java 跑在 Windows 11 宿主下）和计时脚手架差异，不能据此下"Java 比 Rust 快"或"Rust 比 Java 慢"的结论；真正能下的结论是**连续内存上的简单整数累加，两边都早已逼近同一块 CPU 缓存带宽的上限**（10 MB 数组反复扫描，访问基本命中三级缓存而不是每次去主存 DRAM 搬）。
- 把这三组数字排在一起，瓶颈位置一目了然：连续内存求和本身约 0.3 ms，跨 JNI 空调用只要约 10 ns，但**逐行拷 2500 行数组要 1.44 ms、整块拷 10 MB 要 5.08 ms**——搬运数据的时间是纯计算时间的 5 到 17 倍。

这个实验直接量化了 cubk 那句"过海关"批评里的正确部分：**如果每生成一个区块就通过 JNI 往 native 搬一次几 MB 的 `int[][]`、或者每次调用都复制整块缓冲，那么 native 端计算省下来的零点几毫秒，会被边界拷贝的几毫秒一口吞掉。** 甚至在这个简单求和任务里，纯 Java C2 自动向量化的 0.29ms 把每次拷 10MB 数据的 C native 版 5.08ms 甩开了一个数量级——**换 C 或 Rust 写 native 代码救不了这种搬运方式**。

同样要把结论的边界说清楚，不能反过来误伤 CoreSwap 整体：

- 我的测试只是单线程纯数组求和，测量的是**数据进出 JVM 的边际成本**，不是 CoreSwap 的完整世界生成逻辑。
- CoreSwap v1.0.28 在批量预生成里依然比原版 Java 快了 1.26–1.3 倍，说明它靠多核并行拿到的新增吞吐大于 JNI 桥接带来的损耗。它没做到 10–20 倍，跟搬运开销大有关系，但不能据此说它"完全没用"。
- 正确的跨边界工程做法在测试里也很清楚：**减少边界往返次数（一次批量传一组区块，而不是每个小块来回几十次）、传连续扁平缓冲、复用输入输出缓冲区避免反复分配拷贝，在短临界区内完成指针访问或把可复用状态留在 native 侧持有句柄**。如果开发者在架构设计阶段没算清这笔搬运账，再好的 Rust 代码也白搭。

### 5.5 JIT、AOT、PGO 与"capabilities"：把第一篇文章的第一节校准一下

最后回头检查 cubk 在"为什么要重写"那节讲的 JVM 理论，哪些讲对了、哪些说满了：

- **JIT 确实能在热点代码上做到深度机器码优化。** Java 源码经 `javac` 编成 JVM 字节码（`.class`），HotSpot 起初用解释器或轻量编译（C1）执行，同时统计每个方法的调用次数、循环次数和分支命中情况（Profiling）。达到阈值的热点方法交给 C2 编译器生成高度优化的本地机器码：它敢把小函数直接内联掉、敢做逃逸分析（发现对象只在函数内部用就不去堆上分配、直接放栈或拆成寄存器变量）、敢根据"99% 运行时实际走的是分支 A"做激进假设优化。万一运行后发现当初假设不成立（比如加载了一个新 Mod 改变了多态类型分布），HotSpot 还能执行 **deoptimization（去优化）**，安全退回解释状态再重新编译。AOT 编译器在编译期看不到真实运行数据，确实做不了这么"量身定制"的激进假设。MC 这种大量短小的方块判断、数值计算、频繁对象创建（被逃逸分析消除）的"小而碎"负载，确实能吃 JIT 红利。
- **他说 AOT"无 PGO 时拿不到热点信息"是对的，但不能滑成"AOT 打不过 JIT"。** PGO（Profile-Guided Optimization，基于性能剖析的优化）需要先跑一遍代表性负载收集真实分支统计文件，再拿这个文件指导编译器做二次优化。Rust（`-C profile-generate` / `-C profile-use`）和 C/C++（`-fprofile-generate` / `-fprofile-use`）都能做 PGO。区别只是 JIT 在运行时自动做这件事、不用开发者手动跑两轮构建流程；一旦 AOT 做了充分 PGO，配合链接时优化（LTO），在不少计算密集负载上同样非常强。何况 AOT 还有 JIT 给不了的长处：**冷启动即达高性能（不用等预热）、没有运行期 JIT 编译抢 CPU 造成的卡顿尖峰、二进制里不用常驻 JIT 编译器与代码缓存**。Horizon 后面能拿出启动快和内存小的成绩，靠的就是这些实打实的系统特性。
- **"capabilities 是使用 Native 的唯一理由"这句话建议加半句修正。** cubk 的意思是：从纯算力角度看换语言没有意义，只有当 Java 运行时给不了你某种底层能力（capability）时才该上 Native——比如 LWJGL 通过 JNI 调操作系统/显卡的 OpenGL/Vulkan C 接口来创建窗口和绘图（Java 标准库不提供直接驱动 GPU 画 3D 的原生窗口接口），OpenAL 提供底层三维音频硬件接口。这个角度点破了 Java 需要 JNI 的核心原因。不过把"唯一理由"稍微放宽一点，工程上还有"需要无 GC 的硬实时确定性延迟""需要极紧凑的内存预算""需要调用现成的 Rust/C++ 专用算法库"等合理诉求。总体方向上，他反对"为了 Rust 而 Rust"是站得住的。

## 六、实际研究（二）：Horizon 的帧率罗生门与 Java Mod 护城河

第二篇回应文里吵得最凶的两件事——帧率到底有没有赢 Sodium、Rust 重写后能不能装 Java Mod——都有可以查证的原始材料，不需要听两边网友对喷。

### 6.1 Horizon 的真实定位：它不是 Mod，也不是盗版整合包

核对 Horizon 官方仓库 `https://github.com/horizon-rust/horizon` 的 main 分支 README（我查询时已更新到 Minecraft **26.4.1**，文章发表时是 26.3），先把事实核准：

- **它是从零重写的客户端 + 服务端实现：** 标题写的是 `Minecraft 26.4.1, rewritten from scratch in Rust. Play on existing worlds and servers.`（用 Rust 从零重写的 Minecraft，可在现有存档和服务器上玩）。它不基于 Mojang 的 Java 源码改包，许可证为 LGPL v3 或更高（早期部分代码沿用 MIT）。
- **它不含 Mojang 任何游戏文件：** README 写明用户必须自己有一份正版 `Minecraft: Java Edition`（并启动过一次对应版本），Horizon 安装后从你自己电脑里那份正版游戏里构建/提取资源（`It builds them from the game you bought`），支持 Windows、macOS、Linux（x64 / ARM64 等平台）。
- **它的 Mod 系统是自己另起炉灶的：** README 写的是 `Horizon's own mod system`（Horizon 自己的模组系统），模组商店提供 zoom（缩放）、minimap（小地图）等工具和光影包，官方横幅文案写的是 `a mod API to port your mods to Rust`——**一个供你把模组移植到 Rust 的 API**。这跟"直接装 Java `.jar`"是两回事。
- **官方首页大字宣传的数字：** `3.5x faster start than modded Java, 38 percent more FPS than Java with Sodium`（比装了性能模组的 Java 版启动快 3.5 倍，比 Java 版 + Sodium 帧率高 38%），底下标注了出处是 2026-10-29 在 Ryzen 7 9800X3D + RTX 5080 上做的官方测试。

### 6.2 帧率罗生门：OpenGL vs Vulkan 争议成立，但"只测挂机、打不过 Sodium"也要看证据范围

cubk 在两篇文章里关于 Horizon 性能说了两件事：第一，骂别人的测试场景是"在天坑乱斗里挂机"，不能算大型整合包场景；第二，在回应文里批评明月庄主"帧率是 Java 两倍"的真机视频没有控制图形后端——原版 Java 用 OpenGL，Horizon 用 Vulkan。他还断言"实际场景上 Horizon 打不过 Sodium"。

我把 Horizon 官方 benchmark 目录里的原始测试报告 `benchmarks/perf/windows-9800x3d-5080-2026-10-29.md` 拉下来逐行读了。结果比两边互骂有意思得多——**cubk 指出的 OpenGL/Vulkan 混杂因素在官方测试里确实存在（只是官方自己明说了），而官方测试的场景和 Sodium 对照组也跟"只能挂机"的指控不完全相符。**

#### 1. 官方 benchmark 到底怎么测的

官方文档写明的环境与方法（链接：`https://github.com/horizon-rust/horizon/blob/main/benchmarks/perf/windows-9800x3d-5080-2026-10-29.md`）：

- **硬件：** Ryzen 7 9800X3D（8 核 16 线程）、94 GB DDR5 内存、RTX 5080 显卡（驱动 617.42）、Windows 11 Pro、1280×720 分辨率窗口运行。
- **三组对照：**
  - `Horizon v0.2.97`：默认 **Vulkan** 图形后端。
  - `Vanilla 26.3`：原版 26.3 jar + Fabric Loader 0.19.5（为注入外部采样驱动），Java 25.0.5（Temurin），`-Xmx2G` 和官方 G1 GC 参数，**OpenGL 3.3** 图形后端。
  - `Vanilla + mods`：同样 Java 配置，装 **Sodium mc26.3-0.9.2、Lithium mc26.3-0.26.2、FerriteCore 9.0.0、ImmediatelyFast 1.17.1** 四款主流性能优化 Mod，**OpenGL 3.3**。
- **测试场景与纪律：** 用脚本 `tools/perf_bench.py` 控制角色在森林（forest）、山地（mountain）、海洋（ocean）、村庄（village）四种地形中以 **16 方块/秒的速度自动飞行 12 秒**，渲染距离分别测 RD 8、RD 16、RD 32，每个场景跑 3 局取均值并给出 95% 置信区间。测试脚本的看门狗规定：测试前 30 秒内机器 CPU 负载必须低于 15%，测试过程中若出现编译器进程（`rustc`/`cargo`/`link`）或外部进程 CPU 占用超过 15% 持续 10 秒，该局直接作废重跑（20 局里确实作废重跑了 2 局）。

#### 2. 官方测出来的具体数据（节选原始表格）

下表 FPS 单元格格式为：**平均帧 / 1% low / 0.1% low**（1% low 是统计最慢的 1% 帧所得的低帧指标，比平均帧更能反映卡顿感）：

| 渲染距离与地形 | Horizon v0.2.97 (Vulkan) | 原版 26.3 (OpenGL) | 原版 + Sodium 等性能 Mod (OpenGL) |
| --- | --- | --- | --- |
| RD 8 森林 | **3495** / 1295 / 859 | 2457 / 625 / 252 | 2425 / 733 / 250 |
| RD 8 村庄 | **2942** / 1271 / 839 | 2217 / 545 / 215 | 2104 / 577 / 196 |
| RD 16 山地 | **1961** / 537 / 297 | 1653 / 332 / 113 | 1500 / 408 / 140 |
| RD 16 村庄 | **1712** / 593 / 358 | 1218 / 318 / 127 | 1282 / 343 / 132 |
| RD 32 森林 | **1389** / 504 / 330 | 1203 / 228 / 108 | 929 / 313 / 129 |
| RD 32 海洋 | 1189 / **155** / **68** | **1223** / 236 / 99 | 1017 / **325** / **117** |

启动时间与内存占用（3 局均值）也有完整的官方记录：

| 指标（渲染距离） | Horizon v0.2.97 | 原版 26.3 | 原版 + Sodium 等 Mod |
| --- | --- | --- | --- |
| 启动到标题界面 / 进入世界（RD 8） | **3.0 s / 6.1 s** | 7.7 s / 13.9 s | 11.1 s / 17.6 s |
| 启动到标题界面 / 进入世界（RD 16） | **3.2 s / 7.2 s** | 7.7 s / 19.9 s | 10.8 s / 23.5 s |
| 稳态工作集内存（RD 16，任务管理器口径） | **1236 MB**（峰值 1459 MB） | 2300 MB（峰值 2540 MB） | 2327 MB（峰值 2496 MB） |
| 稳态工作集内存（RD 32） | **1730 MB** | 2799 MB | 2895 MB |

官方文档自己也把弱点写出来了：RD 32 海洋场景里，Horizon 的平均帧比 Sodium 组高，但 **1% low（155 vs 325）和 0.1% low（68 vs 117）明显低于装性能 Mod 的 Java 版**，且原版纯 Vanilla 的平均帧（1223）也略高于 Horizon（1189）。

#### 3. 把两边的证据放在一起，能得出什么公允结论

- **cubk 对"没控制图形 API 变量"的批评，在方法论上完全站得住，而且不只是第三方视频的问题。** Horizon 官方这份 benchmark 最后一句话原文就是：`Each game uses its own graphics API: Horizon Vulkan, vanilla OpenGL. That difference is part of what's compared.`（每个游戏用各自的图形 API：Horizon 用 Vulkan，原版用 OpenGL。这个差异属于本次比较内容的一部分。）Vulkan 相比老旧的 OpenGL 驱动开销低、多线程命令提交效率高，本身就是 Minecraft 画面表现的重要影响因素之一。所以即便 Horizon 平均帧跑赢 Sodium 组，这个收益也是**"新语言实现 + 原生 Vulkan 渲染器"打包后的整体收益**，不能单独归功于"Rust 语言替代 Java"。
- **但 cubk 说"测试场景是天坑挂机""实际场景打不过 Sodium"，也不能代表所有测试。** 至少从官方这份 106 行的原始测试记录看，场景是四种地形的持续高速飞行（对区块渲染和几何吞吐的压力比原地挂机大多了），并且明确测了包含 Sodium 在内的性能 Mod 组合；在 9800X3D + RTX 5080 这台机器上，多数地形和渲染距离下 Horizon 报告的平均帧和 1% low 都高于 Java 组，启动时间和工作集内存优势更是直接摆在表里。
- **关于 cubk 引用的反例视频：** 他在回应文里三次贴了一个叫《为什么Horizon是垃圾》的视频（YouTube `8E_6hNbzIIE` / B 站 `BV16tkkzGEhP`）来佐证"Horizon 打不过 Sodium"。我没有条件逐帧观看并复核这段视频的测试版本、分辨率、光影包设置和机器配置，因此按博客规则标记为**未核实**。这里只指出一个方法论事实：不同硬件（A 卡/N 卡/I 卡对 OpenGL 驱动支持差异极大）、不同光影设置、不同渲染距离下，两边的相对成绩完全可能反转。拿任何单一视频或单一测试报告宣称"全面吊打"或"完全打不过"都太粗糙；真正被证实的是**启动快、内存占用小**以及**特定条件下平均帧有竞争力，而低帧表现和光影/场景适应性还不稳定**。

### 6.3 Java Mod 护城河：Mixin、字节码注入与 `m_75327_` 到底是什么

第二篇回应文里我认为 cubk 讲得最硬核、也最值得展开给外行讲明白的一部分，就是 **Mixin 与字节码注入**。只要把这块听懂，你就能明白为什么 Horizon 帧率再高，Java 玩家和老牌整合包作者也很难搬家。

#### 1. 先搞懂 `m_75327_` 这种奇怪的名字是什么

Mojang 发布 Minecraft Java 版时，分发的是编译好的 `.jar` 文件（Java 字节码压缩包），而且做了**混淆（obfuscation）**保护：把原本有意义的类名、方法名、字段名（比如 `ImprovedNoise`、`sampleAndClamp`）全部替换成 `a`、`b` 或按稳定编号生成的短名字，把字节码体积压小、增加逆向理解难度。`m_75327_` 这种 `m_数字_` 格式是 SRG（Minecraft 社区的 MCP/Forge 系稳定命名表）风格的方法名映射格式——前面带 `m_`（method），后缀 `75327` 是该方法在映射表里的固定编号；字段名则常是 `f_数字_`，类名是 `C_数字_`。

为了让 Mod 作者能看懂代码，社区维护两套工具：一套叫**映射表（Mappings）**（如 Yarn、Mojang 官方映射 Mojmap、SRG 名表），负责把 `m_75327_` 翻译成人能读懂的方法名；另一套叫**反编译器/字节码工具**（如 CFR、ASM、ByteBuddy），负责把 `.jar` 里的字节码读出来甚至修改。而且**每次 Minecraft 版本更新，混淆名映射表里的编号都可能重新洗牌**，所以 Forge/Fabric 在加载 Mod 时还要做运行时重映射（runtime remapping），把 Mod 编译时写死的方法名重新对应到当前游戏版本的真实方法名上。这层机制纯纯依赖 JVM 的字节码与类加载体系。

#### 2. Mod 不是简单地"加几个方块"，而是往原版方法体内做外科手术：Mixin

很多刚接触 MC 的人以为装 Mod 就是运行游戏后调用几个 `registerBlock()` 接口加新物品。如果真是这样，兼容性会好解决得多。真实情况是：**大量 Mod 要改变原版自身的游戏行为**——比如优化原版光照算法、改变刷怪概率判定、修改区块生成某一步的返回值、调整原版物品合成逻辑。原版代码是闭源编译好的，作者没有 Mojang 源码仓库权限，怎么办呢？

靠 **Mixin**（Fabric/Sponge 系 Mod 生态通用的代码织入框架，配合 Forge/Fabric 的类加载转换钩子工作）。它的工作流程是：

1. Mod 作者写一小段 Java 类，用 `@Mixin(目标原版类.class)` 注解标明"我要改谁"，再用 `@Inject(method = "...", at = @At("HEAD"))`（方法入口注入）或 `@At("RETURN")`（返回前注入）、`@Redirect`（劫持某次方法调用）等注解标明"我要插在这个方法的哪一行附近"。
2. 游戏启动时，Fabric Loader 或 Forge 在 JVM 里挂上一个自定义的**类加载转换器（Class Transformer）**。JVM 即将把原版类（比如噪声采样类 `ImprovedNoise`）加载进内存、还没变成可执行类对象时，加载器先把它的原始字节码字节流拦下来。
3. 用 **ASM** 这种直接读写 JVM 字节码指令的库，按照 Mod 的 Mixin 规则，把 Mod 的字节码指令**硬生生缝进原版类的方法体中间**。原版类名、字段名、字节码偏移关系全都要对得上。
4. JVM 最终加载进内存的，已经是被改写过的新字节码版本。

用人类可读代码打个比方（伪代码示意，非真实反编译结果）：

```java
// 原版 ImprovedNoise 里的某个内部采样方法（假设混淆编号叫 m_75327_）
double m_75327_(double x, double y, double z) {
    double n = rawNoise(x, y, z);   // 原版内部计算步骤
    return n;                       // 原版在这里返回结果
}

// 某个 Mod 用 Mixin 在 @At("RETURN") 注入后，JVM 实际执行的逻辑变成了：
double m_75327_(double x, double y, double z) {
    double n = rawNoise(x, y, z);
    n = MyModHooks.modifyNoise(n, x, y, z); // Mod 织进来的钩子代码，原版源码里根本没有这行
    return n;
}
```

看到了吗？**Mod 依附的不是"输入 seed=123 输出某个数字"这个结果契约，而是原版代码内部的精确结构：哪个类、哪个混淆名方法、方法里哪一行调用了哪个子方法。** cubk 说"90% 以上的 Mod 使用 Mixin 注入字节码 patch 游戏"里的数字比例我没有独立统计验证，但 Mixin 和字节码注入是 MC Java Mod 的核心扩展机制这一点完全符合事实。

#### 3. 为什么 Rust 重写的 Horizon 接不住 Java Mod

把上面那套机制放到 Rust 编译出来的原生 `.exe`（Horizon）面前，三层墙全堵死了：

- **第一堵墙：指令格式完全不同。** Java Mod jar 里装的是 JVM 指令（`aload_0`、`invokevirtual`、`bipush` 这类操作码），只能在 JVM 里解释或 JIT 执行。Rust 编译出来的是 CPU 原生 x86-64/ARM64 机器码（`mov`、`call`、`jmp` 直接操作寄存器和内存地址），里面根本没有 JVM 类加载器、没有 `java.*` 类库、没有方法字节码。想在 Horizon 里跑 Java Mod，除非你额外内嵌一整个 JVM 并把原版 Java Minecraft 跑起来——那就等于在 Horizon 里又塞回了一整个 Java 版 MC，重写的意义直接清零。
- **第二堵墙：注入点（hook 点）根本不存在。** 刚才看到，Mod 注入的依据是"在 `ImprovedNoise` 类的方法 `m_75327_` 里、返回之前插入一段调用"。Horizon 是 Rust 程序员从零写的另一个程序，里面的噪声模块函数叫什么名、拆成几个内部函数、中间调用顺序是什么、有没有被 Rust 编译器内联展开，全都不一样。就算 Horizon 算出来的最终方块和原版摆得一模一样，Java Mod 要求挂载的那个"第 5 步函数调用处"在新程序里可能压根没单独存在过。
- **第三堵墙：asmjit 能救吗？** cubk 回应文里专门提了一个词：`asmjit`。`asmjit` 是一个用 C++ 写的底层机器码生成与汇编库（能在程序运行时把机器指令编码成字节写进内存执行），跟它类似的还有 Keystone、DynASM 等工具。为什么 cubk 说就算靠 asmjit 也难搞？你要用 asmjit 在原生二进制里打补丁，前提是你精确知道原版 Java 方法编译成机器码后的**函数入口地址、栈帧布局、对象在内存中的字段偏移、内联后哪段机器码对应原版哪行逻辑**——而 Rust 编译器做的内联、循环展开和内存重排早就把这些边界打散了，Mojang 每次更新 Java 版本，Java 侧混淆映射能靠工具自动对齐，Rust 原生侧没有任何现成的映射协议能自动对应上。这就是他说"除非 1:1 模拟原版所有指令对照关系再去 patch"的技术含义。

#### 4. 社区里的神来一笔：Stannum 项目的 README 把这个道理讲成了段子

我在查相关讨论时搜到一个很有意思的开源仓库 `https://github.com/StannumMC/Stannum`（一个 Forge 47.x 性能优化 Mod，README 自称"100% 由 AI 编写"）。它的 README 专门拿 cubk 这篇文章整活自嘲，里面有一段原话比很多严肃讨论都讲得透彻。作者设想他把地形生成用 Rust 重写好了，拿同一个种子进世界：

> 山还在原来的位置，河还在原来的位置，连你家门口那块不知道为什么浮在天上的石头都还浮在天上。有个模组进来以后看都不看一眼，张嘴就问我，`ImprovedNoise` 的 `m_75327_` 里面怎么没调 `m_164317_` 了？

`ImprovedNoise` 是 MC 原版噪声采样器的类名，那段引文直译就是：**"我辛辛苦苦把算出来的地形摆得跟原版一模一样，你管我内部调用哪个函数干什么？"——旁边那个 Mod 回答：因为我就钩在 `m_164317_` 这个内部子函数上！你不调用它，我的功能就不生效。**

这段话把"外部行为一致（黑盒输入输出等价）"和"内部可扩展契约一致（白盒调用结构兼容）"的区别讲得明明白白，也正好跟前面查到的 CoreSwap README 细节对上了：**CoreSwap 为什么只把底层的噪声密度计算拿走，而把 features（矿物、树木放置）和 carvers（洞穴雕刻）留给原版 Java？** 因为 Mod 作者最喜欢 hook 那些上层生成步骤；底层纯数学噪声往前算一步相对独立，上层装饰放置跟 Mod 钩子缠得极深。CoreSwap 这种"底层原生 + 上层留 Java"的折中路线，付出的性能代价更小地保住了 Mod 钩子，而 Horizon 那种全量重写路线则从架构上就放弃了这条路。

那"罗马不是一天建成的，以后总能兼容 Java Mod"这句话是不是完全没希望？客观地说要分两层：

- **让新玩家能在 Horizon 上玩到新模组：可以，而且已经在做。** 只要 Horizon 把自己的 Rust/WASM Mod API 和模组商店做好，作者愿意为 Horizon 平台重写自己的 Mod（很多模组功能在别的游戏引擎里也要重写一遍），生态就能慢慢长出来——这跟基岩版addons/市场能发展起来是一个道理。cubk 回应文里承认 Horizon 确实能装"他们自己移植的少量模组"，他否认的是"这等于兼容 Java Mod 生态"。
- **让市面上现成的几万个 Java Mod `.jar` 文件不改代码直接在 Horizon 里跑起来：在脱离 JVM 的前提下基本不可行。** 这不是努不努力、时间够不够的问题，而是字节码格式与动态织入架构的根本差异。所以评价 Horizon 更公允的说法是：**它是一个有潜力的"新生态重写客户端"，而不是一个能平替现有 Java 整合包生态的"高性能 Java 版"。** cubk 在"它短期替代不了 Java 版 Mod 生态"这个大判断上是对的。

### 6.4 两篇原文论点的证据校准表

读完整篇原文、回应文、项目 README、官方 benchmark 和本地实验后，我把 cubk 的主要主张按证据强度分了档，方便以后面试或讨论时准确引用，而不是复述粗口：

| cubk 的主张 | 核查结论 | 关键证据 / 依据 |
| --- | --- | --- |
| 换编程语言本身不会给 MC 带来数量级性能飞跃 | **成立（就本次案例而言）** | CoreSwap 官方 README 报告对原版 Java 批量预生成提速约 1.26–1.3×，且说明主要来自工作通道从约 1.4 核并行化到约 11.6 核；Horizon 的提升同时混杂了 Vulkan 渲染后端因素。 |
| CoreSwap 有 10–20 倍、逐位一致等宣传与实际有出入 | **有官方 README 数据支撑其质疑方向** | 早期视频宣传 10–20 倍与 C++ 逐位一致；v1.0.28 README 主世界方块一致率为约 99.0%，仅部分维度/阶段做到逐位一致。 |
| CoreSwap README 拉踩 Paper、Cuberite 等社区项目 | **属实** | 官方 README 原表格含 `Paper ... Still Java — treats symptoms, not causes` 等对比文案。 |
| 大量跨 JNI `int[][]` 数据交换会带来沉重搬运开销 | **方向成立，本地实验证实拷贝与调用的量级差** | 本机 10MB 求和测试：纯 Java 0.29ms，JNI 零拷贝 0.32ms，JNI 整块拷贝 5.08ms，JNI 2500 行拷贝 1.44ms；说明减少拷贝与调用次数是核心，跟 Native 用什么语言无关。 |
| CoreSwap 把 JSON 落盘给 Native 解析属于低效传话 | **存疑，存在混淆冷/热路径之嫌** | MC 1.18+ 原版地形配置本身是 JSON 数据驱动；CoreSwap README 说明打包了 849 个 worldgen dataset 文件及 JSON→原生代码转译器。未审计源码确认热路径是否反复读盘，故不能照单全收。 |
| Horizon 帧率对比没控制 OpenGL vs Vulkan 变量 | **成立，官方 benchmark 也承认该混杂因素** | Horizon 官方 2026-10-29 测试报告写明 Horizon 用 Vulkan、原版与性能 Mod 组用 OpenGL 3.3，并在文末声明该差异属于被比较内容的一部分。 |
| 测试 Horizon 的场景就是"天坑挂机"，实际打不过 Sodium | **证据不足，不能作为普遍结论** | 官方测试包含四种地形 16 方块/秒飞行与 Sodium 组对照，在 9800X3D+RTX5080 上报告多数场景平均帧高于 Sodium 组；cubk 另引用的第三方反例视频本文未复核原条件。 |
| JIT 在 MC 的小碎负载下有优势，Java 字节码预热后也是机器码 | **基本成立，但对 AOT 略显轻视** | HotSpot Profiling + C2 内联/逃逸分析属实；AOT 也能做 PGO，且 AOT 在冷启动（Horizon 快约 2.4–3.8 倍）与稳态内存上有真实优势。 |
| 内存安全就是包装过的生命周期，跟 AutoCloseable / try-with-resources 一样 | **不准确** | `try-with-resources` 只自动调 `close()`，Java 编译器不阻止关闭后继续使用引用，也不做跨线程借用排他检查；Rust 的所有权与借用检查在编译期静态证明引用有效与数据竞争安全。 |
| Java Mod 依赖 Mixin 字节码注入，Rust 重写很难直接兼容 | **成立（针对"直接运行现有 Java Mod jar"这一目标）** | Java Mod 注入依赖 JVM 字节码格式、类加载转换与原版方法调用点；Rust AOT 原生代码两者皆无。但 Horizon 自建 Rust Mod 新生态在逻辑上可行。 |

## 七、下一步

这次查下来，我原先"Rust 牛在内存安全、但其他语言也就那样"的模糊印象具体了很多，可以收成四条以后能直接用的判断：

1. **性能分析先找瓶颈物理位置，再谈换语言。** 先看 Profile 告诉你是算力不够、内存分配频繁、GC 回收、I/O 等待，还是 GPU 渲染管线/驱动瓶颈。CoreSwap 的大头收益来自把 1.4 核串行变成 11.6 核并行，而不是 Rust 编译器 magic。如果瓶颈是串行调度，用 Java 写多线程同样能吃到多核。
2. **跨语言边界看数据怎么过，不看过边界的函数叫什么名字。** 本地 JNI 实验已经用数字说话：进一次 native 函数只要约 10 ns，搬 10 MB 数据拷贝就要约 5 ms。只要方案里出现"高频调用 + 大块数组反复拷贝"或"热路径落盘 JSON 序列化"，先把边界改成粗粒度批量调用、扁平缓冲复用、指针短临界区，收益往往大于换语言。
3. **看生态兼容性，先问它依赖的是结果还是内部钩子。** 只要一个平台靠字节码注入（MC Mod、Java Agent）、动态代理/反射、C ABI 插件接口吃饭，那么"我重写后外部行为一致"远不等于"老插件还能用"。核对新实现是否保留了插件挂载的内部调用点与重映射机制，比看跑分重要得多。
4. **Rust 的要义是"用编译期约束换无 GC 与内存安全"，不是"性能神药"。** 它真正独占的位置是：既想要 C/C++ 那样的无 GC 确定性析构、紧凑内存与零成本抽象，又不愿让悬垂指针和数据竞争活到生产环境。为此付的账单是更陡的学习曲线、更长的编译时间和更严格的所有权结构设计。Python 靠底层 Native/GPU kernel 绕开 GIL 统治科研、JS 靠浏览器事件循环与 DOM 入口统治前端、Go 靠 runtime 调度 goroutine 和单二进制部署统治云原生工具——各门语言的位置都是这套机制与生态共同决定的。

如果以后要对 CoreSwap 的 JSON 落盘下结论，把仓库 `worldgen-core` 和 `java-core` 克隆下来用 `grep -rn "\.json"` 配合调用点定位做一次静态数据流追踪，确认 JSON 到底出现在启动路径还是每区块循环里；若要精确对比 Rust AOT 与 Java JIT 的纯计算吞吐，把 Rust 基准二进制与 Java 基准放在同一个 OS 环境下跑 JMH / `criterion` 多轮统计。

---

## 附录 A：本地 JNI 与 Go 实验源码及复现命令

本机环境：CPU `13th Gen Intel(R) Core(TM) i9-13900HX`，内存约 64 GB，OS `Windows 11`（`10.0.26200`）；Java `Oracle JDK 21.0.4`（HotSpot）；C 编译器 `MinGW-W64 gcc 13.2.0`；Go `go1.26.1 windows/amd64`。

### A.1 Go 数据竞争检测

`race_demo.go` 见 3.4 节正文，运行命令：

```bash
go run -race race_demo.go
```

### A.2 JNI 数组拷贝与零拷贝对照实验

`BridgeBench.java`：

```java
public class BridgeBench {
    static { System.loadLibrary("bridgebench"); }
    public native long sumFlatCopy(int[] a);
    public native long sumFlatCritical(int[] a);
    public native long sum2DCopy(int[][] rows);
    public native long noopCall();

    static long sumFlatJava(int[] a) {
        long s = 0;
        for (int i = 0; i < a.length; i++) s += a[i];
        return s;
    }
    static long sum2DJava(int[][] rows) {
        long s = 0;
        for (int[] r : rows) for (int v : r) s += v;
        return s;
    }
    static long noopJava() { return 42L; }

    public static void main(String[] args) {
        int N = 2_500_000;
        int ROWS = 2500, COLS = 1000;
        int[] flat = new int[N];
        int[][] rows = new int[ROWS][COLS];
        for (int i = 0; i < N; i++) flat[i] = i;
        for (int i = 0; i < ROWS; i++)
            for (int j = 0; j < COLS; j++) rows[i][j] = i * COLS + j;

        BridgeBench b = new BridgeBench();
        for (int w = 0; w < 20; w++) {
            b.sumFlatCopy(flat); b.sumFlatCritical(flat); b.sum2DCopy(rows);
            sumFlatJava(flat); sum2DJava(rows);
        }

        for (int round = 1; round <= 3; round++) {
            long iters = 50;
            long t0 = System.nanoTime(); for (int k=0;k<iters;k++) b.sumFlatCopy(flat); long t1 = System.nanoTime();
            long t2 = System.nanoTime(); for (int k=0;k<iters;k++) b.sumFlatCritical(flat); long t3 = System.nanoTime();
            long t4 = System.nanoTime(); for (int k=0;k<iters;k++) sumFlatJava(flat); long t5 = System.nanoTime();
            long t6 = System.nanoTime(); for (int k=0;k<iters;k++) b.sum2DCopy(rows); long t7 = System.nanoTime();
            long t8 = System.nanoTime(); for (int k=0;k<iters;k++) sum2DJava(rows); long t9 = System.nanoTime();
            long t10 = System.nanoTime(); long s=0; for (int k=0;k<1_000_000;k++) s+=b.noopCall(); long t11 = System.nanoTime();
            long t12 = System.nanoTime(); for (int k=0;k<1_000_000;k++) s+=noopJava(); long t13 = System.nanoTime();
            if (s == Long.MIN_VALUE) throw new AssertionError();
            System.out.printf("round %d | JNI flat(copy) %.3f ms | JNI flat(critical) %.3f ms | Java flat %.3f ms | JNI 2D(2500xcopy) %.3f ms | Java 2D %.3f ms | JNI noop %.2f ns | Java noop %.2f ns%n",
                round, (t1-t0)/iters/1e6, (t3-t2)/iters/1e6, (t5-t4)/iters/1e6,
                (t7-t6)/iters/1e6, (t9-t8)/iters/1e6, (t11-t10)/1e6, (t13-t12)/1e6);
        }
    }
}
```

`bridgebench.c`（头文件函数名跟 Java 类对应）：

```c
#include <jni.h>

JNIEXPORT jlong JNICALL Java_BridgeBench_sumFlatCopy(JNIEnv *env, jobject self, jintArray arr) {
    jsize len = (*env)->GetArrayLength(env, arr);
    jint *p = (*env)->GetIntArrayElements(env, arr, NULL);
    jlong sum = 0;
    for (jsize i = 0; i < len; i++) sum += p[i];
    (*env)->ReleaseIntArrayElements(env, arr, p, JNI_ABORT);
    return sum;
}

JNIEXPORT jlong JNICALL Java_BridgeBench_sumFlatCritical(JNIEnv *env, jobject self, jintArray arr) {
    jsize len = (*env)->GetArrayLength(env, arr);
    jint *p = (*env)->GetPrimitiveArrayCritical(env, arr, NULL);
    jlong sum = 0;
    for (jsize i = 0; i < len; i++) sum += p[i];
    (*env)->ReleasePrimitiveArrayCritical(env, arr, p, JNI_ABORT);
    return sum;
}

JNIEXPORT jlong JNICALL Java_BridgeBench_sum2DCopy(JNIEnv *env, jobject self, jobjectArray rows) {
    jsize nrows = (*env)->GetArrayLength(env, rows);
    jlong sum = 0;
    for (jsize r = 0; r < nrows; r++) {
        jintArray row = (jintArray)(*env)->GetObjectArrayElement(env, rows, r);
        jsize len = (*env)->GetArrayLength(env, row);
        jint *p = (*env)->GetIntArrayElements(env, row, NULL);
        for (jsize j = 0; j < len; j++) sum += p[j];
        (*env)->ReleaseIntArrayElements(env, row, p, JNI_ABORT);
        (*env)->DeleteLocalRef(env, row);
    }
    return sum;
}

JNIEXPORT jlong JNICALL Java_BridgeBench_noopCall(JNIEnv *env, jobject self) {
    return 42LL;
}
```

Windows 下用 MinGW gcc 编译与运行（假设 JDK 装在 `D:\jdk-21.0.4`）：

```bash
javac BridgeBench.java
gcc -O3 -march=native -shared -ID:/jdk-21.0.4/include -ID:/jdk-21.0.4/include/win32 bridgebench.c -o bridgebench.dll
java -Djava.library.path=. -cp . BridgeBench
```

## 附录 B：在 WSL Ubuntu（rustc 1.94.0）复跑 Rust 补充验证的完整脚本

以下脚本已在 WSL Ubuntu（`rustc 1.94.0 (4a4ef493e 2026-03-02)`）实际跑通并产出了正文中的日志。它只用 `rustc` 单文件编译（不调用 Cargo，不碰 Cargo 缓存和项目目录），所有源码、可执行文件和中间产物都放在 `mktemp` 创建的 `/tmp/rust-blog-exp-*` 目录里，跑完后先执行 `cleanup` 删除该目录并校验目录确实不存在，最后才打印日志：

```bash
#!/usr/bin/env bash
set -u
if [ -f "$HOME/.cargo/env" ]; then source "$HOME/.cargo/env"; fi

WORK="$(mktemp -d /tmp/rust-blog-exp-XXXXXX)"
OUT_ABS="/mnt/d/MyLab/Hugo/bubblevan.github.io/.blog-state/rust-minecraft/wsl_rust_results.txt"
cleanup() {
    case "$WORK" in
        /tmp/rust-blog-exp-*) rm -rf -- "$WORK" ;;
    esac
}
trap cleanup EXIT
cd "$WORK"

{
echo "=== WSL Rust environment ==="
rustc --version
uname -a

echo ""
echo "=== [1] use after move (expected E0382) ==="
cat > move_use.rs <<'EOF'
fn main() {
    let s1 = String::from("world");
    let s2 = s1;
    println!("{}", s1);
}
EOF
rustc --edition 2021 move_use.rs -o move_use 2>&1
echo "exit_code=$?"

echo ""
echo "=== [2] mutable and immutable borrow overlap (expected E0502) ==="
cat > borrow_conflict.rs <<'EOF'
fn main() {
    let mut s = String::from("mc");
    let r1 = &s;
    let r2 = &s;
    let r3 = &mut s;
    println!("{}, {}, {}", r1, r2, r3);
}
EOF
rustc --edition 2021 borrow_conflict.rs -o borrow_conflict 2>&1
echo "exit_code=$?"

echo ""
echo "=== [3] missing lifetime specifier on return signature (actual E0106) ==="
cat > dangling_lifetime.rs <<'EOF'
fn bad_return() -> &String {
    let local = String::from("short life");
    &local
}
fn main() { println!("{}", bad_return()); }
EOF
rustc --edition 2021 dangling_lifetime.rs -o dangling_lifetime 2>&1
echo "exit_code=$?"
# 若要触发 E0515（cannot return reference to local variable），给签名显式加上生命周期参数：
# fn bad_return<'a>() -> &'a String { ... }

echo ""
echo "=== [4] sharing Rc across threads (expected E0277) ==="
cat > rc_not_send.rs <<'EOF'
use std::rc::Rc;
use std::cell::RefCell;
use std::thread;
fn main() {
    let counter = Rc::new(RefCell::new(0));
    for _ in 0..2 {
        let c = Rc::clone(&counter);
        thread::spawn(move || {
            *c.borrow_mut() += 1;
        });
    }
}
EOF
rustc --edition 2021 rc_not_send.rs -o rc_not_send 2>&1
echo "exit_code=$?"

echo ""
echo "=== [5] Arc + Mutex shared state across 4 threads ==="
cat > arc_mutex.rs <<'EOF'
use std::sync::{Arc, Mutex};
use std::thread;
fn main() {
    let counter = Arc::new(Mutex::new(0));
    let mut handles = vec![];
    for _ in 0..4 {
        let c = Arc::clone(&counter);
        handles.push(thread::spawn(move || {
            for _ in 0..10_000 {
                let mut n = c.lock().unwrap();
                *n += 1;
            }
        }));
    }
    for h in handles { h.join().unwrap(); }
    println!("final counter = {}", *counter.lock().unwrap());
}
EOF
rustc --edition 2021 -O arc_mutex.rs -o arc_mutex 2>&1 && ./arc_mutex
echo "exit_code=$?"

echo ""
echo "=== [6] deterministic Drop / RAII order at scope exit ==="
cat > drop_order.rs <<'EOF'
struct Guard(&'static str);
impl Drop for Guard {
    fn drop(&mut self) { println!("drop: {} released", self.0); }
}
fn main() {
    let _outer = Guard("outer");
    {
        let _a = Guard("inner-a");
        let _b = Guard("inner-b");
        println!("leaving inner block...");
    }
    println!("leaving main...");
}
EOF
rustc --edition 2021 drop_order.rs -o drop_order 2>&1 && ./drop_order
echo "exit_code=$?"

echo ""
echo "=== [7] Rust native flat sum 10MB loop (-O, black_box) ==="
cat > sum_bench.rs <<'EOF'
use std::time::Instant;
use std::hint::black_box;
fn sum_flat(a: &[i32]) -> i64 {
    let mut s: i64 = 0;
    for &v in a { s += v as i64; }
    s
}
fn main() {
    let v: Vec<i32> = (0..2_500_000).collect();
    for _ in 0..20 { black_box(sum_flat(black_box(&v))); }
    for _round in 1..=3 {
        let t0 = Instant::now();
        let mut acc = 0i64;
        for _ in 0..50 { acc += black_box(sum_flat(black_box(&v))); }
        let ms = t0.elapsed().as_secs_f64() * 1000.0 / 50.0;
        println!("round {}: avg sum_flat = {:.3} ms (checksum={})", _round, ms, acc);
    }
}
EOF
rustc --edition 2021 -O sum_bench.rs -o sum_bench 2>&1 && ./sum_bench
echo "exit_code=$?"
} > "$OUT_ABS" 2>&1

cd /
cleanup
trap - EXIT
cat "$OUT_ABS"
if [ -d "$WORK" ]; then
    echo "WSL_TEMP_DIR_STILL_EXISTS=$WORK"
    exit 1
else
    echo "WSL_TEMP_DIR_CLEANED=OK ($WORK)"
fi
```

> 复跑注意：把上面脚本里的 `OUT_ABS="/mnt/d/MyLab/Hugo/bubblevan.github.io/.blog-state/rust-minecraft/wsl_rust_results.txt"` 配合最后的 `"$OUT_ABS"` 使用时，请在脚本开头定义 `OUT_ABS="$(pwd)/wsl_rust_results.txt"` 并放在 `cd "$WORK"` **之前**（确保日志写到临时目录之外，否则删临时目录时会把日志一起删掉）。我在 `.blog-state/rust-minecraft/run_wsl_exp.sh` 里实际运行时把 `OUT` 写死成了 `/mnt/d/MyLab/Hugo/bubblevan.github.io/.blog-state/rust-minecraft/wsl_rust_results.txt`（Windows 盘路径），所以日志留在了 WSL 外的 Windows 目录里。

在正文之外补充几条外部参考链接，方便复查：

- CoreSwap 官方仓库：[github.com/unknowbug/CoreSwap](https://github.com/unknowbug/CoreSwap)
- Horizon 官方仓库：[github.com/horizon-rust/horizon](https://github.com/horizon-rust/horizon)
- Horizon 2026-10-29 官方测试报告：[windows-9800x3d-5080-2026-10-29.md](https://github.com/horizon-rust/horizon/blob/main/benchmarks/perf/windows-9800x3d-5080-2026-10-29.md)
- Fortran benchmark 考据原文：[Fortran out here impressing](https://roopekj.github.io/blog/2025/02/16/fortran-out-here-impressing.html)
- cubk 回应文中提到的反例视频（本文未复核原片测试条件）：[B 站 BV16tkkzGEhP](https://www.bilibili.com/video/BV16tkkzGEhP)
- 文中引用玩梗的 Forge Mod README：[Stannum](https://github.com/StannumMC/Stannum)

