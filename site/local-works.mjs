import { execFileSync } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  writeFile,
  readFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Export only source and required media. Keep machine-local builds and signing
// artifacts out of the public archive.
export async function localWork(root, dist, slug) {
  const app = join(root, "../apps", slug);
  const live = join(dist, "live", slug);
  const temp = await mkdtemp(join(tmpdir(), slug + "-"));
  const dest = join(temp, slug);
  const copy = (from, to, files) =>
    Promise.all(files.map((file) => cp(join(from, file), join(to, file))));
  try {
    await mkdir(live, { recursive: true });
    await copy(app, dest, ["README.md", "package.json"]);
    await cp(join(root, "../LICENSE"), join(dest, "LICENSE"));
    if (slug === "patch-lamb") {
      await copy(join(root, slug), live, [
        "index.html",
        "lamb.js",
        "poses.png",
      ]);
      await cp(join(root, "patch-cat/cat.css"), join(live, "pet.css"));
      const sounds = ["catch", "lift", "pet"].map(
        (name) => "sounds/" + name + ".wav",
      );
      const mac = join(app, "mac");
      await copy(mac, live, sounds);
      await copy(app, dest, ["poses.png", "audio.py"]);
      const readme = await readFile(join(app, "README.md"), "utf8");
      await writeFile(
        join(dest, "README.md"),
        readme
          .replace(
            "从仓库根目录运行 `pnpm dev:lamb`",
            "在解压目录运行 `bash mac/build.sh && open dist/PatchLamb.app`",
          )
          .replace("apps/patch-lamb/dist/", "dist/")
          .replace("pnpm --filter @swayline/patch-lamb check", "pnpm check"),
      );
      await copy(mac, join(dest, "mac"), [
        "Info.plist",
        "build.sh",
        ...sounds,
        ...(await readdir(mac)).filter((name) => name.endsWith(".swift")),
      ]);
    } else if (slug === "coaster") {
      await copy(app, dest, ["index.html", "tests.mjs", "public/rail.mp3"]);
      const src = join(app, "src");
      await copy(
        src,
        join(dest, "src"),
        (await readdir(src)).filter((name) => name.endsWith(".ts")),
      );
      const config = JSON.parse(
        await readFile(join(root, "../tsconfig.base.json"), "utf8"),
      );
      config.compilerOptions.noEmit = true;
      config.include = ["src/**/*"];
      await writeFile(
        join(dest, "tsconfig.json"),
        JSON.stringify(config, null, 2),
      );
      const guide =
        "解压后在 coaster 目录运行 pnpm install 和 pnpm dev，浏览器打开 http://localhost:5180/ 。测试使用 Node.js 22.18+ 和 pnpm test。\n\n";
      await writeFile(
        join(dest, "README.md"),
        guide +
          (await readFile(join(app, "README.md"), "utf8"))
            .replace("根目录运行 `pnpm dev:coaster`，", "运行 `pnpm dev`，")
            .replace("依赖使用仓库的 pnpm 工作区。", ""),
      );
      await cp(join(dest, "README.md"), join(live, "README.txt"));
    } else throw new Error("未知本地作品 " + slug);
    execFileSync("zip", ["-qr", join(dist, slug + ".zip"), slug], {
      cwd: temp,
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
