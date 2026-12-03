// engine3d.js — WebGL2 Realistic Human Character, Dining Table, 3-Layer Anatomical & Cutaway Renderer
// All code, comments, and identifiers in English; user-facing labels provided via localized Turkish strings.

const DigestiveEngine3D = (() => {
  const { Vec3, Mat4, clamp, lerp, smoothstep, solveTwoBoneIK, rayPointDist } = Math3D;

  // ==================== GLSL ES 3.00 SHADERS ====================
  const BG_VS = `#version 300 es
  precision highp float;
  out vec2 vUv;
  void main() {
    vec2 p[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
    vec2 pos = p[gl_VertexID];
    vUv = pos * 0.5 + 0.5;
    gl_Position = vec4(pos, 0.9999, 1.0);
  }`;

  const BG_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform int uSceneMode;
  uniform float uHumanModeBlend; // 1.0 = warm medical studio room, 0.0 = deep anatomical navy backdrop

  void main() {
    vec2 d = vUv - vec2(0.5, 0.54);
    float r = length(d * vec2(1.12, 1.0));
    vec3 colCenter, colEdge;

    if (uSceneMode == 0) {
      vec3 roomCenter = vec3(0.18, 0.25, 0.34);
      vec3 roomEdge   = vec3(0.06, 0.10, 0.16);
      vec3 anatCenter = vec3(0.075, 0.155, 0.265);
      vec3 anatEdge   = vec3(0.020, 0.048, 0.100);
      colCenter = mix(anatCenter, roomCenter, uHumanModeBlend);
      colEdge   = mix(anatEdge, roomEdge, uHumanModeBlend);
    } else if (uSceneMode == 1) {
      colCenter = vec3(0.19, 0.08, 0.15);
      colEdge   = vec3(0.05, 0.03, 0.08);
    } else {
      colCenter = vec3(0.09, 0.14, 0.24);
      colEdge   = vec3(0.03, 0.05, 0.10);
    }

    vec3 col = mix(colCenter, colEdge, smoothstep(0.0, 0.94, r));
    float ring = (1.0 - smoothstep(0.0, 0.004, abs(r - 0.38))) * (0.045 * (1.0 - uHumanModeBlend * 0.65));
    col += vec3(0.28, 0.74, 0.90) * ring;
    fragColor = vec4(col, 1.0);
  }`;

  const SURFACE_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aNorm;
  layout(location = 2) in vec2 aUv;

  uniform mat4 uModel;
  uniform mat4 uViewProj;
  uniform mat3 uNormalMat;
  uniform float uTime;
  uniform int uAnimMode;    // 0=none, 1=esophagus peristalsis, 2=stomach churn, 3=villus sway, 4=jaw chew, 5=subtle pulse, 6=subtle breathe
  uniform float uAnimParam; // bolus U, churn intensity, flat morph, or jaw-open/chew offset

  out vec3 vWorldPos;
  out vec3 vNormal;
  out vec3 vOrigNorm;
  out vec2 vUv;

  void main() {
    vec3 p = aPos;
    vec3 n = aNorm;

    if (uAnimMode == 1) {
      // Peristaltic traveling ring bulge down the esophagus!
      float dist = abs(aUv.x - uAnimParam);
      float wave = exp(-dist * dist * 85.0) * 0.072;
      float ripple = sin(aUv.x * 26.0 - uTime * 5.0) * 0.005;
      p += n * (wave + ripple);
    } else if (uAnimMode == 2) {
      // Rhythmic muscular stomach churning & mixing waves
      float amp = 0.014 + 0.028 * uAnimParam;
      float w = sin(aUv.x * 16.0 - uTime * 4.4) * cos(aUv.y * 6.283 + uTime * 1.5);
      p += n * (w * amp);
    } else if (uAnimMode == 3) {
      // Villus swaying & smooth flat-surface comparison morph
      float hFactor = smoothstep(-0.95, 0.7, p.y);
      float swayX = sin(uTime * 2.1 + p.x * 1.7 + p.z * 1.3) * 0.08 * hFactor;
      float swayZ = cos(uTime * 1.7 + p.z * 1.9 - p.x * 1.1) * 0.06 * hFactor;
      p.x += swayX * (1.0 - uAnimParam);
      p.z += swayZ * (1.0 - uAnimParam);
      p.y = mix(p.y, -0.92 + (p.y + 0.96) * 0.06, uAnimParam);
    } else if (uAnimMode == 4) {
      // Articulated lower jaw / teeth / lower lip drop & chewing hinge around temporomandibular pivot
      vec3 pivot = vec3(0.0, 3.12, 0.08);
      vec3 rel = p - pivot;
      float ang = uAnimParam * 0.28; // positive = jaw drops downward cleanly
      float ca = cos(ang), sa = sin(ang);
      p = pivot + vec3(rel.x, rel.y * ca - rel.z * sa, rel.y * sa + rel.z * ca);
    } else if (uAnimMode == 5) {
      // Subtle living biological micro-pulse
      float pulse = sin(uTime * 2.4 + p.y * 3.5 + p.x * 2.0) * 0.005 * (0.35 + uAnimParam);
      p += n * pulse;
    } else if (uAnimMode == 6) {
      // Natural gentle human breathing expansion on upper chest
      float chestMask = smoothstep(-0.5, 1.1, p.y) * (1.0 - smoothstep(1.2, 2.0, p.y));
      float breath = sin(uTime * 1.6) * 0.022 * chestMask;
      p.z += breath * max(0.0, n.z);
      p.y += breath * 0.35;
    }

    vec4 wp = uModel * vec4(p, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(uNormalMat * n);
    vOrigNorm = normalize(n);
    vUv = aUv;
    gl_Position = uViewProj * wp;
  }`;

  const SURFACE_FS = `#version 300 es
  precision highp float;
  in vec3 vWorldPos;
  in vec3 vNormal;
  in vec3 vOrigNorm;
  in vec2 vUv;

  uniform vec3 uCamPos;
  uniform vec3 uBaseColor;
  uniform vec3 uSubColor;
  uniform float uRoughness;
  uniform float uAlpha;
  uniform float uHighlight;
  uniform float uEmissive;
  uniform float uTextureType; // 0=glossy/liver/food, 1=muscular/mucosal organ, 2=lobulated pancreas, 3=translucent body glass, 4=matte/teeth/cloth, 5=human skin, 6=wood grain
  uniform float uCutaway;     // 0.0 = closed intact organ, 1.0 = longitudinal anterior cross-section open!
  uniform float uTime;
  uniform bool uLite;

  out vec4 fragColor;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i + vec3(0,0,0));
    float n100 = hash31(i + vec3(1,0,0));
    float n010 = hash31(i + vec3(0,1,0));
    float n110 = hash31(i + vec3(1,1,0));
    float n001 = hash31(i + vec3(0,0,1));
    float n101 = hash31(i + vec3(1,0,1));
    float n011 = hash31(i + vec3(0,1,1));
    float n111 = hash31(i + vec3(1,1,1));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  void main() {
    // True Longitudinal Anatomical Cross-Section / Cutaway for hollow organs!
    float cutRim = 0.0;
    if (uCutaway > 0.01) {
      float frontFactor = dot(normalize(vOrigNorm), vec3(0.0, 0.0, 1.0));
      float cutThreshold = mix(1.05, 0.06, uCutaway);
      if (frontFactor > cutThreshold) discard;
      // Highlight the anatomical cut tissue thickness edge
      cutRim = smoothstep(cutThreshold - 0.16, cutThreshold, frontFactor);
    }

    vec3 N = normalize(vNormal);
    bool isInterior = !gl_FrontFacing;
    if (isInterior) N = -N;

    vec3 V = normalize(uCamPos - vWorldPos);
    float ndotv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 2.5);

    // Translucent anatomical body shell shader (used when body fades in Mode 2 & Mode 3!)
    if (uTextureType > 2.5 && uTextureType < 3.5) {
      float rim = pow(1.0 - abs(dot(N, V)), 2.1);
      vec3 glassCol = mix(uBaseColor, vec3(0.76, 0.94, 1.0), rim * 0.72);
      float alpha = clamp((0.10 + rim * 0.44) * uAlpha, 0.0, 0.72);
      fragColor = vec4(glassCol, alpha);
      return;
    }

    float n1 = uLite ? 0.5 : noise3(vWorldPos * 6.5);
    float n2 = uLite ? 0.5 : noise3(vWorldPos * 16.0);
    vec3 base = uBaseColor;
    float rough = uRoughness;

    if (isInterior && uCutaway > 0.01) {
      // Rich grooved internal mucosal lumen shading (rugae, folds, villus ridges!)
      float foldPattern = sin(vUv.x * 58.0 + n1 * 4.5) * 0.5 + 0.5;
      float crossFold = sin(vUv.y * 28.0 + n2 * 3.0) * 0.5 + 0.5;
      base = mix(uBaseColor * 0.56, uSubColor * 0.82, foldPattern * 0.65 + crossFold * 0.35);
      rough = 0.22; // Moist glistening inner lumen!
    } else if (uTextureType > 0.5 && uTextureType < 1.5) {
      float vein = smoothstep(0.62, 0.82, sin(vUv.x * 38.0 + n1 * 5.0) * 0.5 + 0.5);
      base = mix(base * 0.92, base * 1.07, n1 * 0.6 + n2 * 0.4);
      base = mix(base, uSubColor * 0.95, vein * 0.14);
    } else if (uTextureType > 1.5 && uTextureType < 2.5) {
      float cell = sin(vWorldPos.x * 24.0 + n1 * 3.0) * cos(vWorldPos.y * 24.0 + n2 * 3.0);
      base *= 0.90 + 0.16 * (cell * 0.5 + 0.5);
    } else if (uTextureType > 4.5 && uTextureType < 5.5) {
      // Natural realistic human skin micro-tone & soft blush warmth
      base *= 0.96 + 0.06 * n1;
      rough = 0.56;
    } else if (uTextureType > 5.5 && uTextureType < 6.5) {
      // Natural oak wood grain for dining table
      float grain = sin(vWorldPos.x * 16.0 + n1 * 4.5) * 0.5 + 0.5;
      base = mix(base * 0.86, base * 1.10, grain);
      rough = 0.42;
    } else if (uTextureType < 0.5) {
      base *= 0.94 + 0.10 * n1;
    }

    // Anatomical cross-section cut-edge wall highlight!
    if (cutRim > 0.01) {
      base = mix(base, vec3(0.99, 0.86, 0.86), cutRim * 0.78);
    }

    // 3-Point Studio Medical Lighting
    vec3 L1 = normalize(vec3(0.52, 0.72, 0.88));
    vec3 L2 = normalize(vec3(-0.76, 0.28, 0.45));
    vec3 L3 = normalize(vec3(0.0, -0.70, -0.65));

    float wrap1 = clamp((dot(N, L1) + 0.44) / 1.44, 0.0, 1.0);
    float wrap2 = clamp((dot(N, L2) + 0.36) / 1.36, 0.0, 1.0);
    float rim3  = clamp(dot(N, L3), 0.0, 1.0);

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float shininess = mix(92.0, 14.0, clamp(rough, 0.0, 1.0));
    float spec1 = pow(max(dot(N, H1), 0.0), shininess) * (1.0 - rough * 0.76);
    float spec2 = uLite ? 0.0 : pow(max(dot(N, H2), 0.0), shininess * 0.6) * 0.22 * (1.0 - rough * 0.76);

    vec3 sss = uSubColor * fresnel * (uTextureType > 4.5 && uTextureType < 5.5 ? 0.24 : 0.38);

    vec3 col = base * (0.26 + wrap1 * 0.76)
             + base * vec3(0.72, 0.86, 1.0) * wrap2 * 0.26
             + vec3(0.85, 0.95, 1.0) * rim3 * 0.12
             + vec3(1.0, 0.98, 0.94) * spec1 * 0.56
             + vec3(0.75, 0.90, 1.0) * spec2
             + sss;

    float pulse = 0.68 + 0.32 * sin(uTime * 4.5);
    col += base * uEmissive * 0.55;
    if (uHighlight > 0.01) {
      vec3 hiTint = vec3(0.28, 0.95, 0.86);
      col = mix(col, col * 1.16 + hiTint * (0.16 + fresnel * 0.62) * pulse, uHighlight);
    }

    col = col / (col + vec3(0.32)) * 1.28;
    fragColor = vec4(col, uAlpha);
  }`;

  // ==================== ENGINE CREATION ====================
  function create(canvas, callbacks = {}, options = {}) {
    let quality = options.lite ? 1 : 0;
    const gl = canvas.getContext('webgl2', {
      antialias: quality === 0,
      alpha: false,
      powerPreference: quality > 0 ? 'low-power' : 'default',
    });
    if (!gl) return { supported: false };

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const error = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(error || 'WebGL shader compilation failed');
      }
      return sh;
    }

    function link(vsSrc, fsSrc) {
      const p = gl.createProgram();
      const vertex = compile(gl.VERTEX_SHADER, vsSrc);
      const fragment = compile(gl.FRAGMENT_SHADER, fsSrc);
      gl.attachShader(p, vertex);
      gl.attachShader(p, fragment);
      gl.linkProgram(p);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const error = gl.getProgramInfoLog(p);
        gl.deleteProgram(p);
        throw new Error(error || 'WebGL program link failed');
      }
      return p;
    }

    const bgProg = link(BG_VS, BG_FS);
    const surfProg = link(SURFACE_VS, SURFACE_FS);

    const bgU = {
      sceneMode: gl.getUniformLocation(bgProg, 'uSceneMode'),
      humanModeBlend: gl.getUniformLocation(bgProg, 'uHumanModeBlend'),
    };
    const surfU = {
      model: gl.getUniformLocation(surfProg, 'uModel'),
      viewProj: gl.getUniformLocation(surfProg, 'uViewProj'),
      normalMat: gl.getUniformLocation(surfProg, 'uNormalMat'),
      time: gl.getUniformLocation(surfProg, 'uTime'),
      animMode: gl.getUniformLocation(surfProg, 'uAnimMode'),
      animParam: gl.getUniformLocation(surfProg, 'uAnimParam'),
      camPos: gl.getUniformLocation(surfProg, 'uCamPos'),
      baseColor: gl.getUniformLocation(surfProg, 'uBaseColor'),
      subColor: gl.getUniformLocation(surfProg, 'uSubColor'),
      roughness: gl.getUniformLocation(surfProg, 'uRoughness'),
      alpha: gl.getUniformLocation(surfProg, 'uAlpha'),
      highlight: gl.getUniformLocation(surfProg, 'uHighlight'),
      emissive: gl.getUniformLocation(surfProg, 'uEmissive'),
      textureType: gl.getUniformLocation(surfProg, 'uTextureType'),
      cutaway: gl.getUniformLocation(surfProg, 'uCutaway'),
      lite: gl.getUniformLocation(surfProg, 'uLite'),
    };

    const buffers = [];
    const arrays = [];
    function uploadMesh(mesh) {
      const vao = gl.createVertexArray();
      arrays.push(vao);
      gl.bindVertexArray(vao);
      const makeBuf = (arr, loc, size) => {
        const b = gl.createBuffer();
        buffers.push(b);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      };
      makeBuf(mesh.positions, 0, 3);
      makeBuf(mesh.normals, 1, 3);
      makeBuf(mesh.uvs, 2, 2);
      const ib = gl.createBuffer();
      buffers.push(ib);
      const shortIndices = mesh.positions.length / 3 <= 65536;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shortIndices ? new Uint16Array(mesh.indices) : mesh.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, count: mesh.indices.length, indexType: shortIndices ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT };
    }

    const organism = Anatomy3D.buildOrganismScene({ lite: quality > 0 });

    const gpuOrgans = {};
    for (const k of Object.keys(organism.meshes)) gpuOrgans[k] = uploadMesh(organism.meshes[k]);

    const gpuHuman = {};
    for (const k of Object.keys(organism.human)) gpuHuman[k] = uploadMesh(organism.human[k]);

    const gpuDining = {
      tableMesh: uploadMesh(organism.dining.tableMesh),
      plateGeo: uploadMesh(organism.dining.plateGeo),
      carbLoaf: uploadMesh(organism.dining.carbLoaf),
      carbSlices: uploadMesh(organism.dining.carbSlices),
      proteinSteak: uploadMesh(organism.dining.proteinSteak),
      proteinEggWhite: uploadMesh(organism.dining.proteinEggWhite),
      proteinEggYolk: uploadMesh(organism.dining.proteinEggYolk),
      fatButter: uploadMesh(organism.dining.fatButter),
      fatAvocadoSkin: uploadMesh(organism.dining.fatAvocadoSkin),
      fatAvocadoFlesh: uploadMesh(organism.dining.fatAvocadoFlesh),
      fatAvocadoPit: uploadMesh(organism.dining.fatAvocadoPit),
      fatOilPool: uploadMesh(organism.dining.fatOilPool),
      waterGlass: uploadMesh(organism.dining.waterGlass),
      waterLiquid: uploadMesh(organism.dining.waterLiquid),
      biteChunkGeo: uploadMesh(organism.dining.biteChunkGeo),
    };

    let gpuVillus;
    const gpuSphere = uploadMesh(Anatomy3D.buildUnitSphere(10, 14));
    const gpuHex = uploadMesh(Anatomy3D.buildHexPrism());
    const gpuCube = uploadMesh(Anatomy3D.buildRoundedCube());
    const emptyVao = gl.createVertexArray();
    arrays.push(emptyVao);

    // ==================== ENGINE STATE ====================
    const state = {
      sceneMode: 'organism',   // 'organism' | 'villus' | 'compare'
      viewMode: 'human',       // DEFAULT: 'human' (Full Human View) | 'organs' (Translucent Body + Solid Organs) | 'cutaway' (Sliced-Open Lumen)
      bodyOpacity: 1.0,        // Smoothly animated 1.0 -> 0.22 -> 0.14
      tableOpacity: 1.0,       // Smoothly animated 1.0 -> 0.26 -> 0.16
      cutawayMix: 0.0,         // Smoothly animated 0.0 -> 1.0
      autoRevealOnSwallow: true,

      // Interactive Ingestion + Digestion State Machine
      ingestionPhase: 'idle',  // 'idle' | 'reach' | 'lift' | 'chew' | 'digest'
      phaseTimer: 0.0,
      jawOpen: 0.0,            // 0 = closed, 1 = wide open / chewing
      biteInHand: false,
      rightHandPos: [-1.42, -0.96, 1.30], // Resting politely near table edge

      selectedOrgan: 'agiz',
      hoveredOrgan: null,
      hoveredFood: null,
      foodType: 'karbonhidrat', // 'karbonhidrat' | 'protein' | 'yag' | 'karma' | 'su_mineral'
      journeyT: 0.0,
      playing: false,
      speed: 1.0,
      followCamera: false,
      showLabels: true,
      villusFlatMode: false,
      villusMorph: 0.0,
      comparePhase: 0.0,

      // Orbit Camera (default nicely frames realistic human + food table!)
      camYaw: 0.14,
      camPitch: 0.12,
      camDist: 10.8,
      camTarget: [0.0, 0.36, 0.45],
      tYaw: 0.14,
      tPitch: 0.12,
      tDist: 10.8,
      tTarget: [0.0, 0.36, 0.45],
      lastViewProj: Mat4.identity(),
      lastCamPos: [0, 1.2, 9.8],
      lastActiveCanalOrgan: 'agiz',
    };

    const ORGAN_CAMERAS = {
      overviewHuman:  { yaw: 0.14,  pitch: 0.12, dist: 10.8, target: [0.0,  0.36, 0.45] },
      overviewOrgans: { yaw: 0.02,  pitch: 0.06, dist: 9.2, target: [0.0, -0.05, 0.10] },
      eatingFocus:    { yaw: 0.34,  pitch: 0.10, dist: 7.2, target: [-0.25, 1.25, 0.75] },
      chewingFocus:   { yaw: 0.38,  pitch: 0.06, dist: 3.4, target: [0.0,  2.98, 0.50] },
      agiz:           { yaw: 0.52,  pitch: 0.06, dist: 3.2, target: [0.0,  2.92, 0.46] },
      yutak:          { yaw: 0.58,  pitch: 0.05, dist: 3.3, target: [0.0,  2.52, 0.04] },
      yemek_borusu:   { yaw: 0.28,  pitch: 0.04, dist: 4.5, target: [0.04, 1.30, 0.02] },
      mide:           { yaw: -0.18, pitch: 0.06, dist: 3.7, target: [0.36, -0.10, 0.20] },
      karaciger:      { yaw: 0.36,  pitch: 0.09, dist: 4.0, target: [-0.46, 0.08, 0.24] },
      pankreas:       { yaw: -0.14, pitch: -0.05, dist: 3.4, target: [0.16, -0.62, 0.08] },
      ince_bagirsak:  { yaw: 0.06,  pitch: 0.06, dist: 4.5, target: [0.00, -1.66, 0.26] },
      kalin_bagirsak: { yaw: 0.00,  pitch: 0.08, dist: 5.4, target: [0.00, -1.72, 0.22] },
      anus:           { yaw: 0.22,  pitch: -0.06, dist: 3.4, target: [0.00, -3.08, 0.02] },
      villus:         { yaw: 0.34,  pitch: 0.36, dist: 6.4, target: [0.00, -0.15, 0.00] },
      compare:        { yaw: 0.00,  pitch: 0.16, dist: 7.4, target: [0.00,  0.00, 0.00] },
    };

    function getCanalOrganAtT(t) {
      const r = organism.canalRanges;
      const order = ['agiz', 'yutak', 'yemek_borusu', 'mide', 'ince_bagirsak', 'kalin_bagirsak', 'anus'];
      for (const id of order) {
        if (t >= r[id].t0 && t <= r[id].t1) return id;
      }
      return t <= 0 ? 'agiz' : 'anus';
    }

    // ==================== RAYCASTING (BOTH FOOD PLATES AND ORGANS!) ====================
    const pointers = new Map();
    let movedDist = 0;

    function cameraTanHalf(aspect) {
      // Keep the whole torso in view on portrait displays without changing the 3D proportions.
      return Math.min(0.70, Math.tan(Math.PI * 42 / 360) * Math.max(1, 0.86 / aspect));
    }

    function getCanvasRay(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
      const aspect = rect.width / Math.max(1, rect.height);
      const tanHalf = cameraTanHalf(aspect);
      const eye = state.lastCamPos;
      const forward = Vec3.normalize(Vec3.sub(state.camTarget, eye));
      const right = Vec3.normalize(Vec3.cross(forward, [0, 1, 0]));
      const up = Vec3.cross(right, forward);
      const dir = Vec3.normalize(
        Vec3.add(Vec3.add(forward, Vec3.scale(right, nx * aspect * tanHalf)), Vec3.scale(up, ny * tanHalf))
      );
      return { origin: eye, dir };
    }

    function pickSceneTarget(clientX, clientY) {
      if (state.sceneMode !== 'organism') return null;
      const { origin, dir } = getCanvasRay(clientX, clientY);

      // Check food plates on table first when table is visible
      if (state.tableOpacity > 0.35) {
        let bestFood = null, bestFScore = Infinity;
        for (const fn of organism.dining.foodPickNodes) {
          const { dist, t } = rayPointDist(origin, dir, fn.pos);
          if (dist <= fn.r && t + dist < bestFScore) {
            bestFScore = t + dist;
            bestFood = fn.id;
          }
        }
        if (bestFood) return { type: 'food', id: bestFood };
      }

      // Check internal organs when organs are visible (Modes 2 & 3)
      if (state.viewMode !== 'human') {
        let bestOrg = null, bestOScore = Infinity;
        for (const node of organism.pickNodes) {
          const { dist, t } = rayPointDist(origin, dir, node.pos);
          if (dist <= node.r && t + dist * 1.4 < bestOScore) {
            bestOScore = t + dist * 1.4;
            bestOrg = node.id;
          }
        }
        if (bestOrg) return { type: 'organ', id: bestOrg };
      }
      return null;
    }

    function adjustCamera(yaw, pitch, zoom = 1) {
      if (state.followCamera) {
        state.followCamera = false;
        callbacks.onFollowChanged?.(false);
      }
      state.tYaw += yaw;
      state.tPitch = clamp(state.tPitch + pitch, -0.78, 1.08);
      state.tDist = clamp(state.tDist * zoom, 2.3, 16);
    }

    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || pointers.size > 1) return;
      movedDist = pointers.size ? Infinity : 0;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', e => {
      const previous = pointers.get(e.pointerId);
      if (previous) {
        const dx = e.clientX - previous[0];
        const dy = e.clientY - previous[1];
        movedDist += Math.hypot(dx, dy);
        if (pointers.size === 2) {
          const [, other] = Array.from(pointers).find(([id]) => id !== e.pointerId);
          const oldDistance = Math.hypot(previous[0] - other[0], previous[1] - other[1]);
          const newDistance = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
          if (oldDistance > 8 && newDistance > 8) adjustCamera(0, 0, oldDistance / newDistance);
        } else if (movedDist >= 4) {
          adjustCamera(-dx * 0.0085, dy * 0.0075);
        }
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
      } else if (!pointers.size && e.pointerType === 'mouse' && state.sceneMode === 'organism') {
        const hit = pickSceneTarget(e.clientX, e.clientY);
        state.hoveredOrgan = hit && hit.type === 'organ' ? hit.id : null;
        state.hoveredFood = hit && hit.type === 'food' ? hit.id : null;
        canvas.style.cursor = hit ? 'pointer' : 'grab';
      }
    });

    canvas.addEventListener('pointerup', e => {
      if (!pointers.delete(e.pointerId)) return;
      if (movedDist < 4 && state.sceneMode === 'organism') {
        const hit = pickSceneTarget(e.clientX, e.clientY);
        if (hit && hit.type === 'food') {
          setFoodType(hit.id);
          if (callbacks.onFoodSelect) callbacks.onFoodSelect(hit.id);
        } else if (hit && hit.type === 'organ') {
          focusOrgan(hit.id);
          if (callbacks.onOrganSelect) callbacks.onOrganSelect(hit.id);
        }
      }
    });
    canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); });
    canvas.addEventListener('lostpointercapture', e => { pointers.delete(e.pointerId); });
    canvas.addEventListener('pointerleave', () => {
      state.hoveredOrgan = null;
      state.hoveredFood = null;
    });

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      adjustCamera(0, 0, 1 + Math.sign(e.deltaY) * 0.09);
    }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const key = e.key;
      if (key === 'ArrowLeft') adjustCamera(0.18, 0);
      else if (key === 'ArrowRight') adjustCamera(-0.18, 0);
      else if (key === 'ArrowUp') adjustCamera(0, 0.13);
      else if (key === 'ArrowDown') adjustCamera(0, -0.13);
      else if (key === '+' || key === '=') adjustCamera(0, 0, 0.89);
      else if (key === '-') adjustCamera(0, 0, 1.12);
      else if (key === 'Home') resetCamera();
      else return;
      e.preventDefault();
    });

    // ==================== DRAW HELPERS ====================
    const ID_MAT = Mat4.identity();
    const ID_NMAT = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

    function drawMesh(gpuMesh, modelMat, opts) {
      gl.bindVertexArray(gpuMesh.vao);
      gl.uniformMatrix4fv(surfU.model, false, modelMat);
      gl.uniformMatrix3fv(surfU.normalMat, false, modelMat === ID_MAT ? ID_NMAT : Mat4.normalMat3(modelMat));
      gl.uniform1i(surfU.animMode, opts.animMode || 0);
      gl.uniform1f(surfU.animParam, opts.animParam || 0);
      gl.uniform3fv(surfU.baseColor, opts.color);
      gl.uniform3fv(surfU.subColor, opts.subColor || opts.color);
      gl.uniform1f(surfU.roughness, opts.roughness !== undefined ? opts.roughness : 0.32);
      gl.uniform1f(surfU.alpha, opts.alpha !== undefined ? opts.alpha : 1.0);
      gl.uniform1f(surfU.highlight, opts.highlight || 0.0);
      gl.uniform1f(surfU.emissive, opts.emissive || 0.0);
      gl.uniform1f(surfU.textureType, opts.textureType !== undefined ? opts.textureType : 1.0);
      gl.uniform1f(surfU.cutaway, opts.cutaway || 0.0);
      gl.drawElements(gl.TRIANGLES, gpuMesh.count, gpuMesh.indexType, 0);
    }

    function drawParticle(mesh, pos, scale, color, emissive = 0.60, rotY = 0, rotX = 0, alpha = 1.0) {
      let m = Mat4.translate(pos[0], pos[1], pos[2]);
      if (rotY) m = Mat4.multiply(m, Mat4.rotateY(rotY));
      if (rotX) m = Mat4.multiply(m, Mat4.rotateX(rotX));
      m = Mat4.multiply(m, Mat4.scale(scale, scale, scale));
      drawMesh(mesh, m, {
        color, subColor: color, roughness: 0.22, alpha, emissive, textureType: 0.0, cutaway: 0.0,
      });
    }

    // ==================== INGESTION & ARM IK UPDATE ====================
    const REST_RIGHT_HAND = [-1.48, -0.96, 1.32];
    const MOUTH_ENTRY_HAND = [-0.08, 2.74, 1.04];
    const REST_LEFT_HAND = [1.46, -0.96, 1.34];

    function updateIngestionAndDigestion(dt, time) {
      if (state.sceneMode !== 'organism') return;

      // Smoothly transition multi-layer parameters
      const targetBodyOp = state.viewMode === 'human' ? 1.0 : state.viewMode === 'organs' ? 0.26 : 0.16;
      const targetTableOp = state.viewMode === 'human' ? 1.0 : state.viewMode === 'organs' ? 0.24 : 0.14;
      const targetCut = state.viewMode === 'cutaway' ? 1.0 : 0.0;
      const smooth = 1 - Math.exp(-dt * 6.5);
      state.bodyOpacity = lerp(state.bodyOpacity, targetBodyOp, smooth);
      state.tableOpacity = lerp(state.tableOpacity, targetTableOp, smooth);
      state.cutawayMix = lerp(state.cutawayMix, targetCut, smooth);

      if (!state.playing) {
        // Gentle idle jaw closed & hand resting smoothly
        state.jawOpen = lerp(state.jawOpen, 0.0, smooth);
        if (state.ingestionPhase === 'idle') {
          state.rightHandPos = Vec3.lerp(state.rightHandPos, REST_RIGHT_HAND, smooth);
          state.biteInHand = false;
        }
        return;
      }

      const platePos = organism.dining.stations[state.foodType] || organism.dining.stations.karbonhidrat;
      const foodGrabPos = [platePos[0], platePos[1] + 0.14, platePos[2]];

      if (state.ingestionPhase === 'reach') {
        state.phaseTimer += dt * state.speed;
        const u = clamp(state.phaseTimer / 1.35, 0, 1);
        const e = smoothstep(0, 1, u);
        // Smooth arc slightly above table toward plate
        const arc = [
          lerp(REST_RIGHT_HAND[0], foodGrabPos[0], e),
          lerp(REST_RIGHT_HAND[1], foodGrabPos[1], e) + Math.sin(e * Math.PI) * 0.35,
          lerp(REST_RIGHT_HAND[2], foodGrabPos[2], e),
        ];
        state.rightHandPos = arc;
        state.jawOpen = lerp(state.jawOpen, 0.0, smooth);
        state.biteInHand = u > 0.85;
        if (u >= 1.0) {
          state.ingestionPhase = 'lift';
          state.phaseTimer = 0.0;
          state.biteInHand = true;
          if (callbacks.onPhaseChange) callbacks.onPhaseChange('lift', state.foodType);
        }
      } else if (state.ingestionPhase === 'lift') {
        state.phaseTimer += dt * state.speed;
        const u = clamp(state.phaseTimer / 1.45, 0, 1);
        const e = smoothstep(0, 1, u);
        const midX = lerp(foodGrabPos[0], MOUTH_ENTRY_HAND[0], e) - Math.sin(e * Math.PI) * 0.32;
        const midY = lerp(foodGrabPos[1], MOUTH_ENTRY_HAND[1], e) + Math.sin(e * Math.PI) * 0.25;
        const midZ = lerp(foodGrabPos[2], MOUTH_ENTRY_HAND[2], e) + Math.sin(e * Math.PI) * 0.22;
        state.rightHandPos = [midX, midY, midZ];
        // Open jaw nicely as bite approaches mouth!
        state.jawOpen = smoothstep(0.45, 0.98, u) * 0.95;
        state.biteInHand = u < 0.94;
        if (u >= 1.0) {
          state.ingestionPhase = 'chew';
          state.phaseTimer = 0.0;
          state.biteInHand = false;
          state.journeyT = 0.012; // Bite inside oral cavity!
          if (callbacks.onPhaseChange) callbacks.onPhaseChange('chew', state.foodType);
        }
      } else if (state.ingestionPhase === 'chew') {
        state.phaseTimer += dt * state.speed;
        const dur = state.foodType === 'su_mineral' ? 1.5 : 3.6;
        const u = clamp(state.phaseTimer / dur, 0, 1);
        // Right arm gracefully returns to table while jaw visibly chews!
        const ret = smoothstep(0.0, 0.55, u);
        state.rightHandPos = Vec3.lerp(MOUTH_ENTRY_HAND, REST_RIGHT_HAND, ret);
        if (state.foodType === 'su_mineral') {
          state.jawOpen = (1.0 - smoothstep(0.2, 0.8, u)) * 0.35;
        } else {
          // 5 clear rhythmic chewing bites!
          state.jawOpen = (0.5 - 0.5 * Math.cos(u * Math.PI * 10.0)) * 0.68;
        }
        state.journeyT = lerp(0.008, 0.028, u);
        if (callbacks.onJourneyTick) callbacks.onJourneyTick(state.journeyT, 'agiz');
        if (u >= 1.0) {
          state.ingestionPhase = 'digest';
          state.phaseTimer = 0.0;
          state.jawOpen = 0.0;
          // Auto-transition smoothly from Full Human View -> Cutaway/Inside View on swallow!
          if (state.autoRevealOnSwallow && state.viewMode === 'human') {
            setViewMode('cutaway', true);
          }
          if (callbacks.onPhaseChange) callbacks.onPhaseChange('digest', state.foodType);
        }
      } else if (state.ingestionPhase === 'digest') {
        state.jawOpen = lerp(state.jawOpen, 0.0, smooth);
        state.rightHandPos = Vec3.lerp(state.rightHandPos, REST_RIGHT_HAND, smooth);

        const activeNow = getCanalOrganAtT(state.journeyT);
        let rate = 0.042;
        if (activeNow === 'agiz') rate = 0.012;
        else if (activeNow === 'yutak') rate = 0.015;
        else if (activeNow === 'yemek_borusu') rate = 0.026;
        else if (activeNow === 'mide') rate = 0.017;
        else if (activeNow === 'ince_bagirsak') rate = state.journeyT < organism.duodenumEndT ? 0.020 : 0.064;
        else if (activeNow === 'kalin_bagirsak') rate = 0.052;
        else if (activeNow === 'anus') rate = 0.015;

        state.journeyT += dt * rate * state.speed;
        if (state.journeyT >= 1.0) {
          state.journeyT = 1.0;
          state.playing = false;
          state.ingestionPhase = 'idle';
          if (callbacks.onJourneyEnd) callbacks.onJourneyEnd();
        }
        const nextOrgan = getCanalOrganAtT(state.journeyT);
        if (nextOrgan !== state.lastActiveCanalOrgan) {
          state.lastActiveCanalOrgan = nextOrgan;
          if (callbacks.onCanalOrganChange) callbacks.onCanalOrganChange(nextOrgan);
        }
        if (callbacks.onJourneyTick) callbacks.onJourneyTick(state.journeyT, nextOrgan);
      }
    }

    // ==================== HUMAN BODY & ARTICULATED ARMS RENDER ====================
    function renderHumanExterior(time, translucentPass) {
      const alpha = translucentPass ? state.bodyOpacity : 1.0;
      const skinCol = [0.89, 0.71, 0.60];
      const skinSub = [0.96, 0.58, 0.50];
      const shirtCol = [0.22, 0.52, 0.62]; // Clean modern clinical teal-blue shirt
      const pantsCol = [0.16, 0.22, 0.34];
      const hairCol  = [0.18, 0.13, 0.10];
      const lipCol   = [0.76, 0.44, 0.44];

      // Choose glass shader when translucent, realistic shaded skin/clothing when solid!
      const skinTex = translucentPass ? 3.0 : 5.0;
      const clothTex = translucentPass ? 3.0 : 4.0;

      // Head, Neck, Hair, Facial Features
      drawMesh(gpuHuman.headUpper, ID_MAT, { color: skinCol, subColor: skinSub, alpha, textureType: skinTex, roughness: 0.55 });
      drawMesh(gpuHuman.jawLower, ID_MAT, { color: skinCol, subColor: skinSub, alpha, textureType: skinTex, roughness: 0.55, animMode: 4, animParam: state.jawOpen });
      drawMesh(gpuHuman.neckSkin, ID_MAT, { color: skinCol, subColor: skinSub, alpha, textureType: skinTex, roughness: 0.55 });
      drawMesh(gpuHuman.hairMain, ID_MAT, { color: hairCol, subColor: [0.28, 0.20, 0.15], alpha: translucentPass ? alpha * 0.75 : 1.0, textureType: clothTex, roughness: 0.68 });

      if (!translucentPass) {
        // Crisp facial details (eyes with subtle periodic blink, brows, lips)
        const blinkCycle = time % 4.3;
        const blink = blinkCycle > 4.14 ? Math.sin(((blinkCycle - 4.14) / 0.16) * Math.PI) : 0.0;
        if (blink < 0.65) {
          drawMesh(gpuHuman.eyesWhite, ID_MAT, { color: [0.97, 0.97, 0.98], roughness: 0.12, textureType: 0.0 });
          drawMesh(gpuHuman.eyesIris, ID_MAT, { color: [0.22, 0.16, 0.11], roughness: 0.08, textureType: 0.0 });
          drawMesh(gpuHuman.eyesPupil, ID_MAT, { color: [0.030, 0.022, 0.020], roughness: 0.32, textureType: 4.0 });
        }
        drawMesh(gpuHuman.eyebrows, ID_MAT, { color: hairCol, roughness: 0.75, textureType: 4.0 });
        drawMesh(gpuHuman.lipsUpper, ID_MAT, { color: lipCol, subColor: [0.85, 0.45, 0.48], roughness: 0.36, textureType: 5.0 });
        drawMesh(gpuHuman.lipsLower, ID_MAT, { color: lipCol, subColor: [0.85, 0.45, 0.48], roughness: 0.36, textureType: 5.0, animMode: 4, animParam: state.jawOpen });
      }

      // Torso Shirt & Seated Pelvis/Legs
      drawMesh(gpuHuman.shirtTorso, ID_MAT, {
        color: translucentPass ? [0.42, 0.78, 0.92] : shirtCol,
        subColor: [0.30, 0.65, 0.75],
        alpha, textureType: clothTex, roughness: 0.68,
        animMode: 6, animParam: 1.0,
      });
      if (!translucentPass) {
        drawMesh(gpuHuman.shirtCollar, ID_MAT, {
          color: [0.14, 0.36, 0.45], subColor: shirtCol,
          roughness: 0.77, textureType: clothTex,
        });
      }
      drawMesh(gpuHuman.pelvisLegs, ID_MAT, {
        color: translucentPass ? [0.35, 0.65, 0.85] : pantsCol,
        alpha: translucentPass ? alpha * 0.85 : 1.0,
        textureType: clothTex, roughness: 0.75,
      });

      // Articulated Left Arm (resting naturally on table)
      const shL = [1.74, 1.34, 0.00];
      const ikL = solveTwoBoneIK(shL, REST_LEFT_HAND, 1.76, 1.66, [0.85, -0.55, 0.10]);
      renderArticulatedArm(ikL, skinCol, skinSub, shirtCol, alpha, skinTex, clothTex, false);

      // Articulated Right Arm (animated reaching, picking up food & bringing to mouth!)
      const reachLean = state.ingestionPhase === 'reach' || state.ingestionPhase === 'lift' ? 0.14 : 0.0;
      const shR = [-1.74 + reachLean * 0.6, 1.34 - reachLean * 0.4, 0.00 + reachLean];
      const ikR = solveTwoBoneIK(shR, state.rightHandPos, 1.88, 1.80, [-0.85, -0.50, 0.18]);
      renderArticulatedArm(ikR, skinCol, skinSub, shirtCol, alpha, skinTex, clothTex, true);
    }

    function renderArticulatedArm(ik, skinCol, skinSub, shirtCol, alpha, skinTex, clothTex, isRightArm) {
      // Short sleeve covers upper 45% of upper arm
      const sleeveEnd = Vec3.lerp(ik.shoulder, ik.elbow, 0.44);
      const sleeveMat = Mat4.fromSegment(ik.shoulder, sleeveEnd, 1.08, 1.08);
      drawMesh(gpuHuman.armSegmentGeo, sleeveMat, {
        color: clothTex > 2.5 && clothTex < 3.5 ? [0.42, 0.78, 0.92] : shirtCol,
        alpha, textureType: clothTex, roughness: 0.68,
      });

      const upperMat = Mat4.fromSegment(ik.shoulder, ik.elbow, 0.94, 0.94);
      drawMesh(gpuHuman.armSegmentGeo, upperMat, { color: skinCol, subColor: skinSub, alpha, textureType: skinTex, roughness: 0.55 });

      const foreMat = Mat4.fromSegment(ik.elbow, ik.wrist, 0.95, 0.95);
      drawMesh(gpuHuman.forearmGeo, foreMat, { color: skinCol, subColor: skinSub, alpha, textureType: skinTex, roughness: 0.55 });

      // Hand oriented cleanly along forearm direction
      const fDir = Vec3.normalize(Vec3.sub(ik.wrist, ik.elbow));
      const hint = isRightArm ? [0, 1, 0.2] : [0, 1, 0.2];
      const xAxis = Vec3.normalize(Vec3.cross(hint, fDir));
      const zAxis = Vec3.normalize(Vec3.cross(fDir, xAxis));
      const handMat = Mat4.fromBasis(ik.wrist, isRightArm ? Vec3.scale(xAxis, -1) : xAxis, fDir, zAxis, 0.96);
      drawMesh(gpuHuman.handGeo, handMat, { color: skinCol, subColor: skinSub, alpha, textureType: skinTex, roughness: 0.55 });

      // Render food bite held neatly in right hand fingers during reach -> lift!
      if (isRightArm && state.biteInHand) {
        const bitePos = Vec3.add(ik.wrist, Vec3.scale(fDir, 0.34));
        const biteCols = {
          karbonhidrat: [0.92, 0.68, 0.30],
          protein:      [0.62, 0.24, 0.18],
          yag:          [0.96, 0.85, 0.24],
          karma:        [0.88, 0.56, 0.25],
          su_mineral:   [0.24, 0.84, 0.98],
        };
        const bc = biteCols[state.foodType] || biteCols.karbonhidrat;
        drawParticle(state.foodType === 'su_mineral' ? gpuSphere : gpuDining.biteChunkGeo, bitePos, 0.95, bc, 0.22);
      }
    }

    // ==================== DINING TABLE & 3D FOOD PLATES RENDER ====================
    function renderDiningTable(time, alpha) {
      if (alpha < 0.04) return;
      const isBlend = alpha < 0.98;
      if (isBlend) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      } else {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }

      // Warm oak wooden table
      drawMesh(gpuDining.tableMesh, ID_MAT, {
        color: [0.52, 0.34, 0.20], subColor: [0.64, 0.44, 0.26],
        roughness: 0.42, alpha, textureType: 6.0,
      });

      // 3 Ceramic Plates (Karbonhidrat, Protein, Yağ) with selection highlight!
      const st = organism.dining.stations;
      const plates = [
        { id: 'karbonhidrat', pos: st.karbonhidrat },
        { id: 'protein',      pos: st.protein },
        { id: 'yag',          pos: st.yag },
      ];
      for (const pl of plates) {
        const hi = (state.foodType === pl.id || (state.foodType === 'karma' && pl.id === 'protein')) ? 0.85 : (state.hoveredFood === pl.id ? 0.5 : 0.0);
        const pm = Mat4.translate(pl.pos[0], pl.pos[1], pl.pos[2]);
        drawMesh(gpuDining.plateGeo, pm, {
          color: [0.96, 0.97, 0.98], roughness: 0.16, alpha, highlight: hi, textureType: 0.0,
        });
      }

      // Plate 1 Food: Bread Loaf & Slices (Karbonhidrat)
      drawMesh(gpuDining.carbLoaf, ID_MAT, { color: [0.80, 0.52, 0.22], subColor: [0.94, 0.72, 0.36], roughness: 0.58, alpha, textureType: 2.0 });
      drawMesh(gpuDining.carbSlices, ID_MAT, { color: [0.96, 0.89, 0.72], subColor: [0.92, 0.78, 0.52], roughness: 0.65, alpha, textureType: 4.0 });

      // Plate 2 Food: Grilled Steak + Boiled Egg (Protein)
      drawMesh(gpuDining.proteinSteak, ID_MAT, { color: [0.54, 0.22, 0.16], subColor: [0.76, 0.30, 0.24], roughness: 0.34, alpha, textureType: 1.0 });
      drawMesh(gpuDining.proteinEggWhite, ID_MAT, { color: [0.97, 0.96, 0.92], roughness: 0.24, alpha, textureType: 0.0 });
      drawMesh(gpuDining.proteinEggYolk, ID_MAT, { color: [0.98, 0.74, 0.12], roughness: 0.26, alpha, textureType: 0.0 });

      // Plate 3 Food: Butter Pat + Halved Avocado + Olive Oil (Yağ / Lipit)
      drawMesh(gpuDining.fatButter, ID_MAT, { color: [0.98, 0.88, 0.42], roughness: 0.22, alpha, textureType: 0.0 });
      drawMesh(gpuDining.fatAvocadoSkin, ID_MAT, { color: [0.16, 0.34, 0.14], roughness: 0.52, alpha, textureType: 2.0 });
      drawMesh(gpuDining.fatAvocadoFlesh, ID_MAT, { color: [0.76, 0.86, 0.30], roughness: 0.36, alpha, textureType: 0.0 });
      drawMesh(gpuDining.fatAvocadoPit, ID_MAT, { color: [0.42, 0.24, 0.12], roughness: 0.24, alpha, textureType: 0.0 });
      drawMesh(gpuDining.fatOilPool, ID_MAT, { color: [0.86, 0.78, 0.14], roughness: 0.08, alpha, emissive: 0.12, textureType: 0.0 });

      // Sparkling Water Glass (Su, Vitamin & Mineral)
      const waterHi = state.foodType === 'su_mineral' ? 0.9 : (state.hoveredFood === 'su_mineral' ? 0.5 : 0.0);
      drawMesh(gpuDining.waterLiquid, ID_MAT, { color: [0.22, 0.82, 0.98], roughness: 0.08, alpha: alpha * 0.85, highlight: waterHi, emissive: 0.18, textureType: 0.0 });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawMesh(gpuDining.waterGlass, ID_MAT, { color: [0.76, 0.92, 1.0], alpha: alpha * 0.55, textureType: 3.0 });
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ==================== INTERNAL ORGANS + BOLUS + ENZYME VISUALIZATION ====================
    function renderInternalOrgansAndBolus(time) {
      const activeCanal = getCanalOrganAtT(state.journeyT);
      const ranges = organism.canalRanges;
      const cut = state.cutawayMix;

      const isHi = (id) => {
        if (state.viewMode === 'human') return 0.0;
        if (state.selectedOrgan === id) return 0.88;
        if (state.hoveredOrgan === id) return 0.52;
        if (state.playing && activeCanal === id) return 0.34;
        return 0.0;
      };

      const esoR = ranges.yemek_borusu;
      const inEso = state.journeyT >= esoR.t0 && state.journeyT <= esoR.t1;
      const esoU = inEso ? (state.journeyT - esoR.t0) / (esoR.t1 - esoR.t0) : -1.0;

      const stR = ranges.mide;
      const inStomach = state.journeyT >= stR.t0 && state.journeyT <= stR.t1;
      const inMouth = state.ingestionPhase === 'chew' || (state.journeyT <= ranges.agiz.t1 && state.ingestionPhase !== 'reach' && state.ingestionPhase !== 'lift');
      const siR = ranges.ince_bagirsak;
      const inSmallInt = state.journeyT >= siR.t0 && state.journeyT <= siR.t1;
      const inDuodenum = state.journeyT >= siR.t0 && state.journeyT <= organism.duodenumEndT;
      const liR = ranges.kalin_bagirsak;
      const inLargeInt = state.journeyT >= liR.t0 && state.journeyT <= liR.t1;

      gl.disable(gl.BLEND);
      gl.depthMask(true);

      // Oral cavity & Teeth (always rendered so chewing teeth are visible even when mouth opens in Full Human View!)
      drawMesh(gpuOrgans.teethUpper, ID_MAT, { color: [0.96, 0.94, 0.88], roughness: 0.18, highlight: isHi('agiz') * 0.4, textureType: 4.0 });
      drawMesh(gpuOrgans.teethLower, ID_MAT, { color: [0.96, 0.94, 0.88], roughness: 0.18, highlight: isHi('agiz') * 0.4, textureType: 4.0, animMode: 4, animParam: state.jawOpen });
      drawMesh(gpuOrgans.agiz, ID_MAT, { color: [0.84, 0.36, 0.42], subColor: [0.95, 0.45, 0.50], roughness: 0.30, highlight: isHi('agiz'), textureType: 1.0, cutaway: cut * 0.85 });

      // Skip hidden torso organs only when exterior is 100% opaque in Full Human View (huge visual cleanliness & speed!)
      if (state.bodyOpacity < 0.96) {
        drawMesh(gpuOrgans.salivary, ID_MAT, {
          color: [0.94, 0.82, 0.34], subColor: [1.0, 0.88, 0.42], roughness: 0.42,
          highlight: isHi('agiz'), emissive: inMouth ? 0.48 : 0.08, textureType: 2.0,
        });

        drawMesh(gpuOrgans.yutak, ID_MAT, {
          color: [0.82, 0.42, 0.45], subColor: [0.94, 0.50, 0.52], roughness: 0.34,
          highlight: isHi('yutak'), textureType: 1.0, cutaway: cut,
        });

        drawMesh(gpuOrgans.yemek_borusu, ID_MAT, {
          color: [0.84, 0.44, 0.46], subColor: [0.96, 0.54, 0.54], roughness: 0.30,
          highlight: isHi('yemek_borusu'), animMode: inEso ? 1 : 0, animParam: esoU,
          textureType: 1.0, cutaway: cut,
        });

        drawMesh(gpuOrgans.mide, ID_MAT, {
          color: [0.88, 0.42, 0.46], subColor: [0.98, 0.55, 0.55], roughness: 0.25,
          highlight: isHi('mide'), animMode: 2, animParam: inStomach ? 1.0 : 0.22,
          textureType: 1.0, cutaway: cut,
        });

        drawMesh(gpuOrgans.pankreas, ID_MAT, {
          color: [0.92, 0.75, 0.32], subColor: [1.0, 0.84, 0.42], roughness: 0.44,
          highlight: isHi('pankreas'), emissive: inDuodenum ? 0.42 : 0.05,
          animMode: 5, animParam: inDuodenum ? 1.0 : 0.2, textureType: 2.0,
        });

        // Liver slightly opens its medial overlap during cutaway so stomach & bile duct shine unobstructed
        drawMesh(gpuOrgans.karaciger, ID_MAT, {
          color: [0.56, 0.16, 0.15], subColor: [0.76, 0.25, 0.22], roughness: 0.16,
          highlight: isHi('karaciger'), textureType: 0.0, cutaway: cut * 0.42,
        });

        drawMesh(gpuOrgans.gallbladder, ID_MAT, {
          color: [0.16, 0.64, 0.32], subColor: [0.34, 0.90, 0.48], roughness: 0.20,
          highlight: isHi('karaciger'),
          emissive: (inDuodenum && (state.foodType === 'yag' || state.foodType === 'karma')) ? 0.65 : 0.12,
          textureType: 0.0,
        });

        drawMesh(gpuOrgans.ince_bagirsak, ID_MAT, {
          color: [0.91, 0.56, 0.54], subColor: [1.0, 0.68, 0.64], roughness: 0.25,
          highlight: isHi('ince_bagirsak'), animMode: 5, animParam: inSmallInt ? 1.0 : 0.2,
          textureType: 1.0, cutaway: cut,
        });
        drawMesh(gpuOrgans.duodenum, ID_MAT, {
          color: [0.88, 0.51, 0.45], subColor: [1.0, 0.67, 0.52], roughness: 0.27,
          highlight: isHi('ince_bagirsak'), emissive: inDuodenum ? 0.18 : 0.0,
          animMode: 5, animParam: inSmallInt ? 1.0 : 0.2, textureType: 1.0, cutaway: cut,
        });

        drawMesh(gpuOrgans.kalin_bagirsak, ID_MAT, {
          color: [0.70, 0.39, 0.48], subColor: [0.90, 0.55, 0.59], roughness: 0.34,
          highlight: isHi('kalin_bagirsak'), animMode: 5, animParam: inLargeInt ? 0.8 : 0.15,
          textureType: 1.0, cutaway: cut,
        });

        drawMesh(gpuOrgans.anus, ID_MAT, {
          color: [0.73, 0.41, 0.40], subColor: [0.86, 0.50, 0.48], roughness: 0.36,
          highlight: isHi('anus'), textureType: 1.0, cutaway: cut,
        });
      }

      // Draw animated Food Bolus + Macronutrient-Specific Enzymes!
      const showBolus = state.ingestionPhase === 'chew' || state.ingestionPhase === 'digest' || (state.viewMode !== 'human' && !state.biteInHand);
      if (showBolus) {
        renderBolusAndEnzymes(time, { inMouth, inStomach, inDuodenum, inSmallInt, inLargeInt, ranges });
      }
    }

    // Macronutrient-specific food bolus & enzyme particle renderer
    function renderBolusAndEnzymes(time, flags) {
      const { pos: bPos } = organism.masterSpline.sampleAt(state.journeyT);
      const t = state.journeyT;
      const food = state.foodType;
      const { inMouth, inStomach, inDuodenum, inSmallInt, inLargeInt, ranges } = flags;

      const foodColors = {
        karma:        [0.96, 0.68, 0.24],
        karbonhidrat: [0.95, 0.74, 0.26],
        protein:      [0.86, 0.26, 0.28],
        yag:          [0.98, 0.86, 0.16],
        su_mineral:   [0.22, 0.84, 0.98],
      };
      let mainCol = foodColors[food] || foodColors.karma;

      if (inLargeInt || t > ranges.kalin_bagirsak.t0) {
        const liFrac = clamp((t - ranges.kalin_bagirsak.t0) / Math.max(0.01, 1 - ranges.kalin_bagirsak.t0), 0, 1);
        mainCol = [lerp(mainCol[0], 0.54, liFrac * 0.85), lerp(mainCol[1], 0.36, liFrac * 0.85), lerp(mainCol[2], 0.20, liFrac * 0.85)];
      }

      const isWater = food === 'su_mineral';
      // Mechanically breaks into more, smaller fragments as chewing & churning happen!
      const chewFrag = state.ingestionPhase === 'chew' ? clamp(state.phaseTimer / 2.2, 0, 1) : 1.0;
      const desiredChunks = isWater ? 7 : (inMouth ? Math.round(lerp(2, 6, chewFrag)) : inStomach ? 8 : 10);
      const chunkCount = quality > 0 ? Math.max(2, Math.ceil(desiredChunks / 2)) : desiredChunks;
      const baseScale = isWater ? 0.042 : (inMouth ? lerp(0.095, 0.062, chewFrag) : lerp(0.064, 0.044, smoothstep(0.15, 0.55, t)));

      // Determine whether chemical cleavage into glowing hexagonal monomers has started for THIS macronutrient!
      const chemCleaved =
        isWater ||
        (food === 'karbonhidrat' && (t > ranges.agiz.t1 || (inMouth && chewFrag > 0.55))) ||
        (food === 'protein' && t > ranges.mide.t0 + 0.03) ||
        (food === 'yag' && t > (ranges.ince_bagirsak.t0 + organism.duodenumEndT) / 2) ||
        (food === 'karma' && t > ranges.agiz.t1);

      const particleStep = quality > 0 ? 2 : 1;
      for (let i = 0; i < chunkCount; i++) {
        const a = (i / chunkCount) * Math.PI * 2 + time * (inStomach ? 4.4 : inMouth ? 3.2 : 2.1);
        const spread = isWater ? 0.075 : (inStomach ? 0.115 : inMouth ? lerp(0.03, 0.08, chewFrag) : 0.06);
        const p = [
          bPos[0] + Math.cos(a) * spread * (0.5 + 0.5 * Math.sin(i * 2.3 + time)),
          bPos[1] + Math.sin(a * 1.3 + i) * spread * 0.7,
          bPos[2] + Math.sin(a) * spread * 0.8,
        ];
        let col = mainCol;
        if (food === 'karma' && t < ranges.kalin_bagirsak.t0) {
          const pal = [[0.98, 0.74, 0.22], [0.95, 0.30, 0.36], [0.98, 0.88, 0.18], [0.24, 0.86, 0.98]];
          col = pal[i % pal.length];
        }
        const mesh = (chemCleaved && i % 2 === 0) ? gpuHex : (isWater || food === 'yag' ? gpuSphere : gpuCube);
        drawParticle(mesh, p, baseScale * (0.82 + 0.32 * ((i % 3) / 2)), col, 0.72, time * 2.2 + i, time * 1.4);
      }

      // Additive glowing enzyme / secretion streams!
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);

      // Soft lumen locator halo around food bolus
      if (state.bodyOpacity < 0.95) {
        drawParticle(gpuSphere, bPos, 0.155 + 0.02 * Math.sin(time * 5.0), mainCol, 1.0, 0, 0, 0.26);
      }

      // 1) SALIVARY AMYLASE ENZYMES in Mouth (ONLY for Carbohydrates or Mixed Meal!)
      if (inMouth && (food === 'karbonhidrat' || food === 'karma')) {
        for (let i = 0; i < 8; i += particleStep) {
          const u = (time * 0.85 + i / 8) % 1;
          const side = (i / particleStep) % 2 === 0 ? 1 : -1;
          const p = Vec3.lerp([side * 0.42, 2.94, 0.18], bPos, u);
          drawParticle(gpuHex, p, 0.032, [0.22, 0.94, 1.0], 1.0, time * 4, 0, 0.92);
        }
      }

      // 2) GASTRIC JUICE & PEPSIN ENZYMES in Stomach (HIGHLIGHTED for Protein or Mixed Meal!)
      if (inStomach && (food === 'protein' || food === 'karma')) {
        for (let i = 0; i < 14; i += particleStep) {
          const a = time * 3.6 + (i / 14) * Math.PI * 2;
          const rad = 0.14 + 0.09 * Math.sin(time * 2.4 + i);
          const p = [
            bPos[0] + Math.cos(a) * rad,
            bPos[1] + Math.sin(a * 1.5) * rad * 0.8,
            bPos[2] + Math.sin(a) * rad * 0.75,
          ];
          drawParticle(gpuHex, p, 0.036, [0.92, 0.32, 1.0], 1.0, time * 4, i, 0.95);
        }
      }

      // 3) BILE EMULSIFICATION DROPLETS down Bile Duct -> Duodenum (HIGHLIGHTED for Fats or Mixed Meal!)
      if ((inDuodenum || state.selectedOrgan === 'karaciger') && (food === 'yag' || food === 'karma' || state.selectedOrgan === 'karaciger')) {
        for (let i = 0; i < 9; i += particleStep) {
          const u = (time * 0.62 + i / 9) % 1;
          const { pos } = organism.bileDuctSpline.sampleAt(u);
          drawParticle(gpuSphere, pos, 0.046, [0.16, 0.98, 0.46], 1.0, 0, 0, 0.95);
        }
      }

      // 4) PANCREATIC ENZYMES (Amylase / Trypsin / Lipase) down Pancreatic Duct -> Duodenum!
      if ((inDuodenum || state.selectedOrgan === 'pankreas') && (!isWater || state.selectedOrgan === 'pankreas')) {
        const enzCol = food === 'yag' ? [1.0, 0.78, 0.18] : food === 'protein' ? [0.85, 0.38, 1.0] : [0.46, 0.62, 1.0];
        for (let i = 0; i < 9; i += particleStep) {
          const u = (time * 0.68 + i / 9) % 1;
          const { pos } = organism.pancreaticDuctSpline.sampleAt(u);
          drawParticle(gpuHex, pos, 0.044, enzCol, 1.0, time * 4, 0, 0.95);
        }
      }

      // 5) Nutrient absorption at the intestinal lining, with separate paths shown in the villus scene.
      if (inSmallInt && !inDuodenum) {
        for (let i = 0; i < 12; i += particleStep) {
          const life = (time * 0.68 + i / 12) % 1;
          const ang = i * 2.39996 + time * 0.4;
          const rad = 0.08 + life * 0.34;
          const p = [bPos[0] + Math.cos(ang) * rad, bPos[1] + Math.sin(ang) * rad * 0.7, bPos[2] + 0.06 + life * 0.24];
          drawParticle(gpuHex, p, 0.036 * (1 - life * 0.5), mainCol, 1.0, time * 4, i, (1 - life) * 0.95);
        }
      }

      // 6) LARGE INTESTINE WATER & MINERAL REABSORPTION DROPLETS
      if (inLargeInt) {
        for (let i = 0; i < 10; i += particleStep) {
          const life = (time * 0.55 + i / 10) % 1;
          const ang = i * 2.39996;
          const rad = 0.12 + life * 0.30;
          const p = [bPos[0] + Math.cos(ang) * rad, bPos[1] + Math.sin(ang) * rad, bPos[2] + 0.08 + life * 0.18];
          drawParticle(gpuSphere, p, 0.038 * (1 - life * 0.4), [0.22, 0.84, 1.0], 1.0, 0, 0, (1 - life) * 0.92);
        }
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // Build live floating Turkish enzyme / process callout anchored right over active food bolus
    function computeActiveProcessCallout() {
      const food = state.foodType;
      if (state.ingestionPhase === 'reach' || state.ingestionPhase === 'lift') {
        const names = { karbonhidrat: 'Karbonhidrat (Ekmek)', protein: 'Protein (Et/Yumurta)', yag: 'Yağ (Tereyağı/Avokado)', su_mineral: 'Su & Mineral', karma: 'Karma Öğün' };
        return {
          pos: Vec3.add(state.rightHandPos, [0, 0.42, 0.15]),
          badge: `🍽️ ${names[food]} Alınıyor`,
          detail: state.ingestionPhase === 'reach' ? 'Tabaktan lokma alınıyor...' : 'Ağza götürülüyor...',
          tone: 'amber',
        };
      }
      if (state.ingestionPhase === 'chew') {
        if (food === 'karbonhidrat' || food === 'karma') {
          return {
            pos: [0.0, 3.42, 0.72],
            badge: '⚙️ Dişlerle Çiğneme + 💧 Tükürük Amilazı',
            detail: 'Fiziksel parçalama + karbonhidratların KİMYASAL sindirimi başladı!',
            tone: 'cyan',
          };
        }
        if (food === 'su_mineral') {
          return {
            pos: [0.0, 3.42, 0.72],
            badge: '💧 Su & Mineraller Yutuluyor',
            detail: 'Küçük moleküllüdür — ağızda sindirime uğramaz!',
            tone: 'cyan',
          };
        }
        return {
          pos: [0.0, 3.42, 0.72],
          badge: '⚙️ Dişlerle Mekanik Çiğneme',
          detail: 'Dişler besini ufaltır. Protein sindirimi midede, yağ sindiriminin büyük bölümü ince bağırsakta gerçekleşir.',
          tone: 'amber',
        };
      }

      if (state.ingestionPhase === 'digest' || state.viewMode !== 'human') {
        const { pos } = organism.masterSpline.sampleAt(state.journeyT);
        const org = getCanalOrganAtT(state.journeyT);
        const inDuod = org === 'ince_bagirsak' && state.journeyT <= organism.duodenumEndT;

        if (org === 'agiz') {
          if (food === 'su_mineral') {
            return { pos: Vec3.add(pos, [0, 0.42, 0.2]), badge: 'Ağızda Yutma', detail: 'Su ve mineraller sindirilmeden ilerler.', tone: 'cyan' };
          }
          return food === 'karbonhidrat' || food === 'karma'
            ? { pos: Vec3.add(pos, [0, 0.42, 0.2]), badge: '💧 Tükürük Amilaz Enzimi', detail: 'Karbonhidrat kimyasal sindirimi başlar + dişlerle fiziksel sindirim', tone: 'cyan' }
            : { pos: Vec3.add(pos, [0, 0.42, 0.2]), badge: '⚙️ Ağız — Fiziksel Sindirim', detail: 'Dişler besini küçük parçalara ayırır.', tone: 'amber' };
        }
        if (org === 'yutak' || org === 'yemek_borusu') {
          return { pos: Vec3.add(pos, [0.45, 0.15, 0.2]), badge: '➡️ Peristaltik Hareket (İletim)', detail: 'Kas dalgalarıyla mideye taşınır — sindirim gerçekleşmez!', tone: 'slate' };
        }
        if (org === 'mide') {
          if (food === 'protein' || food === 'karma') {
            return { pos: Vec3.add(pos, [0.48, 0.34, 0.25]), badge: '⚗️ Mide Öz Suyu • Pepsin Enzimi', detail: 'Kaslarla bulamaç + PROTEİN kimyasal sindirimi başladı!', tone: 'violet' };
          }
          return { pos: Vec3.add(pos, [0.48, 0.34, 0.25]), badge: '⚙️ Mide Kaslarıyla Bulamaç', detail: food === 'su_mineral' ? 'Sindirime uğramadan ince bağırsağa geçer.' : 'Mide kasları besini mide öz suyuyla karıştırır.', tone: 'amber' };
        }
        if (inDuod) {
          if (food === 'yag' || food === 'karma') {
            return { pos: Vec3.add(pos, [-0.35, 0.22, 0.35]), badge: '🟢 Safra (Fiziksel) + 🧬 Pankreas Lipazı (Kimyasal)', detail: 'Safra yağı küçük damlacıklara böler; Lipaz enzimi yapı taşlarına ayırır!', tone: 'emerald' };
          }
          if (food === 'protein') {
            return { pos: Vec3.add(pos, [0.30, 0.22, 0.35]), badge: '🧬 Pankreas Öz Suyu (Tripsin)', detail: 'Proteinlerin kimyasal sindirimi ince bağırsakta tamamlanıyor!', tone: 'violet' };
          }
          if (food === 'karbonhidrat') {
            return { pos: Vec3.add(pos, [0.30, 0.22, 0.35]), badge: '🧬 Pankreas Öz Suyu (Amilaz)', detail: 'Karbonhidratların kimyasal sindirimi ince bağırsakta tamamlanıyor!', tone: 'cyan' };
          }
          return { pos: Vec3.add(pos, [0.25, 0.22, 0.35]), badge: '💧 Doğrudan Emilime Hazır', detail: 'Su, vitamin ve mineraller sindirilmeden emilir!', tone: 'cyan' };
        }
        if (org === 'ince_bagirsak') {
          const fat = food === 'yag' || food === 'karma';
          return {
            pos: Vec3.add(pos, [0, 0.30, 0.38]),
            badge: fat ? 'Villuslarda Kan ve Lenf Yolları' : 'Villuslarda Emilim',
            detail: fat ? 'Uzun zincirli yağların sindirim ürünlerinin çoğu önce lenfe geçer.' : 'Glikoz ve amino asit gibi küçük yapı taşları kan kılcallarına geçer.',
            tone: 'emerald',
          };
        }
        if (org === 'kalin_bagirsak') {
          return { pos: Vec3.add(pos, [0, 0.34, 0.35]), badge: '💧 Su ve Mineral Emilimi', detail: 'Kalın bağırsak kalan suyun ve bazı minerallerin bir bölümünü emer.', tone: 'cyan' };
        }
        return { pos: Vec3.add(pos, [0.35, 0.15, 0.25]), badge: '🚪 Anüs — Atık Uzaklaştırma', detail: 'Sindirilemeyen posa (dışkı) vücuttan dışarı atılıyor.', tone: 'slate' };
      }
      return null;
    }

    // ==================== RENDER SCENE 1: REALISTIC HUMAN + ORGANS + TABLE ====================
    function renderOrganism(time) {
      if (state.bodyOpacity > 0.96) {
        // Mode 1: FULL HUMAN VIEW (Opaque solid character + solid table & foods + open-mouth teeth)
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        renderHumanExterior(time, false);
        renderInternalOrgansAndBolus(time);
        renderDiningTable(time, state.tableOpacity);
      } else {
        // Mode 2 (Organs) & Mode 3 (Cutaway): Opaque internal organs first, then translucent body shell & dimmed table!
        renderInternalOrgansAndBolus(time);
        renderDiningTable(time, state.tableOpacity);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        renderHumanExterior(time, true);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    // ==================== RENDER SCENE 2: 3D VILLUS MICROSCOPE ====================
    function renderVillus(time, dt) {
      if (!gpuVillus) {
        const mesh = Anatomy3D.buildVillusScene({ lite: quality > 0 });
        gpuVillus = {
          floor: uploadMesh(mesh.floorMesh),
          villi: uploadMesh(mesh.villiMesh),
          heroVilli: uploadMesh(mesh.heroVilliMesh),
          redCap: uploadMesh(mesh.redCapillaryMesh),
          blueCap: uploadMesh(mesh.blueCapillaryMesh),
          lymph: uploadMesh(mesh.lymphMesh),
          absorptionPaths: mesh.absorptionPaths,
        };
      }
      state.villusMorph = lerp(state.villusMorph, state.villusFlatMode ? 1.0 : 0.0, clamp(dt * 4.5, 0, 1));
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      drawMesh(gpuVillus.floor, ID_MAT, { color: [0.80, 0.42, 0.44], subColor: [0.94, 0.52, 0.50], roughness: 0.34, textureType: 1.0 });
      drawMesh(gpuVillus.villi, ID_MAT, { color: [0.92, 0.54, 0.53], subColor: [1.0, 0.70, 0.65], roughness: 0.25, animMode: 3, animParam: state.villusMorph, textureType: 1.0 });
      drawMesh(gpuVillus.redCap, ID_MAT, { color: [0.92, 0.16, 0.22], subColor: [1.0, 0.35, 0.35], roughness: 0.22, emissive: 0.25, animMode: 3, animParam: state.villusMorph, textureType: 0.0 });
      drawMesh(gpuVillus.blueCap, ID_MAT, { color: [0.18, 0.46, 0.95], subColor: [0.35, 0.68, 1.0], roughness: 0.22, emissive: 0.25, animMode: 3, animParam: state.villusMorph, textureType: 0.0 });
      drawMesh(gpuVillus.lymph, ID_MAT, { color: [0.10, 0.64, 0.38], subColor: [0.35, 0.92, 0.60], roughness: 0.24, emissive: 0.25, animMode: 3, animParam: state.villusMorph, textureType: 0.0 });

      function morphVillusPoint([x, y, z]) {
        const sway = smoothstep(-0.95, 0.7, y) * (1 - state.villusMorph);
        return [
          x + Math.sin(time * 2.1 + x * 1.7 + z * 1.3) * 0.08 * sway,
          lerp(y, -0.92 + (y + 0.96) * 0.06, state.villusMorph),
          z + Math.cos(time * 1.7 + z * 1.9 - x * 1.1) * 0.06 * sway,
        ];
      }

      const count = state.villusFlatMode ? 6 : quality > 0 ? 14 : 24;
      for (let i = 0; i < count; i++) {
        const path = gpuVillus.absorptionPaths[i % gpuVillus.absorptionPaths.length];
        const isLymph = i % 2 === 1;
        const route = isLymph ? path.lymph : path.blood;
        const speed = state.villusFlatMode ? 0.16 : 0.36;
        const phase = (time * speed + i / count) % 1;
        let pos;
        if (phase < 0.45) {
          const tip = morphVillusPoint(route.points[0]);
          pos = [tip[0], lerp(2.15, tip[1], phase / 0.45), tip[2]];
        } else {
          pos = morphVillusPoint(route.sampleAt((phase - 0.45) / 0.55).pos);
        }
        const color = isLymph ? [1, 0.84, 0.29] : [0.29, 0.86, 1.0];
        drawParticle(isLymph ? gpuSphere : gpuHex, pos, 0.069, color, 0.9, time * 2.5 + i, time * 1.3);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawMesh(gpuVillus.heroVilli, ID_MAT, { color: [0.96, 0.62, 0.60], subColor: [1.0, 0.78, 0.74], roughness: 0.18, alpha: 0.42, animMode: 3, animParam: state.villusMorph, textureType: 1.0 });
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // ==================== RENDER SCENE 3: 3D FİZİKSEL VS KİMYASAL ====================
    function renderCompare(time, dt) {
      state.comparePhase = (state.comparePhase + dt * 0.17) % 1.0;
      const p = state.comparePhase;
      const splitT = p < 0.15 ? 0 : p < 0.65 ? smoothstep(0.15, 0.65, p) : p < 0.88 ? 1.0 : 1.0 - smoothstep(0.88, 1.0, p);

      gl.disable(gl.BLEND);
      gl.depthMask(true);
      const offsets = [[-1,-1,-1],[1,-1,-1],[-1,1,-1],[1,1,-1],[-1,-1,1],[1,-1,1],[-1,1,1],[1,1,1]];
      for (let i = 0; i < offsets.length; i++) {
        const o = offsets[i];
        const gap = lerp(0.32, 0.76, splitT);
        drawParticle(gpuCube, [-1.95 + o[0] * gap, 0.05 + o[1] * gap * 0.82 + Math.sin(time * 2.2 + i) * 0.04 * splitT, o[2] * gap * 0.85], lerp(0.38, 0.30, splitT), [0.92, 0.66, 0.28], 0.18, splitT * 0.45 * (i % 2 ? -1 : 1) + time * 0.35, splitT * 0.25 * o[0]);
      }

      const monoOffsets = [[-1.05,0.45,0.15],[-0.35,0.55,-0.10],[0.35,0.48,0.12],[1.05,0.38,-0.08],[-0.75,-0.42,0.18],[0,-0.48,-0.15],[0.75,-0.40,0.12]];
      for (let i = 0; i < monoOffsets.length; i++) {
        const o = monoOffsets[i];
        const spread = lerp(0.62, 1.38, splitT);
        const pos = [1.95 + o[0] * spread, 0.05 + o[1] * spread + Math.sin(time * 2.8 + i * 1.4) * 0.12 * splitT, o[2] * spread + Math.cos(time * 2.3 + i) * 0.12 * splitT];
        drawParticle(gpuHex, pos, lerp(0.28, 0.22, splitT), [lerp(0.88, 1.0, splitT), lerp(0.46, 0.78, splitT), lerp(0.28, 0.18, splitT)], lerp(0.15, 0.95, splitT), time * 1.8 + i, time * 1.1);
        if (splitT < 0.55 && i < monoOffsets.length - 1 && i !== 3) {
          const oN = monoOffsets[i + 1];
          drawParticle(gpuSphere, [1.95 + (o[0] + oN[0]) * 0.5 * spread, 0.05 + (o[1] + oN[1]) * 0.5 * spread, (o[2] + oN[2]) * 0.5 * spread], 0.095 * (1 - splitT / 0.55), [0.95, 0.95, 0.98], 0.5);
        }
      }
      for (let i = 0; i < 6; i++) {
        const ang = time * 2.6 + (i / 6) * Math.PI * 2;
        const rad = lerp(1.65, 0.65, Math.sin(splitT * Math.PI));
        drawParticle(gpuSphere, [1.95 + Math.cos(ang) * rad, 0.05 + Math.sin(ang * 1.4) * rad * 0.65, Math.sin(ang) * rad * 0.65], i % 2 === 0 ? 0.15 : 0.11, i % 2 === 0 ? [0.62, 0.36, 1.0] : [0.22, 0.86, 1.0], 0.95);
      }
    }

    // ==================== MAIN RENDER LOOP ====================
    const maxBufferEdge = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 2048;
    let active = false;
    let rafId = null;
    let lastTs = null;
    let lastFrameTs = null;
    let time = 0;
    let slowTime = 0;

    function scheduleFrame() {
      if (active && rafId === null && !document.hidden) {
        rafId = requestAnimationFrame(frame);
      }
    }

    function refreshFrameLoop() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      lastTs = null;
      lastFrameTs = null;
      slowTime = 0;
      scheduleFrame();
    }

    function setActive(value) {
      if (active === Boolean(value)) return;
      active = Boolean(value);
      if (!active) pointers.clear();
      refreshFrameLoop();
    }

    function project3DTo2D(pt, viewProj, width, height) {
      const clip = Mat4.transformPoint(viewProj, pt);
      const visible = clip[3] > 0.1 && clip[2] >= -1.0 && clip[2] <= 1.0;
      return { x: (clip[0] * 0.5 + 0.5) * width, y: (1.0 - (clip[1] * 0.5 + 0.5)) * height, visible };
    }

    function frame(ts) {
      rafId = null;
      if (!active || document.hidden || gl.isContextLost()) return;
      scheduleFrame();
      const frameDelay = lastFrameTs === null ? 0 : ts - lastFrameTs;
      lastFrameTs = ts;
      // Step down resolution only after a sustained slowdown, without resetting view or lesson state.
      if (quality < 2) {
        const limit = quality > 0 ? 39 : 24;
        slowTime = frameDelay > limit ? slowTime + Math.min(frameDelay, 200) : Math.max(0, slowTime - frameDelay * 0.5);
        if (slowTime > 1200) {
          quality++;
          slowTime = 0;
        }
      }
      const moving = pointers.size > 0 || state.playing || state.sceneMode !== 'organism' ||
        Math.abs(state.tYaw - state.camYaw) > 0.004 || Math.abs(state.tPitch - state.camPitch) > 0.004 ||
        Math.abs(state.tDist - state.camDist) > 0.02 || Vec3.dist(state.camTarget, state.tTarget) > 0.02;
      const frameInterval = quality > 0 ? (moving ? 33 : 58) : (moving ? 16 : 36);
      if (lastTs !== null && ts - lastTs < frameInterval - 1) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        lastTs = null;
        return;
      }
      const dt = lastTs === null ? 1 / 60 : Math.min(0.10, (ts - lastTs) / 1000);
      lastTs = ts;
      time += dt;
      const budget = quality === 2 ? 260000 : quality === 1 ? 520000 : 1100000;
      const dpr = Math.min(window.devicePixelRatio || 1, quality > 0 ? 1 : 1.6,
        Math.sqrt(budget / (rect.width * rect.height)), maxBufferEdge / Math.max(rect.width, rect.height));
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);

      updateIngestionAndDigestion(dt, time);

      // Follow camera smoothly tracks food bolus (or chewing mouth!)
      if (state.sceneMode === 'organism' && state.followCamera) {
        if (state.ingestionPhase === 'reach' || state.ingestionPhase === 'lift') {
          state.tTarget = [state.rightHandPos[0] * 0.4, clamp(state.rightHandPos[1] + 0.7, -0.5, 2.8), 0.7];
          state.tDist = 6.2;
        } else if (state.ingestionPhase === 'chew') {
          state.tTarget = [0.0, 2.95, 0.52];
          state.tDist = 3.5;
        } else {
          const { pos } = organism.masterSpline.sampleAt(state.journeyT);
          state.tTarget = [pos[0] * 0.55, clamp(pos[1], -3.0, 2.9), pos[2]];
          state.tDist = 4.2;
        }
      }

      const damp = 1 - Math.exp(-dt * 7.2);
      state.camYaw = lerp(state.camYaw, state.tYaw, damp);
      state.camPitch = lerp(state.camPitch, state.tPitch, damp);
      state.camDist = lerp(state.camDist, state.tDist, damp);
      state.camTarget = Vec3.lerp(state.camTarget, state.tTarget, damp);

      const cp = Math.cos(state.camPitch);
      const eye = [
        state.camTarget[0] + Math.sin(state.camYaw) * cp * state.camDist,
        state.camTarget[1] + Math.sin(state.camPitch) * state.camDist,
        state.camTarget[2] + Math.cos(state.camYaw) * cp * state.camDist,
      ];
      state.lastCamPos = eye;

      const aspect = rect.width / rect.height;
      const proj = Mat4.perspective(2 * Math.atan(cameraTanHalf(aspect)), aspect, 0.1, 60.0);
      const view = Mat4.lookAt(eye, state.camTarget, [0, 1, 0]);
      const viewProj = Mat4.multiply(proj, view);
      state.lastViewProj = viewProj;

      gl.clearColor(0.03, 0.06, 0.12, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(bgProg);
      gl.bindVertexArray(emptyVao);
      gl.uniform1i(bgU.sceneMode, state.sceneMode === 'organism' ? 0 : state.sceneMode === 'villus' ? 1 : 2);
      gl.uniform1f(bgU.humanModeBlend, state.bodyOpacity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(surfProg);
      gl.uniformMatrix4fv(surfU.viewProj, false, viewProj);
      gl.uniform3fv(surfU.camPos, eye);
      gl.uniform1f(surfU.time, time);
      gl.uniform1i(surfU.lite, quality > 0 ? 1 : 0);

      if (state.sceneMode === 'organism') renderOrganism(time);
      else if (state.sceneMode === 'villus') renderVillus(time, dt);
      else renderCompare(time, dt);

      // Project floating 3D Organ pins, Food Table pins, and Live Enzyme Callout!
      if (callbacks.onOverlayProject) {
        if (state.sceneMode === 'organism') {
          const organPins = {};
          const showOrganPins = state.showLabels && state.viewMode !== 'human';
          if (showOrganPins) {
            for (const id of Object.keys(organism.labelAnchors)) {
              organPins[id] = project3DTo2D(organism.labelAnchors[id], viewProj, rect.width, rect.height);
            }
          }
          const foodPins = {};
          const showFoodPins = state.showLabels && state.viewMode === 'human';
          if (showFoodPins) {
            for (const id of Object.keys(organism.foodLabelAnchors)) {
              foodPins[id] = project3DTo2D(organism.foodLabelAnchors[id], viewProj, rect.width, rect.height);
            }
          }
          const proc = computeActiveProcessCallout();
          const activeCallout = proc ? {
            ...proc,
            screen: project3DTo2D(proc.pos, viewProj, rect.width, rect.height),
          } : null;

          callbacks.onOverlayProject({ showOrganPins, organPins, showFoodPins, foodPins, activeCallout });
        } else {
          callbacks.onOverlayProject({ showOrganPins: false, organPins: {}, showFoodPins: false, foodPins: {}, activeCallout: null });
        }
      }
    }

    document.addEventListener('visibilitychange', refreshFrameLoop);
    setActive(options.active !== false);

    // ==================== PUBLIC CONTROLLER API ====================
    function setViewMode(mode, silentAuto = false) {
      state.viewMode = mode; // 'human' | 'organs' | 'cutaway'
      if (mode === 'human') {
        const p = ORGAN_CAMERAS.overviewHuman;
        if (!state.playing) {
          state.tYaw = p.yaw; state.tPitch = p.pitch; state.tDist = p.dist; state.tTarget = p.target.slice();
        }
      } else if (!state.playing && state.tDist > 9.3) {
        const p = ORGAN_CAMERAS.overviewOrgans;
        state.tYaw = p.yaw; state.tPitch = p.pitch; state.tDist = p.dist; state.tTarget = p.target.slice();
      }
      if (callbacks.onViewModeChange) callbacks.onViewModeChange(mode, silentAuto);
    }

    function startEatSequence(foodId) {
      if (foodId) state.foodType = foodId;
      state.sceneMode = 'organism';
      state.ingestionPhase = 'reach';
      state.phaseTimer = 0.0;
      state.journeyT = 0.0;
      state.playing = true;
      state.biteInHand = false;
      state.selectedOrgan = 'agiz';
      state.lastActiveCanalOrgan = 'agiz';

      // Frame the realistic human + food table clearly for reaching, biting & chewing!
      const p = ORGAN_CAMERAS.eatingFocus;
      state.tYaw = p.yaw; state.tPitch = p.pitch; state.tDist = p.dist; state.tTarget = p.target.slice();
      if (callbacks.onPhaseChange) callbacks.onPhaseChange('reach', state.foodType);
    }

    function focusOrgan(organId) {
      state.selectedOrgan = organId;
      state.followCamera = false;
      if (callbacks.onFollowChanged) callbacks.onFollowChanged(false);
      // Automatically reveal organs if user clicks a specific internal organ while in Full Human View
      if (state.viewMode === 'human' && organId !== 'agiz') {
        setViewMode('organs', true);
      }
      const preset = ORGAN_CAMERAS[organId] || ORGAN_CAMERAS.overviewOrgans;
      state.tYaw = preset.yaw; state.tPitch = preset.pitch; state.tDist = preset.dist; state.tTarget = preset.target.slice();
    }

    function resetCamera() {
      state.followCamera = false;
      if (callbacks.onFollowChanged) callbacks.onFollowChanged(false);
      const p = state.sceneMode === 'organism'
        ? (state.viewMode === 'human' ? ORGAN_CAMERAS.overviewHuman : ORGAN_CAMERAS.overviewOrgans)
        : (state.sceneMode === 'villus' ? ORGAN_CAMERAS.villus : ORGAN_CAMERAS.compare);
      state.tYaw = p.yaw; state.tPitch = p.pitch; state.tDist = p.dist; state.tTarget = p.target.slice();
    }

    function setSceneMode(mode) {
      state.sceneMode = mode;
      state.followCamera = false;
      if (callbacks.onFollowChanged) callbacks.onFollowChanged(false);
      resetCamera();
    }

    function setFoodType(f) {
      state.foodType = f;
    }

    function setJourneyT(t, syncCallback = true) {
      state.journeyT = clamp(t, 0, 1);
      state.ingestionPhase = state.journeyT > 0.005 ? 'digest' : 'idle';
      const org = getCanalOrganAtT(state.journeyT);
      state.lastActiveCanalOrgan = org;
      if (syncCallback && callbacks.onCanalOrganChange) callbacks.onCanalOrganChange(org);
    }

    function jumpBolusToOrgan(organId) {
      const r = organism.canalRanges[organId];
      if (r) setJourneyT(lerp(r.t0, r.t1, 0.35), false);
      else if (organId === 'karaciger' || organId === 'pankreas') setJourneyT(organism.duodenumT, false);
    }

    return {
      supported: true,
      canalRanges: organism.canalRanges,
      duodenumT: organism.duodenumT,
      getState: () => state,
      getCanalOrganAtT,
      setViewMode,
      startEatSequence,
      focusOrgan,
      resetCamera,
      setSceneMode,
      setFoodType,
      setJourneyT,
      jumpBolusToOrgan,
      setPlaying: (v) => {
        state.playing = !!v;
        if (state.playing && state.ingestionPhase === 'idle') {
          state.ingestionPhase = state.journeyT > 0.02 && state.journeyT < 0.98 ? 'digest' : 'reach';
          state.phaseTimer = 0.0;
        }
      },
      setSpeed: (s) => { state.speed = s; },
      setFollowCamera: (v) => { state.followCamera = !!v; },
      setShowLabels: (v) => { state.showLabels = !!v; },
      setAutoRevealOnSwallow: (v) => { state.autoRevealOnSwallow = !!v; },
      setVillusFlatMode: (v) => { state.villusFlatMode = !!v; },
      setActive,
      destroy: () => {
        setActive(false);
        document.removeEventListener('visibilitychange', refreshFrameLoop);
        for (const buffer of buffers) gl.deleteBuffer(buffer);
        for (const array of arrays) gl.deleteVertexArray(array);
        gl.deleteProgram(bgProg);
        gl.deleteProgram(surfProg);
      },
    };
  }

  return { create };
})();
