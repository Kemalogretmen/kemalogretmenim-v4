// app.js — 7. Sınıf 3D Sindirim Sistemi Simülasyonu Ana Kontrolcüsü

(() => {
  const { ORGANS, TOUR_ORDER, CANAL_ORDER, FOOD_SCENARIOS } = DIGESTION_DATA;
  const {
    ACTIVITY_1_FK,
    ACTIVITY_2_SEQUENCE,
    ACTIVITY_3_DIAGRAM,
    ACTIVITY_4_GROUPING,
    ACTIVITY_5_ANALOGY,
    ACTIVITY_6_LAB,
  } = ACTIVITIES_DATA;
  const { TESTS } = TESTS_DATA;

  // ==================== PERSISTENT PROGRESS ====================
  const STORAGE_KEY = 'sindirim3d_progress_v1';
  const progress = loadProgress();

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          activitiesDone: parsed.activitiesDone || {},
          testBest: parsed.testBest || {},
          visitedOrgans: parsed.visitedOrgans || { agiz: true },
        };
      }
    } catch (_) {}
    return { activitiesDone: {}, testBest: {}, visitedOrgans: { agiz: true } };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
    updateHeaderProgress();
  }

  function updateHeaderProgress() {
    const actCount = Object.keys(progress.activitiesDone).filter((k) => progress.activitiesDone[k]).length;
    const testCount = Object.keys(progress.testBest).filter((k) => progress.testBest[k] >= 7).length;
    const organCount = Object.keys(progress.visitedOrgans).length;

    const actBadge = document.getElementById('navActBadge');
    const testBadge = document.getElementById('navTestBadge');
    const actMaster = document.getElementById('actMasterPill');
    const testMaster = document.getElementById('testsMasterPill');
    const overallText = document.getElementById('overallProgressText');

    if (actBadge) actBadge.textContent = `${actCount}/6`;
    if (testBadge) testBadge.textContent = `${testCount}/5`;
    if (actMaster) actMaster.textContent = `Tamamlanan: ${actCount} / 6`;
    if (testMaster) testMaster.textContent = `Başarılı Test (≥7/10): ${testCount} / 5`;

    const pct = Math.min(100, Math.round(((organCount / 9) * 20) + ((actCount / 6) * 35) + ((testCount / 5) * 45)));
    if (overallText) overallText.textContent = `%${pct} Tamamlandı`;

    // Sync activity tab checkmarks
    document.querySelectorAll('.act-tab').forEach((btn) => {
      const id = btn.dataset.act;
      btn.classList.toggle('done', !!progress.activitiesDone[id]);
    });
  }

  // ==================== APP STATE ====================
  let activeOrganId = 'agiz';
  let activeFoodId = 'karbonhidrat';
  let currentSceneMode = 'organism';
  let currentViewMode = 'human';
  let currentActivity = '1';
  let currentTab = 'sim';
  let modelView = '2d';
  const preparedTabs = new Set(['sim']);
  const SPEEDS = [0.5, 1.0, 1.5, 2.0];
  let speedIdx = 1;
  const prefer2D = matchMedia('(max-width: 720px), (prefers-reduced-motion: reduce)').matches ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);

  // ==================== 3D ENGINE INITIALIZATION ====================
  const canvas = document.getElementById('glCanvas');
  const schematic = document.getElementById('digestionSchematic');
  const workspace = document.getElementById('main-content');
  const labelsLayer = document.getElementById('labelsLayer');
  const foodLabelsLayer = document.getElementById('foodLabelsLayer');
  const processCallout = document.getElementById('processCallout');
  const pinElements = {};
  const foodPinElements = {};

  const TABLE_FOOD_LABELS = {
    karbonhidrat: '🍞 Karbonhidrat (Ekmek)',
    protein:      '🥩 Protein (Et & Yumurta)',
    yag:          '🥑 Yağ (Tereyağı & Avokado)',
    su_mineral:   '💧 Su & Mineral',
  };

  function buildFloatingPins() {
    labelsLayer.innerHTML = '';
    for (const id of TOUR_ORDER) {
      const org = ORGANS[id];
      const btn = document.createElement('button');
      btn.className = `pin-3d ${org.category === 'helper' ? 'helper' : ''}`;
      btn.dataset.organ = id;
      btn.innerHTML = `<span class="pin-dot"></span><span>${org.shortName}</span>`;
      btn.addEventListener('click', () => {
        SoundFX.selectOrgan();
        selectOrganAndFocus(id, true);
      });
      labelsLayer.appendChild(btn);
      pinElements[id] = btn;
    }

    foodLabelsLayer.innerHTML = '';
    for (const fid of Object.keys(TABLE_FOOD_LABELS)) {
      const btn = document.createElement('button');
      btn.className = `pin-food ${fid === activeFoodId ? 'active' : ''}`;
      btn.dataset.foodPin = fid;
      btn.textContent = TABLE_FOOD_LABELS[fid];
      btn.addEventListener('click', () => {
        SoundFX.click();
        selectFoodItem(fid);
      });
      foodLabelsLayer.appendChild(btn);
      foodPinElements[fid] = btn;
    }
  }
  buildFloatingPins();

  function syncViewModeButtons(mode) {
    currentViewMode = mode;
    document.querySelectorAll('.layer-btn').forEach((b) => {
      const selected = b.dataset.viewMode === mode;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    const hint = document.getElementById('stageHint');
    if (currentSceneMode === 'organism' && hint) {
      if (modelView === '2d') {
        hint.textContent = 'Bir organı seç veya bir besinin yolculuğunu başlat.';
      } else if (mode === 'human') {
        hint.textContent = 'Sürükleyerek döndür. İki parmakla veya + ve − tuşlarıyla yakınlaştır.';
      } else if (mode === 'organs') {
        hint.textContent = '🫁 Yarı şeffaf vücut aktif • Herhangi bir sindirim organına tıklayarak yakından incele';
      } else {
        hint.textContent = '🔪 Boyuna kesit aktif • Organların iç duvarını, mekanik parçalanmayı ve enzimleri canlı izle!';
      }
    }
  }

  function selectFoodItem(foodId) {
    activeFoodId = foodId;
    document.querySelectorAll('.food-pill').forEach((b) => {
      const selected = b.dataset.food === foodId;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    Object.keys(foodPinElements).forEach((fid) => {
      foodPinElements[fid].classList.toggle('active', fid === foodId);
    });
    if (engine.supported) engine.setFoodType(activeFoodId);
    renderInspector(activeOrganId);
    updateTimelineLiveStatus(engine.supported ? engine.getCanalOrganAtT(engine.getState().journeyT) : 'agiz');
  }

  const callbacks = {
    onOrganSelect: (organId) => {
      SoundFX.selectOrgan();
      selectOrganAndFocus(organId, modelView === '2d');
    },
    onFoodSelect: (foodId) => {
      SoundFX.click();
      selectFoodItem(foodId);
    },
    onViewModeChange: (mode) => {
      syncViewModeButtons(mode);
    },
    onPhaseChange: (phase, foodId) => {
      const food = FOOD_SCENARIOS[foodId];
      const badge = document.getElementById('liveCanalBadge');
      const sum = document.getElementById('liveEventSummary');
      if (phase === 'reach') {
        SoundFX.click();
        badge.textContent = '✋ Tabaktan Lokma Alınıyor';
        sum.textContent = `${food.emoji} ${food.name} seçildi — sağ el tabağa uzanıyor...`;
      } else if (phase === 'lift') {
        badge.textContent = '🍴 Ağza Götürülüyor';
        sum.textContent = `${food.emoji} Lokma ağza taşınıyor ve çene açılıyor...`;
      } else if (phase === 'chew') {
        SoundFX.enzymeSparkle();
        activeOrganId = 'agiz';
        syncTourPills();
        renderInspector('agiz');
        badge.textContent = foodId === 'karbonhidrat' || foodId === 'karma'
          ? '⚙️ Çiğneme + 💧 Tükürük Amilazı'
          : '⚙️ Ağızda Çiğneme (Fiziksel Sindirim)';
        sum.textContent = food.stageStatus.agiz.chem;
      } else if (phase === 'digest') {
        SoundFX.stepNext();
        badge.textContent = '⬇️ Yutma & Sindirim Kanalı Yolculuğu';
        sum.textContent = 'Organların içi açıldı — peristaltik hareket ve enzimleri adım adım izle!';
      }
    },
    onCanalOrganChange: (organId) => {
      updateTimelineLiveStatus(organId);
      if (engine.getState().playing) {
        activeOrganId = organId;
        progress.visitedOrgans[organId] = true;
        saveProgress();
        renderInspector(organId);
        syncTourPills();
        if (organId === 'ince_bagirsak' || organId === 'mide') {
          SoundFX.enzymeSparkle();
        }
      }
    },
    onJourneyTick: t => {
      const slider = document.getElementById('journeySlider');
      const value = String(Math.round(t * 1000));
      if (slider.value !== value) slider.value = value;
    },
    onJourneyEnd: () => {
      syncPlayButton(false);
      SoundFX.fanfare();
    },
    onFollowChanged: (isFollowing) => {
      const button = document.getElementById('btnToggleFollow');
      button.classList.toggle('active', isFollowing);
      button.setAttribute('aria-pressed', String(isFollowing));
    },
    onOverlayProject: ({ showOrganPins, organPins, showFoodPins, foodPins, activeCallout }) => {
      // Organ pins (Modes 2 & 3)
      labelsLayer.style.display = showOrganPins ? 'block' : 'none';
      if (showOrganPins) {
        for (const id of TOUR_ORDER) {
          const el = pinElements[id];
          const p = organPins[id];
          if (!el || !p || !p.visible) {
            if (el) el.style.display = 'none';
            continue;
          }
          el.style.display = 'inline-flex';
          el.style.left = `${p.x}px`;
          el.style.top = `${p.y}px`;
          el.classList.toggle('active', activeOrganId === id);
        }
      }

      // Food plate labels on dining table (Mode 1: Full Human View)
      foodLabelsLayer.style.display = showFoodPins ? 'block' : 'none';
      if (showFoodPins) {
        for (const fid of Object.keys(TABLE_FOOD_LABELS)) {
          const el = foodPinElements[fid];
          const p = foodPins[fid];
          if (!el || !p || !p.visible) {
            if (el) el.style.display = 'none';
            continue;
          }
          el.style.display = 'inline-flex';
          el.style.left = `${p.x}px`;
          el.style.top = `${p.y}px`;
          el.classList.toggle('active', activeFoodId === fid);
        }
      }

      // Live floating Turkish Enzyme / Digestion Callout Card
      if (activeCallout && activeCallout.screen && activeCallout.screen.visible && engine.getState().showLabels) {
        processCallout.classList.remove('hidden', 'tone-cyan', 'tone-violet', 'tone-emerald', 'tone-amber', 'tone-slate');
        processCallout.classList.add(`tone-${activeCallout.tone || 'cyan'}`);
        const rect = canvas.getBoundingClientRect();
        const clampedX = Math.max(145, Math.min(rect.width - 145, activeCallout.screen.x));
        const clampedY = Math.max(115, Math.min(rect.height - 190, activeCallout.screen.y));
        processCallout.style.left = `${clampedX}px`;
        processCallout.style.top = `${clampedY}px`;
        const calloutKey = `${activeCallout.badge}\n${activeCallout.detail}`;
        if (processCallout.dataset.message !== calloutKey) {
          processCallout.dataset.message = calloutKey;
          const headline = document.createElement('strong');
          headline.textContent = activeCallout.badge;
          const detail = document.createElement('span');
          detail.textContent = activeCallout.detail;
          processCallout.replaceChildren(headline, detail);
        }
      } else {
        processCallout.classList.add('hidden');
      }
    },
  };

  const engine2D = DigestionSchematic.create(schematic, callbacks);
  let engine3D;
  let engine = engine2D;

  function refreshEngineActivity() {
    const active = currentTab === 'sim' && !document.hidden;
    engine2D.setActive(active && modelView === '2d');
    engine3D?.setActive?.(active && modelView === '3d');
  }

  function setModelView(requested) {
    const status = document.getElementById('renderStatus');
    if (requested === '3d' && engine3D === undefined) {
      try { engine3D = DigestiveEngine3D.create(canvas, callbacks, { lite: prefer2D }); }
      catch (error) { console.warn('3B sindirim modeli açılamadı:', error); engine3D = null; }
    }
    const canUse3D = Boolean(engine3D?.supported);
    const next = requested === '3d' && canUse3D ? '3d' : '2d';
    status.hidden = requested !== '3d' || canUse3D;
    status.textContent = status.hidden ? '' : '3B görünüm bu cihazda açılamadı. Etkileşimli 2B şema açık.';

    const previous = engine;
    const state = previous.getState();
    const canal = previous.getCanalOrganAtT(state.journeyT);
    previous.setPlaying(false);
    modelView = next;
    engine = next === '3d' ? engine3D : engine2D;
    const in3D = next === '3d';
    workspace.classList.toggle('model-2d', !in3D);
    canvas.hidden = !in3D;
    labelsLayer.hidden = foodLabelsLayer.hidden = !in3D;
    processCallout.classList.add('hidden');
    schematic.hidden = in3D;
    for (const [id, selected] of [['btnModel2D', !in3D], ['btnModel3D', in3D]]) {
      const button = document.getElementById(id);
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    if (engine !== previous) {
      engine.setPlaying(false);
      engine.setFoodType(activeFoodId);
      engine.setSpeed(SPEEDS[speedIdx]);
      engine.setShowLabels(state.showLabels);
      engine.setVillusFlatMode(state.villusFlatMode);
      engine.setViewMode(currentViewMode, true);
      if (state.journeyT === 0 || state.journeyT === 1) engine.setJourneyT(state.journeyT, false);
      else engine.jumpBolusToOrgan(canal);
      if (activeOrganId !== 'agiz' || !in3D) engine.focusOrgan(activeOrganId);
    }
    syncPlayButton(false);
    switch3DScene(currentSceneMode);
    callbacks.onJourneyTick(engine.getState().journeyT);
    updateTimelineLiveStatus(engine.getCanalOrganAtT(engine.getState().journeyT));
    refreshEngineActivity();
  }

  document.getElementById('btnModel2D').addEventListener('click', () => { if (modelView !== '2d') setModelView('2d'); });
  document.getElementById('btnModel3D').addEventListener('click', () => { if (modelView !== '3d') setModelView('3d'); });
  canvas.addEventListener('webglcontextlost', () => {
    engine3D?.setActive?.(false);
    engine3D = null;
    setModelView('3d');
  });
  document.addEventListener('visibilitychange', refreshEngineActivity);

  // ==================== 3D INSPECTOR & REHBERLİ TUR ====================
  function renderTourPills() {
    const wrap = document.getElementById('tourPills');
    wrap.innerHTML = TOUR_ORDER.map((id, idx) => {
      const o = ORGANS[id];
      return `<button class="tour-pill ${o.category === 'helper' ? 'helper' : ''} ${id === activeOrganId ? 'active' : ''}" data-tour="${id}">${idx + 1}. ${o.shortName}</button>`;
    }).join('');
    wrap.querySelectorAll('.tour-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.selectOrgan();
        selectOrganAndFocus(btn.dataset.tour, true);
      });
    });
  }

  function syncTourPills() {
    const idx = TOUR_ORDER.indexOf(activeOrganId);
    document.getElementById('tourCounter').textContent = `Adım ${idx + 1} / ${TOUR_ORDER.length}`;
    document.querySelectorAll('.tour-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tour === activeOrganId);
    });
  }

  function renderInspector(organId) {
    const o = ORGANS[organId];
    if (!o) return;
    const food = FOOD_SCENARIOS[activeFoodId];
    const foodStageKey = o.category === 'helper' ? 'ince_bagirsak' : o.id;
    const foodInfo = food.stageStatus[foodStageKey];

    const body = document.getElementById('inspectorBody');
    body.innerHTML = `
      <div class="org-hero-card">
        <div class="org-hero-top">
          <div class="org-hero-ico" style="background:${o.accent}">${o.icon}</div>
          <div>
            <span class="org-cat-pill ${o.category === 'helper' ? 'helper' : ''}">${o.categoryLabel}</span>
            <h2 class="org-hero-name">${o.name}</h2>
          </div>
        </div>
        <div class="org-analogy">🏭 Fabrika Benzetimi: <strong>${o.factoryAnalogy}</strong></div>
      </div>

      <div class="status-chips-grid">
        <div class="status-chip ${o.physical ? 'yes' : 'no'}">
          <small>Fiziksel Sindirim</small>
          <strong>${o.physical ? '✓ VAR' : '✕ YOK'}</strong>
        </div>
        <div class="status-chip ${o.chemical ? 'yes' : 'no'}">
          <small>Kimyasal Sindirim</small>
          <strong>${o.chemical ? '✓ VAR' : '✕ YOK'}</strong>
        </div>
        <div class="status-chip ${o.absorption ? 'yes' : 'no'}">
          <small>Emilim</small>
          <strong>${o.absorption ? '✓ VAR' : '✕ YOK'}</strong>
        </div>
      </div>

      <div class="live-food-card">
        <div class="live-food-head">
          <span>${food.emoji} Seçili Besin: ${food.name}</span>
          <span class="live-food-badge">${foodInfo.badge}</span>
        </div>
        <div><strong>Fiziksel:</strong> ${foodInfo.phys}</div>
        <div style="margin-top:3px"><strong>Kimyasal / Süreç:</strong> ${foodInfo.chem}</div>
      </div>

      <div class="info-block">
        <h4>📌 Görevi ve Süreç</h4>
        <p>${o.summary}</p>
      </div>

      <div class="info-block">
        <h4>🧪 Salgı ve Sindirim Detayı</h4>
        <p><strong>Salgı:</strong> ${o.secretion}<br/><strong>Fiziksel:</strong> ${o.physicalDetail}<br/><strong>Kimyasal:</strong> ${o.chemicalDetail}</p>
      </div>

      <div class="info-block rule">
        <h4>⭐ Unutma! (Altın Kural)</h4>
        <p>${o.keyRule}</p>
      </div>

      <div class="info-block warn">
        <h4>⚠️ Dikkat! Sık Yapılan Hata</h4>
        <p>${o.misconception}</p>
      </div>

      <div class="info-block fun">
        <h4>💡 Bilimsel Not</h4>
        <p>${o.funFact}</p>
      </div>

      ${organId === 'ince_bagirsak' ? `<button class="btn-villus-cta" id="btnInspectorVillus">Villus ve Emilimi İncele</button>` : ''}
    `;

    const villusBtn = document.getElementById('btnInspectorVillus');
    if (villusBtn) {
      villusBtn.addEventListener('click', () => {
        SoundFX.click();
        switch3DScene('villus');
      });
    }
  }

  function selectOrganAndFocus(organId, moveCamera = true) {
    activeOrganId = organId;
    progress.visitedOrgans[organId] = true;
    saveProgress();

    if (currentSceneMode !== 'organism') {
      switch3DScene('organism');
    }
    if (engine.supported) {
      if (moveCamera || modelView === '2d') engine.focusOrgan(organId);
      if (!engine.getState().playing) {
        engine.jumpBolusToOrgan(organId);
        const t = engine.getState().journeyT;
        const slider = document.getElementById('journeySlider');
        if (slider) slider.value = String(Math.round(t * 1000));
        updateTimelineLiveStatus(engine.getCanalOrganAtT(t));
      }
    }
    syncTourPills();
    renderInspector(organId);
  }

  function updateTimelineLiveStatus(canalOrganId) {
    const o = ORGANS[canalOrganId];
    const food = FOOD_SCENARIOS[activeFoodId];
    if (!o || !food) return;
    const st = food.stageStatus[canalOrganId];
    document.getElementById('liveCanalBadge').textContent = `📍 ${o.name} • ${st.badge}`;
    document.getElementById('liveEventSummary').textContent = `${food.emoji} ${food.name}: ${st.chem !== 'Yok' ? st.chem : st.phys}`;

    document.querySelectorAll('.timeline-stops button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.jump === canalOrganId);
    });
  }

  function syncPlayButton(playing) {
    const btn = document.getElementById('btnPlayPause');
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-pressed', String(playing));
    btn.textContent = playing ? '⏸ Duraklat' : '▶ Devam / Oynat';
  }

  function switch3DScene(mode) {
    currentSceneMode = mode;
    document.querySelectorAll('.mode-btn').forEach(b => {
      const selected = b.dataset.scene === mode;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    document.getElementById('dockOrganism').classList.toggle('hidden', mode !== 'organism');
    document.getElementById('dockVillus').classList.toggle('hidden', mode !== 'villus');
    document.getElementById('dockCompare').classList.toggle('hidden', mode !== 'compare');
    document.getElementById('layerModeBar').classList.toggle('hidden', mode !== 'organism');

    const orgOnly = mode === 'organism';
    document.getElementById('btnToggleLabels').classList.toggle('hidden', !orgOnly);
    document.getElementById('btnToggleFollow').classList.toggle('hidden', !orgOnly);

    const hint = document.getElementById('stageHint');
    if (mode === 'organism') {
      syncViewModeButtons(currentViewMode);
    } else if (mode === 'villus') {
      hint.textContent = 'Villuslu ve düz yüzeyleri karşılaştır.';
    } else {
      hint.textContent = 'Fiziksel ve kimyasal sindirimin farklı sonuçlarını karşılaştır.';
    }

    if (engine.supported) {
      if (mode !== 'organism') {
        engine.setPlaying(false);
        syncPlayButton(false);
      }
      engine.setSceneMode(mode);
    }
  }

  // ==================== WIRE 3D CONTROLS ====================
  // 3-Layer Multi-Layer Anatomical View Mode Toggles
  document.querySelectorAll('.layer-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.click();
      if (currentSceneMode !== 'organism') switch3DScene('organism');
      const mode = btn.dataset.viewMode;
      if (engine.supported) engine.setViewMode(mode, false);
      syncViewModeButtons(mode);
    });
  });

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.click();
      switch3DScene(btn.dataset.scene);
    });
  });

  document.getElementById('btnToggleLabels').addEventListener('click', (e) => {
    SoundFX.click();
    const next = !engine.getState().showLabels;
    engine.setShowLabels(next);
    e.currentTarget.classList.toggle('active', next);
    e.currentTarget.setAttribute('aria-pressed', String(next));
  });

  document.getElementById('btnToggleFollow').addEventListener('click', () => {
    SoundFX.click();
    const next = !engine.getState().followCamera;
    engine.setFollowCamera(next);
    callbacks.onFollowChanged(next);
  });

  document.getElementById('btnResetCam').addEventListener('click', () => {
    SoundFX.click();
    engine.resetCamera();
  });

  const fullscreenButton = document.getElementById('btnFullscreen');
  const stage = document.getElementById('stageContainer');
  fullscreenButton.hidden = !stage.requestFullscreen || document.fullscreenEnabled === false;
  fullscreenButton.addEventListener('click', () => {
    SoundFX.click();
    if (!document.fullscreenElement) {
      stage.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreenButton.textContent = document.fullscreenElement === stage ? 'Tam Ekrandan Çık' : '⛶ Tam Ekran';
  });

  // Food Selector Pills
  document.querySelectorAll('.food-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.click();
      selectFoodItem(btn.dataset.food);
    });
  });

  // Interactive "Besini Ye" (Eat & Full Digestion Sequence Trigger!)
  function startFoodJourney() {
    if (currentSceneMode !== 'organism') switch3DScene('organism');
    activeOrganId = 'agiz';
    syncTourPills();
    renderInspector(activeOrganId);
    engine.setViewMode('human', false);
    syncViewModeButtons('human');
    engine.startEatSequence(activeFoodId);
    syncPlayButton(true);
  }

  document.getElementById('btnEatFood').addEventListener('click', () => {
    SoundFX.stepNext();
    startFoodJourney();
  });

  // Journey Playback Controls (Pause / Resume / Restart)
  document.getElementById('btnPlayPause').addEventListener('click', () => {
    if (!engine.supported) return;
    SoundFX.click();
    const st = engine.getState();
    if (!st.playing) {
      if (st.journeyT >= 1 || (st.ingestionPhase === 'idle' && st.journeyT <= 0.01)) {
        startFoodJourney();
      } else {
        engine.setPlaying(true);
      }
      syncPlayButton(true);
    } else {
      engine.setPlaying(false);
      syncPlayButton(false);
    }
  });

  document.getElementById('btnSpeed').addEventListener('click', (e) => {
    SoundFX.click();
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    const s = SPEEDS[speedIdx];
    e.currentTarget.textContent = `${s.toFixed(1)}x`;
    if (engine.supported) engine.setSpeed(s);
  });

  document.getElementById('journeySlider').addEventListener('input', (e) => {
    if (!engine.supported) return;
    const t = Number(e.target.value) / 1000;
    if (t > 0.03 && currentViewMode === 'human') {
      engine.setViewMode('cutaway', true);
      syncViewModeButtons('cutaway');
    }
    engine.setJourneyT(t, false);
    const canal = engine.getCanalOrganAtT(t);
    activeOrganId = canal;
    if (modelView === '2d') engine.focusOrgan(canal);
    syncTourPills();
    renderInspector(canal);
    updateTimelineLiveStatus(canal);
  });

  document.querySelectorAll('.timeline-stops button').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.selectOrgan();
      selectOrganAndFocus(btn.dataset.jump, true);
    });
  });

  document.getElementById('btnPrevStop').addEventListener('click', () => {
    SoundFX.stepNext();
    const idx = Math.max(0, CANAL_ORDER.indexOf(engine.supported ? engine.getCanalOrganAtT(engine.getState().journeyT) : 'agiz') - 1);
    selectOrganAndFocus(CANAL_ORDER[idx], true);
  });

  document.getElementById('btnNextStop').addEventListener('click', () => {
    SoundFX.stepNext();
    const cur = CANAL_ORDER.indexOf(engine.supported ? engine.getCanalOrganAtT(engine.getState().journeyT) : 'agiz');
    const idx = Math.min(CANAL_ORDER.length - 1, (cur < 0 ? 0 : cur) + 1);
    selectOrganAndFocus(CANAL_ORDER[idx], true);
  });

  // Guided Tour Prev / Next Buttons
  document.getElementById('btnTourPrev').addEventListener('click', () => {
    SoundFX.stepNext();
    const idx = (TOUR_ORDER.indexOf(activeOrganId) - 1 + TOUR_ORDER.length) % TOUR_ORDER.length;
    selectOrganAndFocus(TOUR_ORDER[idx], true);
  });

  document.getElementById('btnTourNext').addEventListener('click', () => {
    SoundFX.stepNext();
    const idx = (TOUR_ORDER.indexOf(activeOrganId) + 1) % TOUR_ORDER.length;
    selectOrganAndFocus(TOUR_ORDER[idx], true);
  });

  // Villus 3D Surface Mode Toggles
  function setVillusView(flat) {
    SoundFX.click();
    engine.setVillusFlatMode(flat);
    for (const [id, selected] of [['btnVillusFlat', flat], ['btnVillusNormal', !flat]]) {
      const btn = document.getElementById(id);
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
    document.getElementById('villusLiveDesc').innerHTML = flat
      ? '<strong>Düz yüzey modeli:</strong> Çıkıntılar olmadığında yüzey alanı daha küçüktür. Bu şema, villusların emilime katkısını gösterir.'
      : '<strong>Villuslu yüzey:</strong> Çıkıntılar yüzey alanını artırır. Glikoz ve amino asitler kan kılcallarına geçer. Uzun zincirli yağların sindirim ürünlerinin çoğu önce lenf damarına geçer.';
  }
  document.getElementById('btnVillusNormal').addEventListener('click', () => setVillusView(false));
  document.getElementById('btnVillusFlat').addEventListener('click', () => setVillusView(true));

  // ==================== MAIN NAVIGATION TABS ====================
  function switchMainTab(tabId) {
    currentTab = tabId;
    if (!preparedTabs.has(tabId)) {
      if (tabId === 'lesson') renderLessonTab();
      if (tabId === 'activities') renderActivity(currentActivity);
      if (tabId === 'tests') renderTestsDashboard();
      preparedTabs.add(tabId);
    }
    document.querySelectorAll('.nav-tab').forEach((b) => {
      const isAct = b.dataset.tab === tabId;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
      b.tabIndex = isAct ? 0 : -1;
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabId}`);
      p.hidden = p.id !== `tab-${tabId}`;
    });
    refreshEngineActivity();
    workspace.scrollIntoView({ block: 'start' });
  }

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.click();
      switchMainTab(btn.dataset.tab);
    });
  });

  workspace.querySelector('[role="tablist"]').addEventListener('keydown', event => {
    const tabs = [...workspace.querySelectorAll('[role="tab"]')];
    const at = tabs.indexOf(event.target);
    if (at < 0) return;
    const next = { ArrowLeft: (at + tabs.length - 1) % tabs.length,
      ArrowRight: (at + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    switchMainTab(tabs[next].dataset.tab);
    tabs[next].focus();
  });

  document.getElementById('btnMute').addEventListener('click', (e) => {
    const muted = SoundFX.toggleMute();
    e.currentTarget.textContent = muted ? '🔇' : '🔊';
    e.currentTarget.setAttribute('aria-pressed', String(muted));
  });

  // ==================== TAB 2: KONU ANLATIMI RENDER ====================
  function renderLessonTab() {
    const chain = document.getElementById('lessonCanalChain');
    chain.innerHTML = CANAL_ORDER.map((id, i) => {
      const o = ORGANS[id];
      return `
        <button class="chain-node" data-jump-organ="${id}">${o.icon} ${o.shortName}</button>
        ${i < CANAL_ORDER.length - 1 ? '<span class="chain-arrow">→</span>' : ''}
      `;
    }).join('');

    const grid = document.getElementById('lessonOrgansGrid');
    grid.innerHTML = TOUR_ORDER.map((id) => {
      const o = ORGANS[id];
      const tags = [];
      if (o.physical) tags.push('<span class="a-tag phys">⚙️ Fiziksel</span>');
      if (o.chemical) tags.push('<span class="a-tag chem">⚗️ Kimyasal</span>');
      if (o.absorption) tags.push('<span class="a-tag abs">🩸 Emilim</span>');
      if (!o.physical && !o.chemical && !o.absorption) tags.push('<span class="a-tag none">✕ Sindirim Yok</span>');
      return `
        <div class="atlas-card">
          <div class="atlas-head">
            <div class="atlas-title"><span>${o.icon}</span> ${o.name}</div>
            <button class="btn-mini-3d" data-jump-organ="${id}">🧊 3D</button>
          </div>
          <div class="atlas-tags">${tags.join('')}</div>
          <p class="atlas-desc">${o.summary}</p>
        </div>
      `;
    }).join('');

    // Wire all jump-to-3D buttons inside Konu Anlatımı
    document.querySelectorAll('[data-jump-organ]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.selectOrgan();
        switchMainTab('sim');
        selectOrganAndFocus(btn.dataset.jumpOrgan, true);
      });
    });

    document.querySelectorAll('[data-jump-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        switchMainTab('sim');
        switch3DScene(btn.dataset.jumpScene);
      });
    });

    document.getElementById('btnLessonJump3D').addEventListener('click', () => {
      SoundFX.click();
      switchMainTab('sim');
      startFoodJourney();
    });
  }

  // ==================== TAB 3: 6 KONU SONU ETKİNLİĞİ ====================
  document.querySelectorAll('.act-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.click();
      currentActivity = btn.dataset.act;
      document.querySelectorAll('.act-tab').forEach((b) => b.classList.toggle('active', b === btn));
      renderActivity(currentActivity);
    });
  });

  function markActivityDone(actId) {
    if (!progress.activitiesDone[actId]) {
      progress.activitiesDone[actId] = true;
      saveProgress();
      SoundFX.fanfare();
    }
  }

  function renderActivity(actId) {
    const ws = document.getElementById('activityWorkspace');
    if (actId === '1') renderAct1(ws);
    else if (actId === '2') renderAct2(ws);
    else if (actId === '3') renderAct3(ws);
    else if (actId === '4') renderAct4(ws);
    else if (actId === '5') renderAct5(ws);
    else if (actId === '6') renderAct6(ws);
  }

  // --- ETKİNLİK 1: FİZİKSEL (F) Mİ, KİMYASAL (K) MI? ---
  function renderAct1(ws) {
    const answers = {};
    function draw() {
      const correctCount = ACTIVITY_1_FK.filter((item) => answers[item.id] === item.answer).length;
      const answeredCount = Object.keys(answers).length;
      if (correctCount === ACTIVITY_1_FK.length) markActivityDone('1');

      ws.innerHTML = `
        <div class="act-header">
          <div>
            <h3>Etkinlik 1: Fiziksel (F) mi, Kimyasal (K) mı?</h3>
            <p>Verilen sindirim olaylarının fiziksel (mekanik) mi yoksa kimyasal mı olduğunu seçerek anında kontrol et.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="pill-org teal">Doğru: ${correctCount} / ${ACTIVITY_1_FK.length}</span>
            <button class="btn-secondary" id="act1Reset">↻ Sıfırla</button>
          </div>
        </div>
        <div class="fk-list">
          ${ACTIVITY_1_FK.map((item) => {
            const pick = answers[item.id];
            const isRight = pick && pick === item.answer;
            const cls = pick ? (isRight ? 'correct' : 'wrong') : '';
            return `
              <div class="fk-row ${cls}">
                <div class="fk-text"><span class="fk-letter">${item.id}</span>${item.text}</div>
                <div class="fk-btns">
                  <button class="fk-btn ${pick === 'F' ? (isRight ? 'chosen-correct' : 'chosen-wrong') : ''}" data-id="${item.id}" data-val="F">F • Fiziksel</button>
                  <button class="fk-btn ${pick === 'K' ? (isRight ? 'chosen-correct' : 'chosen-wrong') : ''}" data-id="${item.id}" data-val="K">K • Kimyasal</button>
                </div>
                ${pick ? `<div class="fk-exp"><strong>${isRight ? '✓ Doğru!' : '✕ Yanlış! Doğrusu: ' + (item.answer === 'F' ? 'Fiziksel (F)' : 'Kimyasal (K)')}</strong> — ${item.explanation}</div>` : ''}
              </div>`;
          }).join('')}
        </div>
        ${answeredCount === ACTIVITY_1_FK.length && correctCount === ACTIVITY_1_FK.length ? `<div class="seq-feedback ok" style="margin-top:14px">🎉 Harika! Tüm ifadeleri eksiksiz ayırt ettin ve Etkinlik 1 tamamlandı!</div>` : ''}
      `;

      ws.querySelectorAll('.fk-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = ACTIVITY_1_FK.find((x) => x.id === btn.dataset.id);
          answers[item.id] = btn.dataset.val;
          if (btn.dataset.val === item.answer) SoundFX.correct();
          else SoundFX.wrong();
          draw();
        });
      });
      document.getElementById('act1Reset').addEventListener('click', () => {
        SoundFX.click();
        Object.keys(answers).forEach((k) => delete answers[k]);
        draw();
      });
    }
    draw();
  }

  // --- ETKİNLİK 2: SİNDİRİM KANALI SIRALAMA ---
  function renderAct2(ws) {
    let chosen = [];
    let feedback = { type: '', msg: '' };

    function draw() {
      const done = chosen.length === ACTIVITY_2_SEQUENCE.correctOrder.length;
      if (done) markActivityDone('2');

      ws.innerHTML = `
        <div class="act-header">
          <div>
            <h3>Etkinlik 2: Besinin Sindirim Kanalındaki Sırasını Oluştur</h3>
            <p>Besinin ağızdan anüse sırasıyla geçtiği yapı ve organlara doğru sırayla tıkla! (Dikkat: Sindirim kanalında yer ALMAYAN yardımcı organ tuzaklarına düşme!)</p>
          </div>
          <button class="btn-secondary" id="act2Reset">↻ Baştan Başla</button>
        </div>

        <div class="seq-slots">
          <div class="seq-slot" style="background:#fef3c7;border-color:#f59e0b;color:#92400e">🍎 Besin</div>
          ${ACTIVITY_2_SEQUENCE.correctOrder.map((id, idx) => {
            const placed = chosen[idx];
            return `
              <span class="chain-arrow">→</span>
              <div class="seq-slot ${placed ? 'filled' : ''}">${placed ? `${idx + 1}. ${ORGANS[placed].shortName}` : `${idx + 1}. Durak`}</div>`;
          }).join('')}
        </div>

        <div class="seq-pool">
          ${ACTIVITY_2_SEQUENCE.pool.map((item) => `
            <button class="seq-chip" data-seq="${item.id}" ${chosen.includes(item.id) || done ? 'disabled' : ''}>
              ${item.icon} ${item.label}
            </button>`).join('')}
        </div>

        ${feedback.msg ? `<div class="seq-feedback ${feedback.type}">${feedback.msg}</div>` : ''}
      `;

      ws.querySelectorAll('.seq-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.seq;
          const poolItem = ACTIVITY_2_SEQUENCE.pool.find((x) => x.id === id);
          if (poolItem.isTrap) {
            SoundFX.wrong();
            feedback = { type: 'warn', msg: `⚠️ Tuzak! ${poolItem.trapNote}` };
            draw();
            return;
          }
          const expected = ACTIVITY_2_SEQUENCE.correctOrder[chosen.length];
          if (id === expected) {
            chosen.push(id);
            SoundFX.correct();
            if (chosen.length === ACTIVITY_2_SEQUENCE.correctOrder.length) {
              feedback = { type: 'ok', msg: '🎉 Tebrikler! Sindirim kanalının 7 durağını doğru sırayla tamamladın: Ağız → Yutak → Yemek borusu → Mide → İnce bağırsak → Kalın bağırsak → Anüs!' };
            } else {
              feedback = { type: 'ok', msg: `✓ Doğru! ${chosen.length}. durak: ${ORGANS[id].shortName}. Sıradaki organı seç.` };
            }
          } else {
            SoundFX.wrong();
            feedback = { type: 'warn', msg: `✕ Henüz değil! ${chosen.length === 0 ? 'Yolculuk ilk olarak hangi organda başlar?' : `${ORGANS[chosen[chosen.length - 1]].shortName} organından hemen sonra besin nereye geçer?`}` };
          }
          draw();
        });
      });

      document.getElementById('act2Reset').addEventListener('click', () => {
        SoundFX.click();
        chosen = [];
        feedback = { type: '', msg: '' };
        draw();
      });
    }
    draw();
  }

  // --- ETKİNLİK 3: NUMARALI MODEL (1-9) & 10 SORU (Görsel 6 birebir!) ---
  function renderAct3(ws) {
    const selections = {};
    const checked = {};

    function draw() {
      const totalRight = ACTIVITY_3_DIAGRAM.questions.filter((q) => checked[q.key] === 'correct').length;
      if (totalRight === ACTIVITY_3_DIAGRAM.questions.length) markActivityDone('3');

      ws.innerHTML = `
        <div class="act-header">
          <div>
            <h3>Etkinlik 3: Numaralı Sindirim Modeli (1–9) ve 10 Görev Sorusu</h3>
            <p>Görseldeki 1'den 9'a numaralandırılmış yapı ve organları incele, ardından aşağıdaki a–i sorularının doğru numaralarını seçip <strong>Kontrol Et</strong> düğmesine bas!</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="pill-org teal">Doğru: ${totalRight} / ${ACTIVITY_3_DIAGRAM.questions.length}</span>
            <button class="btn-primary" id="act3CheckAll">✓ Tümünü Kontrol Et</button>
            <button class="btn-secondary" id="act3Reset">↻ Sıfırla</button>
          </div>
        </div>

        <div class="diagram-act-grid">
          <div class="diagram-stage-card">
            <svg viewBox="0 0 340 355" width="100%" aria-label="1-9 Numaralı Sindirim Modeli">
              <path d="M170,14 C192,14 205,30 205,52 C205,70 195,82 186,88 L186,102 C222,108 250,122 258,148 L276,238 L254,242 L240,174 L236,338 L104,338 L100,174 L86,242 L64,238 L82,148 C90,122 118,108 154,102 L154,88 C145,82 135,70 135,52 C135,30 148,14 170,14 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.6"/>
              <!-- Ağız & Yutak & Yemek Borusu -->
              <ellipse cx="158" cy="66" rx="14" ry="8" fill="#e11d48" opacity="0.82"/>
              <path d="M172,66 Q175,80 174,100 L174,174 Q174,185 184,189" fill="none" stroke="#db6b73" stroke-width="9" stroke-linecap="round"/>
              <!-- Karaciğer -->
              <path d="M126,184 C130,162 164,162 182,174 C174,186 156,194 142,204 C130,209 122,198 126,184 Z" fill="#991b1b" opacity="0.92"/>
              <ellipse cx="151" cy="198" rx="9" ry="5" fill="#16a34a"/>
              <!-- Mide -->
              <path d="M184,178 C208,172 222,194 214,214 C204,232 178,232 170,218 C166,209 179,207 182,197 Z" fill="#f472b6" stroke="#be185d" stroke-width="1.4"/>
              <!-- Pankreas -->
              <path d="M168,214 C184,210 202,206 212,205 C212,216 195,222 170,224 Z" fill="#facc15" stroke="#a16207" stroke-width="1.2"/>
              <!-- Kalın Bağırsak -->
              <path d="M132,296 L132,240 Q132,228 148,229 L198,229 Q214,229 214,244 L214,292 Q214,308 192,308 L174,308 L174,332" fill="none" stroke="#c27874" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
              <!-- İnce Bağırsak -->
              <path d="M169,232 C148,242 195,248 195,256 C195,264 148,262 148,273 C148,284 196,281 193,292 C190,300 148,298 142,291" fill="none" stroke="#f9a8a4" stroke-width="11" stroke-linecap="round"/>

              ${ACTIVITY_3_DIAGRAM.pins.map((p) => {
                const lx = p.side === 'left' ? 30 : 310;
                const ly = p.y;
                return `
                  <line x1="${p.x}" y1="${p.y}" x2="${lx + (p.side === 'left' ? 14 : -14)}" y2="${ly}" stroke="#0f172a" stroke-width="1.4"/>
                  <circle cx="${p.x}" cy="${p.y}" r="3.2" fill="#0d9488"/>
                  <circle cx="${lx}" cy="${ly}" r="13" fill="#0f172a"/>
                  <text x="${lx}" y="${ly + 4}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="800">${p.num}</text>
                `;
              }).join('')}
            </svg>
            <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:5px;justify-content:center;font-size:11.5px;color:#475569">
              <span><strong>1:</strong> Ağız</span> • <span><strong>2:</strong> Yemek B.</span> • <span><strong>3:</strong> Karaciğer</span> • <span><strong>4:</strong> Pankreas</span> • <span><strong>5:</strong> Anüs</span> • <span><strong>6:</strong> Yutak</span> • <span><strong>7:</strong> Mide</span> • <span><strong>8:</strong> Kalın B.</span> • <span><strong>9:</strong> İnce B.</span>
            </div>
          </div>

          <div class="diag-q-list">
            ${ACTIVITY_3_DIAGRAM.questions.map((q) => {
              const picked = selections[q.key] || [];
              const st = checked[q.key] || '';
              return `
                <div class="diag-q-row ${st}">
                  <div style="font-size:13.5px;font-weight:800"><span class="fk-letter">${q.key}</span>${q.prompt} <small style="color:#64748b">(${q.answerNums.length} numara seç)</small></div>
                  <div class="diag-num-pills">
                    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `
                      <button class="num-pick-btn ${picked.includes(n) ? 'selected' : ''}" data-q="${q.key}" data-n="${n}">${n}</button>
                    `).join('')}
                  </div>
                  ${st ? `<div style="margin-top:6px;font-size:12.5px;font-weight:700;color:${st === 'correct' ? '#065f46' : '#9f1239'}">${st === 'correct' ? '✓ Doğru!' : '✕ Tekrar dene! İpucu: ' + q.hint}</div>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>
      `;

      ws.querySelectorAll('.num-pick-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          SoundFX.click();
          const qk = btn.dataset.q;
          const n = Number(btn.dataset.n);
          const list = selections[qk] || [];
          const idx = list.indexOf(n);
          if (idx >= 0) list.splice(idx, 1);
          else list.push(n);
          selections[qk] = list;
          delete checked[qk];
          draw();
        });
      });

      document.getElementById('act3CheckAll').addEventListener('click', () => {
        let right = 0;
        ACTIVITY_3_DIAGRAM.questions.forEach((q) => {
          const picked = (selections[q.key] || []).slice().sort((a, b) => a - b);
          const ans = q.answerNums.slice().sort((a, b) => a - b);
          const ok = picked.length === ans.length && picked.every((v, i) => v === ans[i]);
          checked[q.key] = ok ? 'correct' : 'wrong';
          if (ok) right++;
        });
        if (right === ACTIVITY_3_DIAGRAM.questions.length) SoundFX.fanfare();
        else SoundFX.click();
        draw();
      });

      document.getElementById('act3Reset').addEventListener('click', () => {
        SoundFX.click();
        Object.keys(selections).forEach((k) => delete selections[k]);
        Object.keys(checked).forEach((k) => delete checked[k]);
        draw();
      });
    }
    draw();
  }

  // --- ETKİNLİK 4: 3'LÜ ORGAN GRUPLANDIRMA & BESİN SİNDİRİM TABLOSU ---
  function renderAct4(ws) {
    let selectedOrgan = ACTIVITY_4_GROUPING.items[0].id;
    const placed = {};
    const matrixStart = {};
    const matrixEnd = {};
    let matrixChecked = false;
    let bucketMsg = '';

    function draw() {
      const remaining = ACTIVITY_4_GROUPING.items.filter((it) => !placed[it.id]);
      const allGrouped = remaining.length === 0;
      const matrixRight = ACTIVITY_4_GROUPING.nutrientMatrix.filter(
        (m) => matrixStart[m.nutrient] === m.start && matrixEnd[m.nutrient] === m.end
      ).length;
      if (allGrouped && matrixChecked && matrixRight === ACTIVITY_4_GROUPING.nutrientMatrix.length) {
        markActivityDone('4');
      }

      ws.innerHTML = `
        <div class="act-header">
          <div>
            <h3>Etkinlik 4: Organ Gruplandırma &amp; Besin Sindirim Matrisi</h3>
            <p>Önce aşağıdaki organları 3 doğru kutuya yerleştir, ardından besin içeriklerinin kimyasal sindiriminin başladığı ve tamamlandığı organları seç!</p>
          </div>
          <button class="btn-secondary" id="act4Reset">↻ Sıfırla</button>
        </div>

        <h4 style="margin:0 0 8px">Bölüm A: Organı Seç → Doğru Gruba Tıkla</h4>
        <div class="seq-pool" style="margin-bottom:10px">
          ${remaining.length > 0 ? remaining.map((it) => `
            <button class="seq-chip ${selectedOrgan === it.id ? 'selected' : ''}" data-pick-org="${it.id}" style="${selectedOrgan === it.id ? 'border-color:#0d9488;background:#f0fdfa;color:#0f766e' : ''}">
              ${it.label}
            </button>`).join('') : '<span class="pill-org teal">✓ Tüm 9 organ doğru gruplandırıldı!</span>'}
        </div>
        ${bucketMsg ? `<div class="seq-feedback ${bucketMsg.startsWith('✓') ? 'ok' : 'warn'}" style="margin-bottom:10px">${bucketMsg}</div>` : ''}

        <div class="group-buckets">
          ${ACTIVITY_4_GROUPING.groups.map((g) => {
            const members = ACTIVITY_4_GROUPING.items.filter((it) => placed[it.id] === g.id);
            return `
              <div class="bucket-card" role="button" tabindex="0" data-bucket="${g.id}" style="border-color:${g.color};cursor:pointer">
                <h4 style="color:${g.color}">${g.label}</h4>
                <div class="bucket-items">
                  ${members.map((m) => `<span class="bucket-chip" style="background:${g.color}">${m.label}</span>`).join('')}
                  ${members.length === 0 ? '<small style="color:#94a3b8">Seçili organı buraya bırakmak için tıkla</small>' : ''}
                </div>
              </div>`;
          }).join('')}
        </div>

        <h4 style="margin:24px 0 10px">Bölüm B: Kimyasal Sindirim Başlangıç ve Bitiş Matrisi</h4>
        <div class="table-wrap">
          <table class="curriculum-table">
            <thead><tr><th>Besin İçeriği</th><th>Kimyasal Sindirim Nerede Başlar?</th><th>Nerede Tamamlanır?</th><th>Durum</th></tr></thead>
            <tbody>
              ${ACTIVITY_4_GROUPING.nutrientMatrix.map((m) => {
                const ok = matrixStart[m.nutrient] === m.start && matrixEnd[m.nutrient] === m.end;
                return `
                  <tr>
                    <td><strong>${m.nutrient}</strong></td>
                    <td>
                      <select class="matrix-select" data-mstart="${m.nutrient}">
                        <option value="">Seçiniz...</option>
                        ${m.optionsStart.map((opt) => `<option value="${opt}" ${matrixStart[m.nutrient] === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                      </select>
                    </td>
                    <td>
                      <select class="matrix-select" data-mend="${m.nutrient}">
                        <option value="">Seçiniz...</option>
                        ${m.optionsEnd.map((opt) => `<option value="${opt}" ${matrixEnd[m.nutrient] === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                      </select>
                    </td>
                    <td>${matrixChecked ? (ok ? '<strong style="color:#059669">✓ Doğru</strong>' : `<strong style="color:#e11d48">✕ Doğrusu: ${m.start} → ${m.end}</strong>`) : '—'}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div style="margin-top:12px">
          <button class="btn-primary" id="act4CheckMatrix">✓ Matrisi Kontrol Et</button>
        </div>
      `;

      ws.querySelectorAll('[data-pick-org]').forEach((btn) => {
        btn.addEventListener('click', () => {
          SoundFX.click();
          selectedOrgan = btn.dataset.pickOrg;
          draw();
        });
      });

      ws.querySelectorAll('[data-bucket]').forEach((card) => {
        card.addEventListener('keydown', event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          card.click();
          ws.querySelector(`[data-bucket="${card.dataset.bucket}"]`)?.focus();
        });
        card.addEventListener('click', () => {
          if (!selectedOrgan || placed[selectedOrgan]) return;
          const item = ACTIVITY_4_GROUPING.items.find((x) => x.id === selectedOrgan);
          const bucket = card.dataset.bucket;
          if (item.group === bucket) {
            placed[item.id] = bucket;
            SoundFX.correct();
            bucketMsg = `✓ Doğru! ${item.label} doğru gruba yerleştirildi.`;
            const nextRem = ACTIVITY_4_GROUPING.items.find((x) => !placed[x.id]);
            selectedOrgan = nextRem ? nextRem.id : null;
          } else {
            SoundFX.wrong();
            bucketMsg = `✕ Tekrar düşün! ${item.label} bu grupta yer almaz.`;
          }
          draw();
        });
      });

      ws.querySelectorAll('[data-mstart]').forEach((sel) => {
        sel.addEventListener('change', () => {
          matrixStart[sel.dataset.mstart] = sel.value;
          matrixChecked = false;
        });
      });
      ws.querySelectorAll('[data-mend]').forEach((sel) => {
        sel.addEventListener('change', () => {
          matrixEnd[sel.dataset.mend] = sel.value;
          matrixChecked = false;
        });
      });

      document.getElementById('act4CheckMatrix').addEventListener('click', () => {
        matrixChecked = true;
        const okCount = ACTIVITY_4_GROUPING.nutrientMatrix.filter(
          (m) => matrixStart[m.nutrient] === m.start && matrixEnd[m.nutrient] === m.end
        ).length;
        if (okCount === ACTIVITY_4_GROUPING.nutrientMatrix.length) SoundFX.correct();
        else SoundFX.wrong();
        draw();
      });

      document.getElementById('act4Reset').addEventListener('click', () => {
        SoundFX.click();
        Object.keys(placed).forEach((k) => delete placed[k]);
        Object.keys(matrixStart).forEach((k) => delete matrixStart[k]);
        Object.keys(matrixEnd).forEach((k) => delete matrixEnd[k]);
        selectedOrgan = ACTIVITY_4_GROUPING.items[0].id;
        matrixChecked = false;
        bucketMsg = '';
        draw();
      });
    }
    draw();
  }

  // --- ETKİNLİK 5: FABRİKA BENZETİMİ & CANLI VİLLUS EMİLİM YARIŞI ---
  function renderAct5(ws) {
    const picks = {};
    let checked = false;
    let raceDone = false;
    const options = ACTIVITY_5_ANALOGY.map((a) => a.correct);

    function draw() {
      const rightCount = ACTIVITY_5_ANALOGY.filter((a) => picks[a.organ] === a.correct).length;
      if (checked && rightCount === ACTIVITY_5_ANALOGY.length && raceDone) markActivityDone('5');

      ws.innerHTML = `
        <div class="act-header">
          <div>
            <h3>Etkinlik 5: Fabrika Benzetimi &amp; Villus Emilim Yüzeyi Yarışı</h3>
            <p>Sindirim organlarını bir gıda fabrikasının bölümleriyle eşleştir. Ardından yüzey alanının emilime etkisini karşılaştır.</p>
          </div>
          <button class="btn-secondary" id="act5Reset">↻ Sıfırla</button>
        </div>

        <h4 style="margin:0 0 10px">Bölüm A: Sindirim Sistemi – Fabrika Eşleştirmesi</h4>
        ${ACTIVITY_5_ANALOGY.map((row) => {
          const ok = picks[row.organ] === row.correct;
          return `
            <div class="analogy-row" style="${checked ? (ok ? 'border-color:#10b981;background:#ecfdf5' : 'border-color:#e11d48;background:#fff1f2') : ''}">
              <strong>${row.organ}</strong>
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                <select class="matrix-select" data-an="${row.organ}" style="flex:1;min-width:220px">
                  <option value="">Fabrika bölümünü seç...</option>
                  ${options.map((opt) => `<option value="${opt}" ${picks[row.organ] === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                </select>
                ${checked ? (ok ? '<strong style="color:#059669">✓ Doğru</strong>' : `<small style="color:#be123c;font-weight:700">İpucu: ${row.hint}</small>`) : ''}
              </div>
            </div>`;
        }).join('')}
        <button class="btn-primary" id="act5Check" style="margin-top:8px">✓ Eşleştirmeleri Kontrol Et</button>

        <div class="villus-race-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <h4 style="margin:0 0 4px">Bölüm B: Düz Yüzey ve Villuslu Yüzey</h4>
              <p style="margin:0;font-size:13px;color:#831843">Aynı süre içinde hangi yüzey daha fazla madde emer? Yüzdeler modelin karşılaştırma değerleridir.</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn-primary" id="btnStartVillusRace" style="background:#db2777">▶ Emilim Deneyini Başlat</button>
              <button class="btn-mini-3d" id="btnAct5Open3D">🔬 Villus Modelini Aç</button>
            </div>
          </div>

          <div class="race-bars">
            <div class="race-track">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800">
                <span>I. Model — Düz Yüzey (Villus Yok)</span>
                <span id="raceFlatPct">%0</span>
              </div>
              <div class="race-bar-bg"><div id="raceFlatBar" class="race-bar-fill" style="background:#94a3b8"></div></div>
            </div>
            <div class="race-track">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800">
                <span>II. Model — Villuslu Kıvrımlı Yüzey (İnce Bağırsak)</span>
                <span id="raceVillusPct">%0</span>
              </div>
              <div class="race-bar-bg"><div id="raceVillusBar" class="race-bar-fill" style="background:linear-gradient(90deg,#db2777,#7c3aed)"></div></div>
            </div>
          </div>
          <div id="raceResultMsg" style="font-size:13.5px;font-weight:700;color:#831843">
            ${raceDone ? '✓ Bu modelde aynı süre içinde villuslu yüzey daha fazla madde emer.' : 'Deneyi başlatmak için yukarıdaki düğmeye tıkla.'}
          </div>
        </div>
      `;

      ws.querySelectorAll('[data-an]').forEach((sel) => {
        sel.addEventListener('change', () => {
          picks[sel.dataset.an] = sel.value;
          checked = false;
        });
      });

      document.getElementById('act5Check').addEventListener('click', () => {
        checked = true;
        const ok = ACTIVITY_5_ANALOGY.filter((a) => picks[a.organ] === a.correct).length === ACTIVITY_5_ANALOGY.length;
        if (ok) SoundFX.correct();
        else SoundFX.wrong();
        draw();
      });

      document.getElementById('btnAct5Open3D').addEventListener('click', () => {
        SoundFX.click();
        switchMainTab('sim');
        switch3DScene('villus');
      });

      document.getElementById('btnStartVillusRace').addEventListener('click', event => {
        const trigger = event.currentTarget;
        trigger.disabled = true;
        SoundFX.enzymeSparkle();
        let flat = 0;
        let vil = 0;
        const flatBar = document.getElementById('raceFlatBar');
        const vilBar = document.getElementById('raceVillusBar');
        const flatPct = document.getElementById('raceFlatPct');
        const vilPct = document.getElementById('raceVillusPct');
        const resMsg = document.getElementById('raceResultMsg');
        const timer = setInterval(() => {
          if (!trigger.isConnected) { clearInterval(timer); return; }
          vil = Math.min(100, vil + 5);
          flat = Math.min(28, flat + 1.4);
          if (vilBar) vilBar.style.width = `${vil}%`;
          if (flatBar) flatBar.style.width = `${flat}%`;
          if (vilPct) vilPct.textContent = `%${Math.round(vil)} Emildi!`;
          if (flatPct) flatPct.textContent = `%${Math.round(flat)}`;
          if (vil >= 100) {
            clearInterval(timer);
            raceDone = true;
            trigger.disabled = false;
            if (resMsg) resMsg.textContent = '✓ Bu modelde villuslu yüzey daha fazla madde emer. Yüzdeler modelin karşılaştırma değerleridir.';
            SoundFX.correct();
            if (checked && ACTIVITY_5_ANALOGY.every((a) => picks[a.organ] === a.correct)) markActivityDone('5');
          }
        }, 70);
      });

      document.getElementById('act5Reset').addEventListener('click', () => {
        SoundFX.click();
        Object.keys(picks).forEach((k) => delete picks[k]);
        checked = false;
        raceDone = false;
        draw();
      });
    }
    draw();
  }

  // --- ETKİNLİK 6: SANAL SİNDİRİM LABORATUVARI (3 İNTERAKTİF DENEY!) ---
  function renderAct6(ws) {
    let subLab = 'tray'; // 'tray' | 'meat' | 'bile'
    const dropped = { mide: false, tukuruk: false, pankreas: false };
    const trayAnswers = {};
    let trayChecked = false;
    let meatDone = false;
    let bileDone = false;

    function draw() {
      const trayOk = ACTIVITY_6_LAB.trayExperiment.compartments.every((c) => trayAnswers[c.num] === c.answer);
      if (trayChecked && trayOk) markActivityDone('6');

      ws.innerHTML = `
        <div class="act-header">
          <div>
            <h3>Etkinlik 6: Sanal Sindirim Laboratuvarı (3 İnteraktif Deney)</h3>
            <p>Damlalıklarla sindirim sıvılarını uygula, parça et–kıyma et hızını karşılaştır ve safra + pankreas öz suyu deney tüplerini canlı gözlemle!</p>
          </div>
        </div>

        <div class="lab-subtabs">
          <button class="lab-subtab ${subLab === 'tray' ? 'active' : ''}" data-lab="tray">💧 Deney 1: 4 Bölmeli Kap (Etkinlik 6)</button>
          <button class="lab-subtab ${subLab === 'meat' ? 'active' : ''}" data-lab="meat">🥩 Deney 2: Parça Et vs Kıyma Et (37 °C)</button>
          <button class="lab-subtab ${subLab === 'bile' ? 'active' : ''}" data-lab="bile">🧪 Deney 3: 3 Tüplü Safra &amp; Pankreas Deneyi</button>
        </div>

        <div id="labBody"></div>
      `;

      ws.querySelectorAll('.lab-subtab').forEach((b) => {
        b.addEventListener('click', () => {
          SoundFX.click();
          subLab = b.dataset.lab;
          draw();
        });
      });

      const body = document.getElementById('labBody');
      if (subLab === 'tray') {
        const comps = ACTIVITY_6_LAB.trayExperiment.compartments;
        body.innerHTML = `
          <p style="margin:0 0 12px;font-size:14px;color:#334155">${ACTIVITY_6_LAB.trayExperiment.intro}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
            <button class="btn-primary" id="dropMide" style="background:#db2777">${dropped.mide ? '✓ Mide Öz Suyu Damlatıldı' : '💧 Mide Öz Suyu Damlat'}</button>
            <button class="btn-primary" id="dropTukuruk" style="background:#0284c7">${dropped.tukuruk ? '✓ Tükürük Sıvısı Damlatıldı' : '💧 Tükürük Sıvısı Damlat'}</button>
            <button class="btn-primary" id="dropPankreas" style="background:#7c3aed">${dropped.pankreas ? '✓ Pankreas Öz Suyu Damlatıldı' : '💧 Pankreas Öz Suyu Damlat'}</button>
          </div>

          <div class="table-wrap">
            <table class="curriculum-table">
              <thead><tr><th>Sindirim Sıvıları</th><th>I. Bölme</th><th>II. Bölme</th><th>III. Bölme</th><th>IV. Bölme</th></tr></thead>
              <tbody>
                <tr><td><strong>Mide modeli (pepsin)</strong></td>${comps.map((c) => `<td>${dropped.mide ? `<strong>${c.mide}</strong>` : '?'}</td>`).join('')}</tr>
                <tr><td><strong>Tükürük modeli (amilaz)</strong></td>${comps.map((c) => `<td>${dropped.tukuruk ? `<strong>${c.tukuruk}</strong>` : '?'}</td>`).join('')}</tr>
                <tr><td><strong>Pankreas öz suyu</strong></td>${comps.map((c) => `<td>${dropped.pankreas ? `<strong>${c.pankreas}</strong>` : '?'}</td>`).join('')}</tr>
              </tbody>
            </table>
          </div>

          <div class="lab-tray">
            ${comps.map((c) => {
              const ok = trayAnswers[c.num] === c.answer;
              return `
                <div class="tray-cell" style="${trayChecked ? (ok ? 'border-color:#10b981;background:#ecfdf5' : 'border-color:#e11d48;background:#fff1f2') : ''}">
                  <strong>${c.num}. Bölme</strong>
                  <div class="tray-blob" style="background:${c.visualColor}">${c.num}</div>
                  <select class="matrix-select" data-tray="${c.num}" style="width:100%">
                    <option value="">Besin seç...</option>
                    ${ACTIVITY_6_LAB.trayExperiment.choices.map((ch) => `<option value="${ch}" ${trayAnswers[c.num] === ch ? 'selected' : ''}>${ch}</option>`).join('')}
                  </select>
                  ${trayChecked ? `<div style="margin-top:6px;font-size:11.5px;font-weight:700;color:${ok ? '#065f46' : '#9f1239'}">${ok ? '✓ Doğru!' : c.note}</div>` : ''}
                </div>`;
            }).join('')}
          </div>
          <button class="btn-primary" id="btnCheckTray">✓ Bölme Tahminlerini Kontrol Et</button>
        `;

        document.getElementById('dropMide').addEventListener('click', () => { SoundFX.dropLiquid(); dropped.mide = true; draw(); });
        document.getElementById('dropTukuruk').addEventListener('click', () => { SoundFX.dropLiquid(); dropped.tukuruk = true; draw(); });
        document.getElementById('dropPankreas').addEventListener('click', () => { SoundFX.dropLiquid(); dropped.pankreas = true; draw(); });
        body.querySelectorAll('[data-tray]').forEach((s) => {
          s.addEventListener('change', () => { trayAnswers[s.dataset.tray] = s.value; trayChecked = false; });
        });
        document.getElementById('btnCheckTray').addEventListener('click', () => {
          trayChecked = true;
          if (comps.every((c) => trayAnswers[c.num] === c.answer)) SoundFX.correct();
          else SoundFX.wrong();
          draw();
        });
      } else if (subLab === 'meat') {
        body.innerHTML = `
          <p style="margin:0 0 12px;font-size:14px;color:#334155">Modelde özdeş kaplara eşit miktarda <strong>37 °C mide öz suyu</strong> konuluyor. I. kaba <strong>20 g parça et</strong>, II. kaba <strong>20 g kıyma et</strong> ekleniyor. Yüzdeler, iki kap arasındaki farkı göstermek için kullanılır.</p>
          <button class="btn-primary" id="btnRunMeat">▶ 37 °C Mide Öz Suyu Deneyini Başlat</button>
          <div class="lab-beaker-stage">
            <div class="lab-tube">
              <strong>I. Kap — 20 g Parça Et</strong>
              <div class="tube-glass">
                <div style="font-size:12px;font-weight:800;color:#0369a1;margin-bottom:auto;padding-top:10px">37 °C Mide Öz Suyu</div>
                <div id="meatChunkBar" style="width:70%;height:34px;border-radius:8px;background:#b91c1c;transition:all 0.15s"></div>
              </div>
              <div id="meat1Status" style="font-size:13px;font-weight:800">Bekliyor...</div>
            </div>
            <div class="lab-tube">
              <strong>II. Kap — 20 g Kıyma Et</strong>
              <div class="tube-glass">
                <div style="font-size:12px;font-weight:800;color:#0369a1;margin-bottom:auto;padding-top:10px">37 °C Mide Öz Suyu</div>
                <div id="meatMinceBar" style="width:78%;height:26px;border-radius:999px;background:repeating-radial-gradient(circle,#dc2626 0 2px,#991b1b 2px 4px);transition:all 0.15s"></div>
              </div>
              <div id="meat2Status" style="font-size:13px;font-weight:800">Bekliyor...</div>
            </div>
          </div>
          <div class="seq-feedback ok ${meatDone ? '' : 'hidden'}" id="meatConclusion">
            🎯 <strong>Bilimsel Sonuç:</strong> II. kaptaki kıyma et çok daha kısa sürede sindirildi! Çünkü etin kıyma hâline getirilmesi (fiziksel sindirim) <strong>temas yüzeyini artırarak</strong> mide öz suyundaki enzimlerin daha hızlı etki etmesini sağladı.
          </div>
        `;
        document.getElementById('btnRunMeat').addEventListener('click', event => {
          const trigger = event.currentTarget;
          trigger.disabled = true;
          SoundFX.enzymeSparkle();
          let p1 = 0, p2 = 0;
          const b1 = document.getElementById('meatChunkBar');
          const b2 = document.getElementById('meatMinceBar');
          const s1 = document.getElementById('meat1Status');
          const s2 = document.getElementById('meat2Status');
          const t = setInterval(() => {
            if (!trigger.isConnected) { clearInterval(t); return; }
            p2 = Math.min(100, p2 + 6);
            p1 = Math.min(100, p1 + 2.2);
            if (b1) { b1.style.opacity = String(1 - p1 / 120); b1.style.transform = `scale(${1 - p1 / 140})`; }
            if (b2) { b2.style.opacity = String(1 - p2 / 105); b2.style.transform = `scale(${1 - p2 / 115})`; }
            if (s1) s1.textContent = p1 >= 100 ? '✓ Sindirim Tamamlandı (Uzun sürdü)' : `Sindiriliyor... %${Math.round(p1)}`;
            if (s2) s2.textContent = p2 >= 100 ? '⚡ Sindirim Çok Hızlı Tamamlandı!' : `Sindiriliyor... %${Math.round(p2)}`;
            if (p1 >= 100 && p2 >= 100) {
              clearInterval(t);
              trigger.disabled = false;
              meatDone = true;
              const c = document.getElementById('meatConclusion');
              if (c) c.classList.remove('hidden');
              SoundFX.correct();
            }
          }, 80);
        });
      } else {
        body.innerHTML = `
          <p style="margin:0 0 12px;font-size:14px;color:#334155">Bu modelde üç deney tüpüne eşit miktarda <strong>yağ ve su</strong> konuluyor. Eklenen salgılara göre yağ damlalarının nasıl değiştiğini karşılaştır.</p>
          <button class="btn-primary" id="btnRunBile">▶ 3 Tüplü Yağ Sindirimi Deneyini Başlat</button>
          <div class="lab-beaker-stage">
            <div class="lab-tube">
              <strong>1. Tüp: Yağ + Su + Pankreas Öz Suyu</strong>
              <div class="tube-glass" style="background:linear-gradient(180deg,#ede9fe 20%,#ddd6fe 100%)">
                <div id="tube1Vis" style="font-size:26px">🟡🟡</div>
              </div>
              <div id="tube1Txt" style="font-size:12.5px;font-weight:700">Büyük yağ damlaları bekliyor...</div>
            </div>
            <div class="lab-tube">
              <strong>2. Tüp: Yağ + Su + Safra Sıvısı</strong>
              <div class="tube-glass" style="background:linear-gradient(180deg,#dcfce7 20%,#bbf7d0 100%)">
                <div id="tube2Vis" style="font-size:26px">🟡🟡</div>
              </div>
              <div id="tube2Txt" style="font-size:12.5px;font-weight:700">Safra eklenmeyi bekliyor...</div>
            </div>
            <div class="lab-tube">
              <strong>3. Tüp: Yağ + Su + Safra + Pankreas</strong>
              <div class="tube-glass" style="background:linear-gradient(180deg,#ccfbf1 20%,#99f6e4 100%)">
                <div id="tube3Vis" style="font-size:26px">🟡🟡</div>
              </div>
              <div id="tube3Txt" style="font-size:12.5px;font-weight:700">İki salgı birlikte bekliyor...</div>
            </div>
          </div>
          <div class="seq-feedback ok ${bileDone ? '' : 'hidden'}" id="bileConclusion">
            <strong>Sonuç</strong> · Safra, yağları küçük damlacıklara ayırıp toplam temas yüzeyini artırır. Üçüncü tüpte pankreas lipazı bu sayede yağlara daha hızlı etki eder.
          </div>
        `;
        document.getElementById('btnRunBile').addEventListener('click', () => {
          SoundFX.dropLiquid();
          setTimeout(() => {
            const v2 = document.getElementById('tube2Vis');
            const v3 = document.getElementById('tube3Vis');
            if (v2) v2.innerHTML = '<span style="font-size:15px">🔸🔸🔸🔸🔸🔸</span>';
            if (v3) v3.innerHTML = '<span style="font-size:15px">🔸🔸🔸🔸🔸🔸</span>';
            const t2 = document.getElementById('tube2Txt');
            const t3 = document.getElementById('tube3Txt');
            if (t2) t2.textContent = 'Küçük yağ damlacıklarına ayrıldı (Fiziksel ✓), yapı taşlarına AYRILMADI (Kimyasal ✕)!';
            if (t3) t3.textContent = 'Safra küçülttü → Pankreas hızla parçalıyor...';
          }, 500);
          setTimeout(() => {
            SoundFX.enzymeSparkle();
            const v3 = document.getElementById('tube3Vis');
            const t3 = document.getElementById('tube3Txt');
            if (v3) v3.innerHTML = '<span style="font-size:17px;color:#0f766e">⬡ ⬡ ⬡ ⬡ ⬡</span>';
            if (t3) t3.textContent = '⚡ 1. tüpe göre ÇOK DAHA KISA SÜREDE yapı taşlarına ayrıldı!';
          }, 1250);
          setTimeout(() => {
            const v1 = document.getElementById('tube1Vis');
            const t1 = document.getElementById('tube1Txt');
            if (v1) v1.innerHTML = '<span style="font-size:17px;color:#6d28d9">⬡ ⬡ ⬡ ⬡ ⬡</span>';
            if (t1) t1.textContent = '✓ Zamanla yapı taşlarına ayrıldı (daha uzun sürdü).';
            bileDone = true;
            const c = document.getElementById('bileConclusion');
            if (c) c.classList.remove('hidden');
            SoundFX.correct();
          }, 2100);
        });
      }
    }
    draw();
  }

  // ==================== TAB 4: 5 KAVRAMA TESTİ (KOLAYDAN ZORA) ====================
  function renderTestsDashboard() {
    document.getElementById('testsDashboard').classList.remove('hidden');
    document.getElementById('quizRunner').classList.add('hidden');

    const grid = document.getElementById('testsGrid');
    grid.innerHTML = TESTS.map((test) => {
      const best = progress.testBest[test.id];
      const stars = '★'.repeat(test.stars) + '☆'.repeat(5 - test.stars);
      const passed = best !== undefined && best >= 7;
      return `
        <div class="test-card">
          <div class="test-card-top">
            <span class="diff-badge" style="background:${test.badgeColor}">${test.difficultyLabel}</span>
            <span class="stars-row" title="Zorluk Seviyesi ${test.stars}/5">${stars}</span>
          </div>
          <h3>Test ${test.level}: ${test.title}</h3>
          <p>${test.description}</p>
          <div class="test-meta">
            <span>📋 ${test.questions.length} Soru</span>
            <span>${best !== undefined ? (passed ? `🏆 En İyi: ${best}/10` : `📊 En İyi: ${best}/10`) : 'Yeni Test'}</span>
          </div>
          <button class="btn-primary" data-start-test="${test.id}" style="width:100%">
            ${best !== undefined ? '↻ Testi Tekrar Çöz' : '▶ Teste Başla'}
          </button>
        </div>`;
    }).join('');

    grid.querySelectorAll('[data-start-test]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        startQuiz(btn.dataset.startTest);
      });
    });
  }

  function startQuiz(testId) {
    const test = TESTS.find((t) => t.id === testId);
    if (!test) return;

    document.getElementById('testsDashboard').classList.add('hidden');
    const runner = document.getElementById('quizRunner');
    runner.classList.remove('hidden');

    let qIdx = 0;
    const userAnswers = new Array(test.questions.length).fill(null);
    let finished = false;

    function drawQuiz() {
      if (finished) {
        const score = test.questions.reduce((acc, q, i) => acc + (userAnswers[i] === q.answer ? 1 : 0), 0);
        if (progress.testBest[test.id] === undefined || score > progress.testBest[test.id]) {
          progress.testBest[test.id] = score;
          saveProgress();
        }
        const nextTest = TESTS.find((t) => t.level === test.level + 1);
        const msg =
          score === 10 ? 'Mükemmel! Bu seviyedeki tüm soruları eksiksiz çözdün!' :
          score >= 8   ? 'Harika iş çıkardın! Konuyu çok iyi kavramışsın.' :
          score >= 6   ? 'İyi gidiyorsun! Yanlış yaptığın soruların çözümlerini inceleyip tekrar deneyebilirsin.' :
                         'Biraz daha tekrar yapalım! 3D Simülasyon ve Konu Anlatımı bölümüne göz atıp yeniden dene.';

        const wrongItems = test.questions
          .map((q, i) => ({ q, i, picked: userAnswers[i] }))
          .filter((item) => item.picked !== item.q.answer);

        runner.innerHTML = `
          <div class="quiz-summary">
            <div class="summary-score-ring">${score}/10</div>
            <span class="diff-badge" style="background:${test.badgeColor}">${test.difficultyLabel}</span>
            <h2 style="margin:10px 0 6px">Test ${test.level} Tamamlandı!</h2>
            <p style="margin:0 auto;max-width:560px;color:#475569;font-size:15px">${msg}</p>

            <div class="summary-actions">
              <button class="btn-secondary" id="btnBackTests">← Tüm Testlere Dön</button>
              <button class="btn-secondary" id="btnRetryTest">↻ Testi Yeniden Çöz</button>
              ${nextTest ? `<button class="btn-primary" id="btnNextLevel">Sonraki Seviye: Test ${nextTest.level} ▶</button>` : ''}
            </div>

            ${wrongItems.length > 0 ? `
              <div style="text-align:left;margin-top:26px;padding-top:18px;border-top:1px solid #e2e8f0">
                <h3 style="margin:0 0 12px">📌 Hatalı Soruların Çözüm Özeti (${wrongItems.length})</h3>
                ${wrongItems.map((it) => `
                  <div class="info-block warn" style="margin-bottom:10px">
                    <h4>Soru ${it.i + 1}: ${it.q.q.split('\n')[0]}</h4>
                    <p><strong>Doğru Cevap:</strong> ${['A', 'B', 'C', 'D'][it.q.answer]}) ${it.q.options[it.q.answer]}<br/><strong>Açıklama:</strong> ${it.q.explanation}</p>
                  </div>`).join('')}
              </div>` : ''}
          </div>
        `;

        document.getElementById('btnBackTests').addEventListener('click', () => { SoundFX.click(); renderTestsDashboard(); });
        document.getElementById('btnRetryTest').addEventListener('click', () => { SoundFX.click(); startQuiz(test.id); });
        const nextBtn = document.getElementById('btnNextLevel');
        if (nextBtn) nextBtn.addEventListener('click', () => { SoundFX.stepNext(); startQuiz(nextTest.id); });
        return;
      }

      const q = test.questions[qIdx];
      const chosen = userAnswers[qIdx];
      const answered = chosen !== null;
      const letters = ['A', 'B', 'C', 'D'];
      const answeredCount = userAnswers.filter((v) => v !== null).length;

      runner.innerHTML = `
        <div class="quiz-top-bar">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <button class="btn-secondary" id="btnQuitQuiz">← Test Listesi</button>
            <span class="diff-badge" style="background:${test.badgeColor}">${test.difficultyLabel}</span>
            <strong>Test ${test.level}: ${test.title}</strong>
          </div>
          <span class="pill-org teal">Soru ${qIdx + 1} / ${test.questions.length}</span>
        </div>

        <div class="q-nav-dots">
          ${test.questions.map((item, idx) => {
            let cls = idx === qIdx ? 'current' : '';
            if (userAnswers[idx] !== null) {
              cls += userAnswers[idx] === item.answer ? ' correct' : ' wrong';
            }
            return `<button class="q-dot ${cls}" data-qjump="${idx}">${idx + 1}</button>`;
          }).join('')}
        </div>

        <p class="q-stem">${qIdx + 1}. ${q.q}</p>
        ${q.visual || ''}

        <div class="options-list">
          ${q.options.map((opt, idx) => {
            let cls = '';
            if (answered) {
              if (idx === q.answer) cls = 'opt-correct';
              else if (idx === chosen) cls = 'opt-wrong';
            }
            return `
              <button class="option-btn ${cls}" data-opt="${idx}" ${answered ? 'disabled' : ''}>
                <span class="opt-key">${letters[idx]}</span>
                <span>${opt}</span>
              </button>`;
          }).join('')}
        </div>

        ${answered ? `
          <div class="q-explanation">
            <strong>${chosen === q.answer ? '✅ Doğru Cevap!' : `❌ Yanlış! Doğru Cevap: ${letters[q.answer]} şıkkı.`}</strong><br/>
            💡 ${q.explanation}
          </div>` : ''}

        <div class="quiz-footer">
          <button class="btn-secondary" id="btnPrevQ" ${qIdx === 0 ? 'disabled' : ''}>◀ Önceki Soru</button>
          <span style="font-size:13px;font-weight:700;color:#64748b">Cevaplanan: ${answeredCount} / ${test.questions.length}</span>
          ${qIdx < test.questions.length - 1
            ? `<button class="btn-primary" id="btnNextQ">Sonraki Soru ▶</button>`
            : `<button class="btn-primary" id="btnFinishQ" style="background:#059669">✓ Testi Bitir ve Sonucu Gör</button>`}
        </div>
      `;

      document.getElementById('btnQuitQuiz').addEventListener('click', () => { SoundFX.click(); renderTestsDashboard(); });
      runner.querySelectorAll('[data-qjump]').forEach((b) => {
        b.addEventListener('click', () => { SoundFX.click(); qIdx = Number(b.dataset.qjump); drawQuiz(); });
      });
      runner.querySelectorAll('[data-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          const val = Number(b.dataset.opt);
          userAnswers[qIdx] = val;
          if (val === q.answer) SoundFX.correct();
          else SoundFX.wrong();
          drawQuiz();
        });
      });

      const prevBtn = document.getElementById('btnPrevQ');
      if (prevBtn) prevBtn.addEventListener('click', () => { SoundFX.click(); if (qIdx > 0) { qIdx--; drawQuiz(); } });

      const nextBtn = document.getElementById('btnNextQ');
      if (nextBtn) nextBtn.addEventListener('click', () => { SoundFX.click(); qIdx++; drawQuiz(); });

      const finBtn = document.getElementById('btnFinishQ');
      if (finBtn) finBtn.addEventListener('click', () => {
        SoundFX.fanfare();
        finished = true;
        drawQuiz();
      });
    }
    drawQuiz();
  }

  // ==================== BOOTSTRAP ALL VIEWS ====================
  renderTourPills();
  renderInspector(activeOrganId);
  setModelView(prefer2D ? '2d' : '3d');
  updateHeaderProgress();
})();
