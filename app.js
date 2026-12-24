/* ==========================================================================
   CyberSafety — Moving Graphics & UI Engine
   Subtle moving hero dots, coastal waves, radar shield, optical fibre & toggle
   ========================================================================== */

(() => {
  "use strict";

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = {
    motionPaused: prefersReducedMotion,
    pointer: { x: window.innerWidth * 0.5, y: window.innerHeight * 0.4, active: false },
    smoothPointer: { x: window.innerWidth * 0.5, y: window.innerHeight * 0.4 },
    time: 0,
  };

  const lerp = (a, b, t) => a + (b - a) * t;

  function resizeCanvasHiDPI(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  }

  /* ------------------------------------------------------------------------
     1. HEADER, SCROLL REVEALS, SCROLL-SPY & 3D TILT
     ------------------------------------------------------------------------ */
  const siteHeader = document.getElementById("siteHeader");
  const ambientCursor = document.getElementById("ambientCursor");
  const heroMedia = document.getElementById("heroMedia");

  window.addEventListener(
    "scroll",
    () => {
      if (siteHeader) siteHeader.classList.toggle("is-scrolled", window.scrollY > 24);
    },
    { passive: true }
  );

  window.addEventListener(
    "pointermove",
    (e) => {
      state.pointer.x = e.clientX;
      state.pointer.y = e.clientY;
      state.pointer.active = true;
    },
    { passive: true }
  );

  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    revealEls.forEach((el, idx) => {
      el.style.transitionDelay = `${Math.min((idx % 3) * 70, 140)}ms`;
      observer.observe(el);
    });
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  document.querySelectorAll(".tilt-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      if (state.motionPaused) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      const rx = (0.5 - py) * 2.2;
      const ry = (px - 0.5) * 2.6;
      card.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
    });

    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });

  const navTabsWrap = document.querySelector(".nav-tabs");
  const navTabs = Array.from(document.querySelectorAll(".nav-tab[data-section]"));
  const trackedSections = navTabs
    .map((tab) => ({ tab, el: document.getElementById(tab.dataset.section) }))
    .filter((item) => item.el);

  let currentActiveId;
  let lockedSectionId = null;
  let lockUntil = 0;

  function applyActiveTab(activeId) {
    if (activeId === currentActiveId) return;
    currentActiveId = activeId;

    navTabs.forEach((tab) => {
      const isMatch = tab.dataset.section === activeId;
      tab.classList.toggle("is-active", isMatch);
      if (isMatch) tab.setAttribute("aria-current", "location");
      else tab.removeAttribute("aria-current");
    });

    if (activeId && navTabsWrap && navTabsWrap.scrollWidth > navTabsWrap.clientWidth) {
      const activeTab = navTabs.find((tab) => tab.dataset.section === activeId);
      if (activeTab) {
        const targetLeft =
          activeTab.offsetLeft - (navTabsWrap.clientWidth - activeTab.offsetWidth) * 0.5;
        navTabsWrap.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
      }
    }
  }

  function updateActiveTab() {
    const now = performance.now();
    if (lockedSectionId && now < lockUntil) {
      if (lockedSectionId === "hero") {
        if (window.scrollY <= 24) lockedSectionId = null;
        else {
          applyActiveTab(null);
          return;
        }
      } else {
        const targetItem = trackedSections.find(({ el }) => el.id === lockedSectionId);
        if (targetItem) {
          const top = targetItem.el.getBoundingClientRect().top;
          if (Math.abs(top - 88) < 28) lockedSectionId = null;
          else {
            applyActiveTab(lockedSectionId);
            return;
          }
        }
      }
    } else {
      lockedSectionId = null;
    }

    const headerHeight = siteHeader ? siteHeader.getBoundingClientRect().height : 72;
    const activationY = Math.min(Math.max(headerHeight + 70, window.innerHeight * 0.24), 210);
    let activeId = null;

    trackedSections.forEach(({ el }) => {
      if (el.getBoundingClientRect().top <= activationY) activeId = el.id;
    });

    if (
      window.scrollY > 24 &&
      trackedSections.length > 0 &&
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24
    ) {
      activeId = trackedSections[trackedSections.length - 1].el.id;
    }

    applyActiveTab(activeId);
  }

  function lockSectionBriefly(sectionId) {
    if (sectionId === "hero") {
      lockedSectionId = "hero";
      lockUntil = performance.now() + 800;
      applyActiveTab(null);
      return;
    }
    if (!trackedSections.some(({ el }) => el.id === sectionId)) return;
    lockedSectionId = sectionId;
    lockUntil = performance.now() + 800;
    applyActiveTab(sectionId);
  }

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      const targetId = link.getAttribute("href").slice(1);
      lockSectionBriefly(targetId);
    });
  });

  ["wheel", "touchstart", "keydown"].forEach((evt) => {
    window.addEventListener(
      evt,
      () => {
        lockedSectionId = null;
      },
      { passive: true }
    );
  });

  window.addEventListener("scroll", updateActiveTab, { passive: true });
  window.addEventListener("resize", updateActiveTab, { passive: true });
  window.addEventListener("hashchange", updateActiveTab);
  updateActiveTab();

  /* ------------------------------------------------------------------------
     2. HERO SUBTLE MOVING DOTS, SIGNAL ARCS & COASTAL WAVE CANVAS
     ------------------------------------------------------------------------ */
  const heroCanvas = document.getElementById("heroCanvas");
  const heroNodes = Array.from({ length: 34 }, (_, i) => {
    const rx = i % 3 === 0
      ? 0.12 + ((i * 0.173) % 0.84)
      : 0.36 + ((i * 0.193) % 0.6);
    const ry = i % 3 === 0
      ? 0.08 + ((Math.sin(i * 4.3) + 1) * 0.5) * 0.36
      : 0.14 + ((Math.cos(i * 3.5) + 1) * 0.5) * 0.66;
    const angle = i * 2.39996;
    const speed = 0.00032 + (i % 4) * 0.00009;
    return {
      rx,
      ry,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 1.4 + (i % 3) * 0.75,
      softBlue: i % 4 === 0,
      phase: i * 0.9,
    };
  });

  const heroPackets = [];
  let nextHeroPacket = 0;

  function spawnHeroPacket(initialProgress = 0) {
    const a = Math.floor(Math.random() * heroNodes.length);
    let b = Math.floor(Math.random() * heroNodes.length);
    if (b === a) b = (a + 1) % heroNodes.length;
    heroPackets.push({
      a,
      b,
      p: initialProgress,
      speed: 0.34 + Math.random() * 0.26,
      lift: 28 + Math.random() * 52,
    });
  }

  spawnHeroPacket(0.2);
  spawnHeroPacket(0.65);

  function renderHeroCanvas(t, dt = 0.016) {
    if (!heroCanvas) return;
    const { ctx, width, height } = resizeCanvasHiDPI(heroCanvas);
    ctx.clearRect(0, 0, width, height);

    const heroRect = heroCanvas.getBoundingClientRect();
    const mx = state.smoothPointer.x - heroRect.left;
    const my = state.smoothPointer.y - heroRect.top;
    const pointerInHero =
      state.pointer.active && mx >= 0 && mx <= width && my >= 0 && my <= height;

    for (let w = 0; w < 5; w++) {
      const baseY = height * (0.67 + w * 0.052);
      const amp = 13 + w * 4;
      const freq = 0.0036 - w * 0.00032;
      const speed = 0.55 + w * 0.14;

      ctx.beginPath();
      const step = 18;
      for (let x = -step; x <= width + step; x += step) {
        const dist = pointerInHero ? Math.hypot(x - mx, baseY - my) : 9999;
        const ripple = dist < 240 ? Math.sin(dist * 0.045 - t * 3.2) * (1 - dist / 240) * 16 : 0;

        const y =
          baseY +
          Math.sin(x * freq + t * speed + w * 1.1) * amp +
          Math.cos(x * freq * 1.9 - t * speed * 0.65) * (amp * 0.36) +
          ripple;

        if (x <= -step) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const grad = ctx.createLinearGradient(0, baseY, width, baseY);
      grad.addColorStop(0, "rgba(34, 211, 238, 0)");
      grad.addColorStop(0.32, `rgba(34, 211, 238, ${0.13 + w * 0.03})`);
      grad.addColorStop(0.72, `rgba(56, 189, 248, ${0.28 - w * 0.02})`);
      grad.addColorStop(1, "rgba(34, 211, 238, 0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = w === 2 ? 1.4 : 1.1;
      ctx.stroke();
    }

    const pts = heroNodes.map((n) => {
      if (!state.motionPaused && dt > 0) {
        n.rx += n.vx * (dt * 60);
        n.ry += n.vy * (dt * 60);
        if (n.rx < 0.06) { n.rx = 0.06; n.vx = Math.abs(n.vx); }
        if (n.rx > 0.96) { n.rx = 0.96; n.vx = -Math.abs(n.vx); }
        if (n.ry < 0.07) { n.ry = 0.07; n.vy = Math.abs(n.vy); }
        if (n.ry > 0.84) { n.ry = 0.84; n.vy = -Math.abs(n.vy); }
      }
      return {
        x: n.rx * width + Math.sin(t * 0.7 + n.phase) * 10,
        y: n.ry * height + Math.cos(t * 0.6 + n.phase) * 8,
        r: n.r,
        softBlue: n.softBlue,
        phase: n.phase,
      };
    });

    const maxDist = Math.min(width * 0.14, 175);
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < maxDist) {
          const alpha = (1 - d / maxDist) * 0.2;
          ctx.strokeStyle = `rgba(34, 211, 238, ${alpha})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }

    if (!state.motionPaused && t >= nextHeroPacket && heroPackets.length < 5) {
      spawnHeroPacket(0);
      nextHeroPacket = t + 0.75 + Math.random() * 0.85;
    }

    for (let i = heroPackets.length - 1; i >= 0; i--) {
      const pk = heroPackets[i];
      if (!state.motionPaused && dt > 0) pk.p += pk.speed * dt;
      if (pk.p >= 1) {
        heroPackets.splice(i, 1);
        continue;
      }

      const p0 = pts[pk.a];
      const p2 = pts[pk.b];
      const cx = (p0.x + p2.x) * 0.5;
      const cy = Math.min(p0.y, p2.y) - pk.lift;

      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cx, cy, p2.x, p2.y);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.14)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      const u = 1 - pk.p;
      const hx = u * u * p0.x + 2 * u * pk.p * cx + pk.p * pk.p * p2.x;
      const hy = u * u * p0.y + 2 * u * pk.p * cy + pk.p * pk.p * p2.y;
      const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 10);
      glow.addColorStop(0, "rgba(165, 243, 252, 0.88)");
      glow.addColorStop(0.45, "rgba(34, 211, 238, 0.35)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(hx, hy, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    pts.forEach((p) => {
      const pulse = 0.62 + 0.38 * Math.sin(t * 2.1 + p.phase);
      ctx.fillStyle = p.softBlue
        ? `rgba(186, 230, 253, ${0.76 * pulse})`
        : `rgba(34, 211, 238, ${0.76 * pulse})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.r), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /* ------------------------------------------------------------------------
     3. LIVING GRAPHIC OVERLAY CANVASES (radar / fibre)
     ------------------------------------------------------------------------ */
  const cardFxCanvases = Array.from(document.querySelectorAll(".card-fx-canvas")).map((canvas) => {
    let hovered = false;
    const parent = canvas.closest(".feature-band, .contact-graphic");
    if (parent) {
      parent.addEventListener("pointerenter", () => (hovered = true));
      parent.addEventListener("pointerleave", () => (hovered = false));
    }
    return { canvas, fx: canvas.dataset.fx, isHovered: () => hovered };
  });

  function renderCardFx(t) {
    cardFxCanvases.forEach(({ canvas, fx, isHovered }) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.bottom < -60 || rect.top > window.innerHeight + 60) return;

      const { ctx, width, height } = resizeCanvasHiDPI(canvas);
      ctx.clearRect(0, 0, width, height);
      const boost = isHovered() ? 1.55 : 1;

      if (fx === "radar") {
        const cx = width * 0.5;
        const cy = height * 0.5;
        const maxR = Math.min(width, height) * 0.44;

        for (let i = 0; i < 3; i++) {
          const prog = (((t * 0.32 * boost + i / 3) % 1) + 1) % 1;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(0.5, prog * maxR), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - prog) * 0.45})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }

        const angle = t * 1.15 * boost;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        const sweepGrad = ctx.createLinearGradient(0, 0, maxR, 0);
        sweepGrad.addColorStop(0, "rgba(34, 211, 238, 0.35)");
        sweepGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxR, -0.45, 0);
        ctx.closePath();
        ctx.fillStyle = sweepGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(maxR, 0);
        ctx.strokeStyle = "rgba(165, 243, 252, 0.72)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else if (fx === "fibre") {
        const paths = [
          [[0.24, 0.44], [0.34, 0.56], [0.49, 0.46], [0.64, 0.58]],
          [[0.44, 0.28], [0.46, 0.36], [0.49, 0.46], [0.61, 0.41]],
          [[0.36, 0.58], [0.49, 0.46], [0.64, 0.58]],
        ];

        paths.forEach((pts, idx) => {
          const norm = (((t * 0.38 * boost + idx * 0.33) % 1) + 1) % 1;
          const u = norm * (pts.length - 1);
          const seg = Math.floor(u);
          const f = u - seg;
          const p0 = pts[seg];
          const p1 = pts[Math.min(seg + 1, pts.length - 1)];
          const sx = lerp(p0[0], p1[0], f) * width;
          const sy = lerp(p0[1], p1[1], f) * height;

          const sGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 12);
          sGlow.addColorStop(0, "rgba(207, 250, 254, 0.96)");
          sGlow.addColorStop(0.5, "rgba(34, 211, 238, 0.45)");
          sGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = sGlow;
          ctx.beginPath();
          ctx.arc(sx, sy, 12, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. CONTACT PRIORITY SELECTOR & FORM
     ------------------------------------------------------------------------ */
  let selectedFocus = "checkup";
  const focusPills = document.querySelectorAll(".focus-pill");

  function setFocus(focus) {
    selectedFocus = focus || "checkup";
    focusPills.forEach((p) => p.classList.toggle("is-selected", p.dataset.focus === selectedFocus));
  }

  focusPills.forEach((pill) => {
    pill.addEventListener("click", () => setFocus(pill.dataset.focus));
  });

  document.querySelectorAll("[data-select-focus]").forEach((link) => {
    link.addEventListener("click", () => setFocus(link.dataset.selectFocus));
  });

  const briefingForm = document.getElementById("briefingForm");
  const formSuccess = document.getElementById("formSuccess");
  const successText = document.getElementById("successText");
  const resetFormBtn = document.getElementById("resetFormBtn");

  if (briefingForm && formSuccess) {
    briefingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = new FormData(briefingForm);
      const name = String(data.get("name") || "").trim() || "there";
      const area = String(data.get("area") || "").trim();
      const focusLabel =
        selectedFocus === "scams"
          ? "Scam & Phishing Help"
          : selectedFocus === "wifi"
          ? "Wi-Fi & Devices"
          : "Full Home Check-Up";

      if (successText) {
        successText.textContent = `Thanks, ${name}${area ? ` (${area})` : ""} — we’ve received your ${focusLabel} enquiry and will reply within one working day.`;
      }
      briefingForm.hidden = true;
      formSuccess.hidden = false;
    });

    if (resetFormBtn) {
      resetFormBtn.addEventListener("click", () => {
        briefingForm.reset();
        briefingForm.hidden = false;
        formSuccess.hidden = true;
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. MOTION TOGGLE & BULLETPROOF ANIMATION LOOP
     ------------------------------------------------------------------------ */
  const motionToggle = document.getElementById("motionToggle");
  const motionToggleText = document.getElementById("motionToggleText");

  function syncMotionUI() {
    document.body.classList.toggle("motion-paused", state.motionPaused);
    if (motionToggle) motionToggle.setAttribute("aria-pressed", String(state.motionPaused));
    if (motionToggleText) {
      motionToggleText.textContent = state.motionPaused ? "Motion: Off" : "Motion: On";
    }
  }

  if (motionToggle) {
    motionToggle.addEventListener("click", () => {
      state.motionPaused = !state.motionPaused;
      syncMotionUI();
    });
  }
  syncMotionUI();

  let lastFrame = null;

  function tick(now) {
    requestAnimationFrame(tick);

    const dt =
      lastFrame === null
        ? 0.016
        : Math.max(0, Math.min((now - lastFrame) / 1000, 0.05));
    lastFrame = now;

    if (!state.motionPaused) {
      state.time += dt;

      state.smoothPointer.x = lerp(state.smoothPointer.x, state.pointer.x, 0.09);
      state.smoothPointer.y = lerp(state.smoothPointer.y, state.pointer.y, 0.09);

      if (ambientCursor && state.pointer.active) {
        ambientCursor.style.transform = `translate3d(${state.smoothPointer.x - 260}px, ${state.smoothPointer.y - 260}px, 0)`;
      }

      if (heroMedia && window.scrollY < window.innerHeight * 1.1) {
        const px = (state.smoothPointer.x / Math.max(1, window.innerWidth) - 0.5) * -16;
        const py = (state.smoothPointer.y / Math.max(1, window.innerHeight) - 0.5) * -10;
        heroMedia.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      }

      renderHeroCanvas(state.time, dt);
      renderCardFx(state.time);
    }
  }

  renderHeroCanvas(0, 0);
  renderCardFx(0);

  window.addEventListener("resize", () => {
    renderHeroCanvas(state.time, 0);
    renderCardFx(state.time);
  });

  requestAnimationFrame(tick);
})();
