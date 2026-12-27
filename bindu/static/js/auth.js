"use strict";

(async () => {
  const frame = document.querySelector("[data-auth]");
  if (!window.matchMedia("(min-width: 901px)").matches) return;
  const image = await window.DotShow.loadImage(document.body.dataset.sample);
  const show = new window.DotShow(frame.querySelector("canvas"), {
    scenes: [{ image, message: "" }],
    look: {
      bg: "#2b1650", dot: "#ffd9e4", accent: "#ff3d6e", shape: "heart", reveal: "center", floaters: "hearts",
      colors: "mono", font: "baloo", detail: 62, seconds: 4, brightness: 0, contrast: 0, shimmer: true, beat: true,
    },
  });
  show.fillBox(frame);
  show.followPointer();
  show.play({ still: window.DotShow.calm() });
})();
