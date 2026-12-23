import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The native app isn't a Vite entry. Publish only the browser adaptation and a
// source archive with a fixed file list, never the locally signed app or dist.
export async function buildPatchCat(root, dist) {
  const app = root + "../apps/patch-cat/";
  const live = dist + "live/patch-cat/";
  await mkdir(live + "boards", { recursive: true });
  for (const asset of ["index.html", "cat.css", "cat.js", "poses.png"]) {
    await cp(root + "patch-cat/" + asset, live + asset);
  }
  const sounds = ["pet", "lift", "catch"].map(
    (name) => "sounds/" + name + ".wav",
  );
  for (const file of sounds) await cp(app + "mac/" + file, live + file);
  await cp(app + "index.html", live + "boards/index.html");
  await cp(app + "mac/poses.png", live + "native-poses.png");
  const temp = await mkdtemp(join(tmpdir(), "patch-cat-"));
  try {
    const to = temp + "/patch-cat/";
    const swift = (await readdir(app + "mac")).filter((name) =>
      name.endsWith(".swift"),
    );
    for (const file of [
      "README.md",
      "package.json",
      "preview.png",
      "index.html",
      ...[
        "build.sh",
        "Info.plist",
        "poses.png",
        "preview.png",
        ...swift,
        ...sounds,
      ].map((name) => "mac/" + name),
    ])
      await cp(app + file, to + file);
    await cp(root + "../LICENSE", to + "LICENSE");
    execFileSync("zip", ["-q", "-r", dist + "patch-cat.zip", "patch-cat"], {
      cwd: temp,
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
