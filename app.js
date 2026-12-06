// ============================================================================
// app.js — Pixel Lab UI wiring.
// Plain JavaScript, no library.
//
// TWO ENGINES, ONE PAGE:
//   1. Python server (server.py) — the page asks for pixels with fetch,
//      the server runs algorithms.py / art.py and sends them back.
//      This is the engine when you run the project locally.
//   2. Built-in JavaScript mirror (algorithms.js + art.js) — the same
//      algorithms, written in JavaScript, verified to give the exact
//      same pixels as the Python code. This is the engine when the page
//      is on GitHub Pages (no Python server there) or the server is off.
// The page tries the server first and falls back to the built-in
// mirror automatically. The UI, the modes and the look are the same
// either way — only the engine line at the top of the page changes.
// ============================================================================

function $(id) { return document.getElementById(id); }

// --- the two engines --------------------------------------------------------
// engine is "server" or "browser". It is set once by the startup probe,
// and it switches to "browser" by itself if a server call fails.
let engine = null;

function setEngine(e) {
    engine = e;
    const el = $("engine-status");
    if (el) {
        el.textContent = e === "server"
            ? "ইঞ্জিন: Python server (server.py)"
            : "ইঞ্জিন: Browser — built-in engine (Python server পাওয়া যায়নি)";
    }
}

// Is the Python server answering? A quick probe — if it fails, the
// built-in JavaScript mirror takes over. (On GitHub Pages there is
// no server, so the probe always fails there and the page just works.)
async function probeServer() {
    try {
        const res = await fetch("/api/line?algo=bresenham&x1=0&y1=0&x2=1&y2=0",
            { signal: AbortSignal.timeout(2000) });
        return res.ok;
    } catch (e) {
        return false;
    }
}

// Ask the server for JSON. If the server is not running, this throws.
async function getJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("server error " + res.status);
    return res.json();
}

// --- the built-in JavaScript mirror (fallback) ------------------------------
// The same formulas as Python algorithms.py, written in JavaScript:
//   line_error   = |dy*px - dx*py + x2*y1 - y2*x1| / length of the line
//   circle_error = |distance of the pixel from the centre - radius|
function jsLineError(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len === 0) return Math.hypot(px - x1, py - y1);
    return Math.abs(dy * px - dx * py + x2 * y1 - y2 * x1) / len;
}

function jsCircleError(px, py, r) {
    return Math.abs(Math.hypot(px, py) - r);
}

// One line, from the built-in mirror. Returns the same shape as the
// server's /api/line answer: points, steps, xInc/yInc, errors.
function jsLine(algo, x1, y1, x2, y2) {
    const res = algo === "dda" ? ddaLine(x1, y1, x2, y2) : bresenhamLine(x1, y1, x2, y2);
    const errors = res.points.map(function (p) { return jsLineError(p.x, p.y, x1, y1, x2, y2); });
    return {
        points: res.points, steps: res.steps,
        xInc: res.xInc !== undefined ? res.xInc : null,
        yInc: res.yInc !== undefined ? res.yInc : null,
        errors: errors
    };
}

// One circle, from the built-in mirror (same shape as /api/circle).
function jsCircle(algo, r) {
    const res = algo === "midpoint" ? midpointCircle(r) : bresenhamCircle(r);
    const errors = res.points.map(function (p) { return jsCircleError(p.x, p.y, r); });
    return { points: res.points, steps: res.steps, errors: errors };
}

// One artwork, from the built-in mirror (same shape as /api/art).
// The mirror's breakdown keys are dda/bresenhamLine/... — map them to
// the server's keys ("DDA line", "Bresenham line", ...). The colours
// are dropped so the art looks the same as in server mode.
function jsArt(pattern, count, radius, rotation, lineAlgo, circleAlgo) {
    const res = makeArt(pattern, 0, 0, radius,
        { petals: count, rotation: rotation, lineAlgo: lineAlgo, circleAlgo: circleAlgo });
    const points = res.points.map(function (p) { return { x: p.x, y: p.y }; });
    return {
        points: points,
        breakdown: {
            "DDA line": res.breakdown.dda,
            "Bresenham line": res.breakdown.bresenhamLine,
            "Bresenham circle": res.breakdown.bresenhamCircle,
            "Midpoint circle": res.breakdown.midpointCircle
        }
    };
}

