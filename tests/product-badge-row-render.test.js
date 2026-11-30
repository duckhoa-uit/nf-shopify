import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Liquid } from "liquidjs";
import { describe, expect, test } from "vitest";

const source = readFileSync(fileURLToPath(new URL("../snippets/product-badge-row.liquid", import.meta.url)), "utf8")
  .replace(/{% doc %}[\s\S]*?{% enddoc %}/g, "")
  .replace(/{% stylesheet %}[\s\S]*?{% endstylesheet %}/g, "");

// A promotion is a name or { name, type }; type is the "Type" field on the Promotion metaobject.
const productWithBadges = (extras = [], promotions = []) => ({
  metafields: {
    custom_features: {
      extra_storefront: { value: extras.map((name) => ({ name })) },
      promotion_storefront: {
        value: promotions.map((promotion) =>
          typeof promotion === "object" && promotion !== null ? promotion : { name: promotion },
        ),
      },
      extra: { value: [{ name: "Internal Extra" }] },
      promotion: { value: [{ name: "Internal Promotion" }] },
    },
  },
});

const campaign = (name) => ({ name, type: "campaign" });
const merchandising = (name) => ({ name, type: "merchandising" });
const saleBadge =
  '<div class="product-discount-badge product-badge-row__badge product-badge-row__badge--discount">SALE</div>';
const percentBadge =
  '<div class="product-discount-badge product-badge-row__badge product-badge-row__badge--discount">-30%</div>';

const renderRow = async (product, options = {}) => {
  const liquid = new Liquid();

  liquid.registerTag("render", {
    parse(token) {
      expect(token.args).toBe(
        "'discount-badge', product: product, variant: variant, badge_class: discount_badge_class",
      );
    },
    render(scope) {
      return scope.get(["discountBadges"]) ?? "";
    },
  });

  return liquid.parseAndRender(source, { product, ...options });
};

const labelsIn = (html) =>
  [...html.matchAll(/<span class="product-badge-row__label">([\s\S]*?)<\/span>/g)].map((match) => match[1]);

