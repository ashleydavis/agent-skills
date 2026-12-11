//
// Works out where each annotation's outline, badge, label and arrow go. It also builds the HTML
// that draws them on top of the page, so the browser only has to insert one block of markup.
//

import { strict as assert } from "node:assert";

import type { IAnnotation, IBox, ISize, Side } from "./shots-file";

//
// Holds a point in CSS pixels, measured from the top-left corner of the page.
//
export interface IPoint {
    //
    // Distance from the left of the page.
    //
    x: number;

    //
    // Distance from the top of the page.
    //
    y: number;
}

//
// Holds where a number badge is drawn.
//
export interface IBadgeLayout {
    //
    // Centre of the badge's circle.
    //
    center: IPoint;

    //
    // Number written in the badge.
    //
    number: number;
}

//
// Holds where a label is drawn. The label's edge nearest the element touches the anchor.
//
export interface ILabelLayout {
    //
    // Point on the label's edge nearest the element, halfway along that edge.
    //
    anchor: IPoint;

    //
    // Edge of the element the label sits beyond.
    //
    side: Side;

    //
    // Text of the label.
    //
    text: string;
}

//
// Holds where an arrow is drawn: from the label to the element's outline.
//
export interface IArrowLayout {
    //
    // Start of the arrow, on the label's edge.
    //
    from: IPoint;

    //
    // Tip of the arrow, on the outline's edge.
    //
    to: IPoint;
}

//
// Holds the position of every part of one annotation.
//
export interface IAnnotationLayout {
    //
    // Rectangle drawn around the element.
    //
    outline: IBox;

    //
    // Number badge, or undefined when the annotation has no number.
    //
    badge: IBadgeLayout | undefined;

    //
    // Label, or undefined when the annotation has no label.
    //
    label: ILabelLayout | undefined;

    //
    // Arrow, or undefined when the annotation has no arrow.
    //
    arrow: IArrowLayout | undefined;
}

//
// Colour of every outline, badge, label border and arrow. A strong red stands out against the
// white, grey and blue that most user interfaces are built from.
//
export const ANNOTATION_COLOR = "#d6203a";

//
// Space between the element and its outline, so the outline does not hide the element's own
// border or focus ring.
//
export const OUTLINE_PADDING_PX = 4;

//
// Thickness of outlines and arrows: thick enough to see once the screenshot is scaled down in a
// doc.
//
export const LINE_WIDTH_PX = 3;

//
// Radius of a number badge: large enough for a two-digit number in a 14 pixel font.
//
export const BADGE_RADIUS_PX = 13;

//
// Space between the outline and a label that has no arrow: enough to keep the label off the
// outline.
//
export const LABEL_GAP_PX = 12;

//
// Space between the outline and a label that has an arrow: long enough for the arrowhead and a
// visible line behind it.
//
export const ARROW_GAP_PX = 56;

//
// Identifies the overlay element, so the browser code can find the labels in it and measure them.
//
export const OVERLAY_ID = "screenshot-annotations";

//
// Returns the point halfway along one edge of a box.
//
export function edgeMidpoint(box: IBox, side: Side): IPoint {
    assert(box.width >= 0);
    assert(box.height >= 0);
    switch (side) {
        case "top":
            return {
                x: box.x + box.width / 2,
                y: box.y,
            };
        case "right":
            return {
                x: box.x + box.width,
                y: box.y + box.height / 2,
            };
        case "bottom":
            return {
                x: box.x + box.width / 2,
                y: box.y + box.height,
            };
        case "left":
            return {
                x: box.x,
                y: box.y + box.height / 2,
            };
    }
}

//
// Returns the point distance pixels from start, in the direction that points away from the box
// on side.
//
export function moveOutward(start: IPoint, side: Side, distance: number): IPoint {
    assert(distance >= 0);
    switch (side) {
        case "top":
            return {
                x: start.x,
                y: start.y - distance,
            };
        case "right":
            return {
                x: start.x + distance,
                y: start.y,
            };
        case "bottom":
            return {
                x: start.x,
                y: start.y + distance,
            };
        case "left":
            return {
                x: start.x - distance,
                y: start.y,
            };
    }
}

//
// Limits value to the range from minimum to maximum, so a badge on an element at the edge of the
// page stays whole.
//
export function clamp(value: number, minimum: number, maximum: number): number {
    assert(minimum <= maximum);
    const clamped = Math.min(Math.max(value, minimum), maximum);
    assert(clamped >= minimum);
    return clamped;
}

