"use strict";

(() => {
  const FLIGHT = 1.2;
  const HOLD = 3.4;
  const MORPH = 2.4;
  const STRIDE = 13;
  const INK_TIME = 1.9;
  const FONTS = {
    baloo: { family: '"Baloo Da 2"', weight: 600 },
    galada: { family: '"Galada"', weight: 400 },
    hind: { family: '"Hind Siliguri"', weight: 600 },
  };
  const ELEMENTS = {
    circle: { id: 0, size: 0.57 },
    heart: { id: 1, size: 0.56 },
    square: { id: 2, size: 0.54 },
    star: { id: 3, size: 0.86, fine: 0.8 },
    diamond: { id: 4, size: 0.66 },
    ring: { id: 5, size: 0.55, fine: 0.7 },
    flower: { id: 6, size: 0.62, fine: 0.75 },
    triangle: { id: 7, size: 0.84, fine: 0.8 },
    bead: { id: 8, size: 0.5, fine: 0.62, solid: true },
    stitch: { id: 9, size: 0.5, fine: 0.58, solid: true },
    brick: { id: 10, size: 0.5, fine: 0.42, solid: true },
    line: { id: 11, size: 0.5, fine: 0.62, strip: true },
    hatch: { id: 12, size: 0.5, fine: 0.62, strip: true },
    spark: { id: 13, size: 1.05, fine: 0.8 },
    letters: { id: 14, size: 0.5, fine: 0.62, glyphs: true, solid: true },
    emoji: { id: 15, size: 0.5, fine: 0.46, glyphs: true, solid: true },
    hexagon: { id: 16, size: 0.6, sprite: true },
    plus: { id: 16, size: 0.62, fine: 0.85, sprite: true },
    drop: { id: 16, size: 0.68, fine: 0.75, sprite: true },
    moon: { id: 16, size: 0.64, fine: 0.72, sprite: true },
    leaf: { id: 16, size: 0.78, fine: 0.55, sprite: true },
    butterfly: { id: 16, size: 0.7, fine: 0.42, sprite: true },
    snowflake: { id: 16, size: 0.68, fine: 0.46, sprite: true },
    note: { id: 16, size: 0.68, fine: 0.46, sprite: true },
    bubble: { id: 16, size: 0.62, fine: 0.54, sprite: true },
    flame: { id: 16, size: 0.72, fine: 0.52, sprite: true },
    sequin: { id: 16, size: 0.58, fine: 0.48, sprite: true, solid: true },
    button: { id: 16, size: 0.54, fine: 0.4, sprite: true, solid: true },
    gem: { id: 16, size: 0.54, fine: 0.42, sprite: true, solid: true },
    knit: { id: 16, size: 0.56, fine: 0.56, sprite: true, solid: true },
    kantha: { id: 16, size: 0.74, fine: 0.58, sprite: true },
    alpona: { id: 16, size: 0.66, fine: 0.38, sprite: true },
  };

  const VERTEX = `
    attribute vec4 a_place;
    attribute vec3 a_dot;
    attribute vec3 a_color;
    attribute vec3 a_extra;
    attribute vec4 b_place;
    attribute vec3 b_dot;
    attribute vec3 b_color;
    attribute vec3 b_extra;
    uniform vec2 u_size;
    uniform vec2 u_center;
    uniform float u_time;
    uniform float u_morph;
    uniform float u_swirl;
    uniform float u_band;
    uniform float u_band_width;
    uniform float u_shimmer;
    uniform float u_beat;
    uniform float u_scale;
    uniform float u_shape;
    uniform vec3 u_accent;
    uniform vec3 u_pointer;
    uniform vec3 u_shock;
    uniform vec2 u_tilt;
    uniform float u_wind;
    uniform float u_fall;
    uniform float u_party;
    varying vec4 v_color;
    varying float v_radius;
    varying float v_size;
    varying float v_tone;
    varying float v_glyph;
    varying float v_glow;
    void main() {
      float seed = a_dot.z;
      float progress = clamp((u_time - a_dot.y) / FLIGHT_TIME, 0.0, 1.0);
      float rest = pow(1.0 - progress, 3.0);
      float angle = rest * u_swirl;
      mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
      vec2 start = a_place.xy + turn * a_place.zw * rest;
      float morph = smoothstep(0.0, 1.0, clamp(u_morph * 1.6 - seed * 0.6, 0.0, 1.0));
      vec2 place = mix(start, b_place.xy, morph);
      float lift = sin(3.14159 * morph);
      place += lift * vec2(cos(seed * 40.0), sin(seed * 40.0)) * (30.0 + 130.0 * fract(seed * 17.0)) * u_scale;
      place = u_center + (place - u_center) * (1.0 + 0.014 * u_beat);
      float depth = mix(a_extra.z, b_extra.z, morph);
      place += u_tilt * (depth - 0.45) * 62.0 * u_scale;
      if (u_shape > 10.5 && u_shape < 11.5) {
        place.y += sin(place.x / (70.0 * u_scale) + u_time * 1.3) * 3.0 * u_scale;
      }
      vec2 away = place - u_pointer.xy;
      float near = length(away) + 0.001;
      float reach = 95.0 * u_scale;
      place += away / near * u_pointer.z * exp(-near * near / (reach * reach)) * reach * 0.45;
      if (u_shock.z >= 0.0) {
        vec2 out_way = place - u_shock.xy;
        float far = length(out_way) + 0.001;
        float ring = (far - u_shock.z * 900.0 * u_scale) / (110.0 * u_scale);
        place += out_way / far * exp(-ring * ring) * exp(-u_shock.z * 1.7) * (50.0 + 60.0 * seed) * u_scale;
      }
      float gust = smoothstep(seed * 0.55, seed * 0.55 + 0.45, u_wind);
      float drift = fract(seed * 23.0);
      place += gust * vec2(260.0 + 620.0 * drift, -420.0 + 560.0 * fract(seed * 7.0)) * u_scale;
      place += gust * vec2(sin(u_time * 5.0 + seed * 50.0), cos(u_time * 4.0 + seed * 70.0)) * 26.0 * u_scale;
      place.y -= abs(sin(u_time * 5.4 + place.x / (150.0 * u_scale))) * 24.0 * u_scale * u_party;
      place.x += sin(u_time * 2.7 + place.y / (120.0 * u_scale)) * 12.0 * u_scale * u_party;
      if (u_fall >= 0.0) {
        float falling = max(0.0, u_fall - seed * 0.4);
        float heap = fract(seed * 31.0);
        float ground = u_size.y - (10.0 + heap * heap * 150.0) * u_scale;
        float pull = 2300.0 * u_scale;
        float landed = sqrt(max(0.0, ground - place.y) / pull);
        float rested = max(0.0, falling - landed);
        vec2 low = vec2(place.x + (fract(seed * 13.0) - 0.5) * 260.0 * u_scale * min(falling, 1.0), 0.0);
        low.y = min(ground, place.y + pull * falling * falling);
        low.y -= rested > 0.0 ? abs(sin(rested * 9.0)) * exp(-rested * 4.5) * 90.0 * u_scale : 0.0;
        place = mix(low, place, smoothstep(2.7 + seed * 0.4, 3.9 + seed * 0.4, u_fall));
      }
      float band = (place.x + 0.45 * place.y - u_band) / u_band_width;
      float glow = exp(-band * band) * u_shimmer;
      float radius = mix(a_dot.x, b_dot.x, morph) * (1.0 - 0.45 * gust) * (1.0 + 0.1 * length(u_tilt) * (depth - 0.45));
      bool cells = (u_shape > 7.5 && u_shape < 10.5) || (u_shape > 13.5 && u_shape < 15.5);
      if (u_shape < 7.5 || (u_shape > 12.5 && u_shape < 13.5) || u_shape > 15.5) {
        radius *= (1.0 + 0.05 * sin(u_time * 2.0 + seed * 40.0) * progress) * (1.0 + 0.22 * glow);
      }
      v_radius = radius;
      v_size = 2.0 * radius + 2.0;
      v_tone = mix(a_extra.y, b_extra.y, morph);
      v_glyph = morph < 0.5 ? a_extra.x : b_extra.x;
      v_glow = max(glow * (cells ? 0.55 : 0.85), max(max(rest, gust * 0.8), lift * 0.6));
      vec3 color = mix(mix(a_color, b_color, morph), u_accent, v_glow);
      vec3 rainbow = 0.62 + 0.38 * cos(6.28318 * (u_time * 0.22 + place.x / u_size.x * 0.8 + place.y / u_size.y * 0.5 + vec3(0.0, 0.33, 0.67)));
      color = mix(color, rainbow * (0.35 + 0.65 * max(color.r, max(color.g, color.b))), 0.75 * u_party);
      float alpha = u_time < a_dot.y ? 0.0 : min(1.0, (1.0 - rest) * 1.5) * (1.0 - 0.35 * gust);
      v_color = vec4(color, alpha);
      gl_PointSize = v_size;
      gl_Position = vec4(place / u_size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
      if (radius < 0.05) gl_Position = vec4(3.0, 3.0, 0.0, 1.0);
    }`.replace("FLIGHT_TIME", FLIGHT.toFixed(1));

  const FRAGMENT = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform float u_shape;
    uniform sampler2D u_glyphs;
    uniform vec3 u_back;
    varying vec4 v_color;
    varying float v_radius;
    varying float v_size;
    varying float v_tone;
    varying float v_glyph;
    varying float v_glow;
    void main() {
      vec2 point = (gl_PointCoord - 0.5) * v_size;
      vec2 p = point / max(v_radius, 0.01);
      vec3 color = v_color.rgb;
      float edge = length(p) - 1.0;
      if (u_shape > 13.5) {
        float inside = clamp(0.5 - (max(abs(p.x), abs(p.y)) - 1.0) * v_radius, 0.0, 1.0);
        vec2 spot = clamp(p, -1.0, 1.0);
        float glyph = floor(v_glyph + 0.5);
        vec2 cell = vec2(mod(glyph, 8.0), floor(glyph / 8.0));
        vec4 ink = texture2D(u_glyphs, (cell + spot * 0.5 + 0.5) / 8.0, -0.6);
        if (u_shape > 15.5) {
          vec3 shade = ink.rgb / max(ink.a, 0.004);
          vec3 lit = min(vec3(1.0), color * shade.r * 1.25 + vec3(shade.g * 0.6));
          gl_FragColor = vec4(lit, 1.0) * ink.a * inside * v_color.a;
          return;
        }
        vec3 made;
        if (u_shape > 14.5) {
          float dark = step(dot(u_back, vec3(0.2126, 0.7152, 0.0722)), 0.4);
          vec3 lit = ink.rgb * mix(1.0 - 0.5 * v_tone, 0.2 + 0.95 * v_tone, dark);
          float strength = mix(0.4 + 0.55 * v_tone, 0.88, dark);
          made = mix(u_back, color, 0.8) * (1.0 - ink.a * strength) + lit * strength;
        } else {
          made = clamp(mix(mix(u_back, color, 0.5), mix(u_back, color, 1.4), ink.a), 0.0, 1.0);
        }
        gl_FragColor = vec4(made, 1.0) * inside * v_color.a;
        return;
      }
      if (u_shape > 12.5) {
        vec2 q = abs(p);
        edge = pow(pow(q.x, 0.55) + pow(q.y, 0.55), 1.82) - 1.0;
        edge *= 0.55;
      } else if (u_shape > 11.5) {
        float thick = v_tone * 1.15;
        float first = abs(fract((p.x + p.y) * 0.5) - 0.5) * 2.0;
        float second = abs(fract((p.x - p.y) * 0.5) - 0.5) * 2.0;
        float one = first - min(0.62, thick);
        float two = v_tone > 0.45 ? second - (v_tone - 0.45) * 1.1 : 1.0;
        edge = min(one, two) * 0.72;
      } else if (u_shape > 10.5) {
        edge = abs(p.y) - v_tone * 0.96;
      } else if (u_shape > 9.5) {
        edge = max(abs(p.x), abs(p.y)) - 0.97;
        float side = max(abs(p.x), abs(p.y));
        float stud = length(p);
        vec2 shade = p + vec2(-0.1, -0.12);
        color *= 1.0 - 0.28 * smoothstep(0.5, 0.62, length(shade)) * (1.0 - smoothstep(0.62, 0.78, length(shade))) * step(0.58, stud);
        color *= stud < 0.58 ? 1.05 - 0.14 * dot(p, vec2(0.7, 0.7)) : 1.0;
        color *= 1.0 - 0.2 * smoothstep(0.84, 0.97, side) * step(0.0, p.x + p.y);
        color += 0.1 * smoothstep(0.84, 0.97, side) * step(p.x + p.y, 0.0);
      } else if (u_shape > 8.5) {
        vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
        float one = max(abs(q.x) - 1.2, abs(q.y) - 0.37);
        float two = max(abs(q.y) - 1.2, abs(q.x) - 0.37);
        edge = max(min(one, two), max(abs(p.x), abs(p.y)) - 0.95);
        color *= one < 0.0 ? 1.0 - 0.35 * smoothstep(0.1, 0.3, abs(q.y)) : 0.78 - 0.25 * smoothstep(0.1, 0.3, abs(q.x));
      } else if (u_shape > 7.5) {
        float bulge = sqrt(max(0.0, 1.0 - dot(p, p)));
        float light = max(0.0, dot(vec3(p.x, p.y, bulge), vec3(-0.45, -0.55, 0.7)));
        edge = max(length(p) - 0.98, 0.2 - length(p));
        color = color * (0.5 + 0.62 * light) + 0.55 * pow(light, 22.0);
      } else if (u_shape > 6.5) {
        edge = max(abs(p.x) * 0.866 - p.y * 0.5 - 0.5, p.y - 0.5);
      } else if (u_shape > 5.5) {
        float petal = atan(p.y, p.x) * 5.0;
        edge = max(length(p) - (0.72 + 0.27 * cos(petal)), 0.14 - length(p));
      } else if (u_shape > 4.5) {
        edge = abs(length(p) - 0.76) - 0.23;
      } else if (u_shape > 3.5) {
        edge = (abs(p.x) + abs(p.y) - 1.0) * 0.7071;
      } else if (u_shape > 2.5) {
        float turn = atan(p.x, -p.y);
        float part = 1.256637;
        turn = abs(mod(turn + part * 0.5, part) - part * 0.5);
        vec2 q = length(p) * vec2(cos(turn), sin(turn));
        edge = dot(q - vec2(1.0, 0.0), normalize(vec2(0.294, 0.64)));
      } else if (u_shape > 1.5) {
        edge = max(abs(p.x), abs(p.y)) - 0.88;
      } else if (u_shape > 0.5) {
        vec2 q = vec2(p.x, -p.y + 0.12);
        edge = length(vec2(q.x, q.y * 1.1 - 0.62 * sqrt(abs(q.x)))) - 0.92;
      }
      float cover = clamp(0.5 - edge * v_radius, 0.0, 1.0) * min(1.0, v_radius * 2.0) * v_color.a;
      gl_FragColor = vec4(color * cover, cover);
    }`;

  const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
  const smooth = (x) => { const y = clamp(x); return y * y * (3 - 2 * y); };
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const css = (rgb, alpha = 1) => `rgba(${rgb.map(Math.round).join(",")},${alpha})`;
  const luminance = (rgb) => (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;

  function heartbeat(t) {
    const phase = ((t % 1.3) + 1.3) % 1.3;
    return Math.exp(-(((phase - 0.15) / 0.09) ** 2)) + 0.6 * Math.exp(-(((phase - 0.42) / 0.11) ** 2));
  }

  function makeRandom(seed) {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  }

  function shrink(image, width, height) {
    let source = image;
    let w = image.naturalWidth || image.width;
    let h = image.naturalHeight || image.height;
    while (w > width * 2 && h > height * 2) {
      w = Math.round(w / 2);
      h = Math.round(h / 2);
      const step = makeCanvas(w, h);
      step.getContext("2d").drawImage(source, 0, 0, w, h);
      source = step;
    }
    const result = makeCanvas(width, height);
    const context = result.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  }

  function splitLetters(text) {
    if (window.Intl && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
    }
    return Array.from(text);
  }

  function drawFloater(context, kind, size, color) {
    context.fillStyle = color;
    context.beginPath();
    if (kind === "hearts") {
      for (let i = 0; i <= 60; i += 1) {
        const a = (i / 60) * Math.PI * 2;
        const x = (16 * Math.sin(a) ** 3) / 34;
        const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 34;
        context.lineTo(x * size, y * size);
      }
    } else if (kind === "stars") {
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = (i % 2 ? 0.22 : 0.5) * size;
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    } else if (kind === "petals") {
      context.moveTo(0, -size / 2);
      context.bezierCurveTo(size * 0.5, -size * 0.25, size * 0.3, size * 0.4, 0, size / 2);
      context.bezierCurveTo(-size * 0.3, size * 0.4, -size * 0.5, -size * 0.25, 0, -size / 2);
    } else {
      context.arc(0, 0, size * 0.28, 0, Math.PI * 2);
    }
    context.fill();
  }

  class DotShow {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.options = { sender: "", ...options };
      this.dotCanvas = makeCanvas(canvas.width, canvas.height);
      this.gl = this.dotCanvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
      this.pointer = { x: 0, y: 0, power: 0, target: 0 };
      this.shock = null;
      this.breeze = { power: 0, target: 0 };
      this.fallStart = null;
      this.party = { power: 0, target: 0 };
      this.live = null;
      this.tilt = { x: 0, y: 0, goalX: 0, goalY: 0, seen: -1e9 };
      this.bursts = [];
      this.scenes = [];
      this.hold = null;
      this.time = 0;
      this.running = false;
      this.lite = Boolean(this.options.canSlow) && DotShow.weak();
      this.pace = null;
      this.tick = this.tick.bind(this);
      if (this.gl) {
        this.prepareGl();
        this.dotCanvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
        this.dotCanvas.addEventListener("webglcontextrestored", () => {
          this.prepareGl();
          this.build();
        });
      }
      this.build();
    }

    prepareGl() {
      const gl = this.gl;
      const program = gl.createProgram();
      [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        this.gl = null;
        this.dotCanvas = makeCanvas(this.canvas.width, this.canvas.height);
        return;
      }
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.places = ["a", "b"].map((side) => [["place", 4], ["dot", 3], ["color", 3], ["extra", 3]].map(([name, size]) => {
        const place = gl.getAttribLocation(program, `${side}_${name}`);
        gl.enableVertexAttribArray(place);
        return [place, size];
      }));
      this.uniforms = {};
      ["size", "center", "time", "morph", "swirl", "band", "band_width", "shimmer", "beat", "scale", "accent", "pointer",
        "shock", "shape", "back", "tilt", "wind", "fall", "party"].forEach((name) => { this.uniforms[name] = gl.getUniformLocation(program, `u_${name}`); });
      this.buffers = [];
      this.glyphKey = null;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    async loadFonts() {
      const { look, scenes, sender } = this.options;
      const font = FONTS[look.font];
      const text = `${scenes.map((scene) => scene.message).join("")}${sender}${look.letters || ""}${look.secret || ""}a`;
      try {
        await document.fonts.load(`${font.weight} 40px ${font.family}`, text);
      } catch (error) {
        return;
      }
      this.scenes = [];
      this.glyphKey = null;
      this.build();
    }

    resize(width, height) {
      if (this.canvas.width === width && this.canvas.height === height) return;
      this.canvas.width = width;
      this.canvas.height = height;
      this.build();
      if (!this.running) this.render(this.time);
    }

    build() {
      const { look } = this.options;
      this.width = this.canvas.width;
      this.height = this.canvas.height;
      this.scale = clamp(Math.min(this.width, this.height) / 900, 0.35, 3.4);
      this.background = toRgb(look.bg);
      this.accent = toRgb(look.accent);
      this.dark = luminance(this.background) < 0.4;
      this.element = ELEMENTS[look.shape] || ELEMENTS.circle;
      this.buildGlyphs();
      const reserve = this.options.reserve ? this.options.reserve() : 0;
      const key = JSON.stringify([look, this.width, this.height, this.options.sender, reserve, this.glyphs, this.lite]);
      const old = this.scenes;
      this.scenes = this.options.scenes.map((source, i) => {
        const same = old.find((scene) => scene.key === key && scene.image === source.image && scene.message === source.message);
        return same || this.buildScene(source, key, reserve, i);
      });
      this.count = Math.max(1, ...this.scenes.map((scene) => scene.count));
      this.revealEnd = this.scenes[0].revealEnd;
      let clock = this.revealEnd;
      this.scenes.forEach((scene, i) => {
        if (i) clock += HOLD + MORPH;
        scene.settled = clock;
        scene.textDone = clock + 0.4 + scene.letters / 14 + 0.6 + (scene.inkWidth ? INK_TIME : 0);
        clock = scene.textDone;
      });
      this.textEnd = clock + 0.2;
      this.duration = this.textEnd + 5.5;
      if (this.dotCanvas.width !== this.width || this.dotCanvas.height !== this.height) {
        this.dotCanvas.width = this.width;
        this.dotCanvas.height = this.height;
      }
      if (this.gl) this.upload();
      this.buildFloaters();
    }

    drawSprites(name) {
      const { variants = 1, draw } = window.SPRITES[name];
      this.variants = variants;
      if (!this.gl || this.glyphKey === `sprite ${name}`) return;
      this.glyphKey = `sprite ${name}`;
      const sheet = makeCanvas(1024, 1024);
      const context = sheet.getContext("2d");
      for (let i = 0; i < variants; i += 1) {
        context.save();
        context.translate((i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 64);
        context.beginPath();
        context.rect(-63, -63, 126, 126);
        context.clip();
        context.scale(61, 61);
        draw(context, i);
        context.restore();
      }
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, sheet);
      this.gl.generateMipmap(this.gl.TEXTURE_2D);
    }

    buildGlyphs() {
      const { look } = this.options;
      this.glyphs = [];
      if (this.element.sprite) {
        this.drawSprites(look.shape);
        return;
      }
      if (!this.element.glyphs) return;
      const text = look.shape === "emoji" ? look.emoji : look.letters;
      this.glyphs = splitLetters((text || "").replace(/\s+/g, look.shape === "emoji" ? "" : " ").trim()).slice(0, 63);
      if (!this.glyphs.length) this.glyphs = look.shape === "emoji" ? ["\u2764\ufe0f"] : ["\u2665"];
      if (look.shape === "letters" && this.glyphs.length > 1) this.glyphs.push(" ");
      if (!this.gl) return;
      const key = JSON.stringify([this.glyphs, look.font, look.shape]);
      if (key === this.glyphKey) return;
      this.glyphKey = key;
      const sheet = makeCanvas(1024, 1024);
      const context = sheet.getContext("2d");
      const font = FONTS[look.font];
      context.textAlign = "center";
      context.textBaseline = "alphabetic";
      context.fillStyle = "#fff";
      const base = look.shape === "emoji" ? 92 : 112;
      const setFont = (size) => { context.font = `${font.weight} ${size}px ${font.family}, "Hind Siliguri", sans-serif`; };
      this.glyphs.forEach((glyph, i) => {
        setFont(base);
        const wide = context.measureText(glyph);
        const height = wide.actualBoundingBoxAscent + wide.actualBoundingBoxDescent;
        const size = base * Math.min(1, 118 / Math.max(1, wide.width, height));
        setFont(size);
        const box = context.measureText(glyph);
        const y = Math.floor(i / 8) * 128 + 64 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
        const x = (i % 8) * 128 + 64 + (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2;
        context.fillText(glyph, x, y);
      });
      this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, sheet);
      this.gl.generateMipmap(this.gl.TEXTURE_2D);
    }

    layoutText(message) {
      const context = this.context;
      const font = FONTS[this.options.look.font];
      const limit = this.width * 0.86;
      let size = Math.min(this.width * 0.075, this.height * 0.062);
      const setFont = (value) => { context.font = `${font.weight} ${value}px ${font.family}, "Hind Siliguri", sans-serif`; };
      let lines = [];
      for (let attempt = 0; attempt < 12; attempt += 1) {
        setFont(size);
        lines = [];
        message.split("\n").filter(Boolean).forEach((paragraph) => {
          let line = "";
          paragraph.split(" ").forEach((word) => {
            const next = line ? `${line} ${word}` : word;
            if (line && context.measureText(next).width > limit) {
              lines.push(line);
              line = word;
            } else {
              line = next;
            }
          });
          lines.push(line);
        });
        const widest = Math.max(0, ...lines.map((line) => context.measureText(line).width));
        if (lines.length <= 3 && widest <= limit) break;
        size *= 0.9;
      }
      const { ink } = this.options.look;
      const inkWidth = ink && ink.length ? Math.min(this.width * 0.5, this.height * 0.3) : 0;
      const senderSize = Math.max(10 * this.scale, size * 0.58);
      const result = lines.map((line) => ({ letters: splitLetters(line), width: context.measureText(line).width }));
      return {
        lines: result,
        letters: result.reduce((sum, line) => sum + line.letters.length, 0),
        textSize: size,
        lineHeight: size * 1.28,
        senderSize,
        textWidth: Math.max(0, ...result.map((line) => line.width)) / 2,
        inkWidth,
        textHeight: lines.length * size * 1.28 + (this.options.sender ? senderSize * 1.7 : 0) + inkWidth * 0.36,
      };
    }

    buildScene({ image, message }, key, reserve) {
      const { look } = this.options;
      const element = this.element;
      const scene = { key, image, message, ...this.layoutText(message) };
      const imageWidth = image.naturalWidth || image.width;
      const imageHeight = image.naturalHeight || image.height;
      const gap = scene.textHeight ? this.height * 0.025 : 0;
      const usable = this.height - reserve;
      const room = usable * 0.93 - scene.textHeight - gap;
      const fit = Math.min((this.width * 0.94) / imageWidth, room / imageHeight);
      const width = imageWidth * fit;
      const height = imageHeight * fit;
      const step = Math.max(1.6, Math.max(width, height) / (look.detail * (element.fine || 1) * (this.lite ? 0.68 : 1)));
      const cols = Math.max(2, Math.floor(width / step));
      const rows = Math.max(2, Math.floor(height / step));
      const left = (this.width - (cols - 1) * step) / 2;
      const top = (usable - height - gap - scene.textHeight) / 2 + step / 2;
      scene.textTop = top + height + gap;
      scene.box = { left: left - step / 2, top: top - step / 2, width: cols * step, height: rows * step };

      const data = shrink(image, cols, rows);
      const count = cols * rows;
      const light = new Float32Array(count);
      const histogram = new Uint32Array(256);
      let inside = 0;
      for (let i = 0; i < count; i += 1) {
        light[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
        if (data[i * 4 + 3] > 127) {
          histogram[Math.min(255, Math.round(light[i] * 255))] += 1;
          inside += 1;
        }
      }
      scene.masked = inside < count * 0.985;
      const level = (share) => {
        let sum = 0;
        for (let i = 0; i < 256; i += 1) {
          sum += histogram[i];
          if (sum >= inside * share) return i / 255;
        }
        return 1;
      };
      const low = level(0.01);
      const span = Math.max(0.1, level(0.99) - low);
      const contrast = 1 + look.contrast / 60;
      const lift = look.brightness / 130;
      const dotColor = toRgb(look.dot);
      const depth = this.measureDepth(data, light, cols, rows, scene.masked);
      const random = makeRandom(7);
      const middleX = (cols - 1) / 2;
      const middleY = (rows - 1) / 2;
      const farthest = Math.hypot(middleX, middleY) || 1;
      const time = Math.max(0.1, look.seconds - FLIGHT);
      const values = [];
      let last = 0;
      let glyph = 0;

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          if (data[i * 4 + 3] <= 127) continue;
          let around = 0;
          let parts = 0;
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
              const j = (y + dy) * cols + x + dx;
              if (x + dx >= 0 && x + dx < cols && y + dy >= 0 && y + dy < rows && data[j * 4 + 3] > 127) {
                around += light[j];
                parts += 1;
              }
            }
          }
          const sharp = light[i] + 0.8 * (light[i] - around / parts);
          const tone = clamp((((sharp - low) / span) - 0.5) * contrast + 0.5 + lift);
          const seed = random();
          const cell = this.styleCell(tone, data[i * 4], data[i * 4 + 1], data[i * 4 + 2], scene.masked, step, dotColor);
          if (!cell) continue;
          const { radius, color, density } = cell;
          const sign = this.signFor(seed, glyph);
          glyph += 1;

          const distance = Math.hypot(x - middleX, y - middleY) / farthest;
          const angle = random() * Math.PI * 2;
          const throwBy = (40 + 150 * random()) * this.scale;
          let order = y / rows;
          let dx = Math.cos(angle) * throwBy;
          let dy = Math.sin(angle) * throwBy;
          if (look.reveal === "center") {
            order = distance;
            dx = (middleX - x) * step * 0.7;
            dy = (middleY - y) * step * 0.7;
          } else if (look.reveal === "random") {
            order = random();
            dx *= 0.5;
            dy *= 0.5;
          } else if (look.reveal === "swirl") {
            order = 0.6 * distance + 0.4 * (Math.atan2(y - middleY, x - middleX) / (Math.PI * 2) + 0.5);
            dx = (x - middleX) * step * 0.9;
            dy = (y - middleY) * step * 0.9;
          } else if (look.reveal === "rain") {
            order = 1 - y / rows;
            dx = 0;
            dy = -this.height * (0.35 + 0.35 * random());
          } else if (look.reveal === "write") {
            order = (y + x / cols) / rows;
            dx = -30 * this.scale;
            dy = 0;
          }
          const jitter = look.reveal === "write" ? 0.01 : 0.13;
          const begin = clamp(order * (1 - jitter) + random() * jitter) * time;
          last = Math.max(last, begin);
          values.push(left + x * step, top + y * step, dx, dy, radius, begin, seed,
            color[0] / 255, color[1] / 255, color[2] / 255, sign, density, depth[i]);
        }
      }
      scene.values = new Float32Array(values);
      scene.count = values.length / STRIDE;
      scene.revealEnd = last + FLIGHT;
      this.buildShadow(scene, data, cols, rows);
      return scene;
    }

    measureDepth(data, light, cols, rows, masked) {
      const blur = (source, radius) => {
        let from = source;
        for (let pass = 0; pass < 2; pass += 1) {
          [[1, cols, rows, cols], [cols, rows, cols, 1]].forEach(([step, length, lines, jump]) => {
            const to = new Float32Array(from.length);
            for (let line = 0; line < lines; line += 1) {
              const start = line * jump;
              let sum = 0;
              for (let k = -radius; k < length; k += 1) {
                if (k + radius < length) sum += from[start + (k + radius) * step];
                if (k - radius - 1 >= 0) sum -= from[start + (k - radius - 1) * step];
                if (k >= 0) to[start + k * step] = sum / (2 * radius + 1);
              }
            }
            from = to;
          });
        }
        return from;
      };
      const body = new Float32Array(cols * rows);
      for (let i = 0; i < body.length; i += 1) {
        const x = (i % cols) / cols - 0.5;
        const y = Math.floor(i / cols) / rows - 0.5;
        body[i] = masked ? Number(data[i * 4 + 3] > 127) : Math.max(0, 1 - 2.6 * (x * x + y * y));
      }
      const dome = blur(body, Math.max(1, Math.round(Math.min(cols, rows) / 7)));
      const relief = blur(light, Math.max(1, Math.round(Math.min(cols, rows) / 45)));
      return dome.map((value, i) => 0.72 * value + 0.28 * relief[i]);
    }

    upload() {
      const gl = this.gl;
      this.buffers.forEach((buffer) => gl.deleteBuffer(buffer));
      this.buffers = this.scenes.map((scene) => {
        let { values } = scene;
        if (scene.count < this.count) {
          values = new Float32Array(this.count * STRIDE);
          let previous = -1;
          for (let i = 0; i < this.count && scene.count; i += 1) {
            const from = Math.floor((i * scene.count) / this.count);
            values.set(scene.values.subarray(from * STRIDE, (from + 1) * STRIDE), i * STRIDE);
            if (from === previous) values[i * STRIDE + 4] = 0;
            previous = from;
          }
        }
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
        return buffer;
      });
    }

    buildShadow(scene, data, cols, rows) {
      scene.silhouette = makeCanvas(cols, rows);
      const context = scene.silhouette.getContext("2d");
      const pixels = context.createImageData(cols, rows);
      for (let i = 0; i < cols * rows; i += 1) pixels.data[i * 4 + 3] = data[i * 4 + 3];
      context.putImageData(pixels, 0, 0);

      const halo = makeCanvas(22, (22 * this.height) / this.width);
      const paint = halo.getContext("2d");
      const k = halo.width / this.width;
      const { box } = scene;
      paint.drawImage(scene.silhouette, box.left * k, box.top * k, box.width * k, box.height * k);
      paint.globalCompositeOperation = "source-in";
      paint.fillStyle = css(this.accent);
      paint.fillRect(0, 0, halo.width, halo.height);
      scene.halo = makeCanvas(halo.width * 8, halo.height * 8);
      const soft = scene.halo.getContext("2d");
      soft.imageSmoothingQuality = "high";
      soft.globalAlpha = 0.25;
      [[-6, 0], [6, 0], [0, -6], [0, 6]].forEach(([dx, dy]) => {
        soft.drawImage(halo, dx, dy, scene.halo.width, scene.halo.height);
      });
    }

    buildFloaters() {
      const kind = this.options.look.floaters;
      this.floaters = [];
      if (kind === "none") return;
      const random = makeRandom(21);
      const colors = [this.accent, mix(this.accent, [255, 255, 255], 0.35), mix(this.accent, this.background, 0.25)];
      const total = Math.round(clamp((this.width * this.height) / (this.scale * this.scale * 20000), 16, 60) * (this.lite ? 0.5 : 1));
      for (let i = 0; i < total; i += 1) {
        const depth = random();
        const size = (10 + 20 * depth) * this.scale;
        const sprite = makeCanvas(size * 1.2 + 4, size * 1.2 + 4);
        const context = sprite.getContext("2d");
        context.translate(sprite.width / 2, sprite.height / 2);
        drawFloater(context, kind, size, css(colors[i % 3], 0.4 + 0.6 * depth));
        this.floaters.push({
          sprite,
          x: random(),
          start: random(),
          speed: (0.03 + 0.07 * depth) * (kind === "petals" || kind === "snow" ? -1 : 1),
          sway: 0.008 + 0.018 * random(),
          rate: 0.6 + 0.9 * random(),
          phase: random() * 6.28,
          spin: kind === "petals" ? 0.5 + random() : kind === "stars" ? 0.3 * random() : 0,
        });
      }
    }

    drawFloaters(t, alpha) {
      const context = this.context;
      const { textWidth, textHeight, textTop } = this.textScene;
      this.floaters.forEach((item) => {
        const side = item.sprite.width;
        const travel = (((item.start + item.speed * t) % 1) + 1) % 1;
        const y = this.height + side - travel * (this.height + 2 * side);
        const x = (item.x + item.sway * Math.sin(item.rate * t + item.phase)) * this.width;
        const outside = textHeight ? Math.max(
          Math.abs(x - this.width / 2) - textWidth,
          textTop - y,
          y - textTop - textHeight,
        ) : Infinity;
        context.globalAlpha = alpha * smooth(outside / (45 * this.scale));
        const angle = item.spin * t + item.phase * (item.spin ? 1 : 0);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        context.setTransform(c, s, -s, c, x, y);
        context.drawImage(item.sprite, -side / 2, -side / 2);
      });
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalAlpha = 1;
    }

    locate(t) {
      if (this.hold !== null && this.hold < this.scenes.length) {
        return { from: this.hold, to: this.hold, morph: 0 };
      }
      for (let i = this.scenes.length - 1; i > 0; i -= 1) {
        const start = this.scenes[i].settled - MORPH;
        if (t >= start) return { from: i - 1, to: i, morph: clamp((t - start) / MORPH) };
      }
      return { from: 0, to: 0, morph: 0 };
    }

    drawText(scene, after, alpha) {
      if (after <= 0 || alpha <= 0) return;
      const context = this.context;
      const font = FONTS[this.options.look.font];
      let left = after * 14;
      context.textBaseline = "middle";
      context.textAlign = "left";
      context.fillStyle = css(this.accent);
      context.font = `${font.weight} ${scene.textSize}px ${font.family}, "Hind Siliguri", sans-serif`;
      scene.lines.forEach((line, i) => {
        if (left <= 0) return;
        const y = scene.textTop + (i + 0.5) * scene.lineHeight;
        const x = (this.width - line.width) / 2;
        const whole = Math.min(line.letters.length, Math.floor(left));
        if (whole < line.letters.length) {
          context.globalAlpha = (left - whole) * alpha;
          context.fillText(line.letters.slice(0, whole + 1).join(""), x, y);
        }
        context.globalAlpha = alpha;
        context.fillText(line.letters.slice(0, whole).join(""), x, y);
        left -= line.letters.length;
      });
      if (this.options.sender) {
        context.globalAlpha = smooth(left / 10) * alpha;
        context.font = `600 ${scene.senderSize}px "Hind Siliguri", ${font.family}, sans-serif`;
        context.textAlign = "center";
        context.fillStyle = css(mix(this.background, toRgb(this.options.look.dot), 0.8));
        context.fillText(this.options.sender, this.width / 2,
          scene.textTop + scene.lines.length * scene.lineHeight + scene.senderSize * 0.85);
      }
      if (scene.inkWidth) this.drawInk(scene, clamp((after - scene.letters / 14 - 0.3) / INK_TIME), alpha);
      context.globalAlpha = 1;
    }

    drawInk(scene, progress, alpha) {
      const context = this.context;
      const { ink } = this.options.look;
      const total = ink.reduce((sum, stroke) => sum + stroke.length / 2, 0);
      let left = Math.floor(total * progress);
      const k = scene.inkWidth / 1000;
      const x = (this.width - scene.inkWidth) / 2;
      const y = scene.textTop + scene.textHeight - scene.inkWidth * 0.34;
      context.save();
      context.globalAlpha = alpha;
      context.strokeStyle = css(this.accent);
      context.lineWidth = scene.inkWidth * 0.014;
      context.lineCap = "round";
      context.lineJoin = "round";
      ink.forEach((stroke) => {
        const points = Math.min(left, stroke.length / 2);
        left -= stroke.length / 2;
        if (points < 1) return;
        context.beginPath();
        context.moveTo(x + stroke[0] * k, y + (stroke[1] * k) / 3);
        for (let i = 1; i < points; i += 1) {
          const [px, py, qx, qy] = [stroke[i * 2 - 2], stroke[i * 2 - 1], stroke[i * 2], stroke[i * 2 + 1]];
          context.quadraticCurveTo(x + px * k, y + (py * k) / 3, x + ((px + qx) / 2) * k, y + (((py + qy) / 2) * k) / 3);
        }
        context.stroke();
      });
      context.restore();
    }

    drawSecret(scene) {
      const { secret, font } = this.options.look;
      const { power } = this.pointer;
      if (!secret || power < 0.03) return;
      const reach = 250 * this.scale;
      const side = Math.ceil(reach * 2);
      if (!this.lens || this.lens.width !== side) this.lens = makeCanvas(side, side);
      const paint = this.lens.getContext("2d");
      const { box } = scene;
      const size = clamp(box.width * 0.085, 16 * this.scale, 54 * this.scale);
      paint.setTransform(1, 0, 0, 1, 0, 0);
      paint.globalCompositeOperation = "source-over";
      paint.fillStyle = css(this.background, 0.9);
      paint.fillRect(0, 0, side, side);
      paint.translate(reach - this.pointer.x, reach - this.pointer.y);
      paint.font = `${FONTS[font].weight} ${size}px ${FONTS[font].family}, "Hind Siliguri", sans-serif`;
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.fillStyle = css(this.accent);
      const lines = [];
      secret.split(" ").forEach((word) => {
        const last = lines[lines.length - 1];
        if (last && paint.measureText(`${last} ${word}`).width < box.width * 0.72) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      });
      const top = box.top + box.height * 0.52 - ((lines.length - 1) * size * 1.35) / 2;
      lines.forEach((line, i) => paint.fillText(line, box.left + box.width / 2, top + i * size * 1.35));
      paint.setTransform(1, 0, 0, 1, 0, 0);
      paint.globalCompositeOperation = "destination-in";
      const glow = paint.createRadialGradient(reach, reach, reach * 0.45, reach, reach, reach);
      glow.addColorStop(0, "rgba(0,0,0,1)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      paint.fillStyle = glow;
      paint.fillRect(0, 0, side, side);
      this.context.globalAlpha = power;
      this.context.drawImage(this.lens, this.pointer.x - reach, this.pointer.y - reach);
      this.context.globalAlpha = 1;
    }

    wind(target) {
      this.breeze.target = target;
    }

    update(options) {
      Object.assign(this.options, options);
      this.glyphKey = null;
      this.build();
    }

    drop() {
      if (this.fallStart === null && this.time > this.revealEnd) this.fallStart = performance.now();
    }

    celebrate(on) {
      this.party.target = on ? 1 : 0;
    }

    startLive(video, flipped) {
      this.live = { video, flipped, low: 0.1, high: 0.9, frame: null, size: "" };
    }

    readLive() {
      const { live, gl } = this;
      const { look } = this.options;
      const { video } = live;
      if (!gl || gl.isContextLost() || video.readyState < 2 || !video.videoWidth) return;
      const step = Math.max(2, Math.max(this.width, this.height)
        / (look.detail * (this.element.fine || 1) * (this.lite ? 0.7 : 1)));
      const cols = Math.max(2, Math.floor(this.width / step));
      const rows = Math.max(2, Math.floor(this.height / step));
      if (!live.canvas || live.canvas.width !== cols || live.canvas.height !== rows) {
        live.canvas = makeCanvas(cols, rows);
        live.paint = live.canvas.getContext("2d", { willReadFrequently: true });
        live.values = new Float32Array(cols * rows * STRIDE);
        const random = makeRandom(5);
        live.seeds = Float32Array.from({ length: cols * rows }, random);
      }
      const cover = Math.max(cols / video.videoWidth, rows / video.videoHeight);
      const wide = video.videoWidth * cover;
      const high = video.videoHeight * cover;
      live.paint.setTransform(live.flipped ? -1 : 1, 0, 0, 1, live.flipped ? cols : 0, 0);
      live.paint.drawImage(video, (cols - wide) / 2, (rows - high) / 2, wide, high);
      const data = live.paint.getImageData(0, 0, cols, rows).data;
      const light = new Float32Array(cols * rows);
      const histogram = new Uint32Array(64);
      for (let i = 0; i < light.length; i += 1) {
        light[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
        histogram[Math.min(63, Math.floor(light[i] * 64))] += 1;
      }
      let sum = 0;
      let low = 0;
      let top = 1;
      for (let i = 0; i < 64; i += 1) {
        sum += histogram[i];
        if (sum < light.length * 0.03) low = i / 64;
        if (sum < light.length * 0.97) top = (i + 1) / 64;
      }
      live.low += (low - live.low) * 0.1;
      live.high += (top - live.high) * 0.1;
      const span = Math.max(0.2, live.high - live.low);
      const dotColor = toRgb(look.dot);
      const left = (this.width - (cols - 1) * step) / 2;
      const start = (this.height - (rows - 1) * step) / 2;
      const { values } = live;
      for (let i = 0; i < light.length; i += 1) {
        const x = i % cols;
        const y = Math.floor(i / cols);
        const at = i * STRIDE;
        const tone = clamp((light[i] - live.low) / span);
        const cell = this.styleCell(tone, data[i * 4], data[i * 4 + 1], data[i * 4 + 2], false, step, dotColor);
        const seed = live.seeds[i];
        values[at] = left + x * step;
        values[at + 1] = start + y * step;
        values[at + 4] = cell ? cell.radius : 0;
        values[at + 5] = 0;
        values[at + 6] = seed;
        if (cell) {
          values[at + 7] = cell.color[0] / 255;
          values[at + 8] = cell.color[1] / 255;
          values[at + 9] = cell.color[2] / 255;
          values[at + 11] = cell.density;
        }
        values[at + 10] = this.signFor(seed, i);
        values[at + 12] = tone;
      }
      this.count = light.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]);
      gl.bufferData(gl.ARRAY_BUFFER, values, gl.DYNAMIC_DRAW);
    }

    signFor(seed, order) {
      const { shape } = this.options.look;
      if (shape === "letters") return order % this.glyphs.length;
      if (this.element.sprite) return Math.floor(seed * this.variants);
      if (shape === "emoji") return Math.floor(seed * this.glyphs.length);
      return 0;
    }

    styleCell(tone, r, g, b, masked, step, dotColor) {
      const { element } = this;
      const photoColors = this.options.look.colors === "photo";
      const amount = this.dark ? tone : 1 - tone;
      const floor = photoColors && !this.dark ? 0.4 : masked || photoColors ? 0.1 : 0;
      const density = floor + (1 - floor) * amount ** 1.1;
      const full = element.solid || element.strip;
      if (!element.solid && density < (element.strip ? 0.03 : 0.02)) return null;
      const radius = element.size * step * (full ? 1 : Math.sqrt(density));
      let color;
      if (photoColors) {
        const boost = element.solid || !this.dark ? 1 : Math.max(1, (90 + 165 * tone) / Math.max(1, r, g, b));
        color = [Math.min(255, r * boost), Math.min(255, g * boost), Math.min(255, b * boost)];
      } else if (element.solid) {
        color = mix(this.background, dotColor, 0.14 + 0.86 * amount ** 0.85);
      } else {
        color = this.dark && !element.strip ? mix(this.background, dotColor, 0.34 + 0.66 * tone) : dotColor;
      }
      return { radius, color, density };
    }

    puff() {
      this.wind(1);
      setTimeout(() => this.wind(0), 1100);
    }

    followTilt() {
      let base = null;
      window.addEventListener("deviceorientation", (event) => {
        if (event.gamma === null || event.beta === null) return;
        const side = (window.screen.orientation && window.screen.orientation.angle) || 0;
        const turned = Math.abs(side) === 90 || side === 270;
        const x = turned ? event.beta * (side === 90 ? 1 : -1) : event.gamma;
        const y = turned ? event.gamma * (side === 90 ? -1 : 1) : event.beta;
        if (!base) base = { x, y };
        base.x += (x - base.x) * 0.01;
        base.y += (y - base.y) * 0.01;
        this.tilt.goalX = clamp((x - base.x) / 18, -1, 1);
        this.tilt.goalY = clamp((y - base.y) / 18, -1, 1);
        this.tilt.seen = performance.now();
      });
    }

    drawDots(t, after, where) {
      const gl = this.gl;
      const look = this.options.look;
      if (!gl) {
        this.drawPlainDots(this.scenes[where.morph > 0.5 ? where.to : where.from]);
        return;
      }
      if (gl.isContextLost()) return;
      [where.from, where.to].forEach((index, side) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[index]);
        let offset = 0;
        this.places[side].forEach(([place, size]) => {
          gl.vertexAttribPointer(place, size, gl.FLOAT, false, STRIDE * 4, offset);
          offset += size * 4;
        });
      });
      const u = this.uniforms;
      const bandWidth = 150 * this.scale;
      const span = this.width + 0.45 * this.height + bandWidth * 6;
      const sweep = after > 0 ? (after % 4.6) / 3.4 : 2;
      this.pointer.power += (this.pointer.target - this.pointer.power) * 0.14;
      const age = this.shock ? (performance.now() - this.shock.start) / 1000 : -1;
      if (age > 3) this.shock = null;
      const { box } = this.scenes[where.to];
      gl.viewport(0, 0, this.width, this.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.size, this.width, this.height);
      gl.uniform2f(u.center, box.left + box.width / 2, box.top + box.height / 2);
      gl.uniform1f(u.time, this.hold ? Math.max(t, look.seconds + 1) : t);
      gl.uniform1f(u.morph, where.morph);
      gl.uniform1f(u.swirl, look.reveal === "swirl" ? 2.6 : 0);
      gl.uniform1f(u.band, sweep * span - bandWidth * 3);
      gl.uniform1f(u.band_width, bandWidth);
      gl.uniform1f(u.shimmer, look.shimmer && sweep <= 1 ? 1 : 0);
      gl.uniform1f(u.beat, look.beat && after > 0 ? heartbeat(after) : 0);
      gl.uniform1f(u.scale, this.scale);
      gl.uniform3f(u.accent, ...this.accent.map((v) => v / 255));
      gl.uniform3f(u.pointer, this.pointer.x, this.pointer.y, this.pointer.power);
      gl.uniform3f(u.shock, this.shock ? this.shock.x : 0, this.shock ? this.shock.y : 0, age);
      gl.uniform1f(u.shape, this.element.id);
      this.breeze.power += (this.breeze.target - this.breeze.power) * (this.breeze.target > this.breeze.power ? 0.09 : 0.035);
      gl.uniform1f(u.wind, this.breeze.power < 0.004 ? 0 : this.breeze.power);
      const fallen = this.fallStart === null ? -1 : (performance.now() - this.fallStart) / 1000;
      if (fallen > 4.6) this.fallStart = null;
      gl.uniform1f(u.fall, fallen > 4.6 ? -1 : fallen);
      this.party.power += (this.party.target - this.party.power) * 0.06;
      gl.uniform1f(u.party, this.party.power < 0.004 ? 0 : this.party.power);
      const guided = performance.now() - this.tilt.seen < 2500;
      const swayX = guided ? this.tilt.goalX : Math.sin(t * 0.8) * 0.5;
      const swayY = guided ? this.tilt.goalY : Math.cos(t * 0.55) * 0.2;
      this.tilt.x += (swayX - this.tilt.x) * 0.07;
      this.tilt.y += (swayY - this.tilt.y) * 0.07;
      const settle = look.depth ? smooth(after / 1.2) : 0;
      gl.uniform2f(u.tilt, this.tilt.x * settle, this.tilt.y * settle);
      gl.uniform3f(u.back, ...this.background.map((v) => v / 255));
      gl.drawArrays(gl.POINTS, 0, this.count);
    }

    drawPlainDots(scene) {
      if (this.plain === scene) return;
      this.plain = scene;
      const context = this.dotCanvas.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, this.width, this.height);
      const v = scene.values;
      for (let i = 0; i < v.length; i += STRIDE) {
        context.fillStyle = css([v[i + 7] * 255, v[i + 8] * 255, v[i + 9] * 255]);
        context.beginPath();
        context.arc(v[i], v[i + 1], v[i + 4], 0, Math.PI * 2);
        context.fill();
      }
    }

    drawBursts() {
      const context = this.context;
      const now = performance.now();
      this.bursts = this.bursts.filter((item) => now - item.start < 1500);
      this.bursts.forEach((item) => {
        const age = (now - item.start) / 1000;
        const travel = 1 - Math.exp(-age * 3);
        const x = item.x + Math.cos(item.angle) * item.speed * travel;
        const y = item.y + Math.sin(item.angle) * item.speed * travel + 120 * this.scale * age * age;
        const side = item.sprite.width * item.size;
        context.globalAlpha = smooth((1.5 - age) / 0.7);
        context.drawImage(item.sprite, x - side / 2, y - side / 2, side, side);
      });
      context.globalAlpha = 1;
    }

    burst(x, y) {
      const start = performance.now();
      this.shock = { x, y, start };
      if (!this.floaters.length || this.bursts.length > 90) return;
      for (let i = 0; i < 18; i += 1) {
        this.bursts.push({
          x, y, start,
          angle: (i / 18) * Math.PI * 2 + Math.random() * 0.3,
          speed: (110 + 170 * Math.random()) * this.scale,
          size: 0.8 + Math.random(),
          sprite: this.floaters[Math.floor(Math.random() * this.floaters.length)].sprite,
        });
      }
    }

    render(t) {
      this.time = t;
      if (this.live) this.readLive();
      const context = this.context;
      const look = this.options.look;
      const where = this.locate(t);
      const after = t - this.revealEnd;
      const fade = smooth(after / 1.5);
      const fallen = this.fallStart === null ? 9 : (performance.now() - this.fallStart) / 1000;
      const standing = Math.max(1 - smooth(fallen / 0.6), smooth((fallen - 3.4) / 0.8));
      const pair = where.from === where.to
        ? [[this.scenes[where.to], 1]]
        : [[this.scenes[where.from], 1 - where.morph], [this.scenes[where.to], where.morph]];
      const current = pair[pair.length - 1][0];
      const masked = pair.every(([scene]) => scene.masked);
      this.textScene = where.morph > 0 && where.morph < 0.5 ? pair[0][0] : current;
      this.drawDots(t, after, where);
      context.clearRect(0, 0, this.width, this.height);
      if (fade > 0 && masked) {
        this.drawFloaters(t, fade);
        context.globalCompositeOperation = "destination-out";
        pair.forEach(([scene, share]) => {
          context.globalAlpha = share * standing;
          context.drawImage(scene.silhouette, scene.box.left, scene.box.top, scene.box.width, scene.box.height);
        });
        context.globalAlpha = 1;
      }
      if (fade > 0) {
        context.globalCompositeOperation = "destination-over";
        pair.forEach(([scene, share]) => {
          context.globalAlpha = share * fade * standing * (this.dark ? 0.2 : 0.16) * (look.beat ? 0.55 + 0.45 * heartbeat(after) : 0.75);
          context.drawImage(scene.halo, 0, 0, this.width, this.height);
        });
        context.globalAlpha = 1;
      }
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = css(this.background);
      context.fillRect(0, 0, this.width, this.height);
      context.globalCompositeOperation = "source-over";
      context.drawImage(this.dotCanvas, 0, 0);
      if (fade > 0 && !masked) this.drawFloaters(t, fade);
      if (fade > 0) this.drawSecret(current);
      if (this.bursts.length) this.drawBursts();
      const base = this.hold !== null ? this.revealEnd : null;
      if (pair.length > 1) {
        const [old] = pair[0];
        this.drawText(old, 999, 1 - clamp(where.morph * 4));
      }
      this.drawText(current, t - (base ?? current.settled) - 0.4, 1);
      if (this.options.mark) this.drawMark(smooth(after / 1.5));
    }

    drawMark(alpha) {
      const context = this.context;
      context.globalAlpha = alpha * 0.8;
      context.font = `600 ${this.width * 0.024}px "Hind Siliguri", sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = css(mix(this.background, toRgb(this.options.look.dot), 0.75));
      context.fillText(this.options.mark, this.width / 2, this.height - this.width * 0.034);
      context.globalAlpha = 1;
    }

    watchPace(now) {
      const pace = this.pace;
      if (!pace) {
        this.pace = { frames: 0, start: now, last: now };
        return;
      }
      if (now - pace.last > 400) {
        this.pace = null;
        return;
      }
      pace.last = now;
      pace.frames += 1;
      if (pace.frames < 50) return;
      const average = (now - pace.start) / pace.frames;
      this.pace = null;
      if (average < 45) return;
      this.lite = true;
      const elapsed = this.time;
      if (this.box) this.box();
      this.build();
      this.start = performance.now() - elapsed * 1000;
    }

    play({ from = 0, still = false, hold = null } = {}) {
      this.stop();
      this.hold = hold;
      if (still) {
        this.render(this.textEnd);
        return;
      }
      this.running = true;
      this.start = performance.now() - from * 1000;
      this.ended = from >= this.textEnd;
      this.frame = requestAnimationFrame(this.tick);
    }

    tick(now) {
      if (!this.running) return;
      const t = Math.max(0, (now - this.start) / 1000);
      this.render(t);
      if (this.options.canSlow && !this.lite) this.watchPace(now);
      if (!this.ended && t >= this.textEnd) {
        this.ended = true;
        if (this.options.onEnd) this.options.onEnd();
      }
      this.frame = requestAnimationFrame(this.tick);
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.frame);
    }

    followPointer() {
      const locate = (event) => {
        const box = this.canvas.getBoundingClientRect();
        return [((event.clientX - box.left) / box.width) * this.width, ((event.clientY - box.top) / box.height) * this.height];
      };
      const move = (event) => {
        [this.pointer.x, this.pointer.y] = locate(event);
        this.pointer.target = 1;
        if (event.pointerType === "mouse") {
          this.tilt.goalX = clamp((this.pointer.x / this.width) * 2 - 1, -1, 1);
          this.tilt.goalY = clamp((this.pointer.y / this.height) * 2 - 1, -1, 1);
          this.tilt.seen = performance.now();
        }
      };
      this.canvas.addEventListener("pointermove", move);
      this.canvas.addEventListener("click", (event) => {
        if (this.time > this.revealEnd && this.running) this.burst(...locate(event));
      });
      ["pointerleave", "pointerup", "pointercancel"].forEach((name) => {
        this.canvas.addEventListener(name, () => { this.pointer.target = 0; });
      });
    }

    fillBox(element) {
      const measure = () => {
        const ratio = Math.min(this.lite ? 1.3 : 2, window.devicePixelRatio || 1);
        const width = Math.round(element.clientWidth * ratio);
        const height = Math.round(element.clientHeight * ratio);
        if (width > 50 && height > 50) this.resize(width, height);
      };
      this.box = measure;
      let timer;
      new ResizeObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(measure, 120);
      }).observe(element);
      measure();
    }

    destroy() {
      this.stop();
      const extension = this.gl && this.gl.getExtension("WEBGL_lose_context");
      if (extension) extension.loseContext();
    }

    static loadImage(url) {
      return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(t("The photo could not be loaded. Reload the page.")));
        image.src = url;
      });
    }
  }

  DotShow.calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  DotShow.weak = () => Boolean((navigator.deviceMemory && navigator.deviceMemory <= 2)
    || (navigator.connection && navigator.connection.saveData));
  window.DotShow = DotShow;
})();
