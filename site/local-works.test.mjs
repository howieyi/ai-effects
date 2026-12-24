import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import works from "./works.config.mjs";

const dist = new URL("dist/", import.meta.url);
const read = (file) => readFileSync(new URL(file, dist), "utf8");
test("展厅、独立作品和搜索使用同一份清单", () => {
  const gallery = read("gallery.html");
  const paths = JSON.parse(read("search.json")).map((row) => row[1]);
  assert.deepEqual(
    [...gallery.matchAll(/data-slug="([^"]+)"/g)].map((m) => m[1]),
    works.map((w) => w.slug),
  );
  for (const work of works) {
    assert.ok(paths.includes("gallery.html#work-" + work.slug));
    assert.ok(existsSync(new URL(work.poster, dist)));
    assert.ok(read("works/" + work.slug + "/index.html").includes(work.title));
  }
});
for (const [slug, note, required] of [
  [
    "coaster",
    "coaster-speed",
    ["public/rail.mp3", "src/track.ts", "tests.mjs", "tsconfig.json"],
  ],
  [
    "patch-lamb",
    "patch-lamb-bounce",
    [
      "mac/Walk.swift",
      "mac/build.sh",
      "mac/sounds/pet.wav",
      "mac/LambArt.swift",
    ],
  ],
]) {
  test(slug + " / 首页、试玩、笔记、案例及源码归档", () => {
    const link = "gallery.html#work-" + slug;
    assert.ok(read("index.html").includes('href="' + link + '"'));
    assert.ok(
      read("gallery.html").includes('data-source="live/' + slug + "/?preview"),
    );
    const player = read("works/" + slug + "/index.html");
    assert.ok(player.includes('src="../../live/' + slug + "/"));
    assert.ok(!player.includes("?preview"));
    const article = read("knowledge/" + slug + "/index.html");
    assert.ok(article.includes('data-figure="' + slug + '"'));
    assert.ok(article.includes("../../posts/" + note + "/"));
    assert.ok(read("posts/" + note + "/index.html").includes(link));
    const zip = fileURLToPath(new URL(slug + ".zip", dist));
    const entries = execFileSync("unzip", ["-Z1", zip], {
      encoding: "utf8",
    }).split("\n");
    for (const item of ["package.json", "README.md", "LICENSE", ...required])
      assert.ok(entries.includes(slug + "/" + item), item);
    assert.ok(
      entries.every(
        (name) =>
          !/(node_modules|\.app\/|\/dist\/|\.env|\.DS_Store)/.test(name),
      ),
    );
    if (slug === "coaster") {
      const config = JSON.parse(
        execFileSync("unzip", ["-p", zip, "coaster/tsconfig.json"]),
      );
      assert.ok(!config.extends && config.compilerOptions.noEmit);
      assert.ok(existsSync(new URL("live/coaster/rail.mp3", dist)));
    } else {
      const png = readFileSync(new URL("live/patch-lamb/poses.png", dist));
      assert.deepEqual(
        [png.readUInt32BE(16), png.readUInt32BE(20)],
        [2880, 3420],
      );
    }
  });
}
