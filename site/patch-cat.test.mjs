import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dist = new URL("dist/", import.meta.url);
const read = (path) => readFileSync(new URL(path, dist), "utf8");

test("补丁猫 / 首页、自动预览与独立试玩入口", () => {
  assert.match(read("index.html"), /href="gallery.html#work-patch-cat"/);
  assert.match(
    read("gallery.html"),
    /data-source="live\/patch-cat\/\?preview"/,
  );
  assert.ok(readFileSync(new URL("img/gallery-patch-cat.jpg", dist)).length);
  const player = read("works/patch-cat/index.html");
  assert.ok(player.includes('src="../../live/patch-cat/"'));
  assert.match(player, /href="\.\.\/\.\.\/patch-cat\.zip"\s+download/);
  assert.doesNotMatch(player, /{{[^}]+}}/);
});

test("补丁猫 / 搜索、科学图解与笔记互通", () => {
  const links = JSON.parse(read("search.json")).map((row) => row[1]);
  for (const href of [
    "gallery.html#work-patch-cat",
    "knowledge/patch-cat/",
    "posts/patch-cat-stride/",
  ])
    assert.ok(links.includes(href), href);
  const article = read("knowledge/patch-cat/index.html");
  assert.match(article, /data-figure="patch-cat"/);
  assert.ok(article.includes('href="../../posts/patch-cat-stride/"'));
  assert.ok(article.includes('href="../../gallery.html#work-patch-cat"'));
});

test("补丁猫 / 动作图集、原始分镜与 Mac 源码包", () => {
  const live = new URL("live/patch-cat/", dist);
  const atlas = readFileSync(new URL("poses.png", live));
  assert.deepEqual(
    [atlas.readUInt32BE(16), atlas.readUInt32BE(20)],
    [2880, 3990],
  );
  assert.equal(
    read("live/patch-cat/boards/index.html"),
    readFileSync(
      new URL("../apps/patch-cat/index.html", import.meta.url),
      "utf8",
    ),
  );
  const entries = execFileSync(
    "unzip",
    ["-Z1", fileURLToPath(new URL("patch-cat.zip", dist))],
    { encoding: "utf8" },
  ).split("\n");
  const sounds = ["lift", "pet", "catch"].map(
    (name) => "sounds/" + name + ".wav",
  );
  for (const file of ["native-poses.png", "cat.js", "cat.css", ...sounds])
    assert.ok(readFileSync(new URL(file, live)).length, file);
  for (const file of [
    "main.swift",
    "CatArt.swift",
    "build.sh",
    "Info.plist",
    "Checks.swift",
    ...sounds,
  ])
    assert.ok(entries.includes("patch-cat/mac/" + file), file);
  assert.ok(
    !entries.some((name) => /\/(dist|node_modules|[^/]+\.app)\//.test(name)),
  );
});
