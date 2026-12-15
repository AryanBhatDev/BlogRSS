import type { Page } from "@playwright/test";
import type { Folder, Post, PostPage, Subscription } from "@repo/api-types";
import { expect, type Feeds } from "./fixtures";

// The worst data real blogs send, in one library. Each value is something a
// feed could plausibly contain, or the longest one the API accepts.

export const EMAIL = "bartholomew.fitzgerald@northwind-industries-holdings.example.com";
export const LONG_URL =
  "https://example.com/workspaces/northwind/projects/q3-launch/docs/9f8e7d6c5b4a3c2d1e0f9f8e7d6c5b4a3c2d1e0f?tab=comments&filter=unresolved";
export const LONG_TITLE =
  "Everything we learned from moving four hundred and twelve services, three data centres and one very patient operations team to a new platform in a single year, and why we would not do it again";
export const RTL_TITLE =
  "كيف تعلمت القراءة من جديد: ملاحظات عن المدونات و RSS في عام 2026 (الجزء الأول)";
const WORD = "Benachrichtigungseinstellungsübersichtsseitenaktualisierungsintervall";
/** Folder names stop at 100 characters. */
export const LONG_FOLDER = "Platform-Infrastructure-Reliability-".repeat(3).slice(0, 100);

const CSS_LINE = `.card{${"grid-template-columns:repeat(auto-fit,minmax(240px,1fr));".repeat(6)}}`;

/** An article with one of everything that can be too wide or too tall. */
const ARTICLE = `
<p>A paragraph with an address nobody shortened, ${LONG_URL}, and then more text after it.</p>
<h2>${WORD}</h2>
<p><a href="${LONG_URL}">${LONG_URL}</a></p>
<pre><code>${CSS_LINE}</code></pre>
<p>Run <code>${LONG_URL}</code> first.</p>
<table><thead><tr>${"<th>Quarterly revenue</th>".repeat(12)}</tr></thead>
<tbody><tr>${"<td>12,345,678.90</td>".repeat(12)}</tr><tr><td>${WORD}</td></tr></tbody></table>
<ul><li>One<ul><li>Two<ul><li>Three<ul><li>Four<ul><li>Five ${WORD}</li></ul></li></ul></li></ul></li></ul></li></ul>
<blockquote><blockquote><blockquote><p>${WORD}</p></blockquote></blockquote></blockquote>
<dl><dt>${WORD}</dt><dd>${LONG_URL}</dd></dl>
<details><summary>${WORD}${WORD}</summary><p>Inside</p></details>
<p dir="rtl">${RTL_TITLE}</p>
<p>👩🏽‍💻👨‍👩‍👧‍👦🏳️‍🌈${"🎉".repeat(80)}</p>`;

