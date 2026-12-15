(() => {
  if (window.__shimejiEmbedLoaded) return;
  window.__shimejiEmbedLoaded = true;

  const curScript = document.currentScript || [...document.scripts].find(s => s.src && s.src.includes("shimeji-embed.js"));
  const baseUrl = curScript ? curScript.src.replace(/\/[^/]*(\?.*)?$/, "/") : "";

  let stage = document.getElementById("shimeji-stage");
  if (!stage) {
    stage = document.createElement("div");
    stage.id = "shimeji-stage";
    stage.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;";
    document.body.appendChild(stage);
  }

  const style = document.createElement("style");
  style.textContent = `
    .shimeji-embed-pet {
      position: absolute;
      pointer-events: auto;
      cursor: grab;
      user-select: none;
      touch-action: none;
      image-rendering: auto;
      will-change: left, bottom, transform;
    }
    .shimeji-embed-pet:active { cursor: grabbing; }
  `;
  document.head.appendChild(style);

  const pets = [
    { key: "ana", rawSz: 169 },
    { key: "gato", rawSz: 76 }
  ];

  const active = [];
  for (const p of pets) {
    const sz = window.innerWidth <= 768 ? Math.max(36, Math.round(p.rawSz * 0.65)) : p.rawSz;
    const el = document.createElement("div");
    el.className = "shimeji-embed-pet";
    el.style.width = sz + "px";
    el.style.height = sz + "px";
    el.style.background = `url('${baseUrl}assets/${p.key}-sheet.png') 0 0/${sz * 4}px ${sz * 4}px no-repeat`;
    const maxX = Math.max(40, window.innerWidth - sz - 16);
    const x = Math.round(40 + Math.random() * (maxX - 40));
    el.style.left = x + "px";
    el.style.bottom = "0px";
    stage.appendChild(el);

    const obj = { el, x, bottom: 0, vx: 0, vy: 0, dir: Math.random() < 0.5 ? 1 : -1, mode: "idle", timer: 1.5 + Math.random() * 2, anim: 0, sz, dragging: false };
    el.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, ox = obj.x, ob = obj.bottom;
      obj.dragging = true;
      obj.mode = "drag";
      obj.vx = 0; obj.vy = 0;
      const onMove = ev => {
        obj.x = Math.max(0, Math.min(window.innerWidth - obj.sz, ox + ev.clientX - sx));
        obj.bottom = Math.max(0, Math.min(window.innerHeight - obj.sz, ob - (ev.clientY - sy)));
      };
      const onUp = () => {
        obj.dragging = false;
        obj.mode = obj.bottom > 2 ? "fall" : "idle";
        obj.timer = 1.8;
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
      };
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
    });
    active.push(obj);
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const maxX = Math.max(40, window.innerWidth);
    for (const s of active) {
      s.anim += dt;
      if (!s.dragging) {
        if (s.mode === "fall" || s.bottom > 0) {
          s.vy -= 900 * dt;
          s.bottom += s.vy * dt;
          if (s.bottom <= 0) {
            s.bottom = 0;
            s.vy = 0;
            s.mode = "idle";
            s.timer = 1.5 + Math.random() * 2;
          }
        } else {
          s.timer -= dt;
          if (s.timer <= 0) {
            if (s.mode === "idle") {
              s.mode = "walk";
              s.dir = Math.random() < 0.5 ? 1 : -1;
              s.vx = s.dir * (55 + Math.random() * 35);
              s.timer = 2 + Math.random() * 3.5;
            } else {
              s.mode = "idle";
              s.vx = 0;
              s.timer = 1.5 + Math.random() * 3;
            }
          }
          if (s.mode === "walk") {
            s.x += s.vx * dt;
            if (s.x <= 4) { s.x = 4; s.dir = 1; s.vx = Math.abs(s.vx); }
            if (s.x >= maxX - s.sz - 4) { s.x = maxX - s.sz - 4; s.dir = -1; s.vx = -Math.abs(s.vx); }
          }
        }
      }
      const row = s.mode === "walk" ? 1 : (s.mode === "drag" || s.mode === "fall") ? 2 : 0;
      const col = Math.floor(s.anim * (s.mode === "walk" ? 7 : 3)) % 4;
      s.el.style.left = Math.round(s.x) + "px";
      s.el.style.bottom = Math.round(s.bottom) + "px";
      s.el.style.backgroundPosition = `-${col * s.sz}px -${row * s.sz}px`;
      s.el.style.transform = s.dir < 0 ? "scaleX(-1)" : "scaleX(1)";
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