// A freehand stroke, redrawn by the built-in mirror — the same steps
// as the server's /api/stroke: clamp to +-35, at most 500 points,
// connect every two neighbours with the chosen line algorithm.
function jsStroke(stroke, algo) {
    const pts = [];
    for (const p of stroke) {
        if (pts.length >= 500) break;
        pts.push({
            x: Math.max(-35, Math.min(35, p.x)),
            y: Math.max(-35, Math.min(35, p.y))
        });
    }
    if (pts.length < 2) return { points: pts };
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
        const res = algo === "dda"
            ? ddaLine(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y)
            : bresenhamLine(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        for (const p of res.points) out.push(p);
    }
    return { points: out };
}

// --- data, from whichever engine is running ---------------------------------
// Each function tries the Python server first. If the server does not
// answer, it switches to the built-in mirror and answers from there.
// It only throws when BOTH engines are missing (the mirror scripts
// did not load) — then the caller shows the "server not running" note.
async function fetchLine(algo, x1, y1, x2, y2) {
    if (engine === "browser") return jsLine(algo, x1, y1, x2, y2);
    try {
        const data = await getJSON("/api/line?algo=" + algo +
            "&x1=" + x1 + "&y1=" + y1 + "&x2=" + x2 + "&y2=" + y2);
        return {
            points: toPoints(data.points), steps: data.steps,
            xInc: data.x_inc, yInc: data.y_inc, errors: data.errors
        };
    } catch (e) {
        setEngine("browser");
        return jsLine(algo, x1, y1, x2, y2);
    }
}

async function fetchCircle(algo, r) {
    if (engine === "browser") return jsCircle(algo, r);
    try {
        const data = await getJSON("/api/circle?algo=" + algo + "&r=" + r);
        return { points: toPoints(data.points), steps: data.steps, errors: data.errors };
    } catch (e) {
        setEngine("browser");
        return jsCircle(algo, r);
    }
}

async function fetchArt(pattern, count, radius, rotation, lineAlgo, circleAlgo) {
    if (engine === "browser") return jsArt(pattern, count, radius, rotation, lineAlgo, circleAlgo);
    try {
        const data = await getJSON("/api/art?pattern=" + pattern +
            "&count=" + count + "&radius=" + radius + "&rotation=" + rotation +
            "&line_algo=" + lineAlgo + "&circle_algo=" + circleAlgo);
        return { points: toPoints(data.points), breakdown: data.breakdown };
    } catch (e) {
        setEngine("browser");
        return jsArt(pattern, count, radius, rotation, lineAlgo, circleAlgo);
    }
}

async function fetchStroke(stroke, algo) {
    if (engine === "browser") return jsStroke(stroke, algo);
    try {
        const res = await fetch("/api/stroke", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ points: stroke.map(function (p) { return [p.x, p.y]; }), algo: algo })
        });
        if (!res.ok) throw new Error("server error " + res.status);
        const data = await res.json();
        return { points: toPoints(data.points) };
    } catch (e) {
        setEngine("browser");
        return jsStroke(stroke, algo);
    }
}

// The server sends points as [x, y] lists — turn them into {x, y} objects.
function toPoints(arr) {
    const out = [];
    for (const p of arr) out.push({ x: p[0], y: p[1] });
    return out;
}

// Unique points (a circle draws some pixels twice — keep each place once).
function uniquePoints(points) {
    const seen = {};
    const out = [];
    for (const p of points) {
        const key = p.x + "," + p.y;
        if (!seen[key]) { seen[key] = true; out.push(p); }
    }
    return out;
}

function countUnique(points) {
    return uniquePoints(points).length;
}

// If the server is not running, say so in the info box.
function serverDown(el) {
    if (el) el.innerHTML = "সার্ভার চলছে না — টার্মিনালে <b>python3 server.py</b> চালাও, তারপর পেজটা refresh করো।";
}

// --- canvas helpers -----------------------------------------------------------
// World coordinates: maths style, (0,0) in the middle, y goes UP.
// Screen: canvas pixels, y goes DOWN. scale = pixels per world unit.
function drawGrid(ctx, w, h, scale) {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = 0; gx <= w; gx += scale) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
    for (let gy = 0; gy <= h; gy += scale) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
    ctx.stroke();
    // axes through the centre
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.stroke();
}

