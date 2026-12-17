## 01　JSON 少了一项

**对照结果**　ProductID 能匹配 ProductID 和 productid，product_id 需要标签。默认忽略未知字段，丢字段不一定返回错误。每次用新对象试，避免旧值残留。

**读标签**　`json:"price,omitempty"` 的 Get 结果含逗号后的选项。按第一个逗号切开。空名字用字段名，单独的减号表示跳过，omitempty 在编码时会省略整数零。

**列字段**　TypeOf 拿类型，ValueOf 拿当前值。先确认是结构体再 NumField。t.Field(i) 看 Name、Type、Tag 和 IsExported，v.Field(i) 取值。重复处理同类型可缓存索引。

## 02　沿地址找到原变量

**三次判断**　ValueOf(price)、ValueOf(&price)、ValueOf(&price).Elem() 的 CanSet 分别为假、假、真。第二个值是指针的拷贝，第三个值对应原变量。

**空值顺序**　ValueOf(nil) 无效。装着空指针的接口有具体类型。先看 IsValid、Kind，再给指针做 IsNil 检查。空指针 Elem 得到无效值。普通整数调用 IsNil 会 panic。

**写入前**　FieldByName 找不到时先返回。CanSet 后检查类型。Set 要求可赋值，转换前查 CanConvert。SetInt 只写有符号整数，窄字段先 OverflowInt，写入 900 会超过 int8。

```text
v := reflect.ValueOf(&price)
v.CanSet()         // false
v.Elem().CanSet()  // true
v.Elem().SetInt(900)
```

## 遮住答案自测

**断言、反射和普通接口调用怎么选？**　我只想付款就调 Payment.Pay。要试试这个渠道能否退款，就断言 Refunder。我要给一批事先不认识的工具列参数名和类型，才用反射逐个看字段。三种做法取决于调用前已经知道多少信息。

**Cents 和 int64 的 Type、Kind 各有什么差别？**　用 `type Cents int64` 定义新类型后，两个 Type 不相等，Kind 都是 Int64。装进 any 的 Cents 不能直接断言成 int64。若写成 `type Cents = int64`，那是给原类型起别名，两者的 Type 也相同。

**传地址了，为什么有些字段仍然不能改？**　我会先看是不是沿着指针走到了原结构体，再看字段是否导出。`CanAddr` 表示能取地址，`CanSet` 才回答能否通过反射赋值。小写字段即使能定位到，也不能直接 Set。读取为接口前还可以检查 CanInterface。

<!-- column -->

## 03　确认报价

**输入合同**　商品编号必填，价格用 *int64。对新对象，缺失和 null 都是 nil，传 0 得到指向零的指针。负数可解码但业务拒绝。支付前再核服务端价格、币种和授权。

**严格解码**　Decoder 开启 DisallowUnknownFields，第一次 Decode 取对象，第二次应为 io.EOF。数字类型错误、越界或多份输入直接返回错误。不要继续使用只填了一半的结果。

**可写权限**　字段能赋值与当前用户能否改价格分开检查。按白名单挑选允许改的字段，验证归属。多字段改动先在新对象上完成，再一次提交。浅拷贝仍可能共用 map 和切片。

## 04　定位开销

**基准对照**　直接字段、每次按名字查、缓存索引后 FieldByIndex 三组。用同一份商品数据，校验总和相等。计时前准备类型信息，循环内只放要测的操作。

**读数**　go test -bench=. -benchmem -count=5。看 ns/op、B/op、allocs/op。字段表按 reflect.Type 缓存，只存不可变元数据。不要缓存某个商品的可写 Value。

**边界用例**　空接口、空指针、结构体副本、未导出字段、未知键、负价、零价、溢出、连续两个对象。失败时同时检查错误和原商品有没有被改动。

```text
price 缺失   新对象 nil，旧对象可能保留上次值
price: null  清空指针
price: 0     非 nil，指向零
price: -1    解码通过，业务拒绝
```

**工具说明**　注册时按 Type 生成字段表。properties 说明参数类型，required 声明必填，额外字段策略要在解码端执行。校验顺序是结构、字段规则、用户授权。

## 场景追问

**怎么区分标签没写和特意留空？**　`Get` 两次都可能给我空字符串。`Lookup` 还多给一个布尔值，标签存在但内容为空时它为真。做工具参数表时，我可以约定缺失就沿用字段名，显式留空就提示配置有误。

**两个报价单用 DeepEqual 比较就够了吗？**　假设优惠券一边是 nil 切片，另一边是长度为零的非 nil 切片，DeepEqual 会判不同，可用户两次都没拿到优惠。我会先列出影响付款的商品、币种、金额、版本，再按约定比较。两个非 nil 函数值也不会被 DeepEqual 判为相等。

**数据库和工具为什么能共用一个结构体？**　字段名、类型和标签都能从类型信息里取。数据库映射按列名找接收位置，工具描述按参数名生成输入说明。两边读的标签键可以不同。涉及内部成本这类字段，我会单独定义对外结构体，避免新增字段被一起暴露。
