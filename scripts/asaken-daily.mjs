// asaken 毎日のインスタ文案
// 毎日20時ごろ、Instagram(kenichi6479)用の投稿文を1つ選んで Discord に送る。
// 届いた文をコピーして、本人がインスタに投稿する(自動投稿はしない)。
// 中身は data/insta-posts.json(AI・動画制作のコツ / ひとり飯リールの紹介)。
// 全部の文章を一巡するまで同じものは出さない(一巡ごとに並び順をシャッフル。保存ファイルは不要)。
//
// 使い方:
//   node scripts/asaken-daily.mjs            … 今日の1件を選び、ASAKEN_DISCORD_WEBHOOK_URL があれば投稿
//   node scripts/asaken-daily.mjs --dry-run  … 今日の1件を表示するだけ
//   node scripts/asaken-daily.mjs --all      … 全部の文章と文字数を表示する(確認用)

import { readFileSync } from "node:fs";
const DATA = JSON.parse(readFileSync(new URL("../data/insta-posts.json", import.meta.url), "utf8"));
const POSTS = DATA.posts;
const LABEL = { tip: "AI・動画制作のコツ", reel: "ひとり飯リールの紹介" };

const build = p => `${p.text}\n\n${p.tags || DATA.tags[p.type] || ""}`.trim();

// 一巡ごとに並びを変える(巡目の番号から決まるので、毎回同じ結果になる)
function shuffled(n, seed) {
  const order = Array.from({ length: n }, (_, i) => i);
  let s = seed * 2654435761 % 4294967296 || 1;
  const rand = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function todaysPost() {
  const day = Math.floor((Date.now() + 9 * 3600e3) / 86400e3); // 日本時間の通し日数
  const cycle = Math.floor(day / POSTS.length);
  return POSTS[shuffled(POSTS.length, cycle + 1)[day % POSTS.length]];
}

if (process.argv.includes("--all")) {
  POSTS.forEach((p, i) => {
    const t = build(p);
    console.log(`---- ${i + 1}(${LABEL[p.type] || p.type}・${[...t].length}字) ----\n${t}\n`);
  });
  process.exit(0);
}

const post = todaysPost();
const caption = build(post);
const message = `📸 **今日のインスタ文案**(${LABEL[post.type] || post.type})\n長押しでコピーして、インスタに貼り付けてください。\n\n${caption}`;

if (process.argv.includes("--dry-run")) {
  console.log(message);
  process.exit(0);
}

const hook = process.env.ASAKEN_DISCORD_WEBHOOK_URL;
if (!hook) {
  console.log("ASAKEN_DISCORD_WEBHOOK_URL が未設定のため、Discord への投稿は省略しました。");
  process.exit(0);
}
const res = await fetch(hook, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: "asakenインスタ文案", content: message, allowed_mentions: { parse: [] } }),
});
if (!res.ok) {
  console.error(`Discord への投稿に失敗しました: ${res.status} ${await res.text()}`);
  process.exit(1);
}
console.log("Discord に投稿しました。");