function toScreen(x, y, w, h, scale) {
    return { sx: w / 2 + x * scale, sy: h / 2 - y * scale };
}

function plotPixel(ctx, x, y, w, h, scale, color) {
    const p = toScreen(x, y, w, h, scale);
    const size = Math.max(3, scale - 2);
    ctx.fillStyle = color;
    ctx.fillRect(p.sx - size / 2, p.sy - size / 2, size, size);
}

function plotPoints(ctx, points, w, h, scale, color) {
    for (const pt of points) {
        plotPixel(ctx, pt.x, pt.y, w, h, scale, pt.color || color);
    }
}

function clamp(v, lo, hi) {
    v = parseInt(v, 10);
    if (isNaN(v)) v = 0;
    return Math.max(lo, Math.min(hi, v));
}

// --- tabs ---------------------------------------------------------------------
const tabBtns = document.querySelectorAll(".tab-btn");
tabBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
        tabBtns.forEach(function (b) { b.classList.remove("active"); });
        document.querySelectorAll(".mode").forEach(function (m) { m.classList.remove("active"); });
        btn.classList.add("active");
        $("mode-" + btn.dataset.mode).classList.add("active");
        // redraw the mode we just opened
        if (btn.dataset.mode === "create") drawCreate();
        if (btn.dataset.mode === "compare") drawCompare();
        if (btn.dataset.mode === "error") drawError();
        if (btn.dataset.mode === "learn") loadLearn();
    });
});

// ============================================================================
// CREATE mode — generative art (pixels come from the running engine)
// ============================================================================
async function drawCreate() {
    // while the user is drawing freehand, the sliders stay quiet
    if (draw.on) return;
    const pattern = $("pattern-select").value;
    const petals = parseInt($("petals-range").value, 10);
    const radius = parseInt($("radius-range").value, 10);
    const rotation = parseInt($("rotation-range").value, 10);
    const lineAlgo = $("line-algo-select").value;
    const circleAlgo = $("circle-algo-select").value;

    $("petals-val").textContent = petals;
    $("radius-val").textContent = radius;
    $("rotation-val").textContent = rotation;

    const canvas = $("canvas-create");
    const ctx = canvas.getContext("2d");
    const scale = 8;

    let data;
    try {
        data = await fetchArt(pattern, petals, radius, rotation, lineAlgo, circleAlgo);
    } catch (e) {
        serverDown($("info-create"));
        return;
    }
    const points = data.points;

    drawGrid(ctx, canvas.width, canvas.height, scale);
    plotPoints(ctx, points, canvas.width, canvas.height, scale);

    const lineName = lineAlgo === "dda" ? "DDA" : "Bresenham";
    const circleName = circleAlgo === "midpoint" ? "Midpoint" : "Bresenham";
    $("info-create").innerHTML =
        "মোট pixel: <b>" + countUnique(points) + "</b> টা (আলাদা জায়গায়)। " +
        "লাইন এঁকেছে <b>" + lineName + "</b> (" + data.breakdown[lineAlgo === "dda" ? "DDA line" : "Bresenham line"] + " টা pixel), " +
        "বৃত্ত এঁকেছে <b>" + circleName + "</b> (" +
        data.breakdown[circleAlgo === "midpoint" ? "Midpoint circle" : "Bresenham circle"] + " টা pixel)।";
}

["pattern-select", "petals-range", "radius-range", "rotation-range",
 "line-algo-select", "circle-algo-select"].forEach(function (id) {
    $(id).addEventListener("input", drawCreate);
    $(id).addEventListener("change", drawCreate);
});

// ============================================================================
// DRAW & REPLAY — নিজে আঁকো (freehand)
// The user draws a stroke with the mouse. When the mouse is released,
// the stroke goes to the running engine, which redraws
// it with the chosen line algorithm — and the page replays those
// pixels one by one, so you can watch the algorithm draw your line.
// ============================================================================
const draw = { on: false, down: false, stroke: [], replayTimer: null };

// Mouse position -> world coordinates (same grid as drawCreate, scale 8).
function canvasWorldPos(canvas, ev) {
    const rect = canvas.getBoundingClientRect();
    const scale = 8;
    const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
    return {
        x: Math.round((px - canvas.width / 2) / scale),
        y: Math.round((canvas.height / 2 - py) / scale)
    };
}

