# TCP/IP协议

## TCP/IP分层模型

```
应用层(Application Layer)
传输层(Transport Layer)
网络层(Network Layer)
链路层(Link Layer)
物理层(Physical Layer)
```

## 传输层协议

### TCP (Transmission Control Protocol)

#### TCP头部结构
```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|          Source Port          |       Destination Port        |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                        Sequence Number                        |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Acknowledgment Number                      |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|  Data |           |U|A|P|R|S|F|                               |
| Offset| Reserved  |R|C|S|S|Y|I|            Window             |
|       |           |G|K|H|T|N|N|                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|           Checksum            |         Urgent Pointer        |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Options                    |    Padding    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                             data                              |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

#### TCP连接建立 (三次握手)

```mermaid
sequenceDiagram
    participant Client
    participant Server

    Client->>Server: SYN (seq=x)
    Server->>Client: SYN+ACK (seq=y, ack=x+1)
    Client->>Server: ACK (ack=y+1)
```

**三次握手的目的**：
1. 确认双方的发送和接收能力正常
2. 交换初始序列号
3. 防止旧的重复连接请求

#### TCP连接释放 (四次挥手)

```mermaid
sequenceDiagram
    participant Client
    participant Server

    Client->>Server: FIN
    Server->>Client: ACK
    Server->>Client: FIN
    Client->>Server: ACK
```

#### TCP状态机

**客户端状态**：
- CLOSED → SYN_SENT → ESTABLISHED → FIN_WAIT_1 → FIN_WAIT_2 → TIME_WAIT → CLOSED

**服务端状态**：
- CLOSED → LISTEN → SYN_RCVD → ESTABLISHED → CLOSE_WAIT → LAST_ACK → CLOSED

#### TCP流量控制

**滑动窗口机制**：
- 发送窗口：已发送但未确认的数据
- 接收窗口：可以接收的数据量

```js
// 简单滑动窗口实现
class SlidingWindow {
    constructor(size) {
        this.size = size;
        this.window = [];
        this.sent = 0;
        this.acked = 0;
    }

    canSend() {
        return this.sent - this.acked < this.size;
    }

    send(data) {
        if (this.canSend()) {
            this.window.push(data);
            this.sent++;
            return true;
        }
        return false;
    }

    ack(sequence) {
        while (this.window.length > 0 && this.window[0].seq <= sequence) {
            this.window.shift();
            this.acked++;
        }
    }
}
```

#### TCP拥塞控制

**拥塞控制算法**：
1. **慢启动**：指数增长拥塞窗口
2. **拥塞避免**：线性增长拥塞窗口
3. **快速重传**：收到3个重复ACK立即重传
4. **快速恢复**：收到重复ACK后进入快速恢复状态

```js
class TCPConnection {
    constructor() {
        this.cwnd = 1;  // 拥塞窗口
        this.ssthresh = 16;  // 慢启动阈值
        this.state = 'slow_start';
    }

    onPacketLoss() {
        this.ssthresh = Math.max(this.cwnd / 2, 2);
        this.cwnd = 1;
        this.state = 'slow_start';
    }

    onAck() {
        if (this.state === 'slow_start') {
            this.cwnd *= 2;
            if (this.cwnd >= this.ssthresh) {
                this.state = 'congestion_avoidance';
            }
        } else {
            this.cwnd += 1;
        }
    }
}
```

## 网络层协议

### IP (Internet Protocol)

#### IPv4头部结构
```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|Version|  IHL  |Type of Service|          Total Length         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|         Identification        |Flags|      Fragment Offset    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|  Time to Live |    Protocol   |         Header Checksum       |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                       Source Address                          |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Destination Address                        |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Options                    |    Padding    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

#### IP地址分类

| 类别 | 地址范围 | 网络位 | 主机位 | 用途 |
|------|----------|--------|--------|------|
| A类 | 0.0.0.0 ~ 127.255.255.255 | 8 | 24 | 大型网络 |
| B类 | 128.0.0.0 ~ 191.255.255.255 | 16 | 16 | 中型网络 |
| C类 | 192.0.0.0 ~ 223.255.255.255 | 24 | 8 | 小型网络 |
| D类 | 224.0.0.0 ~ 239.255.255.255 | - | - | 组播 |
| E类 | 240.0.0.0 ~ 255.255.255.255 | - | - | 保留 |

#### 子网掩码和CIDR

```
192.168.1.0/24 表示：
网络地址：192.168.1.0
子网掩码：255.255.255.0
可用主机：192.168.1.1 ~ 192.168.1.254
广播地址：192.168.1.255
```

### ARP (Address Resolution Protocol)