describe("public product badge Liquid rendering", () => {
  test("card shows only Extra when a product has both Extra and Promotion", async () => {
    const html = await renderRow(productWithBadges(["-30% Extra"], ["Black Friday", "Bestsellers"]), {
      context: "card",
    });

    expect(labelsIn(html)).toEqual(["-30% Extra"]);
    expect(html).toContain("product-badge-row--card");
    expect(html).not.toContain("Internal");
  });

  test("PDP shows Extra and Promotion together", async () => {
    const html = await renderRow(productWithBadges(["-30% Extra"], ["Black Friday", "Bestsellers"]), {
      context: "pdp",
    });

    expect(labelsIn(html)).toEqual(["-30% Extra", "Black Friday", "Bestsellers"]);
    expect(html).toContain("product-badge-row--pdp");
    expect(html).not.toContain("Internal");
  });

  test.each([
    [[], [], []],
    [["-40% Extra"], [], ["-40% Extra"]],
    [[], ["Bestsellers"], ["Bestsellers"]],
    [["-50% Extra"], ["Black Friday"], ["-50% Extra"]],
  ])("card handles Extra %j and Promotion %j", async (extras, promotions, expected) => {
    expect(labelsIn(await renderRow(productWithBadges(extras, promotions)))).toEqual(expected);
  });

  test("handles absent Storefront fields without falling back to internal fields", async () => {
    const product = productWithBadges();
    delete product.metafields.custom_features.extra_storefront;
    delete product.metafields.custom_features.promotion_storefront;

    expect(labelsIn(await renderRow(product))).toEqual([]);
    expect(labelsIn(await renderRow({ metafields: {} }))).toEqual([]);
    expect(labelsIn(await renderRow({ metafields: {} }, { context: "pdp" }))).toEqual([]);
  });

  test("card renders arbitrary Extra option names without a percentage whitelist", async () => {
    const extras = ["30% off", "-20% Extra", "Extra discount -30%", "Autumn Sale"];
    const html = await renderRow(productWithBadges(extras, ["Black Friday"]), { context: "card" });

    expect(labelsIn(html)).toEqual(extras);
  });

  test("PDP caps all badges at three", async () => {
    const extras = ["30% off", "-20% Extra"];
    const html = await renderRow(productWithBadges(extras, ["Black Friday", "Bestsellers"]), {
      context: "pdp",
      discountBadges: percentBadge,
    });

    expect(html).toContain(percentBadge);
    expect(labelsIn(html)).toEqual(extras);
  });

  test("skips blank names without spending the promotion limit", async () => {
    const html = await renderRow(
      productWithBadges(
        ["", "   ", null, " -30% Extra "],
        ["", "  ", null, "Black Friday", "Bestsellers", "New arrival"],
      ),
      { context: "pdp" },
    );

    expect(labelsIn(html)).toEqual(["-30% Extra", "Black Friday", "Bestsellers"]);
  });

  test("caps promotions and preserves the reference order", async () => {
    const html = await renderRow(productWithBadges([], ["Bestsellers", "Black Friday", "New arrival"]), {
      promotion_limit: 1,
    });

    expect(labelsIn(html)).toEqual(["Bestsellers"]);
  });

  test("keeps Extra when promotions are explicitly disabled", async () => {
    const html = await renderRow(productWithBadges(["-30% Extra"], ["Black Friday"]), {
      context: "pdp",
      promotion_limit: 0,
    });

    expect(labelsIn(html)).toEqual(["-30% Extra"]);
  });

  test("escapes text and title attributes for both public badge types", async () => {
    const name = '<img src=x onerror="alert(1)"> & Offer';
    const html = await renderRow(productWithBadges([name], [name]), { context: "pdp" });

    expect(labelsIn(html)).toEqual([
      "&lt;img src=x onerror=&#34;alert(1)&#34;&gt; &amp; Offer",
      "&lt;img src=x onerror=&#34;alert(1)&#34;&gt; &amp; Offer",
    ]);
    expect(html).not.toContain("<img");
    expect(html).not.toContain('title="<img');
  });

  test("marks merchandising promotions on PDP only", async () => {
    const product = productWithBadges([], [campaign("Black Friday"), merchandising("Bestsellers")]);
    const pdp = await renderRow(product, { context: "pdp" });
    const card = await renderRow(product, { context: "card" });

    expect(pdp.match(/product-badge-row__badge--merchandising/g)).toHaveLength(1);
    expect(pdp).toMatch(/product-badge-row__badge--merchandising"\s+title="Bestsellers"/);
    expect(card).not.toContain("product-badge-row__badge--merchandising");
  });

  test("keeps automatic and compare-at discount markup before public labels without changing it", async () => {
    const discountBadges =
      '<span data-discount-preview="true">-10%</span><div class="product-discount-badge">SALE</div>';
    const html = await renderRow(productWithBadges(["-30% Extra"], ["Black Friday", "Bestsellers"]), {
      context: "pdp",
      discountBadges,
    });

    expect(html).toContain(discountBadges);
    expect(html.indexOf(discountBadges)).toBeLessThan(html.indexOf("product-badge-row__badge--extra"));
    expect(labelsIn(html)).toEqual(["-30% Extra", "Black Friday", "Bestsellers"]);
  });
});

describe("PDP generic SALE badge", () => {
  const render = (extras, promotions, options = {}) =>
    renderRow(productWithBadges(extras, promotions), { context: "pdp", discountBadges: saleBadge, ...options });

  test("is dropped when an Extra badge shows", async () => {
    expect(await render(["-20% Extra"], [])).not.toContain(saleBadge);
  });

  test("is dropped when a campaign badge shows", async () => {
    expect(await render([], [campaign("Black Friday")])).not.toContain(saleBadge);
  });

  test("stays next to a merchandising badge", async () => {
    expect(await render([], [merchandising("Bestsellers")])).toContain(saleBadge);
  });

  test("stays when the campaign badge is cut by the promotion limit", async () => {
    const html = await render([], [merchandising("Bestsellers"), merchandising("New"), campaign("Black Friday")]);

    expect(html).toContain(saleBadge);
    expect(labelsIn(html)).toEqual(["Bestsellers", "New"]);
  });

  test("a real percentage badge is never dropped", async () => {
    const html = await renderRow(productWithBadges(["-20% Extra"], [campaign("Black Friday")]), {
      context: "pdp",
      discountBadges: percentBadge,
    });

    expect(html).toContain(percentBadge);
  });

  test("the card never drops the discount badge", async () => {
    expect(await render(["-20% Extra"], [], { context: "card" })).toContain(saleBadge);
  });
});
