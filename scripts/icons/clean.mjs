#!/usr/bin/env node
/**
 * Clean pulled SVGs: drop Figma artboard chrome, normalize viewBox, currentColor.
 */
import fs from "node:fs";
import path from "node:path";
import { normalizeColors, normalizeExportedSvg } from "./extract-strip.mjs";
import { SVG_DIR } from "./lib.mjs";

/**
 * Figma wraps many icons in a clip the size of the frame. It clips nothing
 * the viewBox doesn't already, and its <rect> looks exactly like the frame
 * background stripped below — strip that and the clip is left empty, which
 * hides the whole icon. So unwrap frame-sized (or already emptied) clips
 * first. A clip inset from the frame (go-back) is real drawing and stays.
 */
function unwrapFrameClips(svg, size) {
  let out = svg;
  const clipRe = /<clipPath id="([^"]+)"[^>]*>([\s\S]*?)<\/clipPath>/gi;
  for (const [whole, id, inner] of [...out.matchAll(clipRe)]) {
    const body = inner.trim();
    const isFrame =
      body === "" ||
      new RegExp(
        `^<rect(?=[^>]*\\swidth="${size}")(?=[^>]*\\sheight="${size}")(?![^>]*\\stransform=)(?![^>]*\\s[xy]="(?!0"))[^>]*/>$`
      ).test(body);
    if (!isFrame) continue;
    out = out.replace(whole, "");
    out = out.replace(
      new RegExp(`<g clip-path="url\\(#${id}\\)">([\\s\\S]*)</g>(\\s*(?:<defs>|</svg>))`),
      "$1$2"
    );
  }
  return out.replace(/<defs>\s*<\/defs>\s*/g, "");
}

function cleanSvg(svg, size, { forceCurrentColor = false, isFilled = false } = {}) {
  let out = unwrapFrameClips(svg, size);
  // Drop artboard / page background rects
  out = out.replace(/<rect[^>]*width="1920"[^/]*\/>/gi, "");
  out = out.replace(/<rect[^>]*height="5\d{3}"[^/]*\/>/gi, "");
  out = out.replace(/<rect[^>]*fill="#F5F5F5"[^/]*\/>/gi, "");
  // A rounded one (rx) is drawing, not chrome: Sales Dialer's white disc.
  out = out.replace(
    /<rect[^>]*(?:width="(?:16|20|24)"[^>]*height="(?:16|20|24)"|height="(?:16|20|24)"[^>]*width="(?:16|20|24)")[^>]*fill="(?:white|#fff|#ffffff|#F5F5F5)"[^/]*\/>/gi,
    (rect) => (/\srx="/.test(rect) ? rect : "")
  );
  // Unwrap pointless id groups but keep their children — soft approach: leave groups
  if (isFilled) {
    out = out.replace(
      /\sfill="(?!none|white|#fff|#ffffff|currentColor)([^"]+)"/gi,
      ' fill="currentColor"'
    );
    out = out.replace(
      /\sstroke="(?!none|white|#fff|#ffffff|currentColor)([^"]+)"/gi,
      ' stroke="currentColor"'
    );
  } else if (forceCurrentColor) {
    out = normalizeColors(out, { forceCurrentColor: true });
  } else {
    out = normalizeColors(out);
  }
  return normalizeExportedSvg(out, size);
}

const FILLED = new Set([
  "alert-triangle-filled",
  "info-circle-filled",
  "circle-x-filled",
  "circle-check-filled",
]);

for (const dirEnt of fs.readdirSync(SVG_DIR, { withFileTypes: true })) {
  if (!dirEnt.isDirectory()) continue;
  const dir = dirEnt.name;
  for (const file of fs.readdirSync(path.join(SVG_DIR, dir))) {
    if (!file.endsWith(".svg")) continue;
    const size = Number(file.replace(".svg", ""));
    const p = path.join(SVG_DIR, dir, file);
    let svg = fs.readFileSync(p, "utf8");
    svg = cleanSvg(svg, size, {
      forceCurrentColor: dir === "cancel-close-x",
      isFilled: FILLED.has(dir),
    });
    fs.writeFileSync(p, svg);
  }
}

console.log("cleaned", SVG_DIR);
