import { normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { errorResponse, handleApiRequest, json, type ApiContext } from "./api-routes.ts";
import { DEMO_FRAME_CSP, DEMO_FRAME_PATH } from "./demo-frame.ts";
import { fileResponse, taggedResponse } from "./static-files.ts";
import { vendorBundle, type VendorName } from "./vendor.ts";

export { JUDGE_TURN_TIMEOUT_MS } from "./api-routes.ts";

export type ServerContext = ApiContext & { staticRoot: string };

/** Committed, not installed: mermaid is the heaviest download and only the page needs it (`bun run vendor:mermaid` refreshes it). */
const MERMAID_PATH = fileURLToPath(new URL("./vendor/mermaid.min.js", import.meta.url));
const ONIG_WASM_PATH = fileURLToPath(import.meta.resolve("shiki/dist/onig.wasm"));

const JS = "text/javascript; charset=utf-8";

/** A bundled library: built on first request, then an ETag the page can revalidate against. */
async function vendorResponse(req: Request, name: VendorName): Promise<Response> {
  const { body, etag } = await vendorBundle(name);
  return taggedResponse(req, `vendor/${name}`, new Blob([body]), etag, { "Content-Type": JS });
}

export async function handleRequest(req: Request, ctx: ServerContext): Promise<Response> {
  const url = new URL(req.url);
  try {
    if (url.pathname.startsWith("/api/")) return await handleApiRequest(req, ctx);
    if (req.method !== "GET") return json({ error: "method not allowed" }, 405);
    const route = `${req.method} ${url.pathname}`;
    if (route === "GET /vendor/mermaid.js") return await fileResponse(req, MERMAID_PATH, { "Content-Type": JS });
    if (route === "GET /vendor/onig.wasm") return await fileResponse(req, ONIG_WASM_PATH, { "Content-Type": "application/wasm" });
    if (route === "GET /vendor/shiki.js") return await vendorResponse(req, "shiki");
    if (route === "GET /vendor/plot.js") return await vendorResponse(req, "plot");
    return await serveStatic(req, url.pathname, ctx.staticRoot);
  } catch (error) {
    return errorResponse(error);
  }
}

async function serveStatic(req: Request, pathname: string, staticRoot: string): Promise<Response> {
  const notFound = () => new Response("Not found", { status: 404 });
  const rootPath = resolve(staticRoot);
  let requested: string;
  try {
    requested = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  } catch {
    return notFound(); // malformed percent-encoding
  }
  if (requested.includes("\0")) return notFound();
  let filePath = resolve(rootPath, normalize(requested));
  if (!filePath.startsWith(rootPath + sep)) return notFound();
  // A page without its extension (/about), as Cloudflare Pages serves it.
  if (!requested.includes(".") && !(await Bun.file(filePath).exists())) filePath = `${filePath}.html`;
  if (!(await Bun.file(filePath).exists())) return notFound();
  // The demo frame runs a persona's code: its own CSP keeps it off the network here too (src/server/demo-frame.ts).
  if (pathname === DEMO_FRAME_PATH) return fileResponse(req, filePath, { "Content-Security-Policy": DEMO_FRAME_CSP });
  return fileResponse(req, filePath);
}
