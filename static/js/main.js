/* ── Global SVG icon helpers (shared across all blocks) ── */
const _i = (p) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
  `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ` +
  `style="width:18px;height:18px;display:block">${p}</svg>`;

const CAT_SVG = {
  Sprint: _i('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'),
  Client: _i('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  HR:     _i('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
  Design: _i('<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>'),
};
const CAT_CLS_MAP = {
  Sprint: "cat-sprint", Client: "cat-client", HR: "cat-hr", Design: "cat-design",
};
const STATUS_SVG = {
  Passed:      _i('<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),
  "Not Passed":_i('<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'),
  Pending:     _i('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'),
};

/* ═══════════════════════════════════════════════════════
   uTask  ·  main.js
   ─ Theme toggle
   ─ Activity line chart  (bezier / cardinal spline)
   ─ Budget bar chart     (canvas)
   ─ Budget gauge circles (canvas × 2)
   ─ Modal (create-task)
   ─ AJAX task creation + live stat updates
   ─ Toast notifications
   ═══════════════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {

  /* ── 1. Read server-injected data ──────────────────── */
  const dataEl = document.getElementById("dashData");
  const DASH   = dataEl ? JSON.parse(dataEl.textContent) : {
    success: 75, activity: [2,3,1,4,20,2,3],
    spendPct: 40, leftPct: 60, spendAmt: 520, leftAmt: 860
  };

  /* ── 2. Theme ──────────────────────────────────────── */
  const body       = document.body;
  const toggleBtn  = document.getElementById("themeToggle");
  const iconMoon   = document.getElementById("iconMoon");
  const iconSun    = document.getElementById("iconSun");

  function isDark() { return body.classList.contains("dark-theme"); }

  function applyTheme(name) {
    localStorage.setItem("utask-theme", name);
    if (name === "dark") {
      body.classList.add("dark-theme");
      body.classList.remove("light-theme");
    } else {
      body.classList.remove("dark-theme");
      body.classList.add("light-theme");
    }
    syncThemeIcon();
    /* redraw all charts so colours match the new theme */
    drawActivityChart();
    drawBudgetBars();
    drawGauge("gaugeSpend", DASH.spendPct);
    drawGauge("gaugeLeft",  DASH.leftPct);
  }

  function syncThemeIcon() {
    if (!iconMoon || !iconSun) return;
    if (isDark()) {
      iconMoon.style.display = "none";
      iconSun.style.display  = "";
    } else {
      iconMoon.style.display = "";
      iconSun.style.display  = "none";
    }
  }

  /* Apply saved theme on load */
  const savedTheme = localStorage.getItem("utask-theme")
                  || body.getAttribute("data-theme")
                  || "light";
  applyTheme(savedTheme);

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      applyTheme(isDark() ? "light" : "dark");
      /* Best-effort server sync – ignore errors */
      fetch("/toggle-theme").catch(() => {});
    });
  }

  /* ── 3. Colour helpers ─────────────────────────────── */
  function cssVar(name) {
    return getComputedStyle(document.documentElement)
             .getPropertyValue(name).trim();
  }
  /* Pink accent resolved from CSS variable */
  function accentPink()   { return isDark() ? "#e879f9" : "#d946ef"; }
  function accentPurple() { return isDark() ? "#a855f7" : "#9333ea"; }
  function trackColor()   { return isDark()
    ? "rgba(168,85,247,.15)" : "rgba(162,85,235,.10)"; }

  /* ── 4. Canvas DPI helper ──────────────────────────── */
  function setDPI(canvas, w, h) {
    const dpr = window.devicePixelRatio || 1;
    canvas.width  = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width  = w + "px";
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    return ctx;
  }

  /* ══════════════════════════════════════════════════════
     5. ACTIVITY LINE CHART  (bezier cardinal spline)
  ══════════════════════════════════════════════════════ */
  function drawActivityChart() {
    const canvas = document.getElementById("activityChart");
    if (!canvas) return;

    const W   = canvas.offsetWidth || 560;
    const H   = 120;
    const ctx = setDPI(canvas, W, H);
    ctx.clearRect(0, 0, W, H);

    const vals    = DASH.activity;
    const pad     = { top: 14, right: 16, bottom: 10, left: 16 };
    const plotW   = W - pad.left - pad.right;
    const plotH   = H - pad.top  - pad.bottom;
    const maxVal  = Math.max(...vals, 1);
    const peakIdx = vals.indexOf(Math.max(...vals));  // Friday = index 4

    /* Map data → canvas coords */
    const pts = vals.map((v, i) => ({
      x: pad.left + (i / (vals.length - 1)) * plotW,
      y: pad.top  + plotH - (v / maxVal) * plotH
    }));

    /* Cardinal spline through points */
    function cardinalPath(points, tension) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(i - 1, 0)];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[Math.min(i + 2, points.length - 1)];
        const cp1x = p1.x + (p2.x - p0.x) * tension;
        const cp1y = p1.y + (p2.y - p0.y) * tension;
        const cp2x = p2.x - (p3.x - p1.x) * tension;
        const cp2y = p2.y - (p3.y - p1.y) * tension;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
      }
    }

    const tension = 0.38;

    /* Gradient fill */
    cardinalPath(pts, tension);
    ctx.lineTo(pts[pts.length - 1].x, pad.top + plotH);
    ctx.lineTo(pts[0].x, pad.top + plotH);
    ctx.closePath();
    const fillGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    fillGrad.addColorStop(0,   isDark() ? "rgba(168,85,247,.28)"  : "rgba(217,70,239,.22)");
    fillGrad.addColorStop(.7,  isDark() ? "rgba(168,85,247,.06)"  : "rgba(217,70,239,.04)");
    fillGrad.addColorStop(1,   "rgba(0,0,0,0)");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    /* Stroke line */
    cardinalPath(pts, tension);
    ctx.strokeStyle = accentPink();
    ctx.lineWidth   = 2.5;
    ctx.lineJoin    = "round";
    ctx.stroke();

    /* Data-point dots */
    pts.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, i === peakIdx ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle   = i === peakIdx ? accentPink() : "white";
      ctx.strokeStyle = accentPink();
      ctx.lineWidth   = 1.8;
      ctx.fill();
      ctx.stroke();
    });

    /* Peak tooltip bubble */
    const pk = pts[peakIdx];
    const label = vals[peakIdx].toString();
    ctx.font      = "bold 11px Inter, sans-serif";
    const tw      = ctx.measureText(label).width;
    const bx      = pk.x - tw / 2 - 8;
    const by      = pk.y - 32;
    const bw      = tw + 16;
    const bh      = 22;
    /* bubble shadow */
    ctx.shadowColor   = "rgba(217,70,239,.25)";
    ctx.shadowBlur    = 8;
    roundRect(ctx, bx, by, bw, bh, 7);
    ctx.fillStyle = accentPink();
    ctx.fill();
    ctx.shadowBlur = 0;
    /* stem */
    ctx.beginPath();
    ctx.moveTo(pk.x - 4, by + bh);
    ctx.lineTo(pk.x,     by + bh + 5);
    ctx.lineTo(pk.x + 4, by + bh);
    ctx.closePath();
    ctx.fillStyle = accentPink();
    ctx.fill();
    /* label */
    ctx.fillStyle  = "#fff";
    ctx.textAlign  = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, pk.x, by + bh / 2);
    ctx.textAlign    = "start";
    ctx.textBaseline = "alphabetic";
  }

  /* ══════════════════════════════════════════════════════
     6. BUDGET BAR CHART
  ══════════════════════════════════════════════════════ */
  function drawBudgetBars() {
    const canvas = document.getElementById("budgetChart");
    if (!canvas) return;

    const W   = canvas.offsetWidth || 260;
    const H   = 80;
    const ctx = setDPI(canvas, W, H);
    ctx.clearRect(0, 0, W, H);

    /* Mock daily heights (Thu = index 3 is "current/highlighted") */
    const heights    = [0.45, 0.60, 0.35, 0.85, 0.50, 0.30, 0.40];
    const highlightI = 3; // Thursday

    const n      = heights.length;
    const barW   = Math.floor((W - 16) / n * 0.55);
    const gap    = Math.floor((W - 16) / n * 0.45);
    const maxH   = H - 10;
    const baseY  = H - 4;

    heights.forEach((h, i) => {
      const bh = Math.round(h * maxH);
      const x  = 8 + i * (barW + gap) + gap / 2;
      const y  = baseY - bh;

      /* Gradient per bar */
      const g = ctx.createLinearGradient(0, y, 0, baseY);
      if (i === highlightI) {
        g.addColorStop(0, accentPink());
        g.addColorStop(1, accentPurple());
      } else {
        g.addColorStop(0, isDark() ? "rgba(168,85,247,.5)"  : "rgba(217,70,239,.45)");
        g.addColorStop(1, isDark() ? "rgba(168,85,247,.2)"  : "rgba(217,70,239,.18)");
      }

      ctx.fillStyle = g;
      /* Shadow for highlighted bar */
      if (i === highlightI) {
        ctx.shadowColor = "rgba(217,70,239,.35)";
        ctx.shadowBlur  = 8;
      }
      roundRect(ctx, x, y, barW, bh, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  }

  /* ══════════════════════════════════════════════════════
     7. GAUGE CIRCLES
  ══════════════════════════════════════════════════════ */
  function drawGauge(id, pct) {
    const canvas = document.getElementById(id);
    if (!canvas) return;

    const S   = 52;
    const ctx = setDPI(canvas, S, S);
    const cx  = S / 2, cy = S / 2;
    const r   = 19;
    const lw  = 5.5;
    const start = -Math.PI / 2;
    const end   = start + (pct / 100) * Math.PI * 2;

    ctx.clearRect(0, 0, S, S);

    /* Track */
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = trackColor();
    ctx.lineWidth   = lw;
    ctx.stroke();

    /* Progress arc */
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, accentPink());
    g.addColorStop(1, accentPurple());
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.strokeStyle = g;
    ctx.lineWidth   = lw;
    ctx.lineCap     = "round";
    ctx.shadowColor = "rgba(217,70,239,.3)";
    ctx.shadowBlur  = 6;
    ctx.stroke();
    ctx.shadowBlur  = 0;
  }

  /* ── Utility: rounded rectangle path ──────────────── */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y,     x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h,     x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y,         x + r, y);
    ctx.closePath();
  }

  /* ── Initial draw ──────────────────────────────────── */
  drawActivityChart();
  drawBudgetBars();
  drawGauge("gaugeSpend", DASH.spendPct);
  drawGauge("gaugeLeft",  DASH.leftPct);

  /* Redraw on window resize */
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      drawActivityChart();
      drawBudgetBars();
    }, 100);
  });

  /* ══════════════════════════════════════════════════════
     8. DONUT ANIMATION on load
  ══════════════════════════════════════════════════════ */
  function animateDonut(targetPct) {
    const seg  = document.querySelector(".donut-progress");
    const text = document.getElementById("donutPct");
    if (!seg || !text) return;

    const circumference = 276.46;
    const targetDash    = (targetPct / 100) * circumference;

    /* Start from 0 */
    seg.style.transition = "none";
    seg.setAttribute("stroke-dasharray", "0 " + circumference);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        seg.style.transition = "stroke-dasharray .65s cubic-bezier(.4,0,.2,1)";
        seg.setAttribute("stroke-dasharray", targetDash.toFixed(2) + " " + circumference);
      });
    });

    /* Animate counter text */
    const duration = 650;
    const start    = performance.now();
    function step(now) {
      const t   = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3); // ease-out cubic
      text.textContent = Math.round(ease * targetPct) + "%";
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  animateDonut(DASH.success);

  /* ══════════════════════════════════════════════════════
     9. MODAL – Create Task
  ══════════════════════════════════════════════════════ */
  const modal    = document.getElementById("createTaskModal");
  const openBtn  = document.getElementById("openCreateTask");

  function openModal() {
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const first = modal.querySelector("input, select, textarea");
    if (first) setTimeout(() => first.focus(), 50);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  if (openBtn) openBtn.addEventListener("click", openModal);

  if (modal) {
    /* Close via [data-close] triggers */
    modal.querySelectorAll("[data-close]").forEach(el => {
      el.addEventListener("click", closeModal);
    });
    /* Escape key */
    modal.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

    /* ── AJAX submission ─────────────────────────────── */
    const form = document.getElementById("createTaskForm");
    if (form) {
      form.addEventListener("submit", e => {
        e.preventDefault();
        const data = new FormData(form);
        fetch("/api/task/create", {
          method: "POST",
          body: data,
          credentials: "same-origin"
        })
          .then(r => {
            if (!r.ok) throw r;
            return r.json();
          })
          .then(json => {
            if (!json.success) { form.submit(); return; }

            /* Update stats */
            const pc = document.getElementById("projectCount");
            if (pc) pc.textContent = json.summary.total_projects + "+";

            /* Update donut */
            const newRate = json.summary.success_rate;
            animateDonut(newRate);

            /* Prepend to recent-tasks list */
            const list = document.getElementById("recentTasks");
            if (list) {
              const li = document.createElement("li");
              li.className = "meeting-item";
              const due = json.task.due_date || "—";
              const icon = STATUS_SVG[json.task.status] || STATUS_SVG.Pending;
              li.innerHTML = `
                <div class="meeting-icon cat-sprint" style="font-size:13px;font-weight:700">T</div>
                <div class="meeting-meta">
                  <div class="meeting-title">${escHtml(json.task.title)}</div>
                  <div class="meeting-time">${icon} ${escHtml(due)}</div>
                </div>`;
              list.prepend(li);
              /* Trim to 5 items */
              while (list.children.length > 5) list.removeChild(list.lastChild);
            }

            form.reset();
            closeModal();
            showToast("Task \"" + escHtml(json.task.title) + "\" created!");
          })
          .catch(() => form.submit()); /* Network error → graceful fallback */
      });
    }
  }

  /* ══════════════════════════════════════════════════════
     10. TOAST
  ══════════════════════════════════════════════════════ */
  const toastRoot = document.getElementById("toastContainer");

  function showToast(msg, ms = 3200) {
    if (!toastRoot) return;
    const el = document.createElement("div");
    el.className   = "toast-item";
    el.textContent = msg;
    toastRoot.appendChild(el);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => el.classList.add("show"))
    );
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 300);
    }, ms);
  }

  /* ── Helper: escape HTML for dynamic insertion ───── */
  function escHtml(str) {
    return String(str)
      .replace(/&/g,"&amp;")
      .replace(/</g,"&lt;")
      .replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;");
  }

  /* ══════════════════════════════════════════════════════
     11. CALENDAR – show tasks for clicked date
  ══════════════════════════════════════════════════════ */
  document.querySelectorAll(".cal-day:not(.empty)").forEach(day => {
    day.addEventListener("click", () => {
      const iso = day.getAttribute("data-date");
      if (!iso) return;
      fetch("/api/tasks?date=" + iso, { credentials: "same-origin" })
        .then(r => r.ok ? r.json() : null)
        .then(json => {
          if (!json || !json.success) return;
          const count = json.tasks.length;
          if (count === 0) {
            showToast("No tasks on " + iso);
          } else {
            showToast(count + " task" + (count > 1 ? "s" : "") + " on " + iso);
          }
        })
        .catch(() => {});
    });
  });

  /* Show any server-side flash messages as toasts too */
  document.querySelectorAll(".flash").forEach(el => {
    showToast(el.textContent.trim());
  });

});

