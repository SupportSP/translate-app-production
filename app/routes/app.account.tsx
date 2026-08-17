import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useNavigate } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { MeridianAccountPage } from "@the-meridian/sdk";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);

  return null;
};

export default function Account() {
  const navigate = useNavigate();

  return (
    <s-page heading="Account">
      <s-section>
        <MeridianAccountPage onChangePlan={() => navigate("/app/pricing")} />
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
