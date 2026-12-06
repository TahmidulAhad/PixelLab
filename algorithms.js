// ============================================================================
// algorithms.js — Pixel Lab
// The 3 algorithms the ma'am taught: DDA, Bresenham, Midpoint Circle.
// Simple, plain JavaScript. No library, no framework.
//
// Every function returns:
//   {
//     points: [{x, y}],            // plotted pixels, in the order made
//     steps:  [{n, x, y, p, fx, fy}]  // one row per loop round, for Learn mode
//   }
//   x, y = the plotted (integer) pixel.
//   p    = the decision parameter that was in force when this pixel was
//          chosen. DDA has NO decision parameter, so p is null there.
//   fx, fy = the exact (float) position before rounding (only DDA differs
//          from x, y; for the other two, fx = x and fy = y).
// ============================================================================

// Python's round() rounds half to EVEN (round(0.5) = 0, round(1.5) = 2),
// while JavaScript's Math.round() rounds half UP (Math.round(0.5) = 1).
// The friends' DDA code plots float values, and we compare against
// Python's round(), so we use this helper to match Python exactly.
function pyRound(v) {
    const f = Math.floor(v);
    const diff = v - f;
    if (diff < 0.5) return f;
    if (diff > 0.5) return f + 1;
    // exactly .5 : round to the even neighbour
    return (f % 2 === 0) ? f : f + 1;
}

// Remove duplicate pixels (circles repeat pixels when x = 0 or x = y).
// Returns a new array, keeping the first occurrence of each pixel.
function uniquePoints(points) {
    const seen = new Set();
    const out = [];
    for (const pt of points) {
        const key = pt.x + "," + pt.y;
        if (!seen.has(key)) {
            seen.add(key);
            out.push(pt);
        }
    }
    return out;
}

// Count unique pixels (used for the Compare mode pixel counts).
function countUnique(points) {
    return uniquePoints(points).length;
}

// ============================================================================
// 1) DDA line — Digital Differential Analyzer
// Exactly the friends' Python logic:
//   steps  = max(|dx|, |dy|)
//   x_inc  = dx / steps,  y_inc = dy / steps
//   start at (x1, y1) as floats, add the increments, round each step.
// DDA works for every slope and direction already, so nothing to fix.
// ============================================================================
function ddaLine(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const stepsCount = Math.max(Math.abs(dx), Math.abs(dy));

    const points = [];
    const steps = [];

    // Same point twice: just that one pixel, no steps.
    if (stepsCount === 0) {
        points.push({ x: x1, y: y1 });
        steps.push({ n: 0, x: x1, y: y1, p: null, fx: x1, fy: y1 });
        return { points, steps, xInc: 0, yInc: 0 };
    }

    const xInc = dx / stepsCount;
    const yInc = dy / stepsCount;

    let fx = x1;
    let fy = y1;

    points.push({ x: pyRound(fx), y: pyRound(fy) });
    steps.push({ n: 0, x: pyRound(fx), y: pyRound(fy), p: null, fx: fx, fy: fy });

    for (let i = 1; i <= stepsCount; i++) {
        fx = fx + xInc;
        fy = fy + yInc;
        points.push({ x: pyRound(fx), y: pyRound(fy) });
        steps.push({ n: i, x: pyRound(fx), y: pyRound(fy), p: null, fx: fx, fy: fy });
    }

    return { points, steps, xInc: xInc, yInc: yInc };
}

