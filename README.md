# Shopify App Template - React Router

This is a template for building a [Shopify app](https://shopify.dev/docs/apps/getting-started) using [React Router](https://reactrouter.com/). It was forked from the [Shopify Remix app template](https://github.com/Shopify/shopify-app-template-remix) and converted to React Router.

Rather than cloning this repo, follow the [Quick Start steps](https://github.com/Shopify/shopify-app-template-react-router#quick-start).

Visit the [`shopify.dev` documentation](https://shopify.dev/docs/api/shopify-app-react-router) for more details on the React Router app package.

## Upgrading from Remix

If you have an existing Remix app that you want to upgrade to React Router, please follow the [upgrade guide](https://github.com/Shopify/shopify-app-template-react-router/wiki/Upgrading-from-Remix). Otherwise, please follow the quick start guide below.

## Quick start

### Prerequisites

Before you begin, you'll need to [download and install the Shopify CLI](https://shopify.dev/docs/apps/tools/cli/getting-started) if you haven't already.

### Setup

```shell
shopify app init --template=https://github.com/Shopify/shopify-app-template-react-router
```

### Local Development

```shell
shopify app dev
```

Press P to open the URL to your app. Once you click install, you can start development.

Local development is powered by [the Shopify CLI](https://shopify.dev/docs/apps/tools/cli). It logs into your account, connects to an app, provides environment variables, updates remote config, creates a tunnel and provides commands to generate extensions.

### Authenticating and querying data

To authenticate and query data you can use the `shopify` const that is exported from `/app/shopify.server.js`:

```js
export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);

  const response = await admin.graphql(`
    {
      products(first: 25) {
        nodes {
          title
          description
        }
      }
    }`);

  const {
    data: {
      products: { nodes },
    },
  } = await response.json();

  return nodes;
}
```

This app is wired up with:

1. Shopify app setup in [/app/shopify.server.ts](./app/shopify.server.ts), including the Meridian `afterAuth` hook.
2. Meridian entitlements and billing — see [Hosting on Meridian](#hosting-on-meridian).
3. Direct Shopify webhooks in [/app/routes/webhooks.app.uninstalled.tsx](./app/routes/webhooks.app.uninstalled.tsx) and [/app/routes/webhooks.app.scopes_update.tsx](./app/routes/webhooks.app.scopes_update.tsx), plus Meridian-forwarded webhooks in [/app/routes/webhooks.shopify.tsx](./app/routes/webhooks.shopify.tsx).

Please read the [documentation for @shopify/shopify-app-react-router](https://shopify.dev/docs/api/shopify-app-react-router) to see what other API's are available.

## Shopify Dev MCP

This template is configured with the Shopify Dev MCP. This instructs [Cursor](https://cursor.com/), [GitHub Copilot](https://github.com/features/copilot) and [Claude Code](https://claude.com/product/claude-code) and [Google Gemini CLI](https://github.com/google-gemini/gemini-cli) to use the Shopify Dev MCP.

For more information on the Shopify Dev MCP please read [the documentation](https://shopify.dev/docs/apps/build/devmcp).

## Deployment

### Application Storage

Sessions are stored with [Prisma](https://www.prisma.io/) against **MySQL** (`prisma/schema.prisma`),
not the template's default SQLite. Meridian hosting provisions the database and injects
`DATABASE_URL` at runtime, so the app must never define it — see the Meridian section below.

The `Session` model is a cross-repo contract: Meridian's backend reads and writes that table
directly for billing token exchange, so keep every field (including `refreshToken` and
`refreshTokenExpires`) exactly as it is.

Migrations are applied at container start (`docker-start` → `setup` → `prisma generate && prisma migrate deploy`).
Never move them into the Docker build — Cloud Build has no database access.

The MySQL baseline in `prisma/migrations/0_init/` was generated offline, with no database running:

```shell
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script \
  > prisma/migrations/0_init/migration.sql
```

### Build

Build the app by running the command below with the package manager of your choice:

Using yarn:

```shell
yarn build
```

Using npm:

```shell
npm run build
```

Using pnpm:

```shell
pnpm run build
```

## Hosting on Meridian

This app is hosted by [Meridian](https://the-meridian.ai) at
**https://translate-app-production-1.the-meridian.app** (Cloud Run, MySQL on Cloud SQL through a proxy
sidecar), and uses [`@the-meridian/sdk`](https://www.npmjs.com/package/@the-meridian/sdk) for
entitlements and billing.

### How the Meridian wiring fits together

| Piece | File | What it does |
| --- | --- | --- |
| App entrypoint | `app/meridian.server.ts` | `createMeridianApp()`. Degrades gracefully when the env vars are missing, so local dev works without keys. |
| Install wiring | `app/shopify.server.ts` (`hooks.afterAuth`) | `meridian.afterAuth(session, { request })` — registers Meridian's Pub/Sub webhooks, reports the authentication, forwards affiliate referrals. Never throws. |
| Shop token | `app/routes/app.tsx` loader | `meridian.mintShopToken({ shop })`, passed to `<MeridianProvider>`. `null` when unconfigured, in which case the app renders without Meridian. |
| Pricing / account | `app/routes/app.pricing.tsx`, `app/routes/app.account.tsx` | `<MeridianPricingPage>` / `<MeridianAccountPage>`, rendered inside Polaris web components. |
| Forwarded webhooks | `app/routes/webhooks.shopify.tsx` | `POST /webhooks/shopify`. Answers Meridian's `meridian/verify` handshake, then verifies Meridian's signature. |
| Health check | `app/routes/health.tsx` | `GET /health` → 200, dependency-free. Meridian's deploy verification probes it with a 5s timeout. |

Two details that are easy to get wrong:

- **`returnUrl` must be a shop-admin URL.** Build it in the loader as
  `https://${session.shop}/admin/apps/${process.env.SHOPIFY_API_KEY}/app/pricing`. Anything derived
  from `request.url` or `window.location` is rejected with `INVALID_RETURN_URL`.
- **Forwarded webhooks are re-signed by Meridian**, so Shopify's HMAC no longer validates the body —
  `/webhooks/shopify` must not use `authenticate.webhook`. Webhooks declared in `shopify.app.toml`
  arrive directly from Shopify and keep their own routes under `/webhooks/app/*`.

### Environment variables

See [`.env.example`](./.env.example). In short:

- **Injected by Meridian hosting** (do not set these in the dashboard): `MERIDIAN_APP_ID`,
  `MERIDIAN_API_URL`, `MERIDIAN_API_KEY` (a hosting key Meridian creates for the app),
  `MERIDIAN_WEBHOOK_SECRET`, `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `DATABASE_URL`, `NODE_ENV`.
  A value you set for any of them overrides the managed one, so never copy them from another
  environment or platform.
- **Added by you** as hosting variables, on Production: `SHOPIFY_APP_URL` and `SCOPES` (identical
  to `[access_scopes]` in `shopify.app.toml`).

`shopify app deploy` pushes the URLs, scopes and webhook subscriptions in `shopify.app.toml` to the
live Shopify app config.

## Gotchas / Troubleshooting

### Database tables don't exist

If you get an error like:

```
The table `main.Session` does not exist in the current database.
```

Create the database for Prisma. Run the `setup` script in `package.json` using `npm`, `yarn` or `pnpm`.

### Navigating/redirecting breaks an embedded app

Embedded apps must maintain the user session, which can be tricky inside an iFrame. To avoid issues:

1. Use `Link` from `react-router` or `@shopify/polaris`. Do not use `<a>`.
2. Use `redirect` returned from `authenticate.admin`. Do not use `redirect` from `react-router`
3. Use `useSubmit` from `react-router`.

This only applies if your app is embedded, which it will be by default.

### Webhooks: shop-specific webhook subscriptions aren't updated

If you are registering webhooks in the `afterAuth` hook, using `shopify.registerWebhooks`, you may find that your subscriptions aren't being updated.

Instead of using the `afterAuth` hook declare app-specific webhooks in the `shopify.app.toml` file. This approach is easier since Shopify will automatically sync changes every time you run `deploy` (e.g: `npm run deploy`). Please read these guides to understand more:

1. [app-specific vs shop-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions)
2. [Create a subscription tutorial](https://shopify.dev/docs/apps/build/webhooks/subscribe/get-started?deliveryMethod=https)

If you do need shop-specific webhooks, keep in mind that the package calls `afterAuth` in 2 scenarios:

- After installing the app
- When an access token expires

During normal development, the app won't need to re-authenticate most of the time, so shop-specific subscriptions aren't updated. To force your app to update the subscriptions, uninstall and reinstall the app. Revisiting the app will call the `afterAuth` hook.

### Webhooks: Admin created webhook failing HMAC validation

Webhooks subscriptions created in the [Shopify admin](https://help.shopify.com/en/manual/orders/notifications/webhooks) will fail HMAC validation. This is because the webhook payload is not signed with your app's secret key.

The recommended solution is to use [app-specific webhooks](https://shopify.dev/docs/apps/build/webhooks/subscribe#app-specific-subscriptions) defined in your toml file instead. Test your webhooks by triggering events manually in the Shopify admin(e.g. Updating the product title to trigger a `PRODUCTS_UPDATE`).

### Webhooks: Admin object undefined on webhook events triggered by the CLI

When you trigger a webhook event using the Shopify CLI, the `admin` object will be `undefined`. This is because the CLI triggers an event with a valid, but non-existent, shop. The `admin` object is only available when the webhook is triggered by a shop that has installed the app. This is expected.

Webhooks triggered by the CLI are intended for initial experimentation testing of your webhook configuration. For more information on how to test your webhooks, see the [Shopify CLI documentation](https://shopify.dev/docs/apps/tools/cli/commands#webhook-trigger).

### Incorrect GraphQL Hints

By default the [graphql.vscode-graphql](https://marketplace.visualstudio.com/items?itemName=GraphQL.vscode-graphql) extension for will assume that GraphQL queries or mutations are for the [Shopify Admin API](https://shopify.dev/docs/api/admin). This is a sensible default, but it may not be true if:

1. You use another Shopify API such as the storefront API.
2. You use a third party GraphQL API.

If so, please update [.graphqlrc.ts](https://github.com/Shopify/shopify-app-template-react-router/blob/main/.graphqlrc.ts).

### Using Defer & await for streaming responses

By default the CLI uses a cloudflare tunnel. Unfortunately cloudflare tunnels wait for the Response stream to finish, then sends one chunk. This will not affect production.

To test [streaming using await](https://reactrouter.com/api/components/Await#await) during local development we recommend [localhost based development](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options#localhost-based-development).

### "nbf" claim timestamp check failed

This is because a JWT token is expired. If you are consistently getting this error, it could be that the clock on your machine is not in sync with the server. To fix this ensure you have enabled "Set time and date automatically" in the "Date and Time" settings on your computer.

### Using MongoDB and Prisma

If you choose to use MongoDB with Prisma, there are some gotchas in Prisma's MongoDB support to be aware of. Please see the [Prisma SessionStorage README](https://www.npmjs.com/package/@shopify/shopify-app-session-storage-prisma#mongodb).

### Unable to require(`C:\...\query_engine-windows.dll.node`).

Unable to require(`C:\...\query_engine-windows.dll.node`).
The Prisma engines do not seem to be compatible with your system.

query_engine-windows.dll.node is not a valid Win32 application.

**Fix:** Set the environment variable:

```shell
PRISMA_CLIENT_ENGINE_TYPE=binary
```

This forces Prisma to use the binary engine mode, which runs the query engine as a separate process and can work via emulation on Windows ARM64.

## Resources

React Router:

- [React Router docs](https://reactrouter.com/home)

Shopify:

- [Intro to Shopify apps](https://shopify.dev/docs/apps/getting-started)
- [Shopify App React Router docs](https://shopify.dev/docs/api/shopify-app-react-router)
- [Shopify CLI](https://shopify.dev/docs/apps/tools/cli)
- [Shopify App Bridge](https://shopify.dev/docs/api/app-bridge-library).
- [Polaris Web Components](https://shopify.dev/docs/api/app-home/polaris-web-components).
- [App extensions](https://shopify.dev/docs/apps/app-extensions/list)
- [Shopify Functions](https://shopify.dev/docs/api/functions)

Internationalization:

- [Internationalizing your app](https://shopify.dev/docs/apps/best-practices/internationalization/getting-started)

<!-- Redeploy trigger: 2026-08-07 auto-deploy test (take 2) -->
