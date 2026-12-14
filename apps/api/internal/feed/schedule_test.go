package feed

import (
	"testing"
	"time"
)

func TestNextInterval(t *testing.T) {
	now := time.Now()
	every := func(gap time.Duration, n int) []time.Time {
		out := []time.Time{}
		for i := 0; i < n; i++ {
			out = append(out, now.Add(-time.Duration(i)*gap))
		}
		return out
	}

	cases := []struct {
		name      string
		published []time.Time
		ttl       time.Duration
		maxAge    time.Duration
		want      time.Duration
	}{
		{"no dates", nil, 0, 0, DefaultInterval},
		{"daily blog", every(24*time.Hour, 8), 0, 0, 6 * time.Hour},
		{"weekly blog", every(7*24*time.Hour, 8), 0, 0, MaxInterval},
		{"very busy feed", every(time.Minute, 10), 0, 0, MinInterval},
		{"TTL is a floor", every(time.Minute, 10), 3 * time.Hour, 0, 3 * time.Hour},
		{"max-age is a floor", every(24*time.Hour, 8), 0, 8 * time.Hour, 8 * time.Hour},
		{"capped at a day", nil, 72 * time.Hour, 0, MaxInterval},
	}
	for _, c := range cases {
		if got := NextInterval(c.published, c.ttl, c.maxAge); got != c.want {
			t.Errorf("%s: NextInterval = %v, want %v", c.name, got, c.want)
		}
	}
}

func TestBackoff(t *testing.T) {
	want := []time.Duration{15 * time.Minute, 30 * time.Minute, time.Hour, 2 * time.Hour}
	for i, w := range want {
		if got := Backoff(i+1, 0); got != w {
			t.Errorf("Backoff(%d) = %v, want %v", i+1, got, w)
		}
	}
	if got := Backoff(50, 0); got != MaxInterval {
		t.Errorf("Backoff(50) = %v, want %v", got, MaxInterval)
	}
	if got := Backoff(1, 3*time.Hour); got != 3*time.Hour {
		t.Errorf("Retry-After should win: got %v", got)
	}
}
