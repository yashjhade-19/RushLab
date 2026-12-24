import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
const doc = await readFile("dist/index.html", "utf8");
const worker = await readFile("server/worker.mjs", "utf8");
const html = doc.replace(
  "<head>",
  '<head><meta name="rushlab-cloud" content="enabled">',
);
if (html === doc || !worker.includes('"__RUSHLAB_HTML__"'))
  throw Error("Unexpected build format");
await mkdir("dist/server", { recursive: true });
await writeFile(
  "dist/server/index.js",
  worker.replace('"__RUSHLAB_HTML__"', () => JSON.stringify(html)),
);
await cp("drizzle", "dist/drizzle", { recursive: true });