/** A reader whose name, blogs, folders and posts are all awkward. */
export async function worstLibrary(page: Page, feeds: Feeds) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const registered = await page.request.post("/api/v1/auth/register", {
    data: {
      name: "Christopher Alexander Montgomery-Wiśniewska-Kowalczyk III",
      email: `bartholomew.fitzgerald.${id}@northwind-industries.example.com`,
      password: "correct horse",
    },
  });
  expect(registered.status(), await registered.text()).toBe(201);

  const folder = async (name: string) => {
    const res = await page.request.post("/api/v1/folders", { data: { name } });
    expect(res.status(), await res.text()).toBe(201);
    return (await res.json()) as Folder;
  };
  const longFolder = await folder(LONG_FOLDER);
  const rtlFolder = await folder("مدونات التقنية والتصميم والكتابة الطويلة جدا");
  const emptyFolder = await folder("🗂️");

  const follow = async (feed: string, folderId?: string) => {
    const res = await page.request.post("/api/v1/subscriptions", {
      data: { url: feeds.url(feed), ...(folderId ? { folderId } : {}) },
    });
    expect(res.status(), await res.text()).toBe(201);
    return (await res.json()) as Subscription;
  };
  const posts: Record<string, string> = {};

  const long = await feeds.create(
    "atom",
    "Aleksandra Wiśniewska-Kowalczyk's notes on platform infrastructure, databases and everything else",
  );
  await feeds.publish(long, {
    title: LONG_TITLE,
    author: "Konstantin Oberhauser-Wettstein and María José de la Cruz y Fernández",
    content: ARTICLE,
    enclosures: [
      {
        url: `https://example.com/${"Q3_Board_Deck_FINAL_revised_".repeat(5)}v12.mp3`,
        type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        length: 987_654_321_012,
      },
    ],
  });
  await feeds.publish(long, { title: LONG_URL, author: EMAIL, content: ARTICLE });

  const unbroken = await feeds.create("atom", EMAIL);
  await feeds.publish(unbroken, {
    title: "J",
    author: EMAIL,
    content: `<p>${LONG_URL}${LONG_URL}</p>`,
    publishedAt: "2019-09-28T09:00:00Z",
  });
  await feeds.publish(unbroken, {
    title: '<script>alert("1")</script> &amp; **bold**',
    content: `<p><img src="${feeds.imageUrl("missing").replace(".svg", ".png")}" alt="${LONG_URL}"></p><p>Broken image above.</p>`,
    publishedAt: "2024-11-30T23:30:00-08:00",
  });

  const rtl = await feeds.create("atom", "مدونة نور الهدى عبد الرحمن للتقنية والتصميم والكتابة");
  await feeds.publish(rtl, {
    title: RTL_TITLE,
    author: "نور الهدى عبد الرحمن",
    content: `<p>${`${RTL_TITLE} `.repeat(6)}</p><ul><li>${RTL_TITLE}</li></ul><blockquote>${RTL_TITLE}</blockquote>`,
  });

  const emoji = await feeds.create("json", "👩🏽‍💻 Priya 🦊");
  await feeds.publish(emoji, {
    title: "👩🏽‍💻👨‍👩‍👧‍👦🏳️‍🌈🎉".repeat(12),
    author: "🦊",
    content: `<p><img src="${feeds.imageUrl("thumb")}" width="80" height="80"></p><p>Đặng Thị Ngọc Hân</p>`,
  });
  // Micro posts have no title.
  await feeds.publish(emoji, { title: "", content: `<p>${LONG_URL}</p>` });
  await feeds.publish(emoji, { title: "", content: "<p></p>" });
  await feeds.publish(emoji, { title: "", content: `<p>${LONG_TITLE} ${LONG_TITLE}</p>` });

  const longSub = await follow(long, longFolder.id);
  const unbrokenSub = await follow(unbroken);
  const rtlSub = await follow(rtl, rtlFolder.id);
  const emojiSub = await follow(emoji);
  const quietSub = await follow(await feeds.create("rss", "J"));

  for (const sub of [longSub, unbrokenSub, rtlSub, emojiSub]) {
    const res = await page.request.get(`/api/v1/posts?feedId=${sub.feed.id}`);
    for (const post of ((await res.json()) as PostPage).items) {
      posts[post.title || `micro:${post.summary.slice(0, 5)}`] = post.id;
      // One of each feed is saved, so rows with and without the mark mix.
      if (post.title === LONG_TITLE || post.title === RTL_TITLE) {
        await page.request.put(`/api/v1/posts/${post.id}/saved`);
      }
    }
  }
  const post = async (title: string) => {
    const found = posts[title];
    expect(found, `a post titled ${title}`).toBeDefined();
    return ((await (await page.request.get(`/api/v1/posts/${found}`)).json()) as Post).id;
  };
  return {
    folders: { long: longFolder, rtl: rtlFolder, empty: emptyFolder },
    subs: { long: longSub, unbroken: unbrokenSub, rtl: rtlSub, emoji: emojiSub, quiet: quietSub },
    posts: { long: await post(LONG_TITLE), url: await post(LONG_URL), rtl: await post(RTL_TITLE) },
    allPosts: Object.values(posts),
  };
}

/**
 * What the API would say for a reader with a huge backlog and a feed that
 * fails with a long reason. It answers the browser's next refetch.
 */
