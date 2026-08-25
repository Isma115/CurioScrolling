import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const clientDir = path.join(root, "dist", "client");
const outputDir = path.join(root, "www");

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await cp(clientDir, outputDir, { recursive: true });

const serverUrl = `${pathToFileURL(path.join(root, "dist", "server", "index.js")).href}?mobile=${Date.now()}`;
const { default: worker } = await import(serverUrl);
const response = await worker.fetch(
  new Request("http://localhost/", { headers: { accept: "text/html" } }),
  {
    ASSETS: {
      fetch: async () => new Response("Not found", { status: 404 }),
    },
  },
  {
    waitUntil() {},
    passThroughOnException() {},
  },
);

if (!response.ok) {
  throw new Error(`No se pudo generar la página móvil: ${response.status}`);
}

const html = await response.text();
const mobileMeta =
  '<meta name="mobile-web-app-capable" content="yes"><meta name="theme-color" content="#f5f6f3">';
await writeFile(path.join(outputDir, "index.html"), html.replace("</head>", `${mobileMeta}</head>`), "utf8");

console.log(`Contenido móvil generado en ${outputDir}`);
