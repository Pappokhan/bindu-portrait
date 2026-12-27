"use strict";

(() => {
  const TYPES = [
    "video/mp4;codecs=avc1.640033,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1.640033,opus",
    "video/mp4;codecs=avc1.42E01E,opus",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm",
  ];

  function download(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  function offscreen(options, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return new window.DotShow(canvas, {
      ...options,
      onEnd: null,
      canSlow: false,
      reserve: options.mark ? () => width * 0.05 : null,
    });
  }

  async function savePicture(options, width, height, qr) {
    const show = offscreen(options, width, height);
    show.render(show.textEnd);
    if (qr) {
      const context = show.canvas.getContext("2d");
      const side = Math.round(width * 0.13);
      const edge = Math.round(width * 0.035);
      context.drawImage(await window.DotShow.loadImage(qr), width - side - edge, height - side - edge, side, side);
    }
    const blob = await new Promise((resolve) => { show.canvas.toBlob(resolve, "image/png"); });
    show.destroy();
    if (!blob) throw new Error(t("The picture could not be made. Choose a smaller size."));
    download(blob, qr ? "bindu-poster.png" : "bindu.png");
  }

  async function saveVideo(options, width, height, { onProgress, signal, voice }) {
    const type = window.MediaRecorder && TYPES.find((name) => MediaRecorder.isTypeSupported(name));
    if (!type || !HTMLCanvasElement.prototype.captureStream) {
      throw new Error(t("This browser cannot make videos. Use a recent Chrome, Edge or Safari."));
    }
    const show = offscreen(options, width, height);
    const { look } = options;
    const sound = look.music || voice ? new window.MusicBox() : null;
    const stream = show.canvas.captureStream(60);
    let speech = null;
    let length = show.duration;
    if (sound) {
      sound.prepare();
      if (voice) {
        try {
          speech = sound.audio.createBufferSource();
          speech.buffer = await sound.audio.decodeAudioData(await (await fetch(voice)).arrayBuffer());
          length = Math.max(length, show.revealEnd + speech.buffer.duration + 1);
        } catch (error) {
          show.destroy();
          sound.audio.close();
          throw new Error(t("The voice message could not be added. Record it again, then save the video."));
        }
      }
      sound.stream().getAudioTracks().forEach((track) => stream.addTrack(track));
    }
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 14000000 });
    const parts = [];
    return new Promise((resolve, reject) => {
      let failure = null;
      let timer;
      const finish = (error) => {
        failure = failure || error || null;
        if (recorder.state !== "inactive") recorder.stop();
      };
      const hidden = () => {
        if (document.hidden) finish(new Error(t("The video stopped because this tab was hidden. Keep it open and try again.")));
      };
      const cancel = () => finish(new Error(t("Video cancelled.")));
      recorder.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
      recorder.onerror = () => finish(new Error(t("The browser could not record the video. Choose a smaller size.")));
      recorder.onstop = () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", hidden);
        signal.removeEventListener("abort", cancel);
        show.destroy();
        if (sound) {
          sound.end();
          setTimeout(() => sound.audio.close(), 800);
        }
        stream.getTracks().forEach((track) => track.stop());
        if (failure) {
          reject(failure);
          return;
        }
        const extension = type.startsWith("video/mp4") ? "mp4" : "webm";
        download(new Blob(parts, { type: type.split(";")[0] }), `bindu.${extension}`);
        resolve(extension);
      };
      document.addEventListener("visibilitychange", hidden);
      signal.addEventListener("abort", cancel);
      show.render(0);
      recorder.start(1000);
      if (look.music) sound.begin(look.tune, speech ? 0.12 : 0.32);
      if (speech) {
        speech.connect(sound.audio.destination);
        speech.connect(sound.recording);
        speech.start(sound.audio.currentTime + show.revealEnd);
      }
      show.play();
      timer = setInterval(() => {
        onProgress(Math.min(1, show.time / length));
        if (show.time >= length) finish();
      }, 100);
      if (signal.aborted) cancel();
    });
  }

  window.Exporter = { savePicture, saveVideo };
})();
