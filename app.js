(() => {
  const canvas = document.getElementById("realHouseCanvas");
  const roomBadge = document.getElementById("roomBadge");
  const railSteps = Array.from(document.querySelectorAll(".rail-step"));
  const navButtons = Array.from(document.querySelectorAll("[data-zone]"));
  const zones = Array.from(document.querySelectorAll(".scroll-zone"));
  const scrollCue = document.getElementById("scrollCue");

  if (typeof THREE === "undefined") {
    roomBadge.textContent = "Three.js unavailable";
    return;
  }

  const STAGE_NAMES = [
    "01 • Welcome",
    "02 • About Us",
    "03 • Contact Us",
    "04 • Living Salon",
    "05 • Dining Gallery",
    "06 • Oak Study",
  ];

  const MUSEUM_IDS = [16568, 20684, 87088, 27992, 61134, 28560];
  const LOCAL_DATA = Array.isArray(window.LOCAL_PAINTINGS) ? window.LOCAL_PAINTINGS : [];

  // ===========================
  // Renderer & Physical Lighting
  // ===========================
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.physicallyCorrectLights = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x161310);
  scene.fog = new THREE.Fog(0x161310, 20, 48);

  (function buildEnv() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x28211b);

    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: 0xffeeda, side: THREE.DoubleSide })
    );
    sky.position.set(0, 7, 0);
    sky.rotation.x = Math.PI / 2;
    envScene.add(sky);

    const warmBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 10),
      new THREE.MeshBasicMaterial({ color: 0xb9a287, side: THREE.DoubleSide })
    );
    warmBounce.position.set(8, 2, 0);
    warmBounce.rotation.y = Math.PI / 2;
    envScene.add(warmBounce);

    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
  })();

  const camera = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / window.innerHeight,
    0.1,
    85
  );

  // ===========================
  // Procedural PBR Textures
  // ===========================
  function createCalacattaMarbleMaps() {
    const size = 512;
    const diff = document.createElement("canvas");
    const rough = document.createElement("canvas");
    const bump = document.createElement("canvas");
    diff.width = rough.width = bump.width = size;
    diff.height = rough.height = bump.height = size;

    const dCtx = diff.getContext("2d");
    const rCtx = rough.getContext("2d");
    const bCtx = bump.getContext("2d");

    dCtx.fillStyle = "#dad1c3";
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#484848";
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#888888";
    bCtx.fillRect(0, 0, size, size);

    for (let c = 0; c < 45; c++) {
      const cx = Math.random() * size;
      const cy = Math.random() * size;
      const rad = 40 + Math.random() * 90;
      const g = dCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, "rgba(246, 240, 230, 0.16)");
      g.addColorStop(1, "rgba(246, 240, 230, 0)");
      dCtx.fillStyle = g;
      dCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }

    for (let v = 0; v < 24; v++) {
      dCtx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      dCtx.moveTo(x, y);
      for (let s = 0; s < 12; s++) {
        x += (Math.random() - 0.3) * 42;
        y += (Math.random() - 0.3) * 42;
        dCtx.lineTo(x, y);
      }
      dCtx.strokeStyle =
        v % 3 === 0 ? "rgba(166, 134, 94, 0.28)" : "rgba(110, 102, 92, 0.24)";
      dCtx.lineWidth = 0.8 + Math.random() * 2;
      dCtx.stroke();
    }

    const step = 128;
    dCtx.strokeStyle = "rgba(115, 104, 90, 0.44)";
    dCtx.lineWidth = 2;
    rCtx.strokeStyle = "#d0d0d0";
    rCtx.lineWidth = 3;
    bCtx.strokeStyle = "#343434";
    bCtx.lineWidth = 3;

    for (let i = 0; i <= size; i += step) {
      [dCtx, rCtx, bCtx].forEach((ctx) => {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      });
    }

    const setup = (c, isColor) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 5);
      if (isColor) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 8;
      return t;
    };

    return {
      map: setup(diff, true),
      roughnessMap: setup(rough, false),
      bumpMap: setup(bump, false),
    };
  }

  function createHerringboneOakMaps() {
    const size = 512;
    const diff = document.createElement("canvas");
    const rough = document.createElement("canvas");
    const bump = document.createElement("canvas");
    diff.width = rough.width = bump.width = size;
    diff.height = rough.height = bump.height = size;

    const dCtx = diff.getContext("2d");
    const rCtx = rough.getContext("2d");
    const bCtx = bump.getContext("2d");

    dCtx.fillStyle = "#856344";
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "#727272";
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#888888";
    bCtx.fillRect(0, 0, size, size);

    const pw = 64;
    const ph = 16;
    const tones = ["#947050", "#825f41", "#9e7a58", "#78573b", "#8b6848"];

    for (let row = 0; row < size / ph; row++) {
      for (let col = 0; col < size / pw; col++) {
        const x = col * pw + (row % 2 === 0 ? 0 : pw / 2) - pw / 2;
        const y = row * ph;
        dCtx.fillStyle = tones[(row * 7 + col * 3) % tones.length];
        dCtx.fillRect(x + 1, y + 1, pw - 2, ph - 2);
        dCtx.fillStyle = "rgba(42, 26, 14, 0.14)";
        dCtx.fillRect(x + 4, y + 4 + ((row + col) % 6), pw - 10, 1.5);
        bCtx.strokeStyle = "#464646";
        bCtx.lineWidth = 1.5;
        bCtx.strokeRect(x, y, pw, ph);
        rCtx.fillStyle = (row + col) % 2 === 0 ? "#686868" : "#7c7c7c";
        rCtx.fillRect(x + 1, y + 1, pw - 2, ph - 2);
      }
    }

    const setup = (c, isColor) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 5);
      if (isColor) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 8;
      return t;
    };

    return {
      map: setup(diff, true),
      roughnessMap: setup(rough, false),
      bumpMap: setup(bump, false),
    };
  }

  function createLimePlasterMaps() {
    const size = 512;
    const diff = document.createElement("canvas");
    const bump = document.createElement("canvas");
    diff.width = bump.width = size;
    diff.height = bump.height = size;
    const dCtx = diff.getContext("2d");
    const bCtx = bump.getContext("2d");

    dCtx.fillStyle = "#e5dcd0";
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = "#828282";
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 160; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 24 + Math.random() * 64;
      const g = dCtx.createRadialGradient(x, y, 2, x, y, r);
      const bright = i % 2 === 0;
      g.addColorStop(0, bright ? "rgba(252,247,240,0.07)" : "rgba(155,140,122,0.06)");
      g.addColorStop(1, "rgba(229,220,208,0)");
      dCtx.fillStyle = g;
      dCtx.fillRect(x - r, y - r, r * 2, r * 2);

      const bg = bCtx.createRadialGradient(x, y, 2, x, y, r);
      bg.addColorStop(0, bright ? "rgba(148,148,148,0.12)" : "rgba(112,112,112,0.12)");
      bg.addColorStop(1, "rgba(130,130,130,0)");
      bCtx.fillStyle = bg;
      bCtx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    const setup = (c, isColor) => {
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 1);
      if (isColor) t.encoding = THREE.sRGBEncoding;
      return t;
    };
    return { map: setup(diff, true), bumpMap: setup(bump, false) };
  }

  function createCanvasWeaveBump() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#a2a2a2";
    for (let i = 0; i < 128; i += 4) {
      ctx.fillRect(i, 0, 1.5, 128);
      ctx.fillRect(0, i, 128, 1.5);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 10);
    return t;
  }

  function createBoucleTexture(baseHex, fleckHex) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 850; i++) {
      ctx.fillStyle = fleckHex;
      ctx.fillRect((i * 37) % 128, (i * 71) % 128, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  // ===========================
  // Physical Materials
  // ===========================
  const marbleMaps = createCalacattaMarbleMaps();
  const marbleFloorMat = new THREE.MeshStandardMaterial({
    map: marbleMaps.map,
    roughnessMap: marbleMaps.roughnessMap,
    bumpMap: marbleMaps.bumpMap,
    bumpScale: 0.006,
    roughness: 0.95,
    metalness: 0.03,
    envMapIntensity: 0.72,
  });

  const oakFloorMaps = createHerringboneOakMaps();
  const oakFloorMat = new THREE.MeshStandardMaterial({
    map: oakFloorMaps.map,
    roughnessMap: oakFloorMaps.roughnessMap,
    bumpMap: oakFloorMaps.bumpMap,
    bumpScale: 0.01,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.55,
  });

  const plasterMaps = createLimePlasterMaps();
  const plasterLightMat = new THREE.MeshStandardMaterial({
    map: plasterMaps.map,
    bumpMap: plasterMaps.bumpMap,
    bumpScale: 0.0025,
    color: 0xf4ede3,
    roughness: 0.88,
  });

  const plasterWarmMat = new THREE.MeshStandardMaterial({
    map: plasterMaps.map,
    bumpMap: plasterMaps.bumpMap,
    bumpScale: 0.0025,
    color: 0xeadfd1,
    roughness: 0.88,
  });

  const smokedOakMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    roughness: 0.56,
    metalness: 0.04,
    envMapIntensity: 0.65,
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x4f3524,
    roughness: 0.45,
    metalness: 0.05,
    envMapIntensity: 0.7,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc59f6d,
    roughness: 0.25,
    metalness: 0.86,
    envMapIntensity: 1.2,
  });

  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x26211d,
    roughness: 0.38,
    metalness: 0.72,
    envMapIntensity: 0.85,
  });

  const tvBezelMat = new THREE.MeshStandardMaterial({
    color: 0x171513,
    roughness: 0.3,
    metalness: 0.8,
    envMapIntensity: 1.0,
  });

  const boucleMat = new THREE.MeshStandardMaterial({
    map: createBoucleTexture("#ebe4d8", "rgba(170,158,140,0.28)"),
    roughness: 0.94,
  });

  const rugMat = new THREE.MeshStandardMaterial({
    map: createBoucleTexture("#c7b6a0", "rgba(95,82,66,0.24)"),
    roughness: 0.96,
  });

  const travertineMat = new THREE.MeshStandardMaterial({
    map: marbleMaps.map,
    color: 0xd9ccb8,
    roughness: 0.58,
    envMapIntensity: 0.45,
  });

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd4,
    roughness: 0.36,
    metalness: 0.04,
    envMapIntensity: 0.8,
  });

  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xf3ede4,
    roughness: 0.85,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });

  const canvasBump = createCanvasWeaveBump();

  // ===========================
  // Balanced Lighting
  // ===========================
  const hemi = new THREE.HemisphereLight(0xfff5e8, 0x4b3d30, 0.72);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe4be, 1.4);
  sun.position.set(14, 13, -3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 24;
  sun.shadow.camera.bottom = -24;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 58;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  function addWarmFill(x, y, z, intensity = 10, distance = 16, color = 0xffe4c4) {
    const p = new THREE.PointLight(color, intensity, distance, 1.8);
    p.position.set(x, y, z);
    scene.add(p);
    return p;
  }

  addWarmFill(-1.2, 4.1, 0.2, 10, 16, 0xfff0db);
  addWarmFill(4.8, 4.0, -9.8, 12, 16, 0xffe3bd);
  addWarmFill(-1.4, 3.8, -19.8, 11, 16, 0xffdfb3);
  addWarmFill(2.6, 3.8, -30.0, 11, 15, 0xffd7a6);

  // ===========================
  // Scrollable 3-Page Web Page inside the Main Lobby TV (NO Buttons!)
  // ===========================
  let tvWebCanvas = null;
  let tvWebTexture = null;
  let tvScrollbarThumb = null;
  const TV_WIDTH = 5.6;
  const TV_HEIGHT = TV_WIDTH * (9 / 16); // ~3.15m

  function drawWrappedText(ctx, text, x, startY, maxWidth, lineHeight, font, color, align = "left") {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    const words = text.split(" ");
    const lines = [];
    let current = "";
    words.forEach((word) => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    });
    if (current) lines.push(current);
    lines.forEach((line, i) => ctx.fillText(line, x, startY + i * lineHeight));
    return startY + lines.length * lineHeight;
  }

  function renderTVWebpageCanvas() {
    if (!tvWebCanvas) return;
    const W = tvWebCanvas.width;   // 1920
    const H = tvWebCanvas.height;  // 3240 (3 full 1080p pages stacked vertically)
    const ctx = tvWebCanvas.getContext("2d");

    // Seamless tall dark luxury webpage background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, "#1c1713");
    bg.addColorStop(0.33, "#14110e");
    bg.addColorStop(0.66, "#191511");
    bg.addColorStop(1.0, "#100e0c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle vertical editorial margin rules
    ctx.strokeStyle = "rgba(207, 168, 123, 0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    // ---------------------------------------------------------
    // PAGE 1 (y: 0 .. 1080): LOGO, BRAND NAME & WELCOME
    // ---------------------------------------------------------
    const cx = W / 2;
    const ly = 260;

    // Architectural Logo Crest
    ctx.strokeStyle = "#cfa87b";
    ctx.lineWidth = 9;
    ctx.strokeRect(cx - 88, ly - 88, 176, 176);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 50, ly + 88);
    ctx.lineTo(cx - 50, ly - 10);
    ctx.arc(cx, ly - 10, 50, Math.PI, 0, false);
    ctx.lineTo(cx + 50, ly + 88);
    ctx.moveTo(cx, ly - 60);
    ctx.lineTo(cx, ly + 88);
    ctx.stroke();

    // Brand Name & Tagline
    ctx.textAlign = "center";
    ctx.fillStyle = "#f6f0e8";
    ctx.font = '500 132px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("ATELIER SOLIS", cx, 505);

    ctx.fillStyle = "#cfa87b";
    ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("INTERIOR ARCHITECTURE  &  FINE ART RESIDENCE", cx, 578);

    ctx.fillStyle = "rgba(246, 240, 232, 0.18)";
    ctx.fillRect(cx - 260, 645, 520, 2);

    ctx.fillStyle = "#f6f0e8";
    ctx.font = '400 72px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Welcome to the Living Gallery.", cx, 755);

    ctx.fillStyle = "rgba(246, 240, 232, 0.68)";
    ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("SCROLL DOWN TO READ ABOUT US, CONTACT, AND ENTER THE HOUSE  ↓", cx, 935);

    // Subtle section separator
    ctx.fillStyle = "rgba(207, 168, 123, 0.25)";
    ctx.fillRect(140, 1080, W - 280, 2);

    // ---------------------------------------------------------
    // PAGE 2 (y: 1080 .. 2160): ABOUT US
    // ---------------------------------------------------------
    const p2 = 1080;
    ctx.textAlign = "left";
    ctx.fillStyle = "#cfa87b";
    ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("01  /  ABOUT US", 150, p2 + 175);

    ctx.fillStyle = "#f6f0e8";
    ctx.font = '400 112px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Spaces Shaped", 150, p2 + 310);
    ctx.fillText("Around Original Art.", 150, p2 + 428);

    drawWrappedText(
      ctx,
      "Founded in 2018, Atelier Solis pairs museum-caliber paintings with serene residential architecture. We compose rooms in honed marble, herringbone white oak, and Belgian linen—turning quiet homes into living art galleries.",
      150,
      p2 + 530,
      W - 320,
      64,
      '300 42px "Plus Jakarta Sans", sans-serif',
      "rgba(246, 240, 232, 0.86)",
      "left"
    );

    const stats = [
      ["48+", "RESIDENCES DESIGNED"],
      ["120+", "CURATED PAINTINGS"],
      ["NY & MILAN", "ARCHITECTURE STUDIOS"],
    ];
    stats.forEach(([val, label], i) => {
      const sx = 150 + i * 560;
      ctx.fillStyle = "#cfa87b";
      ctx.font = '500 72px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(val, sx, p2 + 865);
      ctx.fillStyle = "rgba(246, 240, 232, 0.65)";
      ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label, sx, p2 + 912);
    });

    ctx.fillStyle = "rgba(207, 168, 123, 0.25)";
    ctx.fillRect(140, 2160, W - 280, 2);

    // ---------------------------------------------------------
    // PAGE 3 (y: 2160 .. 3240): CONTACT US
    // ---------------------------------------------------------
    const p3 = 2160;
    ctx.textAlign = "left";
    ctx.fillStyle = "#cfa87b";
    ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("02  /  CONTACT US", 150, p3 + 175);

    ctx.fillStyle = "#f6f0e8";
    ctx.font = '400 112px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Visit the Studio.", 150, p3 + 310);

    ctx.fillStyle = "#cfa87b";
    ctx.font = '500 76px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("hello@ateliersolis.com", 150, p3 + 455);

    ctx.fillStyle = "#f6f0e8";
    ctx.font = '500 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("+1 (212) 555-0194   •   Tue – Sat, 10:00 – 18:00", 150, p3 + 555);

    ctx.fillStyle = "rgba(246, 240, 232, 0.82)";
    ctx.font = '300 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("142 Mercer Street, SoHo, New York", 150, p3 + 670);
    ctx.fillText("Via Solferino 18, Brera, Milan", 150, p3 + 735);

    ctx.fillStyle = "rgba(207, 168, 123, 0.16)";
    ctx.fillRect(150, p3 + 810, W - 300, 2);

    ctx.fillStyle = "#cfa87b";
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("KEEP SCROLLING TO ENTER THE HOUSE & EXPLORE PAINTINGS  →", 150, p3 + 915);

    if (tvWebTexture) {
      tvWebTexture.needsUpdate = true;
    }
  }

  function addLobbyScrollableTV({ x, y, z }) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const mount = new THREE.Mesh(
      new THREE.BoxGeometry(TV_WIDTH * 0.78, TV_HEIGHT * 0.7, 0.04),
      darkBronzeMat
    );
    mount.position.z = 0.02;
    group.add(mount);

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(TV_WIDTH + 0.09, TV_HEIGHT + 0.09, 0.04),
      tvBezelMat
    );
    bezel.position.z = 0.055;
    bezel.castShadow = true;
    group.add(bezel);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xcfa87b })
    );
    led.position.set(TV_WIDTH / 2 - 0.1, -TV_HEIGHT / 2 - 0.02, 0.078);
    group.add(led);

    tvWebCanvas = document.createElement("canvas");
    tvWebCanvas.width = 1920;
    tvWebCanvas.height = 3240;

    tvWebTexture = new THREE.CanvasTexture(tvWebCanvas);
    tvWebTexture.encoding = THREE.sRGBEncoding;
    tvWebTexture.anisotropy = 8;
    tvWebTexture.wrapS = THREE.ClampToEdgeWrapping;
    tvWebTexture.wrapT = THREE.ClampToEdgeWrapping;
    tvWebTexture.repeat.set(1, 1 / 3);
    tvWebTexture.offset.set(0, 2 / 3); // Start at top (Page 1: Logo & Name)

    renderTVWebpageCanvas();

    const screenMat = new THREE.MeshStandardMaterial({
      map: tvWebTexture,
      emissiveMap: tvWebTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.88,
      roughness: 0.48,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(TV_WIDTH, TV_HEIGHT), screenMat);
    screenMesh.position.z = 0.078;
    group.add(screenMesh);

    // Subtle 3D scrollbar track & sliding thumb on right edge of TV screen
    const trackH = TV_HEIGHT * 0.82;
    const trackMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.022, trackH),
      new THREE.MeshBasicMaterial({ color: 0x3b3228 })
    );
    trackMesh.position.set(TV_WIDTH / 2 - 0.09, 0, 0.081);
    group.add(trackMesh);

    const thumbH = trackH / 3;
    tvScrollbarThumb = new THREE.Mesh(
      new THREE.PlaneGeometry(0.026, thumbH),
      new THREE.MeshBasicMaterial({ color: 0xcfa87b })
    );
    tvScrollbarThumb.position.set(TV_WIDTH / 2 - 0.09, (trackH - thumbH) / 2, 0.083);
    tvScrollbarThumb.userData = { trackH, thumbH };
    group.add(tvScrollbarThumb);

    scene.add(group);
    return group;
  }

  // ===========================
  // Room 2 Artist Info TV Screen (Same OLED Hardware Style, No Buttons)
  // ===========================
  let artistTVCanvas = null;
  let artistTVTexture = null;

  function renderArtistTVCanvas() {
    if (!artistTVCanvas) return;
    const W = artistTVCanvas.width;  // 1920
    const H = artistTVCanvas.height; // 1080
    const ctx = artistTVCanvas.getContext("2d");

    const bg = ctx.createRadialGradient(W * 0.25, H * 0.2, 60, W * 0.5, H * 0.5, W * 0.85);
    bg.addColorStop(0, "#231d17");
    bg.addColorStop(0.6, "#15120f");
    bg.addColorStop(1, "#0d0b09");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(207, 168, 123, 0.24)";
    ctx.lineWidth = 3;
    ctx.strokeRect(52, 52, W - 104, H - 104);

    // Subtle right-side decorative scrollbar rail matching the Lobby TV aesthetic
    ctx.fillStyle = "#3b3228";
    ctx.fillRect(W - 84, 110, 8, H - 220);
    ctx.fillStyle = "#cfa87b";
    ctx.fillRect(W - 85, 110, 10, 260);

    // Artist Portrait Monogram Medallion
    const mx = 195;
    const my = 215;
    ctx.strokeStyle = "#cfa87b";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(mx, my, 76, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#f6f0e8";
    ctx.font = '500 58px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("E V", mx, my + 20);

    // Header & Artist Name
    ctx.textAlign = "left";
    ctx.fillStyle = "#cfa87b";
    ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("ARTIST IN RESIDENCE", 315, 178);

    ctx.fillStyle = "#f6f0e8";
    ctx.font = '500 108px "Cormorant Garamond", Georgia, serif';
    ctx.fillText("Elena Vance", 310, 275);

    ctx.fillStyle = "rgba(246, 240, 232, 0.68)";
    ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("B. 1984, MILAN  •  OIL, TERRACOTTA PIGMENT & LIME PLASTER", 315, 330);

    ctx.fillStyle = "rgba(207, 168, 123, 0.25)";
    ctx.fillRect(120, 395, W - 260, 2);

    // Artist Bio
    drawWrappedText(
      ctx,
      "Working between Milan and New York, Elena Vance builds architectural canvases with mineral pigments and palette-knife plaster—capturing how late-afternoon sun carves quiet geometry across stone courtyards.",
      120,
      490,
      W - 280,
      62,
      '300 40px "Plus Jakarta Sans", sans-serif',
      "rgba(246, 240, 232, 0.88)",
      "left"
    );

    // Artist Highlights / Exhibitions Row
    const details = [
      ["SELECTED EXHIBITIONS", "Palazzo Reale Milan  •  SoHo Salon NY"],
      ["COLLECTION SERIES", "Sunlit Geometry (2024 – 2026)"],
      ["REPRESENTATION", "Exclusive to Atelier Solis"],
    ];
    details.forEach(([label, val], idx) => {
      const dx = 120 + idx * 565;
      ctx.fillStyle = "#cfa87b";
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label, dx, 845);

      ctx.fillStyle = "#f6f0e8";
      ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(val, dx, 895);
    });

    if (artistTVTexture) {
      artistTVTexture.needsUpdate = true;
    }
  }

  function addArtistInfoTV({ x, y, z, width = 3.2 }) {
    const height = width * (9 / 16);
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const mount = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.78, height * 0.7, 0.04),
      darkBronzeMat
    );
    mount.position.z = 0.02;
    group.add(mount);

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.08, height + 0.08, 0.04),
      tvBezelMat
    );
    bezel.position.z = 0.055;
    bezel.castShadow = true;
    group.add(bezel);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xcfa87b })
    );
    led.position.set(width / 2 - 0.09, -height / 2 - 0.018, 0.078);
    group.add(led);

    artistTVCanvas = document.createElement("canvas");
    artistTVCanvas.width = 1920;
    artistTVCanvas.height = 1080;

    artistTVTexture = new THREE.CanvasTexture(artistTVCanvas);
    artistTVTexture.encoding = THREE.sRGBEncoding;
    artistTVTexture.anisotropy = 8;

    renderArtistTVCanvas();

    const screenMat = new THREE.MeshStandardMaterial({
      map: artistTVTexture,
      emissiveMap: artistTVTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.86,
      roughness: 0.48,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), screenMat);
    screenMesh.position.z = 0.078;
    group.add(screenMesh);

    scene.add(group);
    return group;
  }

  // ===========================
  // Architecture Helpers
  // ===========================
  const H = 4.65;

  function addBox(x, y, z, w, h, d, mat, cast = false, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    scene.add(m);
    return m;
  }

  function addArchedWall(z, xMin, xMax, holeMin, holeMax, springY = 2.55, mat = plasterLightMat) {
    const cx = (holeMin + holeMax) / 2;
    const r = (holeMax - holeMin) / 2;
    const depth = 0.34;

    const shape = new THREE.Shape();
    shape.moveTo(xMin, 0);
    shape.lineTo(xMax, 0);
    shape.lineTo(xMax, H);
    shape.lineTo(xMin, H);
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(holeMin, 0);
    hole.lineTo(holeMin, springY);
    hole.absarc(cx, springY, r, Math.PI, 0, true);
    hole.lineTo(holeMax, 0);
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 36,
    });

    const uvAttr = geo.attributes.uv;
    const posAttr = geo.attributes.position;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, posAttr.getX(i) * 0.14, posAttr.getY(i) * 0.22);
    }
    uvAttr.needsUpdate = true;

    const wall = new THREE.Mesh(geo, mat);
    wall.position.set(0, 0, z - depth / 2);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);

    addBox(holeMin + 0.025, springY / 2, z, 0.05, springY, depth + 0.04, darkBronzeMat);
    addBox(holeMax - 0.025, springY / 2, z, 0.05, springY, depth + 0.04, darkBronzeMat);

    const archTrim = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.032, 12, 36, Math.PI),
      darkBronzeMat
    );
    archTrim.position.set(cx, springY, z + depth / 2 + 0.005);
    scene.add(archTrim);

    const archTrimBack = archTrim.clone();
    archTrimBack.position.z = z - depth / 2 - 0.005;
    scene.add(archTrimBack);

    addBox(xMin + (holeMin - xMin) / 2, 0.07, z + depth / 2 + 0.015, holeMin - xMin, 0.14, 0.03, darkBronzeMat);
    addBox(holeMax + (xMax - holeMax) / 2, 0.07, z + depth / 2 + 0.015, xMax - holeMax, 0.14, 0.03, darkBronzeMat);
  }

  function addBaseboardX(x, z, len, sideSign = 1) {
    addBox(x + sideSign * 0.16, 0.07, z, 0.03, 0.14, len, darkBronzeMat);
  }

  function addSculpturalVase(x, y, z, scale = 1) {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.16, 0.14),
      new THREE.Vector2(0.13, 0.28),
      new THREE.Vector2(0.06, 0.38),
      new THREE.Vector2(0.08, 0.44),
      new THREE.Vector2(0.065, 0.44),
    ];
    const vase = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), ceramicMat);
    vase.position.set(x, y, z);
    vase.scale.setScalar(scale);
    vase.castShadow = true;
    scene.add(vase);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b4236, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5c6d56, roughness: 0.78 });
    for (let i = 0; i < 3; i++) {
      const ang = (i - 1) * 0.35;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.48 * scale, 6), stemMat);
      stem.position.set(x + Math.sin(ang) * 0.08 * scale, y + 0.56 * scale, z + (i - 1) * 0.04);
      stem.rotation.z = -ang * 0.6;
      scene.add(stem);

      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 10, 8), leafMat);
      leaf.scale.set(1.2, 0.65, 0.9);
      leaf.position.set(x + Math.sin(ang) * 0.16 * scale, y + 0.78 * scale, z + (i - 1) * 0.05);
      scene.add(leaf);
    }
  }

  // ===========================
  // ROOM 1: MAIN LOBBY WITH SINGLE BIG TV SCREEN (x: -7.2 to 6.6, z: 6.4 to -4.8)
  // ===========================
  addBox(-0.3, -0.05, 0.8, 14.4, 0.1, 11.8, marbleFloorMat, false, true);
  addBox(-7.2, H / 2, 0.8, 0.3, H, 11.4, plasterLightMat, false, true);
  addBox(6.6, H / 2, 0.8, 0.3, H, 11.4, plasterWarmMat, false, true);
  addBox(-0.3, H / 2, 6.4, 14.2, H, 0.3, plasterLightMat, false, true);
  addBaseboardX(-7.2, 0.8, 11.0, 1);
  addBaseboardX(6.6, 0.8, 11.0, -1);

  addBox(-0.3, H + 0.1, 0.8, 14.4, 0.2, 11.8, plasterLightMat);
  addBox(-0.6, H - 0.02, 0.2, 5.6, 0.08, 4.4, new THREE.MeshBasicMaterial({ color: 0xfff3df }));
  for (let bx = -3.0; bx <= 1.8; bx += 1.6) {
    addBox(bx, H - 0.08, 0.2, 0.14, 0.18, 4.5, walnutMat);
  }

  // ONLY TV in the entire house: Big Scrollable Lobby TV beside Painting 0
  addLobbyScrollableTV({ x: -3.5, y: 2.22, z: -4.62 });

  addBox(-4.3, 0.4, -1.6, 2.2, 0.12, 0.62, travertineMat, true, true);
  const fLeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.36, 24), travertineMat);
  fLeg1.position.set(-5.05, 0.18, -1.6);
  fLeg1.castShadow = true;
  scene.add(fLeg1);
  const fLeg2 = fLeg1.clone();
  fLeg2.position.x = -3.55;
  scene.add(fLeg2);
  addSculpturalVase(-6.2, 0.0, -3.6, 1.2);

  addArchedWall(-4.8, -7.3, 6.7, 3.3, 5.5, 2.45, plasterLightMat);

  // ===========================
  // ROOM 2: LIVING SALON (Pure Architecture + Real Paintings, NO TV)
  // ===========================
  addBox(4.5, -0.05, -9.8, 12.6, 0.1, 10.6, oakFloorMat, false, true);
  addBox(4.5, H + 0.1, -9.8, 12.6, 0.2, 10.6, plasterLightMat);
  addBox(-1.5, H / 2, -9.8, 0.3, H, 10.2, plasterWarmMat, false, true);
  addBaseboardX(-1.5, -9.8, 9.8, 1);

  addBox(10.5, 0.25, -9.8, 0.32, 0.5, 10.2, plasterLightMat);
  addBox(10.5, 4.25, -9.8, 0.32, 0.8, 10.2, plasterLightMat);
  addBox(10.5, H / 2, -5.6, 0.32, H, 1.6, plasterLightMat);
  addBox(10.5, H / 2, -14.0, 0.32, H, 1.6, plasterLightMat);
  for (let mz = -13.0; mz <= -6.6; mz += 1.6) {
    addBox(10.45, 2.2, mz, 0.08, 3.5, 0.08, darkBronzeMat);
  }
  const glassPane = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 3.5),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, roughness: 0.08 })
  );
  glassPane.position.set(10.46, 2.2, -9.8);
  glassPane.rotation.y = -Math.PI / 2;
  scene.add(glassPane);

  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 8),
    new THREE.MeshBasicMaterial({ color: 0xf4d5ae })
  );
  skyBackdrop.position.set(16.5, 2.8, -9.8);
  skyBackdrop.rotation.y = -Math.PI / 2;
  scene.add(skyBackdrop);

  const gardenMat = new THREE.MeshStandardMaterial({ color: 0x3b4d37, roughness: 0.9 });
  for (let gz = -13.2; gz <= -6.4; gz += 2.2) {
    const cypress = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.2, 12), gardenMat);
    cypress.position.set(13.2 + (gz % 2) * 0.5, 2.1, gz);
    scene.add(cypress);
  }

  function addCurtain(x, z) {
    const geo = new THREE.PlaneGeometry(1.15, 3.85, 24, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, Math.sin(pos.getX(i) * 18) * 0.07);
    }
    geo.computeVertexNormals();
    const curtain = new THREE.Mesh(geo, linenMat);
    curtain.position.set(x, 2.15, z);
    curtain.rotation.y = -Math.PI / 2;
    scene.add(curtain);
  }
  addCurtain(10.22, -6.5);
  addCurtain(10.22, -13.1);

  addBox(6.4, 0.015, -10.0, 4.8, 0.025, 3.9, rugMat, false, true);
  addBox(7.85, 0.16, -10.0, 1.15, 0.24, 3.15, walnutMat, true, true);
  for (let cz = -11.0; cz <= -9.0; cz += 1.0) {
    addBox(7.78, 0.36, cz, 1.02, 0.2, 0.96, boucleMat, true, true);
    addBox(8.24, 0.62, cz, 0.24, 0.48, 0.96, boucleMat, true, true);
  }
  addBox(7.85, 0.44, -11.52, 1.1, 0.46, 0.2, boucleMat, true, true);
  addBox(7.85, 0.44, -8.48, 1.1, 0.46, 0.2, boucleMat, true, true);
  const pillow = addBox(7.95, 0.56, -11.0, 0.16, 0.34, 0.36, new THREE.MeshStandardMaterial({ color: 0xa65c3e, roughness: 0.9 }), true);
  pillow.rotation.z = 0.28;

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.07, 40), travertineMat);
  tableTop.position.set(5.9, 0.38, -10.0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  scene.add(tableTop);
  const tablePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.35, 32), travertineMat);
  tablePedestal.position.set(5.9, 0.18, -10.0);
  tablePedestal.castShadow = true;
  scene.add(tablePedestal);
  addBox(5.7, 0.44, -9.8, 0.36, 0.04, 0.28, darkBronzeMat, true);
  addBox(5.72, 0.48, -9.82, 0.3, 0.035, 0.24, ceramicMat, true);
  addSculpturalVase(6.15, 0.41, -10.25, 0.62);

  // Artist Info TV Screen on second wall (x: 2.25..5.45) beside Painting 1 (x: 6.32..9.38)
  addArtistInfoTV({ x: 3.85, y: 2.15, z: -14.62, width: 3.2 });

  addArchedWall(-14.8, -1.6, 10.6, -0.6, 1.8, 2.45, plasterLightMat);

  // ===========================
  // ROOM 3: DINING GALLERY (Pure Architecture + Real Paintings, NO TV)
  // ===========================
  addBox(-0.7, -0.05, -19.8, 12.8, 0.1, 10.6, marbleFloorMat, false, true);
  addBox(-0.7, H + 0.1, -19.8, 12.8, 0.2, 10.6, plasterLightMat);
  addBox(-6.8, H / 2, -19.8, 0.3, H, 10.2, plasterLightMat, false, true);
  addBox(5.4, H / 2, -19.8, 0.3, H, 10.2, plasterWarmMat, false, true);
  addBaseboardX(-6.8, -19.8, 9.8, 1);
  addBaseboardX(5.4, -19.8, 9.8, -1);

  addBox(-1.6, 0.76, -20.0, 1.38, 0.07, 3.2, walnutMat, true, true);
  const dPed1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.72, 24), travertineMat);
  dPed1.position.set(-1.6, 0.36, -19.05);
  dPed1.castShadow = true;
  scene.add(dPed1);
  const dPed2 = dPed1.clone();
  dPed2.position.z = -20.95;
  scene.add(dPed2);
  addSculpturalVase(-1.6, 0.79, -20.0, 0.72);

  function addDiningChair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.07, 24), boucleMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.36, 20, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
      walnutMat
    );
    back.position.y = 0.68;
    back.castShadow = true;
    g.add(back);
    [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.44, 8), walnutMat);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
    });
    scene.add(g);
  }
  [-21.0, -20.0, -19.0].forEach((cz) => {
    addDiningChair(-2.45, cz, Math.PI / 2);
    addDiningChair(-0.75, cz, -Math.PI / 2);
  });

  const chandRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8), brassMat);
  chandRod.position.set(-1.6, 3.88, -20.0);
  scene.add(chandRod);
  const chandRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.02, 12, 48), brassMat);
  chandRing.rotation.x = Math.PI / 2;
  chandRing.position.set(-1.6, 3.12, -20.0);
  scene.add(chandRing);
  const globeMat = new THREE.MeshBasicMaterial({ color: 0xfff0d4 });
  for (let g = 0; g < 6; g++) {
    const a = (g / 6) * Math.PI * 2;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), globeMat);
    globe.position.set(-1.6 + Math.cos(a) * 0.85, 3.12, -20.0 + Math.sin(a) * 0.85);
    scene.add(globe);
  }

  addArchedWall(-24.8, -6.9, 5.5, 1.6, 4.0, 2.45, plasterWarmMat);

  // ===========================
  // ROOM 4: PRIVATE STUDY (Pure Architecture + Real Painting, NO TV)
  // ===========================
  addBox(2.7, -0.05, -29.8, 12.2, 0.1, 10.6, oakFloorMat, false, true);
  addBox(2.7, H + 0.1, -29.8, 12.2, 0.2, 10.6, smokedOakMat);
  addBox(-3.2, H / 2, -29.8, 0.3, H, 10.2, smokedOakMat, false, true);
  addBox(8.6, H / 2, -29.8, 0.3, H, 10.2, smokedOakMat, false, true);
  addBox(2.7, H / 2, -34.8, 12.0, H, 0.3, plasterWarmMat, false, true);
  addBox(2.7, 0.07, -34.62, 11.4, 0.14, 0.04, smokedOakMat);

  addBox(-2.95, 1.85, -29.8, 0.42, 3.6, 5.4, walnutMat, true, true);
  for (let sy = 0.65; sy <= 3.1; sy += 0.62) {
    addBox(-2.82, sy, -29.8, 0.46, 0.04, 5.2, smokedOakMat);
    addBox(-2.74, sy - 0.025, -29.8, 0.04, 0.015, 5.0, new THREE.MeshBasicMaterial({ color: 0xffdfad }));
    const bookColors = [0x3d352e, 0x6b4c3b, 0xc8bca8, 0x2f3b45, 0x82553a];
    for (let bz = -32.0; bz <= -27.8; bz += 0.38) {
      if ((Math.round(sy * 10 + bz * 10) % 5) === 0) continue;
      const bh = 0.24 + ((Math.abs(bz * 3 + sy) % 3) * 0.06);
      addBox(
        -2.82,
        sy + 0.02 + bh / 2,
        bz,
        0.22,
        bh,
        0.06,
        new THREE.MeshStandardMaterial({
          color: bookColors[Math.abs(Math.round(bz * 7 + sy * 3)) % bookColors.length],
          roughness: 0.78,
        }),
        true
      );
    }
  }

  addBox(5.6, 0.015, -30.8, 3.4, 0.025, 3.2, rugMat, false, true);
  const loungeMat = new THREE.MeshStandardMaterial({ color: 0x7b4c32, roughness: 0.62 });
  addBox(5.9, 0.36, -31.0, 0.88, 0.18, 0.86, loungeMat, true, true);
  const loungeBack = addBox(6.28, 0.68, -31.0, 0.18, 0.62, 0.84, loungeMat, true, true);
  loungeBack.rotation.z = -0.18;
  addBox(5.0, 0.26, -31.0, 0.56, 0.14, 0.62, loungeMat, true, true);

  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.75, 12), brassMat);
  lampPost.position.set(6.45, 0.88, -31.9);
  scene.add(lampPost);
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.26, 0.34, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffeacc, side: THREE.DoubleSide })
  );
  lampShade.position.set(6.45, 1.72, -31.9);
  scene.add(lampShade);

  // ===========================
  // Framed Real Paintings (Centered cleanly in inner rooms!)
  // ===========================
  const paintingGroups = [];
  const paintingBases = [];

  function buildMuseumFrame(group, w, h) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
    const outer = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.08), walnutMat);
    outer.castShadow = true;
    group.add(outer);

    const fillet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.09), brassMat);
    group.add(fillet);

    const matboard = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.096),
      new THREE.MeshStandardMaterial({ color: 0xf2ece2, roughness: 0.92 })
    );
    group.add(matboard);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.45, 1.3), 0.038, 0.11), brassMat);
    lightBar.position.set(0, h / 2 + 0.22, 0.22);
    group.add(lightBar);

    const artSpot = new THREE.PointLight(0xffe4bc, 3.5, 5.2, 1.8);
    artSpot.position.set(0, h / 2 + 0.18, 0.65);
    group.add(artSpot);
  }

  function applyTextureToSlot(index, texture, imgWidth, imgHeight) {
    const group = paintingGroups[index];
    const { baseHeight, canvasMat } = paintingBases[index];
    const aspect = imgWidth && imgHeight ? imgWidth / imgHeight : 1.45;
    const clampedAspect = Math.min(1.65, Math.max(0.75, aspect));
    const finalW = baseHeight * clampedAspect;

    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    canvasMat.map = texture;
    canvasMat.needsUpdate = true;

    buildMuseumFrame(group, finalW, baseHeight);

    const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(finalW, baseHeight), canvasMat);
    artMesh.position.z = 0.055;
    group.add(artMesh);
  }

  function mountPainting({ index, x, y, z, rotY = 0, baseHeight = 2.05 }) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const canvasMat = new THREE.MeshStandardMaterial({
      bumpMap: canvasBump,
      bumpScale: 0.004,
      roughness: 0.56,
      metalness: 0.02,
    });

    scene.add(group);
    paintingGroups[index] = group;
    paintingBases[index] = { baseHeight, canvasMat };

    const loader = new THREE.TextureLoader();
    const initialSrc = LOCAL_DATA[index] || `assets/painting-${index + 1}.jpg`;
    loader.load(initialSrc, (tex) => {
      applyTextureToSlot(index, tex, tex.image?.width, tex.image?.height);
    });
  }

  mountPainting({ index: 0, x: 1.25, y: 2.15, z: -4.6, rotY: 0, baseHeight: 2.02 });              // Room 1 Foyer beside TV
  mountPainting({ index: 1, x: 7.85, y: 2.15, z: -14.6, rotY: 0, baseHeight: 2.12 });             // Room 2 Living beside Artist TV
  mountPainting({ index: 2, x: -1.32, y: 2.1, z: -10.2, rotY: Math.PI / 2, baseHeight: 2.05 });  // Room 2 Living left
  mountPainting({ index: 3, x: -6.62, y: 2.1, z: -20.0, rotY: Math.PI / 2, baseHeight: 2.15 });  // Room 3 Dining left
  mountPainting({ index: 4, x: -2.6, y: 2.15, z: -24.6, rotY: 0, baseHeight: 2.28 });             // Room 3 Dining centerpiece
  mountPainting({ index: 5, x: 2.7, y: 2.18, z: -34.6, rotY: 0, baseHeight: 2.45 });              // Room 4 Study centerpiece

  async function upgradeWithMuseumWorks() {
    try {
      const ids = MUSEUM_IDS.join(",");
      const res = await fetch(
        `https://api.artic.edu/api/v1/artworks?ids=${ids}&fields=id,image_id`
      );
      if (!res.ok) return;
      const json = await res.json();
      const iiifBase = json.config?.iiif_url || "https://www.artic.edu/iiif/2";
      const byId = new Map((json.data || []).map((item) => [item.id, item]));

      const texLoader = new THREE.TextureLoader();
      texLoader.setCrossOrigin("anonymous");

      MUSEUM_IDS.forEach((id, idx) => {
        const rec = byId.get(id);
        if (!rec?.image_id) return;
        const url = `${iiifBase}/${rec.image_id}/full/1000,/0/default.jpg`;
        texLoader.load(url, (tex) => {
          applyTextureToSlot(idx, tex, tex.image?.width, tex.image?.height);
        });
      });
    } catch {
      // Bundled real paintings already rendered on all walls
    }
  }
  upgradeWithMuseumWorks();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      renderTVWebpageCanvas();
      renderArtistTVCanvas();
    });
  }

  // ===========================
  // Two-Phase Scroll Engine:
  //   Phase 1 (p: 0.00 -> 0.40): Scroll TV Webpage (Logo -> About Us -> Contact Us)
  //   Phase 2 (p: 0.40 -> 1.00): Walk inside the 3D House Tour (Living -> Dining -> Study)
  // ===========================
  const TV_PHASE_END = 0.4;

  const lobbyStartPos = new THREE.Vector3(-1.1, 1.9, 2.7);
  const lobbyEndPos = new THREE.Vector3(-2.1, 1.94, 2.05);
  const lobbyStartLook = new THREE.Vector3(-1.35, 2.14, -4.6);
  const lobbyEndLook = new THREE.Vector3(-3.0, 2.2, -4.6);

  const tourPosCurve = new THREE.CatmullRomCurve3([
    lobbyEndPos.clone(),                  // tourT = 0.00 (Foyer TV bottom)
    new THREE.Vector3(2.4, 1.86, -1.6),   // Turning in Foyer toward Arch 1
    new THREE.Vector3(4.4, 1.8, -4.8),    // Exact center of Archway 1
    new THREE.Vector3(5.4, 1.82, -7.8),   // 04 Living Salon view (Artist TV + Painting 1)
    new THREE.Vector3(0.6, 1.8, -14.8),   // Exact center of Archway 2
    new THREE.Vector3(-1.8, 1.8, -18.2),  // 05 Dining Gallery view
    new THREE.Vector3(2.8, 1.78, -24.8),  // Exact center of Archway 3
    new THREE.Vector3(2.7, 1.78, -28.2),  // 06 Private Oak Study view
  ]);

  const tourLookCurve = new THREE.CatmullRomCurve3([
    lobbyEndLook.clone(),
    new THREE.Vector3(4.2, 1.96, -6.5),
    new THREE.Vector3(5.4, 1.94, -12.0),
    new THREE.Vector3(5.75, 2.08, -14.6),
    new THREE.Vector3(-1.6, 1.92, -20.5),
    new THREE.Vector3(-2.6, 2.04, -24.6),
    new THREE.Vector3(2.7, 1.94, -30.5),
    new THREE.Vector3(2.7, 2.08, -34.6),
  ]);

  let targetP = 0;
  let smoothP = 0;
  let mouseX = 0;
  let mouseY = 0;
  let activeStage = 0;

  function updateScrollTarget() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetP = Math.min(1, Math.max(0, window.scrollY / maxScroll));

    if (scrollCue) {
      scrollCue.classList.toggle("is-hidden", window.scrollY > 70);
    }

    const nextStage = Math.min(5, Math.floor(targetP * 5.99));
    if (nextStage !== activeStage) {
      activeStage = nextStage;
      roomBadge.textContent = STAGE_NAMES[activeStage];
      railSteps.forEach((btn, i) => btn.classList.toggle("is-active", i === activeStage));
      navButtons.forEach((btn) => {
        const z = Number(btn.dataset.zone);
        const match =
          z === activeStage || (z === 3 && activeStage >= 3);
        btn.classList.toggle("is-active", match);
      });
    }
  }

  window.addEventListener("scroll", updateScrollTarget, { passive: true });

  function scrollToZone(idx) {
    zones[idx]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  railSteps.forEach((btn, i) => btn.addEventListener("click", () => scrollToZone(i)));
  navButtons.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      scrollToZone(Number(btn.dataset.zone));
    });
  });

  window.addEventListener("pointermove", (e) => {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const tempPos = new THREE.Vector3();
  const tempLook = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);

    smoothP += (targetP - smoothP) * 0.08;

    // Phase 1: Scroll the 3-page webpage inside the Lobby TV
    const tvT = Math.min(1, Math.max(0, smoothP / TV_PHASE_END));
    if (tvWebTexture) {
      tvWebTexture.offset.y = (1 - tvT) * (2 / 3);
    }
    if (tvScrollbarThumb) {
      const { trackH, thumbH } = tvScrollbarThumb.userData;
      const topY = (trackH - thumbH) / 2;
      tvScrollbarThumb.position.y = topY - tvT * (trackH - thumbH);
    }

    // Camera position & look target across Phase 1 -> Phase 2
    if (smoothP <= TV_PHASE_END) {
      tempPos.lerpVectors(lobbyStartPos, lobbyEndPos, tvT);
      tempLook.lerpVectors(lobbyStartLook, lobbyEndLook, tvT);
    } else {
      const tourT = Math.min(1, (smoothP - TV_PHASE_END) / (1 - TV_PHASE_END));
      tourPosCurve.getPointAt(tourT, tempPos);
      tourLookCurve.getPointAt(tourT, tempLook);
    }

    camera.position.set(
      tempPos.x + mouseX * 0.12,
      tempPos.y - mouseY * 0.06,
      tempPos.z
    );
    camera.lookAt(tempLook.x + mouseX * 0.06, tempLook.y - mouseY * 0.04, tempLook.z);

    renderer.render(scene, camera);
  }

  updateScrollTarget();
  animate();
})();
