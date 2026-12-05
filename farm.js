// The image is painted from a fixed orthographic camera. Small reusable pig
// meshes are rasterized once; their joints and poses are animated on the table.
const TAU = Math.PI * 2;
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => {
  n = clamp(n);
  return n * n * (3 - 2 * n);
};
const wave = (n) => Math.sin(clamp(n) * Math.PI);

function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

function polygon(c, pts, fill, stroke, width = 1) {
  c.beginPath();
  c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

function line(c, pts, color, width) {
  c.beginPath();
  c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.stroke();
}

function oval(c, x, y, rx, ry, fill, angle = 0) {
  if (rx <= 0 || ry <= 0) return;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function shade(hex, f) {
  const v = parseInt(hex.slice(1), 16);
  const colors = [v >> 16, (v >> 8) & 255, v & 255].map((n) =>
    Math.round(Math.max(0, Math.min(255, n * f))),
  );
  return "rgb(" + colors.join(",") + ")";
}

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function landscape(w, h, dpr, side) {
  const c = surface(w * dpr, h * dpr),
    g = c.getContext("2d");
  g.scale(dpr, dpr);
  const own = side === "own",
    rnd = rng(own ? 179 : 832);
  const sky = g.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, own ? "#b6dadd" : "#eac6a1");
  sky.addColorStop(1, own ? "#f4eecd" : "#fff0cf");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const sunX = w * (own ? 0.18 : 0.79),
    sunY = h * 0.23;
  oval(g, sunX, sunY, h * 0.16, h * 0.16, own ? "#f6efc977" : "#ffecb677");
  oval(g, sunX, sunY, h * 0.115, h * 0.115, own ? "#fff2c9" : "#fff2c6");
  function cloud(x, y, size) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.fillStyle = "#fff8e9bf";
    g.beginPath();
    g.moveTo(-33, 4);
    g.bezierCurveTo(-33, -1, -28, -3, -22, -3);
    g.bezierCurveTo(-20, -14, -8, -15, -1, -8);
    g.bezierCurveTo(8, -16, 18, -9, 20, -4);
    g.bezierCurveTo(28, -7, 38, 0, 35, 4);
    g.closePath();
    g.fill();
    g.restore();
  }
  for (let i = 0; i < 4; i++)
    cloud(
      w * ((i + 0.15 + rnd() * 0.45) / 4),
      h * (0.04 + rnd() * 0.22),
      Math.min(1, h / 145) * (0.52 + rnd() * 0.38),
    );
  function hill(y, a, phase, color) {
    const p = [
      [-1, h],
      [-1, h * y],
    ];
    for (let n = 0; n <= 100; n++) {
      const u = n / 100;
      p.push([
        w * u,
        h *
          (y +
            a *
              (Math.sin(u * 10 + phase) * 0.7 +
                Math.sin(u * 19 + phase * 1.76) * 0.24 +
                Math.sin(u * 31 + phase) * 0.09)),
      ]);
    }
    p.push([w + 1, h]);
    polygon(g, p, color);
  }
  hill(0.39, 0.105, own ? 0.2 : 1.6, own ? "#a6c6b3" : "#d4b69c");
  hill(0.46, 0.09, own ? 3.5 : 4.7, own ? "#81ab91" : "#bcab8e");
  // A distant hamlet and pointed orchard mark the skyline, distinct from a pig's own shelter.
  function tree(x, y, s) {
    g.fillStyle = own ? "#738973" : "#91856b";
    g.fillRect(x - s * 0.045, y - s * 0.7, s * 0.09, s * 0.76);
    polygon(
      g,
      [
        [x - s * 0.28, y - s * 0.22],
        [x - s * 0.2, y - s * 0.64],
        [x + s * 0.02, y - s],
        [x + s * 0.24, y - s * 0.68],
        [x + s * 0.32, y - s * 0.26],
        [x + s * 0.07, y - s * 0.15],
      ],
      own ? "#638d77" : "#969573",
    );
    polygon(
      g,
      [
        [x + s * 0.02, y - s],
        [x + s * 0.24, y - s * 0.68],
        [x + s * 0.32, y - s * 0.26],
        [x + s * 0.03, y - s * 0.17],
        [x + s * 0.1, y - s * 0.63],
      ],
      own ? "#577d6a" : "#81896d",
    );
  }
  for (let i = 0; i < 15; i++) {
    const x = own ? 0.72 + rnd() * 0.27 : rnd() * 0.27;
    tree(w * x, h * (0.44 + rnd() * 0.07), h * (0.08 + rnd() * 0.13));
  }
  const hx = w * (own ? 0.77 : 0.2),
    hy = h * 0.48,
    hs = Math.min(h * 0.16, w * 0.054);
  g.save();
  g.translate(hx, hy);
  g.scale(hs, hs);
  polygon(
    g,
    [
      [-0.84, -0.35],
      [-0.43, -0.67],
      [0.12, -0.36],
      [0.12, 0.03],
      [-0.84, 0.03],
    ],
    own ? "#e0c8a6" : "#e6c6a1",
  );
  polygon(
    g,
    [
      [-0.91, -0.36],
      [-0.46, -0.77],
      [0.16, -0.38],
      [0.09, -0.3],
      [-0.44, -0.61],
      [-0.79, -0.29],
    ],
    own ? "#987c70" : "#af7964",
  );
  g.fillStyle = "#a18c76";
  g.fillRect(-0.58, -0.27, 0.25, 0.3);
  if (!own) {
    polygon(
      g,
      [
        [0.3, 0.02],
        [0.34, -0.65],
        [0.53, -0.65],
        [0.59, 0.02],
      ],
      "#c6baa0",
    );
    polygon(
      g,
      [
        [0.28, -0.64],
        [0.44, -0.88],
        [0.56, -0.66],
      ],
      "#9b7868",
    );
  }
  g.restore();
  hill(0.51, 0.045, own ? 2 : 5.5, own ? "#b7c590" : "#d7c58c");
  // Curving lines of crops and an unbroken pasture visually unite the pens.
  g.save();
  g.globalAlpha = 0.46;
  for (let n = 0; n < 8; n++) {
    const x = w * (n / 7 - 0.03);
    g.beginPath();
    g.moveTo(x, h * 0.51);
    g.quadraticCurveTo(x + w * 0.04, h * 0.56, x + w * 0.1, h * 0.65);
    g.strokeStyle = own ? "#93ab78" : "#b8a36d";
    g.lineWidth = 1.5;
    g.stroke();
  }
  g.restore();
  const lawn = g.createLinearGradient(0, h * 0.52, 0, h);
  lawn.addColorStop(0, own ? "#adc893" : "#c6c18d");
  lawn.addColorStop(0.6, own ? "#b6cb91" : "#d2c58b");
  lawn.addColorStop(1, own ? "#a2bb82" : "#c1af7e");
  hill(0.59, 0.035, own ? 0.8 : 3.7, lawn);
  const fy = h * 0.54;
  const postW = Math.max(2, Math.min(w * 0.005, h * 0.026)),
    margin = w * 0.026;
  const dx = Math.max(28, Math.min(79, w * 0.094));
  const fenceY = (x) => fy + Math.sin((x / w) * 8 + (own ? 2 : 0)) * h * 0.013;
  for (let x = margin - dx; x < w; x += dx) {
    const y = fenceY(x),
      next = fenceY(x + dx),
      fh = h * 0.082;
    line(
      g,
      [
        [x, y - fh * 0.35],
        [x + dx, next - fh * 0.35],
      ],
      own ? "#a9a482" : "#b3a281",
      postW * 0.66,
    );
    line(
      g,
      [
        [x, y - fh * 0.83],
        [x + dx, next - fh * 0.83],
      ],
      own ? "#efe0b6" : "#f6ddaf",
      postW * 0.92,
    );
    polygon(
      g,
      [
        [x - postW * 0.5, y],
        [x - postW * 0.5, y - fh],
        [x, y - fh - postW * 0.4],
        [x + postW * 0.5, y - fh],
        [x + postW * 0.5, y],
      ],
      own ? "#e6d5ac" : "#eed4a8",
    );
  }
  // A few low flowers, pebbles and tufts add scale without competing with the pigs.
  for (let i = 0; i < Math.max(40, w * 0.18); i++) {
    const x = rnd() * w,
      y = h * (0.61 + rnd() * 0.39),
      size = (0.35 + rnd()) * (y / h) * Math.min(1.4, h / 140);
    if (i % 9 === 0) {
      line(
        g,
        [
          [x - 2 * size, y - 2 * size],
          [x, y],
          [x + 1.5 * size, y - 3 * size],
        ],
        own ? "#789765" : "#a59b6b",
        Math.max(0.7, size * 0.8),
      );
      if (i % 3 === 0)
        oval(g, x + 1.5 * size, y - 3.4 * size, size, size * 0.9, i % 2 ? "#f8e6b2" : "#fff1cf");
    } else {
      oval(
        g,
        x,
        y,
        1.7 * size,
        0.55 * size,
        own ? (i % 2 ? "#9bb982" : "#cfdaa4") : i % 2 ? "#bdb380" : "#e0d49f",
        -0.15,
      );
    }
  }
  return c;
}

