package main

import "hash/fnv"

// feedColors is the palette a subscription's colour is chosen from. The
// frontend maps each name to accessible light and dark values.
var feedColors = []string{
	"red", "orange", "amber", "lime", "green",
	"teal", "cyan", "blue", "violet", "pink",
}

func isFeedColor(c string) bool {
	for _, fc := range feedColors {
		if fc == c {
			return true
		}
	}
	return false
}

// defaultFeedColor gives every feed a stable colour from its URL, so a feed
// looks the same for everyone until a user picks a colour of their own.
func defaultFeedColor(feedURL string) string {
	h := fnv.New32a()
	h.Write([]byte(feedURL))
	return feedColors[h.Sum32()%uint32(len(feedColors))]
}
