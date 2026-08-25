import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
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
}

test("server-renders the Curi reader", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Curi — pequeñas cosas, bien guardadas<\/title>/i);
  assert.match(html, /Conocer gente nueva/i);
  assert.match(html, /Cómo moverse fácilmente por una ciudad nueva/i);
  assert.match(html, /Consejos básicos para mantener un coche/i);
  assert.match(html, /Empieza por lugares donde sea natural coincidir/i);
  assert.match(html, /class="edit-button"/i);
  assert.match(html, /✎/i);
  assert.match(html, /Pieza anterior; doble toque para salir/i);
  assert.match(html, />Cargar<\/span>/i);
  assert.match(html, /Pegar texto/i);
  assert.match(html, /accept="image\/\*,video\/\*,audio\/\*"/i);
  assert.match(html, /type="color"/i);
  assert.match(html, /--reader-surface/i);
  assert.match(html, /app-shell mode-light/i);
  assert.match(html, /placeholder="Buscar"/i);
  assert.doesNotMatch(html, /Sin título/i);
  assert.doesNotMatch(html, /reader-frame frame-/i);
  assert.doesNotMatch(html, /progress-track|progress-segment|Pieza \d+ de \d+/i);
  assert.doesNotMatch(html, /Desliza para cambiar|Continúa explorando|guardado hoy|Archivo visual|Reproductor multimedia/i);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|SkeletonPreview/i);
});
