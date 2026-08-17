import "@shopify/shopify-app-react-router/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-react-router/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import prisma from "./db.server";
import { meridian } from "./meridian.server";

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.July26,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  hooks: {
    // Registers Meridian's Pub/Sub webhooks on the shop and reports the
    // authentication so install automations fire. Best-effort: it never throws.
    //
    // The SDK's optional `{ request }` argument (which reads the affiliate
    // referral cookie off the OAuth callback) is not wired up here because
    // @shopify/shopify-app-react-router 1.2.x only passes `{ session, admin }`
    // to this hook — there is no request to forward. Referral attribution
    // therefore relies on Meridian's server-side stash. Pass it here if a
    // future version of the package adds `request` to AfterAuthOptions.
    afterAuth: async ({ session }) => {
      const result = await meridian.afterAuth(session);

      // Every layer below here is best-effort: per-topic failures are collected
      // into `errors` rather than thrown, so without this line a shop that
      // registered nothing looks identical to one that registered everything —
      // and the first sign of trouble would be billing silently not working.
      // This is the only observation point for the whole install wiring.
      const failed = result.errors.length > 0;
      console[failed ? "error" : "log"]("[meridian] afterAuth", {
        shop: session.shop,
        registered: result.registered,
        updated: result.updated,
        lifecycleNotified: result.lifecycleNotified,
        referralForwarded: result.referralForwarded,
        errors: result.errors,
      });
    },
  },
  future: {
    expiringOfflineAccessTokens: true,
  },
  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

export default shopify;
export const apiVersion = ApiVersion.July26;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;