/* ═══════════════════════════════════════════════════════
   INTERACTIVE MODALS  (task detail · meeting detail ·
   all-tasks · all-meetings)
   ═══════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {

  /* ── Helpers ─────────────────────────────────────── */
  function openM(modal) {
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeM(modal) {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  /* Wire every [data-close] button to close its nearest .modal */
  document.querySelectorAll("[data-close]").forEach(el => {
    el.addEventListener("click", () => closeM(el.closest(".modal")));
  });
  /* Escape key closes the topmost open modal */
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const open = document.querySelector(".modal.open");
    if (open) closeM(open);
  });

  function esc(s) {
    return String(s)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }

  /* Re-use the showToast from the first DOMContentLoaded */
  function toast(msg) {
    const root = document.getElementById("toastContainer");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    root.appendChild(el);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => el.classList.add("show"))
    );
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 300);
    }, 3200);
  }

  /* Re-use the donut animator */
  function refreshDonut(rate) {
    const seg  = document.querySelector(".donut-progress");
    const text = document.getElementById("donutPct");
    if (!seg || !text) return;
    const c = 276.46;
    seg.style.transition = "stroke-dasharray .55s cubic-bezier(.4,0,.2,1)";
    seg.setAttribute("stroke-dasharray", ((rate / 100) * c).toFixed(2) + " " + c);
    text.textContent = rate + "%";
  }

  /* ══════════════════════════════════════════════════
     TASK DETAIL MODAL
  ══════════════════════════════════════════════════ */
  const taskDetailModal = document.getElementById("taskDetailModal");
  let currentTid = null;

  function openTaskDetail(tid, title, status, due, budget) {
    currentTid = tid;
    document.getElementById("tdTitle").textContent    = title;
    document.getElementById("tdDue").textContent      = due    || "—";
    document.getElementById("tdBudget").textContent   = budget ? "$" + budget : "—";
    document.getElementById("tdCurStatus").textContent = status;

    /* Highlight the active status button */
    taskDetailModal.querySelectorAll(".status-btn").forEach(btn => {
      btn.classList.remove("active-passed","active-not-passed","active-pending");
      const v = btn.getAttribute("data-val");
      if (v === status) {
        if (v === "Passed")       btn.classList.add("active-passed");
        else if (v === "Not Passed") btn.classList.add("active-not-passed");
        else                         btn.classList.add("active-pending");
      }
    });
    openM(taskDetailModal);
  }

  if (taskDetailModal) {
    taskDetailModal.querySelectorAll(".status-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!currentTid) return;
        const newStatus = btn.getAttribute("data-val");
        fetch(`/task/${currentTid}/status`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
          credentials: "same-origin"
        })
          .then(r => r.json())
          .then(json => {
            if (!json.success) { toast("Failed to update task"); return; }

            /* Re-highlight buttons */
            taskDetailModal.querySelectorAll(".status-btn").forEach(b =>
              b.classList.remove("active-passed","active-not-passed","active-pending")
            );
            if (newStatus === "Passed")       btn.classList.add("active-passed");
            else if (newStatus === "Not Passed") btn.classList.add("active-not-passed");
            else                                btn.classList.add("active-pending");
            document.getElementById("tdCurStatus").textContent = newStatus;

            /* Update the row in the recent-tasks list */
            const row = document.querySelector(`.js-task[data-tid="${currentTid}"]`);
            if (row) {
              row.setAttribute("data-status", newStatus);
              const timeEl = row.querySelector(".meeting-time");
              if (timeEl) {
                const due = row.getAttribute("data-due") || "—";
                const ico = STATUS_SVG[newStatus] || STATUS_SVG.Pending;
                timeEl.textContent = ico + " " + due;
              }
            }

            /* Also update all-tasks modal row if open */
            const allRow = document.querySelector(`#allTasksList [data-tid="${currentTid}"]`);
            if (allRow) {
              const sc = newStatus === "Passed" ? "passed"
                       : newStatus === "Not Passed" ? "not-passed" : "pending";
              const badge = allRow.querySelector(".status-badge");
              if (badge) { badge.className = "status-badge " + sc; badge.textContent = newStatus; }
            }

            if (json.success_rate !== undefined) refreshDonut(json.success_rate);
            toast("Status updated to \"" + newStatus + "\"");
          })
          .catch(() => toast("Network error – try again"));
      });
    });
  }

  /* Expose for search dropdown */
  window.__openTaskDetail = openTaskDetail;

  /* Attach click to every .js-task row */
  document.querySelectorAll(".js-task").forEach(row => {
    row.addEventListener("click", () => openTaskDetail(
      row.dataset.tid, row.dataset.title,
      row.dataset.status, row.dataset.due, row.dataset.budget
    ));
  });

  /* ══════════════════════════════════════════════════
     MEETING DETAIL MODAL
  ══════════════════════════════════════════════════ */
  const meetingDetailModal = document.getElementById("meetingDetailModal");
  let currentMid    = null;
  let currentMStatus = null;

  const CAT_ICON = CAT_SVG;
  const CAT_CLS  = CAT_CLS_MAP;

  function refreshMeetingDetailBtns(status) {
    const aBtn = document.getElementById("mdMarkAttended");
    const pBtn = document.getElementById("mdMarkPending");
    if (!aBtn || !pBtn) return;
    const isAttended = status === "Attended";
    aBtn.disabled = isAttended;
    aBtn.style.opacity = isAttended ? ".45" : "1";
    pBtn.disabled = !isAttended;
    pBtn.style.opacity = !isAttended ? ".45" : "1";
    const badge = document.getElementById("mdStatusBadge");
    if (badge) {
      badge.textContent = status;
      badge.className   = "status-badge " + (isAttended ? "attended" : "scheduled");
    }
  }

  function openMeetingDetail(mid, title, time, category, status) {
    currentMid     = mid;
    currentMStatus = status;
    const icon = CAT_ICON[category] || "📌";
    const cls  = CAT_CLS[category]  || "cat-sprint";
    document.getElementById("mdTitle").textContent = title;
    document.getElementById("mdTime").textContent  = time;
    const iconEl = document.getElementById("mdIcon");
    iconEl.className   = "meeting-icon " + cls;
    iconEl.textContent = icon;
    refreshMeetingDetailBtns(status);
    openM(meetingDetailModal);
  }

  function callAttendToggle(mid, onSuccess) {
    fetch(`/meeting/${mid}/attend`, {
      method: "POST", credentials: "same-origin"
    })
      .then(r => r.json())
      .then(json => { if (json.success) onSuccess(json.status); })
      .catch(() => toast("Network error – try again"));
  }

  function syncMeetingDot(mid, status) {
    /* Dashboard list dot */
    const row = document.querySelector(`.js-meeting[data-mid="${mid}"]`);
    if (row) {
      row.setAttribute("data-status", status);
      const dot = row.querySelector(".mtg-status-dot");
      if (dot) dot.classList.toggle("attended", status === "Attended");
    }
    /* All-meetings modal row */
    const aRow = document.querySelector(`#allMeetingsList [data-mid="${mid}"]`);
    if (aRow) {
      const sc  = status === "Attended" ? "attended" : "scheduled";
      const bt  = status === "Attended" ? "✓ Attended" : "○ Pending";
      const badge = aRow.querySelector(".status-badge");
      const btn   = aRow.querySelector(".btn-attend");
      if (badge) { badge.textContent = status; badge.className = "status-badge " + sc; }
      if (btn)   { btn.textContent = bt;       btn.className   = "btn-attend " + sc; }
    }
  }

  if (meetingDetailModal) {
    document.getElementById("mdMarkAttended").addEventListener("click", () => {
      if (currentMStatus === "Attended") return;
      callAttendToggle(currentMid, newStatus => {
        currentMStatus = newStatus;
        refreshMeetingDetailBtns(newStatus);
        syncMeetingDot(currentMid, newStatus);
        toast("Meeting marked as Attended");
      });
    });
    document.getElementById("mdMarkPending").addEventListener("click", () => {
      if (currentMStatus === "Scheduled") return;
      callAttendToggle(currentMid, newStatus => {
        currentMStatus = newStatus;
        refreshMeetingDetailBtns(newStatus);
        syncMeetingDot(currentMid, newStatus);
        toast("Meeting marked as Pending");
      });
    });
  }

  /* Expose for dynamically created meeting rows */
  window.__openMeetingDetail = openMeetingDetail;

  /* Attach click to every .js-meeting row */
  document.querySelectorAll(".js-meeting").forEach(row => {
    row.addEventListener("click", () => openMeetingDetail(
      row.dataset.mid, row.dataset.title,
      row.dataset.time, row.dataset.category, row.dataset.status
    ));
  });

  /* ══════════════════════════════════════════════════
     ALL MEETINGS MODAL
  ══════════════════════════════════════════════════ */
  const allMeetingsModal = document.getElementById("allMeetingsModal");

  function buildMeetingsList(meetings) {
    const container = document.getElementById("allMeetingsList");
    container.innerHTML = "";
    if (!meetings.length) {
      container.innerHTML = '<p style="color:var(--text-2);font-size:13px">No meetings found.</p>';
      return;
    }
    meetings.forEach(m => {
      const div = document.createElement("div");
      div.className = "all-list-item";
      div.setAttribute("data-mid", m.id);
      const icon = CAT_ICON[m.category] || "📌";
      const cls  = CAT_CLS[m.category]  || "cat-sprint";
      const sc   = (m.status === "Attended") ? "attended" : "scheduled";
      const bt   = (m.status === "Attended") ? "✓ Attended" : "○ Pending";
      div.innerHTML = `
        <div class="meeting-icon ${cls}" style="flex-shrink:0">${icon}</div>
        <div class="all-item-info">
          <div class="all-item-title">${esc(m.title)}</div>
          <div class="all-item-sub">${esc(m.time_slot)}</div>
        </div>
        <span class="status-badge ${sc}">${m.status}</span>
        <button class="btn-attend ${sc}" type="button">${bt}</button>`;

      div.querySelector(".btn-attend").addEventListener("click", e => {
        e.stopPropagation();
        callAttendToggle(m.id, newStatus => {
          m.status = newStatus;
          const newSc = newStatus === "Attended" ? "attended" : "scheduled";
          const newBt = newStatus === "Attended" ? "✓ Attended" : "○ Pending";
          div.querySelector(".status-badge").textContent = newStatus;
          div.querySelector(".status-badge").className   = "status-badge " + newSc;
          div.querySelector(".btn-attend").textContent   = newBt;
          div.querySelector(".btn-attend").className     = "btn-attend " + newSc;
          syncMeetingDot(m.id, newStatus);
        });
      });

      /* Click row body → open detail modal */
      div.addEventListener("click", e => {
        if (e.target.closest(".btn-attend")) return;
        closeM(allMeetingsModal);
        openMeetingDetail(m.id, m.title, m.time_slot, m.category, m.status);
      });

      container.appendChild(div);
    });
  }

  const openAllMeetingsBtn = document.getElementById("openAllMeetings");
  if (openAllMeetingsBtn) {
    openAllMeetingsBtn.addEventListener("click", e => {
      e.preventDefault();
      document.getElementById("allMeetingsList").innerHTML =
        '<p style="color:var(--text-2);font-size:13px">Loading…</p>';
      openM(allMeetingsModal);
      fetch("/api/meetings/all", { credentials: "same-origin" })
        .then(r => r.json())
        .then(json => { if (json.success) buildMeetingsList(json.meetings); })
        .catch(() => {
          document.getElementById("allMeetingsList").innerHTML =
            '<p style="color:var(--text-2);font-size:13px">Failed to load.</p>';
        });
    });
  }

  /* ══════════════════════════════════════════════════
     ALL TASKS MODAL
  ══════════════════════════════════════════════════ */
  const allTasksModal = document.getElementById("allTasksModal");

  function buildTasksList(tasks) {
    const container = document.getElementById("allTasksList");
    container.innerHTML = "";
    if (!tasks.length) {
      container.innerHTML = '<p style="color:var(--text-2);font-size:13px">No tasks found.</p>';
      return;
    }
    tasks.forEach(t => {
      const div = document.createElement("div");
      div.className = "all-list-item";
      div.setAttribute("data-tid", t.id);
      div.style.cursor = "pointer";
      const sc  = t.status === "Passed" ? "passed"
                : t.status === "Not Passed" ? "not-passed" : "pending";
      const ico = STATUS_SVG[t.status] || STATUS_SVG.Pending;
      div.innerHTML = `
        <div class="all-item-info">
          <div class="all-item-title">${esc(t.title)}</div>
          <div class="all-item-sub">${t.due_date ? "Due: " + t.due_date : "No due date"} · $${t.budget}</div>
        </div>
        <span class="status-badge ${sc}">${ico} ${t.status}</span>`;

      div.addEventListener("click", () => {
        closeM(allTasksModal);
        openTaskDetail(t.id, t.title, t.status, t.due_date, t.budget);
      });
      container.appendChild(div);
    });
  }

  function launchAllTasks() {
    document.getElementById("allTasksList").innerHTML =
      '<p style="color:var(--text-2);font-size:13px">Loading…</p>';
    openM(allTasksModal);
    fetch("/api/tasks/all", { credentials: "same-origin" })
      .then(r => r.json())
      .then(json => { if (json.success) buildTasksList(json.tasks); })
      .catch(() => {
        document.getElementById("allTasksList").innerHTML =
          '<p style="color:var(--text-2);font-size:13px">Failed to load.</p>';
      });
  }

  const openAllTasksBtn = document.getElementById("openAllTasks");
  if (openAllTasksBtn) {
    openAllTasksBtn.addEventListener("click", e => { e.preventDefault(); launchAllTasks(); });
  }
  const profileSeeAll = document.getElementById("profileSeeAll");
  if (profileSeeAll) {
    profileSeeAll.addEventListener("click", () => launchAllTasks());
  }

  /* ══════════════════════════════════════════════════
     GLOBAL SEARCH
  ══════════════════════════════════════════════════ */
  const searchInput    = document.getElementById("globalSearch");
  const searchDropdown = document.getElementById("searchDropdown");

  if (searchInput && searchDropdown) {

    const STATUS_ICO = STATUS_SVG;
    const STATUS_CLS = { Passed: "passed", "Not Passed": "not-passed", Pending: "pending" };
    const CAT_ICON_S = CAT_SVG;
    const CAT_CLS_S  = CAT_CLS_MAP;

    function escS(s) {
      return String(s)
        .replace(/&/g,"&amp;").replace(/</g,"&lt;")
        .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    }

    function highlight(text, q) {
      const i = text.toLowerCase().indexOf(q.toLowerCase());
      if (i < 0) return escS(text);
      return escS(text.slice(0, i)) +
        `<mark class="search-hl">${escS(text.slice(i, i + q.length))}</mark>` +
        escS(text.slice(i + q.length));
    }

    function closeSearch() {
      searchDropdown.classList.remove("open");
      searchDropdown.innerHTML = "";
    }

    /* Navigate results with arrow keys */
    function focusResult(direction) {
      const items = [...searchDropdown.querySelectorAll(".search-result")];
      if (!items.length) return;
      const cur = items.indexOf(document.activeElement);
      const next = direction === "down"
        ? items[cur + 1] ?? items[0]
        : items[cur - 1] ?? items[items.length - 1];
      next.focus();
    }

    searchInput.addEventListener("keydown", e => {
      if (e.key === "Escape")    { closeSearch(); searchInput.blur(); }
      if (e.key === "ArrowDown") { e.preventDefault(); focusResult("down"); }
      if (e.key === "ArrowUp")   { e.preventDefault(); focusResult("up"); }
      if (e.key === "Enter") {
        const first = searchDropdown.querySelector(".search-result");
        if (first) first.click();
      }
    });

    /* Close on click outside */
    document.addEventListener("click", e => {
      if (!searchInput.closest(".search-outer").contains(e.target)) closeSearch();
    });

    /* Debounced fetch */
    let debounce;
    searchInput.addEventListener("input", () => {
      clearTimeout(debounce);
      const q = searchInput.value.trim();
      if (q.length < 2) { closeSearch(); return; }
      debounce = setTimeout(() => {
        fetch(`/api/search?q=${encodeURIComponent(q)}`, { credentials: "same-origin" })
          .then(r => r.json())
          .then(json => renderResults(json, q))
          .catch(() => {});
      }, 260);
    });

    function renderResults(json, q) {
      searchDropdown.innerHTML = "";
      const tasks    = json.tasks    || [];
      const meetings = json.meetings || [];

      if (!tasks.length && !meetings.length) {
        searchDropdown.innerHTML =
          `<p class="search-empty">No results for <strong>${escS(q)}</strong></p>`;
        searchDropdown.classList.add("open");
        return;
      }

      /* ── Tasks section ── */
      if (tasks.length) {
        const lbl = document.createElement("div");
        lbl.className   = "search-section-label";
        lbl.textContent = "Tasks";
        searchDropdown.appendChild(lbl);

        tasks.forEach(t => {
          const div = document.createElement("div");
          div.className = "search-result";
          div.setAttribute("tabindex", "0");
          div.setAttribute("role", "option");
          const sc  = STATUS_CLS[t.status] || "pending";
          const ico = STATUS_SVG[t.status] || STATUS_SVG.Pending;
          const due = t.due_date ? `Due: ${t.due_date}` : "No due date";
          div.innerHTML = `
            <div class="search-result-icon">${ico}</div>
            <div class="search-result-info">
              <div class="search-result-title">${highlight(t.title, q)}</div>
              <div class="search-result-sub">${due} · $${t.budget}</div>
            </div>
            <span class="status-badge ${sc}">${t.status}</span>`;

          div.addEventListener("click",  () => pickTask(t));
          div.addEventListener("keydown", e => { if (e.key === "Enter") pickTask(t); });
          searchDropdown.appendChild(div);
        });
      }

      /* Divider between sections */
      if (tasks.length && meetings.length) {
        const hr = document.createElement("hr");
        hr.className = "search-divider";
        searchDropdown.appendChild(hr);
      }

      /* ── Meetings section ── */
      if (meetings.length) {
        const lbl = document.createElement("div");
        lbl.className   = "search-section-label";
        lbl.textContent = "Meetings";
        searchDropdown.appendChild(lbl);

        meetings.forEach(m => {
          const div = document.createElement("div");
          div.className = "search-result";
          div.setAttribute("tabindex", "0");
          div.setAttribute("role", "option");
          const icon   = CAT_ICON_S[m.category] || "📌";
          const catCls = CAT_CLS_S[m.category]  || "cat-sprint";
          const sc     = m.status === "Attended" ? "attended" : "scheduled";
          div.innerHTML = `
            <div class="meeting-icon ${catCls}" style="width:32px;height:32px;font-size:14px;flex-shrink:0">${icon}</div>
            <div class="search-result-info">
              <div class="search-result-title">${highlight(m.title, q)}</div>
              <div class="search-result-sub">${escS(m.time_slot)}</div>
            </div>
            <span class="status-badge ${sc}">${m.status}</span>`;

          div.addEventListener("click",  () => pickMeeting(m));
          div.addEventListener("keydown", e => { if (e.key === "Enter") pickMeeting(m); });
          searchDropdown.appendChild(div);
        });
      }

      searchDropdown.classList.add("open");
    }

    function pickTask(t) {
      closeSearch();
      searchInput.value = "";
      if (window.__openTaskDetail)
        window.__openTaskDetail(t.id, t.title, t.status, t.due_date, t.budget);
    }
    function pickMeeting(m) {
      closeSearch();
      searchInput.value = "";
      if (window.__openMeetingDetail)
        window.__openMeetingDetail(m.id, m.title, m.time_slot, m.category, m.status);
    }
  }

  /* ══════════════════════════════════════════════════
     TASK DELETION (Delete button in task detail modal)
  ══════════════════════════════════════════════════ */
  const tdDeleteBtn = document.getElementById("tdDeleteBtn");
  if (tdDeleteBtn) {
    tdDeleteBtn.addEventListener("click", () => {
      if (!currentTid) return;
      if (!confirm("Delete this task permanently?")) return;

      fetch(`/task/${currentTid}/delete`, {
        method: "POST", credentials: "same-origin"
      })
        .then(r => r.json())
        .then(json => {
          if (!json.success) { toast("Failed to delete task"); return; }

          /* Remove from recent-tasks list */
          const row = document.querySelector(`.js-task[data-tid="${currentTid}"]`);
          if (row) row.remove();

          /* Remove from all-tasks modal */
          const allRow = document.querySelector(`#allTasksList [data-tid="${currentTid}"]`);
          if (allRow) allRow.remove();

          /* Update stat counters */
          const pc = document.getElementById("projectCount");
          if (pc) pc.textContent = json.total;
          const cc = document.getElementById("completedCount");
          if (cc) {
            const cur = parseInt(cc.textContent) || 0;
            const wasCompleted = taskDetailModal
              && taskDetailModal.querySelector(".status-btn.active-passed");
            if (wasCompleted) cc.textContent = Math.max(0, cur - 1);
          }

          refreshDonut(json.success_rate);
          closeAnyModal(taskDetailModal);
          currentTid = null;
          toast("Task deleted");
        })
        .catch(() => toast("Network error – try again"));
    });
  }

});