const pitch = 0.19,
  cp = Math.cos(pitch),
  sp = Math.sin(pitch);
function project(x, y, z, yaw) {
  const ca = Math.cos(yaw),
    sa = Math.sin(yaw);
  const xx = x * ca + z * sa,
    zz = z * ca - x * sa;
  return [xx, -y * cp + zz * sp, y * sp + zz * cp];
}

function collectFace(faces, vertices, color, yaw) {
  const p = vertices.map((v) => project(v[0], v[1], v[2], yaw));
  const a = p[0],
    b = p[1],
    c = p[2],
    ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2];
  let nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  const n = Math.hypot(nx, ny, nz) || 1;
  if (nz >= 0) return; // Winding faces away from this camera.
  nx /= -n;
  ny /= -n;
  nz /= -n;
  const light = Math.max(-0.75, -0.36 * nx - 0.67 * ny + 0.51 * nz);
  faces.push({
    p,
    color: shade(color, 0.867 + 0.235 * light),
    depth: p.reduce((s, v) => s + v[2], 0) / p.length,
  });
}

function egg(faces, center, radii, color, yaw, segments = 12, rings = 8) {
  const [x, y, z] = center,
    [rx, ry, rz] = radii;
  const grid = [];
  for (let j = 0; j <= rings; j++) {
    const lat = Math.PI * (j / rings - 0.5),
      cl = Math.cos(lat),
      sl = Math.sin(lat),
      row = [];
    for (let i = 0; i < segments; i++) {
      const a = (TAU * i) / segments;
      row.push([x + rx * cl * Math.cos(a), y + ry * sl, z + rz * cl * Math.sin(a)]);
    }
    grid.push(row);
  }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < segments; i++) {
      const k = (i + 1) % segments;
      const v =
        j === 0
          ? [grid[j][i], grid[j + 1][i], grid[j + 1][k]]
          : j === rings - 1
            ? [grid[j][i], grid[j + 1][i], grid[j][k]]
            : [grid[j][i], grid[j + 1][i], grid[j + 1][k], grid[j][k]];
      collectFace(faces, v, color, yaw);
    }
}
function paintFaces(g, faces) {
  faces.sort((a, b) => a.depth - b.depth);
  g.lineJoin = "round";
  for (const f of faces)
    polygon(
      g,
      f.p.map((v) => [v[0], v[1]]),
      f.color,
      f.color,
      0.0055,
    );
}

