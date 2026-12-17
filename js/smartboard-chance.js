/* Akıllı Tahta zar ve yazı-tura sahnesi.
   Matematik araçlarındaki gerçek 3B zar ve parayı (three.js + ChanceMotion yörüngeleri
   + ChanceAudio sesleri) herhangi bir kutuya yerleştirir. Ağdan model ya da ses indirmez. */
(function(root) {
  'use strict';
  var clamp = function(x, a, b) { return Math.max(a, Math.min(b, x)); };
  function now() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }

  function stage(kind, host, onLost) {
    var THREE = root.THREE; if(!THREE) return null;
    try {
      var R = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      R.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
      R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1;
      var S = new THREE.Scene(); S.background = new THREE.Color(0xf0f4f8);
      var C = new THREE.PerspectiveCamera(kind === 'dice' ? 32 : 30, 1, .1, 80);
      S.add(new THREE.HemisphereLight(0xffffff, 0x60758a, .8));
      var light = new THREE.DirectionalLight(0xffffff, 1.4); light.position.set(-3, 9, 5); light.castShadow = true; light.shadow.mapSize.set(1024, 1024);
      light.shadow.camera.left = -6; light.shadow.camera.right = 6; light.shadow.camera.top = 6; light.shadow.camera.bottom = -6; light.shadow.bias = -.0003; light.shadow.normalBias = .025; S.add(light);
      var fill = new THREE.DirectionalLight(0xc8e6ff, .45); fill.position.set(5, 3, -4); S.add(fill);
      var floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0xe9eef4, roughness: .95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
      var shape = new THREE.Shape(), w = kind === 'dice' ? 8 : 5.6, h = 4.1, r = .42;
      shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); shape.lineTo(w / 2, h / 2 - r); shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      shape.lineTo(-w / 2 + r, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      var tray = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: kind === 'dice' ? 0x123d44 : 0x233e52, roughness: .94 })); tray.rotation.x = -Math.PI / 2; tray.position.y = .005; tray.receiveShadow = true; S.add(tray);
      var group = new THREE.Group(); S.add(group);
      R.domElement.className = 'sb-chance-canvas'; R.domElement.setAttribute('aria-hidden', 'true'); host.prepend(R.domElement);
      function render() { R.render(S, C); }
      function resize() {
        var rect = host.getBoundingClientRect(), width = Math.max(1, rect.width || 300), height = Math.max(1, rect.height || 200);
        R.setSize(width, height, false); C.aspect = width / height;
        if(kind === 'dice') C.position.set(4.5, 6.7, 8.8); else C.position.set(3.2, 5.8, 7.6);
        if(C.aspect < 1.1) C.position.multiplyScalar(1.1 / C.aspect);
        C.lookAt(0, 1.15, 0); C.updateProjectionMatrix(); render();
      }
      var disposed = false;
      R.domElement.addEventListener('webglcontextlost', function(e) { e.preventDefault(); if(!disposed && onLost) onLost(); });
      var observer = root.ResizeObserver ? new root.ResizeObserver(resize) : null; if(observer) observer.observe(host);
      resize();
      return { THREE: THREE, R: R, S: S, C: C, group: group, render: render, resize: resize,
        dispose: function() { disposed = true; if(observer) observer.disconnect(); try { R.dispose(); R.forceContextLoss(); } catch (e) {} R.domElement.remove(); } };
    } catch (error) { return null; }
  }

  function buildDice(st, M) {
    var THREE = st.THREE, doc = root.document;
    var geometry = new THREE.BoxGeometry(1.05, 1.05, 1.05, 8, 8, 8), pos = geometry.attributes.position, norm = geometry.attributes.normal;
    for(var i = 0; i < pos.count; i++) {
      var v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)), q = new THREE.Vector3(clamp(v.x, -.405, .405), clamp(v.y, -.405, .405), clamp(v.z, -.405, .405)), n = v.clone().sub(q).normalize();
      v.copy(q).addScaledVector(n, .12); pos.setXYZ(i, v.x, v.y, v.z); norm.setXYZ(i, n.x, n.y, n.z);
    }
    geometry.computeBoundingSphere();
    var pip = doc.createElement('canvas'); pip.width = pip.height = 64; var pc = pip.getContext('2d'), g = pc.createRadialGradient(25, 23, 4, 32, 32, 30);
    g.addColorStop(0, '#121925'); g.addColorStop(.68, '#161c26'); g.addColorStop(.86, '#111722'); g.addColorStop(.94, '#65686d'); g.addColorStop(1, '#a8a5a0');
    pc.fillStyle = g; pc.beginPath(); pc.arc(32, 32, 31, 0, Math.PI * 2); pc.fill();
    var pipMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pip), transparent: true, polygonOffset: true, polygonOffsetFactor: -1 }), pipGeo = new THREE.CircleGeometry(.085, 24), bodies = [];
    var dots = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
    for(var d = 0; d < 3; d++) {
      var die = new THREE.Group(), body = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color: 0xfff6e5, roughness: .25, metalness: 0, clearcoat: .4, clearcoatRoughness: .24 }));
      body.castShadow = true; body.receiveShadow = true; die.add(body);
      Object.keys(M.normalByFace).forEach(function(value) {
        var normal = M.normalByFace[value], face = new THREE.Group();
        face.position.set(normal[0] * .527, normal[1] * .527, normal[2] * .527);
        face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(normal[0], normal[1], normal[2]));
        dots[value].forEach(function(xy) { var p = new THREE.Mesh(pipGeo, pipMat); p.position.set(xy[0] * .225, xy[1] * .225, 0); face.add(p); });
        die.add(face);
      });
      st.group.add(die); bodies.push(die);
    }
    function put(die, q) { die.quaternion.set(q.x, q.y, q.z, q.w); }
    return {
      setCount: function(n, faces) { bodies.forEach(function(die, i) { die.visible = i < n; die.position.set((i - (n - 1) / 2) * 1.9, .535, 0); put(die, M.faceQuaternion((faces && faces[i]) || [6, 3, 5][i], 0)); }); st.render(); },
      settle: function(plans) { plans.forEach(function(p, i) { bodies[i].position.set(p.x, .535, p.z); put(bodies[i], M.faceQuaternion(p.value, p.yaw)); }); st.render(); },
      update: function(plans, seconds) { plans.forEach(function(p, i) { var pose = M.dicePose(p, seconds); bodies[i].position.set(pose.x, pose.y, pose.z); put(bodies[i], pose.q); }); st.render(); }
    };
  }

  function buildCoin(st, M) {
    var THREE = st.THREE, doc = root.document;
    var edgeCanvas = doc.createElement('canvas'); edgeCanvas.width = 512; edgeCanvas.height = 32; var ec = edgeCanvas.getContext('2d');
    ec.fillStyle = '#b88d42'; ec.fillRect(0, 0, 512, 32); for(var x = 0; x < 512; x += 4) { ec.fillStyle = x % 8 ? '#e8c578' : '#6f532d'; ec.fillRect(x, 0, 2, 32); }
    var edgeTexture = new THREE.CanvasTexture(edgeCanvas), loader = new THREE.TextureLoader();
    var front = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .36, metalness: .62 }), back = front.clone();
    loader.load('/gorseller/yazi.png', function(t) { t.encoding = THREE.sRGBEncoding; front.map = t; front.needsUpdate = true; st.render(); });
    loader.load('/gorseller/tura.png', function(t) { t.encoding = THREE.sRGBEncoding; back.map = t; back.needsUpdate = true; st.render(); });
    var edge = new THREE.MeshStandardMaterial({ color: 0xe5b85b, map: edgeTexture, bumpMap: edgeTexture, bumpScale: .014, roughness: .32, metalness: .85 });
    var coin = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .09, 96, 1), [edge, front, back]); coin.castShadow = true; coin.receiveShadow = true; st.group.add(coin);
    var ringGeo = new THREE.TorusGeometry(.68, .012, 8, 96), ringMat = new THREE.MeshStandardMaterial({ color: 0xe3bd73, metalness: .85, roughness: .27 });
    [-.045, .045].forEach(function(y) { var ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = y; coin.add(ring); });
    function settle(result) { coin.position.set(0, .068, 0); coin.rotation.set(result === 'tura' ? Math.PI : 0, 0, 0); st.render(); }
    settle('yazi');
    return { settle: settle, update: function(run, seconds) { var pose = M.coinPose(run, seconds), q = pose.q; coin.position.set(pose.x, pose.y, pose.z); coin.quaternion.set(q.x, q.y, q.z, q.w); st.render(); } };
  }

  // kind: 'dice' | 'coin'. Dönen nesne null ise 3B kullanılamıyor demektir; çağıran basit görünümde kalır.
  function mount(host, kind, options) {
    var M = root.ChanceMotion; if(!M || !root.THREE || !host) return null;
    options = options || {};
    var frame = 0, run = null, lost = false;
    var st = stage(kind, host, function() { lost = true; cancel(); if(options.onLost) options.onLost(); });
    if(!st) return null;
    var scene = kind === 'dice' ? buildDice(st, M) : buildCoin(st, M);
    var audio = function() { return root.ChanceAudio; };
    var sound = function() { return !options.sound || options.sound(); };
    function reduce() { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    function finish() {
      if(!run) return; var r = run; run = null;
      if(kind === 'dice') { scene.settle(r.plans); r.resolve(r.plans.map(function(p) { return p.value; })); }
      else { scene.settle(r.result); r.resolve(r.result); }
    }
    function cancel() { if(frame) { root.cancelAnimationFrame(frame); frame = 0; } finish(); var a = audio(); if(a) a.stop(); }
    function tick() {
      frame = 0; if(!run) return;
      var r = run, seconds = (now() - r.start) / 1000, a = audio(), quiet = root.document.hidden || !sound();
      if(r.reduced) { if(seconds >= .18) { if(!quiet && a) a[kind === 'dice' ? 'diceImpact' : 'coinImpact'](.35); finish(); return; } }
      else if(kind === 'dice') {
        scene.update(r.plans, seconds);
        r.plans.forEach(function(p, i) { M.landings.dice.forEach(function(at, j) { var key = i + ':' + j, age = seconds - p.delay - at; if(age >= 0 && !r.events[key]) { r.events[key] = true; if(age < .14 && !quiet && a) a.diceImpact([.95, .53, .28, .12][j], 0, p.x / 3); } }); });
        if(seconds >= 1.72 + (r.plans.length - 1) * .075) { finish(); return; }
      } else {
        scene.update(r, seconds);
        M.landings.coin.forEach(function(at, j) { var age = seconds - at; if(age >= 0 && !r.events[j]) { r.events[j] = true; if(age < .14 && !quiet && a) a.coinImpact([.95, .48, .2][j]); } });
        if(seconds >= 1.72) { finish(); return; }
      }
      frame = root.requestAnimationFrame(tick);
    }
    function begin(extra) {
      cancel(); var a = audio(); if(a) { a.setEnabled(sound()); a.unlock(); }
      return new Promise(function(resolve) {
        run = Object.assign({ start: now(), events: {}, reduced: reduce(), resolve: resolve }, extra);
        if(kind === 'coin' && a && sound() && !run.reduced) a.coinLaunch();
        frame = root.requestAnimationFrame(tick);
      });
    }
    return {
      kind: kind,
      setCount: function(n, faces) { if(kind === 'dice' && !run) scene.setCount(clamp(n, 1, 3), faces); },
      roll: function(count) { return begin({ plans: M.dicePlan(count) }); },
      flip: function() { return begin({ result: Math.random() < .5 ? 'yazi' : 'tura', yaw: Math.random() * Math.PI * 2 }); },
      busy: function() { return !!run; },
      lost: function() { return lost; },
      resize: st.resize,
      dispose: function() { cancel(); st.dispose(); }
    };
  }

  var loading = null;
  // three.js (~600 KB) yalnızca zar aracı açılınca, sırayla yüklenir.
  function load() {
    if(root.THREE && root.ChanceMotion && root.ChanceAudio) return Promise.resolve(true);
    if(loading) return loading;
    var files = ['/js/vendor/three-r128.min.js', '/js/chance-audio.js', '/js/chance-studio.js'];
    loading = files.reduce(function(chain, src) {
      return chain.then(function() {
        if(src.indexOf('three') > -1 && root.THREE) return;
        if(src.indexOf('chance-audio') > -1 && root.ChanceAudio) return;
        if(src.indexOf('chance-studio') > -1 && root.ChanceMotion) return;
        return new Promise(function(resolve, reject) { var s = root.document.createElement('script'); s.src = src; s.async = false; s.onload = resolve; s.onerror = reject; root.document.head.appendChild(s); });
      });
    }, Promise.resolve()).then(function() { return !!(root.THREE && root.ChanceMotion); }, function() { loading = null; return false; });
    return loading;
  }

  root.SmartboardChance = { mount: mount, load: load };
})(typeof window === 'undefined' ? globalThis : window);