function drawToggle() {
    draw.on = !draw.on;
    const btn = $("draw-toggle");
    const canvas = $("canvas-create");
    if (draw.replayTimer) { clearInterval(draw.replayTimer); draw.replayTimer = null; }
    if (draw.on) {
        btn.textContent = "আঁকা বন্ধ করো (Stop drawing)";
        draw.stroke = [];
        // blank grid to draw on
        const ctx = canvas.getContext("2d");
        drawGrid(ctx, canvas.width, canvas.height, 8);
        $("info-create").textContent = "মাউস দিয়ে canvas-এ আঁকো — ছাড়লেই অ্যালগরিদম সেটা আবার আঁকবে।";
    } else {
        btn.textContent = "নিজে আঁকো (Draw freehand)";
        drawCreate(); // back to the art
    }
}

function drawStart(ev) {
    if (!draw.on) return;
    draw.down = true;
    draw.stroke = [canvasWorldPos($("canvas-create"), ev)];
    drawPreview();
}

function drawMove(ev) {
    if (!draw.on || !draw.down) return;
    const p = canvasWorldPos($("canvas-create"), ev);
    const last = draw.stroke[draw.stroke.length - 1];
    if (!last || last.x !== p.x || last.y !== p.y) {
        draw.stroke.push(p);
        drawPreview();
    }
}

// Show the raw stroke in light grey while the user draws.
function drawPreview() {
    const canvas = $("canvas-create");
    const ctx = canvas.getContext("2d");
    drawGrid(ctx, canvas.width, canvas.height, 8);
    for (const p of draw.stroke) {
        plotPixel(ctx, p.x, p.y, canvas.width, canvas.height, 8, "#9ca3af");
    }
}

async function drawEnd() {
    if (!draw.on || !draw.down) return;
    draw.down = false;
    if (draw.stroke.length < 2) {
        $("info-create").textContent = "একটা লাইন আঁকো — অন্তত দুইটা জায়গায় মাউস ঘোরাও।";
        return;
    }
    const lineAlgo = $("line-algo-select").value;
    let data;
    try {
        data = await fetchStroke(draw.stroke, lineAlgo);
    } catch (e) {
        serverDown($("info-create"));
        return;
    }
    replayStroke(data.points, lineAlgo);
}

// Redraw the stroke pixel by pixel, the way the algorithm drew it.
function replayStroke(points, lineAlgo) {
    const canvas = $("canvas-create");
    const ctx = canvas.getContext("2d");
    drawGrid(ctx, canvas.width, canvas.height, 8);
    const name = lineAlgo === "dda" ? "DDA" : "Bresenham";
    $("info-create").innerHTML = name + " দিয়ে আবার আঁকা হচ্ছে…";
    let i = 0;
    const step = 6; // pixels per tick
    if (draw.replayTimer) clearInterval(draw.replayTimer);
    draw.replayTimer = setInterval(function () {
        for (let k = 0; k < step && i < points.length; k++, i++) {
            plotPixel(ctx, points[i].x, points[i].y, canvas.width, canvas.height, 8, "#0f766e");
        }
        if (i >= points.length) {
            clearInterval(draw.replayTimer);
            draw.replayTimer = null;
            $("info-create").innerHTML =
                "<b>" + name + "</b> দিয়ে আবার আঁকা হলো — মোট pixel: <b>" + points.length +
                "</b> টা (আলাদা জায়গায় <b>" + countUnique(points) + "</b> টা)।";
        }
    }, 40);
}

$("draw-toggle").addEventListener("click", drawToggle);
$("canvas-create").addEventListener("mousedown", drawStart);
$("canvas-create").addEventListener("mousemove", drawMove);
$("canvas-create").addEventListener("mouseup", drawEnd);
$("canvas-create").addEventListener("mouseleave", drawEnd);

// ============================================================================
// COMPARE mode — same shape, two algorithms, side by side + overlap
// (both pixel lists come from the running engine)
// ============================================================================
function compareInputs() {
    const shape = $("compare-shape").value;
    $("compare-line-inputs").style.display = shape === "line" ? "" : "none";
    $("compare-circle-inputs").style.display = shape === "circle" ? "" : "none";
}

