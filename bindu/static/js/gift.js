"use strict";

(async () => {
  const $ = (selector) => document.querySelector(selector);
  const data = JSON.parse($("#gift-data").textContent);
  const stage = $("#stage");
  const cover = $("#cover");
  const controls = $("#controls");
  const sound = $("#sound");
  const replyBox = $("#reply");
  const music = new window.MusicBox();
  const load = async ({ photo, message }) => ({ image: await window.DotShow.loadImage(photo), message });
  const scenes = [];
  let complete = data.scenes.length === 1;
  try {
    scenes.push(await load(data.scenes[0]));
  } catch (error) {
    $("#cover-note").textContent = error.message;
    return;
  }
  document.body.style.backgroundColor = data.look.bg;
  controls.style.color = data.look.dot;
  let room = 0;
  const show = new window.DotShow(stage.querySelector("canvas"), {
    scenes, look: data.look, sender: data.sender, canSlow: true, onEnd: () => { if (complete) offerNext(); },
    reserve: () => {
      room = controls.offsetHeight || room;
      return (room + 16) * (stage.querySelector("canvas").width / stage.clientWidth);
    },
  });
  await show.loadFonts();
  show.fillBox(stage);
  show.followPointer();
  const play = () => show.play({ still: window.DotShow.calm() });
  const loadRest = async () => {
    for (const item of data.scenes.slice(1)) {
      try {
        const scene = await load(item);
        const talking = show.running && show.time >= show.textEnd;
        const time = show.time;
        show.options.scenes = [...show.options.scenes, scene];
        show.build();
        if (talking) show.play({ from: Math.min(time, show.scenes[show.scenes.length - 2].textDone + 1), hold: show.hold });
      } catch (error) {
        console.warn(error.message);
      }
    }
    complete = true;
    if (!show.running && !cover.hidden) return;
    if (window.DotShow.calm() && cover.hidden) play();
  };

  const after = $("#after");
  let offered = false;
  let suggested = false;
  let partying = false;
  let stopBreath = null;
  function offerNext() {
    if (offered) return;
    offered = true;
    const tip = $("#tip");
    if (tip) {
      tip.hidden = false;
      setTimeout(() => { tip.hidden = true; }, 9000);
    }
    const suggest = () => {
      if (!after || suggested) return;
      const busy = document.querySelector("dialog[open]") || !$("#game").hidden || partying || show.fallStart !== null || stopBreath;
      if (busy) setTimeout(suggest, 2500);
      else after.hidden = false;
    };
    setTimeout(suggest, data.look.secret ? 9500 : 2600);
  }
  if (after) {
    $("#after-close").addEventListener("click", () => { after.hidden = true; });
    $("#after-reply").addEventListener("click", () => {
      after.hidden = true;
      suggested = true;
      replyBox.showModal();
    });
  }
  const wishes = $("#wishes");
  if (wishes) $("#open-wishes").addEventListener("click", () => wishes.showModal());

  const voice = data.voice ? new Audio(data.voice) : null;
  const voiceButton = $("#voice");
  let voiceTimer;
  if (voice) {
    voice.preload = "auto";
    voice.addEventListener("play", () => {
      music.volume(0.08);
      voiceButton.textContent = t("Stop voice");
    });
    ["pause", "ended"].forEach((name) => voice.addEventListener(name, () => {
      music.volume(0.32);
      voiceButton.textContent = t("Play voice");
    }));
    voiceButton.addEventListener("click", () => {
      clearTimeout(voiceTimer);
      if (voice.paused) {
        voice.currentTime = 0;
        voice.play().catch(() => {});
      } else voice.pause();
    });
  }
  function readyVoice() {
    if (!voice) return;
    voice.muted = true;
    voice.play().then(() => {
      voice.pause();
      voice.currentTime = 0;
      voice.muted = false;
    }).catch(() => { voice.muted = false; });
  }
  function planVoice(from = 0) {
    if (!voice) return;
    clearTimeout(voiceTimer);
    voice.pause();
    const wait = window.DotShow.calm() ? 0.5 : Math.max(0.5, show.revealEnd - from);
    voiceTimer = setTimeout(() => {
      voice.currentTime = 0;
      voice.play().catch(() => {});
    }, wait * 1000);
  }

  const fun = $("#fun");
  const notice = $("#notice");
  let noticeTimer;
  function announce(message, seconds = 4) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.hidden = !message;
    if (message) noticeTimer = setTimeout(() => { notice.hidden = true; }, seconds * 1000);
  }
  document.querySelectorAll("#open-fun, #after-fun").forEach((button) => button.addEventListener("click", () => {
    if (after) after.hidden = true;
    fun.showModal();
  }));
  let listening = false;
  function endBreath() {
    if (stopBreath) stopBreath();
    stopBreath = null;
    show.wind(0);
    music.volume(0.32);
    announce("");
  }
  const ready = () => {
    fun.close();
    if (show.running && show.time < show.revealEnd + 1.5) show.play({ from: show.revealEnd + 1.5 });
  };
  $("#blow").addEventListener("click", async () => {
    ready();
    if (stopBreath || listening) return;
    listening = true;
    try {
      const opened = performance.now();
      let last = opened;
      stopBreath = await window.listenForBreath((level) => {
        show.wind(level);
        if (level) last = performance.now();
        if (performance.now() - last > 12000 || performance.now() - opened > 20000) endBreath();
      });
      music.volume(0.06);
      announce(t("Blow on your screen now"), 12);
    } catch (error) {
      show.puff();
    } finally {
      listening = false;
    }
  });
  $("#drop").addEventListener("click", () => {
    ready();
    setTimeout(() => dropAll(), 200);
  });
  function dropAll() {
    show.drop();
    if (show.fallStart === null) return;
    controls.classList.add("away");
    setTimeout(() => controls.classList.remove("away"), 3800);
  }
  let quiet = false;
  function setParty(on) {
    if (on) quiet = !music.playing;
    partying = on;
    show.celebrate(on);
    $("#party-name").textContent = on ? t("Stop the party") : t("Party");
    setSound(on || !quiet);
  }
  $("#party").addEventListener("click", () => {
    ready();
    setParty(!partying);
  });
  if (window.DotShow.calm()) ["#blow", "#drop", "#party"].forEach((name) => $(name).remove());
  const result = $("#result");
  function startGame() {
    window.playHearts($("#game"), [data.look.accent, "#ff3d6e", "#ff7aa0"], (points) => {
      controls.hidden = false;
      if (points === null) return;
      let best = 0;
      try {
        best = Number(window.localStorage.getItem("bindu-best")) || 0;
        if (points > best) window.localStorage.setItem("bindu-best", points);
      } catch (error) {
        best = 0;
      }
      $("#result-title").textContent = t("You caught {n} points", { n: points });
      const prize = $("#result-prize");
      const won = Boolean(data.look.prize) && points >= 15;
      prize.hidden = !won;
      prize.textContent = won ? data.look.prize : "";
      $("#result-note").textContent = won ? t("You opened the prize:")
        : data.look.prize ? t("{n} more points open the prize.", { n: 15 - points })
          : points > best ? t("That is your best so far.") : t("Your best is {n}.", { n: best });
      result.showModal();
      if (won && !window.DotShow.calm()) show.burst(show.width / 2, show.height / 3);
    });
    controls.hidden = true;
  }
  $("#catch").addEventListener("click", () => {
    ready();
    startGame();
  });
  $("#again").addEventListener("click", () => {
    result.close();
    startGame();
  });
  document.querySelectorAll("[data-react]").forEach((button) => button.addEventListener("click", async () => {
    const emoji = button.textContent;
    const group = button.parentElement;
    const place = button.getBoundingClientRect();
    if (!window.DotShow.calm()) {
      for (let i = 0; i < 12; i += 1) {
        const piece = document.createElement("span");
        piece.className = "flying";
        piece.textContent = emoji;
        piece.style.left = `${place.left + place.width / 2 - 16}px`;
        piece.style.top = `${place.top}px`;
        (button.closest("dialog") || document.body).append(piece);
        piece.animate([
          { transform: "translate(0, 0) scale(0.6)", opacity: 1 },
          { transform: `translate(${(Math.random() - 0.5) * 260}px, ${-180 - Math.random() * 320}px) scale(${1 + Math.random()})`, opacity: 0 },
        ], { duration: 1100 + Math.random() * 900, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" }).onfinish = () => piece.remove();
      }
    }
    group.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    try {
      const response = await fetch(`/api/gifts/${data.slug}/reactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content,
        },
        body: JSON.stringify({ kind: button.dataset.react }),
      });
      announce(response.ok ? t("Reaction sent.") : t("Something went wrong. Try again."));
    } catch (error) {
      announce(t("No connection. Try again."));
    }
  }));
  let shaken = 0;
  function followShake() {
    window.addEventListener("devicemotion", (event) => {
      const force = event.accelerationIncludingGravity;
      if (!force || performance.now() - shaken < 5000 || !cover.hidden) return;
      if (Math.hypot(force.x || 0, force.y || 0, force.z || 0) > 27) {
        shaken = performance.now();
        dropAll();
      }
    });
  }
  const together = $("#together");
  if (together) {
    const [year, month, day] = data.look.since.split("-").map(Number);
    const first = new Date(year, month - 1, day).getTime();
    const update = () => {
      const gone = Math.max(0, Math.floor((Date.now() - first) / 1000));
      together.textContent = t("Together for {d} days, {h} hours, {m} minutes, {s} seconds", {
        d: Math.floor(gone / 86400).toLocaleString(window.pageLanguage),
        h: (Math.floor(gone / 3600) % 24).toLocaleString(window.pageLanguage),
        m: (Math.floor(gone / 60) % 60).toLocaleString(window.pageLanguage),
        s: (gone % 60).toLocaleString(window.pageLanguage),
      });
    };
    update();
    setInterval(update, 1000);
  }
  function allowTilt() {
    const motion = window.DeviceOrientationEvent;
    if (window.DotShow.calm()) return;
    const shake = window.DeviceMotionEvent;
    if (shake && typeof shake.requestPermission === "function") {
      shake.requestPermission().then((answer) => { if (answer === "granted") followShake(); }).catch(() => {});
    } else if (shake) followShake();
    if (!data.look.depth || !motion) return;
    if (typeof motion.requestPermission === "function") {
      motion.requestPermission().then((answer) => { if (answer === "granted") show.followTilt(); }).catch(() => {});
    } else show.followTilt();
  }

  function setSound(on) {
    if (on) music.begin(partying ? "bright" : data.look.tune); else music.end();
    sound.textContent = on ? t("Sound off") : t("Sound on");
  }
  function showControls() {
    controls.hidden = false;
    show.build();
  }
  function closeCover() {
    allowTilt();
    cover.classList.add("opened");
    setTimeout(() => { cover.hidden = true; }, 700);
  }
  function begin() {
    closeCover();
    showControls();
    readyVoice();
    setSound(data.look.music);
    play();
    planVoice();
    if (window.DotShow.calm()) offerNext();
  }

  function puzzle() {
    const board = $("#puzzle");
    const skip = $("#skip");
    const side = 3;
    closeCover();
    showControls();
    controls.hidden = true;
    show.hold = 0;
    show.render(show.revealEnd);
    const picture = document.createElement("canvas");
    picture.width = show.width;
    picture.height = show.height;
    picture.getContext("2d", { willReadFrequently: true }).drawImage(show.canvas, 0, 0);
    stage.style.visibility = "hidden";
    const { box } = show.scenes[0];
    const room = [window.innerWidth * 0.92, window.innerHeight * 0.8];
    const fit = Math.min(room[0] / box.width, room[1] / box.height);
    board.style.width = `${box.width * fit}px`;
    board.style.height = `${box.height * fit}px`;
    const order = Array.from({ length: side * side }, (_, i) => i);
    do {
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    } while (order.filter((value, i) => value === i).length > 2);
    const sampler = picture.getContext("2d", { willReadFrequently: true });
    const empty = order.map((_, value) => {
      const pixels = sampler.getImageData(
        Math.max(0, Math.round(box.left + (value % side) * (box.width / side))),
        Math.max(0, Math.round(box.top + Math.floor(value / side) * (box.height / side))),
        Math.max(1, Math.floor(box.width / side)), Math.max(1, Math.floor(box.height / side)),
      ).data;
      const ground = [1, 3, 5].map((i) => parseInt(data.look.bg.slice(i, i + 2), 16));
      let marked = 0;
      let all = 0;
      for (let i = 0; i < pixels.length; i += 4 * 7) {
        all += 1;
        if (Math.abs(pixels[i] - ground[0]) + Math.abs(pixels[i + 1] - ground[1]) + Math.abs(pixels[i + 2] - ground[2]) > 40) marked += 1;
      }
      return marked / all < 0.02;
    });
    const solved = () => order.every((value, i) => value === i || (empty[value] && empty[i]));
    let chosen = null;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      skip.hidden = true;
      readyVoice();
      setSound(data.look.music);
      setTimeout(() => {
        board.remove();
        stage.style.visibility = "";
        controls.hidden = false;
        if (window.DotShow.calm()) {
          play();
          offerNext();
        } else {
          show.play({ from: show.revealEnd });
          show.burst(show.width / 2, show.height / 2);
        }
        planVoice(show.revealEnd);
      }, 450);
    };
    const pieces = order.map((_, place) => {
      const piece = document.createElement("button");
      piece.type = "button";
      const face = document.createElement("canvas");
      face.width = Math.round(box.width / side);
      face.height = Math.round(box.height / side);
      piece.append(face);
      piece.addEventListener("click", () => {
        if (done) return;
        if (chosen === null) {
          chosen = place;
          piece.setAttribute("aria-pressed", "true");
          return;
        }
        [order[chosen], order[place]] = [order[place], order[chosen]];
        const old = chosen;
        chosen = null;
        [old, place].forEach(draw);
        if (solved()) {
          board.classList.add("solved");
          finish();
        }
      });
      board.append(piece);
      return piece;
    });
    function draw(place) {
      const piece = pieces[place];
      const face = piece.firstChild;
      const value = order[place];
      const x = box.left + (value % side) * (box.width / side);
      const y = box.top + Math.floor(value / side) * (box.height / side);
      face.getContext("2d").drawImage(picture, x, y, box.width / side, box.height / side, 0, 0, face.width, face.height);
      piece.setAttribute("aria-pressed", "false");
      piece.setAttribute("aria-label", t("Piece {n}", { n: value + 1 }));
    }
    pieces.forEach((_, place) => draw(place));
    board.hidden = false;
    skip.hidden = false;
    skip.addEventListener("click", finish);
  }

  function ask() {
    const yes = $("#yes");
    const no = $("#no");
    const tip = $("#cover-note");
    const lines = [t("Are you sure?"), t("Really?"), t("Think again"), t("Last chance")];
    let tries = 0;
    let moved = 0;
    yes.disabled = false;
    no.disabled = false;
    yes.addEventListener("click", () => {
      begin();
      if (!window.DotShow.calm()) setTimeout(() => show.burst(show.width / 2, show.height / 2), 500);
    });
    const run = (event) => {
      if (tries >= lines.length || window.DotShow.calm()) return;
      event.preventDefault();
      if (performance.now() - moved < 250) return;
      moved = performance.now();
      tip.textContent = lines[tries];
      tries += 1;
      if (tries >= lines.length) {
        no.style.transform = "";
        no.textContent = t("No thanks");
        return;
      }
      const now = no.getBoundingClientRect();
      const shift = new DOMMatrix(getComputedStyle(no).transform);
      const home = { x: now.left - shift.e, y: now.top - shift.f };
      const x = 12 + Math.random() * (window.innerWidth - now.width - 24);
      const card = cover.querySelector(".card").getBoundingClientRect();
      const below = window.innerHeight - card.bottom > now.height + 24;
      const y = below ? card.bottom + 10 + Math.random() * (window.innerHeight - card.bottom - now.height - 20) : 10 + Math.random() * 60;
      no.style.transform = `translate(${x - home.x}px, ${y - home.y}px)`;
      yes.style.transform = `scale(${1 + tries * 0.07})`;
    };
    no.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") run(event); });
    no.addEventListener("pointerdown", run);
    no.addEventListener("click", () => {
      if (performance.now() - moved < 400) return;
      tip.textContent = t("That is okay. You can still see what they made.");
      no.remove();
      yes.style.transform = "";
      yes.textContent = t("Show me");
    });
  }

  function scratch() {
    const card = $("#scratch");
    const skip = $("#skip");
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    card.width = Math.round(window.innerWidth * ratio);
    card.height = Math.round(window.innerHeight * ratio);
    const paint = card.getContext("2d", { willReadFrequently: true });
    paint.fillStyle = "#c9b6d8";
    paint.fillRect(0, 0, card.width, card.height);
    paint.fillStyle = "#2b1650";
    const gap = 26 * ratio;
    for (let y = gap / 2; y < card.height; y += gap) {
      for (let x = gap / 2; x < card.width; x += gap) {
        paint.globalAlpha = 0.16 + 0.12 * Math.sin(x * 0.01 + y * 0.013);
        paint.beginPath();
        paint.arc(x, y, 5 * ratio, 0, Math.PI * 2);
        paint.fill();
      }
    }
    paint.globalAlpha = 1;
    paint.globalCompositeOperation = "destination-out";
    paint.lineCap = "round";
    paint.lineJoin = "round";
    paint.lineWidth = Math.max(64, Math.min(window.innerWidth, window.innerHeight) * 0.15) * ratio;
    card.hidden = false;
    skip.hidden = false;
    closeCover();
    showControls();
    controls.hidden = true;
    show.hold = 0;
    show.render(show.revealEnd);
    let last = null;
    let moves = 0;
    let done = false;
    const place = (event) => [event.clientX * ratio, event.clientY * ratio];
    const finish = () => {
      if (done) return;
      done = true;
      card.classList.add("gone");
      skip.hidden = true;
      setTimeout(() => card.remove(), 700);
      controls.hidden = false;
      readyVoice();
      setSound(data.look.music);
      if (window.DotShow.calm()) play(); else show.play({ from: show.revealEnd });
      planVoice(show.revealEnd);
      if (window.DotShow.calm()) offerNext();
    };
    const cleared = () => {
      const box = show.scenes[0].box;
      const [x, y, w, h] = [box.left, box.top, box.width, box.height].map((v) => Math.max(1, Math.round((v / show.width) * card.width)));
      const pixels = paint.getImageData(x, y, w, h).data;
      let open = 0;
      let all = 0;
      for (let i = 3; i < pixels.length; i += 4 * 97) {
        all += 1;
        if (pixels[i] < 40) open += 1;
      }
      return open / all;
    };
    card.addEventListener("pointerdown", (event) => {
      card.setPointerCapture(event.pointerId);
      last = place(event);
      paint.beginPath();
      paint.moveTo(...last);
      paint.lineTo(last[0] + 0.1, last[1]);
      paint.stroke();
    });
    card.addEventListener("pointermove", (event) => {
      if (!last) return;
      const next = place(event);
      paint.beginPath();
      paint.moveTo(...last);
      paint.lineTo(...next);
      paint.stroke();
      last = next;
      moves += 1;
    });
    const lift = () => {
      last = null;
      if (moves > 4 && cleared() > 0.55) finish();
    };
    card.addEventListener("pointerup", lift);
    card.addEventListener("pointercancel", lift);
    skip.addEventListener("click", finish);
  }

  const open = $("#open");
  if (open) {
    open.disabled = false;
    open.addEventListener("click", { scratch, puzzle }[data.look.cover] || begin);
  }
  if (data.look.cover === "question") ask();
  loadRest();
  const thumb = $("#thumb");
  if (thumb) {
    const need = 2600;
    let since = 0;
    let frame = 0;
    let pulse = 0;
    const step = () => {
      const share = Math.min(1, (performance.now() - since) / need);
      thumb.style.setProperty("--share", `${share * 360}deg`);
      if (share >= 1) {
        stopHold();
        thumb.disabled = true;
        if (navigator.vibrate) navigator.vibrate([60, 60, 160]);
        begin();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    const stopHold = () => {
      cancelAnimationFrame(frame);
      clearInterval(pulse);
      frame = 0;
      thumb.classList.remove("held");
      if (!thumb.disabled) thumb.style.setProperty("--share", "0deg");
    };
    const hold = () => {
      if (frame || thumb.disabled) return;
      since = performance.now();
      thumb.classList.add("held");
      const throb = () => { if (navigator.vibrate) navigator.vibrate([45, 110, 30]); };
      throb();
      pulse = setInterval(throb, 750);
      frame = requestAnimationFrame(step);
    };
    thumb.disabled = false;
    thumb.addEventListener("pointerdown", (event) => {
      thumb.setPointerCapture(event.pointerId);
      hold();
    });
    ["pointerup", "pointercancel", "blur"].forEach((name) => thumb.addEventListener(name, stopHold));
    thumb.addEventListener("contextmenu", (event) => event.preventDefault());
    thumb.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        hold();
      }
    });
    thumb.addEventListener("keyup", stopHold);
  }
  const breath = $("#breath");
  if (breath) {
    breath.addEventListener("click", async () => {
      breath.disabled = true;
      try {
        let ready = performance.now() + 500;
        const stop = await window.listenForBreath((level) => {
          if (!level || performance.now() < ready) return;
          ready = performance.now() + 260;
          const next = document.querySelector(".candle:not(:disabled)");
          if (next) next.click();
          if (!document.querySelector(".candle:not(:disabled)")) stop();
        });
        breath.textContent = t("Blow on your screen now");
        setTimeout(stop, 30000);
      } catch (error) {
        $("#cover-note").textContent = t("The microphone is blocked. Tap the candles instead.");
        breath.hidden = true;
      }
    });
  }
  const candles = Array.from(document.querySelectorAll(".candle"));
  candles.forEach((candle) => candle.addEventListener("click", () => {
    candle.classList.add("out");
    candle.disabled = true;
    if (candles.every((item) => item.disabled)) {
      readyVoice();
      setTimeout(begin, 700);
    }
  }));
  $("#replay").addEventListener("click", () => {
    if (partying) setParty(false);
    play();
    planVoice();
  });
  sound.addEventListener("click", () => {
    const on = !music.playing;
    if (partying && !on) quiet = true;
    setSound(on);
  });
  const full = document.querySelector("#full");
  if (!document.documentElement.requestFullscreen) full.remove();
  else {
    full.addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    });
  }
  let resume = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resume = music.playing;
      setSound(false);
      if (voice) voice.pause();
      if (stopBreath) endBreath();
    } else if (resume) setSound(true);
  });

  if (replyBox) {
    document.querySelector("#open-reply").addEventListener("click", () => {
      suggested = true;
      after.hidden = true;
      replyBox.showModal();
    });
    const form = replyBox.querySelector("form");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const note = replyBox.querySelector("[role=status]");
      const button = form.querySelector("[type=submit]");
      button.disabled = true;
      try {
        const response = await fetch(`/api/gifts/${data.slug}/replies`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content,
          },
          body: JSON.stringify({ text: form.text.value }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || t("The reply was not sent. Try again."));
        note.textContent = t("Reply sent.");
        form.text.value = "";
      } catch (error) {
        note.textContent = error instanceof TypeError ? t("No connection. Try again.") : error.message;
      } finally {
        button.disabled = false;
      }
    });
  }
})();
