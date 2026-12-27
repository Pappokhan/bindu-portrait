"use strict";

window.listenForBreath = async (onLevel) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const audio = new (window.AudioContext || window.webkitAudioContext)();
  await audio.resume();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(analyser.fftSize);
  const tones = new Uint8Array(analyser.frequencyBinCount);
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(wave);
    analyser.getByteFrequencyData(tones);
    const loud = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length);
    const low = tones.slice(1, 8).reduce((sum, value) => sum + value, 0) / 7;
    onLevel(loud > 0.07 && low > 130 ? Math.min(1, 0.55 + loud * 2.2) : 0);
  }, 60);
  let open = true;
  return () => {
    if (!open) return;
    open = false;
    clearInterval(timer);
    stream.getTracks().forEach((track) => track.stop());
    audio.close();
  };
};