// Deposits follow the rounded surface of the mesh. A lopsided edge looks
// like wet mud at phone size and keeps the facets of the underlying shape.
function decal(g, center, radii, yaw, angle, latitude, radiusX, radiusY, fill, seed) {
  const pts = [];
  for (let i = 0; i < 30; i++) {
    const t = (TAU * i) / 30;
    const r = 1 + 0.12 * Math.cos(t * 3 + seed) + 0.17 * Math.sin(t * 5 + seed * 0.7);
    const a = angle + Math.cos(t) * r * radiusX,
      b = latitude + Math.sin(t) * r * radiusY;
    const p = project(
      center[0] + radii[0] * Math.cos(b) * Math.cos(a),
      center[1] + radii[1] * Math.sin(b),
      center[2] + radii[2] * Math.cos(b) * Math.sin(a),
      yaw,
    );
    pts.push(p.slice(0, 2));
  }
  polygon(g, pts, fill);
}

const spriteCache = new Map();
const spriteScale = 96;
const bodyYaw = 0.79;
const faceYaw = 0.3;
const earAnchor = (side) => project(side * 0.48, 1.49, 0.5, faceYaw);

// The rim curls toward the viewer. Keeping the inner pad inset gives the ear
// a soft, folded silhouette that survives downsampling on a five-pig farm.
function drawEar(g, side, dirty) {
  const [x, y] = earAnchor(side);
  g.save();
  g.translate(x, y);
  g.scale(side * (side === 1 ? 0.91 : 1), 1);
  g.beginPath();
  g.moveTo(-0.19, 0.01);
  g.bezierCurveTo(-0.15, -0.22, -0.025, -0.39, 0.115, -0.36);
  g.bezierCurveTo(0.25, -0.325, 0.44, -0.075, 0.5, 0.09);
  g.bezierCurveTo(0.55, 0.24, 0.43, 0.215, 0.18, 0.105);
  g.bezierCurveTo(0.04, 0.025, -0.1, 0.16, -0.19, 0.01);
  const rim = g.createLinearGradient(0, -0.35, 0.24, 0.16);
  rim.addColorStop(0, dirty ? "#d9a282" : "#ffc5b4");
  rim.addColorStop(1, dirty ? "#a56555" : "#dc898d");
  g.fillStyle = rim;
  g.fill();
  g.beginPath();
  g.moveTo(-0.1, -0.035);
  g.bezierCurveTo(-0.03, -0.21, 0.08, -0.265, 0.19, -0.18);
  g.bezierCurveTo(0.31, -0.075, 0.403, 0.07, 0.42, 0.13);
  g.bezierCurveTo(0.15, -0.004, 0.07, -0.077, -0.1, -0.035);
  g.fillStyle = dirty ? "#b77468" : "#eb9097";
  g.fill();
  g.restore();
}

function sprite(dirty, part) {
  const key = Number(dirty) + part;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = surface(3.8 * spriteScale, 3.4 * spriteScale),
    g = c.getContext("2d");
  g.translate(1.9 * spriteScale, 2.55 * spriteScale);
  g.scale(spriteScale, spriteScale);
  const faces = [];
  if (part === "body") {
    for (const x of [-0.4, 0.4])
      for (const z of [-0.56, 0.34]) {
        egg(faces, [x, 0.255, z], [0.168, 0.23, 0.17], dirty ? "#ba8966" : "#f3ada4", bodyYaw);
        egg(faces, [x, 0.095, z + 0.025], [0.15, 0.085, 0.15], dirty ? "#805b4e" : "#c18b88", bodyYaw);
      }
    const body = [0, 0.76, -0.22],
      radii = [0.72, 0.61, 0.92];
    egg(faces, body, radii, dirty ? "#b18360" : "#ffbcb0", bodyYaw, 20, 14);
    paintFaces(g, faces);
    if (dirty) {
      decal(g, body, radii, bodyYaw, 3.43, 0.29, 0.52, 0.37, "#795239", 2);
      decal(g, body, radii, bodyYaw, 2.96, -0.34, 0.48, 0.25, "#906344", 4);
      decal(g, body, radii, bodyYaw, 3.12, 0.94, 0.32, 0.15, "#956948", 1);
    }
  } else if (part === "head") {
    const face = [0, 1.02, 0.54],
      radii = [0.765, 0.665, 0.59];
    egg(faces, face, radii, dirty ? "#ce9a76" : "#ffcab9", faceYaw, 24, 16);
    paintFaces(g, faces);
    if (dirty) {
      decal(g, face, radii, faceYaw, 2.23, 0.91, 0.63, 0.38, "#855b40", 7);
      decal(g, face, radii, faceYaw, 2.95, -0.18, 0.29, 0.23, "#976749", 3);
    }
    const [tuftX, tuftY] = project(-0.12, 1.645, 0.54, faceYaw);
    g.save();
    g.translate(tuftX, tuftY);
    g.beginPath();
    g.moveTo(-0.095, 0.035);
    g.bezierCurveTo(-0.14, -0.005, -0.13, -0.083, -0.175, -0.12);
    g.quadraticCurveTo(-0.07, -0.118, -0.017, -0.042);
    g.quadraticCurveTo(-0.049, -0.131, -0.015, -0.165);
    g.bezierCurveTo(0.006, -0.1, 0.096, -0.078, 0.094, 0.014);
    g.quadraticCurveTo(0.016, 0.062, -0.095, 0.035);
    g.fillStyle = dirty ? "#bf8a68" : "#f3b3a4";
    g.fill();
    g.restore();
    for (const side of [-1, 1]) {
      const [x, y] = project(side * 0.47, 0.96, 0.956, faceYaw);
      const blush = g.createRadialGradient(x, y, 0, x, y, 0.184);
      blush.addColorStop(0, dirty ? "#d98d76" : "#f38e97");
      blush.addColorStop(0.42, dirty ? "#de978180" : "#f28b928f");
      blush.addColorStop(1, dirty ? "#d98d7600" : "#f38e9700");
      g.save();
      g.translate(x, y);
      g.scale(side === 1 ? 0.83 : 1, 0.73);
      g.translate(-x, -y);
      oval(g, x, y, 0.185, 0.185, blush);
      g.restore();
      oval(g, x - 0.026, y + 0.014, 0.014, 0.012, dirty ? "#af7561" : "#df9090");
      oval(g, x + 0.017, y + 0.02, 0.011, 0.01, dirty ? "#af7561" : "#df9090");
    }
    // The small open smile sits underneath the snout and stays visible when the pig blinks.
    const [mx, my] = project(-0.031, 0.685, 1.034, faceYaw);
    g.save();
    g.translate(mx, my);
    g.beginPath();
    g.moveTo(-0.18, -0.055);
    g.bezierCurveTo(-0.085, 0.13, 0.097, 0.125, 0.168, -0.07);
    g.quadraticCurveTo(0.004, 0.044, -0.18, -0.055);
    g.fillStyle = "#794749";
    g.fill();
    oval(g, 0.015, 0.06, 0.06, 0.018, "#efa39b");
    g.restore();
  } else if (part === "snout") {
    const [sx, sy] = project(0, 0.91, 1.12, faceYaw);
    g.save();
    g.translate(sx, sy);
    g.rotate(-0.035);
    oval(g, -0.006, 0.035, 0.31, 0.195, dirty ? "#a66e61" : "#df9490");
    const nose = g.createLinearGradient(0, -0.18, 0, 0.18);
    nose.addColorStop(0, dirty ? "#efb49d" : "#ffc0ba");
    nose.addColorStop(1, dirty ? "#cd8c79" : "#f0989b");
    oval(g, 0, -0.004, 0.309, 0.188, nose);
    for (const side of [-1, 1]) {
      oval(g, side * 0.114, 0.005, 0.046, 0.06, dirty ? "#905a52" : "#a75d63", side * 0.2);
    }
    oval(g, -0.064, -0.116, 0.077, 0.019, dirty ? "#f8c9ad" : "#ffded1", -0.1);
    g.restore();
  } else {
    drawEar(g, part === "earNear" ? -1 : 1, dirty);
  }
  spriteCache.set(key, c);
  return c;
}
function drawSprite(g, dirty, part) {
  const img = sprite(dirty, part);
  g.drawImage(img, -1.9, -2.55, img.width / spriteScale, img.height / spriteScale);
}

