import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { MeridianPricingPage } from "@the-meridian/sdk";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);

  // Shopify only accepts a shop-admin return URL for a billing charge. Build it
  // here from the session shop and the app's client id — deriving it from
  // request.url or window.location is rejected with INVALID_RETURN_URL.
  const returnUrl = `https://${session.shop}/admin/apps/${
    // eslint-disable-next-line no-undef
    process.env.SHOPIFY_API_KEY
  }/app/pricing`;

  return { returnUrl };
};

export default function Pricing() {
  const { returnUrl } = useLoaderData<typeof loader>();

  return (
    <s-page heading="Pricing">
      <s-section>
        {/* Pass the loader-built returnUrl straight through — do not construct
            it here. No handlers are overridden: MeridianPricingPage already
            redirects to Shopify's confirmation page for paid plans, and
            refreshes in place when a subscribe result carries no
            confirmationUrl (a free plan that activated immediately). */}
        <MeridianPricingPage returnUrl={returnUrl} />
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
