package main

import (
	"os"
	"regexp"
	"slices"
	"testing"
)

// The frontend's copy of the palette lives in packages/api-types.
func TestFeedColorsMatchTypeScript(t *testing.T) {
	src, err := os.ReadFile("../../packages/api-types/src/feed-colors.ts")
	if err != nil {
		t.Fatal(err)
	}
	block := regexp.MustCompile(`(?s)FEED_COLORS = \[(.*?)\]`).FindSubmatch(src)
	if block == nil {
		t.Fatal("FEED_COLORS not found in feed-colors.ts")
	}
	ts := []string{}
	for _, m := range regexp.MustCompile(`"([a-z]+)"`).FindAllSubmatch(block[1], -1) {
		ts = append(ts, string(m[1]))
	}
	if !slices.Equal(ts, feedColors) {
		t.Errorf("feed-colors.ts has %v, colors.go has %v", ts, feedColors)
	}
}