async function drawCompare() {
    compareInputs();
    const shape = $("compare-shape").value;
    const scale = 10;
    const boxes = [
        { canvas: $("compare-canvas-a"), label: $("compare-label-a"), count: $("compare-count-a") },
        { canvas: $("compare-canvas-b"), label: $("compare-label-b"), count: $("compare-count-b") },
        { canvas: $("compare-canvas-c"), label: null, count: $("compare-count-c") }
    ];

    let resA, resB, nameA, nameB;
    try {
        if (shape === "line") {
            const x1 = clamp($("cx1").value, -15, 15), y1 = clamp($("cy1").value, -15, 15);
            const x2 = clamp($("cx2").value, -15, 15), y2 = clamp($("cy2").value, -15, 15);
            const dataA = await fetchLine("dda", x1, y1, x2, y2);
            const dataB = await fetchLine("bresenham", x1, y1, x2, y2);
            resA = { points: dataA.points }; nameA = "DDA Line";
            resB = { points: dataB.points }; nameB = "Bresenham Line";
        } else {
            const r = clamp($("compare-radius").value, 1, 12);
            const dataA = await fetchCircle("bresenham", r);
            const dataB = await fetchCircle("midpoint", r);
            resA = { points: dataA.points }; nameA = "Bresenham Circle";
            resB = { points: dataB.points }; nameB = "Midpoint Circle";
        }
    } catch (e) {
        serverDown($("compare-note"));
        return;
    }

    const uniqA = uniquePoints(resA.points);
    const uniqB = uniquePoints(resB.points);
    const setB = new Set(uniqB.map(function (p) { return p.x + "," + p.y; }));
    const setA = new Set(uniqA.map(function (p) { return p.x + "," + p.y; }));
    let common = 0;
    uniqA.forEach(function (p) { if (setB.has(p.x + "," + p.y)) common++; });

    // panel A and B
    boxes[0].label.textContent = nameA;
    boxes[1].label.textContent = nameB;
    const panels = [
        { res: uniqA, color: "#2563eb" },
        { res: uniqB, color: "#ea580c" }
    ];
    for (let i = 0; i < 2; i++) {
        const ctx = boxes[i].canvas.getContext("2d");
        drawGrid(ctx, boxes[i].canvas.width, boxes[i].canvas.height, scale);
        plotPoints(ctx, panels[i].res, boxes[i].canvas.width, boxes[i].canvas.height, scale, panels[i].color);
        boxes[i].count.textContent = panels[i].res.length + " টা pixel";
    }

    // panel C: overlap — green = both, blue = only A, red = only B
    const ctxC = boxes[2].canvas.getContext("2d");
    drawGrid(ctxC, boxes[2].canvas.width, boxes[2].canvas.height, scale);
    uniqA.forEach(function (p) {
        const col = setB.has(p.x + "," + p.y) ? "#16a34a" : "#2563eb";
        plotPixel(ctxC, p.x, p.y, boxes[2].canvas.width, boxes[2].canvas.height, scale, col);
    });
    uniqB.forEach(function (p) {
        if (!setA.has(p.x + "," + p.y)) {
            plotPixel(ctxC, p.x, p.y, boxes[2].canvas.width, boxes[2].canvas.height, scale, "#dc2626");
        }
    });
    boxes[2].count.textContent = "সবুজ = দুইটাতেই আছে, নীল = শুধু " + nameA + ", লাল = শুধু " + nameB;

    $("compare-note").innerHTML =
        "<b>" + nameA + ":</b> " + uniqA.length + " টা pixel, <b>" + nameB + ":</b> " + uniqB.length + " টা pixel। " +
        "দুইটা algorithm <b>" + common + "</b> টা pixel-এ একমত। " +
        (shape === "line"
            ? "DDA float দিয়ে হিসাব করে round করে, Bresenham শুধু integer দিয়ে হিসাব করে — তাই Bresenham-এ rounding-এর ভুল নেই।"
            : "দুইটা বৃত্তের algorithm-ই 8-way symmetry ব্যবহার করে, শুধু decision parameter-এর হিসাবটা আলাদা।");
}

$("compare-shape").addEventListener("change", drawCompare);
$("compare-draw").addEventListener("click", drawCompare);