function pig(g, time, index, dirty, pose, reduced, variation) {
  const phase = index * 2.1 + variation,
    t = reduced ? 0 : time;
  const idlePhase = (t * 0.187 + phase * 0.211) % 1;
  const idle = !reduced && !pose.busy;
  const breath = reduced ? 0 : 0.5 + 0.5 * Math.sin(t * 2.35 + phase);
  const sniff = idle && !dirty ? wave(idlePhase / 0.25) ** 2 : 0;
  const rut = idle && dirty ? wave(idlePhase / 0.25) ** 2 : 0;
  const listen = idle ? wave((idlePhase - 0.36) / 0.32) ** 2 : 0;
  g.save();
  const mirror = (index + variation) % 3 === 1 ? -1 : 1;
  g.scale(mirror, 1);
  g.translate(0, -pose.jump);
  g.translate(0, -0.7 + rut * 0.14);
  g.rotate(pose.roll + rut * 0.68);
  g.translate(0, 0.7);
  g.scale(1 + pose.squash * 0.13 + breath * 0.014, 1 - pose.squash * 0.13 + breath * 0.035);
  const a = project(0, 0.99, -1.03, bodyYaw);
  g.save();
  g.translate(a[0], a[1]);
  g.rotate(reduced ? 0 : Math.sin(t * 4.4 + phase) * 0.15);
  g.lineWidth = 0.063;
  g.strokeStyle = dirty ? "#986949" : "#de958c";
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0.09, 0.11);
  g.bezierCurveTo(-0.07, 0.1, -0.3, 0.025, -0.29, -0.13);
  g.bezierCurveTo(-0.27, -0.32, -0.052, -0.28, -0.101, -0.152);
  g.bezierCurveTo(-0.16, -0.02, -0.37, -0.13, -0.39, -0.255);
  g.stroke();
  g.restore();
  drawSprite(g, dirty, "body");
  g.translate(0.17, 0);
  const neck = project(0, 0.99, 0.43, faceYaw);
  g.translate(neck[0], neck[1]);
  g.rotate(
    (index % 2 ? 0.033 : -0.033) +
      listen * (index % 2 ? -0.135 : 0.135) +
      sniff * 0.16 +
      rut * 0.08 +
      pose.nod,
  );
  g.translate(-neck[0], -neck[1]);
  for (const side of [1, -1]) {
    if (side === -1) drawSprite(g, dirty, "head");
    const b = earAnchor(side);
    const flutter = idle ? wave((idlePhase - 0.44 - (side === 1 ? 0.037 : 0)) / 0.14) : 0;
    g.save();
    g.translate(b[0], b[1]);
    const restingTilt = 0.13 * Math.sin((index + 1) * 2.2 + side + variation);
    g.rotate(side * (restingTilt + listen * 0.08 - flutter * 0.28 - sniff * 0.075));
    g.translate(-b[0], -b[1]);
    drawSprite(g, dirty, side === 1 ? "earFar" : "earNear");
    g.restore();
  }
  const blink = reduced ? 0 : wave((((t * 0.31 + phase * 0.23) % 1) - 0.942) / 0.058);
  const closure = pose.eyes || rut > 0.68 ? 1 : blink;
  for (const side of [-1, 1]) {
    const [x, y] = project(side * 0.316, 1.15, 1.005, faceYaw);
    const r = side === 1 ? 0.093 : 0.104;
    if (closure > 0.84) {
      g.beginPath();
      g.moveTo(x - r, y + 0.023);
      g.quadraticCurveTo(x, y - 0.082, x + r, y + 0.015);
      g.strokeStyle = "#503738";
      g.lineWidth = 0.043;
      g.lineCap = "round";
      g.stroke();
    } else {
      g.save();
      g.translate(x, y);
      g.scale(1, 1 - closure * 0.84);
      oval(g, 0, 0, r, r * 1.18, "#513939", -0.08 * side);
      oval(g, 0.006, 0.01, r * 0.84, r * 0.96, "#352b30");
      oval(g, -r * 0.28, -r * 0.39, r * 0.36, r * 0.39, "#fff9e9");
      oval(g, r * 0.35, r * 0.48, r * 0.16, r * 0.14, "#d8b99c");
      g.restore();
    }
  }
  const noseBob = sniff * (0.5 + 0.5 * Math.sin((4 * Math.PI * idlePhase) / 0.25));
  g.translate(0, -noseBob * 0.044);
  drawSprite(g, dirty, "snout");
  g.restore();
}

