// The App Bridge custom elements (<s-app-nav>, <ui-modal>, <ui-save-bar>, …)
// are typed by @shopify/app-bridge-types, whose global JSX augmentation only
// loads once @shopify/app-bridge-react is part of the program. No module in
// this app imports it directly, so reference it here — otherwise <s-app-nav>
// in app/routes/app.tsx fails to typecheck.
/// <reference types="@shopify/app-bridge-react" />

export {};
