---
title: "第07讲：二叉树的层序遍历 BFS"
weight: 7
description: "二叉树广度优先搜索（BFS）完整讲解，含 102/103/513 三题交互实验台、万能模板、11 道迁移练习与掌握度自测。"
---

# LeetCode Hot 100 算法专项 · 第 07 / 27 讲：二叉树的层序遍历 BFS

前面四讲我们一直在学习二叉树的 DFS（深度优先搜索），这一讲开始学习另外一种非常重要的遍历方式。

**BFS（Breadth-First Search，广度优先搜索）。**

本讲的重点是解决以下几个问题。

- 为什么 DFS 使用栈，而 BFS 使用队列？
- 为什么 BFS 需要两层循环？
- 如何区分当前层和下一层？
- 如何控制节点的访问顺序与答案的输出顺序？
- 为什么某些 BFS 题目甚至不需要记录层数？

你之前要求保留的交互组件，这次整合为下面的 BFS 实验台。可以切换三道主讲题，逐步观察节点访问、队列变化、每层答案以及完成情况。

{{< leetcode-bfs-lab >}}

---

## 一、为什么 BFS 要使用队列？

DFS 会沿着一个方向不断深入，直到遇到空节点之后再逐层返回。BFS 则优先处理距离根节点最近的节点。

```text
3
            /   \
           9     20
          /     /  \
         8     15   7
              /
             6
```

| 遍历方式 | 访问顺序 |
| --- | --- |
| 前序 DFS | 3, 9, 8, 20, 15, 6, 7 |
| 层序 BFS | 3, 9, 20, 8, 15, 7, 6 |

### 从最自然的思路出发

假设访问完节点 3，将它的孩子 9 和 20 暂时保存。接下来访问 9 时，又发现了它的孩子 8。

```text
访问 3 后：[9, 20]
访问 9 后：[20, 8]
```

20 应该比 8 更早访问，因为 20 在第二层，而 8 在第三层。

所以我们希望更早加入的数据更早取出。这正是队列的先进先出 FIFO 性质。

```python
from collections import deque

q = deque([root])
node = q.popleft()
q.append(node.left)
q.append(node.right)
```

上面展示的是三个基本操作。真正写代码时，还需要判断左右孩子是否存在。

> 核心直觉 先发现的节点先处理，后来发现的孩子排到队尾。

### 与单调队列有什么区别？

| 对比 | BFS 队列 | 单调队列 |
| --- | --- | --- |
| 保存内容 | 待访问节点 | 有效候选元素 |
| 队头 | 取出待访问节点 | 删除过期元素 |
| 队尾 | 加入新节点 | 淘汰并加入 |
| 是否维护大小关系 | 否 | 是 |

---

## 二、102. 二叉树的层序遍历