// A close-up of the same animal the player tapped, using the table's mesh and markings.
function parasol(g, amount, sway) {
  if (amount <= 0) return;
  g.save();
  g.translate(.6, -.63);
  g.rotate(-.19 + sway);
  g.scale(amount, amount);
  line(g, [[0,.02],[0,-1.25]], "#745544", .04);
  g.beginPath();
  g.moveTo(-.69,-.91);
  g.quadraticCurveTo(-.42,-1.39,0,-1.35);
  g.quadraticCurveTo(.48,-1.32,.69,-.91);
  g.quadraticCurveTo(.52,-1.01,.34,-.91);
  g.quadraticCurveTo(.14,-1.00,0,-.91);
  g.quadraticCurveTo(-.19,-1.00,-.34,-.91);
  g.quadraticCurveTo(-.53,-1.01,-.69,-.91);
  g.fillStyle = "#e58da6"; g.fill();
  g.strokeStyle = "#895671"; g.lineWidth = .025; g.stroke();
  line(g, [[-.34,-.94],[-.20,-1.23],[0,-1.35],[.17,-1.23],[.34,-.94]], "#fff0cd", .035);
  oval(g,0,-1.36,.045,.055,"#e7be66");
  g.restore();
  g.save();
  g.translate(.18,-.59);
  g.scale(amount,amount);
  polygon(g,[[-.23,-.13],[0,-.025],[.21,-.14],[.19,.12],[0,.035],[-.21,.12]],"#cb6484","#884658",.023);
  oval(g,0,0,.058,.055,"#f6d77e");
  g.restore();
}
export function drawPigPortrait(canvas, dirty, index, ownFarm, pretty = false) {
  const g = canvas.getContext("2d");
  dirty = dirty && !pretty;
  g.setTransform(
    canvas.height / 2.45,
    0,
    0,
    canvas.height / 2.45,
    canvas.width / 2,
    canvas.height * 0.865,
  );
  oval(g, 0, 0.036, 1.16, 0.15, dirty ? "#ad8d67" : "#acbc89");
  oval(g, 0, 0.018, 0.94, 0.1, dirty ? "#bda079" : "#bbc99b");
  pig(
    g,
    0,
    index,
    dirty,
    { jump: 0, roll: 0, squash: 0, nod: -0.055, eyes: false, busy: false },
    true,
    ownFarm ? 0 : 1,
  );
  if (pretty) parasol(g,1,0);
}

const shedYaw = -0.11;
function planks(g, points, color, outline = null) {
  const pts = points.map((p) => project(...p, shedYaw).slice(0, 2));
  polygon(g, pts, color, outline, 0.016);
}

function beam(g, a, b, color, w) {
  line(
    g,
    [a, b].map((p) => project(...p, shedYaw).slice(0, 2)),
    color,
    w,
  );
}

function post(g, x, z, yTop, yBase = 0.08, th = 0.115) {
  const a = th * 0.5;
  planks(
    g,
    [
      [x - a, yBase, z + a],
      [x + a, yBase, z + a],
      [x + a, yTop, z + a],
      [x - a, yTop, z + a],
    ],
    "#aa7953",
  );
  planks(
    g,
    [
      [x + a, yBase, z + a],
      [x + a, yBase, z - a],
      [x + a, yTop, z - a],
      [x + a, yTop, z + a],
    ],
    "#896144",
  );
  beam(g, [x - a * 0.6, yBase + 0.12, z + a], [x - a * 0.6, yTop - 0.12, z + a], "#c59160", 0.018);
}

function shedBack(g, props) {
  const { frame } = props;
  if (frame <= 0) return;
  g.save();
  g.scale(1, frame);
  // Rear siding, wood floor and crossbrace are behind the animal.
  planks(
    g,
    [
      [-1.18, 0.1, -0.87],
      [1.18, 0.1, -0.87],
      [1.18, 0.1, 0.57],
      [-1.18, 0.1, 0.57],
    ],
    "#a68c68",
  );
  planks(
    g,
    [
      [-1.18, 0.14, -0.82],
      [1.18, 0.14, -0.82],
      [1.18, 1.82, -0.82],
      [-1.18, 1.82, -0.82],
    ],
    "#b69872",
  );
  for (let n = 0; n < 6; n++)
    beam(g, [-1.16, 0.3 + n * 0.242, -0.81], [1.16, 0.3 + n * 0.242, -0.81], "#9f815f", 0.026);
  beam(g, [-1.05, 0.19, -0.79], [1.04, 1.77, -0.79], "#caad84", 0.11);
  post(g, -1.15, -0.8, 1.93);
  post(g, 1.15, -0.8, 1.93);
  for (const x of [-1.14, 1.14]) {
    beam(g, [x, 0.33, -0.72], [x, 0.33, 0.58], "#947557", 0.14);
    beam(g, [x, 0.71, -0.72], [x, 0.71, 0.58], "#ab8c66", 0.1);
  }
  g.restore();
}