// ============================================================================
// 2) Bresenham line — integer only, decision parameter p = 2*dy - dx
//
// THE FRIENDS' PYTHON VERSION only works for ONE octant:
//   0 <= slope <= 1  and  x1 < x2  (it walks x from x1 to x2, y only up).
//   For a steep line, a negative slope, or right-to-left, it breaks.
//
// THIS VERSION generalises it to ALL slopes, WITHOUT changing the core:
//   1. steep line (|dy| > |dx|)?  Swap the x and y roles, so we always
//      walk along the LONG axis.
//   2. right-to-left?  Swap the two ends, so we always walk left to right.
//   3. negative slope?  Mirror the short axis (v -> -v), so the slope
//      becomes 0..1.
//   After these 3 moves the line is EXACTLY the friends' Python case, so
//   we run the SAME loop (same p updates), then map each pixel back.
//   For the original octant (0 <= slope <= 1, x1 < x2) the output is
//   pixel-for-pixel identical to the Python code.
// ============================================================================
function bresenhamLine(x1, y1, x2, y2) {
    const points = [];
    const steps = [];

    // 1) Steep? Swap x and y roles.
    const steep = Math.abs(y2 - y1) > Math.abs(x2 - x1);
    let u1 = steep ? y1 : x1;
    let v1 = steep ? x1 : y1;
    let u2 = steep ? y2 : x2;
    let v2 = steep ? x2 : y2;

    // 2) Right-to-left? Swap the ends so we walk left to right.
    if (u1 > u2) {
        const tu = u1; u1 = u2; u2 = tu;
        const tv = v1; v1 = v2; v2 = tv;
    }

    // 3) Negative slope? Mirror v so the slope becomes 0..1.
    const mirrored = v2 < v1;
    if (mirrored) {
        v1 = -v1;
        v2 = -v2;
    }

    // Map one working point (u, v) back to the real (x, y).
    function toReal(u, v) {
        const vv = mirrored ? -v : v;
        return steep ? { x: vv, y: u } : { x: u, y: vv };
    }

    // The friends' Python loop, unchanged:
    const dx = u2 - u1;
    const dy = v2 - v1;
    let p = 2 * dy - dx;   // decision parameter
    let u = u1;
    let v = v1;

    // Step 0: the starting pixel, with the starting p.
    let pt = toReal(u, v);
    points.push(pt);
    steps.push({ n: 0, x: pt.x, y: pt.y, p: p, fx: pt.x, fy: pt.y });

    let n = 1;
    while (u < u2) {
        const pBefore = p;   // the p that decides THIS step
        u = u + 1;
        if (p < 0) {
            p = p + 2 * dy;
        } else {
            v = v + 1;
            p = p + 2 * dy - 2 * dx;
        }
        pt = toReal(u, v);
        points.push(pt);
        steps.push({ n: n, x: pt.x, y: pt.y, p: pBefore, fx: pt.x, fy: pt.y });
        n++;
    }

    return { points, steps };
}

// ============================================================================
// 3) Bresenham circle — exactly the friends' Python logic:
//   x = 0, y = r, d = 3 - 2*r
//   d < 0 : d = d + 4x + 6
//   else  : d = d + 4(x - y) + 10, y = y - 1
//   x = x + 1, repeat while x <= y.
//   Each round plots 8 symmetric points (8-way symmetry).
// ============================================================================
function bresenhamCircle(r) {
    let x = 0;
    let y = r;
    let d = 3 - 2 * r;   // decision parameter

    const points = [];
    const steps = [];
    let n = 0;

    while (x <= y) {
        // The same 8 symmetric points, in the same order as the Python code.
        points.push({ x: x, y: y });
        points.push({ x: y, y: x });
        points.push({ x: -x, y: y });
        points.push({ x: -y, y: x });
        points.push({ x: x, y: -y });
        points.push({ x: y, y: -x });
        points.push({ x: -x, y: -y });
        points.push({ x: -y, y: -x });

        // One table row per round: the first-octant (x, y) and the p
        // that was in force at the start of this round.
        steps.push({ n: n, x: x, y: y, p: d, fx: x, fy: y });
        n++;

        if (d < 0) {
            d = d + 4 * x + 6;
        } else {
            d = d + 4 * (x - y) + 10;
            y = y - 1;
        }
        x = x + 1;
    }

    return { points, steps };
}

// ============================================================================
// 4) Midpoint circle — exactly the friends' Python logic:
//   x = 0, y = r, p = 1 - r
//   p < 0 : p = p + 2x + 3
//   else  : p = p + 2(x - y) + 5, y = y - 1
//   x = x + 1, repeat while x <= y.
//   Each round plots 8 symmetric points (8-way symmetry).
// ============================================================================
function midpointCircle(r) {
    let x = 0;
    let y = r;
    let p = 1 - r;   // decision parameter

    const points = [];
    const steps = [];
    let n = 0;

    while (x <= y) {
        // The same 8 symmetric points, in the same order as the Python code:
        // (x,y), (-x,y), (x,-y), (-x,-y), (y,x), (-y,x), (y,-x), (-y,-x)
        points.push({ x: x, y: y });
        points.push({ x: -x, y: y });
        points.push({ x: x, y: -y });
        points.push({ x: -x, y: -y });
        points.push({ x: y, y: x });
        points.push({ x: -y, y: x });
        points.push({ x: y, y: -x });
        points.push({ x: -y, y: -x });

        // One table row per round: the first-octant (x, y) and the p
        // that was in force at the start of this round.
        steps.push({ n: n, x: x, y: y, p: p, fx: x, fy: y });
        n++;

        if (p < 0) {
            p = p + 2 * x + 3;
        } else {
            p = p + 2 * (x - y) + 5;
            y = y - 1;
        }
        x = x + 1;
    }

    return { points, steps };
}

// Make the functions usable from Node (for the verification test)
// as well as from the browser (plain <script> tags).
if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        pyRound, uniquePoints, countUnique,
        ddaLine, bresenhamLine, bresenhamCircle, midpointCircle
    };
}
