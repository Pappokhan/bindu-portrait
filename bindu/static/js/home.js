"use strict";

(async () => {
  const image = await window.DotShow.loadImage(document.body.dataset.sample);
  const base = {
    reveal: "scan", shape: "circle", floaters: "none", colors: "mono", font: "baloo", detail: 95, seconds: 5,
    brightness: 0, contrast: 0, cutout: true, shimmer: true, beat: true, music: false,
    bg: "#f9e6eb", dot: "#2b1650", accent: "#ff3d6e",
  };
  const hero = document.querySelector("[data-hero]");
  const calm = window.DotShow.calm();
  const small = window.matchMedia("(max-width: 800px)").matches;
  const words = { letters: "BINDU", emoji: "\u2764\ufe0f\ud83c\udf38\ud83c\udf53" };
  const scene = (message = "") => [{ image, message }];
  const show = new window.DotShow(hero.querySelector("canvas"), {
    scenes: scene(), look: { ...base, ...words, detail: small ? 70 : 95 },
  });
  show.fillBox(hero);
  show.followPointer();
  show.play({ still: calm });
  const buttons = Array.from(document.querySelectorAll("[data-element]"));
  buttons.forEach((button) => button.addEventListener("click", async () => {
    buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    show.options.look = { ...show.options.look, shape: button.dataset.element };
    await show.loadFonts();
    const settled = show.revealEnd + 1;
    show.play({ from: Math.max(show.time, settled), still: calm });
    if (!calm) show.burst(show.width / 2, show.height * 0.45);
  }));
  new IntersectionObserver(([entry]) => {
    if (calm) return;
    if (entry.isIntersecting && !show.running) show.play({ from: show.time });
    if (!entry.isIntersecting) show.stop();
  }).observe(hero);

  const looks = {
    night: { bg: "#0c0a14", dot: "#ffffff", accent: "#ff5f9b", shape: "letters", letters: "MAYA", floaters: "hearts", detail: 95 },
    bricks: { bg: "#ffd23f", dot: "#c2185b", accent: "#5b1fb5", shape: "brick", detail: 90, floaters: "none" },
    waves: { bg: "#e3efff", dot: "#1b3fa8", accent: "#ff5a36", shape: "line", detail: 90, floaters: "petals" },
    stitch: { bg: "#fffaf3", dot: "#9c1c3c", accent: "#c9974b", shape: "stitch", detail: 90, floaters: "none" },
    emoji: { bg: "#331039", dot: "#ffdcc8", accent: "#ff7d4d", shape: "emoji", emoji: "\u2b50\ud83c\udf88\ud83c\udf89", detail: 90, floaters: "stars" },
  };
  const captions = { night: "শুভ জন্মদিন", bricks: "Best friends", waves: "Miss you", stitch: "Thank you, Ma", emoji: "Party time" };
  const waiting = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    waiting.unobserve(entry.target);
    const frame = entry.target;
    const name = frame.dataset.look;
    const sampleShow = new window.DotShow(frame.querySelector("canvas"), { scenes: scene(captions[name]), look: { ...base, ...looks[name] } });
    sampleShow.fillBox(frame);
    sampleShow.loadFonts().then(() => sampleShow.play({ still: true }));
    frame.addEventListener("click", () => { if (!calm) sampleShow.play(); });
  }), { rootMargin: "300px" });
  document.querySelectorAll("[data-look]").forEach((frame) => waiting.observe(frame));
})();