function shedFront(g, props) {
  const { frame, roof, door, rod, tilt } = props;
  if (frame <= 0) return;
  g.save();
  g.scale(1, frame);
  post(g, -1.15, 0.61, 1.87);
  post(g, 1.15, 0.61, 1.87);
  beam(g, [-1.13, 1.53, 0.61], [-0.85, 1.85, 0.61], "#aa7953", 0.095);
  beam(g, [1.13, 1.53, 0.61], [0.85, 1.85, 0.61], "#aa7953", 0.095);
  g.restore();
  if (roof > 0) {
    g.save();
    g.translate(0, -(1 - roof) * 0.43);
    g.rotate(tilt * 0.26);
    const v = (x, y, z) => [x, y, z];
    // Split gable with an ivory fascia. The raised eaves leave pig and ears in view.
    planks(g, [v(0, 2.44, -1.05), v(1.32, 1.9, -1.05), v(1.32, 1.9, 0.78), v(0, 2.44, 0.78)], "#b95e4f");
    planks(
      g,
      [v(-1.32, 1.9, -1.05), v(0, 2.44, -1.05), v(0, 2.44, 0.78), v(-1.32, 1.9, 0.78)],
      "#db8064",
    );
    for (let k = 0; k < 6; k++) {
      const z = -0.96 + k * 0.31;
      beam(g, [-1.28, 1.918, z], [0, 2.444, z], "#e99876", 0.017);
      beam(g, [0, 2.444, z], [1.27, 1.924, z], "#ca745b", 0.015);
    }
    planks(g, [v(-1.16, 1.87, 0.65), v(1.16, 1.87, 0.65), v(0, 2.35, 0.65)], "#bd7e56");
    beam(g, [-1.27, 1.895, 0.79], [0, 2.431, 0.79], "#f0c798", 0.105);
    beam(g, [0, 2.431, 0.79], [1.28, 1.895, 0.79], "#dfb58d", 0.105);
    beam(g, [-1.17, 1.87, 0.67], [1.17, 1.87, 0.67], "#e4b786", 0.09);
    if (rod > 0) {
      g.save();
      g.globalAlpha *= Math.min(1, rod * 3);
      g.translate(0, -(1 - rod) * 0.68);
      const r = project(0.43, 2.24, -0.35, shedYaw);
      line(
        g,
        [
          [r[0] - 0.05, r[1]],
          [r[0] + 0.055, r[1]],
        ],
        "#38535c",
        0.1,
      );
      line(
        g,
        [
          [r[0], r[1]],
          [r[0], r[1] - 0.55],
        ],
        "#3c5865",
        0.06,
      );
      line(
        g,
        [
          [r[0], r[1] - 0.33],
          [r[0] - 0.12, r[1] - 0.42],
        ],
        "#586d72",
        0.038,
      );
      oval(g, r[0], r[1] - 0.48, 0.077, 0.07, "#ecbc50");
      oval(g, r[0] - 0.018, r[1] - 0.51, 0.023, 0.019, "#fff1a6");
      g.restore();
    }
    g.restore();
  }
  if (door > 0) {
    g.save();
    g.globalAlpha *= Math.min(1, door * 4);
    g.translate((-1 + door) * 0.3, -(1 - door) * 0.47);
    // A nailed slat across the lower doorway leaves the snout and mud visible.
    planks(
      g,
      [
        [-1.21, 0.4, 0.7],
        [1.19, 0.57, 0.7],
        [1.19, 0.36, 0.7],
        [-1.21, 0.18, 0.7],
      ],
      "#a27752",
    );
    beam(g, [-1.18, 0.39, 0.71], [1.16, 0.56, 0.71], "#e1b57f", 0.062);
    for (const s of [-1, 1]) {
      const p = project(s * 1.1, 0.38 + s * 0.095, 0.71, shedYaw);
      oval(g, p[0], p[1], 0.053, 0.048, "#565851");
      oval(g, p[0] - 0.012, p[1] - 0.015, 0.016, 0.012, "#c4b29a");
    }
    g.restore();
  }
}

function dust(g, seed, p, style) {
  const rnd = rng(seed + 771),
    mud = style === "mud",
    wood = style === "wood",
    count = mud ? 15 : wood ? 13 : 10;
  if (p <= 0 || p >= 1) return;
  g.save();
  g.globalAlpha = wave(p) ** 0.6;
  for (let i = 0; i < count; i++) {
    const sign = i % 2 ? 1 : -1,
      dx = sign * (0.2 + rnd() * 0.96),
      height = 0.3 + rnd() * (wood ? 1.13 : 0.83);
    const x = dx * p * (wood ? 1.28 : 1.15),
      y = -(wood ? 1.05 : 0.12) - Math.sin(p * Math.PI) * height + p * p * 0.15;
    const radius = 0.022 + rnd() * 0.062;
    if (wood)
      polygon(
        g,
        [
          [x - radius * 1.8, y],
          [x + radius * 0.4, y - radius],
          [x + radius * 1.5, y + radius],
        ],
        i % 3 ? "#bc8956" : "#c77458",
      );
    else
      oval(
        g,
        x,
        y,
        radius,
        radius * (mud ? 0.74 : 1.1),
        mud ? (i % 3 ? "#8d6447" : "#b38a5d") : i % 2 ? "#f4f5e3" : "#8acdd5",
        p * dx,
      );
  }
  g.restore();
}

function twinkle(g, x, y, r, alpha) {
  g.save();
  g.globalAlpha *= alpha;
  polygon(
    g,
    [
      [x, y - r],
      [x + r * 0.23, y - r * 0.22],
      [x + r, y],
      [x + r * 0.23, y + r * 0.22],
      [x, y + r],
      [x - r * 0.23, y + r * 0.22],
      [x - r, y],
      [x - r * 0.23, y - r * 0.22],
    ],
    "#fff2b4",
  );
  g.restore();
}

function brush(g, p) {
  if (p <= 0 || p >= 1) return;
  const x = 0.87 * (1 - p) + Math.sin(p * Math.PI * 5.5) * 0.25,
    y = -1.35 + Math.sin(p * Math.PI * 6) * 0.12;
  g.save();
  g.translate(x, y);
  g.rotate(-0.45 + Math.sin(p * TAU * 2.7) * 0.2);
  g.globalAlpha = Math.min(1, p * 9, (1 - p) * 7);
  line(
    g,
    [
      [-0.18, -0.08],
      [0.21, -0.32],
    ],
    "#876348",
    0.107,
  );
  polygon(
    g,
    [
      [-0.27, -0.07],
      [0.21, -0.07],
      [0.21, 0.035],
      [-0.27, 0.035],
    ],
    "#b98a56",
  );
  for (let i = 0; i < 7; i++)
    line(
      g,
      [
        [-0.23 + i * 0.063, 0.02],
        [-0.23 + i * 0.063, 0.13],
      ],
      "#ebc994",
      0.047,
    );
  g.restore();
}

