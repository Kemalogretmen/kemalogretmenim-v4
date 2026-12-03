// Lightweight counterpart of the 3D scene. Uses the same lesson controls.
const DigestionSchematic = (() => {
  const { CANAL_ORDER, ORGANS } = DIGESTION_DATA;
  const durations = [2.5, 0.7, 1.8, 5.5, 9, 5, 1.5];
  const total = durations.reduce((sum, seconds) => sum + seconds, 0);
  let passed = 0;
  const ranges = durations.map(seconds => {
    const start = passed / total;
    passed += seconds;
    return [start, passed / total];
  });

  const routes = [
    'M194 99 Q210 102 207 112',
    'M207 112 Q206 120 204 126',
    'M204 126 C203 160 204 177 211 197',
    'M211 197 C246 197 250 219 239 238 Q224 257 207 242',
    'M207 242 C197 246 165 251 176 267 S236 251 236 276 S176 271 177 289 S234 283 235 305 S173 287 172 310 Q170 325 158 319',
    'M158 319 L151 319 L151 261 Q151 246 167 247 L253 247 Q267 247 267 262 L267 309 Q267 326 251 326 L231 326 Q213 326 213 345',
    'M213 345 L213 363',
  ];
  const organGroup = (id, contents) => `<g class="schematic-organ" data-schematic-organ="${id}" role="button" tabindex="0" aria-pressed="false" aria-label="${ORGANS[id].name}">${contents}</g>`;

  function create(container, callbacks) {
    const state = { sceneMode: 'organism', viewMode: 'human', journeyT: 0, playing: false,
      ingestionPhase: 'idle', speed: 1, showLabels: true, followCamera: false, villusFlatMode: false };
    let selected = 'agiz';
    let active = true;
    let frame = 0;
    let last = null;

    container.innerHTML = `
      <div class="schematic-caption"><strong>Önden görünüm</strong><span>Kesikli dallar yardımcı organların salgı yolunu gösterir.</span></div>
      <svg data-schematic-scene="organism" viewBox="0 0 420 437" aria-label="İnsan silueti ve sindirim organları">
        <path d="M173 152 L178 131 C158 123 157 102 157 79 C157 47 171 30 204 30 C236 30 250 49 250 79 C250 101 247 123 231 133 L237 153 L274 165 Q297 169 306 199 L331 296 Q336 311 324 318 Q313 322 306 306 L276 239 L274 330 Q272 359 256 380 L248 416 L164 416 L156 380 Q138 356 136 330 L135 237 L104 306 Q96 323 85 318 Q72 310 79 295 L103 197 Q111 170 133 165Z" fill="#243a51" stroke="#5c748b" stroke-width="2"/>
        ${organGroup('yemek_borusu', '<path d="M204 126 C203 160 204 177 211 197" stroke="#ff997e" stroke-width="15" fill="none" stroke-linecap="round"/>')}
        ${organGroup('karaciger', '<path d="M142 202 Q151 175 192 182 L235 187 Q240 195 222 205 Q184 226 142 222Z" fill="#bb525a" stroke="#f39a9f" stroke-width="2"/><path d="M181 214 Q172 219 176 234 Q184 239 188 226 L188 214Z" fill="#71b76a" stroke="#c6ee8b" stroke-width="2"/>')}
        ${organGroup('pankreas', '<path d="M190 245 Q217 228 255 235 L267 239 Q267 246 251 246 L209 255 Q198 257 190 252Z" fill="#ffd071" stroke="#faefab" stroke-width="2"/>')}
        ${organGroup('mide', '<path d="M210 188 Q226 192 236 185 Q250 183 256 206 Q264 235 240 249 Q220 264 201 247 L202 237 Q218 234 218 221 Q206 215 205 202Z" fill="#de785f" stroke="#fbbb9e" stroke-width="2"/>')}
        <path d="M182 229 Q183 244 207 249 M224 248 L207 249" fill="none" stroke="#cdf08d" stroke-width="2" stroke-dasharray="4 3" pointer-events="none"/>
        ${organGroup('ince_bagirsak', '<path d="M207 242 C197 246 165 251 176 267 S236 251 236 276 S176 271 177 289 S234 283 235 305 S173 287 172 310 Q170 325 158 319" fill="none" stroke="#ffc38a" stroke-width="12" stroke-linecap="round"/>')}
        ${organGroup('kalin_bagirsak', '<path d="M158 319 L151 319 L151 261 Q151 247 167 247 L253 247 Q267 247 267 262 L267 309 Q267 326 251 326 L231 326 Q213 326 213 345" fill="none" stroke="#c28ddd" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>')}
        ${organGroup('anus', '<path d="M213 345 L213 365" stroke="#d5a3e9" stroke-width="14" stroke-linecap="round"/><circle cx="213" cy="365" r="4" fill="#644274"/>')}
        ${organGroup('yutak', '<path d="M205 111 Q212 108 215 114 L212 127 L201 128 L199 119Z" fill="#ff927f" stroke="#ffe0c7" stroke-width="2"/>')}
        ${organGroup('agiz', '<path d="M183 96 Q192 90 201 95 L210 102 Q204 111 196 108 L183 102Z" fill="#f2798a" stroke="#ffc2c6" stroke-width="2"/>')}
        <g class="schematic-routes" fill="none">${routes.map(route => `<path d="${route}"/>`).join('')}</g>
        <circle class="schematic-bolus" cx="194" cy="99" r="5"/>
      </svg>
      <svg data-schematic-scene="villus" viewBox="0 0 420 320" role="img" aria-label="Villuslu veya düz bağırsak yüzeyi, kan kılcalları ve lenf damarı" hidden>
        <path class="villus-fold" d="M44 248 H110 C142 247 140 189 138 142 C134 75 155 46 209 46 C263 46 286 75 282 142 C277 213 280 246 312 248 H376 V286 H44Z" fill="#954b57" stroke="#f6a8a7" stroke-width="5"/>
        <path class="villus-flat" d="M44 228 H376 V286 H44Z" fill="#954b57" stroke="#f6a8a7" stroke-width="5"/>
        <g class="villus-fold" fill="none" stroke-width="9" stroke-linecap="round">
          <path d="M150 272 Q164 236 163 155 Q157 80 201 71" stroke="#f39799"/>
          <path d="M201 71 Q258 62 254 158 L251 270" stroke="#8eaffd"/>
          <path d="M211 109 L211 268" stroke="#89d9a8"/>
        </g>
        <g class="villus-flat" fill="none" stroke-width="8" stroke-linecap="round"><path d="M78 268 H190" stroke="#f39799"/><path d="M195 268 H254" stroke="#8eaffd"/><path d="M260 268 H341" stroke="#89d9a8"/></g>
        <circle cx="91" cy="123" r="7" fill="#fff1b7"/><circle cx="317" cy="152" r="7" fill="#9febbc"/>
        <path d="M103 136 L146 157 M307 165 L234 200" fill="none" stroke="#e0eaf3" stroke-width="3" stroke-dasharray="5 6"/>
        <text x="22" y="106" fill="#fff1b7">Glikoz</text><text x="286" y="119" fill="#9febbc">Yağ ürünleri*</text>
        <text x="44" y="308" fill="#fbb0b8">Kan kılcalları</text><text x="229" y="308" fill="#9febbc">Lenf damarı</text>
      </svg>
      <svg data-schematic-scene="compare" viewBox="0 0 420 275" role="img" aria-label="Fiziksel sindirimde parçalar küçülür. Kimyasal sindirimde molekül bağları değişir." hidden>
        <rect x="14" y="16" width="177" height="240" rx="14" fill="#382c2b" stroke="#b78155"/>
        <rect x="229" y="16" width="177" height="240" rx="14" fill="#272743" stroke="#8c7ec4"/>
        <text x="49" y="54" fill="#ffdaaa">Fiziksel</text><text x="279" y="54" fill="#ddd2ff">Kimyasal</text>
        <rect x="76" y="83" width="54" height="43" rx="7" fill="#f6bc82"/>
        <path d="M103 139 V166 M96 159 L103 166 L110 159 M318 139 V166 M311 159 L318 166 L325 159" fill="none" stroke="#dae6f3" stroke-width="3"/>
        <path d="M75 187 H97 V204 H75Z M105 187 H131 V205 H105Z M76 212 H98 V227 H76Z M108 214 H131 V227 H108Z" fill="#f6bc82"/>
        <path d="M259 105 H378" stroke="#c4a8f3" stroke-width="5"/>
        <g fill="#c4a8f3"><circle cx="263" cy="105" r="12"/><circle cx="300" cy="105" r="12"/><circle cx="337" cy="105" r="12"/><circle cx="374" cy="105" r="12"/><circle cx="263" cy="194" r="11"/><circle cx="303" cy="219" r="11"/><circle cx="335" cy="194" r="11"/><circle cx="375" cy="217" r="11"/></g>
      </svg>`;

    const caption = container.querySelector('.schematic-caption');
    const sections = [...container.querySelectorAll('[data-schematic-scene]')];
    const shapes = [...container.querySelectorAll('[data-schematic-organ]')];
    const paths = [...container.querySelectorAll('.schematic-routes path')];
    const marker = container.querySelector('.schematic-bolus');
    const lengths = paths.map(path => path.getTotalLength?.() || 0);
    const indexAt = t => Math.max(0, ranges.findIndex(([, end]) => t < end || end === 1));
    const getCanalOrganAtT = t => CANAL_ORDER[indexAt(t)];

    function drawMarker() {
      const i = indexAt(state.journeyT);
      const [start, end] = ranges[i];
      const point = paths[i].getPointAtLength?.(lengths[i] * (state.journeyT - start) / (end - start));
      if (!point) return;
      marker.setAttribute('cx', point.x);
      marker.setAttribute('cy', point.y);
    }

    function focusOrgan(id) {
      if (selected === id && shapes.some(el => el.getAttribute('aria-pressed') === 'true')) return;
      selected = id;
      shapes.forEach(el => el.setAttribute('aria-pressed', String(el.dataset.schematicOrgan === id)));
    }

    function setJourneyT(t) {
      const before = getCanalOrganAtT(state.journeyT);
      state.journeyT = Math.max(0, Math.min(1, t));
      const current = getCanalOrganAtT(state.journeyT);
      if (state.playing) focusOrgan(current);
      drawMarker();
      if (before !== current) callbacks.onCanalOrganChange(current);
      if (state.playing) callbacks.onJourneyTick(state.journeyT, current);
    }

    function stopFrame() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      last = null;
    }

    function loop(now) {
      frame = 0;
      if (last !== null) setJourneyT(state.journeyT + Math.min(100, now - last) * state.speed / (total * 1000));
      last = now;
      if (state.journeyT >= 1) {
        state.playing = false;
        state.ingestionPhase = 'idle';
        callbacks.onJourneyEnd();
        return;
      }
      schedule();
    }

    function schedule() {
      if (active && state.playing && !frame) frame = requestAnimationFrame(loop);
    }

    function setPlaying(on) {
      state.playing = on;
      if (on) {
        state.ingestionPhase = 'digest';
        schedule();
      } else stopFrame();
    }

    function setSceneMode(mode) {
      state.sceneMode = mode;
      sections.forEach(el => { el.toggleAttribute('hidden', el.dataset.schematicScene !== mode); });
      caption.innerHTML = mode === 'organism'
        ? '<strong>Önden görünüm</strong><span>Kesikli dallar yardımcı organların salgı yolunu gösterir.</span>'
        : mode === 'villus'
          ? '<strong>Emilim yolları</strong><span>*Uzun zincirli yağların sindirim ürünlerinin çoğu önce lenfe geçer.</span>'
          : '<strong>İki sindirim türü</strong><span>Parçalanma ile yapı taşlarına ayrılmayı karşılaştır.</span>';
    }

    shapes.forEach(el => {
      const choose = () => callbacks.onOrganSelect(el.dataset.schematicOrgan);
      el.addEventListener('click', choose);
      el.addEventListener('keydown', event => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        choose();
      });
    });
    focusOrgan('agiz');

    return {
      supported: true,
      getState: () => state,
      getCanalOrganAtT,
      setSceneMode,
      setJourneyT,
      focusOrgan,
      setPlaying,
      jumpBolusToOrgan(id) {
        const i = CANAL_ORDER.indexOf(id);
        if (i < 0) return;
        const [start, end] = ranges[i];
        setJourneyT(start + (end - start) * 0.35);
      },
      startEatSequence() {
        stopFrame();
        setJourneyT(0);
        focusOrgan('agiz');
        callbacks.onJourneyTick(0, 'agiz');
        setPlaying(true);
      },
      setActive(on) { active = on; if (on) schedule(); else stopFrame(); },
      setSpeed(speed) { state.speed = speed; },
      setViewMode(mode) { state.viewMode = mode; },
      setFoodType() {},
      setShowLabels(on) { state.showLabels = on; },
      setFollowCamera(on) { state.followCamera = on; },
      resetCamera() {},
      setVillusFlatMode(flat) { state.villusFlatMode = flat; container.classList.toggle('show-flat-surface', flat); },
    };
  }

  return { create };
})();
