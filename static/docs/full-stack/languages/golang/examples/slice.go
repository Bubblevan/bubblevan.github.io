// 单文件运行 go run slice.go，使用 Go 1.22 或更新版本。
package main

import (
	"fmt"
	"slices"
)

func addPrice(prices []int)  { prices[0] = 12; prices = append(prices, 36) }
func modify(s []int)         { s[0] = 99; s = append(s, 30); s[1] = 88 }
func byReturn(s []int) []int { s[0] = 99; s = append(s, 30); s[1] = 88; return s }
func byPointer(s *[]int)     { (*s)[0] = 99; *s = append(*s, 30); (*s)[1] = 88 }

// 只在隔离的示范中捕获越界，后面的题仍能继续。
func bounds(f func()) {
	defer func() {
		if v := recover(); v != nil {
			fmt.Println("预期的越界", v)
		}
	}()
	f()
}

func keepQuotes(s []int) []int {
	out := s[:0]
	for _, p := range s {
		if p >= 0 {
			out = append(out, p)
		}
	}
	clear(s[len(out):])
	return out
}
func uniqueSorted(s []int) []int {
	if len(s) == 0 {
		return s
	}
	w := 1
	for i := 1; i < len(s); i++ {
		if s[i] != s[w-1] {
			s[w] = s[i]
			w++
		}
	}
	return s[:w]
}
func main() {
	prices := make([]int, 2, 4)
	prices[0], prices[1] = 10, 24
	addPrice(prices)
	fmt.Println("开场", prices, prices[:3])
	fmt.Println("再追加", append(prices, 48))
	s := make([]int, 3, 6)
	s[0], s[1], s[2] = 10, 20, 30
	fmt.Println("Q1", len(s), cap(s))
	fmt.Println(s[:5])
	bounds(func() { fmt.Println(s[4]) })
	for _, pair := range [][2]int{{128, 129}, {512, 513}, {100, 300}} {
		old, need := pair[0], pair[1]
		x := make([]int, old)
		x = append(x, make([]int, need-old)...)
		fmt.Println("Q2 实测容量（取决于实现）", old, need, cap(x))
	}
	for _, limit := range []bool{false, true} {
		a := []int{10, 20, 30, 40, 50, 60}
		b := a[1:3]
		if limit {
			b = a[1:3:3]
		}
		fmt.Println("Q3 初始", len(b), cap(b))
		b = append(b, 99)
		b[0] = 88
		fmt.Println(a, b)
	}
	for _, early := range []bool{false, true} {
		a := []int{1, 2, 3, 4, 5}
		b := a[1:3]
		c := b[:2:2]
		b = append(b, 100)
		if early {
			b[0] = 99
		}
		c = append(c, 200)
		if !early {
			b[0] = 99
		}
		fmt.Println("Q4 提前赋值", early, a, b, c)
	}
	for _, capacity := range []int{4, 2} {
		a := make([]int, 2, capacity)
		a[0], a[1] = 10, 20
		modify(a)
		fmt.Println("Q5", capacity, a)
		bounds(func() { fmt.Println(a[:3]) })
	}
	a := []int{10, 20}
	b := slices.Clone(a)
	byPointer(&b)
	fmt.Println("两种写回", byReturn(a), b)
	for _, x := range [][]int{nil, {-1, -1}, {0}, {1, 1, 2, 2, 3}, {-1, 5, -2, 0, 8}} {
		copyForFilter := slices.Clone(x)
		fmt.Println("过滤", x, keepQuotes(copyForFilter))
		slices.Sort(x)
		fmt.Println("排序后去重", uniqueSorted(x))
	}
}
