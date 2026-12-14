package feed

import (
	"bytes"
	"os"
	"reflect"
	"testing"
)

func TestOPMLRoundTrip(t *testing.T) {
	f, err := os.Open("testdata/subscriptions.opml")
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()

	feeds, err := ParseOPML(f)
	if err != nil {
		t.Fatal(err)
	}
	want := []OPMLFeed{
		{Title: "Top Level", URL: "https://top.example.com/feed", SiteURL: "https://top.example.com/"},
		{Title: "The Go Blog", URL: "https://go.dev/blog/feed.atom", Folder: "Engineering"},
		{Title: "Deep", URL: "https://deep.example.com/rss", Folder: "Engineering"},
	}
	if !reflect.DeepEqual(feeds, want) {
		t.Fatalf("ParseOPML = %+v\nwant %+v", feeds, want)
	}

	var buf bytes.Buffer
	if err := WriteOPML(&buf, "BlogRSS", feeds); err != nil {
		t.Fatal(err)
	}
	again, err := ParseOPML(&buf)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(again, want) {
		t.Errorf("round trip = %+v", again)
	}
}

func TestParseOPMLRejectsGarbage(t *testing.T) {
	if _, err := ParseOPML(bytes.NewBufferString("<html>no</html>")); err == nil {
		t.Error("want an error for a non-OPML document")
	}
}