[力扣原题 ↗](https://leetcode.cn/problems/binary-tree-level-order-traversal/)
 `Hot 100 · 中等 · P0` 

### 2.1 题目描述

给定二叉树的根节点，按照从上到下、每层从左到右的顺序返回节点值。不同层需要分别放在不同的列表中。

```text
输入：[3,9,20,null,null,15,7]

输出：
[
    [3],
    [9,20],
    [15,7]
]
```

### 2.2 先写最普通的 BFS

暂时不考虑分层，先想办法按顺序访问所有节点。

```python
if not root:
    return []

q = deque([root])
ans = []

while q:
    node = q.popleft()
    ans.append(node.val)

    if node.left:
        q.append(node.left)

    if node.right:
        q.append(node.right)
```

得到的结果是一个一维列表。

```text
[3, 9, 20, 15, 7]
```

这个遍历顺序没有问题，但题目需要区分不同的层。如何知道一层什么时候结束？

### 2.3 最重要的技巧：提前记录当前层大小

假设当前队列为 [9,20]，说明这一层共有两个节点。我们只要提前记住 2，处理完两个节点之后就结束这一层。

```python
size = len(q)

for _ in range(size):
    node = q.popleft()
```

即使处理过程中有新节点入队，当前这轮 for 仍然只执行 size 次。

这时你就应该理解为什么 BFS 层序遍历需要两层循环了。

> 外层 while 控制还有没有下一层。 内层 for 控制当前层需要处理多少个节点。

### 2.4 如何从空白开始书写？

① 处理空树并初始化队列。

```python
if not root:
    return []

q = deque([root])
ans = []
```

② 每轮外层循环开始时，创建本层的结果列表。

```python
while q:
    size = len(q)
    level = []
```

③ 遍历当前层，取出节点并记录其值。

```python
for _ in range(size):
    node = q.popleft()
    level.append(node.val)
```

④ 子节点从左到右依次入队。

```python
if node.left:
    q.append(node.left)

if node.right:
    q.append(node.right)
```

⑤ 当前层处理完毕，将结果加入总答案。

```text
ans.append(level)
```

特别注意这一行的缩进。它需要写在 for 外面、while 里面。

### 2.5 面试标准代码

```python
from collections import deque

class Solution:
    def levelOrder(self, root):
        if not root:
            return []

        q = deque([root])
        ans = []

        while q:
            size = len(q)
            level = []

            for _ in range(size):
                node = q.popleft()
                level.append(node.val)

                if node.left:
                    q.append(node.left)

                if node.right:
                    q.append(node.right)

            ans.append(level)

        return ans
```

### 2.6 为什么这个算法正确？

可以利用上一讲的归纳思维。第一轮开始时，队列只有根节点，恰好是第一层的所有节点。

假设某轮开始时，队列恰好包含这一层的所有节点，并且从左到右排列。处理完恰好 size 个节点后，原有的节点已经全部出队，新加入的都是它们的孩子，依然从左到右排列。

因此下一轮开始时，队列就恰好包含下一层所有节点。这个性质会一直保持到队列为空。

### 2.7 为什么双层循环还是 O(n)？

每一个节点只入队一次、出队一次。内层循环的累计执行次数恰好为节点总数 n。

```text
第一层：1 次
第二层：2 次
第三层：4 次
第四层：8 次

总计：1 + 2 + 4 + 8 = 15 次
```

时间复杂度 O(n)，辅助空间 O(w) ，其中 w 为树的最大宽度。队列在过渡阶段可能同时保存本层和下一层的部分节点，但仍然为 O(w)。若计入返回结果，总额外空间为 O(n)。

### 2.8 三个容易出现的错误

<details>
<summary><strong>错误一：为什么不能直接使用 list.pop(0)？</strong></summary>

Python 的 list 是动态数组，删除首元素需要移动后面的元素，开销为 O(n)。在很宽的树中可能把整个算法拖慢到 O(n²)。deque.popleft() 是 O(1)。

</details>

<details>
<summary><strong>错误二：为什么不能用 while q 处理内层循环？</strong></summary>

如果子节点不断入队，内层循环就会继续处理下一层，最终可能一次性遍历整棵树，丢失分层信息。

</details>

<details>
<summary><strong>错误三：for _ in range(len(q)) 会动态变化吗？</strong></summary>

不会。Python 在进入 for 循环时计算一次 range(len(q))，因此它与提前记录 size 的写法等价。第一轮推荐显式写 size，方便理解。

</details>

---

## 三、103. 二叉树的锯齿形层序遍历

[力扣原题 ↗](https://leetcode.cn/problems/binary-tree-zigzag-level-order-traversal/)
 `中等 · P0` 

### 3.1 题目描述

第一层从左往右输出，第二层从右往左输出，第三层再从左往右输出，依此交替。

```text
3               →
        /   \
       9     20           ←
            /  \
           15   7         →

输出：
[[3], [20,9], [15,7]]
```

### 3.2 先判断模板中哪些地方需要改变

题目依然要求层序遍历，因此 102 题的队列与两层循环可以原封不动地保留。

| 操作 | 是否修改 |
| --- | --- |
| 初始化 deque | 否 |
| 记录当前层大小 | 否 |
| 依次出队 | 否 |
| 左孩子、右孩子入队 | 否 |
| 当前层答案的排列方式 | 是 |

这道题最容易过度设计。我们完全可以保持实际遍历顺序不变，只在保存答案时改变本层的输出顺序。

### 3.3 如何判断这一层需要反转？

假设答案列表已经保存两层，那么当前层的下标就是 2。因为答案列表的长度恰好等于已经处理的层数，所以无需单独维护层号。

```python
if len(ans) % 2 == 1:
    level.reverse()
```

这里使用从 0 开始的层号。

| 层号 | 原始访问结果 | 最终输出 |
| --- | --- | --- |
| 0 | [3] | [3] |
| 1 | [9,20] | [20,9] |
| 2 | [15,7] | [15,7] |

### 3.4 面试标准代码

```python
from collections import deque

class Solution:
    def zigzagLevelOrder(self, root):
        if not root:
            return []

        q = deque([root])
        ans = []

        while q:
            size = len(q)
            level = []

            for _ in range(size):
                node = q.popleft()
                level.append(node.val)

                if node.left:
                    q.append(node.left)

                if node.right:
                    q.append(node.right)

            if len(ans) % 2 == 1:
                level.reverse()

            ans.append(level)

        return ans
```

### 3.5 额外反转会不会导致 O(n²)？

不会。一次反转耗时与这一层的节点数成正比，每个节点最多参与一次反转。

```text
访问全部节点：O(n)
反转部分层：最多 O(n)

总时间：O(n)
```

辅助空间仍然为 O(w)。这已经是面试中的最优时间复杂度。

### 3.6 面试官要求不使用 reverse 怎么办？

可以提前创建当前层的数组，然后根据奇偶性决定每个元素应该写入哪个位置。

```python
level = [0] * size

for i in range(size):
    node = q.popleft()

    if len(ans) % 2 == 0:
        idx = i
    else:
        idx = size - 1 - i

    level[idx] = node.val

    # 左右孩子正常入队
```

例如当前层共有四个节点，逆序下标之间的对应关系如下。

```text
访问位置 i：  0  1  2  3
写入位置：    3  2  1  0

idx = size - 1 - i
```

也可以使用另一个 deque，通过 append 与 appendleft 控制本层输出顺序。注意不要反复调用普通列表的 insert(0,x)，它需要移动已有元素。

> 迁移口诀 队列正常走，答案按层翻。

---

## 四、513. 找树左下角的值

[力扣原题 ↗](https://leetcode.cn/problems/find-bottom-left-tree-value/)
 `中等 · P0` 

### 4.1 题目描述

给定非空二叉树，返回最后一层最左侧节点的值。

```text
1
           /   \
          2     3
         /     / \
        4     5   6
             /
            7

答案：7
```

为什么不是 4？因为 7 比 4 更深。题目首先要求最深，其次才要求最左。

### 4.2 解法一：直接套用 102 的模板

如果使用从左到右的层序遍历，每一层第一个出队的节点就是该层最左侧的节点。

但是我们只需要最后一层的答案，因此可以不断覆盖同一个变量。

```python
ans = root.val

while q:
    size = len(q)

    # 当前层最左侧节点
    ans = q[0].val

    for _ in range(size):
        # 正常执行 BFS
```

为什么在 for 循环之前访问 q[0]？因为此时队列中恰好是当前层的全部节点，并且已经从左到右排序。

### 完整基础解法

```python
from collections import deque

class Solution:
    def findBottomLeftValue(self, root):
        q = deque([root])
        ans = root.val

        while q:
            size = len(q)
            ans = q[0].val

            for _ in range(size):
                node = q.popleft()

                if node.left:
                    q.append(node.left)

                if node.right:
                    q.append(node.right)

        return ans
```

### 4.3 解法二：能不能省掉分层循环？

回忆第 04 讲的 199 题右视图。当时我们通过改变 DFS 的访问顺序，确保每一层第一个访问的节点就是最右侧节点。

同样的思想也可以应用在 BFS 中。

如果我们让每个节点的右孩子先入队，左孩子后入队，那么每一层的实际访问顺序就变成了从右往左。

```text
普通 BFS：
1 → 2 → 3 → 4 → 5 → 6 → 7

右优先 BFS：
1 → 3 → 2 → 6 → 5 → 4 → 7
```

这意味着每层最后一个访问的节点都是当前层最左侧的节点。而整棵树最后一个出队的节点，自然就是最深一层最左侧的节点。

> 核心推导 BFS 保证先浅后深。右孩子先入队保证同层先右后左。两者结合，最后出队的节点就是答案。

### 4.4 面试推荐代码

```python
from collections import deque

class Solution:
    def findBottomLeftValue(self, root):
        q = deque([root])

        while q:
            node = q.popleft()

            if node.right:
                q.append(node.right)

            if node.left:
                q.append(node.left)

        return node.val
```

这里可以直接使用循环结束后的 node，是因为题目保证树非空，而且 Python 的 while 循环不会产生独立的局部作用域。

### 4.5 手动模拟

为了更清楚地观察左右顺序，这次选择最后一层具有多个节点的树。

```text
1
          /   \
         2     3
        / \   / \
       4   5 6   7
```

| 出队节点 | 操作后队列 |
| --- | --- |
| 1 | [3,2] |
| 3 | [2,7,6] |
| 2 | [7,6,5,4] |
| 7 | [6,5,4] |
| 6 | [5,4] |
| 5 | [4] |
| 4 | [] |

最后出队的是 4，因此答案为 4。

两种方法的时间复杂度均为 O(n)，辅助空间均为 O(w)。第二种写法利用访问顺序减少了额外的分层判断。

---

## 五、三道题最终对比

### DFS 与 BFS 怎么选择？

| 题目特征 | 优先考虑 |
| --- | --- |
| 子树高度、子树和 | 后序 DFS |
| 根到叶子路径 | 前序 DFS |
| 每一层的统计信息 | 分层 BFS |
| 最近的叶子节点 | BFS 首次到达 |
| 无权图最短路径 | BFS |
| 修改树的结构 | 后序 DFS |

### 辅助空间对比

一棵退化为链表的树，DFS 可能使用 O(n) 调用栈，而 BFS 只需要 O(1) 队列空间。对于宽度很大的平衡二叉树，DFS 可能只需要 O(log n)，而 BFS 最坏需要 O(n)。

普通二叉树不存在环，也不会有两个父节点共同指向同一个孩子，因此本讲不需要 visited。等后面学习图论时，有环和重复到达的问题就需要额外处理。

---

## 六、BFS 面试速记卡

识别特征 每层、层数、最浅、最深、同层相邻、无权最短距离。

```python
from collections import deque

if not root:
    return []

q = deque([root])
ans = []

while q:
    size = len(q)
    level = []

    for i in range(size):
        node = q.popleft()

        level.append(node.val)

        if node.left:
            q.append(node.left)

        if node.right:
            q.append(node.right)

    ans.append(level)

return ans

# 103 锯齿形
# 加入 ans 之前：
if len(ans) % 2 == 1:
    level.reverse()

# 513 左下角
# 右孩子先入队，左孩子后入队
# 遍历结束返回最后出队节点的值
```

后面的注释与变式片段用于替换模板相应部分，不能直接接在 return 后执行。

> 背诵口诀 根节点先入队，队头取出，孩子入尾。 外层控制层数，内层控制节点数。 先记 size，再做循环，层末更新答案。 锯齿形翻答案，左下角反入队。

---

## 七、课后作业 · 模板迁移提示

保留独立思考的空间。点击每一道题展开提示，不提供完整代码。

### 第一梯队 · 直接修改记录答案的位置

<details>
<summary><strong>107. 二叉树的层序遍历 II｜简单</strong></summary>

题目要求从最底层开始输出，每一层内部仍然从左到右。

提示 先使用 102 获得完整二维数组，再反转外层列表。注意与 103 反转某些内层列表的区别。

[打开原题 ↗](https://leetcode.cn/problems/binary-tree-level-order-traversal-ii/)

</details>

<details>
<summary><strong>104. 二叉树的最大深度｜简单 · Hot 100</strong></summary>

第 03 讲已经学习了两种 DFS 解法，这次要求独立尝试 BFS。

提示 一次外层 while 对应一层。考虑用一个整数代替二维答案数组，每处理完一层更新一次。空树深度仍然为 0。

[打开原题 ↗](https://leetcode.cn/problems/maximum-depth-of-binary-tree/)

</details>

<details>
<summary><strong>111. 二叉树的最小深度｜简单</strong></summary>

寻找根节点到最近叶子节点路径上的节点数量。

提示 BFS 先浅后深，因此第一个出队的叶子节点所在层就是答案。叶子要求左右孩子都不存在。找到以后可以提前结束。

[打开原题 ↗](https://leetcode.cn/problems/minimum-depth-of-binary-tree/)

</details>

<details>
<summary><strong>199. 二叉树的右视图｜中等 · Hot 100</strong></summary>

第 04 讲使用了右优先 DFS，这次练习 BFS。

提示 如果从左向右访问，那么每层最后一个节点就是答案。思考内层循环中 i 与 size 的关系。

[打开原题 ↗](https://leetcode.cn/problems/binary-tree-right-side-view/)

</details>

<details>
<summary><strong>1302. 层数最深叶子节点的和｜中等</strong></summary>

返回最后一层节点值之和。

提示 最深层的所有节点一定都是叶子。每进入新的一层就将当前层的和清零，最终保留最后一层的结果。

[打开原题 ↗](https://leetcode.cn/problems/deepest-leaves-sum/)

</details>

### 第二梯队 · 层内统计与条件判断

<details>
<summary><strong>2583. 二叉树中的第 K 大层和｜中等</strong></summary>

先计算每一层所有节点的和，然后返回第 k 大的层和。允许不同层具有相同的和，层数不足 k 时返回 -1。

提示 先将 102 的 level 替换成层和，再对所有层和进行排序。如果要求进一步优化，可以考虑维护大小为 k 的最小堆。设层数为 L，排序部分为 O(L log L)，堆方法为 O(L log k)，另计遍历的 O(n)。

[打开原题 ↗](https://leetcode.cn/problems/kth-largest-sum-in-a-binary-tree/)

</details>

<details>
<summary><strong>1609. 奇偶树｜中等</strong></summary>

根节点位于第 0 层。偶数层要求节点值为奇数且严格递增，奇数层要求节点值为偶数且严格递减。

提示 维护 depth 和 prev。每进入一层都需要重置 prev，再依次检查数值奇偶性与相邻大小关系。遇到不合法节点可以直接返回 False。

[打开原题 ↗](https://leetcode.cn/problems/even-odd-tree/)

</details>

<details>
<summary><strong>2415. 反转二叉树的奇数层｜中等</strong></summary>

给出完美二叉树，要求将奇数层的节点值反转。

提示 与 103 最大的区别是需要修改原树，因此当前层列表应该保存节点对象。使用双指针交换对称节点的 val，不要改变左右孩子引用。也可以回忆 101 的镜像递归思路。

[打开原题 ↗](https://leetcode.cn/problems/reverse-odd-levels-of-binary-tree/)

</details>

### 第三梯队 · 同层指针与节点修改

<details>
<summary><strong>116. 填充每个节点的下一个右侧节点指针｜中等</strong></summary>

给出完美二叉树，将每个节点的 next 指向同层右侧相邻节点，最右侧节点指向空。

提示 基础方法使用 BFS，每层维护一个 prev 节点，处理当前节点时将前一个节点的 next 连接过来。注意每层重新初始化。

面试追问 O(1) 额外空间版本可以利用已经建立好的上一层 next 链来遍历并连接下一层。完美二叉树保证每个非叶节点都有两个孩子。

[打开原题 ↗](https://leetcode.cn/problems/populating-next-right-pointers-in-each-node/)

</details>

<details>
<summary><strong>117. 填充每个节点的下一个右侧节点指针 II｜中等</strong></summary>

任务与 116 一样，但输入变成普通二叉树，节点的孩子可能缺失。

提示 基础 BFS 方法不受影响。O(1) 额外空间版本则需要考虑下一层节点不连续的问题。可以尝试使用虚拟头节点和尾指针，将下一层存在的孩子按次序串起来。

[打开原题 ↗](https://leetcode.cn/problems/populating-next-right-pointers-in-each-node-ii/)

</details>

<details>
<summary><strong>2641. 二叉树的堂兄弟节点 II｜中等</strong></summary>

将每一个节点的值替换为所有堂兄弟节点的原始值之和。堂兄弟要求深度相同、父节点不同。

```text
5
          / \
         4   9
        / \   \
       1   10  7

最底层总和 = 18

节点1与10属于同一个家庭
节点7属于另一个家庭
```

提示 某个节点的堂兄弟之和，等于该层全部节点的和减去自己与兄弟节点的原始值之和。第一遍先统计下一层总和，第二遍再逐个家庭修改孩子。必须避免提前修改节点值污染后续计算。

根节点没有堂兄弟，新的值为 0。

[打开原题 ↗](https://leetcode.cn/problems/cousins-in-binary-tree-ii/)

</details>

---

## 八、第 07 讲 · 独立解题掌握度

{{< leetcode-cheat type="bfs" >}}

{{< leetcode-progress type="bfs" >}}

### 费曼原理自检

{{< leetcode-quiz type="bfs" >}}

---

## 九、Hot 100 累计学习仪表盘

{{< leetcode-dashboard type="bfs" >}}

---

## 十、本讲最后需要背诵的内容

虽然上面的实验台已经包含了完整讲解，我还是把最重要的代码单独放在外面，方便你后续快速复习，不需要每次都打开组件。

### 1. 分层 BFS 万能模板

```python
from collections import deque

if not root:
    return []

q = deque([root])
ans = []

while q:
    size = len(q)
    level = []

    for i in range(size):
        node = q.popleft()

        # 根据题意处理当前节点
        level.append(node.val)

        if node.left:
            q.append(node.left)

        if node.right:
            q.append(node.right)

    # 根据题意处理当前层
    ans.append(level)

return ans
```

以后看到二叉树层序遍历的题目，先把这段骨架写出来，再思考究竟需要修改哪几行。

### 2. 不同题目的模板修改位置

| 题目 | 修改位置 | 修改内容 |
| --- | --- | --- |
| 102 层序遍历 | 层末 | 保存整个 level |
| 103 锯齿形 | 层末 | 奇数层反转 |
| 107 层序遍历 II | 最终返回前 | 反转外层答案 |
| 104 最大深度 | 层末 | 深度加一 |
| 111 最小深度 | 节点处理时 | 第一个叶子提前返回 |
| 199 右视图 | 节点处理时 | 记录本层最后一个节点 |
| 513 左下角 | 层开始时 | 记录当前队头 |
| 1302 最深叶子之和 | 层开始时 | 重置本层累加和 |
| 1609 奇偶树 | 节点处理时 | 检查奇偶与单调性 |
| 116、117 连接节点 | 节点处理时 | 维护同层前驱节点 |

### 3. 最容易写错的四个地方

```python
# ① 初始化时需要将根节点放在可迭代对象中
q = deque([root])

# ② 在处理当前层之前冻结节点数量
size = len(q)

# ③ 从队头删除，不能使用 pop()
node = q.popleft()

# ④ 一层处理结束后才加入答案
ans.append(level)
```

### 4. 本讲最终口诀

根节点先入队，队头取出，孩子入尾。

外层 while 控制层，内层 for 控制节点。

先记录 size，再处理当前层。

锯齿形改变输出顺序，左下角改变入队顺序。

---

## 十一、目前整体学习进度

| 统计项目 | 进度 |
| --- | --- |
| 专题教学进度 | 7 / 27（25.9%） |
| Hot 100 覆盖 | 12 / 100（12%） |
| Hot 100 完整讲解 | 8 / 100 |
| 二叉树专题覆盖 | 9 / 15（60%） |
| 累计不同题目 | 63 道 |

本讲有3道主讲题、11道作业，其中104、111、199此前已经出现过，因此累计不同题目数量为 52 + 14 - 3 = 63。

本轮我建议优先独立完成102、103、513，再分别用 BFS 重做104、111、199。这六道题能够独立写出来，基本就建立了二叉树 BFS 的模板直觉。

116、117 的常数辅助空间优化属于常见面试追问，第一轮可以先掌握 BFS 实现，再理解优化思路，避免阻塞进度。

本讲按标准算法独立推导，没有逐段核对你提供的视频。交互组件采用独立预览形式，勾选状态可能随页面重载而重置，实际掌握率仍以你的独立解题结果为准。

**第 07 / 27 讲结束。**
