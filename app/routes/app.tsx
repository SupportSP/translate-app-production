import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { MeridianProvider } from "@the-meridian/sdk";

import { authenticate } from "../shopify.server";
import { meridian } from "../meridian.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  // null when Meridian is unconfigured — the app then renders without
  // billing/entitlement features instead of failing.
  const shopToken = await meridian.mintShopToken({ shop: session.shop });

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