export async function hugeCounts(page: Page) {
  await page.route("**/api/v1/subscriptions", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const subs = (await (await route.fetch()).json()) as Subscription[];
    for (const [i, sub] of subs.entries()) {
      sub.unreadCount = [1_284_000, 1000, 999, 10, 0][i % 5] ?? 0;
      if (i % 2 === 0) {
        sub.feed.lastError = `GET ${LONG_URL}: the site answered 503 Service Unavailable`;
      }
    }
    await route.fulfill({ json: subs });
  });
}

/**
 * What doesn't fit on the screen, as text: sideways scrolling, text past the
 * edge of its box or cut off with no ellipsis, controls off screen and
 * controls on top of each other. Code and tables may scroll in their box.
 */
export const misfits = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join(".")} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}"`;
    const doc = document.documentElement;
    if (doc.scrollWidth > innerWidth) found.push(`page is ${doc.scrollWidth - innerWidth}px wide`);

    const shown = (el: Element) => {
      if (el.closest("[inert], nextjs-portal, svg, [hidden]")) return false;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1; // not sr-only
    };
    const all = [...document.body.querySelectorAll<HTMLElement>("*")].filter(shown);
    for (const el of all) {
      const style = getComputedStyle(el);
      if (el.closest("pre, table, select") || style.display === "inline") continue;
      const tooWide = el.scrollWidth - el.clientWidth;
      const ellipsis = style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none";
      if (tooWide > 1 && el.clientWidth > 0 && !ellipsis && !(el instanceof HTMLInputElement)) {
        // Negative margins and grown hit areas aren't content: measure text and images.
        const box = el.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let worst = 0;
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const parent = n.parentElement;
          if (!parent || !n.textContent?.trim() || !shown(parent)) continue;
          if (parent.closest("pre, table, select")) continue;
          // Text an ancestor inside this box already cuts off with an ellipsis is fine.
          let cut = false;
          for (let p: Element | null = parent; p && p !== el; p = p.parentElement) {
            if (getComputedStyle(p).overflowX !== "visible") cut = true;
          }
          if (cut) continue;
          range.selectNodeContents(n);
          const r = range.getBoundingClientRect();
          worst = Math.max(worst, r.right - box.right, box.left - r.left);
        }
        if (worst > 1) found.push(`text ${Math.round(worst)}px past ${name(el)}`);
      }
      // Cut off at the bottom, mid-line.
      if (
        style.overflowY === "hidden" &&
        style.webkitLineClamp === "none" &&
        el.scrollHeight - el.clientHeight > 2 &&
        el.textContent?.trim()
      ) {
        found.push(`${el.scrollHeight - el.clientHeight}px cut off the bottom of ${name(el)}`);
      }
    }

    // With a layer open, only its own controls can be reached.
    const layer = document.querySelector(
      ':is([role="dialog"], [role="alertdialog"], [role="menu"])[data-state="open"]',
    );
    const reachable = layer ? all.filter((el) => layer.contains(el)) : all;
    const controls = reachable.filter((el) =>
      el.matches("a[href], button, input, select, summary"),
    );
    for (const el of controls) {
      if (el.closest(".article")) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.right > innerWidth + 1) found.push(`off screen: ${name(el)}`);
    }
    // Two controls in the header or on one line must not touch.
    const boxes = controls
      .filter((el) => !el.matches(".river-title, .sub-title") && !el.closest(".article, main ul"))
      .map((el) => [el, el.getBoundingClientRect()] as const);
    for (const [i, [a, ra]] of boxes.entries()) {
      for (const [b, rb] of boxes.slice(i + 1)) {
        if (a.contains(b) || b.contains(a)) continue;
        const pad = matchMedia("(pointer: coarse)").matches ? 28 : 1; // grown crumbs
        if (
          Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left) > pad &&
          Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top) > pad
        ) {
          found.push(`${name(a)} over ${name(b)}`);
        }
      }
    }
    return [...new Set(found)];
  });
