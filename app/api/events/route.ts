import { viewFor } from "@/lib/shop";
import { getStore } from "@/lib/server/store";
import { viewerFor } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Server-Sent Events: pushes the (viewer-specific) state to the browser whenever anything changes. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const viewer = viewerFor(req, url.searchParams.get("table"), url.searchParams.get("k"));
  const store = getStore();
  const enc = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (state: Parameters<typeof viewFor>[0]) =>
        controller.enqueue(enc.encode(`data: ${JSON.stringify(viewFor(state, viewer))}\n\n`));
      send(store.state);
      const unsubscribe = store.subscribe(send);
      // Comment lines keep proxies and phones from closing an idle connection.
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(enc.encode(": keep-alive\n\n"));
        } catch {
          cleanup();
        }
      }, 20_000);
      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
