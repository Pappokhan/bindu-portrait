"use strict";

(() => {
  const TUNES = {
    calm: {
      beat: 0.34,
      pattern: [0, 2, 3, 1, 2, 3, 1, 2],
      chords: [[261.63, 329.63, 392.0, 523.25], [220.0, 329.63, 440.0, 523.25], [174.61, 349.23, 440.0, 523.25], [196.0, 293.66, 392.0, 493.88]],
    },
    bright: {
      beat: 0.23,
      pattern: [0, 1, 2, 3, 2, 3, 1, 3],
      chords: [[293.66, 369.99, 440.0, 587.33], [196.0, 392.0, 493.88, 587.33], [220.0, 329.63, 440.0, 554.37], [246.94, 369.99, 493.88, 587.33]],
    },
    dreamy: {
      beat: 0.5,
      pattern: [0, 3, 1, 2, 3, 2, 1, 3],
      chords: [[174.61, 261.63, 329.63, 440.0], [164.81, 246.94, 329.63, 392.0], [146.83, 261.63, 349.23, 440.0], [196.0, 246.94, 349.23, 392.0]],
    },
  };

  class MusicBox {
    constructor() {
      this.playing = false;
    }

    prepare() {
      if (!this.audio) {
        this.audio = new (window.AudioContext || window.webkitAudioContext)();
        this.output = this.audio.createGain();
        this.output.connect(this.audio.destination);
      }
      this.audio.resume();
    }

    begin(tune = "calm", volume = 0.32) {
      const next = TUNES[tune] || TUNES.calm;
      if (this.playing && this.tune === next) return;
      this.end();
      this.prepare();
      this.tune = next;
      this.bus = this.audio.createGain();
      this.bus.connect(this.output);
      this.output.gain.cancelScheduledValues(0);
      this.output.gain.setValueAtTime(volume, this.audio.currentTime);
      this.playing = true;
      this.step = 0;
      this.next = this.audio.currentTime + 0.1;
      this.timer = setInterval(() => this.plan(), 200);
      this.plan();
    }

    volume(value) {
      if (this.playing) this.output.gain.setTargetAtTime(value, this.audio.currentTime, 0.4);
    }

    end() {
      if (!this.playing) return;
      this.playing = false;
      clearInterval(this.timer);
      const old = this.bus;
      old.gain.setTargetAtTime(0, this.audio.currentTime, 0.2);
      setTimeout(() => old.disconnect(), 1500);
    }

    stream() {
      this.recording = this.recording || this.audio.createMediaStreamDestination();
      if (!this.routed) this.output.connect(this.recording);
      this.routed = true;
      return this.recording.stream;
    }

    plan() {
      const { chords, pattern, beat } = this.tune;
      while (this.next < this.audio.currentTime + 1.2) {
        const chord = chords[Math.floor(this.step / pattern.length) % chords.length];
        const place = this.step % pattern.length;
        this.note(chord[pattern[place]] * 2, this.next, 0.32, 1.8);
        if (place === 0) this.note(chord[0], this.next, 0.4, 3.4);
        if (place === 4) this.note(chord[3] * 2, this.next + beat / 2, 0.14, 1.6);
        this.next += beat;
        this.step += 1;
      }
    }

    note(pitch, when, volume, length) {
      [[1, 1], [3.01, 0.18]].forEach(([multiple, share]) => {
        const tone = this.audio.createOscillator();
        const gain = this.audio.createGain();
        tone.frequency.value = pitch * multiple;
        gain.gain.setValueAtTime(0, when);
        gain.gain.linearRampToValueAtTime(volume * share, when + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0008, when + length);
        tone.connect(gain).connect(this.bus);
        tone.start(when);
        tone.stop(when + length);
      });
    }
  }

  window.MusicBox = MusicBox;
})();