function renderPigSlot(g, slotX, base, s, actor, old, action, u, index, side, reduced, time) {
  const seed = side === "own" ? 1 : 4,
    dirty = actor.dirty && !actor.pretty;
  const prior = old || actor;
  g.save();
  g.translate(slotX, base);
  g.scale(s, s);
  const shadow = action === "win" ? 1 - 0.23 * wave((u * 1.8) % 1) : 1;
  oval(g, 0, 0.035, 1.13 * shadow, 0.188, side === "own" ? "#72936670" : "#9a925f70");
  const muddyPool = dirty || ((action === "rain" || action === "scrub") && prior.dirty && u < 0.64);
  if (muddyPool) {
    const pool = action === "mud" && !prior.dirty ? ease((u - 0.22) / 0.34) : 1;
    oval(g, 0, 0.055, 1.15 * pool, 0.187 * pool, "#8c7350");
    oval(g, -0.12, 0.019, 0.89 * pool, 0.123 * pool, "#a18159");
    oval(g, 0.69, 0.123, 0.14 * pool, 0.022 * pool, "#c0a078");
    oval(g, -0.54, 0.067, 0.24 * pool, 0.021 * pool, "#c0a078");
  }
  const props = {
    frame: actor.barn ? 1 : 0,
    roof: actor.barn ? 1 : 0,
    rod: actor.rod ? 1 : 0,
    door: actor.door ? 1 : 0,
    tilt: 0,
  };
  if (action === "barn") {
    props.frame = ease(u / 0.58);
    props.roof = ease((u - 0.39) / 0.37);
  }
  if (action === "door") props.door = ease((u - 0.13) / 0.63);
  if (action === "rod") props.rod = ease((u - 0.11) / 0.58);
  if (action === "bolt" && prior.barn) {
    const drop = ease((u - 0.39) / 0.36);
    props.frame = 1 - drop;
    props.roof = 1 - drop;
    props.tilt = drop;
    props.door = prior.door ? 1 - drop : 0;
    props.rod = prior.rod ? 1 - drop : 0;
  }
  g.save();
  if (action === "bolt") g.globalAlpha *= Math.min(1, props.frame * 3);
  shedBack(g, props);
  g.restore();
  const pose = { jump: 0, roll: 0, squash: 0, nod: 0, eyes: false, busy: Boolean(action) };
  if (action === "pretty" || action === "escape") pose.jump = .25 * wave(u);
  if (action === "mud") {
    pose.jump = 0.45 * wave(u / 0.51);
    pose.roll = -0.57 * wave((u - 0.15) / 0.5);
    pose.squash = wave((u - 0.39) / 0.38);
    pose.eyes = u > 0.27 && u < 0.75;
  } else if (action === "win") {
    const jump = (u * 2.2 + index * 0.09) % 1;
    pose.jump = 0.52 * wave(jump);
    pose.roll = Math.sin(jump * TAU) * 0.1;
    pose.eyes = jump > 0.58;
  } else if (action === "scrub" || action === "rain") {
    pose.nod = prior.barn && action === "rain" ? -0.06 : wave(u) * Math.sin(u * TAU * 3) * 0.11;
    pose.eyes = (action === "scrub" || !prior.barn) && u > 0.2 && u < 0.8;
  } else if (action === "bolt") {
    pose.jump = 0.27 * wave((u - 0.26) / 0.4);
    pose.nod = -0.09 * wave(u);
  }
  const variant = side === "own" ? 0 : 1;
  if ((action === "rain" || action === "scrub") && prior.dirty && !dirty && u < 0.82) {
    pig(g, time, index, true, pose, reduced, variant);
    const wipe = ease((u - 0.13) / 0.64);
    if (wipe > 0) {
      g.save();
      g.beginPath();
      g.rect(-1.7, -2.0, 3.4, wipe * 2.25);
      g.clip();
      pig(g, time, index, false, pose, reduced, variant);
      g.restore();
    }
  } else pig(g, time, index, action === "mud" && u < 0.38 ? prior.dirty : dirty, pose, reduced, variant);
  if (actor.pretty || action === "escape") {
    const size = action === "pretty" ? ease(u * 2) : action === "escape" ? 1 - ease(u * 2) : 1;
    parasol(g, size, reduced ? 0 : Math.sin(time * 2 + index) * .025);
    if (action === "pretty") twinkle(g, -.7, -1.3, .19 * wave(u), 1);
  }
  g.save();
  if (action === "bolt") g.globalAlpha *= Math.min(1, props.frame * 3);
  shedFront(g, props);
  g.restore();
  if (action === "mud") dust(g, index + 17, ease((u - 0.29) / 0.64), "mud");
  if (action === "scrub") {
    brush(g, u);
    dust(g, index + 61, ease((u - 0.17) / 0.69), "water");
    twinkle(g, 0.86, -1.13, 0.15 * wave((u - 0.62) / 0.34), 1);
  }
  if (action === "rain" && prior.barn) {
    for (let i = 0; i < 4; i++) {
      const t = (u * 2.2 + i * 0.255) % 1;
      const x = (i % 2 ? -1 : 1) * (1.22 + t * 0.15),
        y = -1.74 - 0.21 * wave(t) + 0.27 * t;
      oval(g, x, y, 0.035, 0.046, "#b6e3e4");
    }
  }
  if ((action === "rod" || action === "door" || action === "barn") && u > 0.54) {
    const x = action === "rod" ? 0.45 : action === "door" ? 0.98 : -0.98,
      y = action === "rod" ? -2.65 : action === "door" ? -0.32 : -1.82;
    twinkle(g, x, y, 0.2 * wave((u - 0.54) / 0.36), 1);
  }
  if (action === "bolt") {
    if (u > 0.1 && u < 0.48) {
      const p = ease((u - 0.1) / 0.16),
        bolt = [
          [-0.91, -3.43],
          [-0.4, -3.01],
          [-0.58, -2.93],
          [0.02, -2.32],
        ];
      const pts = bolt.slice(0, Math.max(2, Math.ceil(p * bolt.length)));
      g.save();
      g.globalAlpha = Math.min(1, (0.49 - u) * 9);
      line(g, pts, "#d89b42", 0.135);
      line(g, pts, "#fff3ae", 0.071);
      g.restore();
    }
    dust(g, index + 37, ease((u - 0.37) / 0.59), "wood");
  }
  if (action === "win") dust(g, index + 20, (u * 2.1 + index * 0.09) % 1, "mud");
  g.restore();
}

