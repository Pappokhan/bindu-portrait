"use strict";

(() => {
  const TAU = Math.PI * 2;
  const tone = (shade, gloss = 0) => `rgb(${Math.round(shade * 204)},${Math.round(gloss * 255)},0)`;

  const shape = (paint, points, fill) => {
    paint.beginPath();
    points.forEach(([x, y], i) => (i ? paint.lineTo(x, y) : paint.moveTo(x, y)));
    paint.closePath();
    paint.fillStyle = fill;
    paint.fill();
  };
  const disc = (paint, x, y, radius, fill) => {
    paint.beginPath();
    paint.arc(x, y, radius, 0, TAU);
    paint.fillStyle = fill;
    paint.fill();
  };
  const oval = (paint, x, y, wide, high, turn, fill) => {
    paint.beginPath();
    paint.ellipse(x, y, wide, high, turn, 0, TAU);
    paint.fillStyle = fill;
    paint.fill();
  };
  const around = (count, radius, start = 0) => Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * TAU;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  const cut = (paint, draw) => {
    paint.globalCompositeOperation = "destination-out";
    draw();
    paint.globalCompositeOperation = "source-over";
  };

  window.SPRITES = {
    hexagon: { draw: (paint) => shape(paint, around(6, 0.98, TAU / 12), tone(1)) },
    plus: {
      draw: (paint) => {
        paint.fillStyle = tone(1);
        paint.beginPath();
        paint.roundRect(-0.3, -0.92, 0.6, 1.84, 0.12);
        paint.roundRect(-0.92, -0.3, 1.84, 0.6, 0.12);
        paint.fill();
      },
    },
    drop: {
      draw: (paint) => {
        paint.beginPath();
        paint.moveTo(0, -0.98);
        paint.bezierCurveTo(0.2, -0.45, 0.72, -0.1, 0.72, 0.3);
        paint.bezierCurveTo(0.72, 0.72, 0.4, 0.98, 0, 0.98);
        paint.bezierCurveTo(-0.4, 0.98, -0.72, 0.72, -0.72, 0.3);
        paint.bezierCurveTo(-0.72, -0.1, -0.2, -0.45, 0, -0.98);
        paint.fillStyle = tone(1);
        paint.fill();
        oval(paint, -0.3, 0.38, 0.13, 0.28, 0.35, tone(1.1, 0.7));
      },
    },
    moon: {
      draw: (paint) => {
        disc(paint, 0, 0, 0.95, tone(1));
        cut(paint, () => disc(paint, 0.42, -0.2, 0.76, "#000"));
      },
    },
    leaf: {
      variants: 6,
      draw: (paint, kind) => {
        paint.rotate((kind / 6) * TAU + 0.3);
        paint.beginPath();
        paint.moveTo(0, -0.98);
        paint.bezierCurveTo(0.75, -0.5, 0.68, 0.4, 0, 0.98);
        paint.bezierCurveTo(-0.68, 0.4, -0.75, -0.5, 0, -0.98);
        paint.fillStyle = tone(1);
        paint.fill();
        paint.strokeStyle = tone(0.55);
        paint.lineWidth = 0.08;
        paint.beginPath();
        paint.moveTo(0, -0.7);
        paint.lineTo(0, 0.98);
        [-0.3, 0.05, 0.4].forEach((y) => {
          paint.moveTo(-0.34, y - 0.22);
          paint.lineTo(0, y);
          paint.lineTo(0.34, y - 0.22);
        });
        paint.stroke();
      },
    },
    butterfly: {
      variants: 5,
      draw: (paint, kind) => {
        paint.rotate((kind - 2) * 0.32);
        [-1, 1].forEach((side) => {
          oval(paint, side * 0.48, -0.34, 0.5, 0.42, side * -0.6, tone(1));
          oval(paint, side * 0.38, 0.4, 0.36, 0.38, side * 0.5, tone(0.82));
          disc(paint, side * 0.55, -0.38, 0.14, tone(1.15, 0.4));
        });
        oval(paint, 0, 0.02, 0.09, 0.62, 0, tone(0.4));
        paint.strokeStyle = tone(0.5);
        paint.lineWidth = 0.06;
        paint.beginPath();
        paint.moveTo(-0.28, -0.95);
        paint.quadraticCurveTo(-0.06, -0.8, 0, -0.52);
        paint.quadraticCurveTo(0.06, -0.8, 0.28, -0.95);
        paint.stroke();
      },
    },
    snowflake: {
      draw: (paint) => {
        paint.strokeStyle = tone(1);
        paint.lineWidth = 0.15;
        paint.lineCap = "round";
        for (let i = 0; i < 6; i += 1) {
          paint.beginPath();
          paint.moveTo(0, 0);
          paint.lineTo(0, -0.88);
          paint.moveTo(-0.28, -0.8);
          paint.lineTo(0, -0.52);
          paint.lineTo(0.28, -0.8);
          paint.stroke();
          paint.rotate(TAU / 6);
        }
      },
    },
    note: {
      variants: 2,
      draw: (paint, kind) => {
        paint.strokeStyle = tone(1);
        paint.lineWidth = 0.16;
        if (kind) {
          oval(paint, -0.5, 0.62, 0.34, 0.25, -0.35, tone(1));
          oval(paint, 0.5, 0.46, 0.34, 0.25, -0.35, tone(1));
          paint.beginPath();
          paint.moveTo(-0.24, 0.6);
          paint.lineTo(-0.24, -0.66);
          paint.moveTo(0.76, 0.44);
          paint.lineTo(0.76, -0.82);
          paint.stroke();
          shape(paint, [[-0.32, -0.8], [0.84, -0.96], [0.84, -0.6], [-0.32, -0.44]], tone(1));
        } else {
          oval(paint, -0.2, 0.62, 0.42, 0.3, -0.35, tone(1));
          paint.beginPath();
          paint.moveTo(0.13, 0.6);
          paint.lineTo(0.13, -0.9);
          paint.quadraticCurveTo(0.3, -0.45, 0.72, -0.3);
          paint.quadraticCurveTo(0.68, 0, 0.55, 0.14);
          paint.stroke();
        }
      },
    },
    bubble: {
      draw: (paint) => {
        paint.globalAlpha = 0.45;
        disc(paint, 0, 0, 0.9, tone(0.9));
        paint.globalAlpha = 1;
        paint.strokeStyle = tone(1.1, 0.1);
        paint.lineWidth = 0.13;
        paint.beginPath();
        paint.arc(0, 0, 0.88, 0, TAU);
        paint.stroke();
        oval(paint, -0.38, -0.42, 0.24, 0.14, -0.75, tone(1.25, 1));
        disc(paint, 0.42, 0.44, 0.09, tone(1.2, 0.7));
      },
    },
    flame: {
      draw: (paint) => {
        paint.beginPath();
        paint.moveTo(0.05, -0.98);
        paint.bezierCurveTo(0.15, -0.5, 0.72, -0.2, 0.68, 0.38);
        paint.bezierCurveTo(0.64, 0.8, 0.32, 0.98, 0, 0.98);
        paint.bezierCurveTo(-0.36, 0.98, -0.68, 0.76, -0.68, 0.34);
        paint.bezierCurveTo(-0.68, 0, -0.42, -0.16, -0.36, -0.42);
        paint.bezierCurveTo(-0.2, -0.3, -0.14, -0.2, -0.12, -0.06);
        paint.bezierCurveTo(0.08, -0.32, 0.12, -0.62, 0.05, -0.98);
        paint.fillStyle = tone(0.95);
        paint.fill();
        paint.beginPath();
        paint.moveTo(0.04, 0.02);
        paint.bezierCurveTo(0.12, 0.28, 0.36, 0.36, 0.32, 0.62);
        paint.bezierCurveTo(0.28, 0.86, -0.28, 0.86, -0.32, 0.6);
        paint.bezierCurveTo(-0.34, 0.36, -0.04, 0.3, 0.04, 0.02);
        paint.fillStyle = tone(1.25, 0.55);
        paint.fill();
      },
    },
    sequin: {
      variants: 6,
      draw: (paint, kind) => {
        paint.rotate((kind / 6) * TAU);
        const rim = around(12, 0.97);
        rim.forEach((point, i) => {
          const next = rim[(i + 1) % 12];
          shape(paint, [[0, 0], point, next], tone(0.72 + 0.4 * Math.abs(Math.sin(i * 1.7)), i === 1 || i === 2 ? 0.75 : 0));
        });
        disc(paint, 0, 0, 0.14, tone(0.3));
      },
    },
    button: {
      variants: 4,
      draw: (paint, kind) => {
        disc(paint, 0, 0, 0.95, tone(0.78));
        disc(paint, -0.03, -0.04, 0.88, tone(1.02));
        disc(paint, 0, 0, 0.66, tone(0.8));
        disc(paint, 0.03, 0.04, 0.63, tone(0.98));
        paint.strokeStyle = tone(1.2, 0.5);
        paint.lineWidth = 0.08;
        paint.beginPath();
        paint.arc(0, 0, 0.78, 3.5, 4.6);
        paint.stroke();
        paint.rotate(kind * 0.4);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => disc(paint, x * 0.2, y * 0.2, 0.12, tone(0.28)));
      },
    },
    gem: {
      draw: (paint) => {
        const rim = around(8, 0.98, TAU / 16);
        const table = around(8, 0.52, TAU / 16);
        rim.forEach((point, i) => {
          const j = (i + 1) % 8;
          const shade = 0.62 + 0.5 * Math.max(0, Math.cos(((i - 4.5) / 8) * TAU));
          shape(paint, [point, rim[j], table[j], table[i]], tone(shade, i === 5 ? 0.35 : 0));
        });
        shape(paint, table, tone(1.05, 0.08));
        shape(paint, [table[4], table[5], table[6], [0, 0]], tone(1.2, 0.35));
      },
    },
    knit: {
      draw: (paint) => {
        [-1, 1].forEach((side) => {
          oval(paint, side * 0.46, 0, 0.36, 1.04, side * 0.42, tone(0.66));
          oval(paint, side * 0.46 - 0.04, -0.03, 0.28, 0.96, side * 0.42, tone(1.02));
          paint.strokeStyle = tone(0.8);
          paint.lineWidth = 0.05;
          paint.beginPath();
          paint.moveTo(side * 0.68, -0.68);
          paint.lineTo(side * 0.24, 0.66);
          paint.stroke();
        });
      },
    },
    kantha: {
      variants: 3,
      draw: (paint, kind) => {
        paint.rotate((kind - 1) * 0.12);
        paint.fillStyle = tone(0.75);
        paint.beginPath();
        paint.roundRect(-0.96, -0.24, 1.92, 0.54, 0.26);
        paint.fill();
        paint.fillStyle = tone(1.05);
        paint.beginPath();
        paint.roundRect(-0.94, -0.28, 1.88, 0.42, 0.21);
        paint.fill();
        paint.strokeStyle = tone(0.85);
        paint.lineWidth = 0.05;
        paint.beginPath();
        [-0.6, -0.2, 0.2, 0.6].forEach((x) => {
          paint.moveTo(x - 0.08, 0.12);
          paint.lineTo(x + 0.08, -0.26);
        });
        paint.stroke();
      },
    },
    alpona: {
      draw: (paint) => {
        for (let i = 0; i < 8; i += 1) {
          paint.beginPath();
          paint.moveTo(0, -0.3);
          paint.bezierCurveTo(0.3, -0.5, 0.2, -0.82, 0, -0.98);
          paint.bezierCurveTo(-0.2, -0.82, -0.3, -0.5, 0, -0.3);
          paint.fillStyle = tone(1);
          paint.fill();
          paint.rotate(TAU / 16);
          disc(paint, 0, -0.84, 0.08, tone(1));
          paint.rotate(TAU / 16);
        }
        disc(paint, 0, 0, 0.26, tone(1));
        cut(paint, () => disc(paint, 0, 0, 0.17, "#000"));
        disc(paint, 0, 0, 0.1, tone(1));
      },
    },
  };
})();