**工作原理**：
1. 主机广播ARP请求"谁是IP地址192.168.1.1？"
2. 目标主机单播回复"我是，MAC地址是XX:XX:XX:XX:XX:XX"
3. 请求主机缓存MAC地址

## 应用层协议

### HTTP (HyperText Transfer Protocol)

#### HTTP请求方法

| 方法 | 描述 | 安全性 | 幂等性 |
|------|------|--------|--------|
| GET | 获取资源 | 是 | 是 |
| POST | 创建资源 | 否 | 否 |
| PUT | 更新资源 | 否 | 是 |
| DELETE | 删除资源 | 否 | 是 |
| PATCH | 部分更新 | 否 | 否 |
| HEAD | 获取头部 | 是 | 是 |
| OPTIONS | 预检请求 | 是 | 是 |

#### HTTP状态码

**1xx - 信息响应**
- 100 Continue：继续发送请求

**2xx - 成功响应**
- 200 OK：请求成功
- 201 Created：资源创建成功
- 204 No Content：无内容返回

**3xx - 重定向**
- 301 Moved Permanently：永久重定向
- 302 Found：临时重定向
- 304 Not Modified：资源未修改

**4xx - 客户端错误**
- 400 Bad Request：请求错误
- 401 Unauthorized：未授权
- 403 Forbidden：禁止访问
- 404 Not Found：资源不存在
- 429 Too Many Requests：请求过于频繁

**5xx - 服务端错误**
- 500 Internal Server Error：服务器内部错误
- 502 Bad Gateway：网关错误
- 503 Service Unavailable：服务不可用

## 网络编程基础

### Socket编程

```python
# Python TCP服务器
import socket

def tcp_server():
    server_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server_socket.bind(('localhost', 8080))
    server_socket.listen(5)

    print("服务器启动，监听端口8080...")

    while True:
        client_socket, address = server_socket.accept()
        print(f"接受连接：{address}")

        data = client_socket.recv(1024)
        print(f"接收数据：{data.decode()}")

        client_socket.send("Hello from server!".encode())
        client_socket.close()

# Python TCP客户端
def tcp_client():
    client_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    client_socket.connect(('localhost', 8080))

    client_socket.send("Hello from client!".encode())

    response = client_socket.recv(1024)
    print(f"服务器响应：{response.decode()}")

    client_socket.close()
```

## 网络安全

### 常见攻击类型

1. **DDoS攻击**：分布式拒绝服务
2. **SYN洪水**：利用TCP三次握手漏洞
3. **IP欺骗**：伪造源IP地址
4. **中间人攻击**：窃听和篡改通信

### 防护措施

1. **防火墙**：过滤网络流量
2. **入侵检测系统**：监控异常活动
3. **加密通信**：使用HTTPS/TLS
4. **访问控制**：限制IP和端口访问

{{< study-aside "延伸阅读 · 连接多时怎样等数据" >}}

**什么是 IO 多路复用？**

IO 多路复用的核心思想是：

一个线程可以同时监听多个文件描述符的 IO 事件。

传统阻塞模型下，如果每个连接一个线程，连接数一多，线程数会爆炸，上下文切换和内存开销都很大。

IO 多路复用让一个线程或少量线程管理大量连接。只有当某个连接真的可读、可写时，才处理它。

典型实现：

1. select
2. poll
3. epoll

面试回答：

IO 多路复用就是一个线程同时监听多个 fd，当某些 fd 就绪时再处理它们。它解决的是高并发连接场景下线程数量过多的问题，典型实现有 select、poll、epoll，其中 Linux 高并发场景最常用 epoll。

**select、poll、epoll 有什么区别？**

select：

1. 使用位图描述 fd 集合
2. 有 fd 数量限制
3. 每次调用都要把 fd 集合从用户态拷贝到内核态
4. 返回后还要遍历所有 fd 判断谁就绪

poll：

1. 使用数组或链表描述 fd
2. 没有 select 那种固定数量上限
3. 但仍然需要把 fd 集合传入内核
4. 返回后仍然要遍历所有 fd

epoll：

1. 使用事件驱动
2. 通过 epoll_ctl 注册 fd
3. 通过 epoll_wait 等待就绪事件
4. 不需要每次全量传递 fd 集合
5. 返回的是就绪 fd，避免全量扫描
6. 大量连接、少量活跃场景下性能更好

面试回答：

select 有数量限制且需要全量拷贝和全量遍历；poll 解决了数量限制，但仍然要遍历；epoll 使用事件驱动，提前注册 fd，epoll_wait 返回就绪事件，因此更适合高并发连接场景。

{{< /study-aside >}}
