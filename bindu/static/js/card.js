"use strict";

(async () => {
  const frame = document.querySelector("#card");
  let photo = frame.dataset.photo;
  const look = {
    shape: frame.dataset.shape, reveal: "swirl", floaters: "none", colors: "mono", font: "baloo", detail: 120, seconds: 4,
    brightness: 0, contrast: 0, shimmer: true, beat: true, depth: true, letters: "BINDU", emoji: "\u2764\ufe0f\ud83c\udf38\u2b50",
    ink: [], secret: "",
  };
  [look.bg, look.dot, look.accent] = frame.dataset.colors.split(" ");
  const show = new window.DotShow(frame.querySelector("canvas"), {
    scenes: [{ image: await window.DotShow.loadImage(photo), message: "" }], look, canSlow: true,
  });
  show.fillBox(frame);
  show.followPointer();
  await show.loadFonts();
  const play = (from = 0) => show.play({ from, still: window.DotShow.calm() });
  play();

  document.addEventListener("card-change", async (event) => {
    const change = event.detail;
    if (change.shape) look.shape = change.shape;
    if (change.colors) [look.bg, look.dot, look.accent] = change.colors.split(" ");
    if (change.photo) photo = change.photo;
    let image;
    try {
      image = await window.DotShow.loadImage(photo);
    } catch (error) {
      return;
    }
    show.update({ look: { ...look }, scenes: [{ image, message: "" }] });
    await show.loadFonts();
    play(show.revealEnd + 1);
  });
})();
