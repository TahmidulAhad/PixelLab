// ============================================================================
// art.js — Generative art patterns for Pixel Lab.
//
// ONE RULE: every pixel in every pattern comes from the 3 algorithms in
// algorithms.js (DDA, Bresenham line/circle, Midpoint circle).
// This file only decides WHERE to put circles and lines (centers, angles,
// radii). It never plots a pixel by itself.
//
// Each pattern returns:
//   { points: [{x, y, color}], breakdown: {dda, bresenhamLine,
//     bresenhamCircle, midpointCircle} }
//   breakdown counts how many pixels each algorithm drew, so the friends
//   can see (and say in the viva) which algorithm did what.
// ============================================================================

// In Node (verification), pull the algorithms in; in the browser they are
// already global, because algorithms.js is loaded first in index.html.
if (typeof module !== "undefined" && module.exports) {
    var { ddaLine, bresenhamLine, bresenhamCircle, midpointCircle } = require("./algorithms.js");
}

// Simple colour palette (one colour per part of a pattern).
const COLORS = {
    main: "#0f766e",    // teal
    second: "#ea580c",  // orange
    third: "#7c3aed",   // purple
    fourth: "#16a34a",  // green
    fifth: "#db2777"    // pink
};

// --- helpers: put one algorithm-made shape at (cx, cy) ----------------------

// A circle of radius r, centred at (cx, cy), drawn by the chosen
// circle algorithm ('bresenham' or 'midpoint').
function circleAt(out, cx, cy, r, circleAlgo, color) {
    r = Math.max(1, Math.round(r));
    const res = circleAlgo === "midpoint" ? midpointCircle(r) : bresenhamCircle(r);
    for (const pt of res.points) {
        out.points.push({ x: cx + pt.x, y: cy + pt.y, color: color });
    }
    out.breakdown[circleAlgo === "midpoint" ? "midpointCircle" : "bresenhamCircle"] += res.points.length;
}

// A line from (x1, y1) to (x2, y2), drawn by the chosen line
// algorithm ('dda' or 'bresenham').
function lineAt(out, x1, y1, x2, y2, lineAlgo, color) {
    const res = lineAlgo === "dda"
        ? ddaLine(Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2))
        : bresenhamLine(Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2));
    for (const pt of res.points) {
        out.points.push({ x: pt.x, y: pt.y, color: color });
    }
    out.breakdown[lineAlgo === "dda" ? "dda" : "bresenhamLine"] += res.points.length;
}

function newArt() {
    return {
        points: [],
        breakdown: { dda: 0, bresenhamLine: 0, bresenhamCircle: 0, midpointCircle: 0 }
    };
}

function pointOnCircle(cx, cy, radius, angleRad) {
    return {
        x: Math.round(cx + radius * Math.cos(angleRad)),
        y: Math.round(cy + radius * Math.sin(angleRad))
    };
}

// --- patterns -----------------------------------------------------------------

// Mandala: 3 concentric circles + radial lines + small circles on a ring.
function makeMandala(cx, cy, R, opts) {
    const out = newArt();
    const petals = opts.petals;
    const rot = opts.rotation * Math.PI / 180;

    circleAt(out, cx, cy, R, opts.circleAlgo, COLORS.main);
    circleAt(out, cx, cy, R * 0.66, opts.circleAlgo, COLORS.second);
    circleAt(out, cx, cy, R * 0.33, opts.circleAlgo, COLORS.third);

    for (let i = 0; i < petals; i++) {
        const a = rot + i * 2 * Math.PI / petals;
        const end = pointOnCircle(cx, cy, R, a);
        lineAt(out, cx, cy, end.x, end.y, opts.lineAlgo, COLORS.fourth);
        // small circle sitting on the middle ring, at this petal's angle
        const mid = pointOnCircle(cx, cy, R * 0.66, a);
        circleAt(out, mid.x, mid.y, Math.max(1, R * 0.15), opts.circleAlgo, COLORS.fifth);
    }
    return out;
}

// Spirograph: one big circle, small circles whose centres sit on a ring,
// and a line from the centre to each small circle's centre.
function makeSpirograph(cx, cy, R, opts) {
    const out = newArt();
    const loops = opts.petals;   // the "petals" slider = number of small circles
    const rot = opts.rotation * Math.PI / 180;

    circleAt(out, cx, cy, R, opts.circleAlgo, COLORS.main);

    for (let i = 0; i < loops; i++) {
        const a = rot + i * 2 * Math.PI / loops;
        const c = pointOnCircle(cx, cy, R * 0.55, a);
        lineAt(out, cx, cy, c.x, c.y, opts.lineAlgo, COLORS.second);
        circleAt(out, c.x, c.y, R * 0.3, opts.circleAlgo, COLORS.third);
    }
    return out;
}

// Star: outer and inner points, joined in order, all with lines.
function makeStar(cx, cy, R, opts) {
    const out = newArt();
    const points = opts.petals;   // the "petals" slider = number of star points
    const rot = opts.rotation * Math.PI / 180;

    const verts = [];
    for (let i = 0; i < points * 2; i++) {
        const radius = (i % 2 === 0) ? R : R * 0.45;
        const a = rot + i * Math.PI / points;
        verts.push(pointOnCircle(cx, cy, radius, a));
    }
    for (let i = 0; i < verts.length; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % verts.length];
        lineAt(out, a.x, a.y, b.x, b.y, opts.lineAlgo,
               i % 2 === 0 ? COLORS.main : COLORS.second);
    }
    // small circle in the middle
    circleAt(out, cx, cy, Math.max(1, R * 0.18), opts.circleAlgo, COLORS.third);
    return out;
}

// Flower: petal circles around a centre circle, plus a stem line.
function makeFlower(cx, cy, R, opts) {
    const out = newArt();
    const petals = opts.petals;
    const rot = opts.rotation * Math.PI / 180;

    for (let i = 0; i < petals; i++) {
        const a = rot + i * 2 * Math.PI / petals;
        const c = pointOnCircle(cx, cy, R * 0.5, a);
        circleAt(out, c.x, c.y, R * 0.5, opts.circleAlgo,
                 i % 2 === 0 ? COLORS.fifth : COLORS.second);
    }
    circleAt(out, cx, cy, Math.max(1, R * 0.22), opts.circleAlgo, COLORS.third);
    // stem: a straight line going down from the flower
    lineAt(out, cx, cy - R * 0.7, cx, cy - R * 1.6, opts.lineAlgo, COLORS.fourth);
    return out;
}

// Pattern list for the UI (id, Bengali label, make function).
const PATTERNS = [
    { id: "mandala", label: "মান্ডালা (Mandala)", make: makeMandala },
    { id: "spirograph", label: "স্পাইরোগ্রাফ (Spirograph)", make: makeSpirograph },
    { id: "star", label: "তারা (Star)", make: makeStar },
    { id: "flower", label: "ফুল (Flower)", make: makeFlower }
];

function makeArt(patternId, cx, cy, R, opts) {
    const p = PATTERNS.find(function (item) { return item.id === patternId; }) || PATTERNS[0];
    return p.make(cx, cy, R, opts);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { COLORS, makeArt, PATTERNS, makeMandala, makeSpirograph, makeStar, makeFlower };
}
