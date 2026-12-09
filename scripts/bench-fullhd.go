// Loopback-only Full HD benchmark; each successful body is SHA-256 checked.
package main

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

type result struct {
	status int
	ms     float64
	valid  bool
}
type fixture struct {
	size int64
	hash string
}

func die(s string) { fmt.Fprintln(os.Stderr, s); os.Exit(2) }
func main() {
	if len(os.Args) != 5 {
		die("Usage: go run bench-fullhd.go FILE[,FILE] URL[,URL] WORKERS COUNT")
	}
	workers, e := strconv.Atoi(os.Args[3])
	count, e2 := strconv.Atoi(os.Args[4])
	if e != nil || e2 != nil || workers < 1 || workers > 2000 || count < workers || count > 10000 {
		die("Invalid load")
	}
	urls := strings.Split(os.Args[2], ",")
	for _, s := range urls {
		u, err := url.Parse(s)
		if err != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" || u.User != nil || u.Port() == "" || u.Fragment != "" {
			die("Loopback HTTP only")
		}
	}
	files := strings.Split(os.Args[1], ",")
	if len(urls)%len(files) != 0 {
		die("URL count must be a multiple of fixture count; repeat fixture order per mirror")
	}
	fixtures := make([]fixture, len(files))
	for i, path := range files {
		file, err := os.Open(path)
		if err != nil {
			die(err.Error())
		}
		h := sha256.New()
		size, err := io.Copy(h, file)
		file.Close()
		if err != nil || size <= 0 {
			die("Invalid fixture")
		}
		fixtures[i] = fixture{size, string(h.Sum(nil))}
	}
	tr := &http.Transport{MaxIdleConns: workers, MaxIdleConnsPerHost: workers, MaxConnsPerHost: workers, DisableCompression: true, IdleConnTimeout: 30 * time.Second}
	defer tr.CloseIdleConnections()
	client := &http.Client{Transport: tr, Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	var next atomic.Int64
	results := make([]result, count)
	var wg sync.WaitGroup
	gate := make(chan struct{})
	wg.Add(workers)
	for w := 0; w < workers; w++ {
		go func() {
			defer wg.Done()
			buf := make([]byte, 32*1024)
			hash := sha256.New()
			<-gate
			for {
				i := int(next.Add(1)) - 1
				if i >= count {
					return
				}
				f := fixtures[i%len(fixtures)]
				start := time.Now()
				r, err := client.Get(urls[i%len(urls)])
				out := result{}
				if err == nil {
					out.status = r.StatusCode
					if r.StatusCode == 200 {
						hash.Reset()
						n, e := io.CopyBuffer(hash, io.LimitReader(r.Body, f.size+1), buf)
						out.valid = e == nil && n == f.size && string(hash.Sum(nil)) == f.hash
					}
					r.Body.Close()
				}
				out.ms = float64(time.Since(start).Microseconds()) / 1000
				results[i] = out
			}
		}()
	}
	start := time.Now()
	close(gate)
	wg.Wait()
	elapsed := time.Since(start).Seconds()
	times := []float64{}
	busy, failed, under := 0, 0, 0
	for _, r := range results {
		if r.valid {
			times = append(times, r.ms)
			if r.ms < 1000 {
				under++
			}
		} else if r.status == 503 {
			busy++
		} else {
			failed++
		}
	}
	sort.Float64s(times)
	pct := func(p float64) any {
		if len(times) == 0 {
			return nil
		}
		i := int(float64(len(times))*p+0.999999) - 1
		return times[i]
	}
	ok := len(times)
	m := map[string]any{"workers": workers, "count": count, "ok": ok, "busy": busy, "failed": failed, "fixtures": len(fixtures), "seconds": elapsed, "reqPerSec": float64(ok) / elapsed, "p95Ms": pct(.95), "p99Ms": pct(.99), "maxMs": pct(1), "under1000": under, "pass": ok == count && under == count && float64(ok)/elapsed >= 2000, "endpoints": len(urls)}
	json.NewEncoder(os.Stdout).Encode(m)
}
