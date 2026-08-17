import type { ActionFunctionArgs } from "react-router";
import {
  meridianChallengeResponse,
  verifyMeridianWebhook,
} from "@the-meridian/sdk/server";

/**
 * Webhooks forwarded by Meridian (Pub/Sub-sourced, re-serialized and re-signed).
 *
 * Shopify's own HMAC is not valid on a forwarded body, so `authenticate.webhook`
 * cannot be used here — Meridian's signature headers are verified instead.
 * Direct Shopify webhooks declared in shopify.app.toml keep their own routes
 * under /webhooks/app/*.
 *
 * This route verifies and acknowledges; it holds no per-topic handlers yet and
 * has no database dependency, which also keeps it trivially testable.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const rawBody = await request.text();
  // eslint-disable-next-line no-undef
  const secret = process.env.MERIDIAN_WEBHOOK_SECRET ?? "";

  // 1. Meridian's forward-host verification handshake ("meridian/verify").
  const challenge = await meridianChallengeResponse(rawBody, null, secret, {
    headers: request.headers,
  });
  if (challenge) {
    return Response.json(challenge);
  }

  // 2. Otherwise it is a forwarded webhook — verify Meridian's signature.
  const verified = await verifyMeridianWebhook({
    rawBody,
    headers: request.headers,
    secret,
  });
  if (!verified) {
    return new Response("invalid signature", { status: 401 });
  }

  const topic = request.headers.get("X-Shopify-Topic");
  const shop = request.headers.get("X-Shopify-Shop-Domain");
  console.log(`Received forwarded ${topic} webhook for ${shop}`);

  // No topic is handled here yet — every forwarded topic is acknowledged and
  // dropped. Two things to know before adding one:
  //
  // 1. Uninstall is deliberately NOT handled here. `app/uninstalled` arrives
  //    directly from Shopify at /webhooks/app/uninstalled (declared in
  //    shopify.app.toml, HMAC-verified), which deletes the shop's sessions.
  //    Doing it here as well would add a second, slower path with a real race:
  //    a forwarded uninstall delayed behind a retry can land *after* the
  //    merchant reinstalls, deleting the fresh session and logging them out. If
  //    you ever move uninstall handling here, drop the toml subscription at the
  //    same time so exactly one path acts.
  //
  // 2. An unhandled topic still returns 200, so Meridian records the delivery
  //    as successful. Add the `case` in the same change as the forward path, or
  //    a topic you forgot to handle looks healthy in the dashboard forever.
  return new Response(null, { status: 200 });
};