/* ═══════════════════════════════════════════════════════
   FUNCTIONAL CALENDAR  (month navigation + task dots)
   ═══════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {

  const container = document.getElementById("calContainer");
  if (!container) return;

  /* ── State ───────────────────────────────────────── */
  let calYear  = parseInt(container.dataset.year,  10);
  let calMonth = parseInt(container.dataset.month, 10);
  const todayIso  = container.dataset.today || "";
  const todayParts = todayIso.split("-").map(Number); // [y,m,d]

  /* Initial task-dot data from server render */
  let taskDaySet = new Set(
    JSON.parse(container.dataset.taskDays || "[]")
  );

  /* ── Month names ─────────────────────────────────── */
  const MONTHS = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
  ];

  /* ── Toast relay ─────────────────────────────────── */
  function calToast(msg) {
    const root = document.getElementById("toastContainer");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    root.appendChild(el);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => el.classList.add("show"))
    );
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 300);
    }, 3200);
  }

  /* ── Render grid ─────────────────────────────────── */
  function renderCalendar(year, month, taskDays) {
    taskDaySet = new Set(taskDays);

    /* Update header label */
    const label = document.getElementById("calMonthLabel");
    if (label) label.textContent = MONTHS[month - 1] + ", " + year;

    /* First weekday of month: JS getDay() returns 0=Sun, convert to 0=Mon */
    const firstJsDay = new Date(year, month - 1, 1).getDay();
    const firstMon   = (firstJsDay + 6) % 7;

    /* Days in month */
    const dim = new Date(year, month, 0).getDate();

    const grid = document.getElementById("calGrid");
    if (!grid) return;
    grid.innerHTML = "";

    /* Empty offset cells */
    for (let i = 0; i < firstMon; i++) {
      const empty = document.createElement("div");
      empty.className = "cal-day empty";
      grid.appendChild(empty);
    }

    /* Day cells */
    for (let d = 1; d <= dim; d++) {
      const cell = document.createElement("div");
      cell.className = "cal-day";

      const isToday = (d === todayParts[2]
                    && month === todayParts[1]
                    && year  === todayParts[0]);
      if (isToday)              cell.classList.add("today");
      if (taskDaySet.has(d))    cell.classList.add("has-tasks");

      const mm  = String(month).padStart(2, "0");
      const dd  = String(d).padStart(2, "0");
      const iso = `${year}-${mm}-${dd}`;
      cell.setAttribute("data-date", iso);
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label",
        MONTHS[month - 1] + " " + d + (isToday ? ", today" : ""));
      cell.textContent = d;

      cell.addEventListener("click", () => {
        fetch(`/api/tasks?date=${iso}`, { credentials: "same-origin" })
          .then(r => r.json())
          .then(json => {
            if (!json.success) return;
            const n = json.tasks.length;
            calToast(n === 0
              ? "No tasks on " + iso
              : `${n} task${n > 1 ? "s" : ""} on ${iso}`);
          })
          .catch(() => {});
      });

      grid.appendChild(cell);
    }
  }

  /* ── Fetch tasks for a month then re-render ──────── */
  function loadMonth(year, month) {
    fetch(`/api/tasks/month?year=${year}&month=${month}`,
          { credentials: "same-origin" })
      .then(r => r.json())
      .then(json => renderCalendar(year, month, json.days || []))
      .catch(() => renderCalendar(year, month, []));
  }

  /* ── Nav buttons ─────────────────────────────────── */
  document.getElementById("calPrev").addEventListener("click", () => {
    calMonth--;
    if (calMonth < 1) { calMonth = 12; calYear--; }
    loadMonth(calYear, calMonth);
  });

  document.getElementById("calNext").addEventListener("click", () => {
    calMonth++;
    if (calMonth > 12) { calMonth = 1; calYear++; }
    loadMonth(calYear, calMonth);
  });

  /* ── Initial render with server-provided task days ─ */
  renderCalendar(calYear, calMonth,
    JSON.parse(container.dataset.taskDays || "[]"));

});

