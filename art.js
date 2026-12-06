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
// These four patterns mirror Python art.py EXACTLY (same circles, same
// lines, same radii) — so the page shows the same pixel counts whether
// the Python server or this built-in JavaScript mirror draws them.

// Mandala: 3 concentric circles + radial lines + small circles where
// each spoke ends (Python: rings=3, r = round(R*i/3), small r = R//8).
function makeMandala(cx, cy, R, opts) {
    const out = newArt();
    const spokes = opts.petals;
    const rot = opts.rotation;

    // 3 concentric circles, evenly spaced
    for (let i = 1; i <= 3; i++) {
        circleAt(out, cx, cy, Math.round(R * i / 3), opts.circleAlgo, COLORS.main);
    }

    for (let i = 0; i < spokes; i++) {
        const a = (rot + i * 360 / spokes) * Math.PI / 180;
        const end = pointOnCircle(cx, cy, R, a);
        lineAt(out, cx, cy, end.x, end.y, opts.lineAlgo, COLORS.fourth);
        // small circle where the spoke ends
        circleAt(out, end.x, end.y, Math.max(1, Math.floor(R / 8)), opts.circleAlgo, COLORS.fifth);
    }
    return out;
}

// Spirograph: one big circle, small circles along it, and lines joining
// the small circles' centres (Python: small r = max(2, R//4)).
function makeSpirograph(cx, cy, R, opts) {
    const out = newArt();
    const circles = opts.petals;   // the "petals" slider = number of small circles
    const rot = opts.rotation;
    const smallR = Math.max(2, Math.floor(R / 4));

    // the big outer circle (the path)
    circleAt(out, cx, cy, R, opts.circleAlgo, COLORS.main);

    // small circles along the path
    for (let i = 0; i < circles; i++) {
        const a = (rot + i * 360 / circles) * Math.PI / 180;
        const c = pointOnCircle(cx, cy, R, a);
        circleAt(out, c.x, c.y, smallR, opts.circleAlgo, COLORS.third);
    }

    // connect the small circles' centres with lines
    for (let i = 0; i < circles; i++) {
        const a1 = (rot + i * 360 / circles) * Math.PI / 180;
        const a2 = (rot + (i + 1) * 360 / circles) * Math.PI / 180;
        const p1 = pointOnCircle(cx, cy, R, a1);
        const p2 = pointOnCircle(cx, cy, R, a2);
        lineAt(out, p1.x, p1.y, p2.x, p2.y, opts.lineAlgo, COLORS.second);
    }
    return out;
}

// Star: lines from the centre to the outer points, then the star
// outline (outer-inner-outer...), plus a small circle in the middle
// (Python: inner r = R//2, centre circle r = R//4).
function makeStar(cx, cy, R, opts) {
    const out = newArt();
    const points = opts.petals;   // the "petals" slider = number of star points
    const rot = opts.rotation;
    const innerR = Math.floor(R / 2);

    // outer and inner points
    const outer = [];
    const inner = [];
    for (let i = 0; i < points; i++) {
        const aOut = (rot + i * 360 / points) * Math.PI / 180;
        outer.push(pointOnCircle(cx, cy, R, aOut));
        const aIn = (rot + (i + 0.5) * 360 / points) * Math.PI / 180;
        inner.push(pointOnCircle(cx, cy, innerR, aIn));
    }

    // lines from the centre to every outer point
    for (let i = 0; i < points; i++) {
        lineAt(out, cx, cy, outer[i].x, outer[i].y, opts.lineAlgo, COLORS.main);
    }

    // the star outline: outer-inner-outer-inner ...
    const ring = [];
    for (let i = 0; i < points; i++) {
        ring.push(outer[i]);
        ring.push(inner[i]);
    }
    for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        lineAt(out, a.x, a.y, b.x, b.y, opts.lineAlgo, COLORS.second);
    }

    // small circle in the middle
    circleAt(out, cx, cy, Math.max(1, Math.floor(R / 4)), opts.circleAlgo, COLORS.third);
    return out;
}

// Flower: petal circles around a centre circle, plus a line from the
// centre to each petal tip (Python: petal r = max(2, R//2), centre r = R//4).
function makeFlower(cx, cy, R, opts) {
    const out = newArt();
    const petals = opts.petals;
    const rot = opts.rotation;
    const petalR = Math.max(2, Math.floor(R / 2));

    // centre circle
    circleAt(out, cx, cy, Math.max(1, Math.floor(R / 4)), opts.circleAlgo, COLORS.third);

    for (let i = 0; i < petals; i++) {
        const a = (rot + i * 360 / petals) * Math.PI / 180;
        const c = pointOnCircle(cx, cy, R - petalR, a);
        circleAt(out, c.x, c.y, petalR, opts.circleAlgo,
                 i % 2 === 0 ? COLORS.fifth : COLORS.second);
        // a line from the centre to the petal tip
        const tip = pointOnCircle(cx, cy, R, a);
        lineAt(out, cx, cy, tip.x, tip.y, opts.lineAlgo, COLORS.fourth);
    }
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
