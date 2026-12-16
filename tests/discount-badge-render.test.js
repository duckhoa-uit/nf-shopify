import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Liquid } from "liquidjs";
import { describe, expect, test } from "vitest";

const source = readFileSync(fileURLToPath(new URL("../snippets/discount-badge.liquid", import.meta.url)), "utf8");

// Prices are in cents, as Shopify gives them.
const renderBadge = async ({ compare_at_price, price }, options = {}) => {
  const liquid = new Liquid();

  liquid.registerTag("render", {
    parse() {},
    render() {
      return "";
    },
  });

  const html = await liquid.parseAndRender(source, {
    product: { compare_at_price, price, selected_or_first_available_variant: null },
    ...options,
  });

  return html.replace(/<\/?automatic-discount-badge[^>]*>/g, "").trim();
};

describe("compare-at discount badge", () => {
  test.each([
    [15400, 13900],
    [20900, 18900],
    [10000, 8600],
  ])("shows nothing for a discount under 15 percent (%i -> %i)", async (compare_at_price, price) => {
    expect(await renderBadge({ compare_at_price, price })).toBe("");
  });

  test.each([
    [10000, 8500, "-15%"],
    [20000, 7800, "-61%"],
  ])("shows the percentage from 15 percent up (%i -> %i)", async (compare_at_price, price, label) => {
    expect(await renderBadge({ compare_at_price, price })).toContain(`>${label}</div>`);
  });

  test("shows nothing without a compare-at price", async () => {
    expect(await renderBadge({ compare_at_price: null, price: 9900 })).toBe("");
  });

  test("respects a custom minimum_discount", async () => {
    expect(await renderBadge({ compare_at_price: 10000, price: 9000 }, { minimum_discount: 10 })).toContain(
      ">-10%</div>",
    );
  });
});