// ============================================================================
// ERROR LENS mode — how far is each pixel from the true curve?
// (pixels AND their errors come from the running engine)
// ============================================================================
function errorInputs() {
    const shape = $("error-shape").value;
    $("error-line-inputs").style.display = shape === "line" ? "" : "none";
    $("error-circle-inputs").style.display = shape === "circle" ? "" : "none";
    // keep the algorithm choice matching the shape
    const algo = $("error-algo");
    if (shape === "line" && algo.value.indexOf("circle") !== -1) algo.value = "bresenham-line";
    if (shape === "circle" && algo.value.indexOf("line") !== -1) algo.value = "bresenham-circle";
}

function errorColor(err) {
    if (err < 0.35) return "#16a34a";   // small
    if (err <= 0.6) return "#ea580c";   // medium
    return "#dc2626";                   // large
}

async function drawError() {
    errorInputs();
    const shape = $("error-shape").value;
    const algo = $("error-algo").value;
    const canvas = $("canvas-error");
    const ctx = canvas.getContext("2d");
    const scale = 12;

    let res, errorOf, trueDraw, algoName;
    try {
        if (shape === "line") {
            const x1 = clamp($("ex1").value, -15, 15), y1 = clamp($("ey1").value, -15, 15);
            const x2 = clamp($("ex2").value, -15, 15), y2 = clamp($("ey2").value, -15, 15);
            algoName = algo === "dda-line" ? "DDA Line" : "Bresenham Line";
            const data = await fetchLine(algo === "dda-line" ? "dda" : "bresenham", x1, y1, x2, y2);
            res = { points: data.points };
            // one error per pixel — keep the first error for each place
            // (the same place always has the same error)
            const errMap = {};
            for (let i = 0; i < data.points.length; i++) {
                const key = data.points[i].x + "," + data.points[i].y;
                if (!(key in errMap)) errMap[key] = data.errors[i];
            }
            errorOf = function (p) { return errMap[p.x + "," + p.y]; };
            trueDraw = function () {
                const a = toScreen(x1, y1, canvas.width, canvas.height, scale);
                const b = toScreen(x2, y2, canvas.width, canvas.height, scale);
                ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
            };
        } else {
            const r = clamp($("error-radius").value, 1, 18);
            algoName = algo === "midpoint-circle" ? "Midpoint Circle" : "Bresenham Circle";
            const data = await fetchCircle(algo === "midpoint-circle" ? "midpoint" : "bresenham", r);
            res = { points: data.points };
            const errMap = {};
            for (let i = 0; i < data.points.length; i++) {
                const key = data.points[i].x + "," + data.points[i].y;
                if (!(key in errMap)) errMap[key] = data.errors[i];
            }
            errorOf = function (p) { return errMap[p.x + "," + p.y]; };
            trueDraw = function () {
                ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(canvas.width / 2, canvas.height / 2, r * scale, 0, 2 * Math.PI);
                ctx.stroke();
            };
        }
    } catch (e) {
        serverDown($("error-stats"));
        return;
    }

    const uniq = uniquePoints(res.points);
    drawGrid(ctx, canvas.width, canvas.height, scale);
    trueDraw();

    let maxErr = 0, sumErr = 0;
    let nGreen = 0, nOrange = 0, nRed = 0;
    for (const p of uniq) {
        const err = errorOf(p);
        maxErr = Math.max(maxErr, err);
        sumErr += err;
        const col = errorColor(err);
        if (col === "#16a34a") nGreen++;
        else if (col === "#ea580c") nOrange++;
        else nRed++;
        plotPixel(ctx, p.x, p.y, canvas.width, canvas.height, scale, col);
    }
    const avgErr = uniq.length ? sumErr / uniq.length : 0;

    $("error-stats").innerHTML =
        "<b>" + algoName + "</b> — মোট pixel: <b>" + uniq.length + "</b> টা। " +
        "সবচেয়ে বড় ভুল: <b>" + maxErr.toFixed(2) + "</b>, গড় ভুল: <b>" + avgErr.toFixed(2) + "</b>। " +
        "সবুজ: " + nGreen + " টা, কমলা: " + nOrange + " টা, লাল: " + nRed + " টা।";
    $("error-explain").textContent =
        "ভুল মানে: আসল " + (shape === "line" ? "লাইন" : "বৃত্ত") + " থেকে pixel-টা কতটা সরে গেছে। " +
        "ভুলটা সবসময় 1 pixel-এর কম থাকে — কারণ প্রতিটা step-এ সবচেয়ে কাছের pixel-টাই বেছে নেওয়া হয়। " +
        "এই কারণেই Bresenham আর Midpoint-কে DDA-র চেয়ে ভালো বলা হয়: ওরা integer দিয়ে হিসাব করে, float-এর rounding-এর ভুল থাকে না।";
}

