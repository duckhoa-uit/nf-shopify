import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const readProjectFile = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");

describe("color marketplace filter badges", () => {
  test("desktop and mobile color filters render the marketplace badge", () => {
    const facets = readProjectFile("snippets/facets.liquid");

    expect(facets).toContain("filter.param_name contains 'color_marketplace'");
    expect(facets).toContain("render 'color-marketplace-badge'");
    expect(facets.match(/render 'color-marketplace-badge'/g)?.length).toBeGreaterThanOrEqual(2);
  });

  test("every badge resolves its color by metaobject ID, not by the translated label", () => {
    const facets = readProjectFile("snippets/facets.liquid");
    const renders = facets.match(/render 'color-marketplace-badge',[\s\S]*?%}/g);

    expect(renders).toHaveLength(3);
    renders.forEach((render) => {
      expect(render).toMatch(/value: (active_)?value\.value,/);
      expect(render).toContain("color_map: color_marketplace_map");
    });
    expect(facets).toContain("for entry in shop.metaobjects.color_marketplace.values");
    expect(readProjectFile("snippets/color-marketplace-badge.liquid")).toContain("if color_map contains entry_marker");
  });

  test("badge prefers a native swatch then a hex map for known marketplace colors", () => {
    const source = readProjectFile("snippets/color-marketplace-badge.liquid");

    expect(source).toContain("swatch.color");
    expect(source).toContain("shop.metaobjects.color_marketplace[color_key]");
    expect(source).toContain("marketplace_entry.hex_code.value");
    expect(source).toContain("when 'black'");
    expect(source).toContain("#000000");
    expect(source).toContain("when 'multicolor'");
    expect(source).toContain("color-marketplace-badge--multicolor");
  });
});
