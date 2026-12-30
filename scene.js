// Particle hologram behind the page. Each [data-shape] element owns one shape;
// scrolling between them morphs the same particles from one to the next.
(() => {
  const canvas = document.querySelector('.scene');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const N = innerWidth < 768 ? 7000 : 16000;
  const R = Math.random, TAU = Math.PI * 2, pick = a => a[R() * a.length | 0], sgn = () => R() < .5 ? -1 : 1;

  // Random point on the edges of a box, given its centre and half sizes.
  const edge = (cx, cy, cz, x, y, z) => {
    const p = [sgn(), sgn(), sgn()];
    p[pick(x > .3 && y < .1 ? [0, 2] : [0, 1, 2])] = R() * 2 - 1;
    return [cx + p[0] * x, cy + p[1] * y, cz + p[2] * z];
  };

  const traces = Array.from({ length: 72 }, (_, i) => {
    const side = i % 4, u = (Math.floor(i / 4) / 17) * 2 - 1;
    return { side, a: u * .5, b: u * 1.2, bend: .62 + R() * .45, hot: R() < .16 ? 1 : 0 };
  });
  const spin = (side, along, out, y) => side === 0 ? [along, y, out] : side === 1 ? [along, y, -out] : side === 2 ? [out, y, along] : [-out, y, along];
  const blocks = [[-.27, -.27, .19, .2], [.27, -.27, .19, .2], [-.27, .15, .19, .13], [.27, .15, .19, .13], [0, .42, .46, .07]];
  const dies = [];
  for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (Math.hypot(x, z) < 6.3) dies.push([x * .2, z * .2, R() < .13 ? 1 : 0]);

  const bits = Array.from({ length: 9 }, () => Array.from({ length: 24 }, () => R() < .5 ? 0 : 1));

  const SHAPES = {
    chip() {
      const r = R();
      if (r < .09) return [...edge(0, -.08, 0, 1.4, .05, 1.4), 0];
      if (r < .5) {
        const t = pick(traces), q = R() * 3;
        if (q < 1) return [...spin(t.side, t.a, .52 + (t.bend - .52) * q, 0), t.hot];
        if (q < 2) return [...spin(t.side, t.a + (t.b - t.a) * (q - 1), t.bend, 0), t.hot];
        return [...spin(t.side, t.b, t.bend + (1.4 - t.bend) * (q - 2), 0), t.hot];
      }
      if (r < .6) { const t = pick(traces); return [...spin(t.side, t.b, 1.4 + R() * .16, 0), t.hot]; }
      const [x, z, w, d] = pick(blocks), h = w > .3 ? .07 : .15;
      if (r < .86) return [...edge(x, h, z, w, h, d), w > .3 ? 1 : 0];
      return [x + (R() * 2 - 1) * w, h * 2, z + (R() * 2 - 1) * d, w > .3 ? 1 : 0];
    },
    wafer() {
      if (R() < .16) { const a = R() * TAU; return [Math.cos(a) * 1.42, (R() - .5) * .05, Math.sin(a) * 1.42, 0]; }
      const [x, z, hot] = pick(dies), u = (R() * 2 - 1) * .085;
      if (hot && R() < .6) return [x + u, R() * .12, z + (R() * 2 - 1) * .085, 1];
      return R() < .5 ? [x + u, 0, z + sgn() * .085, hot] : [x + sgn() * .085, 0, z + u, hot];
    },
    signals() {                                 // digital waveforms running up a bus
      const l = R() * 9 | 0, a = l / 9 * TAU, bit = R() * 24 | 0, v = bits[l][bit];
      let q = .62 + v * .3, y = (bit + R()) * .2 - 2.4;
      if (bit && bits[l][bit - 1] !== v && R() < .5) { q = .62 + R() * .3; y = bit * .2 - 2.4; }
      return [Math.cos(a) * q, y, Math.sin(a) * q, l % 4 === 0 ? 1 : 0];
    },
    cores() {
      const r = R(), s = sgn();
      if (r < .55) return [...edge(s * .95, 0, 0, .42, .42, .42), s < 0 ? 1 : 0];
      if (r < .8) return [...edge(s * .95, 0, 0, .2, .2, .2), s < 0 ? 1 : 0];
      const l = (R() * 5 | 0) - 2;
      return [(R() * 2 - 1) * .53, l * .12, 0, R() < .3 ? 1 : 0];
    },
    rings() {
      const r = R(), a = R() * TAU;
      if (r < .62) { const k = 1 + (R() * 5 | 0), d = k * .55; return [Math.cos(a) * d, 0, Math.sin(a) * d, k === 3 ? 1 : 0]; }
      if (r < .74) { const k = (R() * 48 | 0) / 48 * TAU, d = 2.75 + R() * .16; return [Math.cos(k) * d, 0, Math.sin(k) * d, 0]; }
      const h = R() ** 1.6 * 2.6, d = .3 + h * .75;
      return [Math.cos(a) * d, h, Math.sin(a) * d, R() < .1 ? 1 : 0];
    },
    mesh() {
      const g = () => (R() * 5 | 0) * .6 - 1.2, p = [g(), g(), g()];
      if (R() < .3) return [...p.map(v => v + (R() - .5) * .07), 1];
      p[R() * 3 | 0] = R() * 2.4 - 1.2;
      return [...p, 0];
    },
    layers() {
      const l = R() * 5 | 0, y = l * .42 - .84, k = (R() * 13 | 0) / 6 - 1, u = R() * 2 - 1, r = R();
      if (r < .1) return [pick([-.5, .5, 0]), R() * 1.68 - .84, pick([-.5, .5, 0]), 1];
      if (r < .3) return [...edge(0, y, 0, 1.2, .01, 1.2), 0];
      return l % 2 ? [k * 1.1, y, u * 1.1, 0] : [u * 1.1, y, k * 1.1, 0];
    },
    wave() {
      const x = R() * 9 - 4.5, z = (R() * 34 | 0) / 34 * 5 - 2.8, y = Math.sin(x * 1.5 + z) * .22 + Math.sin(z * 2.1 - x * .6) * .16;
      return [x, y, z, y > .27 ? 1 : 0];
    },
  };
  // off: position beside the copy, a: brightness, tilt: camera pitch, turn: rotation speed
  const POSE = {
    chip:   { off: [1.45, .1],  k: 1.12, a: 1,   tilt: .72, turn: .14 },
    wafer:  { off: [1.75, 0],   k: 1.0,  a: .85, tilt: .85, turn: .1 },
    signals: { off: [2.35, 0],  k: .85, a: .7, tilt: .1,  turn: .3 },
    cores:  { off: [-1.7, -.55], k: .85, a: .9,  tilt: .35, turn: .22 },
    rings:  { off: [0, -1.25],  k: 1.0,  a: .7,  tilt: .3,  turn: .12 },
    mesh:   { off: [0, 0],      k: 1.55, a: .3,  tilt: .4,  turn: .1 },
    layers: { off: [1.9, .5],   k: 1.0,  a: .4,  tilt: .45, turn: .12 },
    wave:   { off: [0, -.95],   k: 1.0,  a: .8,  tilt: .28, turn: 0 },
  };

  const VS = `attribute vec4 a,b;attribute float s;
  uniform float t,time,aspect,px,vel,k;uniform vec2 rot,mouse,off;varying float w,fade;
  void main(){
    float m=smoothstep(0.,1.,clamp(t*1.6-s*.6,0.,1.));
    vec4 p=mix(a,b,m);
    vec3 d=vec3(sin(s*911.),cos(s*577.),sin(s*1331.));
    p.xyz+=d*sin(m*3.1416)*.75+d*.008*sin(time*1.7+s*60.);
    float c=cos(rot.x),n=sin(rot.x);p.xz=mat2(c,n,-n,c)*p.xz;
    c=cos(rot.y);n=sin(rot.y);p.yz=mat2(c,n,-n,c)*p.yz;
    p.xyz*=k;p.xy+=off;
    float z=4.4-p.z;vec2 q=p.xy*2.2/z/vec2(aspect,1.);
    vec2 g=(q-mouse)*vec2(aspect,1.);
    q+=normalize(g+.0001)/vec2(aspect,1.)*.13*exp(-dot(g,g)*26.);
    q*=1.+vel*(.15+s*.5);
    float tw=.65+.35*sin(time*2.4+s*400.);
    w=p.w;fade=tw*clamp(1.5-z*.2,.2,1.);
    gl_PointSize=px*(1.6+3.*fract(s*37.))*(4.4/max(z,.6))*.85;
    gl_Position=z<.35?vec4(9.,9.,9.,1.):vec4(q,0.,1.);
  }`;
  const FS = `precision mediump float;varying float w,fade;uniform float alpha;
  void main(){float d=length(gl_PointCoord-.5)*2.;float i=smoothstep(1.,.0,d);
    vec3 c=mix(vec3(.36,.86,1.),vec3(1.,.66,.28),w);
    gl_FragColor=vec4(c*i*fade*alpha,0.);}`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return console.warn('scene shader failed', gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const U = {}; for (const n of ['t', 'time', 'aspect', 'px', 'vel', 'k', 'rot', 'mouse', 'off', 'alpha']) U[n] = gl.getUniformLocation(prog, n);
  const L = { a: gl.getAttribLocation(prog, 'a'), b: gl.getAttribLocation(prog, 'b'), s: gl.getAttribLocation(prog, 's') };
  Object.values(L).forEach(l => gl.enableVertexAttribArray(l));
  const upload = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const bind = (loc, buf, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
  bind(L.s, upload(Float32Array.from({ length: N }, R)), 1);

  const stops = [...document.querySelectorAll('[data-shape]')].map(el => {
    const data = new Float32Array(N * 4), make = SHAPES[el.dataset.shape];
    for (let i = 0; i < N; i++) data.set(make(), i * 4);
    return { el, buf: upload(data), pose: POSE[el.dataset.shape] };
  });

  let W, H, narrow;
  const measure = () => {
    W = innerWidth; H = innerHeight; narrow = W < 960;
    const dpr = Math.min(devicePixelRatio, 1.75);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.uniform1f(U.aspect, W / H); gl.uniform1f(U.px, dpr);
    stops.forEach(s => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.bottom = r.bottom + scrollY; });
  };

  const lerp = (x, y, t) => x + (y - x) * t;
  const mouse = [0, 0, 9, 9];
  let yaw = .6, vel = 0, lastY = scrollY, last = performance.now(), looping = false;
  const draw = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    // Morph while the border between two sections crosses the viewport.
    let i = 0, t = 0;
    for (; i < stops.length - 1; i++) {
      const p = (scrollY + H - stops[i].bottom) / H;
      if (p < 1) { t = Math.max(0, Math.min(1, (p - .1) / .75)); break; }
    }
    const A = stops[i], B = stops[Math.min(i + 1, stops.length - 1)], a = A.pose, b = B.pose;
    vel = lerp(vel, calm.matches ? 0 : Math.min(1, Math.abs(scrollY - lastY) / 160), .12); lastY = scrollY;
    if (!calm.matches) yaw += dt * lerp(a.turn, b.turn, t);
    mouse[0] = lerp(mouse[0], mouse[2] > 2 ? 0 : mouse[2], .06); mouse[1] = lerp(mouse[1], mouse[3] > 2 ? 0 : mouse[3], .06);
    const flat = b === POSE.wave ? t : a === POSE.wave ? 1 : 0;   // the wave faces the viewer
    const size = Math.min(1, W / H * .85);
    bind(L.a, A.buf, 4); bind(L.b, B.buf, 4);
    gl.uniform1f(U.t, t); gl.uniform1f(U.time, calm.matches ? 0 : now / 1000); gl.uniform1f(U.vel, vel);
    gl.uniform1f(U.k, lerp(a.k, b.k, t) * (narrow ? size : 1));
    gl.uniform2f(U.rot, Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - flat) + mouse[0] * .35, lerp(a.tilt, b.tilt, t) - mouse[1] * .2);
    gl.uniform2f(U.mouse, mouse[2], mouse[3]);
    gl.uniform2f(U.off, narrow ? 0 : lerp(a.off[0], b.off[0], t), lerp(a.off[1], b.off[1], t) + (narrow && i === 0 ? .75 * (1 - t) : 0));
    gl.uniform1f(U.alpha, lerp(a.a, b.a, t) * (narrow ? (i === 0 ? lerp(.8, .3, t) : .3) : 1.7));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, N);
    if (looping && !calm.matches && !document.hidden) requestAnimationFrame(draw); else looping = false;
  };
  const start = () => { if (!looping) { looping = true; last = performance.now(); requestAnimationFrame(draw); } };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse[2] = e.clientX / W * 2 - 1; mouse[3] = 1 - e.clientY / H * 2; } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse[2] = mouse[3] = 9; });
  addEventListener('scroll', start, { passive: true });
  document.addEventListener('visibilitychange', start);
  calm.addEventListener('change', start);
  canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
  new ResizeObserver(() => { measure(); start(); }).observe(document.body);
  addEventListener('resize', () => { measure(); start(); });
  measure(); start();
})();