/* ═══════════════════════════════════════════════════════
   SCHEDULE EVENTS  (create · edit · delete)
   ═══════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {

  const scheduleModal = document.getElementById("scheduleModal");
  const scheduleForm  = document.getElementById("scheduleForm");
  if (!scheduleModal || !scheduleForm) return;

  const sEvTitle     = document.getElementById("sEvTitle");
  const sEvStart     = document.getElementById("sEvStart");
  const sEvEnd       = document.getElementById("sEvEnd");
  const sEvDeleteBtn = document.getElementById("sEvDeleteBtn");
  const sEvSubmitBtn = document.getElementById("sEvSubmitBtn");
  const modalTitle   = document.getElementById("schedModalTitle");
  const timelineList = document.getElementById("timelineList");

  let editingEid = null;   // null = create mode, number = edit mode

  /* ── Helpers ──────────────────────────────────────── */
  function openM(m) {
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeM(m) {
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  function schedToast(msg) {
    const root = document.getElementById("toastContainer");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    root.appendChild(el);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => el.classList.add("show"))
    );
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 300);
    }, 3200);
  }
  function esc(s) {
    return String(s)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }

  /* ── Set colour radio ─────────────────────────────── */
  function setColor(color) {
    const radio = scheduleModal.querySelector(`input[name="color"][value="${color}"]`);
    if (radio) radio.checked = true;
  }
  function getColor() {
    const checked = scheduleModal.querySelector('input[name="color"]:checked');
    return checked ? checked.value : "purple";
  }

  /* ── Open in CREATE mode ──────────────────────────── */
  function openCreate() {
    editingEid = null;
    scheduleForm.reset();
    setColor("purple");
    modalTitle.textContent   = "Add Schedule Event";
    sEvSubmitBtn.textContent = "Add event";
    sEvDeleteBtn.style.display = "none";
    openM(scheduleModal);
    setTimeout(() => sEvTitle.focus(), 60);
  }

  /* ── Open in EDIT mode ────────────────────────────── */
  function openEdit(eid, title, start, end, color) {
    editingEid = eid;
    sEvTitle.value = title;
    sEvStart.value = start;
    sEvEnd.value   = end;
    setColor(color || "purple");
    modalTitle.textContent     = "Edit Event";
    sEvSubmitBtn.textContent   = "Save changes";
    sEvDeleteBtn.style.display = "";
    openM(scheduleModal);
    setTimeout(() => sEvTitle.focus(), 60);
  }

  /* ── [data-close] wiring ──────────────────────────── */
  scheduleModal.querySelectorAll("[data-close]").forEach(el =>
    el.addEventListener("click", () => closeM(scheduleModal))
  );
  scheduleModal.addEventListener("keydown", e => {
    if (e.key === "Escape") closeM(scheduleModal);
  });

  /* ── + button opens create modal ─────────────────── */
  const openBtn = document.getElementById("openSchedule");
  if (openBtn) openBtn.addEventListener("click", openCreate);

  /* ── Build a timeline DOM row from an event object ── */
  function buildTlRow(ev) {
    const row = document.createElement("div");
    row.className = "tl-row js-schedule-event";
    row.setAttribute("role", "listitem");
    row.setAttribute("data-eid",   ev.id);
    row.setAttribute("data-title", ev.title);
    row.setAttribute("data-start", ev.start_time);
    row.setAttribute("data-end",   ev.end_time);
    row.setAttribute("data-color", ev.color);
    row.innerHTML = `
      <div class="tl-time">${esc(ev.start_time)}</div>
      <div class="tl-event ${esc(ev.color)}">
        ${esc(ev.title)}
        <span class="tl-time-range">${esc(ev.start_time)} – ${esc(ev.end_time)}</span>
      </div>`;
    attachRowClick(row);
    return row;
  }

  /* ── Insert a row in start_time order ────────────── */
  function insertSorted(row) {
    const start = row.dataset.start;
    const rows  = timelineList.querySelectorAll(".tl-row");
    let inserted = false;
    for (const r of rows) {
      if ((r.dataset.start || "99:99") > start) {
        timelineList.insertBefore(row, r);
        inserted = true;
        break;
      }
    }
    if (!inserted) timelineList.appendChild(row);
  }

  /* ── Hide / show the empty-state message ─────────── */
  function syncEmpty() {
    const empty = document.getElementById("timelineEmpty");
    if (!empty) return;
    const hasRows = timelineList.querySelector(".tl-row");
    empty.style.display = hasRows ? "none" : "";
  }

  /* ── Attach click → edit modal on a row ──────────── */
  function attachRowClick(row) {
    row.addEventListener("click", () => {
      openEdit(
        row.dataset.eid,
        row.dataset.title,
        row.dataset.start,
        row.dataset.end,
        row.dataset.color
      );
    });
  }

  /* Wire up existing server-rendered rows */
  document.querySelectorAll(".js-schedule-event").forEach(attachRowClick);

  /* ── Form submit (create or update) ──────────────── */
  scheduleForm.addEventListener("submit", e => {
    e.preventDefault();
    const payload = {
      title:      sEvTitle.value.trim(),
      start_time: sEvStart.value,
      end_time:   sEvEnd.value,
      color:      getColor(),
    };
    if (!payload.title || !payload.start_time || !payload.end_time) return;

    const url    = editingEid
      ? `/schedule/${editingEid}/update`
      : "/schedule/create";

    fetch(url, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
      credentials: "same-origin",
    })
      .then(r => r.json())
      .then(json => {
        if (!json.success) { schedToast("Failed to save event"); return; }

        const ev = json.event;

        if (editingEid) {
          /* Update existing row in-place */
          const row = timelineList.querySelector(
            `.js-schedule-event[data-eid="${editingEid}"]`
          );
          if (row) {
            row.setAttribute("data-title", ev.title);
            row.setAttribute("data-start", ev.start_time);
            row.setAttribute("data-end",   ev.end_time);
            row.setAttribute("data-color", ev.color);
            row.innerHTML = `
              <div class="tl-time">${esc(ev.start_time)}</div>
              <div class="tl-event ${esc(ev.color)}">
                ${esc(ev.title)}
                <span class="tl-time-range">${esc(ev.start_time)} – ${esc(ev.end_time)}</span>
              </div>`;
            attachRowClick(row);
          }
          schedToast("Event updated");
        } else {
          /* Insert new row */
          const empty = document.getElementById("timelineEmpty");
          if (empty) empty.style.display = "none";
          insertSorted(buildTlRow(ev));
          schedToast(`"${ev.title}" added to schedule`);
        }

        syncEmpty();
        closeM(scheduleModal);
      })
      .catch(() => schedToast("Network error – try again"));
  });

  /* ── Delete button ────────────────────────────────── */
  sEvDeleteBtn.addEventListener("click", () => {
    if (!editingEid || !confirm("Delete this event?")) return;

    fetch(`/schedule/${editingEid}/delete`, {
      method: "POST", credentials: "same-origin",
    })
      .then(r => r.json())
      .then(json => {
        if (!json.success) { schedToast("Failed to delete event"); return; }
        const row = timelineList.querySelector(
          `.js-schedule-event[data-eid="${editingEid}"]`
        );
        if (row) row.remove();
        syncEmpty();
        closeM(scheduleModal);
        schedToast("Event deleted");
      })
      .catch(() => schedToast("Network error – try again"));
  });

  syncEmpty();

});

