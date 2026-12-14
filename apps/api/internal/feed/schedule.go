package feed

import (
	"math"
	"sort"
	"time"
)

const (
	MinInterval     = 15 * time.Minute
	MaxInterval     = 24 * time.Hour
	DefaultInterval = time.Hour
)

// NextInterval is how long to wait before checking a feed again. It aims to
// check about four times per typical gap between posts, so a daily blog is
// checked every 6 hours and a weekly one daily. The publisher's own hints
// (TTL, Cache-Control max-age) are a floor, and the result stays within
// MinInterval and MaxInterval.
func NextInterval(published []time.Time, ttl, maxAge time.Duration) time.Duration {
	interval := DefaultInterval
	if gap, ok := typicalGap(published); ok {
		interval = gap / 4
	}
	interval = max(interval, ttl, maxAge)
	return clamp(interval, MinInterval, MaxInterval)
}

// Backoff is how long to wait after the n-th consecutive failure (n >= 1):
// 15m, 30m, 1h, 2h … up to MaxInterval, and never sooner than the server's
// Retry-After.
func Backoff(failures int, retryAfter time.Duration) time.Duration {
	if failures < 1 {
		failures = 1
	}
	exp := math.Min(float64(failures-1), 10)
	wait := time.Duration(float64(MinInterval) * math.Pow(2, exp))
	return clamp(max(wait, retryAfter), MinInterval, MaxInterval)
}

// typicalGap is the median gap between the most recent ten posts.
func typicalGap(published []time.Time) (time.Duration, bool) {
	if len(published) < 2 {
		return 0, false
	}
	sorted := append([]time.Time(nil), published...)
	sort.Slice(sorted, func(i, j int) bool { return sorted[i].After(sorted[j]) })
	if len(sorted) > 10 {
		sorted = sorted[:10]
	}
	gaps := make([]time.Duration, 0, len(sorted)-1)
	for i := 1; i < len(sorted); i++ {
		if g := sorted[i-1].Sub(sorted[i]); g > 0 {
			gaps = append(gaps, g)
		}
	}
	if len(gaps) == 0 {
		return 0, false
	}
	sort.Slice(gaps, func(i, j int) bool { return gaps[i] < gaps[j] })
	return gaps[len(gaps)/2], true
}

func clamp(d, lo, hi time.Duration) time.Duration {
	return min(max(d, lo), hi)
}

// PublishedTimes returns the publish dates of the items that have one.
func (f Feed) PublishedTimes() []time.Time {
	out := make([]time.Time, 0, len(f.Items))
	for _, it := range f.Items {
		if it.PublishedAt != nil {
			out = append(out, *it.PublishedAt)
		}
	}
	return out
}
