import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { useState } from "react";
import { useFetcher } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { createMeridianAdminClient } from "@the-meridian/sdk/server";
import type { CustomFieldValue } from "@the-meridian/sdk";
import { useOptionalMeridian } from "@the-meridian/sdk";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);

  return null;
};

// Server-side write: the same server-to-server call a backend job would make.
// The API key never reaches the browser — the form posts here and this action
// calls Meridian with the key from the environment.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const handle = String(form.get("handle") ?? "").trim();
  const raw = String(form.get("value") ?? "");

  if (!handle) return { error: "Field handle is required." };

  // eslint-disable-next-line no-undef
  const { MERIDIAN_APP_ID, MERIDIAN_API_KEY, MERIDIAN_API_URL } = process.env;
  if (!MERIDIAN_APP_ID || !MERIDIAN_API_KEY) {
    return { error: "MERIDIAN_APP_ID / MERIDIAN_API_KEY are not set." };
  }

  // "" clears the field. Otherwise store what the input parses as (numbers,
  // booleans, arrays, objects via JSON), falling back to the plain string.
  let value: CustomFieldValue = raw;
  if (raw === "") {
    value = null;
  } else {
    try {
      value = JSON.parse(raw) as CustomFieldValue;
    } catch {
      // keep the string
    }
  }

  const admin = createMeridianAdminClient({
    appId: MERIDIAN_APP_ID,
    apiKey: MERIDIAN_API_KEY,
    ...(MERIDIAN_API_URL ? { baseUrl: MERIDIAN_API_URL } : {}),
  });

  try {
    const result = await admin.setCustomFields({
      shopDomain: session.shop,
      values: { [handle]: value },
    });
    return { written: result.values };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
};

export default function CustomFields() {
  const meridian = useOptionalMeridian();
  const fetcher = useFetcher<typeof action>();
  const [handle, setHandle] = useState("");
  const [value, setValue] = useState("");

  const fields = meridian?.customer?.customFields ?? {};
  const entries = Object.entries(fields);
  const writing = fetcher.state !== "idle";

  return (
    <s-page heading="Custom fields">
      <s-section heading="Values read from /public/me">
        {meridian === null ? (
          <s-paragraph>
            Meridian is not configured — no shop token, nothing to read.
          </s-paragraph>
        ) : entries.length === 0 ? (
          <s-paragraph>
            No values yet. Write one below, then refresh.
          </s-paragraph>
        ) : (
          entries.map(([key, val]) => (
            <s-paragraph key={key}>
              <s-text type="strong">{key}</s-text>: {JSON.stringify(val)}
            </s-paragraph>
          ))
        )}
        <s-button
          onClick={() => meridian?.refresh()}
          disabled={meridian === null}
        >
          Refresh
        </s-button>
      </s-section>

      <s-section heading="Write a value (server-side, API key)">
        <s-paragraph>
          The handle must match a custom field definition created for this app
          in Meridian (CRM → Custom fields) — an unknown handle is a 422. Leave
          the value empty to clear the field. Values that parse as JSON are
          stored typed (numbers, booleans, arrays, objects).
        </s-paragraph>
        <s-text-field
          name="handle"
          label="Field handle"
          details="e.g. test_score"
          value={handle}
          onChange={(e) => setHandle(e.currentTarget.value)}
        ></s-text-field>
        <s-text-field
          name="value"
          label="Value"
          details='e.g. 87, true, "gold", {"a": 1} — empty clears'
          value={value}
          onChange={(e) => setValue(e.currentTarget.value)}
        ></s-text-field>
        <s-button
          variant="primary"
          disabled={writing}
          onClick={() => fetcher.submit({ handle, value }, { method: "post" })}
        >
          {writing ? "Writing…" : "Write"}
        </s-button>
        {fetcher.data && "error" in fetcher.data && (
          <s-paragraph>Write failed: {fetcher.data.error}</s-paragraph>
        )}
        {fetcher.data && "written" in fetcher.data && (
          <s-paragraph>
            Written. Full map after write:{" "}
            {JSON.stringify(fetcher.data.written)} — now hit Refresh above to
            read it back through /public/me.
          </s-paragraph>
        )}
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