/* ═══════════════════════════════════════════════════════
   CREATE MEETING MODAL
   ═══════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {

  const cmModal = document.getElementById("createMeetingModal");
  const cmForm  = document.getElementById("createMeetingForm");
  if (!cmModal || !cmForm) return;

  /* Open */
  const openBtn = document.getElementById("openCreateMeeting");
  if (openBtn) {
    openBtn.addEventListener("click", () => {
      cmForm.reset();
      cmModal.classList.add("open");
      cmModal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      const first = cmModal.querySelector("input");
      if (first) setTimeout(() => first.focus(), 60);
    });
  }

  /* Close via [data-close] */
  cmModal.querySelectorAll("[data-close]").forEach(el =>
    el.addEventListener("click", () => {
      cmModal.classList.remove("open");
      cmModal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    })
  );
  cmModal.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      cmModal.classList.remove("open");
      cmModal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    }
  });

  /* Toast relay */
  function cmToast(msg) {
    const root = document.getElementById("toastContainer");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    root.appendChild(el);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => el.classList.add("show"))
    );
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 300);
    }, 3200);
  }

  function esc(s) {
    return String(s)
      .replace(/&/g,"&amp;").replace(/</g,"&lt;")
      .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }

  const CAT_ICON_CM = CAT_SVG;
  const CAT_CLS_CM  = { Sprint:"cat-sprint", Client:"cat-client", HR:"cat-hr", Design:"cat-design" };

  /* Submit → AJAX create meeting */
  cmForm.addEventListener("submit", e => {
    e.preventDefault();
    const title    = document.getElementById("cmTitle").value.trim();
    const start    = document.getElementById("cmStart").value;
    const end      = document.getElementById("cmEnd").value;
    const category = document.getElementById("cmCategory").value;
    if (!title || !start || !end) return;

    const timeSlot = `${start} - ${end}`;

    fetch("/meeting/create", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ title, time_slot: timeSlot, category }),
      credentials: "same-origin",
    })
      .then(r => r.json())
      .then(json => {
        if (!json.success) { cmToast("Failed to add meeting"); return; }

        const m       = json.meeting;
        const icon    = CAT_ICON_CM[m.category] || "📌";
        const catCls  = CAT_CLS_CM[m.category]  || "cat-sprint";

        /* Append to dashboard meetings list */
        const list = document.querySelector(".meetings-card .meetings-list");
        if (list) {
          /* Remove empty-state text if present */
          const emptyLi = list.querySelector("li:not(.meeting-item)");
          if (emptyLi) emptyLi.remove();

          const li = document.createElement("li");
          li.className = "meeting-item js-meeting";
          li.setAttribute("data-mid",      m.id);
          li.setAttribute("data-title",    m.title);
          li.setAttribute("data-time",     m.time_slot);
          li.setAttribute("data-category", m.category);
          li.setAttribute("data-status",   m.status);
          li.innerHTML = `
            <div class="meeting-icon ${catCls}">${icon}</div>
            <div class="meeting-meta">
              <div class="meeting-title">${esc(m.title)}</div>
              <div class="meeting-time">${esc(m.time_slot)}</div>
            </div>
            <span class="mtg-status-dot" aria-label="Scheduled"></span>`;

          /* Wire up click → detail modal (re-use global handler) */
          li.addEventListener("click", () => {
            const openDetail = window.__openMeetingDetail;
            if (openDetail) openDetail(m.id, m.title, m.time_slot, m.category, m.status);
          });

          list.appendChild(li);

          /* Update meetings stat counter */
          const statEls = document.querySelectorAll(".stat-value");
          statEls.forEach(el => {
            if (el.closest(".stat-card") &&
                el.closest(".stat-card").querySelector(".stat-label")
                   ?.textContent.trim() === "Meetings") {
              el.textContent = parseInt(el.textContent || 0) + 1;
            }
          });
        }

        cmForm.reset();
        cmModal.classList.remove("open");
        cmModal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
        cmToast(`Meeting "${m.title}" added`);
      })
      .catch(() => cmToast("Network error – try again"));
  });

});
