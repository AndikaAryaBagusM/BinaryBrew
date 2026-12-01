import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// Design §10, Tech §11: a screen passes axe (WCAG 2.1 A and AA rules) without
// serious or critical issues. Shared by the accessibility specs of every
// surface (customer, counter, board, owner).

export type AxeIssue = {
  rule: string;
  impact: string | null | undefined;
  help: string;
  targets: string[];
};

export async function seriousIssues(page: Page): Promise<AxeIssue[]> {
  // A dialog fading or sliding in is mid-way between colours: wait for the
  // finite animations to end so colour contrast sees the settled screen.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== "running" ||
          animation.effect?.getTiming().iterations === Infinity,
      ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      rule: v.id,
      impact: v.impact,
      help: v.help,
      targets: v.nodes.map((n) => n.target.join(" ")),
    }));
}

export async function expectNoSeriousIssues(page: Page, screen: string) {
  const serious = await seriousIssues(page);
  expect(serious, `${screen}: ${JSON.stringify(serious, null, 2)}`).toEqual([]);
}
