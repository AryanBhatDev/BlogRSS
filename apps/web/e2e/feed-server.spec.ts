import { expect, test } from "./fixtures";

test("the feed server serves RSS, Atom and JSON Feed fixtures", async ({ request, feeds }) => {
  const rss = await request.get(feeds.url("field-notes.rss"));
  expect(rss.headers()["content-type"]).toContain("application/rss+xml");
  expect(await rss.text()).toContain("<title>Pressing flowers</title>");

  const atom = await request.get(feeds.url("slow-web.atom"));
  expect(atom.headers()["content-type"]).toContain("application/atom+xml");
  expect(await atom.text()).toContain("<title>Why I still use RSS</title>");

  const json = await request.get(feeds.url("json-digest.json"));
  expect(json.headers()["content-type"]).toContain("application/feed+json");
  expect((await json.json()).items[0].title).toBe("Parsing dates is hard");
});

test("a test can publish a new item to a feed while it runs", async ({ request, feeds }) => {
  const name = await feeds.create("rss", "Live Notes");
  expect(await (await request.get(feeds.url(name))).text()).not.toContain("<item>");

  await feeds.publish(name, { title: "Hello from the live river" });

  const feed = await (await request.get(feeds.url(name))).text();
  expect(feed).toContain("<title>Hello from the live river</title>");
  const link = feed.match(/<link>([^<]+\/posts\/[^<]+)<\/link>/)?.[1];
  expect(link, "item links to an article page").toBeTruthy();
  const article = await request.get(link as string);
  expect(await article.text()).toContain("<h1>Hello from the live river</h1>");
});
