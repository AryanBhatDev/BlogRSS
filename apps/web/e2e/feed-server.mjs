// A local feed server for the e2e suite, so tests never touch the internet.
//
//   GET  /health
//   GET  /feeds/<name>.<rss|atom|json>        the feed, in that format
//   GET  /sites/<name>.<ext>                  an HTML page linking the feed (discovery)
//   GET  /posts/<name>/<id>                   an article page for an item
//   POST /_control/feeds/<name>.<ext>         {title} creates an empty feed
//   GET  /images/<anything>.svg               a small square image (thumbnails), or
//        /images/<width>x<height>.svg          one of that size
//   GET  /slow/<anything>                     answers 503 after 20s: a feed that stays "not fetched yet"
//   POST /_control/feeds/<name>.<ext>/items   {title, url?, content?, author?, publishedAt?, page?, enclosures?} publishes an item
//
// `page` is the HTML body of the item's article page (default: its content);
// `enclosures` is a list of {url, type, length}.
//
// It starts with one fixture feed per format. Feeds live in memory only.
import { createServer } from "node:http";

const port = Number(process.env.FEEDS_PORT ?? 4510);
const origin = `http://127.0.0.1:${port}`;

const TYPES = {
  rss: "application/rss+xml; charset=utf-8",
  atom: "application/atom+xml; charset=utf-8",
  json: "application/feed+json; charset=utf-8",
};

/** @type {Map<string, {format: keyof TYPES, title: string, items: Array<{id: string, title: string, url: string, content: string, publishedAt: string, page?: string, enclosures: Array<{url: string, type: string, length: number}>}>}>} */
const feeds = new Map();

function formatOf(name) {
  const ext = name.split(".").pop();
  return ext in TYPES ? ext : null;
}

function createFeed(name, title) {
  const format = formatOf(name);
  if (!format || !/^[\w.-]+$/.test(name)) return null;
  const feed = { format, title, items: [] };
  feeds.set(name, feed);
  return feed;
}

function publish(name, { title, url, content, author, publishedAt, page, enclosures }) {
  const feed = feeds.get(name);
  const id = String(feed.items.length + 1);
  feed.items.unshift({
    id,
    title,
    url: url ?? `${origin}/posts/${name}/${id}`,
    content: content ?? `<p>${escapeXml(title)}</p>`,
    author: author ?? "",
    publishedAt: publishedAt ?? new Date().toISOString(),
    page,
    enclosures: enclosures ?? [],
  });
}

const day = (n) => new Date(Date.UTC(2026, 11, n, 9)).toISOString();
for (const [name, title, posts] of [
  ["field-notes.rss", "Field Notes", ["Pressing flowers", "A walk along the canal"]],
  ["slow-web.atom", "The Slow Web", ["Why I still use RSS", "Small sites, big ideas"]],
  ["json-digest.json", "JSON Digest", ["Feeds without XML", "Parsing dates is hard"]],
]) {
  createFeed(name, title);
  for (const [i, post] of posts.entries()) publish(name, { title: post, publishedAt: day(i + 1) });
}

function escapeXml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

