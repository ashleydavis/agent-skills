//
// Tests the annotation layout and markup in overlay.ts. Each test lays out an annotation around a
// known element box and checks the computed positions, or builds the markup and checks the parts
// it holds.
//

import { describe, expect, test } from "@jest/globals";

import {
    ARROW_GAP_PX,
    BADGE_RADIUS_PX,
    clamp,
    edgeMidpoint,
    escapeHtml,
    isInside,
    LABEL_GAP_PX,
    labelTransform,
    layoutAnnotation,
    moveOutward,
    OUTLINE_PADDING_PX,
    OVERLAY_ID,
    overlayMarkup,
} from "../overlay";
import type { IAnnotation, IBox, ISize } from "../shots-file";

//
// Element box used by most tests: away from every edge of the page.
//
const ELEMENT: IBox = {
    x: 100,
    y: 200,
    width: 80,
    height: 40,
};

//
// Page size used by most tests: larger than every layout the tests build.
//
const PAGE: ISize = {
    width: 1000,
    height: 800,
};

//
// Builds an annotation with the given parts, so each test sets only what it is about.
//
function annotation(parts: {
    number: number | undefined;
    label: string | undefined;
    side: IAnnotation["side"];
    arrow: boolean;
}): IAnnotation {
    return {
        selector: "#element",
        number: parts.number,
        label: parts.label,
        side: parts.side,
        arrow: parts.arrow,
    };
}

describe("layoutAnnotation", () => {
    test("pads the outline and puts the badge on its top-left corner", () => {
        const layout = layoutAnnotation(annotation({
            number: 4,
            label: undefined,
            side: "right",
            arrow: false,
        }), ELEMENT, PAGE);
        expect(layout.outline).toEqual({
            x: ELEMENT.x - OUTLINE_PADDING_PX,
            y: ELEMENT.y - OUTLINE_PADDING_PX,
            width: ELEMENT.width + OUTLINE_PADDING_PX * 2,
            height: ELEMENT.height + OUTLINE_PADDING_PX * 2,
        });
        expect(layout.badge).toEqual({
            center: {
                x: ELEMENT.x - OUTLINE_PADDING_PX,
                y: ELEMENT.y - OUTLINE_PADDING_PX,
            },
            number: 4,
        });
        expect(layout.label).toBeUndefined();
        expect(layout.arrow).toBeUndefined();
    });

    test("keeps the badge of an element in the page corner inside the page", () => {
        const layout = layoutAnnotation(annotation({
            number: 1,
            label: undefined,
            side: "right",
            arrow: false,
        }), {
            x: 0,
            y: 0,
            width: 10,
            height: 10,
        }, PAGE);
        expect(layout.badge?.center).toEqual({
            x: BADGE_RADIUS_PX,
            y: BADGE_RADIUS_PX,
        });
    });

    test("puts a label without an arrow a short gap to the right", () => {
        const layout = layoutAnnotation(annotation({
            number: undefined,
            label: "Click",
            side: "right",
            arrow: false,
        }), ELEMENT, PAGE);
        expect(layout.badge).toBeUndefined();
        expect(layout.label).toEqual({
            anchor: {
                x: ELEMENT.x + ELEMENT.width + OUTLINE_PADDING_PX + LABEL_GAP_PX,
                y: ELEMENT.y + ELEMENT.height / 2,
            },
            side: "right",
            text: "Click",
        });
        expect(layout.arrow).toBeUndefined();
    });

    test("puts a label with an arrow further out, with the arrow tip on the outline", () => {
        const layout = layoutAnnotation(annotation({
            number: undefined,
            label: "Here",
            side: "top",
            arrow: true,
        }), ELEMENT, PAGE);
        const outlineTop = ELEMENT.y - OUTLINE_PADDING_PX;
        const centerX = ELEMENT.x + ELEMENT.width / 2;
        expect(layout.arrow).toEqual({
            from: {
                x: centerX,
                y: outlineTop - ARROW_GAP_PX,
            },
            to: {
                x: centerX,
                y: outlineTop,
            },
        });
        expect(layout.label?.anchor).toEqual(layout.arrow?.from);
    });
});

