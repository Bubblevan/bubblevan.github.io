// 单文件运行 go run basics.go
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
)

type Product struct {
	ID    string
	Price int
}

func (p Product) Discounted(off int) int { p.Price -= off; return p.Price }
func (p *Product) Apply(off int)         { p.Price -= off }

func quote(id string) (int, bool) {
	switch id {
	case "trial":
		return 0, true
	case "pro":
		return 99, true
	default:
		return 0, false
	}
}
func total(prices ...int) int {
	sum := 0
	for _, p := range prices {
		sum += p
	}
	return sum
}
func cheapest(prices []int) (int, bool) {
	best, found := 0, false
	for _, p := range prices {
		if p < 0 {
			continue
		}
		if !found || p < best {
			best, found = p, true
		}
	}
	return best, found
}

func addOne(n int)      { n++ }
func addThrough(p *int) { (*p)++; p = nil }
func create() *int      { x := 100; return &x }
func named() (x int)    { x = 10; defer func() { x += 5 }(); defer func() { x *= 2 }(); return x }
func unnamed() int      { x := 10; defer func() { x += 5 }(); defer func() { x *= 2 }(); return x }
func handle() {
	defer func() {
		if v := recover(); v != nil {
			fmt.Println("接住", v)
		}
	}()
	defer fmt.Println("先收尾")
	panic("坏数据")
}

type StockError struct{ Want, Left int }

func (e *StockError) Error() string { return fmt.Sprintf("要 %d 件，只剩 %d 件", e.Want, e.Left) }
func check() error                  { var e *StockError; return e }

func main() {
	done := make(chan struct{})
	go func() { fmt.Println("Hello"); close(done) }()
	<-done
	fmt.Println("Main")
	ids := [3]string{"trial", "missing", "pro"}
	for i, id := range ids {
		cents, ok := quote(id)
		if !ok {
			fmt.Println(i, id, "没找到")
			continue
		}
		fmt.Println(i, id, cents)
	}
	price := 100
	if price, ok := quote("pro"); ok {
		fmt.Println("里面", price)
	}
	fmt.Println("外面", price)
	fmt.Println("总价", total(10, 20, 30))
	for _, input := range [][]int{nil, {-2, -1}, {0}, {5, 3, 3}, {3, 2, 1}} {
		p, ok := cheapest(input)
		fmt.Println("最低价", input, p, ok)
	}
	x := 100
	p := &x
	addOne(x)
	fmt.Println("传值", x)
	addThrough(p)
	fmt.Println("传地址", x, *p)
	item := Product{"pro", 100}
	fmt.Println(item.Discounted(10), item.Price)
	item.Apply(10)
	fmt.Println(item.Price)
	a := new(map[string]int)
	b := make(map[string]int)
	fmt.Println(a == nil, *a == nil, b == nil)
	s := "Go你好"
	fmt.Println(len(s), len([]rune(s)))
	for i, r := range s {
		fmt.Printf("%d %c %U\n", i, r, r)
	}
	type User struct {
		Name string `json:"name"`
		Age  int    `json:"age,omitempty"`
	}
	u := User{Name: "Tom"}
	data, err := json.Marshal(u)
	if err != nil {
		panic(err)
	}
	fmt.Println(string(data), u.Age)
	fmt.Println("返回", named(), unnamed())
	var shortage *StockError
	if errors.As(fmt.Errorf("下单失败: %w", &StockError{3, 1}), &shortage) {
		fmt.Println("最多还能买", shortage.Left)
	}
	err = check()
	fmt.Printf("%T %t\n", err, err == nil)
	handle()
	fmt.Println("下一次请求")
	fmt.Println("返回指针", *create())
	for _, url := range []string{"/preview", "/preview?id=old", "/preview?id=pro"} {
		w := httptest.NewRecorder()
		preview(w, httptest.NewRequest("GET", url, nil))
		fmt.Print(w.Code, " ", w.Body.String())
	}
}

var ErrOffSale = errors.New("商品已下架")

func buy(id string) error {
	if id == "old" {
		return fmt.Errorf("商品 %s: %w", id, ErrOffSale)
	}
	return nil
}

func preview(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	if id == "" {
		http.Error(w, "缺少商品编号", http.StatusBadRequest)
		return
	}
	err := buy(id)
	if errors.Is(err, ErrOffSale) {
		http.Error(w, "商品已下架", http.StatusConflict)
		return
	}
	if err != nil {
		http.Error(w, "暂时无法预检", http.StatusInternalServerError)
		return
	}
	fmt.Fprintln(w, "可继续确认")
}