function render(name, feed) {
  const self = `${origin}/feeds/${name}`;
  const site = `${origin}/sites/${name}`;
  const { items } = feed;
  if (feed.format === "json") {
    return JSON.stringify({
      version: "https://jsonfeed.org/version/1.1",
      title: feed.title,
      home_page_url: site,
      feed_url: self,
      items: items.map((i) => ({
        id: i.url,
        url: i.url,
        title: i.title,
        content_html: i.content,
        ...(i.author ? { authors: [{ name: i.author }] } : {}),
        date_published: i.publishedAt,
        attachments: i.enclosures.map((e) => ({
          url: e.url,
          mime_type: e.type,
          size_in_bytes: e.length,
        })),
      })),
    });
  }
  if (feed.format === "atom") {
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(feed.title)}</title>
  <id>${self}</id>
  <link href="${site}"/>
  <link rel="self" href="${self}"/>
  <updated>${items[0]?.publishedAt ?? day(1)}</updated>
${items
  .map(
    (i) => `  <entry>
    <title>${escapeXml(i.title)}</title>
    <id>${i.url}</id>
    <link href="${i.url}"/>
    <updated>${i.publishedAt}</updated>${i.author ? `\n    <author><name>${escapeXml(i.author)}</name></author>` : ""}${i.enclosures.map((e) => `\n    <link rel="enclosure" href="${escapeXml(e.url)}" type="${e.type}" length="${e.length}"/>`).join("")}
    <content type="html">${escapeXml(i.content)}</content>
  </entry>`,
  )
  .join("\n")}
</feed>`;
  }
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(feed.title)}</title>
    <link>${site}</link>
    <description>${escapeXml(feed.title)}</description>
${items
  .map(
    (i) => `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${i.url}</link>
      <guid>${i.url}</guid>
      <pubDate>${new Date(i.publishedAt).toUTCString()}</pubDate>${i.enclosures.map((e) => `\n      <enclosure url="${escapeXml(e.url)}" type="${e.type}" length="${e.length}"/>`).join("")}
      <description>${escapeXml(i.content)}</description>
    </item>`,
  )
  .join("\n")}
  </channel>
</rss>`;
}

function send(res, status, type, body) {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(body);
}

async function readJSON(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url ?? "/", origin).pathname;
    const [, area, name, rest] = path.split("/");
    const text = "text/plain; charset=utf-8";

    if (req.method === "GET" && path === "/health") return send(res, 200, text, "ok");

    if (req.method === "GET" && area === "feeds" && feeds.has(name) && !rest) {
      const feed = feeds.get(name);
      if (feed.failing) return send(res, 500, text, "broken");
      return send(res, 200, TYPES[feed.format], render(name, feed));
    }

    if (req.method === "GET" && area === "images" && name?.endsWith(".svg")) {
      const [, width, height] = /^(\d+)x(\d+)\.svg$/.exec(name) ?? [null, "80", "80"];
      return send(
        res,
        200,
        "image/svg+xml",
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="#6a8caf"/></svg>`,
      );
    }

    if (req.method === "GET" && area === "slow") {
      setTimeout(() => send(res, 503, text, "too slow"), 20_000);
      return;
    }

    if (req.method === "GET" && area === "sites" && feeds.has(name)) {
      const feed = feeds.get(name);
      return send(
        res,
        200,
        "text/html; charset=utf-8",
        `<!doctype html><html><head><title>${escapeXml(feed.title)}</title>
<link rel="alternate" type="${TYPES[feed.format].split(";")[0]}" href="/feeds/${name}"></head>
<body><h1>${escapeXml(feed.title)}</h1></body></html>`,
      );
    }

    if (req.method === "GET" && area === "posts" && feeds.has(name)) {
      const item = feeds.get(name).items.find((i) => i.id === rest);
      if (item) {
        return send(
          res,
          200,
          "text/html; charset=utf-8",
          `<!doctype html><html><head><title>${escapeXml(item.title)}</title></head>
<body>${item.page ?? `<article><h1>${escapeXml(item.title)}</h1>${item.content}</article>`}</body></html>`,
        );
      }
    }

    if (req.method === "POST" && area === "_control") {
      const [, , , feedName, action] = path.split("/");
      const body = await readJSON(req);
      if (!action) {
        if (feeds.has(feedName)) return send(res, 409, text, "feed exists");
        if (!createFeed(feedName, body.title ?? feedName)) {
          return send(res, 400, text, "name must end in .rss, .atom or .json");
        }
        return send(res, 201, text, "created");
      }
      if (action === "items" && feeds.has(feedName)) {
        if (typeof body.title !== "string") return send(res, 400, text, "title is required");
        publish(feedName, body);
        return send(res, 201, text, "published");
      }
      if (action === "fail" && feeds.has(feedName)) {
        feeds.get(feedName).failing = true;
        return send(res, 201, text, "failing");
      }
    }

    send(res, 404, text, "not found");
  } catch (err) {
    send(res, 500, "text/plain; charset=utf-8", String(err));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`feed server on ${origin}`);
});
