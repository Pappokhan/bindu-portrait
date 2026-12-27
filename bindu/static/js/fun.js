"use strict";

window.playHearts = (root, colors, onDone) => {
  const canvas = root.querySelector("canvas");
  const paint = canvas.getContext("2d");
  const score = root.querySelector("#score");
  const quit = root.querySelector("#quit");
  const LENGTH = 20;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const items = [];
  const pops = [];
  let points = 0;
  let next = 0;
  let last = performance.now();
  let age = 0;
  let frame = 0;
  root.hidden = false;
  const fit = () => {
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  };
  fit();
  window.addEventListener("resize", fit);

  const heart = (x, y, size, color, broken) => {
    paint.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const a = (i / 40) * Math.PI * 2;
      const px = x + ((16 * Math.sin(a) ** 3) / 17) * size;
      const py = y - ((13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17) * size;
      if (i) paint.lineTo(px, py); else paint.moveTo(px, py);
    }
    paint.fillStyle = color;
    paint.fill();
    if (broken) {
      paint.beginPath();
      paint.moveTo(x, y - size * 0.4);
      paint.lineTo(x - size * 0.22, y - size * 0.05);
      paint.lineTo(x + size * 0.2, y + size * 0.2);
      paint.lineTo(x - size * 0.05, y + size * 0.7);
      paint.strokeStyle = "#ffffff";
      paint.lineWidth = size * 0.12;
      paint.stroke();
    }
  };

  const finish = (counted) => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", fit);
    canvas.removeEventListener("pointerdown", tap);
    quit.removeEventListener("click", stop);
    paint.clearRect(0, 0, canvas.width, canvas.height);
    if (!counted) {
      root.hidden = true;
      onDone(null);
      return;
    }
    quit.hidden = true;
    setTimeout(() => {
      root.hidden = true;
      quit.hidden = false;
      onDone(points);
    }, 700);
  };
  function stop() {
    finish(false);
  }
  function tap(event) {
    const x = event.clientX * ratio;
    const y = event.clientY * ratio;
    const hit = items.filter((item) => Math.hypot(item.x - x, item.y - y) < item.size * 1.5)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!hit) return;
    items.splice(items.indexOf(hit), 1);
    points = Math.max(0, points + hit.worth);
    pops.push({ x: hit.x, y: hit.y, text: hit.worth > 0 ? `+${hit.worth}` : `${hit.worth}`, born: performance.now(), color: hit.color });
    if (navigator.vibrate) navigator.vibrate(hit.worth > 0 ? 20 : 90);
  }
  canvas.addEventListener("pointerdown", tap);
  quit.addEventListener("click", stop);

  const draw = (now) => {
    const passed = (now - last) / 1000;
    const gap = Math.min(0.05, passed);
    age += passed > 1 ? 0 : passed;
    last = now;
    if (age >= LENGTH) {
      finish(true);
      return;
    }
    if (age >= next) {
      next = age + 0.62 - 0.32 * (age / LENGTH);
      const luck = Math.random();
      const size = (20 + 10 * Math.random()) * ratio;
      const kind = luck < 0.12 ? { worth: 3, color: "#ffd23f" } : luck < 0.28 ? { worth: -2, color: "#6d7690", broken: true } : { worth: 1, color: colors[Math.floor(Math.random() * colors.length)] };
      items.push({
        ...kind, size,
        x: size * 1.5 + Math.random() * (canvas.width - size * 3), y: -size,
        speed: (150 + 150 * (age / LENGTH) + 70 * Math.random()) * ratio, sway: Math.random() * 6,
      });
    }
    paint.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const item = items[i];
      item.y += item.speed * gap;
      item.x += Math.sin(age * 2.5 + item.sway) * 26 * ratio * gap;
      if (item.y > canvas.height + item.size * 2) items.splice(i, 1);
      else heart(item.x, item.y, item.size, item.color, item.broken);
    }
    paint.textAlign = "center";
    for (let i = pops.length - 1; i >= 0; i -= 1) {
      const life = (now - pops[i].born) / 700;
      if (life > 1) pops.splice(i, 1);
      else {
        paint.globalAlpha = 1 - life;
        paint.font = `800 ${34 * ratio}px "Baloo Da 2", sans-serif`;
        paint.fillStyle = pops[i].color;
        paint.fillText(pops[i].text, pops[i].x, pops[i].y - life * 60 * ratio);
        paint.globalAlpha = 1;
      }
    }
    const label = t("{n} points, {s} seconds", { n: points, s: Math.ceil(LENGTH - age) });
    if (score.textContent !== label) score.textContent = label;
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
};
