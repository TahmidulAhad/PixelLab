// ============================================================================
// app.js — Pixel Lab UI wiring.
// Plain JavaScript, no library. Every drawing goes through algorithms.js
// and art.js — this file only reads the controls and shows the results.
// ============================================================================

function $(id) { return document.getElementById(id); }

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
// CREATE mode — generative art
// ============================================================================
function drawCreate() {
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

    const art = makeArt(pattern, 0, 0, radius, {
        petals: petals, rotation: rotation,
        lineAlgo: lineAlgo, circleAlgo: circleAlgo
    });

    drawGrid(ctx, canvas.width, canvas.height, scale);
    plotPoints(ctx, art.points, canvas.width, canvas.height, scale);

    const lineName = lineAlgo === "dda" ? "DDA" : "Bresenham";
    const circleName = circleAlgo === "midpoint" ? "Midpoint" : "Bresenham";
    $("info-create").innerHTML =
        "মোট pixel: <b>" + countUnique(art.points) + "</b> টা (আলাদা জায়গায়)। " +
        "লাইন এঁকেছে <b>" + lineName + "</b> (" + art.breakdown[lineAlgo === "dda" ? "dda" : "bresenhamLine"] + " টা pixel), " +
        "বৃত্ত এঁকেছে <b>" + circleName + "</b> (" +
        art.breakdown[circleAlgo === "midpoint" ? "midpointCircle" : "bresenhamCircle"] + " টা pixel)।";
}

["pattern-select", "petals-range", "radius-range", "rotation-range",
 "line-algo-select", "circle-algo-select"].forEach(function (id) {
    $(id).addEventListener("input", drawCreate);
    $(id).addEventListener("change", drawCreate);
});

// ============================================================================
// COMPARE mode — same shape, two algorithms, side by side + overlap
// ============================================================================
function compareInputs() {
    const shape = $("compare-shape").value;
    $("compare-line-inputs").style.display = shape === "line" ? "" : "none";
    $("compare-circle-inputs").style.display = shape === "circle" ? "" : "none";
}

function drawCompare() {
    compareInputs();
    const shape = $("compare-shape").value;
    const scale = 10;
    const boxes = [
        { canvas: $("compare-canvas-a"), label: $("compare-label-a"), count: $("compare-count-a") },
        { canvas: $("compare-canvas-b"), label: $("compare-label-b"), count: $("compare-count-b") },
        { canvas: $("compare-canvas-c"), label: null, count: $("compare-count-c") }
    ];

    let resA, resB, nameA, nameB;
    if (shape === "line") {
        const x1 = clamp($("cx1").value, -15, 15), y1 = clamp($("cy1").value, -15, 15);
        const x2 = clamp($("cx2").value, -15, 15), y2 = clamp($("cy2").value, -15, 15);
        resA = ddaLine(x1, y1, x2, y2); nameA = "DDA Line";
        resB = bresenhamLine(x1, y1, x2, y2); nameB = "Bresenham Line";
    } else {
        const r = clamp($("compare-radius").value, 1, 12);
        resA = bresenhamCircle(r); nameA = "Bresenham Circle";
        resB = midpointCircle(r); nameB = "Midpoint Circle";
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

function drawError() {
    errorInputs();
    const shape = $("error-shape").value;
    const algo = $("error-algo").value;
    const canvas = $("canvas-error");
    const ctx = canvas.getContext("2d");
    const scale = 12;

    let res, errorOf, trueDraw, algoName;
    if (shape === "line") {
        const x1 = clamp($("ex1").value, -15, 15), y1 = clamp($("ey1").value, -15, 15);
        const x2 = clamp($("ex2").value, -15, 15), y2 = clamp($("ey2").value, -15, 15);
        algoName = algo === "dda-line" ? "DDA Line" : "Bresenham Line";
        res = algo === "dda-line" ? ddaLine(x1, y1, x2, y2) : bresenhamLine(x1, y1, x2, y2);
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        // perpendicular distance from the pixel to the true straight line
        errorOf = function (p) {
            return Math.abs(dy * p.x - dx * p.y + x2 * y1 - y2 * x1) / len;
        };
        trueDraw = function () {
            const a = toScreen(x1, y1, canvas.width, canvas.height, scale);
            const b = toScreen(x2, y2, canvas.width, canvas.height, scale);
            ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
        };
    } else {
        const r = clamp($("error-radius").value, 1, 18);
        algoName = algo === "midpoint-circle" ? "Midpoint Circle" : "Bresenham Circle";
        res = algo === "midpoint-circle" ? midpointCircle(r) : bresenhamCircle(r);
        // distance from the true circle: |distance from centre - r|
        errorOf = function (p) { return Math.abs(Math.hypot(p.x, p.y) - r); };
        trueDraw = function () {
            ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(canvas.width / 2, canvas.height / 2, r * scale, 0, 2 * Math.PI);
            ctx.stroke();
        };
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
// ============================================================================
const learn = { algo: "dda-line", result: null, shown: -1, timer: null };

function learnInputs() {
    const isCircle = learn.algo.indexOf("circle") !== -1;
    $("learn-line-inputs").style.display = isCircle ? "none" : "";
    $("learn-circle-inputs").style.display = isCircle ? "" : "none";
}

function learnResult() {
    if (learn.algo === "dda-line") {
        return ddaLine(clamp($("lx1").value, -15, 15), clamp($("ly1").value, -15, 15),
                       clamp($("lx2").value, -15, 15), clamp($("ly2").value, -15, 15));
    }
    if (learn.algo === "bresenham-line") {
        return bresenhamLine(clamp($("lx1").value, -15, 15), clamp($("ly1").value, -15, 15),
                             clamp($("lx2").value, -15, 15), clamp($("ly2").value, -15, 15));
    }
    const r = clamp($("learn-radius").value, 1, 18);
    return learn.algo === "midpoint-circle" ? midpointCircle(r) : bresenhamCircle(r);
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

function loadLearn() {
    learnPause();
    learn.algo = $("learn-algo").value;
    learnInputs();
    learn.result = learnResult();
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
drawCreate();
drawCompare();
drawError();
loadLearn();
