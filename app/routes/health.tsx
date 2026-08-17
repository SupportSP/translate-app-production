/**
 * GET /health — probed by Meridian's deploy verification with a 5s timeout.
 *
 * Deliberately dependency-free: no database query, no Shopify call. It answers
 * "this revision is serving", which is what the deploy gate needs.
 */
export const loader = () => {
  return new Response("ok", {
    status: 200,
    headers: {
      "Content-Type": "text/plain",
      "Cache-Control": "no-store",
    },
  });
};
