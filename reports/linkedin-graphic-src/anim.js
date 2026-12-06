(() => {
  const C = { blue:"#2F5BEA", amber:"#F5B400", red:"#E5484D", green:"#22B573", ink:"#13233A" };
  const SPEED = 300; // svg units per second
  const steps = [
    { node:"run",     dwell:0.9, label:"RUN · local agent runs the evals, monitored", color:C.blue, path:"p1" },
    { node:"diag",    dwell:0.8, label:"DIAGNOSE · fresh session reads the evidence", color:C.blue, path:"p2" },
    { node:"plan",    dwell:0.8, label:"PLAN FIX · one milestone, written up", color:C.blue, path:"p3" },
    { node:"tasks",   dwell:0.7, label:"HARNESS · orchestrator splits the fix", color:C.amber, path:"p4" },
    { node:"build",   dwell:1.0, label:"BUILD + TEST · failing test first", color:C.amber, path:"p5" },
    { node:"verify",  dwell:0.9, label:"VERIFY · every test re-run independently", color:C.amber, path:"p6" },
    { node:"review",  dwell:1.8, label:"REVIEW · 2 findings, sent back", color:C.red, path:"p7", fail:true },
    { node:"build",   dwell:1.0, label:"FIX CYCLE · findings answered, rebuilt", color:C.amber, path:"p5" },
    { node:"verify",  dwell:0.9, label:"VERIFY · every test re-run independently", color:C.amber, path:"p6" },
    { node:"review",  dwell:1.8, label:"REVIEW · passed, milestone DONE", color:C.green, path:"p8", pass:true },
    { node:"restart", dwell:0.9, label:"RESTART · test server on the new commit", color:C.green, path:"p9" },
  ];
  const $ = (id) => document.getElementById(id);
  const paths = {}; for (const k of ["p1","p2","p3","p4","p5","p6","p7","p8","p9"]) { const p = $(k); paths[k] = { el:p, len:p.getTotalLength() }; }
  // build timeline
  let t = 0; const tl = [];
  for (const s of steps) { tl.push({ kind:"dwell", s, t0:t, t1:t+s.dwell }); t += s.dwell; const d = paths[s.path].len / SPEED; tl.push({ kind:"move", s, t0:t, t1:t+d }); t += d; }
  const TOTAL = t; window.__total = TOTAL;
  const nodes = ["run","diag","plan","restart","tasks","build","verify","review"];
  const ball = $("ball"); ball.ownerSVGElement.appendChild(ball); const _x = 0, core = $("ballcore"), halo = $("ballhalo"), stdot = $("stdot"), sttext = $("sttext"), stbg = $("stbg"), hub = $("hubfix"), done = $("chip-DONE");
  const ease = (x) => x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3) / 2;
  let lastLabel = "";
  function render(time) {
    const tt = ((time % TOTAL) + TOTAL) % TOTAL;
    const seg = tl.find((x) => tt >= x.t0 && tt < x.t1) || tl[0];
    const s = seg.s; const f = (tt - seg.t0) / (seg.t1 - seg.t0);
    // ball colour: red from failed review until it lands on build; green after passing review until run
    let col = s.color; if (s.node === "review" && seg.kind === "dwell") col = f < .35 ? C.amber : (s.fail ? C.red : C.green);
    core.setAttribute("fill", col); halo.setAttribute("fill", col);
    halo.setAttribute("r", String(30 + 8 * Math.sin(time * 6)));
    let p;
    if (seg.kind === "move") { const P = paths[s.path]; p = P.el.getPointAtLength(ease(f) * P.len); }
    else { const P = paths[s.path]; p = P.el.getPointAtLength(0); }
    const sc = seg.kind === "move" ? Math.max(0, Math.min(1, f / 0.1, (1 - f) / 0.1)) : 0;
    ball.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${sc.toFixed(3)})`);
    // node highlight
    for (const n of nodes) { const h = $("hl-" + n); const b = $("nb-" + n); const on = seg.kind === "dwell" && s.node === n; h.setAttribute("opacity", on ? String(0.45 + 0.2 * Math.sin(f * Math.PI)) : "0"); if (on) h.setAttribute("fill", col); if (!b.dataset.s) b.dataset.s = b.getAttribute("stroke"); b.setAttribute("stroke", on ? col : b.dataset.s); b.setAttribute("stroke-width", on ? "5" : "3"); }
    // fix-cycle hub glows while the red ball crosses it
    const inFix = seg.kind === "move" && s.path === "p7";
    hub.setAttribute("stroke", inFix ? C.red : C.amber); hub.setAttribute("stroke-width", inFix ? "4" : "2");
    // DONE chip lights after pass until run
    const passedPhase = (s.pass && (seg.kind === "move" || f > .35)) || s.node === "restart";
    if (done) done.setAttribute("fill", passedPhase ? C.green : C.amber);
    // status pill
    let label = s.label; if (s.node === "review" && seg.kind === "dwell" && f < .35) label = "REVIEW · fresh reviewer reads the diff";
    if (label !== lastLabel) { sttext.textContent = label; const w = sttext.getComputedTextLength() + 90; stbg.setAttribute("x", String(-w/2)); stbg.setAttribute("width", String(w)); stdot.setAttribute("cx", String(-w/2 + 30)); sttext.setAttribute("x", String(18)); lastLabel = label; }
    stdot.setAttribute("fill", col);
  }
  window.__setTime = (sec) => render(sec);
  render(0);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (location.hash !== "#shot" && !reduce) { const t0 = performance.now(); const loop = (now) => { render((now - t0) / 1000); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
})();