"use strict";

(() => {
  const $ = (selector) => document.querySelector(selector);
  const glass = $("#glass");
  const problem = $("#mirror-error");
  const note = $("#mirror-note");
  const video = document.createElement("video");
  video.playsInline = true;
  video.muted = true;
  const look = {
    bg: "#0c0a14", dot: "#ffffff", accent: "#ff5f9b", shape: "heart", reveal: "scan", floaters: "none", colors: "mono",
    font: "baloo", detail: 125, seconds: 3, brightness: 0, contrast: 0, shimmer: false, beat: false, depth: false,
    letters: "", emoji: "\u2764\ufe0f\ud83c\udf38\u2b50", ink: [], secret: "",
  };
  let show = null;
  let facing = "user";
  let stream = null;

  async function openCamera() {
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 } },
    });
    video.srcObject = stream;
    await video.play();
  }

  function start() {
    const blank = document.createElement("canvas");
    blank.width = 40;
    blank.height = 40;
    const paint = blank.getContext("2d");
    paint.fillStyle = "#808080";
    paint.fillRect(0, 0, 40, 40);
    show = new window.DotShow(glass.querySelector("canvas"), { scenes: [{ image: blank, message: "" }], look, canSlow: true });
    if (!show.gl) {
      show.destroy();
      throw new Error(t("This browser cannot draw the live mirror. Use a recent Chrome, Edge or Safari."));
    }
    show.fillBox(glass);
    show.followPointer();
    show.startLive(video, facing === "user");
    show.play({ from: show.textEnd + 1 });
  }

  const refresh = () => {
    show.update({ look: { ...look } });
    show.live.flipped = facing === "user";
  };

  $("#begin").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    problem.hidden = true;
    if (!navigator.mediaDevices) {
      problem.textContent = t("The camera needs an https address. Open the site with https and try again.");
      problem.hidden = false;
      return;
    }
    button.disabled = true;
    try {
      await openCamera();
      start();
      $("#invite").hidden = true;
      $("#tools").hidden = false;
    } catch (error) {
      problem.textContent = error.name === "NotAllowedError" ? t("The camera is blocked. Allow it in the browser's site settings, then try again.")
        : error.name ? (error.name === "Error" ? error.message : t("No camera could be opened. Close other apps that use it, then try again.")) : "";
      problem.hidden = false;
      button.disabled = false;
      if (stream) stream.getTracks().forEach((track) => track.stop());
    }
  });
  document.querySelectorAll("[name=shape]").forEach((input) => input.addEventListener("change", () => {
    look.shape = input.value;
    refresh();
  }));
  const themes = Array.from(document.querySelectorAll("[data-theme]"));
  themes.forEach((button) => button.addEventListener("click", () => {
    [look.bg, look.dot, look.accent] = button.dataset.theme.split(" ");
    themes.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    refresh();
  }));
  $("#natural").addEventListener("click", (event) => {
    look.colors = look.colors === "photo" ? "mono" : "photo";
    event.currentTarget.setAttribute("aria-pressed", String(look.colors === "photo"));
    refresh();
  });
  $("#flip").addEventListener("click", async () => {
    facing = facing === "user" ? "environment" : "user";
    try {
      await openCamera();
      refresh();
    } catch (error) {
      facing = facing === "user" ? "environment" : "user";
      await openCamera().catch(() => {});
      note.textContent = t("This device has only one camera.");
    }
  });
  $("#snap").addEventListener("click", () => {
    show.canvas.toBlob((blob) => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "bindu-mirror.png";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      note.textContent = t("Picture saved to your downloads.");
    }, "image/png");
  });
  $("#use").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const picture = document.createElement("canvas");
    picture.width = video.videoWidth;
    picture.height = video.videoHeight;
    const paint = picture.getContext("2d");
    if (facing === "user") paint.setTransform(-1, 0, 0, 1, picture.width, 0);
    paint.drawImage(video, 0, 0);
    button.disabled = true;
    note.textContent = t("Uploading your photo.");
    try {
      const blob = await new Promise((resolve) => { picture.toBlob(resolve, "image/jpeg", 0.92); });
      const data = new FormData();
      data.append("photo", blob, "photo.jpg");
      const response = await fetch("/api/photos", {
        method: "POST",
        headers: { "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content },
        body: data,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      window.location.href = `/create?photo=${result.id}&element=${look.shape}`;
    } catch (error) {
      note.textContent = error instanceof TypeError ? t("No connection. Check your internet and try again.") : error.message;
      button.disabled = false;
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!show) return;
    if (document.hidden) {
      show.stop();
      stream.getTracks().forEach((track) => track.stop());
    } else {
      openCamera().then(() => show.play({ from: show.textEnd + 1 })).catch(() => { note.textContent = t("The camera stopped. Reload the page."); });
    }
  });
})();
