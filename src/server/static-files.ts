import { stat } from "node:fs/promises";

/** Text worth packing; fonts and pictures are compressed already. */
const PACKED = /\.(html|css|js|json|svg|webmanifest|wasm)$/;
const PACK_MIN = 1024;

/** Each file's gzipped bytes, for as long as the file on disk is the one they were made from. */
const packed = new Map<string, { etag: string; bytes: Uint8Array<ArrayBuffer> }>();

const acceptsGzip = (req: Request) => /\bgzip\b/.test(req.headers.get("accept-encoding") ?? "");

/** Whether the browser already holds this version. Weak comparison: the packed and the plain bytes are one version. */
function holds(req: Request, etag: string): boolean {
  const bare = (tag: string) => tag.trim().replace(/^W\//, "");
  return (req.headers.get("if-none-match") ?? "").split(",").some((tag) => bare(tag) === bare(etag));
}

/** Gzips off the main thread, once per version of `key`. */
async function pack(key: string, etag: string, source: Blob): Promise<Uint8Array<ArrayBuffer>> {
  const had = packed.get(key);
  if (had?.etag === etag) return had.bytes;
  const bytes = new Uint8Array(await new Response(source.stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  packed.set(key, { etag, bytes });
  return bytes;
}

/** `body` under `etag`: a 304 when the browser holds it, gzipped when `gzip` and the browser takes it. */
export async function taggedResponse(req: Request, key: string, body: Blob, etag: string, headers: Record<string, string>, gzip = true): Promise<Response> {
  const all: Record<string, string> = { "Cache-Control": "no-cache", ETag: etag, Vary: "Accept-Encoding", ...headers };
  if (holds(req, etag)) return new Response(null, { status: 304, headers: all });
  if (!gzip || body.size < PACK_MIN || !acceptsGzip(req)) return new Response(body, { headers: all });
  return new Response(await pack(key, etag, body), { headers: { ...all, "Content-Encoding": "gzip" } });
}

/**
 * A file from disk, read fresh: every load asks whether it changed (`no-cache`) and one that has not costs an empty
 * 304. The tag is the file's size and time, so an edit shows on the next reload with no restart.
 */
export async function fileResponse(req: Request, path: string, headers: Record<string, string> = {}): Promise<Response> {
  const { size, mtimeMs } = await stat(path);
  const file = Bun.file(path);
  return taggedResponse(req, path, file, `W/"${size.toString(16)}-${Math.round(mtimeMs * 1000).toString(16)}"`, { "Content-Type": file.type, ...headers }, PACKED.test(path));
}