describe("edgeMidpoint and moveOutward", () => {
    test("return the middle of each edge and move away from the box", () => {
        const box: IBox = {
            x: 10,
            y: 20,
            width: 100,
            height: 50,
        };
        expect(edgeMidpoint(box, "top")).toEqual({
            x: 60,
            y: 20,
        });
        expect(edgeMidpoint(box, "right")).toEqual({
            x: 110,
            y: 45,
        });
        expect(edgeMidpoint(box, "bottom")).toEqual({
            x: 60,
            y: 70,
        });
        expect(edgeMidpoint(box, "left")).toEqual({
            x: 10,
            y: 45,
        });
        const start = {
            x: 50,
            y: 50,
        };
        expect(moveOutward(start, "top", 5)).toEqual({
            x: 50,
            y: 45,
        });
        expect(moveOutward(start, "right", 5)).toEqual({
            x: 55,
            y: 50,
        });
        expect(moveOutward(start, "bottom", 5)).toEqual({
            x: 50,
            y: 55,
        });
        expect(moveOutward(start, "left", 5)).toEqual({
            x: 45,
            y: 50,
        });
    });
});

describe("clamp", () => {
    test("limits a value to the range", () => {
        expect(clamp(-5, 0, 10)).toBe(0);
        expect(clamp(5, 0, 10)).toBe(5);
        expect(clamp(15, 0, 10)).toBe(10);
    });
});

describe("labelTransform", () => {
    test("moves the label's near edge onto the anchor for each side", () => {
        expect(labelTransform("top")).toBe("translate(-50%, -100%)");
        expect(labelTransform("right")).toBe("translate(0, -50%)");
        expect(labelTransform("bottom")).toBe("translate(-50%, 0)");
        expect(labelTransform("left")).toBe("translate(-100%, -50%)");
    });
});

describe("escapeHtml", () => {
    test("escapes every character HTML gives a meaning to", () => {
        expect(escapeHtml("<b>\"Tom\" & 'Jo'</b>")).toBe("&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jo&#39;&lt;/b&gt;");
    });
});

describe("overlayMarkup", () => {
    test("holds an outline, an arrow, an escaped label and a badge", () => {
        const layout = layoutAnnotation(annotation({
            number: 7,
            label: "Save & close",
            side: "left",
            arrow: true,
        }), ELEMENT, PAGE);
        const markup = overlayMarkup([
            layout,
        ], PAGE);
        expect(markup.startsWith(`<div id="${OVERLAY_ID}"`)).toBe(true);
        expect(markup).toContain(`width: ${PAGE.width}px; height: ${PAGE.height}px;`);
        expect(markup).toContain("<rect ");
        expect(markup).toContain("<line ");
        expect(markup).toContain("data-label-index=\"0\"");
        expect(markup).toContain(">Save &amp; close</div>");
        expect(markup).toContain(">7</div>");
        expect(markup.indexOf("data-label-index")).toBeLessThan(markup.indexOf(">7</div>"));
    });

    test("leaves out the arrow, label and badge an annotation does not have", () => {
        const layout = layoutAnnotation(annotation({
            number: undefined,
            label: undefined,
            side: "right",
            arrow: false,
        }), ELEMENT, PAGE);
        const markup = overlayMarkup([
            layout,
        ], PAGE);
        expect(markup).toContain("<rect ");
        expect(markup).not.toContain("<line ");
        expect(markup).not.toContain("data-label-index");
    });
});

describe("isInside", () => {
    test("accepts a box on the edge and rejects one past each edge", () => {
        const outer: IBox = {
            x: 0,
            y: 0,
            width: 100,
            height: 100,
        };
        expect(isInside({
            x: 0,
            y: 0,
            width: 100,
            height: 100,
        }, outer)).toBe(true);
        expect(isInside({
            x: -1,
            y: 0,
            width: 10,
            height: 10,
        }, outer)).toBe(false);
        expect(isInside({
            x: 0,
            y: -1,
            width: 10,
            height: 10,
        }, outer)).toBe(false);
        expect(isInside({
            x: 95,
            y: 0,
            width: 10,
            height: 10,
        }, outer)).toBe(false);
        expect(isInside({
            x: 0,
            y: 95,
            width: 10,
            height: 10,
        }, outer)).toBe(false);
    });
});
