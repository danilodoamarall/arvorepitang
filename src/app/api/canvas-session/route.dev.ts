import { publishSession } from "@/components/canvas/studio-session";

export async function POST(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (
    process.env.NODE_ENV !== "development" ||
    !host ||
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
    (origin !== "http://" + host && origin !== "https://" + host) ||
    request.headers.get("content-type") !== "application/json"
  ) {
    return new Response(null, { status: 403 });
  }
  if (Number(request.headers.get("content-length")) > 2_000_000)
    return new Response(null, { status: 413 });
  try {
    const { session, snapshot } = await request.json();
    if (typeof session !== "string") return new Response(null, { status: 400 });
    publishSession(process.cwd(), session, snapshot);
    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(null, {
      status:
        error instanceof TypeError || error instanceof SyntaxError ? 400 : 500,
    });
  }
}
