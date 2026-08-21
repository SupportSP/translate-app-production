import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { MeridianProvider } from "@the-meridian/sdk";

import { authenticate } from "../shopify.server";
// Restored together with the identify block in the loader below.
// import { meridian } from "../meridian.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);

  // TEMPORARY (Meridian dev testing): identify is disabled on this loader.
  // React Router runs the parent and child loaders in parallel, so identify
  // used to reach Meridian seconds before afterAuth's lifecycle report and
  // created the install row first — which made the report read as a plain
  // re-auth and swallowed the app.installed automation trigger. With this off,
  // the lifecycle report is the only writer on a fresh install.
  //
  // Restore the block below once the platform-side fix ships.
  //
  // const { session, admin } = await authenticate.admin(request);
  //
  // // The shop's display name rides the identify call so Meridian's CRM (and
  // // email variables like {{store_name}}) have it immediately, instead of
  // // waiting for the hourly Partner-event sync. Best-effort: a failed lookup
  // // just omits the name and identify runs without it.
  // let shopName: string | undefined;
  // try {
  //   const response = await admin.graphql(`#graphql
  //     query shopName {
  //       shop {
  //         name
  //       }
  //     }`);
  //   const body = await response.json();
  //   shopName = body?.data?.shop?.name ?? undefined;
  // } catch {
  //   // Meridian's server-side enrichment still covers email/country/language.
  // }
  //
  // // null when Meridian is unconfigured — the app then renders without
  // // billing/entitlement features instead of failing.
  // const shopToken = await meridian.mintShopToken({
  //   shop: session.shop,
  //   ...(shopName ? { name: shopName } : {}),
  // });
  const shopToken = null;

  // eslint-disable-next-line no-undef
  return { apiKey: process.env.SHOPIFY_API_KEY || "", shopToken };
};

export default function App() {
  const { apiKey, shopToken } = useLoaderData<typeof loader>();

  return (
    <AppProvider embedded apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Home</s-link>
        <s-link href="/app/pricing">Pricing</s-link>
        <s-link href="/app/account">Account</s-link>
        <s-link href="/app/custom-fields">Custom fields</s-link>
      </s-app-nav>
      {shopToken ? (
        <MeridianProvider shopToken={shopToken}>
          <Outlet />
        </MeridianProvider>
      ) : (
        <Outlet />
      )}
    </AppProvider>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
