package feed

import (
	"bytes"
	"encoding/xml"
	"errors"
	"io"
	"strings"
	"time"

	"golang.org/x/net/html/charset"
)

// OPMLFeed is one feed from an OPML subscription list.
type OPMLFeed struct {
	Title   string
	URL     string
	SiteURL string
	// Folder is the name of the outline the feed sits in; empty at top level.
	Folder string
}

type opmlDoc struct {
	XMLName xml.Name      `xml:"opml"`
	Version string        `xml:"version,attr"`
	Head    opmlHead      `xml:"head"`
	Body    []opmlOutline `xml:"body>outline"`
}

type opmlHead struct {
	Title       string `xml:"title"`
	DateCreated string `xml:"dateCreated,omitempty"`
}

type opmlOutline struct {
	Text     string        `xml:"text,attr"`
	Title    string        `xml:"title,attr,omitempty"`
	Type     string        `xml:"type,attr,omitempty"`
	XMLURL   string        `xml:"xmlUrl,attr,omitempty"`
	HTMLURL  string        `xml:"htmlUrl,attr,omitempty"`
	Outlines []opmlOutline `xml:"outline"`
}

// ParseOPML reads the feeds from an OPML file. Nested outlines become folders;
// deeper nesting is flattened into the top-level folder.
func ParseOPML(r io.Reader) ([]OPMLFeed, error) {
	decoder := xml.NewDecoder(r)
	decoder.CharsetReader = charset.NewReaderLabel
	decoder.Strict = false

	var doc opmlDoc
	if err := decoder.Decode(&doc); err != nil {
		return nil, errors.New("not a valid OPML file")
	}

	feeds := []OPMLFeed{}
	var walk func(outlines []opmlOutline, folder string)
	walk = func(outlines []opmlOutline, folder string) {
		for _, o := range outlines {
			title := strings.TrimSpace(o.Title)
			if title == "" {
				title = strings.TrimSpace(o.Text)
			}
			if u := strings.TrimSpace(o.XMLURL); u != "" {
				feeds = append(feeds, OPMLFeed{Title: title, URL: u, SiteURL: strings.TrimSpace(o.HTMLURL), Folder: folder})
			}
			inner := folder
			if inner == "" && o.XMLURL == "" {
				inner = title
			}
			walk(o.Outlines, inner)
		}
	}
	walk(doc.Body, "")
	return feeds, nil
}

// WriteOPML writes feeds as an OPML 2.0 file, grouping them by folder.
func WriteOPML(w io.Writer, title string, feeds []OPMLFeed) error {
	doc := opmlDoc{
		Version: "2.0",
		Head:    opmlHead{Title: title, DateCreated: time.Now().UTC().Format(time.RFC1123Z)},
	}
	folders := map[string]int{}
	for _, f := range feeds {
		outline := opmlOutline{Text: f.Title, Title: f.Title, Type: "rss", XMLURL: f.URL, HTMLURL: f.SiteURL}
		if f.Folder == "" {
			doc.Body = append(doc.Body, outline)
			continue
		}
		i, ok := folders[f.Folder]
		if !ok {
			doc.Body = append(doc.Body, opmlOutline{Text: f.Folder, Title: f.Folder})
			i = len(doc.Body) - 1
			folders[f.Folder] = i
		}
		doc.Body[i].Outlines = append(doc.Body[i].Outlines, outline)
	}

	var buf bytes.Buffer
	buf.WriteString(xml.Header)
	enc := xml.NewEncoder(&buf)
	enc.Indent("", "  ")
	if err := enc.Encode(doc); err != nil {
		return err
	}
	buf.WriteString("\n")
	_, err := w.Write(buf.Bytes())
	return err
}
