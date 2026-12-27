"use strict";

(async () => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const MAX_SCENES = 5;
  const form = $("#studio");
  const start = JSON.parse($("#start").textContent);
  const token = $('meta[name="csrf-token"]').content;
  const sample = await window.DotShow.loadImage(document.body.dataset.sample);
  const state = {
    look: { ...start.look },
    scenes: [],
    current: 0,
    draft: t("Love you"),
    slug: start.slug || null,
    consent: Boolean(start.slug),
    changed: false,
    voice: start.voice ? { url: start.voice, saved: true } : null,
    voiceRemoved: false,
  };
  const music = new window.MusicBox();
  const stage = $("#stage");
  const note = $("#note");

  const IDEAS = {
    birthday: [t("Happy birthday!"), { bg: "#331039", dot: "#ffdcc8", accent: "#ff7d4d", shape: "star", floaters: "stars", reveal: "swirl", tune: "bright", cover: "candles" }],
    love: [t("Love you"), { bg: "#0c0a14", dot: "#ffffff", accent: "#ff5f9b", shape: "heart", floaters: "hearts", reveal: "scan", tune: "calm", cover: "hold" }],
    eid: ["ঈদ মোবারক", { bg: "#0a1f16", dot: "#fff0c9", accent: "#f2c14e", shape: "spark", floaters: "stars", reveal: "center", tune: "dreamy", cover: "tap" }],
    boishakh: ["শুভ নববর্ষ", { bg: "#fff3e0", dot: "#b3161b", accent: "#e07b00", shape: "flower", floaters: "petals", reveal: "center", tune: "bright", cover: "scratch" }],
    newyear: [t("Happy New Year!"), { bg: "#0b1030", dot: "#f3ecff", accent: "#ffcf4a", shape: "spark", floaters: "stars", reveal: "rain", tune: "bright", cover: "scratch" }],
    mother: [t("Thank you, Ma"), { bg: "#f9e6eb", dot: "#7a1f4b", accent: "#e0457b", shape: "flower", floaters: "petals", reveal: "center", tune: "calm", cover: "tap" }],
    graduate: [t("You did it!"), { bg: "#0b1b33", dot: "#e8f1ff", accent: "#ffc83d", shape: "diamond", floaters: "stars", reveal: "swirl", tune: "bright", cover: "scratch" }],
    friend: [t("Friends forever"), { bg: "#ffd23f", dot: "#3b1fa8", accent: "#c2185b", shape: "brick", floaters: "none", reveal: "rain", tune: "bright", cover: "tap" }],
    wedding: [t("Congratulations to you both"), { bg: "#fffaf3", dot: "#6b3b2a", accent: "#c9974b", shape: "stitch", floaters: "petals", reveal: "center", tune: "dreamy", cover: "tap" }],
    falgun: ["শুভ বসন্ত", { bg: "#ffb703", dot: "#7a1f0d", accent: "#d00000", shape: "flower", floaters: "petals", reveal: "swirl", tune: "bright", cover: "question", question: t("Will you walk with me today?") }],
    father: [t("Thank you, Baba"), { bg: "#0b2239", dot: "#eaf4ff", accent: "#f4a259", shape: "hatch", floaters: "none", reveal: "scan", tune: "calm", cover: "tap" }],
    puja: ["শুভ শারদীয়া", { bg: "#fffaf3", dot: "#b3161b", accent: "#e09f1f", shape: "flower", floaters: "petals", reveal: "center", tune: "dreamy", cover: "tap" }],
    sorry: [t("I am sorry"), { bg: "#e3efff", dot: "#1b3fa8", accent: "#ff5a36", shape: "line", floaters: "petals", reveal: "write", tune: "dreamy", cover: "puzzle" }],
    missyou: [t("Miss you"), { bg: "#06202b", dot: "#e8fbff", accent: "#2fd0e0", shape: "letters", letters: "MISS YOU", floaters: "snow", reveal: "write", tune: "dreamy", cover: "tap" }],
  };

  const imageOf = (scene) => (state.look.cutout && scene.cutout) || scene.full;
  const options = () => ({
    scenes: state.scenes.length
      ? state.scenes.map((scene) => ({ image: imageOf(scene), message: scene.message.trim() }))
      : [{ image: sample, message: state.draft.trim() }],
    look: { ...state.look },
    sender: form.sender.value.trim(),
  });

  form.recipient.value = start.recipient ?? "";
  form.sender.value = start.sender ?? "";
  form.passcode_hint.value = start.passcode_hint ?? "";
  form.message.value = state.draft;

  const show = new window.DotShow($("#stage canvas"), options());
  show.fillBox(stage);
  show.followPointer();
  const play = () => show.play({ still: window.DotShow.calm() });
  show.loadFonts().then(play);

  function say(message, kind = "info") {
    note.textContent = message;
    note.dataset.kind = kind;
    note.hidden = !message;
  }

  async function call(url, method, data) {
    const isForm = data instanceof FormData;
    const headers = { "X-CSRFToken": token };
    if (data && !isForm) headers["Content-Type"] = "application/json";
    let response;
    try {
      response = await fetch(url, { method, headers, body: isForm || !data ? data : JSON.stringify(data) });
    } catch (error) {
      throw new Error(t("No connection. Check your internet and try again."));
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || t("Something went wrong. Try again."));
    return result;
  }

  let refreshTimer;
  let wanted = {};
  function refresh({ replay = false, fonts = false } = {}) {
    state.changed = true;
    wanted = { replay: wanted.replay || replay, fonts: wanted.fonts || fonts };
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      const task = wanted;
      wanted = {};
      const watching = show.time > show.revealEnd;
      Object.assign(show.options, options());
      if (task.fonts) await show.loadFonts(); else show.build();
      const hold = state.current;
      if (task.replay && !window.DotShow.calm()) show.play({ hold });
      else if (watching || window.DotShow.calm()) {
        show.play({ from: Math.max(show.revealEnd + 9, show.time), hold });
      }
    }, 70);
  }

  function showLook() {
    $$("[data-choice]").forEach((input) => { input.checked = state.look[input.name] === input.value; });
    $$("[data-switch]").forEach((input) => { input.checked = state.look[input.name]; });
    $$("[data-range]").forEach((input) => {
      input.value = state.look[input.name];
      input.nextElementSibling.textContent = input.value;
    });
    $$("[data-color], [data-text]").forEach((input) => {
      if (document.activeElement !== input) input.value = state.look[input.name];
    });
    $$("[data-theme]").forEach((button) => {
      const [bg, dot, accent] = button.dataset.theme.split(" ");
      button.setAttribute("aria-pressed", String(bg === state.look.bg && dot === state.look.dot && accent === state.look.accent));
      button.style.backgroundColor = bg;
      button.style.setProperty("--dot", dot);
      button.style.setProperty("--accent", accent);
    });
    $("#letters-field").hidden = state.look.shape !== "letters";
    $("#question-field").hidden = state.look.cover !== "question";
    $("#emoji-field").hidden = state.look.shape !== "emoji";
    $("#tunes").hidden = !state.look.music;
  }
  showLook();

  const pad = $("#ink");
  const pen = pad.getContext("2d");
  let stroke = null;
  function drawPad() {
    pen.clearRect(0, 0, pad.width, pad.height);
    pen.strokeStyle = "#2b1650";
    pen.lineWidth = 9;
    pen.lineCap = "round";
    pen.lineJoin = "round";
    [...state.look.ink, ...(stroke ? [stroke] : [])].forEach((points) => {
      pen.beginPath();
      pen.moveTo(points[0] * 0.9, points[1] * 0.3);
      for (let i = 2; i < points.length; i += 2) pen.lineTo(points[i] * 0.9, points[i + 1] * 0.3);
      if (points.length === 2) pen.lineTo(points[0] * 0.9 + 0.1, points[1] * 0.3);
      pen.stroke();
    });
    $("#ink-undo").disabled = !state.look.ink.length;
    $("#ink-clear").disabled = !state.look.ink.length;
  }
  const inkPoint = (event) => {
    const box = pad.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height]
      .map((value) => Math.round(Math.min(1, Math.max(0, value)) * 1000));
  };
  pad.addEventListener("pointerdown", (event) => {
    pad.setPointerCapture(event.pointerId);
    stroke = inkPoint(event);
    drawPad();
  });
  pad.addEventListener("pointermove", (event) => {
    if (!stroke) return;
    const [x, y] = inkPoint(event);
    const [oldX, oldY] = stroke.slice(-2);
    const used = state.look.ink.reduce((sum, item) => sum + item.length / 2, 0) + stroke.length / 2;
    if (Math.hypot(x - oldX, (y - oldY) / 3) < 7 || used >= 1490) return;
    stroke.push(x, y);
    drawPad();
  });
  ["pointerup", "pointercancel"].forEach((name) => pad.addEventListener(name, () => {
    if (!stroke) return;
    if (stroke.length === 2) stroke.push(Math.min(1000, stroke[0] + 3), stroke[1]);
    state.look.ink = [...state.look.ink, stroke];
    stroke = null;
    drawPad();
    refresh();
  }));
  $("#ink-undo").addEventListener("click", () => {
    state.look.ink = state.look.ink.slice(0, -1);
    drawPad();
    refresh();
  });
  $("#ink-clear").addEventListener("click", () => {
    state.look.ink = [];
    drawPad();
    refresh();
  });
  drawPad();
  const today = new Date();
  form.since.max = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  function setMusic() {
    if (state.look.music) music.begin(state.look.tune); else music.end();
  }

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", (event) => {
    const input = event.target;
    if (input.type === "file") return;
    if (input.matches("[data-range]")) {
      state.look[input.name] = Number(input.value);
      input.nextElementSibling.textContent = input.value;
      refresh({ replay: input.name === "seconds" });
    } else if (input.matches("[data-choice]")) {
      state.look[input.name] = input.value;
      showLook();
      if (input.name === "tune") setMusic();
      if (input.name === "shape" && input.value === "letters") show.glyphKey = null;
      if (input.name === "cover") state.changed = true;
      else refresh({ replay: input.name === "reveal", fonts: ["font", "shape"].includes(input.name) });
    } else if (input.matches("[data-switch]")) {
      state.look[input.name] = input.checked;
      showLook();
      if (input.name === "music") setMusic();
      refresh();
    } else if (input.matches("[data-color]")) {
      state.look[input.name] = input.value;
      showLook();
      refresh();
    } else if (input.matches("[data-text]")) {
      state.look[input.name] = input.value;
      if (["question", "since", "prize"].includes(input.name)) state.changed = true;
      else refresh({ fonts: true });
    } else if (input.name === "message") {
      if (state.scenes.length) state.scenes[state.current].message = input.value;
      else state.draft = input.value;
      refresh({ fonts: true });
    } else if (input.name === "sender") {
      refresh({ fonts: true });
    } else {
      if (input.name === "consent") {
        state.consent = input.checked;
        if (input.checked) say("");
      }
      state.changed = true;
    }
  });
  $$("[data-theme]").forEach((button) => button.addEventListener("click", () => {
    [state.look.bg, state.look.dot, state.look.accent] = button.dataset.theme.split(" ");
    showLook();
    refresh();
  }));

  function useIdea(name) {
    const [message, look] = IDEAS[name];
    const known = [...Object.values(IDEAS).map(([text]) => text), t("Love you")];
    Object.assign(state.look, { colors: "mono" }, look);
    const now = state.scenes.length ? state.scenes[state.current].message : state.draft;
    if (!now.trim() || known.includes(now)) {
      if (state.scenes.length) state.scenes[state.current].message = message;
      else state.draft = message;
      form.message.value = message;
    }
    showLook();
    refresh({ replay: true, fonts: true });
  }
  $$("[data-idea]").forEach((button) => button.addEventListener("click", () => {
    useIdea(button.dataset.idea);
    setMusic();
  }));
  $("#consent-row").hidden = Boolean(start.slug);
  if (start.idea) useIdea(start.idea);
  if (start.style_of) say(t("The design is ready. Add your own photo and words."));
  $("#surprise").addEventListener("click", () => {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    ["shape", "reveal", "floaters"].forEach((name) => {
      const values = $$(`[data-choice][name=${name}]`).map((input) => input.value);
      state.look[name] = pick(values.filter((value) => value !== state.look[name]));
    });
    [state.look.bg, state.look.dot, state.look.accent] = pick($$("[data-theme]")).dataset.theme.split(" ");
    state.look.colors = Math.random() < 0.3 ? "photo" : "mono";
    showLook();
    refresh({ replay: true, fonts: true });
  });

  const tabs = $$('[role="tab"]');
  function openTab(tab, focus = false) {
    tabs.forEach((item) => {
      const active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      $(`#${item.getAttribute("aria-controls")}`).hidden = !active;
    });
    tab.scrollIntoView({ inline: "center", block: "nearest" });
    if (focus) tab.focus();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => openTab(tab));
    tab.addEventListener("keydown", (event) => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (move) openTab(tabs[(i + move + tabs.length) % tabs.length], true);
    });
  });

  function selectScene(index) {
    state.current = Math.max(0, Math.min(index, state.scenes.length - 1));
    const scene = state.scenes[state.current];
    form.message.value = scene ? scene.message : state.draft;
    $("#message-label").textContent = state.scenes.length > 1 ? t("Message under photo {n}", { n: state.current + 1 }) : t("Message under the portrait");
    drawScenes();
  }

  function drawScenes() {
    const list = $("#scenes");
    list.hidden = !state.scenes.length;
    list.replaceChildren(...state.scenes.map((scene, i) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", t("Edit photo {n}", { n: i + 1 }));
      button.setAttribute("aria-pressed", String(i === state.current));
      const picture = document.createElement("img");
      picture.src = imageOf(scene).src;
      picture.alt = "";
      button.append(picture);
      button.addEventListener("click", () => {
        selectScene(i);
        show.play({ from: show.revealEnd + 0.4, hold: i });
      });
      item.append(button);
      return item;
    }));
    const many = state.scenes.length > 1;
    $("#scene-tools").hidden = !state.scenes.length;
    $("#move-left").hidden = !many;
    $("#move-right").hidden = !many;
    $("#move-left").disabled = state.current === 0;
    $("#move-right").disabled = state.current === state.scenes.length - 1;
    $("#drop-title").textContent = state.scenes.length ? t("Add another photo") : t("Choose a photo");
    $("#drop-hint").textContent = state.scenes.length
      ? t("The portrait turns from one photo into the next. Up to 5 photos.")
      : (window.matchMedia("(pointer: coarse)").matches
        ? t("JPG, PNG or WebP, up to 15 MB. A bright, close photo of one person works best.")
        : t("You can also drop or paste one here. JPG, PNG or WebP, up to 15 MB. A bright, close photo of one person works best."));
    $("#drop").hidden = state.scenes.length >= MAX_SCENES;
  }

  function move(by) {
    const to = state.current + by;
    const [scene] = state.scenes.splice(state.current, 1);
    state.scenes.splice(to, 0, scene);
    selectScene(to);
    refresh();
  }
  $("#move-left").addEventListener("click", () => move(-1));
  $("#move-right").addEventListener("click", () => move(1));
  $("#remove-scene").addEventListener("click", () => {
    const [scene] = state.scenes.splice(state.current, 1);
    scene.gone = true;
    selectScene(state.current);
    refresh();
  });

  async function addScene(photo, message) {
    const scene = { id: photo.id, message, full: await window.DotShow.loadImage(photo.full_url), cutout: null };
    state.scenes.push(scene);
    return scene;
  }

  async function followCutout(scene, photo) {
    let latest = photo;
    let waited = 0;
    while (latest.cutout === "pending" && !scene.gone) {
      say(waited < 25 ? t("Removing the background. You can keep editing.")
        : t("Still removing the background. The first photo takes longer because the server sets up its tools."));
      await new Promise((resolve) => setTimeout(resolve, 1500));
      waited += 1.5;
      try {
        latest = await call(`/api/photos/${photo.id}`, "GET");
      } catch (error) {
        if (waited > 600) break;
      }
    }
    if (scene.gone) {
      say("");
      return;
    }
    if (latest.cutout === "ready") {
      scene.cutout = await window.DotShow.loadImage(latest.cutout_url);
      say("");
      drawScenes();
      if (state.look.cutout) refresh({ replay: scene === state.scenes[state.current] });
    } else if (state.look.cutout) {
      say(t("The background could not be removed, so the whole photo is used. A photo with one clear person works best."), "error");
    }
  }

  let uploads = Promise.resolve();
  function upload(files) {
    const chosen = Array.from(files);
    uploads = uploads.then(() => uploadAll(chosen)).catch((error) => say(error.message, "error"));
  }

  async function uploadAll(files) {
    const list = files.filter((file) => file.type.startsWith("image/") || /\.hei[cf]$/i.test(file.name));
    if (!list.length) return;
    const room = MAX_SCENES - state.scenes.length;
    form.classList.add("busy");
    let problem = list.length > room ? t("A gift can hold 5 photos. The extra ones were not added.") : "";
    for (const original of list.slice(0, room)) {
      const file = await window.shrinkPhoto(original);
      if (file.size > 15 * 1024 * 1024) {
        problem = t("A photo over 15 MB was not added. Choose a smaller one.");
        continue;
      }
      const data = new FormData();
      data.append("photo", file, "photo");
      say(t("Uploading your photo."));
      try {
        const photo = await call("/api/photos", "POST", data);
        const scene = await addScene(photo, state.scenes.length ? "" : state.draft);
        selectScene(state.scenes.length - 1);
        say("");
        refresh({ replay: true });
        followCutout(scene, photo).catch((error) => say(error.message, "error"));
      } catch (error) {
        problem = error.message;
      }
    }
    if (problem) say(problem, "error");
    form.classList.remove("busy");
    $("#photo").value = "";
  }

  $("#photo").addEventListener("change", (event) => upload(event.target.files));
  document.addEventListener("dragover", (event) => event.preventDefault());
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    upload(event.dataTransfer.files);
  });
  document.addEventListener("paste", (event) => upload(event.clipboardData.files));

  const recordButton = $("#record");
  const voiceNote = $("#voice-note");
  let recording = null;
  function drawVoice() {
    $("#voice-player").hidden = !state.voice;
    $("#voice-remove").hidden = !state.voice;
    if (state.voice) $("#voice-player").src = state.voice.url;
    recordButton.textContent = state.voice ? t("Record again") : t("Record");
  }
  drawVoice();
  recordButton.addEventListener("click", async () => {
    if (recording) {
      recording.stop();
      return;
    }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      voiceNote.textContent = t("This browser cannot record here. Use Chrome, Edge or Safari on an https address.");
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      voiceNote.textContent = t("The microphone is blocked. Allow it in the browser's site settings, then try again.");
      return;
    }
    music.end();
    const wantedType = ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg"].find((name) => MediaRecorder.isTypeSupported(name));
    recording = new MediaRecorder(stream, { mimeType: wantedType, audioBitsPerSecond: 96000 });
    const recorder = recording;
    const parts = [];
    let seconds = 0;
    const timer = setInterval(() => {
      seconds += 1;
      voiceNote.textContent = t("Recording, {n} seconds left.", { n: 60 - seconds });
      if (seconds >= 60 && recording) recording.stop();
    }, 1000);
    recording.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
    recording.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((track) => track.stop());
      recording = null;
      const blob = new Blob(parts, { type: recorder.mimeType.split(";")[0] });
      if (blob.size) {
        state.voice = { url: URL.createObjectURL(blob), blob };
        state.changed = true;
        voiceNote.textContent = t("Recorded. It plays when the portrait is complete.");
      }
      drawVoice();
      setMusic();
    };
    recording.start();
    recordButton.textContent = t("Stop");
    voiceNote.textContent = t("Recording, {n} seconds left.", { n: 60 });
  });
  $("#voice-remove").addEventListener("click", () => {
    state.voice = null;
    state.voiceRemoved = true;
    state.changed = true;
    voiceNote.textContent = "";
    $("#voice-player").removeAttribute("src");
    drawVoice();
  });

  const toLocal = (iso) => {
    const date = new Date(iso);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  if (start.opens_at) form.opens_at.value = toLocal(start.opens_at);
  if (start.slug) {
    const never = form.expires.querySelector('option[value=""]');
    const keep = document.createElement("option");
    keep.value = "keep";
    keep.textContent = start.expires_at
      ? t("Until {date}", { date: new Date(start.expires_at).toLocaleDateString(window.pageLanguage, { dateStyle: "medium" }) })
      : t("Until I delete it");
    if (!start.expires_at) never.remove();
    form.expires.prepend(keep);
    form.expires.value = "keep";
    if (start.has_passcode) {
      form.passcode.placeholder = t("Leave empty to keep the current one");
      $("#drop-passcode").hidden = false;
    }
    try {
      for (const { photo, message } of start.scenes) {
        const scene = await addScene(photo, message);
        if (photo.cutout === "ready") scene.cutout = await window.DotShow.loadImage(photo.cutout_url);
        else if (photo.cutout === "pending") followCutout(scene, photo).catch((error) => say(error.message, "error"));
      }
      selectScene(0);
      Object.assign(show.options, options());
      await show.loadFonts();
      play();
    } catch (error) {
      say(error.message, "error");
    }
  } else {
    drawScenes();
  }

  if (start.ready) {
    addScene(start.ready, state.draft).then((scene) => {
      selectScene(0);
      refresh({ replay: true });
      return followCutout(scene, start.ready);
    }).catch((error) => say(error.message, "error"));
  }

  $("#save").addEventListener("click", async (event) => {
    if (!state.scenes.length) {
      openTab(tabs[0]);
      say(t("Add a photo first, then save."), "error");
      return;
    }
    if (!state.consent) {
      openTab(tabs[0]);
      $("#consent-row").scrollIntoView({ block: "end" });
      form.consent.focus({ preventScroll: true });
      say(t("Tick the box about using these photos, then save."), "error");
      return;
    }
    if (recording) recording.stop();
    const data = {
      consent: true,
      style_of: start.style_of,
      scenes: state.scenes.map((scene) => ({ photo_id: scene.id, message: scene.message })),
      look: state.look,
      recipient: form.recipient.value,
      sender: form.sender.value,
      passcode_hint: form.passcode_hint.value,
      opens_at: form.opens_at.value ? new Date(form.opens_at.value).toISOString() : null,
    };
    if (form.expires.value !== "keep") data.expires_days = form.expires.value ? Number(form.expires.value) : null;
    if (form.passcode.value) data.passcode = form.passcode.value;
    else if (!state.slug || form.no_passcode.checked) data.passcode = "";
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = state.slug
        ? await call(`/api/gifts/${state.slug}`, "PUT", data)
        : await call("/api/gifts", "POST", data);
      state.slug = result.slug;
      history.replaceState(null, "", `/create?edit=${result.slug}`);
      button.textContent = t("Save changes");
      if (state.voice && state.voice.blob && !state.voice.saved) {
        const sound = new FormData();
        sound.append("voice", state.voice.blob, "voice");
        await call(`/api/gifts/${state.slug}/voice`, "POST", sound);
        state.voice.saved = true;
      } else if (!state.voice && state.voiceRemoved) {
        await call(`/api/gifts/${state.slug}/voice`, "DELETE");
        state.voiceRemoved = false;
      }
      state.changed = false;
      say("");
      window.openShare(result.slug, result.url);
    } catch (error) {
      say(error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  $("#replay").addEventListener("click", play);
  const box = $("#export");
  const progress = $("#progress");
  const exportNote = $("#export-note");
  const size = () => box.querySelector("input[name=size]:checked").value;
  const mark = () => {
    if (!$("#mark").checked) return "";
    const local = /^(localhost|127\.|192\.168\.|10\.)/.test(window.location.hostname);
    return local ? "Made with Bindu" : `Made with Bindu, ${window.location.host}`;
  };
  let stopper = null;
  const isPoster = () => size() === "2400x3600";
  function showExport() {
    $("#make-video").hidden = isPoster();
    exportNote.textContent = isPoster()
      ? (state.slug ? t("The poster includes a QR code that opens the moving portrait.") : t("Save the gift first to get a QR code on the poster."))
      : "";
  }
  $("#open-export").addEventListener("click", () => {
    showExport();
    box.showModal();
  });
  box.querySelectorAll("input[name=size]").forEach((input) => input.addEventListener("change", showExport));
  async function run(work) {
    const [width, height] = size().split("x").map(Number);
    const buttons = $$("#export [data-make], #export input");
    buttons.forEach((button) => { button.disabled = true; });
    exportNote.textContent = "";
    show.stop();
    try {
      await show.loadFonts();
      await work(width, height);
    } catch (error) {
      exportNote.textContent = error.message;
    } finally {
      buttons.forEach((button) => { button.disabled = false; });
      progress.hidden = true;
      stopper = null;
      play();
    }
  }
  $("#make-picture").addEventListener("click", () => run(async (width, height) => {
    const picture = { ...options(), mark: mark() };
    picture.scenes = [picture.scenes[Math.min(state.current, picture.scenes.length - 1)]];
    await window.Exporter.savePicture(picture, width, height, isPoster() && state.slug ? `/g/${state.slug}/qr.svg` : null);
    exportNote.textContent = t("Picture saved to your downloads.");
  }));
  $("#make-video").addEventListener("click", () => run(async (width, height) => {
    music.end();
    stopper = new AbortController();
    progress.hidden = false;
    exportNote.textContent = t("Recording. Keep this tab open until it finishes.");
    const type = await window.Exporter.saveVideo({ ...options(), mark: mark() }, width, height, {
      signal: stopper.signal,
      voice: state.voice && state.voice.url,
      onProgress: (value) => { progress.value = value; },
    });
    exportNote.textContent = t("Video saved to your downloads as {type}.", { type: type.toUpperCase() });
  }));
  box.addEventListener("close", () => { if (stopper) stopper.abort(); });

  document.addEventListener("visibilitychange", () => { if (document.hidden) music.end(); });
  window.addEventListener("beforeunload", (event) => {
    if (state.changed && state.scenes.length) event.preventDefault();
  });
})();
