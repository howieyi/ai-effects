import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as agent from "./agent-curriculum.mjs";
import * as science from "./curriculum.mjs";
import cases from "./knowledge.config.mjs";
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const seen = new Set();
for (const track of [science, agent]) {
  const { chapters, foundations } = track,
    ai = track === agent;
  const catalog = await read(ai ? "dist/agent.html" : "dist/knowledge.html");
  const before = seen.size;
  const handbook = await read(
    ai ? "dist/knowledge/agent-handbook.md" : "dist/knowledge/handbook.md",
  );
  for (const [moduleName, , , entries] of chapters) {
    const { default: labs } = await import("./js/labs/" + moduleName + ".js");
    for (const [key, ...related] of entries) {
      assert.ok(!seen.has(key));
      for (const ref of foundations[key] || []) assert.ok(seen.has(ref), ref);
      seen.add(key);
      test(key, async () => {
        const lab = labs[key],
          [label, min, max, step, value] = lab.control;
        assert.ok(label && min <= value && value <= max && step > 0);
        for (const field of [
          "title",
          "summary",
          "concept",
          "question",
          "answer",
          "experiment",
        ])
          assert.ok(lab[field]?.trim(), field);
        const html = await read("dist/learn/" + key + "/index.html");
        assert.ok(catalog.includes('href="learn/' + key + '/"'));
        assert.ok(handbook.includes("### " + lab.title));
        assert.ok(html.includes('data-lab="' + key + '"'));
        const md = await read(
          (ai ? "knowledge/agent/" : "knowledge/lessons/") + key + ".md",
        );
        assert.ok(md.includes("](https://"));
        for (const id of related) {
          assert.ok(cases.some((c) => c.slug === id));
          assert.ok(html.includes("../../knowledge/" + id + "/"));
          assert.ok(
            (await read("dist/knowledge/" + id + "/index.html")).includes(
              "../../learn/" + key + "/",
            ),
          );
        }
        const times = [0, 0.37, 1.5, 3.2, 6];
        const draws = (v) =>
          times.map((t) => {
            const [metric, svg] = lab.draw(v, t);
            assert.ok(svg.includes("<") && metric);
            assert.doesNotMatch(metric + svg, /NaN|Infinity|undefined/);
            return svg;
          });
        assert.notDeepEqual(draws(min), draws(max));
        assert.ok(new Set(draws(value)).size > 1);
      });
    }
  }
  const count = seen.size - before;
  test(ai ? "agent progress" : "course progress", () =>
    assert.equal((catalog.match(/data-unit="/g) || []).length, count),
  );
}