$("error-shape").addEventListener("change", drawError);
$("error-algo").addEventListener("change", drawError);
$("error-draw").addEventListener("click", drawError);

// ============================================================================
// LEARN mode — step-by-step playback + table
// (steps come from the running engine)
// ============================================================================
const learn = { algo: "dda-line", result: null, shown: -1, timer: null };

function learnInputs() {
    const isCircle = learn.algo.indexOf("circle") !== -1;
    $("learn-line-inputs").style.display = isCircle ? "none" : "";
    $("learn-circle-inputs").style.display = isCircle ? "" : "none";
}

async function learnResult() {
    if (learn.algo === "dda-line") {
        const data = await fetchLine("dda", clamp($("lx1").value, -15, 15),
            clamp($("ly1").value, -15, 15), clamp($("lx2").value, -15, 15),
            clamp($("ly2").value, -15, 15));
        return { points: data.points, steps: data.steps, xInc: data.xInc, yInc: data.yInc };
    }
    if (learn.algo === "bresenham-line") {
        const data = await fetchLine("bresenham", clamp($("lx1").value, -15, 15),
            clamp($("ly1").value, -15, 15), clamp($("lx2").value, -15, 15),
            clamp($("ly2").value, -15, 15));
        return { points: data.points, steps: data.steps, xInc: null, yInc: null };
    }
    const r = clamp($("learn-radius").value, 1, 18);
    const data = await fetchCircle(learn.algo === "midpoint-circle" ? "midpoint" : "bresenham", r);
    return { points: data.points, steps: data.steps, xInc: null, yInc: null };
}

// One-line simple explanation for one step (shown under the canvas).
function explainStep(step, idx) {
    const algo = learn.algo;
    const fmt = function (v) { return (Math.round(v * 100) / 100).toString(); };

    if (algo === "dda-line") {
        if (idx === 0) {
            return "শুরু: (" + step.x + ", " + step.y + ") থেকে শুরু। x_inc = " + fmt(learn.result.xInc) +
                   ", y_inc = " + fmt(learn.result.yInc) + " — প্রতি step-এ এতটুকু করে যোগ হবে।";
        }
        return "x-এ " + fmt(learn.result.xInc) + " যোগ → " + fmt(step.fx) +
               ", y-এ " + fmt(learn.result.yInc) + " যোগ → " + fmt(step.fy) +
               "; round করে pixel (" + step.x + ", " + step.y + ")।";
    }

    if (algo === "bresenham-line") {
        if (idx === 0) return "শুরু: p = 2·dy − dx = " + step.p + "। প্রথম pixel (" + step.x + ", " + step.y + ")।";
        if (step.p < 0) return "p = " + step.p + " < 0 → y বদলাবে না, শুধু x বাড়বে। pixel (" + step.x + ", " + step.y + ")।";
        return "p = " + step.p + " ≥ 0 → y এক বাড়বে, x-ও বাড়বে। pixel (" + step.x + ", " + step.y + ")।";
    }

    // circles (Bresenham and Midpoint work the same way in the table)
    if (idx === 0) {
        return "শুরু: p = " + step.p + "। প্রথম octant-এ (x, y) = (" + step.x + ", " + step.y +
               ") — 8-way symmetry-তে একসাথে ৮টা pixel বসলো।";
    }
    if (step.p < 0) {
        return "p = " + step.p + " < 0 → y একই থাকবে, x বাড়বে। (x, y) = (" + step.x + ", " + step.y + "), আবার ৮টা pixel।";
    }
    return "p = " + step.p + " ≥ 0 → y এক কমবে, x বাড়বে। (x, y) = (" + step.x + ", " + step.y + "), আবার ৮টা pixel।";
}

