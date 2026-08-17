import { createMeridianApp } from "@the-meridian/sdk/server";

// Reads MERIDIAN_APP_ID / MERIDIAN_API_KEY / MERIDIAN_API_URL from the
// environment. When those are absent the app degrades gracefully
// (`configured === false`, `mintShopToken` returns null, gates read as
// ungated), so local development without Meridian keys still works.
export const meridian = createMeridianApp();
