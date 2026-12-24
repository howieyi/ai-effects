import { createRequire } from "node:module";
import { cp, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Bundle the workspace apps separately. Only the selected app runs in the gallery.
export async function buildPreview(work, root, dist) {
  const app = root + "../apps/" + work.app;
  const require = createRequire(app + "/package.json");
  const { build } = await import(
    pathToFileURL(
      require
        .resolve("vite/package.json")
        .replace(/package\.json$/, "dist/node/index.js"),
    )
  );
  const outDir = dist + "live/" + work.slug;
  const drawing = work.app === "airdraw";
  await build({
    root: app,
    base: "./",
    configFile: false,
    logLevel: "error",
    esbuild: { jsx: "automatic" },
    build: { outDir, emptyOutDir: true, copyPublicDir: !drawing },
    plugins: [
      {
        name: "gallery-model-paths",
        enforce: "pre",
        transform(code, id) {
          if (drawing && id.includes("/studio.html"))
            return code.replaceAll("/shaka.svg", "./shaka.svg");
          if (work.app === "koma" && id.endsWith("/data/cast.ts"))
            return code.replaceAll('"/models/', '"./models/');
        },
      },
    ],
  });
  // The drawing demo uses pointer input, so it needs no camera model or WASM.
  if (drawing)
    for (const icon of ["hello.svg", "shaka.svg"])
      await cp(app + "/public/" + icon, outDir + "/" + icon);
  const path = outDir + "/index.html";
  const html = await readFile(path, "utf8");
  const script = `<link rel="stylesheet" href="../../css/live.css"><script type="module">
    import { choreograph } from "../../js/choreography.js";
    const slug = ${JSON.stringify(work.slug)};
    if (slug !== "coaster" || new URLSearchParams(location.search).has("preview")) {
      document.body.dataset.demo = slug;
      choreograph(slug);
    }
  </script>`;
  await writeFile(path, html.replace("</body>", script + "</body>"));
}