//
// Works out where every part of one annotation goes, given the element's box and the size of the
// page in CSS pixels. The badge sits on the outline's top-left corner, kept inside the page. The
// label sits beyond the chosen edge of the outline, further out when an arrow joins them.
//
export function layoutAnnotation(annotation: IAnnotation, elementBox: IBox, pageSize: ISize): IAnnotationLayout {
    assert(elementBox.width > 0);
    assert(elementBox.height > 0);
    assert(pageSize.width >= BADGE_RADIUS_PX * 2);
    assert(pageSize.height >= BADGE_RADIUS_PX * 2);
    const outline: IBox = {
        x: elementBox.x - OUTLINE_PADDING_PX,
        y: elementBox.y - OUTLINE_PADDING_PX,
        width: elementBox.width + OUTLINE_PADDING_PX * 2,
        height: elementBox.height + OUTLINE_PADDING_PX * 2,
    };
    let badge: IBadgeLayout | undefined = undefined;
    if (annotation.number !== undefined) {
        badge = {
            center: {
                x: clamp(outline.x, BADGE_RADIUS_PX, pageSize.width - BADGE_RADIUS_PX),
                y: clamp(outline.y, BADGE_RADIUS_PX, pageSize.height - BADGE_RADIUS_PX),
            },
            number: annotation.number,
        };
    }
    let label: ILabelLayout | undefined = undefined;
    let arrow: IArrowLayout | undefined = undefined;
    if (annotation.label !== undefined) {
        const edge = edgeMidpoint(outline, annotation.side);
        let gap = LABEL_GAP_PX;
        if (annotation.arrow) {
            gap = ARROW_GAP_PX;
        }
        const anchor = moveOutward(edge, annotation.side, gap);
        label = {
            anchor,
            side: annotation.side,
            text: annotation.label,
        };
        if (annotation.arrow) {
            arrow = {
                from: anchor,
                to: edge,
            };
        }
    }
    else {
        assert(!annotation.arrow);
    }
    return {
        outline,
        badge,
        label,
        arrow,
    };
}

//
// Returns the CSS transform that moves a label so its edge nearest the element touches its anchor
// point, whatever size the browser renders the label at.
//
export function labelTransform(side: Side): string {
    switch (side) {
        case "top":
            return "translate(-50%, -100%)";
        case "right":
            return "translate(0, -50%)";
        case "bottom":
            return "translate(-50%, 0)";
        case "left":
            return "translate(-100%, -50%)";
    }
}

//
// Escapes the characters that HTML gives a meaning to, so label text is shown exactly as written.
//
export function escapeHtml(text: string): string {
    const escaped = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    assert(escaped.length >= text.length);
    return escaped;
}

//
// Builds the overlay's HTML: one element covering the whole page, holding an SVG with the
// outlines and arrows, then the labels, then the badges, so badges sit on top of everything.
// Each label carries a data-label-index attribute, so the browser code can measure it.
//
export function overlayMarkup(layouts: IAnnotationLayout[], pageSize: ISize): string {
    assert(pageSize.width > 0);
    assert(pageSize.height > 0);
    const svgParts: string[] = [];
    const labelParts: string[] = [];
    const badgeParts: string[] = [];
    for (const [index, layout] of layouts.entries()) {
        const outline = layout.outline;
        svgParts.push(
            `<rect x="${outline.x}" y="${outline.y}" width="${outline.width}" height="${outline.height}" rx="4" fill="none" stroke="${ANNOTATION_COLOR}" stroke-width="${LINE_WIDTH_PX}"/>`,
        );
        if (layout.arrow !== undefined) {
            const arrow = layout.arrow;
            svgParts.push(
                `<line x1="${arrow.from.x}" y1="${arrow.from.y}" x2="${arrow.to.x}" y2="${arrow.to.y}" stroke="${ANNOTATION_COLOR}" stroke-width="${LINE_WIDTH_PX}" marker-end="url(#${OVERLAY_ID}-arrowhead)"/>`,
            );
        }
        if (layout.label !== undefined) {
            const label = layout.label;
            labelParts.push(
                `<div data-label-index="${index}" style="position: absolute; left: ${label.anchor.x}px; top: ${label.anchor.y}px; transform: ${labelTransform(label.side)}; background: #ffffff; color: #1a1a1a; border: 2px solid ${ANNOTATION_COLOR}; border-radius: 6px; padding: 6px 10px; font: 600 15px/1.3 system-ui, sans-serif; white-space: nowrap; box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);">${escapeHtml(label.text)}</div>`,
            );
        }
        if (layout.badge !== undefined) {
            const badge = layout.badge;
            const diameter = BADGE_RADIUS_PX * 2;
            badgeParts.push(
                `<div style="position: absolute; left: ${badge.center.x - BADGE_RADIUS_PX}px; top: ${badge.center.y - BADGE_RADIUS_PX}px; width: ${diameter}px; height: ${diameter}px; border-radius: 50%; background: ${ANNOTATION_COLOR}; color: #ffffff; border: 2px solid #ffffff; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font: 700 14px/1 system-ui, sans-serif; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);">${badge.number}</div>`,
            );
        }
    }
    const marker = `<defs><marker id="${OVERLAY_ID}-arrowhead" viewBox="0 0 10 10" refX="10" refY="5" markerUnits="userSpaceOnUse" markerWidth="14" markerHeight="14" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="${ANNOTATION_COLOR}"/></marker></defs>`;
    const svg = `<svg width="${pageSize.width}" height="${pageSize.height}" style="position: absolute; left: 0; top: 0; overflow: visible;">${marker}${svgParts.join("")}</svg>`;
    return `<div id="${OVERLAY_ID}" style="position: absolute; left: 0; top: 0; width: ${pageSize.width}px; height: ${pageSize.height}px; z-index: 2147483647; pointer-events: none; margin: 0; padding: 0;">${svg}${labelParts.join("")}${badgeParts.join("")}</div>`;
}

//
// Reports whether inner lies wholly within outer, so the caller can refuse a screenshot that would
// cut off an element or a label.
//
export function isInside(inner: IBox, outer: IBox): boolean {
    assert(outer.width > 0);
    assert(outer.height > 0);
    if (inner.x < outer.x) {
        return false;
    }
    if (inner.y < outer.y) {
        return false;
    }
    if (inner.x + inner.width > outer.x + outer.width) {
        return false;
    }
    if (inner.y + inner.height > outer.y + outer.height) {
        return false;
    }
    return true;
}