function renderLearnTable() {
    const tbody = $("learn-tbody");
    tbody.innerHTML = "";
    learn.result.steps.forEach(function (step, idx) {
        const tr = document.createElement("tr");
        tr.id = "learn-row-" + idx;
        const pText = step.p === null ? "— (DDA-তে p নেই)" : step.p;
        const cells = [step.n, step.x, step.y, pText, explainStep(step, idx)];
        cells.forEach(function (c) {
            const td = document.createElement("td");
            td.textContent = c;
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });
}

// Show steps 0..idx (highlight row idx). For circles each step = 8 pixels.
function showLearnStep(idx) {
    const canvas = $("canvas-learn");
    const ctx = canvas.getContext("2d");
    const scale = 12;
    drawGrid(ctx, canvas.width, canvas.height, scale);

    const isCircle = learn.algo.indexOf("circle") !== -1;
    const upto = isCircle ? (idx + 1) * 8 : idx + 1;
    const shown = learn.result.points.slice(0, upto);
    plotPoints(ctx, shown, canvas.width, canvas.height, scale, "#0f766e");

    document.querySelectorAll("#learn-tbody tr").forEach(function (tr) {
        tr.classList.remove("current");
    });
    const row = $("learn-row-" + idx);
    if (row) {
        row.classList.add("current");
        row.scrollIntoView({ block: "nearest" });
    }
    $("learn-note").textContent = "Step " + idx + ": " + explainStep(learn.result.steps[idx], idx);
    learn.shown = idx;
}

function learnNext() {
    if (!learn.result) return;
    if (learn.shown + 1 >= learn.result.steps.length) {
        learnPause();
        $("learn-note").textContent = "শেষ! সব " + learn.result.steps.length + " টা step দেখা হয়ে গেছে। Reset চাপলে আবার শুরু হবে।";
        return;
    }
    showLearnStep(learn.shown + 1);
}

function learnPlay() {
    if (!learn.result) return;
    learnPause();
    const speed = parseInt($("learn-speed").value, 10);
    $("learn-speed-val").textContent = speed + " ms";
    learn.timer = setInterval(function () {
        if (learn.shown + 1 >= learn.result.steps.length) {
            learnPause();
            $("learn-note").textContent = "শেষ! সব " + learn.result.steps.length + " টা step দেখা হয়ে গেছে। Reset চাপলে আবার শুরু হবে।";
            return;
        }
        learnNext();
    }, speed);
    $("learn-play").disabled = true;
    $("learn-pause").disabled = false;
}

function learnPause() {
    if (learn.timer) { clearInterval(learn.timer); learn.timer = null; }
    $("learn-play").disabled = false;
    $("learn-pause").disabled = true;
}

function learnReset() {
    learnPause();
    learn.shown = -1;
    const canvas = $("canvas-learn");
    const ctx = canvas.getContext("2d");
    drawGrid(ctx, canvas.width, canvas.height, 12);
    document.querySelectorAll("#learn-tbody tr").forEach(function (tr) {
        tr.classList.remove("current");
    });
    $("learn-note").textContent = "Play চাপলে এখানে প্রতিটা step-এর সহজ ব্যাখ্যা আসবে।";
}

async function loadLearn() {
    learnPause();
    learn.algo = $("learn-algo").value;
    learnInputs();
    try {
        learn.result = await learnResult();
    } catch (e) {
        serverDown($("learn-note"));
        return;
    }
    renderLearnTable();
    // show the first step right away, so the canvas is not empty
    learn.shown = -1;
    showLearnStep(0);
}

$("learn-algo").addEventListener("change", loadLearn);
$("learn-play").addEventListener("click", learnPlay);
$("learn-pause").addEventListener("click", learnPause);
$("learn-next").addEventListener("click", learnNext);
$("learn-reset").addEventListener("click", learnReset);
$("learn-speed").addEventListener("input", function () {
    $("learn-speed-val").textContent = $("learn-speed").value + " ms";
    if (learn.timer) learnPlay();   // restart with the new speed
});
["lx1", "ly1", "lx2", "ly2", "learn-radius"].forEach(function (id) {
    $(id).addEventListener("change", loadLearn);
});

// --- first draw -----------------------------------------------------------------
// Find the engine first (Python server if it answers, else the built-in
// JavaScript mirror), then draw every mode once.
probeServer().then(function (ok) {
    setEngine(ok ? "server" : "browser");
    drawCreate();
    drawCompare();
    drawError();
    loadLearn();
});
