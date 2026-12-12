import { test as base, expect, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

/**
 * Shared fixture for the real browser-mode suite.
 *
 * Every request the page makes is checked: anything that is not served by the
 * local browser-mode server is aborted and recorded, and the test fails at the
 * end if any such request was attempted. This is how the suite verifies the
 * app works with no internet access and depends on no CDN, remote font or
 * analytics service. Uncaught page errors also fail the test. Both checks are
 * automatic fixtures, so they apply to every test that imports `test` from here.
 */
export const test = base.extend<{ externalRequests: string[]; pageErrors: string[] }>({
  externalRequests: [
    async ({ context }, use) => {
      const external: string[] = [];
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        const local =
          url.protocol === "data:" ||
          url.protocol === "blob:" ||
          (url.protocol === "http:" && url.hostname === "localhost");
        if (local) {
          return route.continue();
        }
        external.push(url.toString());
        return route.abort("internetdisconnected");
      });
      await use(external);
      expect(external, "the app requested non-local resources").toEqual([]);
    },
    { auto: true },
  ],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors, "uncaught errors in the page").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export function fixturePath(name: string): string {
  return fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
}

/** Clicks `trigger`, then answers the browser file chooser it opens. */
export async function chooseFile(page: Page, trigger: () => Promise<void>, filePath: string) {
  const chooser = page.waitForEvent("filechooser");
  await trigger();
  await (await chooser).setFiles(filePath);
}

export async function importFixture(page: Page, name: string) {
  await chooseFile(
    page,
    () => page.getByRole("button", { name: "Import MIDI" }).click(),
    fixturePath(name),
  );
  await expect(page.locator(".summary-bar")).toContainText(`Loaded ${name}`);
  await page.waitForSelector(".voice-legend");
}