const cachedScenery = new WeakMap();
const sceneListeners = new Set();
let animationRequest = 0;
function requestSceneFrame() {
  if (!animationRequest) animationRequest = requestAnimationFrame(tickScenes);
}
function tickScenes(now) {
  animationRequest = 0;
  let active = false;
  for (const scene of sceneListeners) active = scene(now) || active;
  if (active) requestSceneFrame();
}

export function mountFarm(canvas) {
  const g = canvas.getContext("2d", { alpha: false });
  let data = { pigs: [], side: "own", event: null, reduced: false },
    action = null,
    lastId = null,
    frameTime = -100;
  let visible = true,
    needsDraw = true,
    w = 0,
    h = 0,
    dpr = 1,
    stopped = false;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.round(rect.width),
      height = Math.round(rect.height),
      ratio = Math.min(2, window.devicePixelRatio || 1);
    if (width !== w || height !== h || dpr !== ratio) {
      w = width;
      h = height;
      dpr = ratio;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      cachedScenery.delete(canvas);
      needsDraw = true;
    }
    requestSceneFrame();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const intersection =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
          visible = entries[0]?.isIntersecting !== false;
          if (visible) {
            needsDraw = true;
            requestSceneFrame();
          }
        });
  intersection?.observe(canvas);
  function onVisibility() {
    if (!document.hidden) {
      needsDraw = true;
      requestSceneFrame();
    }
  }
  document.addEventListener("visibilitychange", onVisibility);
  function render(now) {
    if (stopped || !visible || document.hidden || !w || !h) return false;
    if (!needsDraw && (data.reduced || now - frameTime < 1000 / 25)) return !data.reduced;
    frameTime = now;
    needsDraw = false;
    const { pigs, side, reduced } = data;
    let bg = cachedScenery.get(canvas);
    if (!bg) {
      bg = landscape(w, h, dpr, side);
      cachedScenery.set(canvas, bg);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(bg, 0, 0, canvas.width, canvas.height);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = now * 0.001;
    const u = action ? clamp((now - action.start) / (action.kind === "win" ? 1500 : 1060)) : 1;
    if (u >= 1 || reduced) action = null;
    // The rival's windmill is behind the herd and moves even while players read their hand.
    if (side === "other") {
      const hs = Math.min(h * 0.16, w * 0.054),
        mx = w * 0.2 + hs * 0.44,
        my = h * 0.48 - hs * 0.68;
      g.save();
      g.translate(mx, my);
      g.rotate(reduced ? 0.2 : t * 0.32);
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        polygon(
          g,
          [
            [0, 0],
            [hs * 0.12, -hs * 0.39],
            [hs * 0.05, -hs * 0.5],
            [-hs * 0.04, -hs * 0.14],
          ],
          "#f5dbac",
        );
        line(
          g,
          [
            [0, 0],
            [hs * 0.06, -hs * 0.5],
          ],
          "#9b8267",
          Math.max(0.7, hs * 0.035),
        );
      }
      oval(g, 0, 0, hs * 0.06, hs * 0.06, "#a28365");
      g.restore();
    }
    const count = pigs.length;
    if (count) {
      const slot = w / count,
        scale = Math.min(slot * 0.34, h * 0.262),
        base = h * 0.807;
      for (let i = 0; i < count; i++) {
        const affected = action?.indices?.includes(i);
        renderPigSlot(
          g,
          slot * (i + 0.5),
          base,
          scale,
          pigs[i],
          action?.before?.[i],
          affected ? action.kind : null,
          u,
          i,
          side,
          reduced,
          t,
        );
      }
    }
    if (action?.kind === "rain") {
      g.save();
      g.globalAlpha = wave(u) * 0.83;
      const n = Math.ceil(w / 9);
      for (let i = 0; i < n; i++) {
        const x = ((i * 0.61803398875 + u * 0.13) % 1) * w,
          y = ((i * 0.754877666 + u * (2 + (i % 3) * 0.12)) % 1) * h * 0.86;
        if (y < h * 0.41 || !count || !pigs[Math.min(count - 1, Math.floor(x / (w / count)))]?.barn)
          line(
            g,
            [
              [x, y],
              [x - 2.5, y + 6],
            ],
            i % 2 ? "#a1d3dd" : "#e2f7f5",
            1.5,
          );
      }
      g.restore();
    }
    return !reduced;
  }
  sceneListeners.add(render);
  resize();
  return {
    update(next) {
      if (stopped) return;
      if (next.side !== data.side) cachedScenery.delete(canvas);
      data = next;
      if (next.event && next.event.id !== lastId) {
        lastId = next.event.id;
        action = { ...next.event, start: performance.now() };
      } else if (!next.event) {
        action = null;
        lastId = null;
      }
      needsDraw = true;
      requestSceneFrame();
    },
    destroy() {
      stopped = true;
      sceneListeners.delete(render);
      observer.disconnect();
      intersection?.disconnect();
      cachedScenery.delete(canvas);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
