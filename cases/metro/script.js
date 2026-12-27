// 《台北不眠夜》第三案《最後一班捷運》6.3 版定版 — 完整本機單機版引擎
// 規範：全流程離線運作、無內嵌腳本、單一常駐 Audio 播純台灣口音配音、四級直達協助不扣分、
//      推理／故事雙模式即時切換、獨立單關重玩不覆寫首輪紀錄、嚴守 6.3 五項定版修正。
document.addEventListener("DOMContentLoaded", initLastMetroV6);

function initLastMetroV6() {
  "use strict";
  const $ = (id) => document.getElementById(id);

  // 支援以網址參數隔離自動化測試存檔（例 ?slot=qa_run1），避免污染 Jerry 首次開局紀錄
  const urlParams = new URLSearchParams(window.location.search);
  const slotId = urlParams.get("slot") || "main";
  const SAVE_KEY = "lm_v6_save_" + slotId;
  const FIRST_RUN_KEY = "lm_v6_first_run_" + slotId;
  const MODE_KEY = "lm_v6_mode_" + slotId;

  /* =========================================================================
   * 1. 單一常駐語音機與 Web Audio 實景／擬音合成器（iOS Safari 安全規範）
   * ========================================================================= */
  const voiceAudio = new Audio();
  voiceAudio.preload = "auto";
  let audioCtx = null;
  let audioUnlocked = false;
  let muted = false;
  try { muted = localStorage.getItem("lm_v6_muted") === "1"; } catch (_) {}
  voiceAudio.muted = muted;
  let autoAdvance = true;
  let playSeq = 0;
  let storyTimer = null;
  let curStoryReadMs = 4200;
  let modalPausedStory = false;

  // 預載真實劇照供互動畫布融合（載入完成後自動重繪當前畫布）
  const PHOTO_CACHE = {};
  ["briefcase_lock.jpg", "metro_reflection.jpg", "platform_cctv.jpg"].forEach((src) => {
    const im = new Image();
    im.onload = () => {
      if (state.currentView === "view-s1") drawS1Canvas();
      else if (state.currentView === "view-s4") renderS4();
    };
    im.src = src;
    PHOTO_CACHE[src] = im;
  });

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  // 首次使用者互動同步解鎖音訊通道（若已有語音啟動播放則不打斷）
  function unlockAudioOnce() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    ensureAudioCtx();
    if (voiceAudio.src) return;
    const seqAtUnlock = playSeq;
    try {
      voiceAudio.muted = true;
      const p = voiceAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (seqAtUnlock === playSeq && !voiceAudio.src) voiceAudio.pause();
          voiceAudio.muted = muted;
        }).catch(() => { voiceAudio.muted = muted; });
      }
    } catch (_) {
      voiceAudio.muted = muted;
    }
  }
  document.addEventListener("pointerdown", unlockAudioOnce, { once: true });

  // 程式即時合成原創可辨識音效與第六關擬音（不錄麥克風、靜音亦附視覺波形等價呈現）
  function playSfx(kind) {
    if (muted) return;
    ensureAudioCtx();
    if (!audioCtx) return;
    const t = audioCtx.currentTime;
    const tone = (freq, off, dur, peak, type = "sine", freqEnd = null) => {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t + off);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + off + dur);
      g.gain.setValueAtTime(0.0001, t + off);
      g.gain.linearRampToValueAtTime(peak, t + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(t + off);
      osc.stop(t + off + dur + 0.02);
    };
    const noiseBurst = (off, dur, peak, hpFreq, lpFreq) => {
      const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const hp = audioCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = hpFreq;
      const lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = lpFreq;
      const g = audioCtx.createGain();
      g.gain.value = peak;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(audioCtx.destination);
      src.start(t + off);
    };

    switch (kind) {
      case "click":
        tone(560, 0, 0.045, 0.06, "triangle");
        break;
      case "info":
        tone(640, 0, 0.075, 0.055, "sine");
        break;
      case "ok":
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.075, 0.18, 0.08, "sine"));
        break;
      case "warn":
        [310, 235].forEach((f, i) => tone(f, i * 0.11, 0.11, 0.075, "sawtooth"));
        break;
      case "chime": // 捷運站關門與提示音
        tone(784, 0, 0.18, 0.08, "sine");
        tone(659, 0.2, 0.28, 0.08, "sine");
        break;
      case "alarm": // 泡麵好了手機提示
        [980, 1240, 980, 1240].forEach((f, i) => tone(f, i * 0.12, 0.09, 0.07, "square"));
        break;
      case "zip_knot": // 第 1 格透明粗線結：低沉雙頓 (▮▮)
        tone(175, 0, 0.065, 0.14, "triangle", 110);
        tone(165, 0.095, 0.065, 0.14, "triangle", 105);
        noiseBurst(0, 0.16, 0.06, 200, 900);
        break;
      case "zip_clasp": // 第 4 格金屬補扣：單脆響 (▲)
        tone(1480, 0, 0.055, 0.11, "triangle", 980);
        noiseBurst(0, 0.045, 0.12, 1600, 5200);
        break;
      case "zip_slide": // 一般拉鍊滑動
        noiseBurst(0, 0.07, 0.05, 900, 3200);
        break;
      case "tear": // 撕開一次性紙袋封條（較長纖維撕裂）
        noiseBurst(0, 0.34, 0.13, 650, 4200);
        break;
      case "chopstick": // 掰免洗筷（短脆單聲 ▲）
        tone(1280, 0, 0.045, 0.12, "triangle", 720);
        noiseBurst(0, 0.04, 0.13, 1200, 4800);
        break;
      case "paper": // 抽出報價明細白紙 (〰)
        noiseBurst(0, 0.22, 0.09, 1400, 5600);
        break;
      case "shutter": // 手機快門聲 (◈)
        tone(1800, 0, 0.025, 0.09, "square", 900);
        tone(1100, 0.045, 0.03, 0.07, "triangle", 600);
        break;
      case "snap": // 傘扣彈開
        tone(920, 0, 0.04, 0.11, "triangle", 480);
        break;
      case "step": // 剪影步進
        tone(220, 0, 0.05, 0.08, "sine", 140);
        break;
      default:
        tone(500, 0, 0.05, 0.05, "sine");
    }
  }

  function stopVoice() {
    playSeq += 1;
    clearTimeout(storyTimer);
    voiceAudio.onended = null;
    voiceAudio.onerror = null;
    try { voiceAudio.pause(); } catch (_) {}
    const ind = $("voice-indicator");
    if (ind) ind.hidden = true;
  }

  function playVoiceKey(key, onDone = null, fallbackMs = 4200, requireAuto = false) {
    clearTimeout(storyTimer);
    voiceAudio.onended = null;
    voiceAudio.onerror = null;
    const seq = playSeq;
    const shouldChain = () => !!onDone && (!requireAuto || autoAdvance);
    const finish = () => {
      if (seq !== playSeq) return;
      clearTimeout(storyTimer);
      const ind = $("voice-indicator");
      if (ind) ind.hidden = true;
      if (shouldChain()) onDone();
    };
    const b64 = (typeof VOICE_B64 !== "undefined" && key) ? VOICE_B64[key] : "";
    if (!b64 || muted) {
      try { voiceAudio.pause(); } catch (_) {}
      const ind = $("voice-indicator");
      if (ind) ind.hidden = true;
      if (shouldChain()) {
        storyTimer = setTimeout(finish, fallbackMs);
      }
      return;
    }
    try { voiceAudio.pause(); } catch (_) {}
    // 嚴守 iOS 規範：換 .src 後絕不直接設 currentTime = 0
    voiceAudio.src = "data:audio/mpeg;base64," + b64;
    voiceAudio.onended = () => {
      if (seq !== playSeq) return;
      clearTimeout(storyTimer);
      const ind = $("voice-indicator");
      if (ind) ind.hidden = true;
      if (modalPausedStory) return;
      if (shouldChain()) {
        storyTimer = setTimeout(finish, 360);
      }
    };
    voiceAudio.onerror = () => {
      if (seq !== playSeq) return;
      clearTimeout(storyTimer);
      const ind = $("voice-indicator");
      if (ind) ind.hidden = true;
      if (shouldChain()) {
        storyTimer = setTimeout(finish, fallbackMs);
      }
    };
    const p = voiceAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        if (seq === playSeq) {
          const ind = $("voice-indicator");
          if (ind) ind.hidden = false;
          // 播放中保底逾時（防止瀏覽器偶發未觸發 onended 導致卡死）
          if (shouldChain()) {
            const guardMs = Math.max(18000, fallbackMs + 10000);
            storyTimer = setTimeout(finish, guardMs);
          }
        }
      }).catch(() => {
        if (seq !== playSeq) return;
        const ind = $("voice-indicator");
        if (ind) ind.hidden = true;
        if (shouldChain()) {
          clearTimeout(storyTimer);
          storyTimer = setTimeout(finish, fallbackMs);
        }
      });
    }
  }

  /* =========================================================================
   * 2. 遊戲狀態與存檔系統（首輪紀錄與獨立重玩分離）
   * ========================================================================= */
  function createFreshState() {
    return {
      mode: "deduction", // 'deduction' | 'story'
      isReplay: false,
      hideAnswersOnReplay: true,
      currentStage: 0, // 0=序幕, 1..7=七關, 8=結局
      currentView: "view-cover",
      startedAt: Date.now(),
      ateNoodlesTwoBites: false,
      tookUmbrellaPhoto: false,
      s1: {
        bagView: "front",
        rotated: false,
        tool: "eye",
        foundStud: false,
        foundKnot: false,
        foundClasp: false,
        zipPos: 0,
        zipReachedMax: false,
        zipRecordDone: false,
        zipHistory: [],
        foundStar: false,
        questioned: false,
        linUnreliable: false,
        done: false,
      },
      s2: {
        slots: [null, null, null, null, null],
        selectedChip: null,
        checkedBadSlots: [],
        partADone: false,
        simRoute: "escalator",
        simSec: 0,
        testedRoutes: { escalator: false, stairs: false, elevator: false },
        conclusionDone: false,
        dateTapped: false,
        done: false,
      },
      s3: {
        phase: 0,
        seat: 0,
        showRays: true,
        marked1: false,
        marked2: false,
        askedXiaoyu: false,
        done: false,
      },
      s4: {
        tCar: 8,
        tRef: 8,
        tPlt: 20,
        pair1Done: false,
        pair2Done: false,
        vecMode: "v1",
        sawBento: false,
        judged: false,
        done: false,
      },
      s5: {
        partAStatus: "none", // 'none' | 'self' | 'wu_guided'
        turns: [],
        checkedLocker: false,
        rayPath: ["3,0"], // 起點固定左下鏡頭 (row=3, col=0)
        rayDone: false,
        replaySec: 1,
        lastReplaySec: 1,
        splitLayers: false,
        sawBoard7: false,
        sawFlyer9: false,
        checkedId: false,
        markedSrc: false,
        markedDst: false,
        partBStatus: "none", // 'none' | 'self'
        done: false,
      },
      s6: {
        clipDone: false,
        triedLeft: false,
        leftLog: [],
        zipPos: 0,
        zipMaxReached: 0,
        zipOutSeq: [],
        zipBackSeq: [],
        rightZipDone: false,
        rightPaperDone: false,
        rightCamDone: false,
        foleyDone: false,
        checkedEv: { shutter1: false, shutter2: false, seal: false, call: false },
        motivePicked: null,
        done: false,
      },
      s7: {
        guard: "警戒中", // 警戒中 | 動搖 | 拒答
        askedLocker: false,
        linMentionedUmbrella: false,
        askedWestSuit: false,
        linMentionedTissue: false,
        askedTissueUse: false,
        askedNoRain: false,
        hasContradiction: false,
        refusedDirectAccuse: false,
        presented: { refl: false, foley: false, bulge: false },
        disclosed: { hasDrawing: false, isDinosaur: false, sixLegs: false },
        linVolunteered: null, // null | 'drawing' | 'dinosaur' | 'six_legs'
        physical: { whiteToUmbrella: false, umbrellaBulge: false, paperCorner: false },
        log: [],
        done: false,
      },
      hintsUsed: {}, // { '1': [1,2], '5a': [1], '5b': [] } — 5A 與 5B 獨立！
      notes: [], // 只放已取得之無劇透跨關事實 key
      endingReached: null, // 1 | 2 | 3
    };
  }

  let state = createFreshState();

  function saveState() {
    if (state.isReplay || state.currentView === "view-cover") return; // 封面切換或獨立單關重玩不覆寫首輪主存檔
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function saveModePref(modeVal) {
    try { localStorage.setItem(MODE_KEY, modeVal); } catch (_) {}
  }

  function recordFirstRunEnding(endingNum) {
    try {
      const existing = JSON.parse(localStorage.getItem(FIRST_RUN_KEY) || "null");
      if (!existing) {
        localStorage.setItem(FIRST_RUN_KEY, JSON.stringify({
          ending: endingNum,
          mode: state.mode,
          finishedAt: new Date().toISOString(),
          elapsedSec: Math.round((Date.now() - state.startedAt) / 1000),
          s5PartAStatus: state.s5.partAStatus,
          s5PartBStatus: state.s5.partBStatus,
        }));
      }
    } catch (_) {}
  }

  function loadSavedState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  /* =========================================================================
   * 3. 跨關站務筆記庫（嚴格無劇透：第三關絕不提前寫出精確時刻與秒差！）
   * ========================================================================= */
  const NOTE_BANK = {
    pro_bag: {
      tag: "序幕",
      title: "M-1108 公事包與兩名認領人",
      body: "忠孝復興站大夜班，阿美於末班車第 3 節車廂拾獲 M-1108 公事包。林副理與陳小姐同時認領；林進詢問處前掛電話說「上次我算錯的，那六個人我自己去講」，深藍長傘束帶扣彈開後夾回腋下。",
    },
    pro_umbrella_photo: {
      tag: "序幕存證",
      title: "林副理深藍長傘初始外形照",
      body: "已拍下他進入詢問處時深藍長傘的外形：傘扣曾彈開，整體外觀尚屬修長，後續若傘面出現異樣硬凸可直接比對。",
    },
    s1_three_marks: {
      tag: "第一關",
      title: "公事包三項私人痕跡（支持陳熟悉包）",
      body: "① 底部替換件為亮色十字頭腳釘（發黑那顆是舊釘）；② 外袋拉鍊靠提把端有透明釣線結，遠端另有一處金屬補扣；③ 名牌套深處藏有女兒放的星星貼紙。此三項支持陳熟悉包，仍須正式核身，不直接證明林偷竊。",
    },
    s1_zip_record: {
      tag: "第一關聲紋",
      title: "空外袋拉鍊試拉紀錄",
      body: "經物主同意試拉空外袋拉鍊：拉開與拉回時經過線結與金屬補扣有兩處明顯阻力，來回觸感與聲序正好相反，已留存供後續比對。",
    },
    s1_lin_unreliable: {
      tag: "第一關初訊",
      title: "林副理附和錯誤數量（口供不可靠）",
      body: "故意詢問「換了兩顆腳釘」時，林副理順勢附和，證明他並不清楚包的真實維修狀況（僅記不可靠，不直接宣布偷竊）。",
    },
    s2_timeline: {
      tag: "第二關",
      title: "末班車時刻尺與昨天截圖破綻",
      body: "由忠孝復興 00:26 到站倒推各站發車：市政府 00:19 發車、國父紀念館 00:22 發車、忠孝敦化 00:24:30 發車。國父紀念館該入口 00:20:10 進站的三條通道皆趕不上 00:22:00 發車；林的截圖是昨天日期，今天實於市政府站聽見陳通話後改排第 3 車。",
    },
    s3_eyewitness: {
      tag: "第三關",
      title: "第 3 車廂目擊重建與阿哲證詞",
      body: "嬰兒車移到中央後，木把黃傘掉落，近排僅甲、丙、戊抬頭（乙低頭看手機、丁看另側車門）；甲、戊各被行李箱擋住，兩次碰包時僅座位丙（阿哲）視線全通且正看向事發區。阿哲當面證實林踢了兩次。",
    },
    s4_sync_hook: {
      tag: "第四關",
      title: "三鏡同步：停穩 11 秒後左鞋主動回勾",
      body: "車廂鏡、倒影鏡、月台鏡以木把黃傘與紅衣小孩對齊聯播：00:23:58 首次碰包可由煞車解釋；00:24:00 停穩、00:24:03 開門，00:24:11（停穩後 11 秒）林用左鞋主動回勾包帶。陳核身開包確認總價正本仍在，外袋單價明細失蹤，老吳已報警。",
    },
    s4_bento_seal: {
      tag: "第四關伏筆",
      title: "林副理便當紙袋：藍色封條含半月形污點",
      body: "第四關監視器角落拍到林膝旁的便當紙袋貼著藍色一次性封條，封條右緣有一處明顯的半月形污點。",
    },
    s5_route: {
      tag: "第五關前段",
      title: "站內路徑：於寄物櫃停留 15 秒",
      body: "林下車後路線為「東→南→東→東→南」（月台→書報攤→寄物櫃→休息區→超商→詢問處），於寄物櫃前停留 15 秒，開門紀錄全空。",
    },
    s5_reflection: {
      tag: "第五關後段",
      title: "雙重反射：白物由西裝移向深藍傘",
      body: "鏡頭經固定斜面飾板與半透玻璃同時拍到旅客傳單（直穿）與柱後林副理（反射）。第 7 秒展示背板滑下遮住傳單，林處白影仍在；第 9 秒旅客仍手持傳單。核對銀錶／傘柄／衣袖確認為林，第 4 秒自西裝取出白物、第 12 秒塞入深藍傘（尚未看清文件內容）。",
    },
    s6_foley_motive: {
      tag: "第六關",
      title: "擬音比對與冒領動機（封條未撕）",
      body: "00:24:30～00:26:03 錄音中 42 秒雙頓接單響、57 秒單響接雙頓，與空外袋 6 格拉鍊（第 1 格線結、第 4 格金屬補扣）雙向聲序相符；00:25:00 半月污點封條仍完好未撕。兩次快門（38 秒乘客自拍、53 秒林朝膝上白面）本身不辨內容；通話曝其只有單價、缺總數且擔憂六位師傅續約，冒領整包可取正本或拖延送件。",
    },
    s7_dino_secret: {
      tag: "第七關密訊",
      title: "陳小姐私下告知：單價明細背面有「六腳恐龍」",
      body: "失蹤的報價單價明細背面有女兒畫的一隻六腳恐龍（與名牌套星星為不同物件）。訊問時須留意保密，不可輕易自行說破「六腳」。",
    },
  };

  function addNote(key) {
    if (!NOTE_BANK[key]) return;
    if (!state.notes.includes(key)) {
      state.notes.push(key);
      renderNotebook();
      saveState();
    }
  }

  function renderNotebook() {
    $("nb-count").textContent = String(state.notes.length);
    const box = $("nb-list");
    if (!state.notes.length) {
      box.innerHTML = `<div class="nb-card"><p>尚未收錄調查筆記。開始值班並取得證據後，系統會自動整理於此。</p></div>`;
      return;
    }
    box.innerHTML = state.notes.map((k) => {
      const n = NOTE_BANK[k];
      return `<div class="nb-card"><div class="nb-card-head"><span class="nb-card-title">${n.title}</span><span class="nb-card-tag">${n.tag}</span></div><p>${n.body}</p></div>`;
    }).join("");
  }

  /* =========================================================================
   * 4. 視圖切換與進度條
   * ========================================================================= */
  const ALL_VIEWS = [
    "view-cover", "view-story", "view-prologue",
    "view-s1", "view-s2", "view-s3", "view-s4", "view-s5", "view-s6", "view-s7",
    "view-ending", "view-postcredits"
  ];

  function showView(viewId, stageNum = null, pillText = null) {
    ALL_VIEWS.forEach((v) => {
      const el = $(v);
      if (el) el.hidden = v !== viewId;
    });
    state.currentView = viewId;
    if (stageNum !== null) state.currentStage = stageNum;
    if (pillText) $("stage-pill").textContent = pillText;

    const showHintBtn = state.currentStage >= 1 && state.currentStage <= 7 && viewId.startsWith("view-s");
    $("btn-hint-top").hidden = !showHintBtn;
    $("progress-track").hidden = viewId === "view-cover";

    document.querySelectorAll("#progress-track .prog-seg").forEach((seg) => {
      const n = Number(seg.dataset.seg);
      seg.classList.toggle("done", state.currentStage > n);
      seg.classList.toggle("active", state.currentStage === n);
    });

    updateStoryModeBanners();
    window.scrollTo(0, 0);
    if (viewId !== "view-cover") saveState();
  }

  function setFeedback(id, text, cls = "") {
    const el = $(id);
    if (!el) return;
    el.hidden = false;
    el.textContent = text;
    el.classList.remove("ok", "warn", "info");
    if (cls) el.classList.add(cls);
  }

  function updateModeUI() {
    const isStory = state.mode === "story";
    const btnTop = $("btn-mode-top");
    btnTop.textContent = isStory ? "故事" : "推理";
    btnTop.classList.toggle("story-on", isStory);
    $("btn-pick-deduction").classList.toggle("active", !isStory);
    $("btn-pick-deduction").setAttribute("aria-pressed", String(!isStory));
    $("btn-pick-story").classList.toggle("active", isStory);
    $("btn-pick-story").setAttribute("aria-pressed", String(isStory));
    updateStoryModeBanners();
  }

  function updateMuteUI() {
    const btn = $("btn-mute");
    btn.textContent = muted ? "🔇" : "🔊";
    btn.setAttribute("aria-pressed", String(muted));
    btn.classList.toggle("muted-on", muted);
  }

  function updateStoryModeBanners() {
    const isStory = state.mode === "story";
    for (let i = 1; i <= 7; i++) {
      const bar = $(`s${i}-story-bar`);
      if (bar) bar.hidden = !isStory;
    }
  }

  /* =========================================================================
   * 5. 電影劇本播放器（支援自動順播、上一句回看、動態無聲閱讀時間）
   * ========================================================================= */
  let curScript = [];
  let curLineIdx = 0;
  let scriptEndBtnText = "繼續 →";
  let scriptOnDone = null;

  function playStoryScript(lines, endText, onDone, stageNum = null, pillText = null) {
    stopVoice();
    curScript = lines;
    curLineIdx = 0;
    scriptEndBtnText = endText;
    scriptOnDone = onDone;
    showView("view-story", stageNum, pillText);
    renderStoryLine();
  }

  function renderStoryLine() {
    const line = curScript[curLineIdx];
    if (!line) {
      stopVoice();
      if (scriptOnDone) scriptOnDone();
      return;
    }
    playSeq += 1;
    $("story-img").src = line.img || "station.jpg";
    const frame = $("story-frame");
    frame.classList.remove("mood-cctv", "mood-warm");
    if (line.mood) frame.classList.add(line.mood);
    $("story-time").textContent = line.time || "深夜";
    $("story-loc").textContent = line.loc || "忠孝復興站";
    const sp = $("story-speaker");
    sp.textContent = line.speaker;
    sp.className = "speaker-tag " + (line.roleClass || "speaker-pa");
    $("story-counter").textContent = `${curLineIdx + 1} / ${curScript.length}`;
    $("story-text").textContent = line.text;
    const isLast = curLineIdx === curScript.length - 1;
    $("btn-story-prev").hidden = curLineIdx === 0;
    $("btn-story-next").textContent = isLast ? scriptEndBtnText : "下一句 →";

    // 無語音或靜音時依字數動態給足閱讀時間（至少 3.8 秒 + 每字 0.19 秒）
    const readMs = Math.max(4000, 3800 + (line.text || "").length * 190);
    curStoryReadMs = readMs;
    playVoiceKey(line.voice || "", () => {
      if (!isLast) {
        curLineIdx += 1;
        renderStoryLine();
      }
    }, readMs, true);
  }

  function scheduleStoryAutoAdvance(ms) {
    clearTimeout(storyTimer);
    if (state.currentView !== "view-story" || !autoAdvance) return;
    if (curLineIdx >= curScript.length - 1) return;
    const seq = playSeq;
    storyTimer = setTimeout(() => {
      if (seq !== playSeq || state.currentView !== "view-story" || !autoAdvance) return;
      curLineIdx += 1;
      renderStoryLine();
    }, ms);
  }

  function pauseStoryForModal() {
    if (state.currentView === "view-story") {
      clearTimeout(storyTimer);
      try { if (!voiceAudio.paused) voiceAudio.pause(); } catch (_) {}
      const ind = $("voice-indicator");
      if (ind) ind.hidden = true;
      modalPausedStory = true;
    }
  }

  function resumeStoryIfNoModal() {
    if (!modalPausedStory) return;
    const anyOpen = ["nb-modal", "hint-modal", "chapter-modal", "review-modal"].some((id) => !$(id).hidden);
    if (anyOpen) return;
    modalPausedStory = false;
    if (state.currentView === "view-story" && autoAdvance) {
      scheduleStoryAutoAdvance(curStoryReadMs);
    }
  }

  $("btn-story-prev").onclick = () => {
    playSfx("click");
    if (curLineIdx > 0) {
      stopVoice();
      curLineIdx -= 1;
      renderStoryLine();
    }
  };
  $("btn-story-next").onclick = () => {
    playSfx("click");
    stopVoice();
    if (curLineIdx < curScript.length - 1) {
      curLineIdx += 1;
      renderStoryLine();
    } else if (scriptOnDone) {
      scriptOnDone();
    }
  };
  $("btn-auto-toggle").onclick = () => {
    playSfx("click");
    autoAdvance = !autoAdvance;
    $("btn-auto-toggle").textContent = autoAdvance ? "自動換句：開" : "自動換句：關";
    $("btn-auto-toggle").setAttribute("aria-pressed", String(autoAdvance));
    if (!autoAdvance) {
      clearTimeout(storyTimer);
    } else if (state.currentView === "view-story" && (voiceAudio.paused || muted)) {
      scheduleStoryAutoAdvance(2200);
    }
  };

  /* =========================================================================
   * 6. 四級直達協助系統（不扣分、不鎖結局；第五關前／後段獨立起算！）
   * ========================================================================= */
  function getActiveHintKey() {
    if (state.currentStage === 5) {
      return (!$("s5-part-b").hidden) ? "5b" : "5a";
    }
    return String(state.currentStage);
  }

  function buildHintContent(key, level) {
    // 嚴格遵守修正一：第三關任何等級提示絕不透露碰包時刻或停穩秒差！
    const H = {
      "1": [
        "【方向】兩人分開填單都知道品牌、露出的筆，提把左右也看觀看角度。請把注意力放在「只有真失主才知道的私人痕跡」。",
        "【關鍵點】切換到「翻到底部」用放大鏡比較四顆腳釘（發黑的是舊釘，亮色十字頭才是替換件）；切到「外袋側緣」用側光燈找靠提把端的透明線結；「拉開名牌套」用小鏡照裡面。",
        "【部分示範】① 底部＋🔍放大鏡 → 點亮色十字頭腳釘；② 外袋側緣＋🔦側光燈 → 點透明釣線結並試拉空外袋拉鍊（0→6→0）。",
        "【完整示範與推理理由】三證分別是「亮色十字頭替換腳釘」、「外袋側光透明釣線結（附試拉紀錄）」與「名牌套內女兒放的星星貼紙」。三證能支持陳小姐熟悉這只包，但還須正式核身、不能直接宣布林偷竊。初訊時可故意說錯數量（問換了兩顆？）測試林是否附和。",
      ],
      "2": [
        "【方向】不用自己心算！先從終點忠孝復興 00:26:00 往回排好 5 段行車與停靠片段，再去看國父紀念館站三條通道能不能趕上發車。",
        "【關鍵點】站間依序為「市政府→國父 150 秒」「國父停靠 30 秒」「國父→敦化 120 秒」「敦化停靠 30 秒」「敦化→復興 90 秒」。接著注意國父紀念館該入口的電扶梯封閉、樓梯隔門 00:20:00～00:22:20 關閉、電梯下一班 00:22:15 才到月台。",
        "【部分示範】時間尺排好會自動算出國父紀念館 00:22:00 發車。以樓梯為例，林 00:20:10 進站時隔門正關閉到 00:22:20，根本下不去月台。",
        "【完整示範與推理理由】排齊五段後算出市政府 00:19 發車、國父 00:22 發車；電扶梯封閉、樓梯 00:22:20 才開、電梯 00:22:15 才到，三條路最快都錯過 00:22:00。嚴謹結論只能是「這筆紀錄不能支持他從這個入口搭上這班車」，再點手機日期發現是昨天截圖、調出今天市政府候車影像。",
      ],
      "3": [
        "【方向】先坐進每位乘客的座位看第一人稱畫面，不要只看俯視圖猜誰離得近。",
        "【關鍵點】觀察「嬰兒車移到中央」與「木把黃傘掉落」的先後順序：誰真的抬頭看向事發區？誰一直低頭看手機或看向另一側車門？兩只行李箱又擋住了誰？",
        "【部分示範】把滑桿停在「第一次碰包」，切到座位丙：嬰兒車移到中央後，丙看向鞋與包的兩條視線剛好都沒被箱子或推車擋住，且黃傘落下後丙正抬頭看向事發區。",
        "【完整示範與推理理由】甲、戊雖然抬頭，但各被一只行李箱擋住鞋或包；乙持續低頭看手機，丁持續看向另側車門。只有在「第一次碰包」與「第二次碰包」兩個階段，座位丙（阿哲）視線全通且正看向事發區。看到的機會不等於真的看過，所以必須聯繫阿哲當面求證。",
      ],
      "4": [
        "【方向】不要相信三個鏡頭各自的表定秒數，也不要心算！找三支影像裡「同一個實物事件」把畫面對齊即可。",
        "【關鍵點】車廂鏡有兩把黃傘，要認「木把」且隨後有阿哲抬頭同框的那把（不是黑把）；月台與倒影鏡有兩位紅衣路人，要認「小孩」的身高（不是成人）。",
        "【部分示範】先把車廂鏡調到 18 秒（木把黃傘落地）、倒影鏡調到 11 秒（木把黃傘落地）按下第一個標記，系統就會自動連動兩鏡。",
        "【完整示範與推理理由】車廂 18 秒對倒影 11 秒（木把黃傘），倒影 28 秒對月台 34 秒（紅衣小孩），系統自動聯播顯示共同時刻：第一次碰包在 00:23:58（可由煞車解釋），但第二次碰包在 00:24:11（列車已停穩 11 秒）且是左鞋主動回勾包帶，與林說的煞車／右腳麻直接矛盾。",
      ],
      "5a": [
        "【方向】起點在左上「月台」、終點在右下「詢問處」，總共只走 5 步，先確認首步一定向東。",
        "【關鍵點】全程轉彎 3 次，且「第 3 與第 4 段同方向直行」。若從月台先東走兩格到電梯再南轉，中段就會變成先南再東，不符合三四段同向直行。",
        "【部分示範】前兩個轉彎放在「書報攤」（向南轉）與「寄物櫃」（向東轉），第二段結束正好停在寄物櫃 15 秒。",
        "【完整示範與推理理由】正解路線為「東→南→東→東→南」：月台→書報攤（轉南）→寄物櫃（停 15 秒，轉東）→休息區→超商（轉南）→詢問處。共 5 段、3 次轉彎、第 3 與第 4 段同向東，完全吻合感測紀錄。",
      ],
      "5b": [
        "【方向】固定鏡面不能移動！從左下鏡頭沿直線往東走，遇到第一個斜角固定反光面會轉折，先追人再追紙。",
        "【關鍵點】鏡頭朝東遇「斜面不鏽鋼飾板（／）」轉北，打到「半透展示玻璃（＼）」分成兩路：直穿向北看拿傳單的旅客，反射向西看柱後的林副理。第 7 秒展示背板滑下會擋住旅客。",
        "【部分示範】光路先點左下鏡頭→斜面不鏽鋼飾板→半透展示玻璃，再分別連向北邊旅客與西邊林副理。",
        "【完整示範與推理理由】第 7 秒背板滑下遮住旅客傳單，林處白影仍在；第 9 秒旅客從另側露出且仍拿傳單，排除傳單干擾。以銀錶、傘柄、衣袖確認柱後人物是林副理，拉回第 4 秒圈西裝取出、第 12 秒圈塞入深藍傘。此時只證實白物移動，尚未看到文件內容。",
      ],
      "6": [
        "【方向】先照站內廣播選對「忠孝敦化離站到忠孝復興開門」那段（避開上一站黃傘干擾），再到左桌幫林重演一遍。",
        "【關鍵點】掰筷子與快門只能對上單次短音，卻無法重現 00:24:42「雙頓→單響」與 00:24:57「單響→雙頓」這種去回程相反的聲序！去右桌把空外袋拉鍊拉過第 4 格再拉回看看。",
        "【部分示範】右桌把拉頭從 0 拉到 5 或 6（經第 1 格透明線結雙頓、第 4 格金屬補扣單響），再拉回 0（單響、雙頓），並到步驟 3 檢查 00:25:00 帶有半月污點的藍色封條仍完好未撕。",
        "【完整示範與推理理由】空外袋去回程聲序與錄音相符，且 00:25:00 半月污點封條從未撕開，直接打臉林撕便當袋說法；但快門聲本身不能單獨辨識內容，也不能宣稱聲音唯一鑑定包或照片已傳出。通話證實他只有單價、缺總價且擔心六位師傅續約，冒領整包可取正本或拖延送件。",
      ],
      "7": [
        "【方向】別急著一次指控！先聽林副理說了什麼，用前幾關的可核對矛盾讓他開口修正，或直接比對深藍傘的三項實物線索。",
        "【關鍵點】重溫第一關故意說錯腳釘數量的技巧：先問寄物櫃停留→出示第五關反射片段讓他改口說「衛生紙」→比對傘形變化製造矛盾；或先不暴露「六腳」，用空白／長頸鹿／四腳恐龍測試他會不會自己補出未公開細節。",
        "【部分示範】策略一（誘問）：先建立一個矛盾讓林動搖，再到「故意說錯」選「空白」「長頸鹿」或「四腳恐龍」（不要說出六腳！）。策略二（物證直達）：在「檢視傘證」完成比對傘面硬凸與檢查傘摺露白紙角，湊齊 3/3 物證線索。",
        buildStage7DynamicL4(),
      ],
    };
    return (H[key] && H[key][level - 1]) || "目前無可用提示。";
  }

  function buildStage7DynamicL4() {
    const s7 = state.s7;
    const parts = ["【完整示範與推理理由（依你目前盤面動態調整）】"];
    if (!s7.disclosed.sixLegs) {
      parts.push("① 保密路線仍成立：先在「追問」問寄物櫃停留並於「出示證物」出示第五關反射片段讓林動搖，再到「故意說錯」選擇「四腳恐龍」（或尚未公開的「空白／長頸鹿」），即可誘出林自行補出未公開的細節。");
    } else {
      parts.push("① 你已公開提過「六腳」，因此六腳不再算林的獨知；但完全不影響破案，可直接走下方物證路線！");
    }
    parts.push("② 物證直達路線（不依賴口供）：切換到「☂️ 檢視傘證」，依序核對「白物移向傘（第五關）」、「傘面硬凸與束帶彈開（比對第一幕影像）」及「傘摺露白紙角」三項實物線索。");
    parts.push("③ 集齊三項實物線索後，點擊下方「📋 整理報告並提交警方交接」確認未查事項，即可請警方詢問並由當事人自願開傘找回單價明細（結局三）。");
    return parts.join("\n");
  }

  let activeHintKey = "1";
  function openHintModal(stageOverride = null) {
    activeHintKey = stageOverride || getActiveHintKey();
    const labelMap = {
      "1": "第一關四級協助（不扣分・不封鎖結局）",
      "2": "第二關四級協助（不扣分・不封鎖結局）",
      "3": "第三關四級協助（不扣分・不封鎖結局）",
      "4": "第四關四級協助（不扣分・不封鎖結局）",
      "5a": "第五關前半段（路線）獨立四級協助",
      "5b": "第五關後半段（鏡面）獨立四級協助",
      "6": "第六關四級協助（不扣分・不封鎖結局）",
      "7": "第七關四級協助（不扣分・不封鎖結局）",
    };
    $("hint-stage-label").textContent = labelMap[activeHintKey] || "四級協助";
    $("hint-body").textContent = "請直接點選上方第 1～4 級任一等級查看，不扣分也不會封鎖任何結局。";
    $("btn-hint-run-demo").hidden = true;
    document.querySelectorAll("#hint-level-btns .pill-btn").forEach((b) => b.classList.remove("active"));
    pauseStoryForModal();
    $("hint-modal").hidden = false;
  }

  document.querySelectorAll("#hint-level-btns .pill-btn").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      const lv = Number(btn.dataset.hlevel);
      document.querySelectorAll("#hint-level-btns .pill-btn").forEach((b) => b.classList.toggle("active", b === btn));
      if (!state.hintsUsed[activeHintKey]) state.hintsUsed[activeHintKey] = [];
      if (!state.hintsUsed[activeHintKey].includes(lv)) state.hintsUsed[activeHintKey].push(lv);
      $("hint-body").textContent = buildHintContent(activeHintKey, lv);
      $("btn-hint-run-demo").hidden = lv !== 4;
      saveState();
    };
  });

  $("btn-hint-run-demo").onclick = () => {
    playSfx("ok");
    closeModal("hint-modal");
    runStageDemo(activeHintKey, false);
  };

  function runStageDemo(key, isStoryMode) {
    if (key === "1") demoStage1();
    else if (key === "2") demoStage2();
    else if (key === "3") demoStage3();
    else if (key === "4") demoStage4();
    else if (key === "5a") runWuGuideStage5A(false);
    else if (key === "5b") demoStage5B();
    else if (key === "5full") { runWuGuideStage5A(true); }
    else if (key === "6") demoStage6();
    else if (key === "7") demoStage7();
  }

  /* =========================================================================
   * 7. 序幕・今天不要有事
   * ========================================================================= */
  const SCRIPT_PROLOGUE_OPEN = [
    {
      img: "art_prologue_noodle.jpg", time: "00:32", loc: "忠孝復興站 · 詢問處大夜班",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "不錯嘛，今天值大夜到現在半個人都沒掉東西，泡麵總算能安穩吃一口。",
    },
    {
      img: "platform_cctv.jpg", time: "00:32", loc: "對講機 · 末班車月台", mood: "mood-cctv",
      speaker: "巡車人員阿美", roleClass: "speaker-pa", voice: "p0_amei_01",
      text: "詢問處收到嗎？剛在板南線末班車第三節車廂撿到一只公事包，編號 M 一一零八，我馬上送過去登記。",
    },
  ];

  const SCRIPT_PROLOGUE_CONFRONT = [
    {
      img: "booth_confront.jpg", time: "00:33", loc: "詢問處窗外 · 電話剛掛斷",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "上次我算錯的，那六個人我自己去講。好，先這樣。",
    },
    {
      img: "booth_confront.jpg", time: "00:33", loc: "詢問處窗口",
      speaker: "陳小姐", roleClass: "speaker-ch", voice: "p0_ch_01",
      text: "站務員！剛才撿到的 M 一一零八公事包是我的，麻煩立刻還給我！",
    },
    {
      img: "booth_confront.jpg", time: "00:33", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "小姐你別亂認，那只包是我剛剛下車漏拿的，我趕時間，請立刻交給我！",
    },
  ];

  function startPrologue() {
    addNote("pro_bag");
    playStoryScript(SCRIPT_PROLOGUE_OPEN, "回到詢問處檯面 →", () => {
      showView("view-prologue", 0, "序幕 · 今天不要有事");
      $("pro-kicker").textContent = "凌晨 00:32 · 忠孝復興站詢問處";
      $("pro-scene-img").src = "art_prologue_noodle.jpg";
      $("pro-badge-timer").textContent = "⏱️ 泡麵計時 03:00";
      $("pro-step-noodle").hidden = false;
      $("pro-step-umbrella").hidden = true;
      $("pro-feedback").hidden = true;
    }, 0, "序幕 · 今天不要有事");
  }

  $("btn-pro-eat").onclick = () => {
    playSfx("ok");
    state.ateNoodlesTwoBites = true;
    saveState();
    playStoryScript(SCRIPT_PROLOGUE_CONFRONT, "注意窗外林副理的傘 →", showPrologueUmbrellaStep, 0, "序幕 · 兩人爭包");
  };
  $("btn-pro-leave").onclick = () => {
    playSfx("click");
    state.ateNoodlesTwoBites = false;
    saveState();
    playStoryScript(SCRIPT_PROLOGUE_CONFRONT, "注意窗外林副理的傘 →", showPrologueUmbrellaStep, 0, "序幕 · 兩人爭包");
  };

  function showPrologueUmbrellaStep() {
    playSfx("snap");
    setTimeout(() => playSfx("alarm"), 320);
    showView("view-prologue", 0, "序幕 · 泡麵好了");
    $("pro-kicker").textContent = "凌晨 00:33 · 詢問處窗口外";
    $("pro-scene-img").src = "booth_confront.jpg";
    $("pro-badge-timer").textContent = "⏰ 00:00 泡麵好了";
    $("pro-step-noodle").hidden = true;
    $("pro-step-umbrella").hidden = false;
    $("btn-pro-photo").disabled = state.tookUmbrellaPhoto;
    if (state.tookUmbrellaPhoto) {
      setFeedback("pro-feedback", "✓ 已存下林副理深藍長傘的初始外形照（後續可直接調閱比對）。", "ok");
    } else {
      $("pro-feedback").hidden = true;
    }
  }

  $("btn-pro-photo").onclick = () => {
    playSfx("shutter");
    state.tookUmbrellaPhoto = true;
    addNote("pro_umbrella_photo");
    $("btn-pro-photo").disabled = true;
    setFeedback("pro-feedback", "📸 咔嚓！已存下林副理腋下深藍長傘的初始外形照（沒拍到後續也能回查站內現場影像）。", "ok");
    saveState();
  };

  $("btn-pro-enter-s1").onclick = () => {
    playSfx("click");
    enterStage1(true);
  };

  /* =========================================================================
   * 8. 第一關・你說是你的，證明給我看（工具鑑別＋空外袋試拉＋初訊誘問）
   * ========================================================================= */
  const SCRIPT_S1_OPEN = [
    {
      img: "station.jpg", time: "00:34", loc: "詢問處窗口",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "兩位先冷靜，請分開填寫認領單，把這只包只有本人知道的私人痕跡寫下來，我當場用工具核對。",
    },
    {
      img: "chief_wu.jpg", time: "00:34", loc: "詢問處內側",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "兩邊都知道品牌跟露出的筆，提把左右也會看角度變。先翻到底部、照側光、查名牌套，專找私人痕跡。",
    },
    {
      img: "booth_confront.jpg", time: "00:35", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "這只包我天天提，原廠拉鍊、底部腳釘從來沒修過，根本不用查那麼細。",
    },
  ];

  const SCRIPT_S1_CLOSE = [
    {
      img: "briefcase_lock.jpg", time: "00:38", loc: "詢問處窗口", mood: "mood-warm",
      speaker: "陳小姐", roleClass: "speaker-ch", voice: "s1_ch_01",
      text: "那顆星星是我女兒塞進名牌套的，她說媽媽每天上班也要帶顆星星。",
    },
    {
      img: "booth_confront.jpg", time: "00:39", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "維修都是助理在管，我哪記得換了幾顆釘。這是我零點二十分十秒在國父紀念館站進站的紀錄截圖，總行了吧？",
    },
    {
      img: "chief_wu.jpg", time: "00:39", loc: "詢問處內側",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "三項痕跡都支持陳小姐熟悉這只包，但還得正式核身。至於他那張進站截圖，我們先對時刻表跟通道限制。",
    },
  ];

  function enterStage1(withIntro) {
    const go = () => {
      showView("view-s1", 1, "第一關 · 物件鑑別");
      renderS1();
    };
    if (withIntro && !state.s1.done) {
      playStoryScript(SCRIPT_S1_OPEN, "開始用工具鑑別 M-1108 →", go, 1, "第一關 · 物件鑑別");
    } else {
      go();
    }
  }

  // 口供頁籤
  const S1_CLAIMS = {
    both: "兩人分開填單，都知道<strong>深褐皮革品牌</strong>與外袋露出的<strong>藍桿原子筆</strong>；提把在左或右會隨觀看方向改變，不具鑑別力。請改查只有真失主才熟悉的私人痕跡。",
    lin: "<strong>林副理口供：</strong>「原廠拉鍊沒動過、底部腳釘從來沒修過，裡面都是我的商務文件。」",
    ch: "<strong>陳小姐口供：</strong>「底部自己換過<strong>一顆腳釘</strong>、外袋拉鍊靠提把那端用<strong>透明釣線</strong>補縫過、名牌套夾層裡藏著女兒放的<strong>星星貼紙</strong>。」",
  };
  [["s1-tab-both", "both"], ["s1-tab-lin", "lin"], ["s1-tab-ch", "ch"]].forEach(([id, k]) => {
    $(id).onclick = () => {
      playSfx("click");
      ["s1-tab-both", "s1-tab-lin", "s1-tab-ch"].forEach((tid) => {
        const el = $(tid);
        el.classList.toggle("active", tid === id);
        el.setAttribute("aria-selected", String(tid === id));
      });
      $("s1-claim-box").innerHTML = S1_CLAIMS[k];
    };
  });

  document.querySelectorAll("#s1-view-group .pill-btn[data-bagview]").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      state.s1.bagView = btn.dataset.bagview;
      renderS1();
    };
  });
  $("btn-s1-rotate").onclick = () => {
    playSfx("click");
    state.s1.bagView = "front";
    state.s1.rotated = !state.s1.rotated;
    setFeedback("s1-feedback", "你將公事包轉向 180 度：提把與露出的原子筆左右立刻對調，果然會隨觀看方向改變，不能當作獨知證據。", "info");
    renderS1();
  };
  document.querySelectorAll("#s1-tool-group .pill-btn[data-tool]").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      state.s1.tool = btn.dataset.tool;
      renderS1();
    };
  });

  function renderS1() {
    const s1 = state.s1;
    document.querySelectorAll("#s1-view-group .pill-btn[data-bagview]").forEach((b) => {
      b.classList.toggle("active", b.dataset.bagview === s1.bagView);
    });
    document.querySelectorAll("#s1-tool-group .pill-btn[data-tool]").forEach((b) => {
      b.classList.toggle("active", b.dataset.tool === s1.tool);
    });
    drawS1Canvas();
    renderS1Actions();
    if ($("btn-s1-rotate") && $("btn-s1-rotate").parentElement) {
      $("btn-s1-rotate").parentElement.hidden = s1.bagView !== "front";
    }

    const zPos = Number(s1.zipPos || 0);
    $("s1-zip-box").hidden = !s1.foundKnot;
    $("s1-zip-slider").value = String(zPos);
    $("s1-zip-readout").textContent = `${zPos} / 6（${zPos === 0 ? "關閉" : (zPos === 6 ? "全開" : "拉動中")}）`;
    $("s1-zip-trace").textContent = s1.zipHistory.length ? "試拉紀錄：" + s1.zipHistory.slice(-6).join(" → ") : "尚未試拉";

    $("s1-chk-stud").textContent = s1.foundStud ? "✓ 底部十字頭替換腳釘" : "☐ 私人痕跡 1（未核對）";
    $("s1-chk-stud").classList.toggle("done", s1.foundStud);
    $("s1-chk-zip").textContent = (s1.foundKnot && s1.zipRecordDone) ? "✓ 外袋透明線結＋試拉" : "☐ 私人痕跡 2（未核對）";
    $("s1-chk-zip").classList.toggle("done", s1.foundKnot && s1.zipRecordDone);
    $("s1-chk-star").textContent = s1.foundStar ? "✓ 名牌套星星貼紙" : "☐ 私人痕跡 3（未核對）";
    $("s1-chk-star").classList.toggle("done", s1.foundStar);

    const allThree = s1.foundStud && s1.foundKnot && s1.zipRecordDone && s1.foundStar;
    if (allThree) {
      addNote("s1_three_marks");
      $("s1-question-card").hidden = false;
    } else {
      $("s1-question-card").hidden = true;
    }
    $("btn-s1-finish").hidden = !s1.questioned;
  }

  function drawS1Canvas() {
    const cv = $("s1-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const s1 = state.s1;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0b111c";
    ctx.fillRect(0, 0, W, H);

    // 先鋪入真實 M-1108 公事包實景劇照作為寫實底圖，再疊加光影與工具檢視
    const bagImg = PHOTO_CACHE["briefcase_lock.jpg"];
    if (bagImg && bagImg.complete && bagImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = s1.bagView === "front" ? 0.55 : 0.28;
      if (s1.bagView === "front" && s1.rotated) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.drawImage(bagImg, 0, 0, W, H);
      ctx.restore();
    }
    // 柔和桌面光照
    const grd = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 340);
    grd.addColorStop(0, s1.tool === "light" ? "rgba(245,196,81,0.24)" : "rgba(11,17,28,0.25)");
    grd.addColorStop(1, "rgba(7,11,18,0.88)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (s1.bagView === "front") {
      // 正面公事包（轉向時左右鏡射）
      if (s1.rotated) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.fillStyle = "#352118";
      ctx.strokeStyle = "#7c5640";
      ctx.lineWidth = 3;
      roundRect(ctx, 130, 88, 420, 230, 22);
      ctx.fill(); ctx.stroke();
      // 提把
      ctx.strokeStyle = "#5c3d2e";
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(340, 88, 52, Math.PI, 0); ctx.stroke();
      // 外袋與露出的原子筆
      ctx.fillStyle = "#24150f";
      roundRect(ctx, 165, 130, 350, 125, 10);
      ctx.fill();
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(180, 146); ctx.lineTo(500, 146); ctx.stroke();
      ctx.setLineDash([]);
      // 原子筆
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(465, 146); ctx.lineTo(486, 106); ctx.stroke();
      // 名牌套
      ctx.fillStyle = "#472d20"; ctx.strokeStyle = "#8c654d"; ctx.lineWidth = 2;
      roundRect(ctx, 178, 92, 36, 56, 6); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 16px sans-serif";
      ctx.fillText(s1.rotated ? "視角：正面（已轉向 180° — 筆與名牌套左右對調）" : "視角：正面（品牌深褐皮・露出藍桿原子筆）", 24, 34);
    } else if (s1.bagView === "bottom") {
      // 底部四顆腳釘（調整垂直位置，讓 C/D 標籤完整落在皮革框內）
      ctx.fillStyle = "#2b1a12"; ctx.strokeStyle = "#7c5640"; ctx.lineWidth = 3;
      roundRect(ctx, 84, 86, 512, 242, 20); ctx.fill(); ctx.stroke();
      const studs = [
        { x: 168, y: 136, label: "A 舊釘（發黑氧化）", kind: "dark" },
        { x: 512, y: 136, label: "B 原廠平頭釘", kind: "orig" },
        { x: 168, y: 242, label: "C 原廠平頭釘", kind: "orig" },
        { x: 512, y: 242, label: "D 亮色十字頭釘", kind: "cross" },
      ];
      studs.forEach((st) => {
        ctx.beginPath();
        ctx.arc(st.x, st.y, s1.tool === "loupe" ? 25 : 16, 0, Math.PI * 2);
        ctx.fillStyle = st.kind === "dark" ? "#3b342f" : (st.kind === "cross" ? "#e2e8f0" : "#94a3b8");
        ctx.fill();
        ctx.strokeStyle = "#475569"; ctx.lineWidth = 2; ctx.stroke();
        if (s1.tool === "loupe") {
          if (st.kind === "cross") {
            ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(st.x - 11, st.y); ctx.lineTo(st.x + 11, st.y);
            ctx.moveTo(st.x, st.y - 11); ctx.lineTo(st.x, st.y + 11); ctx.stroke();
          } else if (st.kind === "dark") {
            ctx.fillStyle = "#1c1917";
            ctx.beginPath(); ctx.arc(st.x, st.y, 12, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.fillStyle = "#e2e8f0"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(s1.tool === "loupe" ? st.label : st.label.slice(0, 1) + " 腳釘", st.x, st.y + 42);
      });
      ctx.textAlign = "left";
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 16px sans-serif";
      ctx.fillText(s1.tool === "loupe" ? "🔍 放大鏡已啟用：比較四顆腳釘（可直接點釘頭檢驗）" : "視角：底部四顆腳釘（建議切換 🔍 放大鏡）", 24, 34);
    } else if (s1.bagView === "side") {
      // 外袋拉鍊側緣（含 0..6 格標尺與即時連動拉頭）
      ctx.fillStyle = "#241610"; ctx.strokeStyle = "#6b4a36"; ctx.lineWidth = 3;
      roundRect(ctx, 56, 98, 568, 212, 16); ctx.fill(); ctx.stroke();
      const x0 = 100, x6 = 580, zy = 198, stepW = (x6 - x0) / 6;
      ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 8; ctx.setLineDash([12, 7]);
      ctx.beginPath(); ctx.moveTo(x0, zy); ctx.lineTo(x6, zy); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i <= 6; i++) {
        const gx = x0 + i * stepW;
        ctx.fillStyle = "#64748b";
        ctx.beginPath(); ctx.arc(gx, zy, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(String(i), gx, zy + 30);
      }
      ctx.textAlign = "left";
      if (s1.tool === "light") {
        // 側光束
        ctx.fillStyle = "rgba(253,230,138,0.16)";
        ctx.beginPath(); ctx.moveTo(40, 86); ctx.lineTo(630, 165); ctx.lineTo(630, 235); ctx.lineTo(40, 210); ctx.closePath(); ctx.fill();
        // 靠提把端透明釣線結（第 1 格）
        ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x0 + stepW * 1, zy, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#bae6fd"; ctx.font = "bold 14px sans-serif";
        ctx.fillText("✨ 第 1 格：透明釣線結", 84, 152);
        // 遠端金屬補扣（第 4 格，伏筆）
        ctx.fillStyle = "#f5c451"; ctx.fillRect(x0 + stepW * 4 - 10, zy - 14, 20, 28);
        ctx.fillStyle = "#fde68a";
        ctx.fillText("✨ 第 4 格：金屬補扣", 356, 152);
      } else {
        ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 14px sans-serif";
        ctx.fillText("一般光線下看不出透明修補線……建議切換 🔦 側光燈斜照。", 118, 274);
      }
      // 即時拉鍊頭
      const hx = x0 + Number(s1.zipPos || 0) * stepW;
      ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#f5c451"; ctx.lineWidth = 3;
      roundRect(ctx, hx - 11, zy - 15, 22, 30, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 16px sans-serif";
      ctx.fillText(s1.tool === "light" ? "🔦 側光斜照中：拉鍊齒縫出現反光細節！" : "視角：外袋拉鍊側緣", 24, 34);
    } else if (s1.bagView === "tag") {
      // 拉開名牌套（夾層深處需用小鏡反光看星星）
      ctx.fillStyle = "#3a241a"; ctx.strokeStyle = "#8c654d"; ctx.lineWidth = 3;
      roundRect(ctx, 200, 75, 280, 260, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#0b111c"; roundRect(ctx, 238, 120, 204, 170, 10); ctx.fill();
      if (s1.tool === "mirror") {
        // 小鏡伸入夾層底端照出金色星星貼紙
        ctx.fillStyle = "rgba(186,230,253,0.22)";
        ctx.beginPath(); ctx.ellipse(340, 225, 62, 46, -0.15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#7dd3fc"; ctx.lineWidth = 3; ctx.stroke();
        drawStar(ctx, 340, 225, 5, 24, 11, "#f5c451");
        ctx.fillStyle = "#fde68a"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("⭐ 夾層深處反光照出：星星貼紙！", 340, 316);
        ctx.textAlign = "left";
      } else {
        ctx.fillStyle = "#94a3b8"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("名牌套開口狹窄且內層很深，直接看是一片黑。", 340, 210);
        ctx.fillText("試著用 🪞 小鏡 伸入反光查看。", 340, 236);
        ctx.textAlign = "left";
      }
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 16px sans-serif";
      ctx.fillText(s1.tool === "mirror" ? "🪞 小鏡反光中：名牌套夾層最底端清楚可見！" : "視角：拉開皮革名牌套", 24, 34);
    }
    ctx.restore();
  }

  function renderS1Actions() {
    const s1 = state.s1;
    const row = $("s1-inspect-actions");
    row.innerHTML = "";
    const addBtn = (text, fn, ok = false) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-dark btn-sm" + (ok ? " btn-choice-ok" : "");
      b.textContent = text;
      b.onclick = fn;
      row.appendChild(b);
    };

    if (s1.tool === "ruler") {
      addBtn("📏 量測包體尺寸（寬 41 cm × 高 29 cm）", () => {
        playSfx("click");
        setFeedback("s1-feedback", "尺量出這是該品牌標準商務尺寸，兩人先前都說得出品牌與外型，尺寸本身無法區分真失主。", "info");
      });
    }

    if (s1.bagView === "front") {
      addBtn("檢視外袋露出的原子筆", () => {
        playSfx("click");
        setFeedback("s1-feedback", "露在袋口的藍桿原子筆肉眼就看得到，兩人認領單上都寫了，不具鑑別力。試著切換包體其他面並搭配工具檢查。", "info");
      });
    } else if (s1.bagView === "bottom") {
      if (s1.tool !== "loupe") {
        addBtn("直接以肉眼摸四顆腳釘", () => {
          playSfx("warn");
          setFeedback("s1-feedback", "肉眼看四顆金屬釘大小相近，有一顆顏色較暗但分不清是氧化舊釘還是替換件。請改用 🔍 放大鏡仔細比較釘頭！", "warn");
        });
      } else {
        addBtn("判定 A 腳釘（發黑）是替換件", () => {
          playSfx("warn");
          setFeedback("s1-feedback", "再細看釘頭！A 腳釘是長期磨損氧化發黑的舊釘，不是新換上去的替換件。", "warn");
        });
        addBtn(s1.foundStud ? "✓ 已核對：D 腳釘（亮色十字頭）是替換件" : "判定 D 腳釘（亮色十字頭）是替換件", () => {
          playSfx("ok");
          s1.foundStud = true;
          setFeedback("s1-feedback", "✓ 核對正確！A 是發黑舊釘，D 這顆亮色十字頭腳釘才是後來替換的一顆，與陳小姐口供一致！", "ok");
          renderS1();
          saveState();
        }, s1.foundStud);
      }
    } else if (s1.bagView === "side") {
      if (s1.tool !== "light") {
        addBtn("直接檢查外袋拉鍊", () => {
          playSfx("warn");
          setFeedback("s1-feedback", "一般燈光下看不出透明修補線，請換用 🔦 側光燈斜照拉鍊側緣。", "warn");
        });
      } else {
        addBtn(s1.foundKnot ? "✓ 已記錄靠提把端透明釣線結（可於下方試拉）" : "記錄靠提把端的透明釣線結（並開啟試拉）", () => {
          playSfx("ok");
          s1.foundKnot = true;
          s1.foundClasp = true;
          setFeedback("s1-feedback", "✓ 側光照出靠提把端（第 1 格）的透明釣線結，另在第 4 格發現一處金屬補扣！已取得同意，請在下方親手試拉空外袋拉鍊留下聲紋紀錄。", "ok");
          renderS1();
          saveState();
        }, s1.foundKnot);
      }
    } else if (s1.bagView === "tag") {
      if (s1.tool !== "mirror") {
        addBtn("直接往名牌套夾層裡看", () => {
          playSfx("warn");
          setFeedback("s1-feedback", "名牌套夾層窄又深，手指也伸不進去，請選用 🪞 小鏡 反光查看深處。", "warn");
        });
      } else {
        addBtn(s1.foundStar ? "✓ 已記錄名牌套夾層內的星星貼紙" : "記錄名牌套夾層內的星星貼紙", () => {
          playSfx("ok");
          s1.foundStar = true;
          setFeedback("s1-feedback", "✓ 小鏡照出夾層最裡面的金色星星貼紙！與陳小姐說「女兒塞的星星」完全吻合。", "ok");
          renderS1();
          saveState();
        }, s1.foundStar);
      }
    }
  }

  // 第一關畫布直接點擊熱區（回應「點擊公事包對應部位」指引）
  $("s1-canvas").addEventListener("click", (ev) => {
    const cv = $("s1-canvas");
    const rect = cv.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * cv.width;
    const py = ((ev.clientY - rect.top) / rect.height) * cv.height;
    const s1 = state.s1;
    if (s1.bagView === "front") {
      playSfx("click");
      setFeedback("s1-feedback", "正面露出的藍桿原子筆與品牌兩人認領單都寫了，不具鑑別力。請切換「底部／外袋側緣／名牌套」搭配工具查私人痕跡。", "info");
    } else if (s1.bagView === "bottom") {
      if (s1.tool !== "loupe") {
        playSfx("warn");
        setFeedback("s1-feedback", "肉眼看四顆金屬釘大小相近，請先切換 🔍 放大鏡再點擊腳釘仔細比對！", "warn");
      } else if (Math.hypot(px - 512, py - 242) < 55) {
        playSfx("ok");
        s1.foundStud = true;
        setFeedback("s1-feedback", "✓ 核對正確！你點選的 D 腳釘（亮色十字頭）才是後來替換的一顆，與陳小姐口供一致！", "ok");
        renderS1(); saveState();
      } else if (Math.hypot(px - 168, py - 136) < 55) {
        playSfx("warn");
        setFeedback("s1-feedback", "A 腳釘是長期磨損氧化發黑的舊釘，不是新換上去的替換件，再看看右下角那顆！", "warn");
      } else {
        playSfx("click");
        setFeedback("s1-feedback", "這是原廠平頭釘。請點選外觀與其他三顆不同的替換十字頭腳釘。", "info");
      }
    } else if (s1.bagView === "side") {
      if (s1.tool !== "light") {
        playSfx("warn");
        setFeedback("s1-feedback", "一般燈光下看不出透明修補線，請換用 🔦 側光燈斜照拉鍊側緣。", "warn");
      } else {
        playSfx("ok");
        s1.foundKnot = true; s1.foundClasp = true;
        setFeedback("s1-feedback", "✓ 側光照出第 1 格透明釣線結與第 4 格金屬補扣！請在下方親手試拉空外袋拉鍊留下聲紋紀錄。", "ok");
        renderS1(); saveState();
      }
    } else if (s1.bagView === "tag") {
      if (s1.tool !== "mirror") {
        playSfx("warn");
        setFeedback("s1-feedback", "名牌套夾層窄又深，直接看一片黑，請選用 🪞 小鏡反光查看深處。", "warn");
      } else {
        playSfx("ok");
        s1.foundStar = true;
        setFeedback("s1-feedback", "✓ 小鏡照出夾層最裡面的金色星星貼紙！與陳小姐口供完全吻合。", "ok");
        renderS1(); saveState();
      }
    }
  });

  // 第一關空外袋拉鍊試拉（狀態存入 state.s1，快速拖曳跨兩點時交錯播放避免重疊）
  function moveS1Zip(newPos) {
    const s1 = state.s1;
    newPos = Math.max(0, Math.min(6, Number(newPos)));
    const prevPos = Number(s1.zipPos || 0);
    if (newPos === prevPos) return;
    const dir = newPos > prevPos ? "開" : "回";
    const stepFrom = prevPos;
    const stepTo = newPos;
    s1.zipPos = newPos;
    $("s1-zip-slider").value = String(newPos);
    $("s1-zip-readout").textContent = `${newPos} / 6（${newPos === 0 ? "關閉" : (newPos === 6 ? "全開" : "拉動中")}）`;

    const lo = Math.min(stepFrom, stepTo), hi = Math.max(stepFrom, stepTo);
    const hit1 = lo < 1 && hi >= 1;
    const hit4 = lo < 4 && hi >= 4;
    if (dir === "開") {
      if (hit1) { playSfx("zip_knot"); s1.zipHistory.push("開 線結雙頓"); }
      if (hit4) {
        if (hit1) setTimeout(() => playSfx("zip_clasp"), 190);
        else playSfx("zip_clasp");
        s1.zipHistory.push("開 補扣單響");
      }
      if (!hit1 && !hit4) playSfx("zip_slide");
      if (newPos >= 5) s1.zipReachedMax = true;
    } else {
      if (hit4) { playSfx("zip_clasp"); s1.zipHistory.push("回 補扣單響"); }
      if (hit1) {
        if (hit4) setTimeout(() => playSfx("zip_knot"), 190);
        else playSfx("zip_knot");
        s1.zipHistory.push("回 線結雙頓");
      }
      if (!hit1 && !hit4) playSfx("zip_slide");
    }
    if (s1.zipHistory.length > 16) s1.zipHistory = s1.zipHistory.slice(-12);
    $("s1-zip-trace").textContent = "試拉紀錄：" + (s1.zipHistory.slice(-6).join(" → ") || "滑動中");
    drawS1Canvas();

    if (s1.zipReachedMax && newPos === 0 && !s1.zipRecordDone) {
      s1.zipRecordDone = true;
      addNote("s1_zip_record");
      playSfx("ok");
      setFeedback("s1-feedback", "✓ 已完整試拉來回一次！線結與遠端補扣造成兩處阻力、來回觸感正好相反，已留存試拉紀錄供後續案件比對。", "ok");
      renderS1();
      saveState();
    }
  }
  $("s1-zip-slider").oninput = (e) => moveS1Zip(e.target.value);
  $("btn-s1-zip-dec").onclick = () => moveS1Zip(Number(state.s1.zipPos || 0) - 1);
  $("btn-s1-zip-inc").onclick = () => moveS1Zip(Number(state.s1.zipPos || 0) + 1);

  // 第一關初訊練習（故意說錯腳釘數量）
  document.querySelectorAll("#s1-q-choices button[data-s1q]").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      const kind = btn.dataset.s1q;
      state.s1.questioned = true;
      if (kind === "bait") {
        state.s1.linUnreliable = true;
        addNote("s1_lin_unreliable");
        playSfx("ok");
        setFeedback("s1-q-feedback", "林副理脫口附和：「對啦，助理可能一次換了兩顆，我平常哪會盯著包底看！」\n老吳低聲點頭：「記住這招：故意只說錯數量，不先洩露替換件位置，他自己附和就證明口供不可靠（仍不直接宣布偷竊）。」", "ok");
      } else {
        setFeedback("s1-q-feedback", "林副理立刻推託：「維修都是助理管的，我記不清楚很正常吧。」\n老吳在旁低聲示範：「下次想測對方是不是在瞎猜，可以像腳釘這樣故意問『是不是換了兩顆？』——只說錯數量、不先洩露替換件位置，看他會不會順口附和。」", "info");
      }
      $("btn-s1-finish").hidden = false;
      saveState();
    };
  });

  $("btn-s1-finish").onclick = () => {
    playSfx("ok");
    state.s1.done = true;
    saveState();
    playStoryScript(SCRIPT_S1_CLOSE, "核對林副理進站截圖（進入第二關）→", () => enterStage2(true), 1, "第一關 · 核對截圖");
  };

  function demoStage1() {
    state.s1.bagView = "bottom"; state.s1.tool = "loupe"; state.s1.foundStud = true;
    state.s1.bagView = "side"; state.s1.tool = "light"; state.s1.foundKnot = true; state.s1.foundClasp = true;
    state.s1.zipRecordDone = true;
    state.s1.zipHistory = ["開:線結雙頓", "開:補扣單響", "回:補扣單響", "回:線結雙頓"];
    addNote("s1_zip_record");
    state.s1.foundStar = true;
    addNote("s1_three_marks");
    renderS1();
    setFeedback("s1-feedback", "▶ 已示範完成三項痕跡鑑別（十字頭腳釘、側光釣線結與拉鍊試拉紀錄、名牌套星星）。請在下方選擇你要如何向林副理提問！", "ok");
    saveState();
    setTimeout(() => { const q = $("s1-question-card"); if (q && !q.hidden) q.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
  }
  $("btn-s1-autodemo").onclick = () => { playSfx("ok"); demoStage1(); };

  /* =========================================================================
   * 9. 第二關・追不上末班車（拖放時間尺＋三通道模擬＋日期核對，零手算！）
   * ========================================================================= */
  const SCRIPT_S2_OPEN = [
    {
      img: "station.jpg", time: "00:40", loc: "詢問處終端機",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "不用心算，我把行駛跟停靠片段放上時間尺，就能倒推出這班末班車每一站的發車時刻。",
    },
    {
      img: "chief_wu.jpg", time: "00:40", loc: "詢問處內側",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "國父紀念館那個入口今晚實施分流施工，電扶梯封閉、樓梯隔門管制、電梯也有班次空檔，試跑看看三條路能不能趕上。",
    },
  ];
  const SCRIPT_S2_CLOSE = [
    {
      img: "booth_confront.jpg", time: "00:43", loc: "詢問處窗口",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "這筆進站紀錄無法支持你從這個入口搭上這班末班車。麻煩把完整畫面拉開，讓我確認上面的日期。",
    },
    {
      img: "booth_confront.jpg", time: "00:43", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "我每天都搭捷運，不小心拿錯昨天的截圖很奇怪嗎？好啦，我今天確實是從市政府站上車的。",
    },
    {
      img: "chief_wu.jpg", time: "00:44", loc: "詢問處內側",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "很好，今天的記憶開始恢復了。不過昨天截圖不能直接證明偷竊，我們得看看車廂裡到底發生了什麼。",
    },
  ];

  // 時間尺片段池（絕不標示干擾字眼，絕不自動吸正解！）
  const S2_CHIPS = [
    { id: "r150", label: "行駛 150 秒（2分30秒）", sec: 150, type: "run" },
    { id: "r120", label: "行駛 120 秒（2分00秒）", sec: 120, type: "run" },
    { id: "r90",  label: "行駛 90 秒（1分30秒）",  sec: 90,  type: "run" },
    { id: "r180", label: "行駛 180 秒（3分00秒）", sec: 180, type: "run" },
    { id: "r60",  label: "行駛 60 秒（1分00秒）",  sec: 60,  type: "run" },
    { id: "s30a", label: "中途停靠 30 秒",         sec: 30,  type: "stop" },
    { id: "s30b", label: "中途停靠 30 秒",         sec: 30,  type: "stop" },
    { id: "s45",  label: "中途停靠 45 秒",         sec: 45,  type: "stop" },
  ];
  const S2_SLOT_META = [
    { name: "1. 市政府 → 國父紀念館（行駛）", expectSec: 150, expectType: "run" },
    { name: "2. 國父紀念館（停靠）",         expectSec: 30,  expectType: "stop" },
    { name: "3. 國父紀念館 → 忠孝敦化（行駛）", expectSec: 120, expectType: "run" },
    { name: "4. 忠孝敦化（停靠）",           expectSec: 30,  expectType: "stop" },
    { name: "5. 忠孝敦化 → 忠孝復興（行駛）", expectSec: 90,  expectType: "run" },
  ];

  function fmtSec00(totalSec) {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `00:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function enterStage2(withIntro) {
    const go = () => {
      showView("view-s2", 2, "第二關 · 時間尺與通道");
      renderS2();
    };
    if (withIntro && !state.s2.done) {
      playStoryScript(SCRIPT_S2_OPEN, "操作時間尺倒推發車時刻 →", go, 2, "第二關 · 時間尺與通道");
    } else {
      go();
    }
  }

  function renderS2() {
    const s2 = state.s2;
    // 計算倒推時刻（終點 00:26:00 = 1560 秒）
    let cur = 26 * 60;
    const computedEnds = new Array(5);
    const computedStarts = new Array(5);
    for (let i = 4; i >= 0; i--) {
      computedEnds[i] = cur;
      const cid = s2.slots[i];
      const chip = S2_CHIPS.find((c) => c.id === cid);
      if (chip) cur -= chip.sec;
      computedStarts[i] = cur;
    }

    const slotsEl = $("s2-slots");
    slotsEl.innerHTML = "";
    const badSlots = s2.checkedBadSlots || [];
    S2_SLOT_META.forEach((meta, idx) => {
      const cid = s2.slots[idx];
      const chip = S2_CHIPS.find((c) => c.id === cid);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ruler-slot" + (chip ? " filled" : "") + (s2.partADone ? " ok" : (badSlots.includes(idx) ? " bad" : ""));
      b.dataset.slotIdx = String(idx);
      const timeRange = chip ? `${fmtSec00(computedStarts[idx])} → ${fmtSec00(computedEnds[idx])}` : "尚未放入片段";
      b.innerHTML = `<span><strong>${meta.name}</strong><br><small>${chip ? chip.label : "點此放入已選片段（或拖放）"}</small></span><span>${timeRange}</span>`;
      b.ondragover = (e) => e.preventDefault();
      b.ondrop = (e) => {
        e.preventDefault();
        const dropped = e.dataTransfer.getData("text/plain");
        if (dropped) placeS2Chip(idx, dropped);
      };
      b.onclick = () => {
        playSfx("click");
        if (s2.selectedChip) {
          placeS2Chip(idx, s2.selectedChip);
        } else if (s2.slots[idx]) {
          s2.slots[idx] = null;
          s2.checkedBadSlots = [];
          renderS2();
        }
      };
      slotsEl.appendChild(b);
    });

    const poolEl = $("s2-pool");
    poolEl.innerHTML = "";
    S2_CHIPS.forEach((chip) => {
      const used = s2.slots.includes(chip.id);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "seg-chip" + (s2.selectedChip === chip.id ? " active" : "") + (used ? " used" : "");
      b.draggable = true;
      b.textContent = chip.label;
      b.ondragstart = (e) => { e.dataTransfer.setData("text/plain", chip.id); };
      b.onclick = () => {
        playSfx("click");
        s2.selectedChip = (s2.selectedChip === chip.id) ? null : chip.id;
        renderS2();
      };
      poolEl.appendChild(b);
    });

    $("s2-part-b").hidden = !s2.partADone;
    if (s2.partADone) renderS2Sim();
    const allRoutesTested = s2.testedRoutes.escalator && s2.testedRoutes.stairs && s2.testedRoutes.elevator;
    $("s2-part-c").hidden = !allRoutesTested;
    document.querySelectorAll("#s2-conclusions button[data-s2c]").forEach((b) => {
      b.classList.toggle("btn-choice-ok", s2.conclusionDone && b.dataset.s2c === "valid");
      b.classList.toggle("btn-choice-dim", s2.conclusionDone && b.dataset.s2c !== "valid");
    });
    $("s2-date-verify").hidden = !s2.conclusionDone;
    if ($("s2-date-title")) {
      $("s2-date-title").textContent = s2.dateTapped
        ? "✓ 已核對：此為昨天（2026/12/26）舊截圖"
        : "核對林副理展示的完整手機畫面";
    }
    $("s2-cityhall-card").hidden = !s2.dateTapped;
    $("btn-s2-finish").hidden = !s2.dateTapped;
  }

  function placeS2Chip(slotIdx, chipId) {
    // 若該片段原在別槽先移除
    const prevIdx = state.s2.slots.indexOf(chipId);
    if (prevIdx !== -1) state.s2.slots[prevIdx] = null;
    state.s2.slots[slotIdx] = chipId;
    state.s2.selectedChip = null;
    state.s2.checkedBadSlots = [];
    playSfx("click");
    renderS2();
    saveState();
  }

  $("btn-s2-reset-a").onclick = () => {
    playSfx("click");
    state.s2.slots = [null, null, null, null, null];
    state.s2.selectedChip = null;
    state.s2.checkedBadSlots = [];
    setFeedback("s2-feedback-a", "已清空時間尺，請重新放入五個片段。");
    renderS2();
  };

  $("btn-s2-check-a").onclick = () => {
    const s2 = state.s2;
    if (s2.slots.some((x) => !x)) {
      playSfx("warn");
      setFeedback("s2-feedback-a", "還有槽位空著，請把 5 個區段都放上片段再核對。", "warn");
      return;
    }
    const mismatches = [];
    const badIdx = [];
    S2_SLOT_META.forEach((meta, i) => {
      const chip = S2_CHIPS.find((c) => c.id === s2.slots[i]);
      if (!chip || chip.sec !== meta.expectSec || chip.type !== meta.expectType) {
        mismatches.push(meta.name);
        badIdx.push(i);
      }
    });
    s2.checkedBadSlots = badIdx;
    if (mismatches.length) {
      playSfx("warn");
      renderS2();
      setFeedback("s2-feedback-a", `與站內廣播紀錄不符的區段：${mismatches.join("、")}。請調整對應槽位片段再核對。`, "warn");
      return;
    }
    playSfx("ok");
    s2.partADone = true;
    setFeedback("s2-feedback-a", "✓ 時間尺吻合！自動倒推各站發車：市政府 00:19 發車 → 國父紀念館 00:22 發車 → 忠孝敦化 00:24:30 發車 → 忠孝復興 00:26 到站！請繼續下方通道試跑。", "ok");
    renderS2();
    saveState();
  };

  // 2B 通道試跑動畫（00:20:10 為 t=0，00:22:00 列車發車為 t=110s，模擬至 t=150s = 00:22:40）
  let s2PlayTimer = null;
  function stopS2SimTimer() {
    if (s2PlayTimer) { clearInterval(s2PlayTimer); s2PlayTimer = null; }
    $("btn-s2-play").textContent = "▶ 播放";
  }

  document.querySelectorAll("#s2-route-group .pill-btn").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      stopS2SimTimer();
      state.s2.simRoute = btn.dataset.route;
      state.s2.simSec = 0;
      renderS2Sim();
    };
  });

  function renderS2Sim() {
    const s2 = state.s2;
    document.querySelectorAll("#s2-route-group .pill-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.route === s2.simRoute);
    });
    $("s2-sim-slider").value = String(s2.simSec);

    const cv = $("s2-sim-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0a111d"; ctx.fillRect(0, 0, W, H);

    const absSec = 20 * 60 + 10 + s2.simSec; // 00:20:10 + simSec
    const trainArrived = absSec >= 21 * 60 + 30;
    const trainDeparted = absSec >= 22 * 60;

    // 頂部時間與列車狀態條
    ctx.fillStyle = "#132033"; ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = "#fde68a"; ctx.font = "bold 18px sans-serif";
    ctx.fillText(`模擬時刻：${fmtSec00(absSec)}`, 18, 32);
    ctx.fillStyle = trainDeparted ? "#f87171" : (trainArrived ? "#34d399" : "#7dd3fc");
    ctx.fillText(trainDeparted ? "🚆 末班車已於 00:22:00 發車離站！" : (trainArrived ? "🚆 末班車停靠月台中（00:22:00 發車）" : "🚆 末班車行駛中（00:21:30 進站）"), 230, 32);

    // 三層結構：閘門層（左） → 通道（中） → 月台（右）
    ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
    roundRect(ctx, 20, 74, 150, 215, 10); ctx.stroke();
    roundRect(ctx, 190, 74, 290, 215, 10); ctx.stroke();
    roundRect(ctx, 500, 74, 160, 215, 10); ctx.stroke();
    ctx.fillStyle = "#94a3b8"; ctx.font = "bold 14px sans-serif";
    ctx.fillText("閘門 00:20:10", 45, 98);
    ctx.fillText("分流通道實況", 290, 98);
    ctx.fillText("BL17 往頂埔月台", 522, 98);

    // 畫左區刷卡閘門造型（避免左側留黑空白）
    ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 2;
    roundRect(ctx, 42, 132, 34, 96, 6); ctx.fill(); ctx.stroke();
    roundRect(ctx, 114, 132, 34, 96, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#34d399"; ctx.fillRect(52, 144, 14, 8); ctx.fillRect(124, 144, 14, 8);
    ctx.fillStyle = "#94a3b8"; ctx.font = "bold 11.5px sans-serif";
    ctx.fillText("刷卡進站", 70, 252);

    // 計算人影位置與阻擋說明
    let personX = 95, statusMsg = "", routeFinished = false;
    if (s2.simRoute === "escalator") {
      personX = Math.min(245, 95 + s2.simSec * 8);
      // 紅白施工圍欄
      ctx.fillStyle = "#7f1d1d"; ctx.fillRect(265, 125, 140, 110);
      ctx.strokeStyle = "#f87171"; ctx.lineWidth = 3; ctx.strokeRect(265, 125, 140, 110);
      ctx.fillStyle = "#fee2e2"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("⛔ 電扶梯檢修封閉", 335, 185);
      ctx.textAlign = "left";
      statusMsg = "電扶梯整段圍欄封閉，00:20:10 無法通行。";
      if (s2.simSec >= 25) routeFinished = true;
    } else if (s2.simRoute === "stairs") {
      // 階梯底紋
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        ctx.strokeRect(230 + k * 42, 140 + k * 16, 42, 16);
      }
      const gateOpen = absSec >= 22 * 60 + 20; // 00:22:20 開啟
      if (!gateOpen) {
        personX = Math.min(305, 95 + s2.simSec * 8);
        ctx.fillStyle = "#7f1d1d"; ctx.fillRect(330, 120, 22, 140);
        ctx.strokeStyle = "#f87171"; ctx.lineWidth = 2; ctx.strokeRect(330, 120, 22, 140);
        ctx.fillStyle = "#fecaca"; ctx.font = "bold 14px sans-serif";
        ctx.fillText("隔門關閉中（00:20:00～00:22:20）", 215, 276);
        if (trainDeparted) {
          statusMsg = "✓ 已驗證：00:22:00 末班車已發車，此時樓梯隔門仍關閉至 00:22:20！";
          routeFinished = true;
        } else {
          statusMsg = "跑抵樓梯隔門被擋住！隔門 00:22:20 才開，末班車 00:22:00 就走了。";
        }
      } else {
        personX = Math.min(550, 330 + (absSec - (22 * 60 + 20)) * 14);
        ctx.fillStyle = "#0f2922"; ctx.fillRect(330, 120, 22, 30);
        ctx.fillStyle = "#a7f3d0"; ctx.font = "bold 14px sans-serif";
        ctx.fillText("00:22:20 隔門開啟，但列車已離開 20 秒！", 205, 276);
        statusMsg = "✓ 已驗證：00:22:20 隔門才開，最快衝到月台也已錯過 00:22:00 發車！";
        routeFinished = true;
      }
    } else {
      // 無障礙電梯：上一班 00:20:05 已離開，下一班 00:22:15 才抵達月台
      const arrivePlat = absSec >= 22 * 60 + 15;
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2; ctx.strokeRect(270, 122, 130, 125);
      ctx.fillStyle = "#bae6fd"; ctx.font = "bold 13px sans-serif";
      ctx.fillText("上班電梯：00:20:05 已離", 252, 145);
      ctx.fillText("下班電梯：00:22:15 抵月台", 248, 168);
      if (!arrivePlat) {
        personX = Math.min(315, 95 + s2.simSec * 8);
        statusMsg = "00:20:10 剛好錯過 00:20:05 那班電梯，等待下一班 00:22:15 到月台……";
      } else {
        personX = Math.min(555, 340 + (absSec - (22 * 60 + 15)) * 12);
        statusMsg = "✓ 已驗證：下一班電梯 00:22:15 才抵達月台，已錯過 00:22:00 發車！";
        routeFinished = true;
      }
    }

    // 畫列車
    if (!trainDeparted && trainArrived) {
      ctx.fillStyle = "#0284c7"; roundRect(ctx, 520, 135, 120, 90, 10); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.fillText("板南末班車", 542, 185);
    } else if (trainDeparted) {
      ctx.fillStyle = "#1e293b"; roundRect(ctx, 520, 135, 120, 90, 10); ctx.fill();
      ctx.fillStyle = "#f87171"; ctx.font = "bold 14px sans-serif"; ctx.fillText("空軌（已離站）", 530, 185);
    }

    // 畫林副理奔跑剪影
    ctx.fillStyle = "#f5c451";
    ctx.beginPath(); ctx.arc(personX, 175, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(personX - 9, 190, 18, 34);
    ctx.fillStyle = "#0b0f17"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("林", personX, 180);
    ctx.textAlign = "left";

    if (routeFinished && !s2.testedRoutes[s2.simRoute]) {
      s2.testedRoutes[s2.simRoute] = true;
      playSfx("ok");
      saveState();
    }

    $("s2-chk-esc").textContent = (s2.testedRoutes.escalator ? "✓ " : "☐ ") + "試跑電扶梯";
    $("s2-chk-esc").classList.toggle("done", s2.testedRoutes.escalator);
    $("s2-chk-str").textContent = (s2.testedRoutes.stairs ? "✓ " : "☐ ") + "試跑樓梯";
    $("s2-chk-str").classList.toggle("done", s2.testedRoutes.stairs);
    $("s2-chk-elv").textContent = (s2.testedRoutes.elevator ? "✓ " : "☐ ") + "試跑電梯";
    $("s2-chk-elv").classList.toggle("done", s2.testedRoutes.elevator);

    const allDone = s2.testedRoutes.escalator && s2.testedRoutes.stairs && s2.testedRoutes.elevator;
    setFeedback("s2-feedback-b", allDone ? statusMsg + "（三條通道皆已實證錯過，請在下方提出結論！）" : statusMsg, routeFinished ? "ok" : "");
    $("s2-part-c").hidden = !allDone;
  }

  $("s2-sim-slider").oninput = (e) => {
    stopS2SimTimer();
    state.s2.simSec = Number(e.target.value);
    renderS2Sim();
  };
  $("btn-s2-play").onclick = () => {
    playSfx("click");
    if (s2PlayTimer) { stopS2SimTimer(); return; }
    if (state.s2.simSec >= 150) state.s2.simSec = 0;
    $("btn-s2-play").textContent = "⏸ 暫停";
    s2PlayTimer = setInterval(() => {
      state.s2.simSec = Math.min(150, state.s2.simSec + 5);
      renderS2Sim();
      if (state.s2.simSec >= 150) stopS2SimTimer();
    }, 110);
  };
  $("btn-s2-rev").onclick = () => { playSfx("click"); stopS2SimTimer(); state.s2.simSec = 0; renderS2Sim(); };
  $("btn-s2-m5").onclick = () => { playSfx("click"); stopS2SimTimer(); state.s2.simSec = Math.max(0, state.s2.simSec - 5); renderS2Sim(); };
  $("btn-s2-p5").onclick = () => { playSfx("click"); stopS2SimTimer(); state.s2.simSec = Math.min(150, state.s2.simSec + 5); renderS2Sim(); };

  document.querySelectorAll("#s2-conclusions button[data-s2c]").forEach((btn) => {
    btn.onclick = () => {
      const pick = btn.dataset.s2c;
      if (pick === "valid") {
        playSfx("ok");
        state.s2.conclusionDone = true;
        setFeedback("s2-feedback-c", "✓ 推論嚴謹！這筆 00:20:10 紀錄無法支持林從該入口搭上這班車（也不會過度推論成偷竊或其他入口封閉）。請點開下方林副理的完整手機畫面核對日期！", "ok");
        renderS2();
        saveState();
      } else if (pick === "overclaim") {
        playSfx("warn");
        setFeedback("s2-feedback-c", "✗ 推論過頭了！截圖時間對不上只能證明進站說法有矛盾，不能直接跳到「公事包一定是他偷的」。", "warn");
      } else {
        playSfx("warn");
        setFeedback("s2-feedback-c", "✗ 注意分流公告只適用該入口，其他入口不受此設定影響，不能擴大說全站入口都不能進。", "warn");
      }
    };
  });

  $("btn-s2-tap-date").onclick = () => {
    playSfx("ok");
    state.s2.dateTapped = true;
    addNote("s2_timeline");
    renderS2();
    saveState();
  };

  $("btn-s2-finish").onclick = () => {
    playSfx("ok");
    stopS2SimTimer();
    state.s2.done = true;
    saveState();
    playStoryScript(SCRIPT_S2_CLOSE, "調閱第 3 車廂目擊重建（進入第三關）→", () => enterStage3(true), 2, "第二關 · 破綻顯露");
  };

  function demoStage2() {
    state.s2.slots = ["r150", "s30a", "r120", "s30b", "r90"];
    state.s2.partADone = true;
    state.s2.testedRoutes = { escalator: true, stairs: true, elevator: true };
    state.s2.simRoute = "stairs";
    state.s2.simSec = 140;
    state.s2.conclusionDone = true;
    state.s2.dateTapped = true;
    addNote("s2_timeline");
    renderS2();
    setFeedback("s2-feedback-a", "▶ 已示範完成時間尺（市政府 00:19、國父 00:22 發車）、三通道試跑皆錯過，並已核對昨天日期與市政府站候車影像！", "ok");
    saveState();
    setTimeout(() => { const b = $("btn-s2-finish"); if (b && !b.hidden) b.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60);
  }
  $("btn-s2-autodemo").onclick = () => { playSfx("ok"); demoStage2(); };

  /* =========================================================================
   * 10. 第三關・你戴耳機，又不是戴眼罩（嚴守修正一零時刻洩露＆修正二五人兩次視角！）
   * ========================================================================= */
  const SCRIPT_S3_OPEN = [
    {
      img: "metro_reflection.jpg", time: "深夜", loc: "站務室 · 第 3 節車廂重建", mood: "mood-cctv",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "我們重建第三節車廂的座位、行李箱跟移動中的嬰兒車，切換五位乘客的第一人稱視角，看看兩次碰包時到底誰真的看見了。",
    },
  ];
  const SCRIPT_S3_AZHE = [
    {
      img: "metro_reflection.jpg", time: "深夜", loc: "站務室連線 · 目擊乘客阿哲",
      speaker: "目擊乘客阿哲", roleClass: "speaker-azhe", voice: "",
      text: "你說哪一下？你踢了兩次耶。第二次的時候我剛好抬頭，看得很清楚。",
    },
    {
      img: "booth_confront.jpg", time: "深夜", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "胡說八道，你從頭到尾戴著耳機在聽音樂，怎麼可能知道發生什麼事？",
    },
    {
      img: "metro_reflection.jpg", time: "深夜", loc: "站務室連線 · 目擊乘客阿哲",
      speaker: "目擊乘客阿哲", roleClass: "speaker-azhe", voice: "",
      text: "拜託，我戴耳機，又不是戴眼罩。當時嬰兒車剛好移開，黃傘掉下來我一抬頭就看到了。",
    },
  ];

  // 嚴守修正一：絕無任何碰包時刻、停穩秒差或同步數值！
  const S3_PHASES = [
    { name: "嬰兒車移車前",             strollerX: 3, umbrellaDown: false, lookedUp: false, eventTag: "移車前（近排多數人低頭或看窗外）" },
    { name: "嬰兒車移到中央走道",        strollerX: 4, umbrellaDown: false, lookedUp: false, eventTag: "嬰兒車移至中央，原本的遮擋縫隙改變" },
    { name: "木把黃傘掉落地面",          strollerX: 4, umbrellaDown: true,  lookedUp: false, eventTag: "啪！遠側一把木把黃傘掉在地上" },
    { name: "部分乘客抬頭看向事發區",     strollerX: 4, umbrellaDown: true,  lookedUp: true,  eventTag: "甲、丙、戊抬頭看向事發區；乙低頭看手機、丁看另一側車門" },
    { name: "第一次碰包",                strollerX: 4, umbrellaDown: true,  lookedUp: true,  eventTag: "【第一次碰包】鞋尖碰觸地面公事包" },
    { name: "列車進站停靠與車門開啟",     strollerX: 4, umbrellaDown: true,  lookedUp: true,  eventTag: "車門開啟，嬰兒車仍停在中央" },
    { name: "第二次碰包",                strollerX: 4, umbrellaDown: true,  lookedUp: true,  eventTag: "【第二次碰包】鞋尖再次接觸並帶動公事包" },
    { name: "嬰兒車退回原位重新遮擋",     strollerX: 3, umbrellaDown: true,  lookedUp: true,  eventTag: "嬰兒車移回原處，視野再度被擋住" },
  ];

  // 內部幾何（不對玩家顯示座標數字！）：甲0、乙2、丙4、丁6、戊8；鞋2、包6；中排箱1、箱7、嬰兒車3/4
  const S3_SEATS = [
    { name: "甲", x: 0, lookMode: "up",    gazeDesc: "黃傘掉落後抬頭看向事發區" },
    { name: "乙", x: 2, lookMode: "phone", gazeDesc: "全程持續低頭滑手機" },
    { name: "丙", x: 4, lookMode: "up",    gazeDesc: "戴耳機，黃傘掉落後持續抬頭看向事發區" },
    { name: "丁", x: 6, lookMode: "door",  gazeDesc: "全程持續轉頭看向另一側車門" },
    { name: "戊", x: 8, lookMode: "up",    gazeDesc: "黃傘掉落後抬頭看向事發區" },
  ];

  function evalS3Visibility(seatIdx, phaseIdx) {
    const seat = S3_SEATS[seatIdx];
    const ph = S3_PHASES[phaseIdx];
    const obstacles = [
      { name: "左行李箱", x: 1, half: 0.45 },
      { name: "嬰兒車",   x: ph.strollerX, half: 0.42 },
      { name: "右行李箱", x: 7, half: 0.45 },
    ];
    const checkRay = (tx) => {
      const mx = (seat.x + tx) / 2;
      for (const ob of obstacles) {
        if (Math.abs(mx - ob.x) <= ob.half) return { clear: false, blocker: ob.name, hitX: mx };
      }
      return { clear: true, blocker: null, hitX: tx };
    };
    const toShoe = checkRay(2);
    const toBag = checkRay(6);
    const lookingAtZone = seat.lookMode === "up" && ph.lookedUp;
    return {
      toShoe,
      toBag,
      lookingAtZone,
      canSeeBothAndLooking: lookingAtZone && toShoe.clear && toBag.clear,
    };
  }

  let s3PlayTimer = null;
  function stopS3Timer() {
    if (s3PlayTimer) { clearInterval(s3PlayTimer); s3PlayTimer = null; }
    $("btn-s3-play").textContent = "▶ 播放";
  }

  function enterStage3(withIntro) {
    const go = () => {
      showView("view-s3", 3, "第三關 · 車廂視線重建");
      renderS3();
      // 開場 3 秒「看似有人看得到其實被遮擋」簡短預覽演出（首進觸發）
      if (!state.s3.done && !state.s3.marked1) {
        state.s3.phase = 0;
        state.s3.seat = 2; // 移車前丙其實被嬰兒車擋住！
        renderS3();
      }
    };
    if (withIntro && !state.s3.done) {
      playStoryScript(SCRIPT_S3_OPEN, "進入第 3 節車廂視線重建 →", go, 3, "第三關 · 車廂視線重建");
    } else {
      go();
    }
  }

  function renderS3() {
    const s3 = state.s3;
    const ph = S3_PHASES[s3.phase];
    $("s3-timeline").value = String(s3.phase);
    $("s3-phase-label").textContent = `階段 ${s3.phase + 1} / 8：${ph.name}`;
    document.querySelectorAll("#s3-seat-group .pill-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.seat) === s3.seat);
    });
    $("btn-s3-toggle-rays").textContent = s3.showRays ? "視線:開" : "視線:關";
    $("btn-s3-toggle-rays").setAttribute("aria-pressed", String(s3.showRays));

    const vis = evalS3Visibility(s3.seat, s3.phase);
    const seat = S3_SEATS[s3.seat];
    const curGaze = seat.lookMode === "phone" ? "目前正低頭滑手機" :
                    seat.lookMode === "door" ? "目前正轉頭看向另一側車門" :
                    (ph.lookedUp ? "已抬頭看向事發區" : "目前尚未抬頭");
    $("s3-fpv-cap").textContent = `座位 ${seat.name} 第一人稱視野｜${curGaze}`;

    // 同步清楚的 HTML 視野狀態列（取代畫布內極小文字）
    const fpvSt = $("s3-fpv-status");
    if (fpvSt) {
      if (seat.lookMode === "phone") {
        fpvSt.textContent = "📱 座位乙持續低頭滑手機，未抬頭看向事發區。";
        fpvSt.style.color = "#cbd5e1";
      } else if (seat.lookMode === "door") {
        fpvSt.textContent = "🚪 座位丁全程側頭看著車門 D2，未看向事發區。";
        fpvSt.style.color = "#cbd5e1";
      } else if (!ph.lookedUp) {
        fpvSt.textContent = `座位 ${seat.name} 此刻尚未抬頭（往後推進事件順序觀察誰轉向事發區）。`;
        fpvSt.style.color = "#fde68a";
      } else if (vis.toShoe.clear && vis.toBag.clear) {
        fpvSt.textContent = `👁️ 視野全通！座位 ${seat.name} 同時看清鞋與公事包，且正看向事發區。`;
        fpvSt.style.color = "#6ee7b7";
      } else {
        const blocks = [];
        if (!vis.toShoe.clear) blocks.push(`鞋被「${vis.toShoe.blocker}」遮擋`);
        if (!vis.toBag.clear) blocks.push(`公事包被「${vis.toBag.blocker}」遮擋`);
        fpvSt.textContent = `⛔ 視線受阻：${blocks.join("、")}，無法同時看清鞋與公事包。`;
        fpvSt.style.color = "#fca5a5";
      }
    }

    // 依階段自動強調對應圈選按鈕
    const focusSecond = s3.phase === 6 || (s3.marked1 && !s3.marked2);
    $("btn-s3-mark-1").classList.toggle("btn-gold", !focusSecond);
    $("btn-s3-mark-1").classList.toggle("btn-dark", focusSecond);
    $("btn-s3-mark-2").classList.toggle("btn-gold", focusSecond);
    $("btn-s3-mark-2").classList.toggle("btn-dark", !focusSecond);

    drawS3TopCanvas(s3.seat, s3.phase, vis);
    drawS3FpvCanvas(s3.seat, s3.phase, vis);

    $("s3-chk-1").textContent = (s3.marked1 ? "✓ " : "☐ ") + "第一次碰包視野";
    $("s3-chk-1").classList.toggle("done", s3.marked1);
    $("s3-chk-2").textContent = (s3.marked2 ? "✓ " : "☐ ") + "第二次碰包視野";
    $("s3-chk-2").classList.toggle("done", s3.marked2);

    const bothMarked = s3.marked1 && s3.marked2;
    $("s3-azhe-card").hidden = !bothMarked;
    if (bothMarked) addNote("s3_eyewitness");
  }

  function drawS3TopCanvas(seatIdx, phaseIdx, vis) {
    const cv = $("s3-top-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const ph = S3_PHASES[phaseIdx];
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#09101a"; ctx.fillRect(0, 0, W, H);

    // 映射內部 0..8 而不顯示任何座標數字
    const mx = (u) => 86 + (u / 8) * (W - 172);
    const yFar = 52, yMid = 132, yNear = 212;

    // 車門編號與扶手（校正左右）
    ctx.fillStyle = "#162438"; ctx.fillRect(18, 22, 34, 216); ctx.fillRect(W - 52, 22, 34, 216);
    ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 13px sans-serif";
    ctx.fillText("門D1", 20, 134); ctx.fillText("門D2", W - 50, 134);

    // 長椅示意
    ctx.fillStyle = "#0e3758";
    roundRect(ctx, 64, 24, W - 128, 36, 8); ctx.fill();
    roundRect(ctx, 64, 198, W - 128, 36, 8); ctx.fill();

    // 遠排：鞋 與 公事包（碰包階段微幅移動呈現動作）
    const shoeX = mx(2) + (phaseIdx === 4 ? 12 : (phaseIdx === 6 ? 26 : 0));
    const bagX = mx(6) - (phaseIdx >= 6 ? 18 : 0);
    ctx.fillStyle = "#f87171"; roundRect(ctx, shoeX - 24, yFar - 14, 48, 26, 6); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("林的鞋", shoeX, yFar + 4);

    ctx.fillStyle = "#d97706"; roundRect(ctx, bagX - 26, yFar - 15, 52, 28, 6); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText("公事包", bagX, yFar + 4);

    // 木把黃傘（掉落後顯示於地面）
    if (ph.umbrellaDown) {
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(mx(3.5), 88); ctx.lineTo(mx(5.0), 94); ctx.stroke();
      ctx.fillStyle = "#fde047"; ctx.font = "bold 11px sans-serif";
      ctx.fillText("木把黃傘落地", mx(4.25), 80);
    }

    // 中排三障礙：左箱(1)、嬰兒車(3或4)、右箱(7)
    const drawOb = (u, label, color) => {
      const cx = mx(u);
      ctx.fillStyle = color; ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2;
      roundRect(ctx, cx - 28, yMid - 18, 56, 36, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f8fafc"; ctx.font = "bold 12px sans-serif";
      ctx.fillText(label, cx, yMid + 4);
    };
    drawOb(1, "行李箱", "#334155");
    drawOb(ph.strollerX, "嬰兒車", "#475569");
    drawOb(7, "行李箱", "#334155");

    // 視線射線（只畫到第一個遮擋物即停，絕不標示人選！）
    if (state.s3.showRays) {
      const seat = S3_SEATS[seatIdx];
      const sx = mx(seat.x);
      if (seat.lookMode === "phone") {
        // 乙低頭看手機：只在身前短弧
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(sx, yNear - 14); ctx.lineTo(sx, yNear - 36); ctx.stroke();
        ctx.setLineDash([]);
      } else if (seat.lookMode === "door") {
        // 丁看向另側車門 D2
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(sx, yNear - 10); ctx.lineTo(W - 56, yMid + 10); ctx.stroke();
        ctx.setLineDash([]);
      } else if (ph.lookedUp) {
        const drawRay = (res, tx) => {
          ctx.strokeStyle = res.clear ? "#7dd3fc" : "#f87171";
          ctx.lineWidth = 2.5;
          ctx.setLineDash(res.clear ? [] : [6, 4]);
          ctx.beginPath();
          ctx.moveTo(sx, yNear - 14);
          if (res.clear) {
            ctx.lineTo(mx(tx), yFar + 14);
          } else {
            ctx.lineTo(mx(res.hitX), yMid + 18);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        };
        drawRay(vis.toShoe, 2);
        drawRay(vis.toBag, 6);
      }
    }

    // 近排五人（甲乙丙丁戊）
    S3_SEATS.forEach((st, i) => {
      const cx = mx(st.x);
      const isCur = i === seatIdx;
      ctx.beginPath(); ctx.arc(cx, yNear, isCur ? 19 : 15, 0, Math.PI * 2);
      ctx.fillStyle = isCur ? "#f5c451" : "#1e293b";
      ctx.fill();
      ctx.strokeStyle = isCur ? "#fff" : "#64748b"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = isCur ? "#0b0f17" : "#f8fafc"; ctx.font = "bold 14px sans-serif";
      ctx.fillText(st.name, cx, yNear + 5);
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12px sans-serif";
    ctx.fillText(ph.eventTag, 66, 18);
  }

  function drawS3FpvCanvas(seatIdx, phaseIdx, vis) {
    const cv = $("s3-fpv-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const seat = S3_SEATS[seatIdx];
    const ph = S3_PHASES[phaseIdx];
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0b1320"; ctx.fillRect(0, 0, W, H);

    // 依目光狀態畫不同第一人稱視角
    if (seat.lookMode === "phone") {
      // 乙持續低頭看手機
      ctx.fillStyle = "#111b2c"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#0f172a"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 3;
      roundRect(ctx, 240, 26, 200, 178, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1e293b"; roundRect(ctx, 254, 44, 172, 142, 8); ctx.fill();
      ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("📱 座位乙持續低頭看手機", 340, 112);
      ctx.font = "13px sans-serif";
      ctx.fillText("黃傘掉落時也沒有抬頭", 340, 138);
      ctx.textAlign = "left";
      return;
    }
    if (seat.lookMode === "door") {
      // 丁持續看向另一側車門
      ctx.fillStyle = "#0f1b2c"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 3;
      roundRect(ctx, 180, 22, 320, 184, 10); ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(340, 22); ctx.lineTo(340, 206); ctx.stroke();
      ctx.fillStyle = "#bae6fd"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🚪 車門 D2 方向（座位丁全程側頭看著門外）", 340, 116);
      ctx.font = "13px sans-serif"; ctx.fillStyle = "#cbd5e1";
      ctx.fillText("沒有轉頭看向事發區", 340, 144);
      ctx.textAlign = "left";
      return;
    }
    if (!ph.lookedUp) {
      ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`座位 ${seat.name} 此刻未看向對面（請推進事件順序觀察誰轉向事發區）`, 340, 118);
      ctx.textAlign = "left";
      return;
    }

    // 抬頭面向對面：對側藍色長椅、直立扶手、車門標識
    ctx.fillStyle = "#102840"; ctx.fillRect(36, 78, W - 72, 56);
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(106, 10); ctx.lineTo(106, H - 10); ctx.moveTo(W - 106, 10); ctx.lineTo(W - 106, H - 10); ctx.stroke();
    ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 14px sans-serif";
    ctx.fillText("← 門 D1", 22, 26); ctx.fillText("門 D2 →", W - 82, 26);

    // 若木把黃傘已掉落，在對側地板中央畫出黃傘與木把（與俯視圖連戲）
    if (ph.umbrellaDown) {
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(294, 152); ctx.lineTo(386, 158); ctx.stroke();
      ctx.strokeStyle = "#92400e"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(294, 152); ctx.lineTo(274, 150); ctx.stroke();
    }

    // 目標（鞋在左偏中、包在右偏中；加寬遮擋框防止文字溢出邊框）
    const shoeVis = vis.toShoe.clear;
    const bagVis = vis.toBag.clear;
    if (shoeVis) {
      ctx.fillStyle = "#ef4444"; roundRect(ctx, 138, 124, 128, 46, 10); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(phaseIdx === 6 ? "👟 左鞋回勾！" : "👟 林的鞋", 202, 153);
    } else {
      const lbl = `⛔ 被「${vis.toShoe.blocker}」遮擋`;
      ctx.font = "bold 15px sans-serif";
      const bw = Math.max(184, ctx.measureText(lbl).width + 26);
      ctx.fillStyle = "#334155"; ctx.strokeStyle = "#f87171"; ctx.lineWidth = 2.5;
      roundRect(ctx, 202 - bw / 2, 76, bw, 104, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fecaca"; ctx.textAlign = "center";
      ctx.fillText(lbl, 202, 134);
    }
    if (bagVis) {
      ctx.fillStyle = "#b45309"; roundRect(ctx, 414, 120, 128, 50, 10); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("💼 公事包", 478, 151);
    } else {
      const lbl = `⛔ 被「${vis.toBag.blocker}」遮擋`;
      ctx.font = "bold 15px sans-serif";
      const bw = Math.max(184, ctx.measureText(lbl).width + 26);
      ctx.fillStyle = "#334155"; ctx.strokeStyle = "#f87171"; ctx.lineWidth = 2.5;
      roundRect(ctx, 478 - bw / 2, 76, bw, 104, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fecaca"; ctx.textAlign = "center";
      ctx.fillText(lbl, 478, 134);
    }
    // 中央走道嬰兒車低位扶手輪廓（座位丙視角時在正中央前景，不遮擋左右鞋與包）
    if (seatIdx === 2 && ph.strollerX === 4) {
      ctx.fillStyle = "rgba(71,85,105,0.75)"; ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2;
      roundRect(ctx, 304, 158, 72, 28, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e2e8f0"; ctx.font = "bold 11.5px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("嬰兒車", 340, 176);
    }
    ctx.textAlign = "left";
  }

  $("s3-timeline").oninput = (e) => { stopS3Timer(); state.s3.phase = Number(e.target.value); renderS3(); };
  $("btn-s3-prev-ev").onclick = () => { playSfx("click"); stopS3Timer(); state.s3.phase = Math.max(0, state.s3.phase - 1); renderS3(); };
  $("btn-s3-next-ev").onclick = () => { playSfx("click"); stopS3Timer(); state.s3.phase = Math.min(7, state.s3.phase + 1); renderS3(); };
  $("btn-s3-play").onclick = () => {
    playSfx("click");
    if (s3PlayTimer) { stopS3Timer(); return; }
    if (state.s3.phase >= 7) state.s3.phase = 0;
    $("btn-s3-play").textContent = "⏸ 暫停";
    s3PlayTimer = setInterval(() => {
      state.s3.phase = Math.min(7, state.s3.phase + 1);
      renderS3();
      if (state.s3.phase >= 7) stopS3Timer();
    }, 900);
  };
  $("btn-s3-toggle-rays").onclick = () => { playSfx("click"); state.s3.showRays = !state.s3.showRays; renderS3(); };
  document.querySelectorAll("#s3-seat-group .pill-btn").forEach((b) => {
    b.onclick = () => { playSfx("click"); state.s3.seat = Number(b.dataset.seat); renderS3(); };
  });

  function tryMarkS3(which) {
    const expectedPhase = which === 1 ? 4 : 6;
    const label = which === 1 ? "第一次碰包" : "第二次碰包";
    if (state.s3.phase !== expectedPhase) {
      playSfx("warn");
      setFeedback("s3-feedback", `目前事件階段不是「${label}」，請先把滑桿調到「${label}」再圈選有效視野！`, "warn");
      return;
    }
    const vis = evalS3Visibility(state.s3.seat, state.s3.phase);
    const seat = S3_SEATS[state.s3.seat];
    if (!vis.canSeeBothAndLooking) {
      playSfx("warn");
      const reason = seat.lookMode === "phone" ? "乙持續低頭看手機，根本沒抬頭" :
                     seat.lookMode === "door" ? "丁全程看向另一側車門" :
                     (!vis.toShoe.clear ? `看鞋的視線被${vis.toShoe.blocker}擋住` : `看包的視線被${vis.toBag.blocker}擋住`);
      setFeedback("s3-feedback", `✗ 座位 ${seat.name} 在${label}無法作為完整目擊視角：${reason}。請切換其他乘客核對！`, "warn");
      return;
    }
    playSfx("ok");
    if (which === 1) state.s3.marked1 = true; else state.s3.marked2 = true;
    const doneBoth = state.s3.marked1 && state.s3.marked2;
    setFeedback("s3-feedback", doneBoth
      ? "✓ 兩次碰包都已驗證完成！只有座位丙（阿哲）在兩次碰包時視線全通且正看向事發區。但『有機會看到』不等於『真的看過』，請在下方聯繫阿哲當面求證！"
      : `✓ 已圈選「${label}」有效視野（座位丙）！請繼續切換到另一次碰包階段核對並圈選。`, "ok");
    renderS3();
    saveState();
  }
  $("btn-s3-mark-1").onclick = () => tryMarkS3(1);
  $("btn-s3-mark-2").onclick = () => tryMarkS3(2);

  $("btn-s3-xiaoyu").onclick = () => {
    playSfx("click");
    state.s3.askedXiaoyu = true;
    setFeedback("s3-xiaoyu-reply", "阿哲：「我朋友小宇以前也在松江三店上大夜班，常說半夜最容易碰到怪事，所以我特別留了聯絡資料給站務室。」", "info");
    saveState();
  };

  $("btn-s3-finish").onclick = () => {
    playSfx("ok");
    stopS3Timer();
    state.s3.done = true;
    saveState();
    playStoryScript(SCRIPT_S3_AZHE, "開放三鏡刻度對時（進入第四關）→", () => enterStage4(true), 3, "第三關 · 阿哲證詞");
  };

  function demoStage3() {
    state.s3.phase = 6;
    state.s3.seat = 2;
    state.s3.marked1 = true;
    state.s3.marked2 = true;
    addNote("s3_eyewitness");
    renderS3();
    setFeedback("s3-feedback", "▶ 已示範完成兩次碰包五人視角核對（甲戊各被箱擋、乙低頭滑手機、丁看另側門，唯獨丙因餘光見黃傘滾落抬頭且兩次視線全通）。請在下方與阿哲對話推進！", "ok");
    saveState();
    setTimeout(() => { const c = $("s3-azhe-card"); if (c && !c.hidden) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
  }
  $("btn-s3-autodemo").onclick = () => { playSfx("ok"); demoStage3(); };

  /* =========================================================================
   * 11. 第四關・捷運到底煞了幾次（三鏡同步零手算＋疊合方向＋核身報警＋結局一分支）
   * ========================================================================= */
  const SCRIPT_S4_OPEN = [
    {
      img: "platform_cctv.jpg", time: "00:46", loc: "站務室 · 三通道監控台", mood: "mood-cctv",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "現在開放三支監視器刻度。三個鏡頭起點不同但同速，我先找共同事件把畫面對齊聯播，再疊合鞋尖和包帶的移動方向。",
    },
  ];
  const SCRIPT_S4_REVEAL = [
    {
      img: "booth_confront.jpg", time: "00:49", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "進站煞車那麼晃，我右腳麻，不小心伸腳碰到地上的包包，順手撥一下不行嗎？",
    },
    {
      img: "metro_reflection.jpg", time: "00:49", loc: "詢問處監控螢幕",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "列車停穩十一秒後包才被勾走，而且畫面清清楚楚，林副理，你用的是左腳。",
    },
    {
      img: "chief_wu.jpg", time: "00:50", loc: "詢問處內側",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "要不要幫你叫救護車？感覺你腳麻的症狀有在移動。",
    },
    {
      img: "briefcase_lock.jpg", time: "00:51", loc: "詢問處桌面 · 核身開包",
      speaker: "陳小姐", roleClass: "speaker-ch", voice: "s4_ch_01",
      text: "謝謝你們幫我拿回公事包。等等，裡面的總價正本還在，但外袋夾層的單價明細不見了！",
    },
    {
      img: "chief_wu.jpg", time: "00:51", loc: "詢問處 · 通報警方",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "我立刻通報捷運警察。物主已經核實完畢，你要現在交接下班，還是跟我一起把失蹤的明細追回來？",
    },
  ];

  function enterStage4(withIntro) {
    const go = () => {
      showView("view-s4", 4, "第四關 · 三鏡同步對時");
      renderS4();
    };
    if (withIntro && !state.s4.done) {
      playStoryScript(SCRIPT_S4_OPEN, "開啟三鏡同步監控台 →", go, 4, "第四關 · 三鏡同步對時");
    } else {
      go();
    }
  }

  function renderS4() {
    const s4 = state.s4;
    $("s4-r-car").value = String(s4.tCar);
    $("s4-r-ref").value = String(s4.tRef);
    $("s4-r-plt").value = String(s4.tPlt);
    $("s4-t-car").textContent = `錄影 00:${String(s4.tCar).padStart(2, "0")}`;
    $("s4-t-ref").textContent = `錄影 00:${String(s4.tRef).padStart(2, "0")}`;
    $("s4-t-plt").textContent = `錄影 00:${String(s4.tPlt).padStart(2, "0")}`;

    drawS4Cam("s4-cv-car", "car", s4.tCar);
    drawS4Cam("s4-cv-ref", "ref", s4.tRef);
    drawS4Cam("s4-cv-plt", "plt", s4.tPlt);

    $("s4-chk-p1").textContent = (s4.pair1Done ? "✓ " : "☐ ") + "共同事件一（車廂↔倒影）";
    $("s4-chk-p1").classList.toggle("done", s4.pair1Done);
    $("s4-chk-p2").textContent = (s4.pair2Done ? "✓ " : "☐ ") + "共同事件二（倒影↔月台）";
    $("s4-chk-p2").classList.toggle("done", s4.pair2Done);

    const synced = s4.pair1Done && s4.pair2Done;
    $("s4-overlay-box").hidden = !synced;
    if (synced) {
      const vecNotes = {
        v1: "第一次（00:23:58）：列車停穩前 2 秒，鞋與包順減速方向微晃，這一下確實可由煞車解釋。",
        v2: "第二次（00:24:11）：列車早已停穩 11 秒、車門正開著！林副理用「左鞋」主動往回勾住包帶把包拖進對座底下。",
        bento: "✓ 已存檔留念：第四關畫面角落清楚拍到林副理的便當紙袋貼著「藍色一次性封條＋右緣半月形污點」，已寫入筆記本供後續比對！",
      };
      ["btn-s4-v1", "btn-s4-v2", "btn-s4-bento"].forEach((id) => {
        const key = id === "btn-s4-v1" ? "v1" : (id === "btn-s4-v2" ? "v2" : "bento");
        $(id).classList.toggle("active", s4.vecMode === key);
      });
      $("s4-vec-note").textContent = vecNotes[s4.vecMode] || vecNotes.v1;
      drawS4VectorCanvas();
    }
    $("s4-branch-card").hidden = !s4.judged;
  }

  function drawS4Cam(canvasId, cam, sec) {
    const cv = $(canvasId);
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#080e17"; ctx.fillRect(0, 0, W, H);
    // 疊入實景監視器底圖（倒影鏡水平翻轉呈現真實車窗倒影感）
    const bgKey = cam === "plt" ? "platform_cctv.jpg" : "metro_reflection.jpg";
    const bgIm = PHOTO_CACHE[bgKey];
    if (bgIm && bgIm.complete && bgIm.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.26;
      if (cam === "ref") { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.drawImage(bgIm, 0, 0, W, H);
      ctx.restore();
    }
    // 監控掃描線感
    ctx.fillStyle = "rgba(56,189,248,0.05)";
    for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);

    ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12px monospace";
    ctx.fillText(`REC  00:${String(sec).padStart(2, "0")}${cam === "ref" ? "  [鏡像]" : ""}`, 10, 18);

    // 畫清晰黃傘圖示輔助（不依賴紫色雨傘 emoji）
    const drawYellowUmbrella = (xLeft, y, blackCurvedHandle, flipped = false) => {
      ctx.save();
      if (flipped) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.strokeStyle = "#eab308"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(xLeft + 26, y); ctx.lineTo(xLeft + 146, y); ctx.stroke();
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.moveTo(xLeft + 146, y - 6); ctx.lineTo(xLeft + 162, y); ctx.lineTo(xLeft + 146, y + 6); ctx.closePath(); ctx.fill();
      if (blackCurvedHandle) {
        ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(xLeft + 16, y + 8, 10, Math.PI, 0, true); ctx.stroke();
        ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(xLeft + 16, y + 8, 10, Math.PI, 0, true); ctx.stroke();
      } else {
        ctx.strokeStyle = "#a16207"; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(xLeft + 26, y); ctx.lineTo(xLeft - 2, y); ctx.stroke();
      }
      ctx.restore();
    };

    if (cam === "car") {
      if (Math.abs(sec - 12) <= 1) {
        drawYellowUmbrella(62, 74, true, false);
        ctx.fillStyle = "#fde68a"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("黃傘落地（黑色彎把）· 阿哲未抬頭", 22, 108);
      } else if (Math.abs(sec - 18) <= 1) {
        drawYellowUmbrella(62, 74, false, false);
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(266, 44, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#bae6fd"; ctx.font = "bold 11.5px sans-serif";
        ctx.fillText("阿哲抬頭", 242, 70);
        ctx.fillStyle = "#6ee7b7"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("黃傘落地（木質直把）＋阿哲同框抬頭", 14, 108);
      } else {
        ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("車廂一般行駛中（滑動檢視異動事件）", 38, 68);
      }
    } else if (cam === "ref") {
      if (Math.abs(sec - 11) <= 1) {
        drawYellowUmbrella(62, 74, false, true);
        ctx.fillStyle = "#6ee7b7"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("🪞 倒影鏡像：木質直把黃傘落地", 46, 108);
      } else if (Math.abs(sec - 15) <= 1) {
        ctx.fillStyle = "#fde68a"; ctx.font = "bold 13.5px sans-serif";
        ctx.fillText("🪞 倒影：第一次碰包（列車減速）", 48, 70);
      } else if (Math.abs(sec - 28) <= 1) {
        ctx.fillStyle = "#ef4444"; roundRect(ctx, 215, 54, 26, 36, 5); ctx.fill();
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(228, 44, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#bae6fd"; ctx.font = "bold 12px sans-serif";
        ctx.fillText("紅衣小孩（剛過膝）", 174, 108);
        ctx.fillStyle = "#f87171"; ctx.font = "bold 13px sans-serif";
        ctx.fillText("🪞 第二次碰包！", 20, 70);
      } else if (Math.abs(sec - 30) <= 1) {
        ctx.fillStyle = "#dc2626"; roundRect(ctx, 212, 34, 30, 58, 5); ctx.fill();
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(227, 25, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fca5a5"; ctx.font = "bold 12px sans-serif";
        ctx.fillText("紅衣成人（身高齊扶手）", 152, 108);
      } else {
        ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("車窗倒影監控中（滑動檢視異動事件）", 38, 68);
      }
    } else {
      const realAbs = 24 * 60 + (sec - 23);
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 12px monospace";
      ctx.fillText(`站鐘 ${fmtSec00(realAbs)}`, 196, 18);
      if (sec < 23) {
        ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 13px sans-serif";
        ctx.fillText("🚆 列車進站減速中……", 78, 68);
      } else if (sec >= 23 && sec < 26) {
        ctx.fillStyle = "#34d399"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("🛑 列車完全停穩（第 23 秒 = 00:24:00）", 32, 68);
      } else if (Math.abs(sec - 34) <= 1) {
        ctx.fillStyle = "#ef4444"; roundRect(ctx, 145, 52, 26, 36, 5); ctx.fill();
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(158, 43, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#6ee7b7"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("🚶 月台門外：紅衣小孩（矮身）經過", 36, 108);
      } else {
        ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12.5px sans-serif";
        ctx.fillText("🚪 車門已於第 26 秒（00:24:03）開啟", 40, 68);
      }
    }
  }

  function setS4CamTime(cam, val) {
    const s4 = state.s4;
    if (cam === "car") {
      s4.tCar = Math.max(5, Math.min(36, val));
      if (s4.pair1Done) s4.tRef = Math.max(5, Math.min(36, s4.tCar - 7));
      if (s4.pair1Done && s4.pair2Done) s4.tPlt = Math.max(15, Math.min(42, s4.tRef + 6));
    } else if (cam === "ref") {
      s4.tRef = Math.max(5, Math.min(36, val));
      if (s4.pair1Done) s4.tCar = Math.max(5, Math.min(36, s4.tRef + 7));
      if (s4.pair2Done) s4.tPlt = Math.max(15, Math.min(42, s4.tRef + 6));
    } else if (cam === "plt") {
      s4.tPlt = Math.max(15, Math.min(42, val));
      if (s4.pair2Done) {
        s4.tRef = Math.max(5, Math.min(36, s4.tPlt - 6));
        if (s4.pair1Done) s4.tCar = Math.max(5, Math.min(36, s4.tRef + 7));
      }
    }
    renderS4();
  }

  $("s4-r-car").oninput = (e) => setS4CamTime("car", Number(e.target.value));
  $("s4-r-ref").oninput = (e) => setS4CamTime("ref", Number(e.target.value));
  $("s4-r-plt").oninput = (e) => setS4CamTime("plt", Number(e.target.value));
  document.querySelectorAll(".mini-nudge button").forEach((b) => {
    b.onclick = () => {
      playSfx("click");
      const d = Number(b.dataset.d);
      if (b.dataset.cam === "car") setS4CamTime("car", state.s4.tCar + d);
      if (b.dataset.cam === "ref") setS4CamTime("ref", state.s4.tRef + d);
      if (b.dataset.cam === "plt") setS4CamTime("plt", state.s4.tPlt + d);
    };
  });

  // 標記共同事件一（車廂 18s 木把黃傘 ↔ 倒影 11s 木把黃傘），錯配黑把時只顯畫面矛盾不報偏移量！
  $("btn-s4-mark-pair1").onclick = () => {
    const { tCar, tRef } = state.s4;
    if (Math.abs(tCar - 12) <= 1 && Math.abs(tRef - 11) <= 1) {
      playSfx("warn");
      setFeedback("s4-feedback", "✗ 畫面矛盾！車廂鏡這把是「黑色彎把」且阿哲還沒抬頭，倒影鏡卻是「木質直把」——這兩把傘不是同一件事件，請繼續往後找！", "warn");
      return;
    }
    if (Math.abs(tCar - 18) <= 1 && Math.abs(tRef - 11) <= 1) {
      playSfx("ok");
      state.s4.tCar = 18; state.s4.tRef = 11;
      state.s4.pair1Done = true;
      setFeedback("s4-feedback", "✓ 車廂鏡與倒影鏡已透過「木質直把黃傘落地＋阿哲抬頭同框」成功對齊並自動連動！接下來請對齊倒影鏡與月台鏡的紅衣路人。", "ok");
      renderS4();
      saveState();
      return;
    }
    playSfx("warn");
    setFeedback("s4-feedback", "✗ 兩支畫面目前看不到同一個共同物件事件。請分別調動車廂鏡與倒影鏡，對齊同一把「木質直把黃傘」落地瞬間。", "warn");
  };

  // 標記共同事件二（倒影 28s 紅衣小孩 ↔ 月台 34s 紅衣小孩）：先判小孩（含 27..29s），再判成人（30..31s）！
  $("btn-s4-mark-pair2").onclick = () => {
    const { tRef, tPlt } = state.s4;
    if (Math.abs(tRef - 28) <= 1 && Math.abs(tPlt - 34) <= 1) {
      playSfx("ok");
      state.s4.tRef = 28; state.s4.tPlt = 34;
      if (state.s4.pair1Done) state.s4.tCar = 35;
      state.s4.pair2Done = true;
      setFeedback("s4-feedback", "✓ 三鏡同步完成！系統已自動換算共同真實時刻：首次碰包 00:23:58、列車停穩 00:24:00、開門 00:24:03、第二次碰包 00:24:11！請在下方檢視方向疊合與便當紙袋。", "ok");
      renderS4();
      saveState();
      return;
    }
    if (tRef >= 30 && tRef <= 31 && Math.abs(tPlt - 34) <= 1) {
      playSfx("warn");
      setFeedback("s4-feedback", "✗ 畫面矛盾！倒影鏡這位紅衣路人身高齊扶手是「成人」，月台鏡走過的卻是剛過膝蓋的「小孩」，不是同一人！", "warn");
      return;
    }
    playSfx("warn");
    setFeedback("s4-feedback", "✗ 倒影鏡與月台鏡目前對不上同一個紅衣路人經過事件。注意區分紅衣小孩與紅衣成人的身高差異。", "warn");
  };

  function drawS4VectorCanvas() {
    const cv = $("s4-vec-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const mode = state.s4.vecMode;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#0a111c"; ctx.fillRect(0, 0, W, H);

    if (mode === "bento") {
      // 角落便當紙袋：藍色一次性封條＋右緣半月形污點（緊貼封條右緣，與文案完全一致）
      ctx.fillStyle = "#9c7448"; roundRect(ctx, 215, 58, 250, 195, 12); ctx.fill();
      ctx.fillStyle = "#2563eb"; roundRect(ctx, 290, 44, 100, 46, 6); ctx.fill();
      ctx.strokeStyle = "#93c5fd"; ctx.lineWidth = 2; ctx.strokeRect(290, 44, 100, 46);
      // 右緣半月形污點（位於藍色封條右緣 x=388 處向內凹弧）
      ctx.save();
      ctx.beginPath(); ctx.rect(290, 44, 100, 46); ctx.clip();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath(); ctx.arc(388, 67, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2563eb";
      ctx.beginPath(); ctx.arc(395, 67, 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🍱 第四關留存影像：林副理膝旁便當紙袋", 340, 28);
      ctx.fillStyle = "#fef3c7"; ctx.font = "bold 14px sans-serif";
      ctx.fillText("袋口貼著「藍色一次性封條」，右緣有一處明顯「半月形污點」", 340, 274);
      ctx.textAlign = "left";
      return;
    }

    const isSecond = mode === "v2";
    ctx.fillStyle = "#132033"; ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = isSecond ? "#f87171" : "#7dd3fc";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(isSecond ? "00:24:11（列車停穩後 11 秒・車門開啟中・完全靜止）" : "00:23:58（列車停穩前 2 秒・進站煞車減速中）", 18, 28);

    // 列車方向箭頭
    ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 13px sans-serif";
    ctx.fillText(isSecond ? "列車狀態：■ 靜止（無煞車慣性）" : "列車慣性方向：────▶（往右減速慣性）", 22, 74);

    // 公事包與包帶
    ctx.fillStyle = "#92400e"; roundRect(ctx, 350, 128, 125, 76, 10); ctx.fill();
    ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(350, 166, 22, Math.PI / 2, (3 * Math.PI) / 2); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "bold 14px sans-serif"; ctx.fillText("M-1108", 384, 172);

    // 林的鞋尖（左鞋）與方向向量
    ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#f87171"; ctx.lineWidth = 3;
    roundRect(ctx, isSecond ? 255 : 220, 146, 86, 40, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fee2e2"; ctx.font = "bold 13px sans-serif";
    ctx.fillText("林的左鞋", isSecond ? 268 : 233, 171);

    // 移動方向粗箭頭
    ctx.strokeStyle = isSecond ? "#f87171" : "#38bdf8"; ctx.lineWidth = 6;
    ctx.beginPath();
    if (!isSecond) {
      ctx.moveTo(260, 226); ctx.lineTo(445, 226);
      ctx.lineTo(430, 214); ctx.moveTo(445, 226); ctx.lineTo(430, 238);
    } else {
      ctx.moveTo(430, 226); ctx.lineTo(235, 226);
      ctx.lineTo(250, 214); ctx.moveTo(235, 226); ctx.lineTo(250, 238);
    }
    ctx.stroke();
    ctx.fillStyle = isSecond ? "#fecaca" : "#bae6fd"; ctx.font = "bold 14px sans-serif";
    ctx.fillText(isSecond ? "◀── 左鞋鞋尖主動「往回勾住包帶」將包拖進對座下！" : "──▶ 順列車減速方向微晃（可由進站煞車解釋）", 125, 265);
  }

  $("btn-s4-v1").onclick = () => {
    playSfx("click"); state.s4.vecMode = "v1";
    ["btn-s4-v1", "btn-s4-v2", "btn-s4-bento"].forEach((id) => $(id).classList.toggle("active", id === "btn-s4-v1"));
    $("s4-vec-note").textContent = "第一次（00:23:58）：列車停穩前 2 秒，鞋與包順減速方向微晃，這一下確實可由煞車解釋。";
    drawS4VectorCanvas();
  };
  $("btn-s4-v2").onclick = () => {
    playSfx("click"); state.s4.vecMode = "v2";
    ["btn-s4-v1", "btn-s4-v2", "btn-s4-bento"].forEach((id) => $(id).classList.toggle("active", id === "btn-s4-v2"));
    $("s4-vec-note").textContent = "第二次（00:24:11）：列車早已停穩 11 秒、車門正開著！林副理用「左鞋」主動往回勾住包帶把包拖進對座底下。";
    drawS4VectorCanvas();
  };
  $("btn-s4-bento").onclick = () => {
    playSfx("ok"); state.s4.vecMode = "bento"; state.s4.sawBento = true;
    addNote("s4_bento_seal");
    ["btn-s4-v1", "btn-s4-v2", "btn-s4-bento"].forEach((id) => $(id).classList.toggle("active", id === "btn-s4-bento"));
    $("s4-vec-note").textContent = "✓ 已存檔留念：第四關畫面角落清楚拍到林副理的便當紙袋貼著「藍色一次性封條＋半月形污點」，已寫入筆記本供後續比對！";
    drawS4VectorCanvas();
    saveState();
  };

  document.querySelectorAll("#s4-judge-btns button[data-s4j]").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.s4j === "second") {
        playSfx("ok");
        state.s4.judged = true;
        addNote("s4_sync_hook");
        addNote("s4_bento_seal");
        setFeedback("s4-judge-fb", "✓ 判斷精準！停穩 11 秒後左鞋主動回勾直接推翻煞車說法，且嚴守界限尚未斷言已拿走文件。", "ok");
        saveState();
        playStoryScript(SCRIPT_S4_REVEAL, "決定是否繼續追查失蹤明細 →", () => {
          showView("view-s4", 4, "第四關 · 核身與抉擇");
          renderS4();
        }, 4, "第四關 · 核身與報警");
      } else {
        playSfx("warn");
        setFeedback("s4-judge-fb", "✗ 再核對一次共同時刻與證據界限：第一次在停穩前 2 秒可由煞車解釋，且勾包影像還不能直接斷言「已拿走文件」。", "warn");
      }
    };
  });

  $("btn-s4-continue").onclick = () => {
    playSfx("ok");
    state.s4.done = true;
    saveState();
    enterStage5(true);
  };
  $("btn-s4-early-ask").onclick = () => {
    playSfx("click");
    $("s4-early-confirm").hidden = false;
  };
  $("btn-s4-early-cancel").onclick = () => {
    playSfx("click");
    $("s4-early-confirm").hidden = true;
  };
  $("btn-s4-early-go").onclick = () => {
    playSfx("chime");
    state.s4.done = true;
    saveState();
    enterEnding(1);
  };

  function demoStage4(playReveal = false) {
    state.s4.tCar = 35; state.s4.tRef = 28; state.s4.tPlt = 34;
    state.s4.pair1Done = true; state.s4.pair2Done = true;
    state.s4.vecMode = "v2"; state.s4.sawBento = true;
    state.s4.judged = true;
    addNote("s4_sync_hook");
    addNote("s4_bento_seal");
    saveState();
    if (playReveal) {
      // 故事模式補播高潮配音對峙，避免錯過「右腳麻／左腳」名場面
      playStoryScript(SCRIPT_S4_REVEAL, "決定是否繼續追查失蹤明細 →", () => {
        showView("view-s4", 4, "第四關 · 核身與抉擇");
        renderS4();
        setTimeout(() => { const c = $("s4-branch-card"); if (c && !c.hidden) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
      }, 4, "第四關 · 核身與報警");
    } else {
      renderS4();
      setFeedback("s4-feedback", "▶ 已示範完成三鏡對時（木把黃傘 18s↔11s、紅衣小孩 28s↔34s）與 00:24:11 左鞋回勾疊合！請在下方決定提早交接或繼續第五關。", "ok");
      setTimeout(() => { const c = $("s4-branch-card"); if (c && !c.hidden) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    }
  }
  $("btn-s4-autodemo").onclick = () => { playSfx("ok"); demoStage4(true); };

  /* =========================================================================
   * 12. 第五關・站在鏡頭看不見的地方（嚴守修正三：只跳路線、絕不跳鏡面！）
   * ========================================================================= */
  const SCRIPT_S5_OPEN = [
    {
      img: "platform_cctv.jpg", time: "00:52", loc: "站務室 · 站內平面圖", mood: "mood-cctv",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "先照站內感測紀錄推演林副理下車後的路線，確認他到底在中途哪裡停了整整十五秒。",
    },
    {
      img: "chief_wu.jpg", time: "00:52", loc: "站務室",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "想省時間也可以叫我直接帶路去寄物櫃，不過後面那段雙重反射，還是得靠你自己跟著白紙走。",
    },
  ];
  const SCRIPT_S5_CLOSE = [
    {
      img: "station.jpg", time: "00:55", loc: "站務室 · 反射影像定格",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "柱子雖然擋住正面，但鏡頭先撞上固定斜面飾板、再打進半透展示玻璃，直穿看見旅客傳單，反射剛好照出柱後的林副理。",
    },
    {
      img: "booth_confront.jpg", time: "00:55", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "我明明站在柱子後面，你們怎麼可能看得到？",
    },
    {
      img: "chief_wu.jpg", time: "00:56", loc: "詢問處內側",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "你剛才不是說，下車就直接走來詢問處嗎？現在影像只證實白物從西裝移向雨傘，我們還得查清楚車上的聲音。",
    },
  ];

  // 正本 3×4 北上站圖（3 排 × 4 列）
  const S5_GRID = [
    ["月台", "書報攤", "電梯", "出口"],
    ["花店", "寄物櫃", "休息區", "超商"],
    ["廁所", "售票機", "飲料機", "詢問處"],
  ];

  function enterStage5(withIntro) {
    const go = () => {
      showView("view-s5", 5, "第五關 · 追蹤與雙重反射");
      renderS5();
    };
    if (withIntro && state.s5.partAStatus === "none") {
      playStoryScript(SCRIPT_S5_OPEN, "進入站內路線追蹤 →", go, 5, "第五關 · 追蹤與雙重反射");
    } else {
      go();
    }
  }

  function renderS5(skipAutoScroll = false) {
    const s5 = state.s5;
    const partADone = s5.partAStatus !== "none";
    const solvedPath = ["0,0", "0,1", "1,1", "1,2", "1,3", "2,3"];
    const gridEl = $("s5-map-grid");
    gridEl.innerHTML = "";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const key = `${r},${c}`;
        const label = S5_GRID[r][c];
        const b = document.createElement("button");
        b.type = "button";
        b.className = "map-cell";
        if (r === 0 && c === 0) b.classList.add("start");
        if (r === 2 && c === 3) b.classList.add("end");
        const tIdx = s5.turns.indexOf(key);
        if (tIdx !== -1) b.classList.add("turned");
        if (partADone && solvedPath.includes(key)) {
          b.classList.add(key === "1,1" ? "stopped" : "visited");
        }
        b.dataset.rc = key;
        const badge = (r === 0 && c === 0) ? "起點" :
                      (r === 2 && c === 3) ? "終點" :
                      (partADone && key === "1,1" ? "停15秒" :
                      (tIdx !== -1 ? `轉彎 #${tIdx + 1}` : ""));
        b.innerHTML = `<span>${label}</span>${badge ? `<span class="cell-badge">${badge}</span>` : ""}`;
        b.onclick = () => {
          if (s5.partAStatus !== "none") return;
          if ((r === 0 && c === 0) || (r === 2 && c === 3)) {
            playSfx("warn");
            setFeedback("s5-feedback-a", "起點（月台）與終點（詢問處）不需放轉彎標記，請點選中途 3 個轉彎格。", "warn");
            return;
          }
          playSfx("click");
          const i = s5.turns.indexOf(key);
          if (i !== -1) s5.turns.splice(i, 1);
          else if (s5.turns.length < 3) s5.turns.push(key);
          else {
            setFeedback("s5-feedback-a", "最多放置 3 個轉彎標記，可再點已標記的格子取消或按「清除標記」。", "info");
            return;
          }
          renderS5();
        };
        gridEl.appendChild(b);
      }
    }
    $("s5-turns-readout").textContent = `已放置轉彎標記：${s5.turns.length} / 3`;

    // 嚴守修正三：前段完成（自行或老吳帶路）即鎖定前段按鈕防止誤覆寫，並停留在後半段鏡面關卡！
    $("btn-s5-wu-guide").disabled = partADone;
    $("btn-s5-run-path").disabled = partADone;
    $("btn-s5-reset-path").disabled = partADone;
    if (partADone) {
      $("s5-part-b").hidden = false;
      renderS5B();
      // 若前段已完成、後段未解且未跳過自動捲動，捲動對焦到後半段鏡面主機關方便手機操作
      if (s5.partBStatus === "none" && !skipAutoScroll) {
        setTimeout(() => {
          const el = $("s5-part-b");
          if (el && !el.hidden) el.scrollIntoView({ behavior: "instant", block: "start" });
        }, 40);
      }
    } else {
      $("s5-part-b").hidden = true;
    }
  }

  // 模擬剪影依 3 個轉彎點從月台(0,0)走 5 段到詢問處(2,3)
  function evaluateS5Path(turns) {
    if (turns.length !== 3) return { ok: false, msg: "請先放滿 3 個轉彎標記再讓剪影走一次。" };
    const pts = ["0,0", ...turns, "2,3"].map((k) => k.split(",").map(Number));
    const dirs = [];
    const cells = ["0,0"];
    for (let i = 0; i < pts.length - 1; i++) {
      const [r1, c1] = pts[i];
      const [r2, c2] = pts[i + 1];
      if (r1 !== r2 && c1 !== c2) {
        return { ok: false, msg: `第 ${i + 1} 段無法直線相鄰通行（${S5_GRID[r1][c1]} → ${S5_GRID[r2][c2]} 必須同排或同列）。` };
      }
      const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
      const steps = Math.abs(r2 - r1) + Math.abs(c2 - c1);
      if (steps === 0) return { ok: false, msg: "轉彎標記不能重複放在同一格。" };
      const dName = dr === 1 ? "南" : (dr === -1 ? "北" : (dc === 1 ? "東" : "西"));
      for (let s = 1; s <= steps; s++) {
        dirs.push(dName);
        cells.push(`${r1 + dr * s},${c1 + dc * s}`);
      }
    }
    if (dirs.length !== 5) {
      return { ok: false, cells, msg: `剪影走了 ${dirs.length} 段（${dirs.join("")}），但感測紀錄顯示一共只有 5 段相鄰直行！` };
    }
    if (dirs[0] !== "東") {
      return { ok: false, cells, msg: `剪影首段向「${dirs[0]}」，但紀錄顯示首段應向「東」！` };
    }
    let turnCount = 0;
    for (let i = 1; i < dirs.length; i++) if (dirs[i] !== dirs[i - 1]) turnCount++;
    if (turnCount !== 3) {
      return { ok: false, cells, msg: `路徑「${dirs.join("")}」共轉彎 ${turnCount} 次，不符合「共轉三次」紀錄！` };
    }
    if (dirs[2] !== dirs[3]) {
      return {
        ok: false, cells, conflictCell: cells[3],
        msg: `衝突！路徑「${dirs.join("")}」雖然也轉了 3 次，但第 3 段（${dirs[2]}）與第 4 段（${dirs[3]}）方向不同，不符合「三四段同向直行」紀錄！`,
      };
    }
    // 正解：東南東東南 → 第 2 段結束在 cells[2] = 1,1（寄物櫃）
    return { ok: true, cells, dirs, stopCell: cells[2] };
  }

  $("btn-s5-run-path").onclick = () => {
    const res = evaluateS5Path(state.s5.turns);
    document.querySelectorAll("#s5-map-grid .map-cell").forEach((c) => c.classList.remove("visited", "stopped", "conflict"));
    if (res.cells) {
      res.cells.forEach((rc) => {
        const el = document.querySelector(`#s5-map-grid .map-cell[data-rc="${rc}"]`);
        if (el) el.classList.add("visited");
      });
    }
    if (!res.ok) {
      playSfx("warn");
      if (res.conflictCell) {
        const el = document.querySelector(`#s5-map-grid .map-cell[data-rc="${res.conflictCell}"]`);
        if (el) el.classList.add("conflict");
      }
      setFeedback("s5-feedback-a", "✗ " + res.msg, "warn");
      return;
    }
    playSfx("ok");
    const stopEl = document.querySelector(`#s5-map-grid .map-cell[data-rc="${res.stopCell}"]`);
    if (stopEl) stopEl.classList.add("stopped");
    state.s5.partAStatus = "self";
    addNote("s5_route");
    setFeedback("s5-feedback-a", "✓ 剪影驗證吻合「東南東東南」！第 2 段結束停在「寄物櫃」整整 15 秒。已開啟下方後半段主機關「跟著白紙走」！（後半段提示獨立從零起算）", "ok");
    renderS5();
    saveState();
  };

  $("btn-s5-reset-path").onclick = () => {
    playSfx("click");
    if (state.s5.partAStatus !== "none") return;
    state.s5.turns = [];
    setFeedback("s5-feedback-a", "已清除轉彎標記，請重新點選 3 個轉彎格。");
    renderS5();
  };

  $("btn-s5-check-locker").onclick = () => {
    playSfx("click");
    state.s5.checkedLocker = true;
    setFeedback("s5-feedback-a", "🔐 查詢寄物櫃紀錄（不懲罰）：00:27:02～00:27:17 所有寄物櫃開門紀錄「全空」，但系統異常日誌記錄角落斜面不鏽鋼飾板曾有微幅反光晃動！", "info");
    saveState();
  };

  // 嚴守修正三：「請老吳帶路」只協助前段，帶到寄物櫃即交還操作權；後半段完全從未解狀態開始、提示獨立！
  function runWuGuideStage5A(alsoDemoB) {
    if (state.s5.partAStatus === "self" && !alsoDemoB) return; // 自行完成不可被誤覆寫成帶路
    playSfx("ok");
    state.s5.turns = ["0,1", "1,1", "1,3"]; // 書報攤、寄物櫃、超商 → 東南東東南
    if (state.s5.partAStatus !== "self") state.s5.partAStatus = "wu_guided";
    addNote("s5_route");
    renderS5(alsoDemoB);
    setFeedback("s5-feedback-a", "🧭 老吳帶路完成：正確路線為「東南東東南」，已標記停留 15 秒的「寄物櫃」並交還操作權！後半段鏡面關卡維持未解狀態，提示等級完全獨立，不扣分不鎖結局。", "ok");
    saveState();
    if (alsoDemoB) demoStage5B();
  }
  $("btn-s5-wu-guide").onclick = () => runWuGuideStage5A(false);

  // 5B：4×5 固定鏡面平面圖（完全不可移動任何鏡面！）
  // 第0列: 空 空 旅客 空 空
  // 第1列: 林 空 ＼  空 路人
  // 第2列: 柱 空 空  空 空
  // 第3列: 鏡→ 空 ／  空 空
  const S5_OPTICS_NODES = [
    { id: "3,0", r: 3, c: 0, label: "鏡→",  sub: "固定鏡頭", kind: "cam" },
    { id: "3,2", r: 3, c: 2, label: "／",   sub: "斜面飾板(固定)", kind: "mirror1" },
    { id: "1,2", r: 1, c: 2, label: "＼",   sub: "半透玻璃(固定)", kind: "glass" },
    { id: "0,2", r: 0, c: 2, label: "旅客", sub: "手持白傳單", kind: "traveler" },
    { id: "1,0", r: 1, c: 0, label: "林",   sub: "柱後盲區", kind: "lin" },
    { id: "2,0", r: 2, c: 0, label: "柱",   sub: "實心遮擋柱", kind: "pillar" },
    { id: "1,4", r: 1, c: 4, label: "路人", sub: "右側經過", kind: "passer" },
  ];

  function renderS5B() {
    drawS5OpticsCanvas();
    const s5 = state.s5;
    $("s5-replay-box").hidden = !s5.rayDone;
    if (s5.rayDone) renderS5Replay();
  }

  function cellCenterOptics(r, c, W, H) {
    const padX = 54, padY = 34;
    const cw = (W - padX * 2) / 5;
    const ch = (H - padY * 2) / 4;
    return { x: padX + (c + 0.5) * cw, y: padY + (r + 0.5) * ch, cw, ch };
  }

  function drawS5OpticsCanvas() {
    const cv = $("s5-optics-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#080e18"; ctx.fillRect(0, 0, W, H);

    // 畫 4×5 淡格線
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const { x, y, cw, ch } = cellCenterOptics(r, c, W, H);
        ctx.strokeStyle = "rgba(148,163,184,0.18)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x - cw / 2 + 3, y - ch / 2 + 3, cw - 6, ch - 6);
      }
    }

    // 畫玩家已連接的光路
    const path = state.s5.rayPath;
    if (path.length >= 2) {
      ctx.lineWidth = 4;
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i].split(",").map(Number);
        const b = path[i + 1].split(",").map(Number);
        // 若從玻璃同時分出旅客與林，讓兩支都從 1,2 出發
        const fromId = (path[i] === "0,2" && path[i + 1] === "1,0") || (path[i] === "1,0" && path[i + 1] === "0,2")
          ? [1, 2] : a;
        const p1 = cellCenterOptics(fromId[0], fromId[1], W, H);
        const p2 = cellCenterOptics(b[0], b[1], W, H);
        ctx.strokeStyle = path[i + 1] === "1,0" ? "#f5c451" : "#38bdf8";
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
    }

    // 畫 7 個固定節點
    S5_OPTICS_NODES.forEach((nd) => {
      const { x, y, cw, ch } = cellCenterOptics(nd.r, nd.c, W, H);
      const inPath = path.includes(nd.id);
      ctx.fillStyle = nd.kind === "pillar" ? "#334155" :
                      (inPath ? "#1a2e45" : "#111b2c");
      ctx.strokeStyle = nd.kind === "pillar" ? "#64748b" :
                        (inPath ? "#f5c451" : "#475569");
      ctx.lineWidth = inPath ? 3 : 2;
      roundRect(ctx, x - cw / 2 + 8, y - ch / 2 + 8, cw - 16, ch - 16, 9);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = nd.kind === "mirror1" || nd.kind === "glass" ? "#fde68a" : "#f8fafc";
      ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(nd.label, x, y + 2);
      ctx.fillStyle = "#cbd5e1"; ctx.font = "11px sans-serif";
      ctx.fillText(nd.sub, x, y + 22);
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 12.5px sans-serif";
    ctx.fillText("點擊節點依序追蹤光路（所有鏡面皆固定不可移動）", 18, 22);
    ctx.fillStyle = "#fde68a"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "right";
    ctx.fillText("↑北  →東", W - 18, 22);
    ctx.textAlign = "left";
  }

  // 支援單指點按與手指拖曳連點光路（防連發音效＋支援 pointercancel）
  let lastOpticsHitId = null;
  function handleOpticsPointer(ev) {
    if (state.s5.rayDone) return;
    const cv = $("s5-optics-canvas");
    const rect = cv.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * cv.width;
    const py = ((ev.clientY - rect.top) / rect.height) * cv.height;
    for (const nd of S5_OPTICS_NODES) {
      const { x, y, cw, ch } = cellCenterOptics(nd.r, nd.c, cv.width, cv.height);
      if (Math.abs(px - x) <= cw / 2 - 4 && Math.abs(py - y) <= ch / 2 - 4) {
        if (lastOpticsHitId === nd.id) return;
        lastOpticsHitId = nd.id;
        if (nd.kind === "pillar") {
          playSfx("warn");
          setFeedback("s5-optics-fb", "柱子是實心遮擋物，鏡頭無法直接穿過柱子看到柱後的林副理！請改沿往東的固定飾板找反射。", "warn");
          return;
        }
        const path = state.s5.rayPath;
        if (path[path.length - 1] !== nd.id && !path.includes(nd.id)) {
          playSfx("click");
          path.push(nd.id);
          drawS5OpticsCanvas();
          setFeedback("s5-optics-fb", `已連結節點：${path.map((id) => S5_OPTICS_NODES.find((n) => n.id === id).label).join(" → ")}`, "info");
        }
        return;
      }
    }
    lastOpticsHitId = null;
  }
  let opticsDragging = false;
  $("s5-optics-canvas").addEventListener("pointerdown", (e) => { opticsDragging = true; lastOpticsHitId = null; handleOpticsPointer(e); });
  $("s5-optics-canvas").addEventListener("pointermove", (e) => { if (opticsDragging) handleOpticsPointer(e); });
  window.addEventListener("pointerup", () => { opticsDragging = false; lastOpticsHitId = null; });
  window.addEventListener("pointercancel", () => { opticsDragging = false; lastOpticsHitId = null; });

  $("btn-s5-ray-undo").onclick = () => {
    playSfx("click");
    if (state.s5.rayPath.length > 1 && !state.s5.rayDone) {
      state.s5.rayPath.pop();
      drawS5OpticsCanvas();
    }
  };
  $("btn-s5-ray-clear").onclick = () => {
    playSfx("click");
    if (!state.s5.rayDone) {
      state.s5.rayPath = ["3,0"];
      drawS5OpticsCanvas();
      setFeedback("s5-optics-fb", "已重置光路起點（鏡→）。");
    }
  };
  $("btn-s5-ray-verify").onclick = () => {
    const p = state.s5.rayPath;
    if (p.includes("1,4")) {
      playSfx("warn");
      setFeedback("s5-optics-fb", "✗ 半透展示玻璃方向為「＼」，來自南方的光線直穿向北（旅客）、反射向西（林），不會折向東邊路人！", "warn");
      return;
    }
    const hasCore = p[0] === "3,0" && p[1] === "3,2" && p[2] === "1,2" && p.includes("0,2") && p.includes("1,0");
    if (!hasCore) {
      playSfx("warn");
      setFeedback("s5-optics-fb", "✗ 光路尚未完整！請從「鏡→」向東連到「／ 斜面飾板」→ 轉北連到「＼ 半透玻璃」→ 並同時連出直穿「旅客」與反射「林」兩條路。", "warn");
      return;
    }
    playSfx("ok");
    state.s5.rayDone = true;
    setFeedback("s5-optics-fb", "✓ 雙重光路成立！這都是原本錄影就能看到的真實角度（未移動任何設備）。請在下方檢視 15 秒雙層反射回放！", "ok");
    renderS5B();
    saveState();
  };

  // 5B 15秒雙重反射回放（第 4 秒西裝取白物、第 7 秒背板遮旅客、第 9 秒旅客從另側露出仍拿傳單、第 12 秒白物移向深藍傘）
  let s5PlayTimer = null;
  function stopS5ReplayTimer() {
    if (s5PlayTimer) { clearInterval(s5PlayTimer); s5PlayTimer = null; }
    $("btn-s5-play-r").textContent = "▶ 播放";
  }

  function renderS5Replay() {
    const s5 = state.s5;
    const sec = s5.replaySec;
    const prevSec = typeof s5.lastReplaySec === "number" ? s5.lastReplaySec : sec;
    s5.lastReplaySec = sec;
    $("s5-time-slider").value = String(sec);
    $("s5-time-readout").textContent = `回放秒數：第 ${sec} 秒 / 15 秒（00:27:${String(2 + sec).padStart(2, "0")}）`;
    $("btn-s5-split-toggle").textContent = s5.splitLayers ? "分層：開" : "分層：關";
    $("btn-s5-split-toggle").setAttribute("aria-pressed", String(s5.splitLayers));

    // 快速滑過第 7..8 秒或第 9..11 秒區間時一併計入觀察紀錄
    const rLo = Math.min(prevSec, sec), rHi = Math.max(prevSec, sec);
    if ((sec >= 7 && sec <= 8) || (rLo <= 8 && rHi >= 7)) s5.sawBoard7 = true;
    if ((sec >= 9 && sec <= 11) || (rLo <= 11 && rHi >= 9)) s5.sawFlyer9 = true;

    const cv = $("s5-replay-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#080d16"; ctx.fillRect(0, 0, W, H);

    // 上下分層（全寬 680px），確保手機畫面文字清晰無重疊！
    const drawTransmission = (oy, h) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, oy, W, h); ctx.clip();
      ctx.fillStyle = "#0f1c2e"; ctx.fillRect(0, oy, W, h);
      ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 15px sans-serif";
      ctx.fillText("直穿層｜玻璃後方旅客（手持白傳單）", 16, oy + 24);

      const boardClosed = sec >= 7 && sec < 9;
      if (boardClosed) {
        ctx.fillStyle = "#1e293b"; ctx.fillRect(28, oy + 38, W - 56, h - 54);
        ctx.strokeStyle = "#f5c451"; ctx.lineWidth = 2.5; ctx.strokeRect(28, oy + 38, W - 56, h - 54);
        ctx.fillStyle = "#fde68a"; ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("▼ 展示背板滑下，暫時隔開旅客視野！", W / 2, oy + h * 0.52);
        ctx.font = "14px sans-serif"; ctx.fillStyle = "#cbd5e1";
        ctx.fillText("旅客手持的白傳單暫時從直穿層消失", W / 2, oy + h * 0.72);
        ctx.textAlign = "left";
      } else {
        const px = sec >= 9 ? W - 180 : W * 0.34;
        const headY = oy + Math.min(72, h * 0.38);
        ctx.fillStyle = "#475569"; ctx.beginPath(); ctx.arc(px + 25, headY, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(px + 7, headY + 18, 36, Math.min(64, h - 98));
        ctx.fillStyle = "#e2e8f0"; ctx.fillRect(px + 48, headY + 26, 36, 44);
        ctx.fillStyle = "#0f172a"; ctx.font = "bold 12px sans-serif"; ctx.fillText("傳單", px + 54, headY + 52);
        if (sec >= 9) {
          ctx.fillStyle = "#a7f3d0"; ctx.font = "bold 14px sans-serif";
          ctx.fillText("旅客從展示板另側露出，白傳單始終握在手中！", 16, oy + h - 14);
        }
      }
      ctx.restore();
    };

    const drawReflection = (oy, h, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.rect(0, oy, W, h); ctx.clip();
      ctx.fillStyle = alpha < 1 ? "rgba(24,18,12,0.42)" : "#131824";
      ctx.fillRect(0, oy, W, h);
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 15px sans-serif";
      ctx.fillText("反射層｜柱後西裝人物（銀錶・深藍長傘）", 16, alpha < 1 ? oy + 48 : oy + 24);

      const cx = W * 0.48;
      const bodyTop = oy + (alpha < 1 ? 82 : 44);
      const bodyH = Math.min(104, h - 78);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(cx - 88, bodyTop, 80, bodyH);
      // 銀錶高光
      ctx.fillStyle = "#e2e8f0"; ctx.fillRect(cx - 32, bodyTop + 44, 18, 12);
      ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 13px sans-serif"; ctx.fillText("⌚銀錶", cx - 42, bodyTop + 76);
      // 深藍長傘
      ctx.fillStyle = "#1e3a8a"; ctx.fillRect(cx + 76, bodyTop - 4, 28, bodyH + 12);
      ctx.strokeStyle = "#60a5fa"; ctx.lineWidth = 2; ctx.strokeRect(cx + 76, bodyTop - 4, 28, bodyH + 12);
      ctx.fillStyle = "#bfdbfe"; ctx.font = "bold 13px sans-serif"; ctx.fillText("☂深藍長傘", cx + 112, bodyTop + 56);

      // 白物隨秒數移動：第 4 秒在西裝內袋出現 → 4..12 秒漸移向深藍傘 → 12 秒塞入傘摺！
      if (sec >= 3) {
        const p = Math.max(0, Math.min(1, (sec - 4) / 8));
        const wx = (cx - 52) + p * 124;
        const wy = bodyTop + 26 + Math.sin(p * Math.PI) * -14;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(wx, wy, 30, 38);
        ctx.strokeStyle = "#f5c451"; ctx.lineWidth = 2.5; ctx.strokeRect(wx, wy, 30, 38);
        ctx.fillStyle = "#fde68a"; ctx.font = "bold 14px sans-serif";
        const tag = sec <= 4 ? "白影自西裝內袋取出" : (sec >= 12 ? "白影塞入深藍長傘傘摺！" : "白影持續移動中（背板擋不到反射層！）");
        ctx.fillText(tag, 16, oy + h - 14);
      }
      ctx.restore();
    };

    ctx.fillStyle = "#132033"; ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 14.5px sans-serif";
    ctx.fillText(`半透展示玻璃回放｜第 ${sec} 秒${s5.splitLayers ? "（已上下分開兩層）" : "（兩層疊影模式，可點「分層」上下分開）"}`, 14, 22);

    if (s5.splitLayers) {
      drawTransmission(36, 188);
      ctx.fillStyle = "#f5c451"; ctx.fillRect(0, 224, W, 4);
      drawReflection(228, 192, 1);
    } else {
      drawTransmission(36, H - 36);
      drawReflection(36, H - 36, 0.72);
    }

    const boardDone = s5.sawBoard7 && s5.sawFlyer9;
    $("s5-chk-board").textContent = (boardDone ? "✓ " : "☐ ") + "驗證背板遮擋差異";
    $("s5-chk-board").classList.toggle("done", boardDone);
    $("s5-chk-id").textContent = (s5.checkedId ? "✓ " : "☐ ") + "核對反射人物特徵";
    $("s5-chk-id").classList.toggle("done", s5.checkedId);
    $("s5-chk-src").textContent = (s5.markedSrc ? "✓ " : "☐ ") + "標記白物來源";
    $("s5-chk-src").classList.toggle("done", s5.markedSrc);
    $("s5-chk-dst").textContent = (s5.markedDst ? "✓ " : "☐ ") + "標記白物去向";
    $("s5-chk-dst").classList.toggle("done", s5.markedDst);

    const readyConclude = boardDone && s5.checkedId && s5.markedSrc && s5.markedDst;
    $("s5-conclude-box").hidden = !readyConclude;
    $("btn-s5-finish").hidden = s5.partBStatus !== "self";
  }

  $("s5-time-slider").oninput = (e) => { stopS5ReplayTimer(); state.s5.replaySec = Number(e.target.value); renderS5Replay(); };
  $("btn-s5-play-r").onclick = () => {
    playSfx("click");
    if (s5PlayTimer) { stopS5ReplayTimer(); return; }
    if (state.s5.replaySec >= 15) state.s5.replaySec = 0;
    $("btn-s5-play-r").textContent = "⏸ 暫停";
    s5PlayTimer = setInterval(() => {
      state.s5.replaySec = Math.min(15, state.s5.replaySec + 1);
      renderS5Replay();
      if (state.s5.replaySec >= 15) stopS5ReplayTimer();
    }, 520);
  };
  $("btn-s5-rev-r").onclick = () => { playSfx("click"); stopS5ReplayTimer(); state.s5.replaySec = 0; renderS5Replay(); };
  $("btn-s5-split-toggle").onclick = () => { playSfx("click"); state.s5.splitLayers = !state.s5.splitLayers; renderS5Replay(); };
  $("btn-s5-follow-flyer").onclick = () => {
    playSfx("info");
    setFeedback("s5-replay-fb", "你試著先跟旅客的白傳單：前 6 秒確實很像合理白紙，但拉到第 7 秒展示背板滑下後傳單消失、林那側的白影卻還在，第 9 秒旅客從另側露出傳單仍拿在手裡——這片白影不是傳單！", "info");
  };
  $("btn-s5-id-check").onclick = () => {
    playSfx("ok");
    state.s5.checkedId = true;
    setFeedback("s5-replay-fb", "✓ 透過左手銀錶、深藍長傘傘柄與深灰西裝衣袖特徵，確認反射層中躲在柱後的人物就是林副理！", "ok");
    renderS5Replay();
    saveState();
  };
  $("btn-s5-mark-src").onclick = () => {
    if (Math.abs(state.s5.replaySec - 4) > 1) {
      playSfx("warn");
      setFeedback("s5-replay-fb", "請先把時間軸拉回「第 4 秒」看清白物剛出現的位置再圈選來源！", "warn");
      return;
    }
    playSfx("ok");
    state.s5.markedSrc = true;
    setFeedback("s5-replay-fb", "✓ 已圈選第 4 秒白物來源：自林副理西裝內袋取出！接下來拉到第 12 秒圈選白物去向。", "ok");
    renderS5Replay();
    saveState();
  };
  $("btn-s5-mark-dst").onclick = () => {
    if (Math.abs(state.s5.replaySec - 12) > 1) {
      playSfx("warn");
      setFeedback("s5-replay-fb", "請先把時間軸拉到「第 12 秒」看清白物最後去向再圈選！", "warn");
      return;
    }
    playSfx("ok");
    state.s5.markedDst = true;
    setFeedback("s5-replay-fb", "✓ 已圈選第 12 秒白物去向：塞進深藍長傘傘摺！請在下方選擇本段影像能證明的嚴謹界限。", "ok");
    renderS5Replay();
    saveState();
  };

  document.querySelectorAll("#s5-conclude-btns button[data-s5c]").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.s5c === "valid") {
        playSfx("ok");
        state.s5.partBStatus = "self";
        state.s5.done = true;
        state.s7.physical.whiteToUmbrella = true;
        addNote("s5_reflection");
        setFeedback("s5-conclude-fb", "✓ 嚴守證據界限！此刻只證實白物從西裝移進深藍傘、戳破林直接走過來的謊言，還不能提前認定白物內容就是報價單。", "ok");
        $("btn-s5-finish").hidden = false;
        saveState();
      } else {
        playSfx("warn");
        setFeedback("s5-conclude-fb", "✗ 再想一下：反射畫面太遠看不見紙上文字，不能提前斷言那就是報價單；也不能忽略第 7 秒背板後仍留存的白影。", "warn");
      }
    };
  });

  $("btn-s5-finish").onclick = () => {
    playSfx("ok");
    stopS5ReplayTimer();
    playStoryScript(SCRIPT_S5_CLOSE, "進入第六關・比對車上錄音與雙擬音桌 →", () => enterStage6(true), 5, "第五關 · 柱後破綻");
  };

  function demoStage5B() {
    state.s5.rayPath = ["3,0", "3,2", "1,2", "0,2", "1,0"];
    state.s5.rayDone = true;
    state.s5.splitLayers = true;
    state.s5.replaySec = 12;
    state.s5.sawBoard7 = true; state.s5.sawFlyer9 = true;
    state.s5.checkedId = true; state.s5.markedSrc = true; state.s5.markedDst = true;
    state.s5.partBStatus = "self"; state.s5.done = true;
    state.s7.physical.whiteToUmbrella = true;
    addNote("s5_reflection");
    renderS5B();
    setFeedback("s5-replay-fb", "▶ 已示範完成固定鏡面雙重光路與 15 秒回放（第 7 秒背板排除旅客傳單、核對銀錶／傘柄／衣袖、第 4 秒西裝取出→第 12 秒塞入深藍傘）！", "ok");
    saveState();
    setTimeout(() => { const b = $("btn-s5-finish"); if (b && !b.hidden) b.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80);
  }
  $("btn-s5-autodemo").onclick = () => { playSfx("ok"); runStageDemo("5full", true); };

  /* =========================================================================
   * 13. 第六關・便當有拉鍊嗎（錄音篩選＋雙擬音桌 6 格拉鍊＋半月污點封條＋動機）
   * ========================================================================= */
  const SCRIPT_S6_OPEN = [
    {
      img: "booth_confront.jpg", time: "00:56", loc: "詢問處窗口",
      speaker: "林副理", roleClass: "speaker-lin", voice: "",
      text: "車上那段聲音只是我撕開便當紙袋、掰免洗筷、拍晚餐照片，順便打電話跟同事確認團訂便當而已。",
    },
    {
      img: "station.jpg", time: "00:56", loc: "站務室 · 雙擬音工作桌",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "阿哲提供了原始錄音。我們在站務室擺出兩張擬音桌，左邊重演便當紙袋和免洗筷，右邊拉動空外袋拉鍊，親自聽出差別。",
    },
  ];
  const SCRIPT_S6_CLOSE = [
    {
      img: "station.jpg", time: "00:57", loc: "站務室 · 證據比對完畢",
      speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "",
      text: "便當紙袋上那張有半月污點的藍色封條直到零點二十五分都還完好未撕。你的說法站不住腳，而且你冒領整包就是為了總價正本。",
    },
    {
      img: "chief_wu.jpg", time: "00:57", loc: "站務室 · 公共區關閉",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "公共區時間到了，請各位移步站務室，警方馬上抵達。別急著下結論，還沒親眼看到的東西不能先扣帽子。",
    },
    {
      img: "booth_confront.jpg", time: "00:58", loc: "站務室角落 · 私下告知",
      speaker: "陳小姐", roleClass: "speaker-ch", voice: "s7_ch_01",
      text: "站務員，我私下告訴你一件事，不見的那張單價明細背面，有我女兒畫的一隻六腳恐龍。",
    },
  ];

  function enterStage6(withIntro) {
    const go = () => {
      showView("view-s6", 6, "第六關 · 雙擬音桌實驗");
      renderS6();
    };
    if (withIntro && !state.s6.done) {
      playStoryScript(SCRIPT_S6_OPEN, "先從阿哲錄音選出正確區段 →", go, 6, "第六關 · 雙擬音桌實驗");
    } else {
      go();
    }
  }

  function renderS6() {
    const s6 = state.s6;
    $("s6-part-b").hidden = !s6.clipDone;
    $("s6-part-c").hidden = !s6.foleyDone;
    $("s6-zip-slider").value = String(s6.zipPos);
    $("s6-zpos").textContent = `${s6.zipPos} / 6`;
    if (s6.clipDone) drawS6ZipCanvas();
    $("s6-trace-left").textContent = s6.leftLog.length ? "左桌聲序：" + s6.leftLog.slice(-6).join(" → ") : "左桌尚無聲序";
    const rightParts = [];
    if (s6.zipOutSeq.length) rightParts.push("去程 " + s6.zipOutSeq.slice(-4).join("→"));
    if (s6.rightPaperDone) rightParts.push("抽紙 〰");
    if (s6.rightCamDone) rightParts.push("快門 ◈");
    if (s6.zipBackSeq.length) rightParts.push("回程 " + s6.zipBackSeq.slice(-4).join("→"));
    $("s6-trace-right").textContent = rightParts.length ? "右桌聲序：" + rightParts.join(" ｜ ") : "右桌尚無聲序";

    const evTitles = {
      shutter1: "00:24:38｜第一次快門",
      shutter2: "00:24:53｜第二次快門",
      seal: "00:25:00｜便當紙袋封條",
      call: "00:25:08～00:25:34｜通話原音",
    };
    document.querySelectorAll(".ev-card-btn[data-s6ev]").forEach((b) => {
      const k = b.dataset.s6ev;
      const done = !!s6.checkedEv[k];
      b.classList.toggle("checked", done);
      const st = b.querySelector("strong");
      if (st && evTitles[k]) st.textContent = evTitles[k] + (done ? "（✓ 已核查）" : "（待核查 ›）");
    });
    document.querySelectorAll("#s6-motive-btns button[data-motive]").forEach((b) => {
      const active = !!s6.motivePicked && b.dataset.motive === s6.motivePicked;
      b.classList.toggle("btn-gold", active);
      b.classList.toggle("btn-dark", !active);
    });
  }

  // 6A 錄音區段選取（嚴禁把上一站黃傘混入本段）
  document.querySelectorAll("#s6-clip-list button[data-clip]").forEach((btn) => {
    btn.onclick = () => {
      const c = btn.dataset.clip;
      if (c === "B") {
        playSfx("ok");
        playVoiceKey("s6_pa_01");
        state.s6.clipDone = true;
        setFeedback("s6-fb-a", "✓ 正確！片段 B 為「00:24:30 忠孝敦化離站 → 00:26:03 忠孝復興開門」（不含上一站黃傘干擾）。已開啟下方雙擬音桌！", "ok");
        renderS6();
        saveState();
      } else if (c === "A") {
        playSfx("warn");
        setFeedback("s6-fb-a", "✗ 片段 A 是上一站區間（含木把黃傘落地干擾），不是敦化離站到復興開門這一段。", "warn");
      } else {
        playSfx("warn");
        setFeedback("s6-fb-a", "✗ 片段 C 已經到站清車結束了，當時兩人都已下車。", "warn");
      }
    };
  });

  // 播放阿哲原錄音特徵節奏（有聲＋無聲視覺提示同步）
  $("btn-s6-play-orig").onclick = () => {
    playSfx("zip_knot");
    setTimeout(() => playSfx("zip_clasp"), 260);
    setTimeout(() => playSfx("paper"), 560);
    setTimeout(() => playSfx("shutter"), 900);
    setTimeout(() => playSfx("zip_clasp"), 1220);
    setTimeout(() => playSfx("zip_knot"), 1480);
    setFeedback("s6-fb-b", "原錄音重播中：00:24:42 [▮▮ 雙頓 → ▲ 單響] → 47秒 [〰 滑動] → 53秒 [◈ 快門] → 57秒 [▲ 單響 → ▮▮ 雙頓]（去回程正好相反！）", "info");
  };
  $("btn-s6-review-s1").onclick = () => {
    playSfx("click");
    openReviewModal([
      {
        tag: "第一關側光回查",
        title: "M-1108 外袋拉鍊結構（6 格示意）",
        body: "從關閉端（0）拉開：第 1 格為透明釣線修補粗結（經過發低沉雙頓 ▮▮），第 4 格為金屬補扣（經過發單脆響 ▲）。拉回順序正好相反（▲ → ▮▮）。",
      },
      {
        tag: "第四關影像回查",
        title: "林副理膝旁便當紙袋封條",
        body: "藍色一次性封條右緣帶有半月形污點，封條一旦撕開就無法無痕復原。",
      },
    ]);
  };

  // 左桌互動（老吳同款便當紙袋、免洗筷、手機）
  $("btn-f-tear").onclick = () => {
    playSfx("tear");
    state.s6.triedLeft = true;
    state.s6.leftLog.push("撕紙袋(長裂音)");
    setFeedback("s6-fb-b", "左桌試演：撕開一次性紙袋封條發出較長纖維撕裂聲，且撕破後不可逆、無法在 15 秒後反向重現。", "info");
    renderS6();
  };
  $("btn-f-chop").onclick = () => {
    playSfx("chopstick");
    state.s6.triedLeft = true;
    state.s6.leftLog.push("掰筷 ▲");
    setFeedback("s6-fb-b", "左桌試演：掰開免洗筷發出單次短脆聲 ▲（確實與原錄音裡的單脆響很像，但能做出去回程反向雙頓嗎？）。", "info");
    renderS6();
  };
  $("btn-f-cam1").onclick = () => {
    playSfx("shutter");
    state.s6.triedLeft = true;
    state.s6.leftLog.push("拍晚餐 ◈");
    setFeedback("s6-fb-b", "左桌試演：拍晚餐照的快門聲 ◈ 與原錄音相同——快門聲本身確實無法直接分辨拍了什麼。", "info");
    renderS6();
  };

  // 右桌互動：6 格拉鍊（第 1 格線結雙頓 ▮▮、第 4 格補扣單脆響 ▲，慢速即可！）
  function drawS6ZipCanvas() {
    const cv = $("s6-zip-canvas");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    const pos = state.s6.zipPos;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#09101a"; ctx.fillRect(0, 0, W, H);

    // 6 格軌道
    const x0 = 42, x6 = W - 42, y = 58;
    const stepW = (x6 - x0) / 6;
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 8; ctx.setLineDash([10, 6]);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x6, y); ctx.stroke();
    ctx.setLineDash([]);

    const s6 = state.s6;
    const hit1Shown = s6.zipOutSeq.some((x) => x.includes("▮▮")) || s6.zipBackSeq.some((x) => x.includes("▮▮"));
    const hit4Shown = s6.zipOutSeq.some((x) => x.includes("▲")) || s6.zipBackSeq.some((x) => x.includes("▲"));
    for (let i = 0; i <= 6; i++) {
      const gx = x0 + i * stepW;
      ctx.fillStyle = (i === 1 && hit1Shown) ? "#38bdf8" : ((i === 4 && hit4Shown) ? "#f5c451" : "#475569");
      ctx.beginPath(); ctx.arc(gx, y, (i === 1 || i === 4) ? 9 : 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(String(i), gx, y + 32);
    }
    if (hit1Shown) {
      ctx.fillStyle = "#bae6fd"; ctx.font = "bold 11.5px sans-serif";
      ctx.fillText("第1格 ▮▮", x0 + stepW * 1, 26);
    }
    if (hit4Shown) {
      ctx.fillStyle = "#fde68a"; ctx.font = "bold 11.5px sans-serif";
      ctx.fillText("第4格 ▲", x0 + stepW * 4, 26);
    }

    // 拉頭
    const hx = x0 + pos * stepW;
    ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#f5c451"; ctx.lineWidth = 3;
    roundRect(ctx, hx - 12, y - 16, 24, 32, 6); ctx.fill(); ctx.stroke();
    ctx.textAlign = "left";
  }

  function moveS6Zip(newPos) {
    const s6 = state.s6;
    newPos = Math.max(0, Math.min(6, Number(newPos)));
    if (newPos === s6.zipPos) return;
    const old = s6.zipPos;
    const dir = newPos > old ? "out" : "back";
    s6.zipPos = newPos;
    if (newPos > s6.zipMaxReached) s6.zipMaxReached = newPos;
    $("s6-zip-slider").value = String(newPos);
    $("s6-zpos").textContent = `${newPos} / 6`;

    const lo = Math.min(old, newPos), hi = Math.max(old, newPos);
    const hit1 = lo < 1 && hi >= 1;
    const hit4 = lo < 4 && hi >= 4;
    if (dir === "out") {
      if (hit1) { playSfx("zip_knot"); s6.zipOutSeq.push("▮▮(雙頓)"); }
      if (hit4) {
        if (hit1) setTimeout(() => playSfx("zip_clasp"), 190);
        else playSfx("zip_clasp");
        s6.zipOutSeq.push("▲(單響)");
      }
      if (!hit1 && !hit4) playSfx("zip_slide");
      if (newPos >= 2 && newPos < 4) {
        setFeedback("s6-fb-b", "目前只拉到第 " + newPos + " 格，只產生了低沉雙頓 ▮▮，還沒越過第 4 格補扣！請繼續往開拉越過第 4 格。", "info");
      }
    } else {
      if (hit4) { playSfx("zip_clasp"); s6.zipBackSeq.push("▲(單響)"); }
      if (hit1) {
        if (hit4) setTimeout(() => playSfx("zip_knot"), 190);
        else playSfx("zip_knot");
        s6.zipBackSeq.push("▮▮(雙頓)");
      }
      if (!hit1 && !hit4) playSfx("zip_slide");
    }
    if (s6.zipOutSeq.length > 12) s6.zipOutSeq = s6.zipOutSeq.slice(-8);
    if (s6.zipBackSeq.length > 12) s6.zipBackSeq = s6.zipBackSeq.slice(-8);

    const outOk = s6.zipOutSeq.includes("▮▮(雙頓)") && s6.zipOutSeq.includes("▲(單響)");
    const backOk = s6.zipBackSeq.includes("▲(單響)") && s6.zipBackSeq.includes("▮▮(雙頓)");
    if (outOk && backOk && newPos === 0) {
      s6.rightZipDone = true;
      playSfx("ok");
      setFeedback("s6-fb-b", "✓ 完美吻合！去程 [▮▮ 雙頓 → ▲ 單響]、回程 [▲ 單響 → ▮▮ 雙頓]，與 00:24:42 和 00:24:57 錄音順序完全對稱！", "ok");
    }
    renderS6();
    saveState();
  }
  $("s6-zip-slider").oninput = (e) => moveS6Zip(e.target.value);
  $("btn-s6-zdec").onclick = () => moveS6Zip(state.s6.zipPos - 1);
  $("btn-s6-zinc").onclick = () => moveS6Zip(state.s6.zipPos + 1);
  $("btn-f-paper").onclick = () => { playSfx("paper"); state.s6.rightPaperDone = true; renderS6(); };
  $("btn-f-cam2").onclick = () => { playSfx("shutter"); state.s6.rightCamDone = true; renderS6(); };
  $("btn-f-reset").onclick = () => {
    playSfx("click");
    state.s6.zipPos = 0; state.s6.zipMaxReached = 0;
    state.s6.zipOutSeq = []; state.s6.zipBackSeq = [];
    state.s6.rightZipDone = false; state.s6.rightPaperDone = false; state.s6.rightCamDone = false;
    $("s6-zip-slider").value = "0"; $("s6-zpos").textContent = "0 / 6";
    renderS6();
  };

  // 只靠短脆聲與快門就急著判定 → 同時播放兩套示範並反問還缺什麼！
  $("btn-s6-judge-quick").onclick = () => {
    playSfx("chopstick");
    setTimeout(() => playSfx("shutter"), 240);
    setTimeout(() => playSfx("zip_clasp"), 560);
    setTimeout(() => playSfx("shutter"), 800);
    setFeedback("s6-fb-b", "兩桌同時重播：左桌（掰筷 ▲＋快門 ◈）與右桌（補扣 ▲＋快門 ◈）這兩聲確實都能對上！但還缺什麼？——00:24:42 的「雙頓→單響」與 00:24:57 順序完全相反的「單響→雙頓」！只有拉鍊來回才能反向重現。", "warn");
  };

  $("btn-s6-compare-both").onclick = () => {
    if (!state.s6.rightZipDone) {
      playSfx("warn");
      setFeedback("s6-fb-b", "請先在右桌將拉鍊從 0 拉開越過第 4 格再拉回 0，親手重現雙向對稱聲序後再進入步驟 3！", "warn");
      return;
    }
    playSfx("ok");
    state.s6.foleyDone = true;
    setFeedback("s6-fb-b", "✓ 雙桌對照完成！便當紙袋無法做出去回程反向聲序，空外袋拉鍊卻能完整重現。請繼續下方步驟 3 核對畫面與封條！", "ok");
    renderS6();
    saveState();
  };

  // 6C 四筆關鍵證據檢視
  const S6_EV_TEXT = {
    shutter1: "00:24:38 第一次快門：車窗反射清楚拍到隔排另一名乘客正舉起手機自拍，不是林副理拍的。",
    shutter2: "00:24:53 第二次快門：林副理將手機鏡頭朝向大腿膝上的白紙面按下快門（但快門聲本身不能辨識拍了什麼內容）。",
    seal: "00:25:00 便當紙袋特寫：對照第四關影像，那張帶著「半月形污點」的藍色一次性封條依然完整連在袋口，根本沒撕開過！",
    call: "00:25:08～00:25:34 通話原音：「只有單價，總數還沒看到。上次我算錯，那六個師傅下個月還要不要工作？」——此時手機也剛跳出一則訊息：『副理，明天六個人照常集合嗎？』",
  };
  document.querySelectorAll(".ev-card-btn[data-s6ev]").forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.s6ev;
      state.s6.checkedEv[k] = true;
      playSfx("click");
      setFeedback("s6-ev-detail", S6_EV_TEXT[k], "info");
      renderS6();
      saveState();
    };
  });

  document.querySelectorAll("#s6-motive-btns button[data-motive]").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      state.s6.motivePicked = btn.dataset.motive;
      document.querySelectorAll("#s6-motive-btns button").forEach((b) => {
        b.classList.toggle("btn-gold", b === btn);
        b.classList.toggle("btn-dark", b !== btn);
      });
    };
  });

  $("btn-s6-submit").onclick = () => {
    const s6 = state.s6;
    if (!s6.checkedEv.seal || !s6.checkedEv.call) {
      playSfx("warn");
      setFeedback("s6-fb-c", "請先點選檢視上方「00:25:00 便當紙袋封條」與「00:25:08 通話原音」兩筆關鍵證據再提交。", "warn");
      return;
    }
    const checked = Array.from(document.querySelectorAll("#s6-claim-checks input:checked")).map((i) => i.value);
    const need = ["seal_intact", "zip_match", "shutter_limit"];
    const bad = checked.filter((v) => !need.includes(v));
    const missing = need.filter((v) => !checked.includes(v));
    if (bad.length || missing.length) {
      playSfx("warn");
      setFeedback("s6-fb-c", "✗ 證據界限勾選有誤！不可宣稱聲音能唯一鑑定這只包、也不可斷言照片已經傳出或標案必然受影響；應精準勾選封條未撕、拉鍊聲序相符與快門不能單獨辨識內容這 3 項。", "warn");
      return;
    }
    if (s6.motivePicked !== "total_or_delay") {
      playSfx("warn");
      setFeedback("s6-fb-c", "✗ 冒領動機不對：再回聽通話『只有單價，總數還沒看到』，他回頭搶整只包是為了取得總價正本或拖延陳小姐送件。", "warn");
      return;
    }
    playSfx("ok");
    s6.done = true;
    addNote("s6_foley_motive");
    addNote("s7_dino_secret");
    saveState();
    playStoryScript(SCRIPT_S6_CLOSE, "移步站務室面對警方與林副理（進入第七關）→", () => enterStage7(true), 6, "第六關 · 移步站務室");
  };

  function demoStage6() {
    state.s6.clipDone = true;
    state.s6.triedLeft = true; state.s6.leftLog = ["撕紙袋(長裂音)", "掰筷 ▲", "拍晚餐 ◈"];
    state.s6.zipPos = 0; state.s6.zipOutSeq = ["▮▮(雙頓)", "▲(單響)"]; state.s6.zipBackSeq = ["▲(單響)", "▮▮(雙頓)"];
    state.s6.rightZipDone = true; state.s6.rightPaperDone = true; state.s6.rightCamDone = true;
    state.s6.foleyDone = true;
    state.s6.checkedEv = { shutter1: true, shutter2: true, seal: true, call: true };
    state.s6.motivePicked = "total_or_delay";
    renderS6();
    document.querySelectorAll("#s6-claim-checks input").forEach((i) => {
      i.checked = ["seal_intact", "zip_match", "shutter_limit"].includes(i.value);
    });
    document.querySelectorAll("#s6-motive-btns button").forEach((b) => {
      b.classList.toggle("btn-gold", b.dataset.motive === "total_or_delay");
      b.classList.toggle("btn-dark", b.dataset.motive !== "total_or_delay");
    });
    setFeedback("s6-fb-c", "▶ 已示範完成錄音篩選、雙擬音桌對照、封條與通話核對及正確證據界限。點擊下方按鈕即可進入第七關！", "ok");
    saveState();
    setTimeout(() => { const b = $("btn-s6-submit"); if (b && !b.hidden) b.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60);
  }
  $("btn-s6-autodemo").onclick = () => { playSfx("ok"); demoStage6(); };

  /* =========================================================================
   * 14. 第七關・林副理，你再說一次（嚴守修正四：多回合追問＋三誘問＋保密追蹤＋物證直達）
   * ========================================================================= */
  const SCRIPT_S7_OPEN = [
    {
      img: "chief_wu.jpg", time: "00:59", loc: "站務室 · 警方到場",
      speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
      text: "警方已經到了。沒親眼看到的別急著下結論，你可以慢慢追問、出示證物、測試他說詞，也能直接整理物證交給警方。",
    },
  ];

  function enterStage7(withIntro) {
    if (state.s5.partBStatus === "self") state.s7.physical.whiteToUmbrella = true;
    addNote("s7_dino_secret");
    if (!state.s7.log.length) {
      pushS7Log("wu", "站長老吳", "警方已經在場做筆錄。你可以多回合追問、出示證物、故意說錯誘問，或直接檢視深藍傘的三項物證線索；想結案時再自行按「整理報告並提交警方」。");
    }
    const go = () => {
      showView("view-s7", 7, "第七關 · 站務室審訊");
      renderS7();
    };
    if (withIntro && !state.s7.done && state.s7.log.length <= 1) {
      playStoryScript(SCRIPT_S7_OPEN, "開始多回合審訊與物證核對 →", go, 7, "第七關 · 站務室審訊");
    } else {
      go();
    }
  }

  function pushS7Log(role, who, text) {
    state.s7.log.push({ role, who, text });
    renderS7Log();
    saveState();
  }

  function renderS7Log() {
    const box = $("s7-log");
    box.innerHTML = state.s7.log.map((e) =>
      `<div class="log-entry role-${e.role}"><span class="log-who">${e.who}：</span>${e.text}</div>`
    ).join("");
    box.scrollTop = box.scrollHeight;
  }

  function renderS7() {
    const s7 = state.s7;
    const evCount = [s7.physical.whiteToUmbrella, s7.physical.umbrellaBulge, s7.physical.paperCorner].filter(Boolean).length;
    $("s7-guard").textContent = s7.guard;
    $("s7-ev-count").textContent = `${evCount} / 3`;

    const disc = [];
    if (s7.disclosed.hasDrawing) disc.push("背面有畫");
    if (s7.disclosed.isDinosaur) disc.push("是恐龍");
    if (s7.disclosed.sixLegs) disc.push("六隻腳(已公開)");
    $("s7-disclosed").textContent = disc.length ? disc.join("、") : "尚未透露任何背面細節";

    const volMap = { drawing: "背面有畫圖", dinosaur: "畫的是恐龍", six_legs: "畫的是六隻腳（最細獨知）" };
    $("s7-volunteered").textContent = s7.linVolunteered ? volMap[s7.linVolunteered] : "尚無";

    renderS7Log();
    renderS7AskList();
    renderS7PresentList();
    renderS7BaitDetails();
    renderS7PhysicalList();
  }

  // Tab 切換
  document.querySelectorAll("[data-s7tab]").forEach((btn) => {
    btn.onclick = () => {
      playSfx("click");
      const t = btn.dataset.s7tab;
      document.querySelectorAll("[data-s7tab]").forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", String(b === btn));
      });
      ["ask", "present", "bait", "physical"].forEach((k) => {
        $(`s7-panel-${k}`).hidden = k !== t;
      });
    };
  });

  // Tab 1：動態多回合追問清單（每次只產生答覆，絕不自動結案！已問標 ✓ 且不倒退已動搖狀態）
  function renderS7AskList() {
    const s7 = state.s7;
    const list = $("s7-ask-list");
    list.innerHTML = "";
    const addQ = (label, asked, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-dark btn-lg";
      b.textContent = (asked ? "✓ " : "") + label;
      b.onclick = () => { playSfx("click"); fn(); renderS7(); saveState(); };
      list.appendChild(b);
    };

    addQ("問：「你在寄物櫃前面停了 15 秒，當時做了什麼？」", s7.askedLocker, () => {
      s7.askedLocker = true;
      s7.linMentionedUmbrella = true;
      pushS7Log("you", "你", "你剛在寄物櫃前面停了 15 秒，當時做了什麼？");
      pushS7Log("lin", "林副理", "我只是停下來整理雨傘而已，站一下也要管嗎？");
    });

    if (s7.linMentionedUmbrella) {
      addQ("追問：「那你從西裝內袋拿出來的白色東西是什麼？」", s7.askedWestSuit, () => {
        s7.askedWestSuit = true;
        s7.linMentionedTissue = true;
        pushS7Log("you", "你", "整理雨傘？那你從西裝內袋拿出來的白色東西是什麼？");
        pushS7Log("lin", "林副理", "我停在寄物櫃前只是整理雨傘，從西裝拿出來的是一張衛生紙，拿來擦傘的。");
      });
    }

    if (s7.linMentionedTissue) {
      addQ("追問：「你說拿衛生紙擦傘，可是今晚外面根本沒下雨吧？」", s7.askedNoRain, () => {
        s7.askedNoRain = true;
        pushS7Log("you", "你", "擦傘？今晚台北根本沒下雨，你擦什麼傘？");
        pushS7Log("lin", "林副理", "傘面上沾到灰塵跟水氣順手擦一下不行嗎？沒下雨就代表我說謊喔？");
        pushS7Log("wu", "站長老吳", "記住：外面沒下雨只能引出進一步追問，不能直接判他說謊。想戳破擦傘說法，拿出能直接比對的物證或傘形變化。");
      });
    }

    addQ("直接指控：「你就是把陳小姐的報價單藏進深藍長傘裡了吧？」", s7.refusedDirectAccuse, () => {
      s7.refusedDirectAccuse = true;
      if (!s7.hasContradiction && !s7.linVolunteered) {
        s7.guard = "拒答";
      }
      pushS7Log("you", "你", "你就是把陳小姐的報價單價明細捲進深藍長傘裡了吧？");
      pushS7Log("lin", "林副理", "沒有親眼看見就少亂扣帽子，這個問題我拒絕回答！");
      pushS7Log("sys", "提示", "林副理拒絕回答直接指控。你仍可無縫切換「📂 證物」讓他動搖，或直接走「☂️ 傘證」物證路線！");
    });
  }

  $("btn-s7-silence").onclick = () => {
    playSfx("click");
    pushS7Log("you", "你", "（保持沉默，盯著他手邊緊握的深藍長傘十秒鐘。）");
    if (state.s7.hasContradiction) {
      pushS7Log("lin", "林副理", "……你們一直盯著我的傘看幹嘛？我都說過只是整理傘跟拿衛生紙了！");
    } else {
      pushS7Log("lin", "林副理", "不說話就算了，時間到了我要回去了。");
      pushS7Log("sys", "提示", "單靠沉默不足以迫使對方鬆口，可先「出示證物」建立矛盾或「回查影像」。");
    }
    renderS7();
    saveState();
  };

  $("btn-s7-review").onclick = () => {
    playSfx("click");
    openReviewModal([
      {
        tag: "序幕／第一幕現場影像回查",
        title: "林副理進入詢問處時的深藍長傘",
        body: state.tookUmbrellaPhoto
          ? "你於序幕拍下的初始照片清楚顯示：他剛走來時傘束帶扣剛彈開、傘身前半段還算平整，對照現在傘身明顯多出一段硬凸折線。"
          : "調閱序幕詢問處監視器影像：他剛走近詢問處前束帶扣突然彈開，他迅速夾回腋下；與現在緊握在手的深藍長傘相比，傘身已明顯變硬凸。",
      },
      {
        tag: "第五關反射影像",
        title: "00:27:02～00:27:17 雙重反射片段",
        body: "第 4 秒自西裝內袋取出白物 → 第 12 秒塞入深藍長傘傘摺。",
      },
      {
        tag: "第六關錄音與封條",
        title: "空外袋拉鍊雙向聲序＋未撕半月污點封條",
        body: "00:24:42 拉開、47 抽紙、53 朝膝上白面快門、57 拉回；00:25:00 便當袋封條依然完好未撕。",
      },
    ]);
  };

  // Tab 2：出示證物（建立可核對矛盾，已出示標記 ✓ 避免重複洗版）
  function renderS7PresentList() {
    const list = $("s7-present-list");
    list.innerHTML = "";
    const pres = state.s7.presented || (state.s7.presented = { refl: false, foley: false, bulge: false });
    const items = [
      {
        key: "refl",
        label: "🪞 出示第五關「雙重反射影像」（白物從西裝移向傘）",
        fn: () => {
          state.s7.linMentionedUmbrella = true;
          state.s7.linMentionedTissue = true;
          state.s7.hasContradiction = true;
          state.s7.guard = "動搖（願意開口修正）";
          state.s7.physical.whiteToUmbrella = true;
          pushS7Log("you", "你", "林副理，這是寄物櫃旁半透展示玻璃的反射片段——第 4 秒你從西裝拿出白物，第 12 秒塞進這把深藍傘。你怎麼解釋？");
          pushS7Log("lin", "林副理", "……那、那只是我從西裝掏出一張衛生紙擦傘！反正你根本沒看清楚那是什麼紙！");
          pushS7Log("sys", "已建立矛盾", "林副理已動搖並急於替自己辯解修正！此時若使用「🎯 誘問」測試，他將更可能忍不住糾正而補出未公開細節。");
        },
      },
      {
        key: "foley",
        label: "🍱 出示第六關「半月污點完好封條＋拉鍊錄音」",
        fn: () => {
          state.s7.hasContradiction = true;
          state.s7.guard = "動搖（願意開口修正）";
          pushS7Log("you", "你", "你剛說車上是在撕便當紙袋，但零點二十五分那張半月污點封條還好好連在袋口，而且錄音的雙向聲序和 M-1108 外袋拉鍊完全吻合！");
          pushS7Log("lin", "林副理", "……好啦，便當我確實還沒吃！但你光憑聲音跟一張模糊反光，怎麼證明我碰過她的報價單？");
          pushS7Log("sys", "已建立矛盾", "便當說詞已徹底崩盤，林副理防線鬆動。可繼續追問、故意說錯測試獨知，或完成傘面物證比對。");
        },
      },
      {
        key: "bulge",
        label: "☂️ 出示「序幕 vs 現場傘形變化比對」（硬凸且束帶彈開）",
        fn: () => {
          state.s7.hasContradiction = true;
          state.s7.guard = "動搖（願意開口修正）";
          state.s7.physical.umbrellaBulge = true;
          pushS7Log("you", "你", "林副理，對照剛進詢問處時的影像，你那把深藍傘現在傘面出現明顯硬挺折凸、束帶扣也撐開了——柔軟的衛生紙撐得起這種硬角嗎？");
          pushS7Log("lin", "林副理", "那是我傘骨有點卡到！沒親眼看到裡面的東西，你憑什麼認定是文件？");
          pushS7Log("sys", "物證收錄", "已收錄警方物證線索 ②「傘面由平整變硬凸且束帶彈開」。");
        },
      },
    ];
    items.forEach((it) => {
      const done = !!pres[it.key];
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-dark btn-lg" + (done ? " btn-choice-ok" : "");
      b.textContent = (done ? "✓ " : "") + it.label;
      b.onclick = () => {
        if (done) {
          playSfx("info");
          pushS7Log("sys", "已出示", "這項證物剛才已經向林副理出示並記入紀錄，可改切「🎯 誘問」或「☂️ 傘證」推進！");
          renderS7();
          return;
        }
        playSfx("ok");
        pres[it.key] = true;
        it.fn();
        renderS7();
        saveState();
      };
      list.appendChild(b);
    });
  }

  // Tab 3：組句故意說錯誘問（三種策略：空白→有畫、長頸鹿→恐龍、四腳恐龍→六腳；保留保密預告與撤回！）
  const BAIT_OPTIONS = {
    paper_back: [
      {
        id: "blank",
        label: "故意說背面是「完全空白」的",
        sentence: "「陳小姐剛確認過，不見的那張報價單背面是完全空白的吧？你根本沒看過對不對？」",
        discloses: [],
        risk: "低風險：不會洩漏任何背面細節（仍保留「有畫／恐龍／六腳」全部保密性）。",
        targetVol: "drawing",
        linSlip: "「亂講！才不是空白的，那張紙背面明明就有畫圖——呃、我意思是她剛剛自己講的吧！」",
      },
      {
        id: "giraffe",
        label: "故意說背面畫了一隻「長頸鹿」",
        sentence: "「你如果真沒抽過那張紙，那上面畫著一隻長頸鹿你當然也不知道囉？」",
        discloses: ["hasDrawing"],
        risk: "中風險：這句話會公開「背面有畫圖」（但仍保留「恐龍」與「六腳」的保密性！）。",
        targetVol: "dinosaur",
        linSlip: "「哪是什麼長頸鹿！背面畫的明明就是一隻恐龍——等等，我只是隨口猜的！」",
      },
      {
        id: "four_legs",
        label: "故意說背面畫了一隻「四腳恐龍」",
        sentence: "「陳小姐女兒在報價單背面畫的那隻四腳恐龍，你剛剛在車上偷拍時應該有瞥到吧？」",
        discloses: ["hasDrawing", "isDinosaur"],
        risk: "中高風險：這句話會公開「背面有畫」與「是恐龍」，但仍保留最細的「六隻腳」保密性！",
        targetVol: "six_legs",
        linSlip: "「什麼四腳恐龍？那隻明明畫了六隻腳……！」（話一出口林副理臉色驟變，全場瞬間安靜！）",
      },
      {
        id: "six_legs_leak",
        label: "直接說出背面畫了「六腳恐龍」（會喪失保密性）",
        sentence: "「你藏起來的那張報價單背面，明明就畫著一隻六腳恐龍吧！」",
        discloses: ["hasDrawing", "isDinosaur", "sixLegs"],
        risk: "⚠️ 高風險警示：一旦由你口中說出「六腳恐龍」，將立刻喪失「六腳」的獨知保密性，無法再以口供作為獨知證據（但仍可走物證路線）。確定要送出嗎？",
        targetVol: null,
        linSlip: "「六腳恐龍？你都自己講出來了，我聽你說才知道，這能算我承認嗎？」",
      },
    ],
    umbrella_item: [
      {
        id: "blue_paper",
        label: "故意說塞進傘裡的是「藍色折疊宣傳單」",
        sentence: "「你剛在寄物櫃前塞進傘裡的，明明是一張藍色的折疊宣傳單吧？」",
        discloses: [],
        risk: "低風險：不涉及報價單背面保密資訊。",
        targetVol: null,
        linSlip: "「不是啦，我剛就說那是白色衛生紙！」（僅回『不是』或重複已知白色，不能加計獨知證據。）",
      },
    ],
  };

  function renderS7BaitDetails() {
    const topic = $("s7-bait-topic").value;
    const topicNote = $("s7-bait-topic-note");
    if (topicNote) {
      topicNote.textContent = topic === "paper_back"
        ? "（陳小姐私下告知：單價明細背面有女兒畫的六腳恐龍）"
        : "（第五關反射僅見白物自西裝移向傘，不涉及報價單背面秘密）";
    }
    const sel = $("s7-bait-detail");
    const prevVal = sel.value;
    const opts = BAIT_OPTIONS[topic] || [];
    sel.innerHTML = opts.map((o) => `<option value="${o.id}">${o.label}</option>`).join("");
    if (opts.some((o) => o.id === prevVal)) sel.value = prevVal;
    const cur = opts.find((o) => o.id === sel.value) || opts[0];
    $("s7-bait-preview").textContent = cur ? `預計說出：${cur.sentence}` : "";
  }
  $("s7-bait-topic").onchange = () => { $("s7-bait-confirm").hidden = true; renderS7BaitDetails(); };
  $("s7-bait-detail").onchange = () => { $("s7-bait-confirm").hidden = true; renderS7BaitDetails(); };

  $("btn-s7-bait-preview").onclick = () => {
    playSfx("click");
    const topic = $("s7-bait-topic").value;
    const id = $("s7-bait-detail").value;
    const cur = (BAIT_OPTIONS[topic] || []).find((o) => o.id === id);
    if (!cur) return;
    $("s7-bait-risk-text").textContent = `${cur.risk}\n送出前可隨時撤回重組。`;
    $("s7-bait-confirm").hidden = false;
  };
  $("btn-s7-bait-cancel").onclick = () => {
    playSfx("click");
    $("s7-bait-confirm").hidden = true;
  };

  const VOL_RANK = { drawing: 1, dinosaur: 2, six_legs: 3 };
  $("btn-s7-bait-send").onclick = () => {
    const topic = $("s7-bait-topic").value;
    const id = $("s7-bait-detail").value;
    const cur = (BAIT_OPTIONS[topic] || []).find((o) => o.id === id);
    if (!cur) return;
    $("s7-bait-confirm").hidden = true;

    const s7 = state.s7;
    // 1. 先記錄玩家本次說出口的資訊（曾公開的層級不可再當林的獨知！）
    cur.discloses.forEach((k) => { s7.disclosed[k] = true; });
    pushS7Log("you", "你", cur.sentence);

    // 2. 若還沒用可核對矛盾讓他願意開口修正，林只回「不是」，絕不加證！
    if (topic === "paper_back" && !s7.hasContradiction && cur.targetVol) {
      playSfx("warn");
      pushS7Log("lin", "林副理", "不是。我根本不知道你在講哪張紙，別跟我玩文字遊戲。");
      pushS7Log("wu", "站長老吳", "他只說了「不是」，這不能加計獨知證據！先出示一個能當場核對的矛盾（如第五關反射或第六關完好封條）讓他急著修正，再來測試；或直接走「☂️ 檢視傘證」物證路線。");
      renderS7();
      saveState();
      return;
    }

    // 3. 檢查目標層級是否此前尚未公開
    const alreadyPublic =
      (cur.targetVol === "drawing" && s7.disclosed.hasDrawing) ||
      (cur.targetVol === "dinosaur" && s7.disclosed.isDinosaur) ||
      (cur.targetVol === "six_legs" && s7.disclosed.sixLegs);

    if (cur.targetVol && !alreadyPublic) {
      playSfx("ok");
      pushS7Log("lin", "林副理", cur.linSlip);
      const prevRank = s7.linVolunteered ? VOL_RANK[s7.linVolunteered] : 0;
      if (VOL_RANK[cur.targetVol] > prevRank) {
        s7.linVolunteered = cur.targetVol;
      }
      const volName = cur.targetVol === "drawing" ? "「背面有畫圖」" : (cur.targetVol === "dinosaur" ? "「畫的是恐龍」" : "「畫的是六隻腳」");
      pushS7Log("sys", "獨知紀錄", `✓ 林副理自行補充了此前從未公開的細節：${volName}！（警方已記入筆錄；仍建議同步收齊深藍傘三項物證線索後提交交接。）`);
    } else if (cur.id === "six_legs_leak") {
      playSfx("warn");
      pushS7Log("lin", "林副理", cur.linSlip);
      pushS7Log("sys", "保密失效提醒", "你已公開說出「六腳恐龍」，六腳不再算林的獨知證據。別擔心，直接切到「☂️ 檢視傘證」集齊三項實物線索依然能完整破案！");
    } else if (alreadyPublic && cur.targetVol) {
      playSfx("info");
      pushS7Log("lin", "林副理", "「這件事剛剛你不是自己講出來了嗎？別拿你自己說過的事再來套我話！」");
      pushS7Log("sys", "提醒", "此層級細節先前已由你公開說過，因此林副理不會再說漏嘴，亦不再計為獨知證據（但更細的未公開層級或「☂️ 傘證」物證路線依然有效）。");
    } else {
      playSfx("info");
      pushS7Log("lin", "林副理", cur.linSlip);
    }
    renderS7();
    saveState();
  };

  // Tab 4：三項可交警方物證線索（獨立於口供，集齊即能依法詢問並由當事人自願開傘！）
  function renderS7PhysicalList() {
    const p = state.s7.physical;
    const list = $("s7-physical-list");
    list.innerHTML = "";
    const defs = [
      {
        key: "whiteToUmbrella",
        done: p.whiteToUmbrella,
        title: "線索 ①｜白物由西裝移向深藍傘（第五關反射片段）",
        action: "已於第五關完成確認（點此檢視紀錄）",
        run: () => {
          p.whiteToUmbrella = true;
          pushS7Log("sys", "物證 ①", "已確認交警線索 ①：00:27:02～00:27:17 半透玻璃反射清楚顯示白物從林西裝移入深藍長傘。");
        },
      },
      {
        key: "umbrellaBulge",
        done: p.umbrellaBulge,
        title: "線索 ②｜比對第一幕影像：傘面由平整變硬凸且束帶彈開",
        action: "點此對照序幕／第一幕影像與現場深藍傘",
        run: () => {
          p.umbrellaBulge = true;
          state.s7.hasContradiction = true;
          state.s7.guard = "動搖（願意開口修正）";
          pushS7Log("you", "你", "警官請看，對照他進站時的影像，這把深藍傘中段原本平整，現在明顯被長條紙張撐出硬凸稜角，連束帶扣都被撐彈開了。");
          pushS7Log("sys", "物證 ②", "✓ 已收錄警方物證線索 ②「傘面由平整變硬凸且束帶彈開」（林副理防線已動搖）。");
        },
      },
      {
        key: "paperCorner",
        done: p.paperCorner,
        title: "線索 ③｜近距離檢視傘摺縫隙：露出堅挺白紙角",
        action: "點此請警方就近檢視林手邊深藍傘摺縫",
        run: () => {
          p.paperCorner = true;
          pushS7Log("you", "你", "警官，深藍傘下緣的傘布摺縫裡，正露出一截裁切平整的白色 A4 紙角——柔軟的衛生紙不會有這種硬挺直角。");
          pushS7Log("sys", "物證 ③", "✓ 已收錄警方物證線索 ③「傘摺露出白紙角」。");
        },
      },
    ];
    defs.forEach((d) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ev-card-btn" + (d.done ? " checked" : "");
      b.innerHTML = `<strong>${d.done ? "✓ " : "☐ "}${d.title}</strong><span>${d.done ? "已列入警方交接物證" : d.action}</span>`;
      b.onclick = () => {
        playSfx("ok");
        if (!d.done) d.run();
        renderS7();
        saveState();
      };
      list.appendChild(b);
    });
  }

  // 主動提交警方交接（交接前明列已查清與未查清事項；結局一絕不劇透第 5–7 關！）
  function buildUnresolvedItems(endingNum = null) {
    if (endingNum === 1) {
      const items = [
        "【已查清事項】M-1108 公事包已完成物主核身並歸還陳小姐，確認鎖在內部的總價正本仍在；三鏡同步已證實林副理於停穩 11 秒後用左鞋主動回勾包帶。",
        "【未追查事項】外袋夾層失蹤的單價明細去向尚未查明，站長老吳已通報捷運警察後續處理。",
        "【後續懸念】林副理進站後中途停留位置、車上操作聲音與手邊深藍長傘尚未進一步比對，隨時可從「📑 選關」回到第五關繼續追查。",
      ];
      return items;
    }
    const items = [];
    items.push("【未證實事項】既有證據僅證實林副理曾在車上朝膝上白面按下快門，無法證明照片是否已傳出，亦無法判定明早標案結果（由陳小姐通知公司重估風險）。");
    if (!state.s7.physical.whiteToUmbrella) items.push("【待補物證】尚未列入「第五關白物移向傘」反射紀錄。");
    if (!state.s7.physical.umbrellaBulge) items.push("【待補物證】尚未完成「傘面由平整變硬凸且束帶彈開」對照。");
    if (!state.s7.physical.paperCorner) items.push("【待補物證】尚未檢視「傘摺露白紙角」實物線索。");
    if (!state.s7.linVolunteered) items.push("【口供狀況】林副理未自行補出報價單背面獨知細節（不影響三物證路線依法核驗）。");
    if (!state.tookUmbrellaPhoto) items.push("【選配紀錄】序幕未即時拍下傘形照（已透過現場影像回查補足）。");
    return items;
  }

  $("btn-s7-open-submit").onclick = () => {
    playSfx("click");
    const p = state.s7.physical;
    const evCount = [p.whiteToUmbrella, p.umbrellaBulge, p.paperCorner].filter(Boolean).length;
    const unresolved = buildUnresolvedItems();
    const listHtml = [
      `<div class="summary-item"><strong>已彙整警方實物線索：</strong>${evCount} / 3 項（${evCount === 3 ? "已達依法詢問請當事人自願開傘門檻" : "未滿 3 項，若此刻提交將由警方立案續查"}）</div>`,
      `<div class="summary-item"><strong>口供獨知紀錄：</strong>${state.s7.linVolunteered ? "已取得林副理自行補出之未公開細節" : "無（可全憑三項實物線索處理）"}</div>`,
      ...unresolved.map((u) => `<div class="summary-item missing">${u}</div>`),
    ].join("");
    $("s7-submit-summary").innerHTML = listHtml;
    $("s7-submit-review").hidden = false;
  };
  $("btn-s7-submit-back").onclick = () => { playSfx("click"); $("s7-submit-review").hidden = true; };

  $("btn-s7-submit-final").onclick = () => {
    playSfx("ok");
    $("s7-submit-review").hidden = true;
    state.s7.done = true;
    const p = state.s7.physical;
    const fullPhysical = p.whiteToUmbrella && p.umbrellaBulge && p.paperCorner;
    saveState();

    if (fullPhysical) {
      // 完整結局三前的開傘高潮演出
      const SCRIPT_S7_CLIMAX = [
        {
          img: "art_s7_umbrella_dino.jpg", time: "01:06", loc: "站務室 · 當事人自願開傘",
          speaker: "站長老吳", roleClass: "speaker-wu", voice: "",
          text: "便當？原來你的晚餐紙袋裡裝的是一張對摺的報價單。",
        },
        {
          img: "booth_confront.jpg", time: "01:07", loc: "站務室 · 致電外包工頭老張",
          speaker: "林副理", roleClass: "speaker-lin", voice: "",
          text: "喂，老張，明天先別叫大家來。是我搞砸了。",
        },
        {
          img: "art_s7_umbrella_dino.jpg", time: "01:08", loc: "站務室 · 文件核對確認",
          speaker: "陳小姐", roleClass: "speaker-ch", voice: "s7_ch_02",
          text: "你怕你的人沒工作，我懂。可是這份報價，你知道我們幾個人熬了幾晚嗎？",
        },
      ];
      playStoryScript(SCRIPT_S7_CLIMAX, "進入最終結局與站務室交班 →", () => enterEnding(3), 7, "第七關 · 開傘揭曉");
    } else {
      enterEnding(2);
    }
  };

  function demoStage7() {
    // 依當前盤面示範仍然成立的路線（不破壞保密追蹤原則）
    if (!state.s7.hasContradiction) {
      state.s7.hasContradiction = true;
      state.s7.guard = "動搖（願意開口修正）";
      state.s7.physical.whiteToUmbrella = true;
      pushS7Log("sys", "第四級示範", "已示範出示第五關反射片段讓林副理動搖，並在「☂️ 檢視傘證」補齊三項警方物證線索。");
    }
    if (!state.s7.disclosed.sixLegs && !state.s7.linVolunteered) {
      state.s7.disclosed.hasDrawing = true;
      state.s7.disclosed.isDinosaur = true;
      state.s7.linVolunteered = "six_legs";
      pushS7Log("you", "你（示範誘問）", "「陳小姐女兒在報價單背面畫的那隻四腳恐龍，你剛剛偷拍時應該有瞥到吧？」");
      pushS7Log("lin", "林副理", "「什麼四腳恐龍？那隻明明畫了六隻腳……！」");
    }
    state.s7.physical.whiteToUmbrella = true;
    state.s7.physical.umbrellaBulge = true;
    state.s7.physical.paperCorner = true;
    renderS7();
    pushS7Log("sys", "示範完成", "三項警方實物線索已齊備！請由你親自點擊下方「📋 整理報告並提交警方交接」確認並結案。");
    saveState();
  }

  /* =========================================================================
   * 15. 三種結局、結案紀錄圖卡與松江三店片尾彩蛋
   * ========================================================================= */
  function enterEnding(num) {
    stopVoice();
    state.endingReached = num;
    recordFirstRunEnding(num);
    saveState();

    showView("view-ending", 8, `結局 ${num} · 結案紀錄`);
    $("end-noodle-easter").hidden = true;

    const unresolved = buildUnresolvedItems(num);
    $("end-unresolved-list").innerHTML = unresolved.map((u) => `<div class="summary-item missing">${u}</div>`).join("");

    if (num === 1) {
      $("end-badge").textContent = "結局一 · 核身後提早交接";
      $("end-title").textContent = "少了一張紙的清晨";
      $("end-sub").textContent = "「站務員，包找回來了，可是少了一張紙。你還記得昨晚那把傘嗎？」";
      $("end-img").src = "station.jpg";
      $("end-body").innerHTML = `
        <p>你在第四關完成物主核身、協助陳小姐拿回 M-1108 公事包後，依站務程序提早交接下班。</p>
        <p>隔天清晨，陳小姐傳來訊息：「站務員，包找回來了，可是少了一張紙。你還記得昨晚那把傘嗎？」</p>
        <p>至於明早誰會拿下這筆標案，沒人知道結果——你隨時可以從選關器回到第五關，繼續把那張失蹤的明細追回來。</p>
      `;
      playVoiceKey("e1_ch_01");
    } else if (num === 2) {
      const volNote2 = state.s7.linVolunteered
        ? "<p>警方亦於筆錄載明林副理在問話中自行說出未公開的背面細節，後續將併案比對。</p>" : "";
      $("end-badge").textContent = "結局二 · 物證尚未齊備";
      $("end-title").textContent = "立案續查的凌晨";
      $("end-sub").textContent = "「警方已經立案續查，陳小姐也通知公司重新評估報價風險。物證還差一步，下次收齊再交接。」";
      $("end-img").src = "chief_wu.jpg";
      $("end-body").innerHTML = `
        <p>你已成功查出外袋單價明細失蹤與林副理的多項矛盾，但現場提交警方的傘面實物線索尚未集齊三項，警方依法完成筆錄立案並後續追查。</p>
        ${volNote2}
        <p>老吳拍拍你的肩：「警方已經立案續查，陳小姐也通知公司重新評估報價風險。物證還差一步，下次收齊再交接。」</p>
      `;
    } else {
      const volTextMap = {
        six_legs: "再加上你在站務室成功守住保密防線，誘使林副理親口吐出從未公開的「六隻腳」獨知細節，連警方做筆錄時都忍不住多看了你一眼。",
        dinosaur: "再加上你在站務室成功誘使林副理脫口說出從未公開的「恐龍」細節，讓他想狡辯的最後一道藉口徹底瓦解。",
        drawing: "再加上你在站務室誘使林副理自行補出「背面有畫圖」的未公開細節，讓他在警方筆錄前更加無從推託。",
      };
      const volPara = state.s7.linVolunteered
        ? `<p><strong>【審訊突破紀錄】</strong>${volTextMap[state.s7.linVolunteered]}</p>`
        : `<p><strong>【物證直達紀錄】</strong>本案不依賴口供，單憑你嚴謹蒐集的三項實物線索便依法突破僵局。</p>`;
      $("end-badge").textContent = "結局三 · 物證完整找回文件";
      $("end-title").textContent = "六腳恐龍與整坨泡麵";
      $("end-sub").textContent = "「寶貝，妳的恐龍今天幫媽媽找到很重要的東西喔。」";
      $("end-img").src = "art_s7_umbrella_dino.jpg";
      $("end-body").innerHTML = `
        <p>在三項實物線索佐證下，警方依法詢問後由林副理自願打開深藍長傘——捲藏在傘摺裡的單價明細滑落站務室桌面，文件編號與背面女兒手繪的<strong>六腳恐龍</strong>完整確認身分。</p>
        ${volPara}
        <p>因車上曾有朝膝上白面按下快門的畫面，無法宣告外洩已不存在、也不誇稱外洩已證實，陳小姐隨即通知公司重估報價外洩風險。離開前，她撥了通電話給剛醒來的女兒：「寶貝，妳的恐龍今天幫媽媽找到很重要的東西喔。」</p>
      `;
      $("end-noodle-easter").hidden = false;
      if (state.ateNoodlesTwoBites) {
        $("end-noodle-text").textContent = "站務室準備交班，你拉起泡麵——麵條吸乾湯汁整坨提了起來。老吳瞥了一眼：「至少你吃到兩口，比整碗報廢好多了。群組求支援？不好意思，我手機沒電了。」（螢幕角落清晰亮著：98%）";
      } else {
        $("end-noodle-text").textContent = "站務室準備交班，你掀開免洗筷拉起泡麵——老吳看著整坨提起來的麵笑說：「泡麵湯全吸乾整坨提起來了。群組在求支援？不好意思，我手機沒電了。」（螢幕角落清晰亮著：98%）";
      }
      playVoiceKey("e3_ch_01");
    }
  }

  $("btn-to-postcredits").onclick = () => {
    playSfx("chime");
    stopVoice();
    showView("view-postcredits", 8, "片尾彩蛋 · 松江三店");
    $("pc-feedback").hidden = true;
    playVoiceKey("ep_mgr_01", () => playVoiceKey("ep_call_01"), 5200, false);
  };
  $("btn-pc-play-voice").onclick = () => {
    stopVoice();
    if (muted) {
      setFeedback("pc-feedback", "🔇 目前為靜音狀態，請直接閱讀上方松江三店片尾逐字稿，或點右上角開啟聲音後再重播。", "info");
      return;
    }
    $("pc-feedback").hidden = true;
    playVoiceKey("ep_mgr_01", () => playVoiceKey("ep_call_01"), 5200, false);
  };
  $("btn-pc-home").onclick = () => { playSfx("click"); stopVoice(); openCover(); };
  $("btn-end-cover").onclick = () => { playSfx("click"); stopVoice(); openCover(); };
  $("btn-end-chapters").onclick = () => { playSfx("click"); openChapterModal(); };

  // 無劇透結案紀錄圖卡 PNG 下載（完全本機 Canvas 繪製）
  $("btn-download-card").onclick = () => {
    playSfx("ok");
    const cv = document.createElement("canvas");
    cv.width = 900; cv.height = 1200;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#080c14"; ctx.fillRect(0, 0, 900, 1200);
    ctx.strokeStyle = "#f5c451"; ctx.lineWidth = 6; ctx.strokeRect(36, 36, 828, 1128);
    ctx.fillStyle = "#7dd3fc"; ctx.font = "bold 28px sans-serif";
    ctx.fillText("台北不眠夜・第三案｜結案紀錄卡", 84, 128);
    ctx.fillStyle = "#fde68a"; ctx.font = "bold 56px sans-serif";
    ctx.fillText("最後一班捷運", 84, 218);
    ctx.fillStyle = "#cbd5e1"; ctx.font = "bold 30px sans-serif";
    ctx.fillText("BL15 忠孝復興站大夜站務員", 84, 278);

    const endLabel = state.endingReached === 3 ? "結局三：完整找回遺失文件" :
                     state.endingReached === 2 ? "結局二：物證未齊・警方續查" : "結局一：核身後提早交接";
    ctx.fillStyle = "#111b2b"; roundRect(ctx, 84, 340, 732, 320, 20); ctx.fill();
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 36px sans-serif";
    ctx.fillText(endLabel, 124, 425);
    ctx.fillStyle = "#94a3b8"; ctx.font = "26px sans-serif";
    ctx.fillText(`本次遊玩模式：${state.mode === "story" ? "故事模式" : "推理模式"}`, 124, 495);
    ctx.fillText(`收錄站務筆記：${state.notes.length} 筆`, 124, 548);
    ctx.fillText(`第五關路線：${state.s5.partAStatus === "wu_guided" ? "老吳帶路" : "自行推演"}`, 124, 601);

    // 紅印章
    ctx.save();
    ctx.translate(650, 860); ctx.rotate(-0.14);
    ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 8; ctx.strokeRect(-120, -64, 240, 128);
    ctx.fillStyle = "#f87171"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("站務結案", 0, 14);
    ctx.restore();

    ctx.fillStyle = "#64748b"; ctx.font = "22px sans-serif";
    ctx.fillText("無劇透紀念圖卡｜本機離線生成", 84, 1090);

    const dataUrl = cv.toDataURL("image/png");
    const fileName = `最後一班捷運_結案紀錄_結局${state.endingReached || 3}.png`;
    // 兼顧桌機直接下載與 iOS Safari / PWA 主畫面長按儲存
    $("rev-modal-title").textContent = "📸 結案紀錄圖卡";
    $("review-body").innerHTML = `
      <div class="nb-card">
        <p style="margin-bottom:8px;">手機（iPhone／Android）可<strong>長按下方圖片儲存到相簿</strong>，或點下方按鈕直接下載／分享：</p>
        <img src="${dataUrl}" alt="最後一班捷運結案紀錄圖卡" style="width:100%;height:auto;border-radius:10px;border:1px solid #334155;display:block;margin-bottom:10px;">
        <div class="action-row">
          <a class="btn-gold btn-sm" href="${dataUrl}" download="${fileName}" style="text-align:center;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;">⬇ 下載 PNG</a>
        </div>
      </div>
    `;
    pauseStoryForModal();
    $("review-modal").hidden = false;
  };

  /* =========================================================================
   * 16. 頂部快捷列、選關器（獨立重玩不覆寫首輪）、回查彈窗與封面管理
   * ========================================================================= */
  function resetAllStageDOM() {
    // 清除各關非 state 控管的殘留 DOM 狀態（重開新局／單關重玩共用）
    ["s1-tab-both", "s1-tab-lin", "s1-tab-ch"].forEach((tid) => {
      const el = $(tid);
      if (el) { el.classList.toggle("active", tid === "s1-tab-both"); el.setAttribute("aria-selected", String(tid === "s1-tab-both")); }
    });
    if ($("s1-claim-box")) $("s1-claim-box").innerHTML = S1_CLAIMS.both;
    setFeedback("s1-feedback", "先切換「包體視角」並選用合適的「鑑別工具」，點擊公事包對應部位核對三項私人痕跡。");
    $("s1-q-feedback").hidden = true;
    setFeedback("s2-feedback-a", "請依序放入「市政府→國父行駛」、「國父停靠」、「國父→敦化行駛」、「敦化停靠」、「敦化→復興行駛」五個片段。");
    setFeedback("s2-feedback-b", "三條通道皆可實地試跑（00:20:10 起算），看看最快能什麼時候到達月台。");
    $("s2-feedback-c").hidden = true;
    setFeedback("s3-feedback", "先拖動事件順序滑桿觀察「嬰兒車移動 → 黃傘掉落 → 誰抬頭」，再分別於兩次碰包時點切換五人視角並圈選能同時看到鞋與包的視野。");
    $("s3-xiaoyu-reply").hidden = true;
    setFeedback("s4-feedback", "三支攝影機表定起點不同但等速播放。請各自拖動或微調，找出共同實物事件並按下標記核對。");
    $("s4-judge-fb").hidden = true;
    $("s4-early-confirm").hidden = true;
    setFeedback("s5-feedback-a", "點選格內放置 3 個轉彎點，按下「讓剪影走一次」核對感測紀錄。");
    setFeedback("s5-optics-fb", "從左下「鏡→」開始，點擊它往東打到的第一個固定反光面，再一路追蹤到能看見旅客與林副理的位置。");
    setFeedback("s5-replay-fb", "播放觀察畫面中展示背板滑下前後的差異，核對反射層人物特徵，再將時間軸拉到白物剛取出與最終藏匿的秒數分別標記。");
    $("s5-conclude-fb").hidden = true;
    setFeedback("s6-fb-a", "先聽廣播確認區段範圍，別被上一站的黃傘落地聲干擾。");
    setFeedback("s6-fb-b", "先在左桌試演便當說法，再到右桌親手將拉鍊從 0 拉開越過第 4 格並拉回 0，比對去回程是否正好反向重現。");
    setFeedback("s6-ev-detail", "點選上方四筆關鍵證據逐一核查（至少核查封條與通話）。");
    $("s6-fb-c").hidden = true;
    document.querySelectorAll("#s6-claim-checks input").forEach((i) => { i.checked = false; });
    document.querySelectorAll("#s6-motive-btns button").forEach((b) => {
      b.classList.remove("btn-gold");
      b.classList.add("btn-dark");
    });
    $("s7-bait-confirm").hidden = true;
    $("s7-submit-review").hidden = true;
    document.querySelectorAll("[data-s7tab]").forEach((b) => {
      const isAsk = b.dataset.s7tab === "ask";
      b.classList.toggle("active", isAsk);
      b.setAttribute("aria-selected", String(isAsk));
    });
    ["ask", "present", "bait", "physical"].forEach((k) => {
      $(`s7-panel-${k}`).hidden = k !== "ask";
    });
  }

  function openCover() {
    stopVoice();
    stopS2SimTimer(); stopS3Timer(); stopS5ReplayTimer();
    const saved = loadSavedState();
    $("btn-continue").hidden = !saved || saved.currentView === "view-cover";
    updateModeUI();
    showView("view-cover", 0, "台北不眠夜・第三案");
  }

  $("btn-pick-deduction").onclick = () => {
    playSfx("click");
    state.mode = "deduction";
    saveModePref("deduction");
    updateModeUI();
    if (state.currentView !== "view-cover") saveState();
  };
  $("btn-pick-story").onclick = () => {
    playSfx("click");
    state.mode = "story";
    saveModePref("story");
    updateModeUI();
    if (state.currentView !== "view-cover") saveState();
  };

  $("btn-mode-top").onclick = () => {
    playSfx("click");
    state.mode = state.mode === "deduction" ? "story" : "deduction";
    saveModePref(state.mode);
    updateModeUI();
    if (state.currentView !== "view-cover") saveState();
  };

  $("btn-mute").onclick = () => {
    muted = !muted;
    voiceAudio.muted = muted;
    try { localStorage.setItem("lm_v6_muted", muted ? "1" : "0"); } catch (_) {}
    if (muted) {
      clearTimeout(storyTimer);
      try { voiceAudio.pause(); } catch (_) {}
      $("voice-indicator").hidden = true;
      if (state.currentView === "view-story" && autoAdvance) {
        scheduleStoryAutoAdvance(curStoryReadMs);
      }
    }
    updateMuteUI();
  };

  function closeModal(id) {
    const el = $(id);
    if (!el || el.hidden) return;
    el.hidden = true;
    resumeStoryIfNoModal();
  }

  $("btn-notebook").onclick = () => { playSfx("click"); renderNotebook(); pauseStoryForModal(); $("nb-modal").hidden = false; };
  $("btn-close-nb").onclick = () => { playSfx("click"); closeModal("nb-modal"); };

  $("btn-hint-top").onclick = () => { playSfx("click"); openHintModal(); };
  $("btn-close-hint").onclick = () => { playSfx("click"); closeModal("hint-modal"); };

  function openReviewModal(cards) {
    $("rev-modal-title").textContent = "🔍 調閱已留存紀錄";
    $("review-body").innerHTML = cards.map((c) =>
      `<div class="nb-card"><div class="nb-card-head"><span class="nb-card-title">${c.title}</span><span class="nb-card-tag">${c.tag}</span></div><p>${c.body}</p></div>`
    ).join("");
    pauseStoryForModal();
    $("review-modal").hidden = false;
  }
  $("btn-close-review").onclick = () => { playSfx("click"); closeModal("review-modal"); };

  // 點擊遮罩外部或按 Escape 皆可關閉彈窗
  ["nb-modal", "hint-modal", "chapter-modal", "review-modal"].forEach((id) => {
    $(id).addEventListener("click", (e) => {
      if (e.target === $(id)) { playSfx("click"); closeModal(id); }
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      ["nb-modal", "hint-modal", "chapter-modal", "review-modal"].forEach((id) => closeModal(id));
    }
  });

  // 選關器：注意第三關預覽絕不提前透露時刻與秒差！
  const CHAPTERS = [
    { id: 0, title: "序幕・今天不要有事", desc: "凌晨 00:32 深夜泡麵、M-1108 失物通報與深藍長傘" },
    { id: 1, title: "第一關・你說是你的，證明給我看", desc: "公事包工具鑑別、空外袋拉鍊試拉與初次誘問練習" },
    { id: 2, title: "第二關・追不上末班車", desc: "拖放時間尺倒推發車時刻、三條通道模擬試跑與日期核對" },
    { id: 3, title: "第三關・你戴耳機，又不是戴眼罩", desc: "重建第 3 節車廂、切換五名乘客視角核對動態遮擋與目擊者" },
    { id: 4, title: "第四關・捷運到底煞了幾次", desc: "三鏡共同事件對齊聯播、方向疊合、核身開包與報警" },
    { id: 5, title: "第五關・站在鏡頭看不見的地方", desc: "北上站剪影路徑推演（可老吳帶路）＋固定鏡面雙重反射回放" },
    { id: 6, title: "第六關・便當有拉鍊嗎", desc: "阿哲錄音篩選、雙擬音桌對照、封條與通話動機核對" },
    { id: 7, title: "第七關・林副理，你再說一次", desc: "站務室多回合審訊、三種誘問、傘面物證路線與三結局" },
  ];

  function openChapterModal() {
    const grid = $("chapter-grid");
    grid.innerHTML = "";
    CHAPTERS.forEach((ch) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chapter-btn";
      b.innerHTML = `<strong>${ch.title}</strong><span>${ch.desc}</span>`;
      b.onclick = () => {
        playSfx("click");
        closeModal("chapter-modal");
        jumpToChapterForReplay(ch.id, $("chk-hide-answers").checked);
      };
      grid.appendChild(b);
    });
    pauseStoryForModal();
    $("chapter-modal").hidden = false;
  }

  function jumpToChapterForReplay(chId, hideAnswers) {
    stopVoice(); stopS2SimTimer(); stopS3Timer(); stopS5ReplayTimer();
    const keepMode = state.mode;
    resetAllStageDOM();
    if (hideAnswers) {
      // 獨立重玩單關：使用乾淨狀態隱藏答案，並標記 isReplay=true 不覆寫首輪存檔！
      state = createFreshState();
      state.mode = keepMode;
      state.isReplay = true;
      // 補齊該關之前必須具備的前置筆記（嚴守無未來劇透：進第 3 關絕不補第 4 關時刻！）
      if (chId >= 1) addNote("pro_bag");
      if (chId >= 2) { addNote("s1_three_marks"); addNote("s1_zip_record"); }
      if (chId >= 3) addNote("s2_timeline");
      if (chId >= 4) addNote("s3_eyewitness");
      if (chId >= 5) { addNote("s4_sync_hook"); addNote("s4_bento_seal"); }
      if (chId >= 6) { addNote("s5_route"); addNote("s5_reflection"); state.s5.partBStatus = "self"; state.s7.physical.whiteToUmbrella = true; }
      if (chId >= 7) { addNote("s6_foley_motive"); addNote("s7_dino_secret"); state.s7.physical.whiteToUmbrella = true; }
    } else {
      // 保留答案瀏覽：從主存檔載入（若有），且仍設 isReplay=true 避免覆寫原本進度位置！
      const saved = loadSavedState();
      const fresh = createFreshState();
      if (saved) {
        state = Object.assign(fresh, saved);
        ["s1", "s2", "s3", "s4", "s5", "s6", "s7"].forEach((k) => {
          state[k] = Object.assign(fresh[k], saved[k] || {});
        });
      }
      state.mode = keepMode;
      state.isReplay = true;
    }
    renderNotebook();
    if (chId === 0) startPrologue();
    else if (chId === 1) enterStage1(false);
    else if (chId === 2) enterStage2(false);
    else if (chId === 3) enterStage3(false);
    else if (chId === 4) enterStage4(false);
    else if (chId === 5) enterStage5(false);
    else if (chId === 6) enterStage6(false);
    else if (chId === 7) enterStage7(false);
  }

  $("btn-chapters").onclick = () => { playSfx("click"); openChapterModal(); };
  $("btn-cover-chapters").onclick = () => { playSfx("click"); openChapterModal(); };
  $("btn-close-chapters").onclick = () => { playSfx("click"); closeModal("chapter-modal"); };

  $("btn-clear-save").onclick = () => {
    playSfx("warn");
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(FIRST_RUN_KEY); } catch (_) {}
    state = createFreshState();
    resetAllStageDOM();
    closeModal("chapter-modal");
    renderNotebook();
    openCover();
  };

  $("btn-start-new").onclick = () => {
    playSfx("chime");
    const pickedMode = state.mode;
    state = createFreshState();
    state.mode = pickedMode;
    state.isReplay = false;
    resetAllStageDOM();
    renderNotebook();
    startPrologue();
  };

  $("btn-continue").onclick = () => {
    playSfx("click");
    const saved = loadSavedState();
    if (!saved) { startPrologue(); return; }
    const pickedMode = state.mode;
    const fresh = createFreshState();
    state = Object.assign(fresh, saved);
    ["s1", "s2", "s3", "s4", "s5", "s6", "s7"].forEach((k) => {
      state[k] = Object.assign(fresh[k], saved[k] || {});
    });
    state.mode = pickedMode;
    state.isReplay = false;
    resetAllStageDOM();
    updateModeUI();
    renderNotebook();
    const st = state.currentStage;
    if (st === 0) startPrologue();
    else if (st === 1) enterStage1(false);
    else if (st === 2) enterStage2(false);
    else if (st === 3) enterStage3(false);
    else if (st === 4) enterStage4(false);
    else if (st === 5) enterStage5(false); // 會自動停在 5A 或 5B 原段！
    else if (st === 6) enterStage6(false);
    else if (st === 7) enterStage7(false);
    else if (state.endingReached) enterEnding(state.endingReached);
    else openCover();
  };

  /* =========================================================================
   * 17. Canvas 繪圖輔助
   * ========================================================================= */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStar(ctx, cx, cy, spikes, outerR, innerR, color) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  // 啟動初始化（還原使用者偏好的模式，不覆寫遊戲存檔）
  try {
    const savedMode = localStorage.getItem(MODE_KEY);
    if (savedMode === "story" || savedMode === "deduction") state.mode = savedMode;
  } catch (_) {}
  updateMuteUI();
  renderNotebook();
  openCover();
}

/* __VOICE_DATA_PLACEHOLDER__ */
const VOICE_B64 = {"e1_ch_01": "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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVICzwfTzI//NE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VVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExK8AoAQAANgAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAAAAAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV", "e3_ch_01": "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xKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "ep_call_01": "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fIju8eKcyoz2IG36gCzySC17tgSr4Pr5M7g5xVc6SSZa//NExDoSaP7RfgvQHmXo9MsxT8n///9my3bp30XJoGAndhgMupp1AnxuHTA2ryEsE915SsuvUvKzYlMEGFaGNwrXMbqX/m/6UGFNVBStLps+VfCnxEFTAmNf///oixKe//NExEMRYbLZngvEFlN+halm5UblsA0GIDJJTij6p8wdT5vopKtz9GYOdS5v6GBnlYxeOdlVHob2b9Oc8nrbIQzLr89q///zkVCUJOTU5zurUI10FP/dt0LwIsgzpcs+//NExFASKo7BnlGKOiml/U75G///qepzABCPDvPz5NLhJzud9JEekwGY+bGMYgLl+SuBfjHKL3+mERCoART/I3ngy/DX/TrBgDPkDx+ogOJgCGCRWTPV4f/8r52///Vi//NExFoRumqkABBHxWJMLqDkdR5a7FKujHE3FAWLvcA0gFbktBYChYl/8SFyxUsoHCoI2v7Am4iKqt66f7PjYoA/VeCGHmKfgrc/5eV12mhQscAAmzRRxAAJWbLChKZ9//NExGYPyVK8AAJKCMDNcpeUoxyCpWavIyt/Mpisd7K6SXudQgULuYff5MHbv/+2tVWAEglvQEBgP3W3JAYMqLHlVc5vxjTNrH/caex48bncAAsPzCGVl3cd7mNb6b/Q//NExHkSiVbSVtJEiMiqgiQAg813dHWoqAQK4OckeW5S5X////4liDIet1qrAwGneRqrrFgY9oBMZVWktTqur+NAlQhSoZuPAgk1+xIBA7U/Z88exhxQgmeeQdh0qSeR//NExIESAU6+VsmKsDohHDw0AQdDoat4aOpuZm0kAnFJBANjo0mpTEnfAkkcn+p6BnDna5SNYtaylDuS7LwhyIIFWvFEqYglroyuwEuTxjdZ5n/2+W+JFGFCAUai37Te//NExIwSMK6g0NZYTOp////69KqEtKQQDeWM0hQq6zcmhP7vOm9AWAzW5WcBm7i0uxWBTN7RLnmiIctAh3kg2YivkVmqg6EdotBk+lava4Wm//+SynJoo6nwz////+5N//NExJYSSVa8/gYGGoQMpuS4Af+9pdWt4I7CzqXB2wc+xVsjPKdCcfvlkgI4WTGyxk/uUJQMBBmOeOR+QX7sVbQek/jOYrcjHrCEJKjBoY/igsxbhGwHhfu/21+pACo///NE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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "ep_mgr_01": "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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExOgQwuE8DCgNxDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExK8AoAQAANgAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAAAAAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "p0_amei_01": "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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAAAAAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NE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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqjngTEFNRTQu//NExOgSqUXsAAGYCDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExPAU+ZlQAGCNoDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExK4AgAQAAMgAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "p0_ch_01": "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qdQmiyevq8kqgE7qEoyCIWDRpoHgDse4dNm/aekct9UH2cQRdf/64aBe01pdV2f///v/+2kXjACJoaP9LxQLOikOEJua//NExFMRANq5vAZSFvUhhlfLdUOyhdmbPDmWB+PXFwrcp8f9BZpxelbj3fzSr+Z1BV+1fp85//hjlTNq6agnHFfU////EKrwE3W+2XiAXZzQRsJCN7ROUgGcV4tGiGnJ//NExGISCXbifmsEfrD4qS5p5qI7N0vs5FMo0m//P+fSoDiX1oSogAK5zKCTzuV65BzpW3V1M//+RrEOujAA5ZK06AB58WSALQiS8wE8AWKg6NYYvKrHoGABOHJOWtTi//NExGwSIc7ZvmrKVkWnO/Yz21b0KzOhC26G+ExUvkNxQgsZ3U4oKs1wNJSeqK/1VYArtsywIB/MsaYLEHsS+Vuvi4ZZtoOW14phM/30oIb6KzjcEmnOgltEa09H92/6//NExHYRiZbFvpmKytPrd6f17K7ELyI9v//////////9OO5IiNWAAqRoqAgLSROEVABg8xWqIAFognJfOm38ETX+TZ9yY/6jg2jkGAwayNWjovIjnzq9LSIJjCnFxo8E//NExIIR4tK5HssEjX22/t0SUa7LeSq////+ulICBqyJ3tMCgf+6jdAOCga/VWIOnOy7swFY8oa8sX+qvxmzLWw8kzWodEWkBlg6z6MKCwIHB0EZOlFD3fLNEBNf//////NExI0SeY7BHoJK0v+FCSTragi9JMQDOGB+9PGa9K4GPxWfQ2dbs22CeAmCQfCCGYw61acqJl6rX1n/99s2cEIVRcAWUMuv//r0Ko1bT5pd3iE44OBG3//9FLJtNQAD//NExJYSETLCXsjMlCW3AAzCAfvJ4TOcnbUlMGMHIQzTRBill8Q0jqw2z7LibIAl0AQpGnRGAcpxZer8j2CACtAQOjhMYBBZSChe//+LnccAoHI+ttauvTS6iBGdVvb///NExKASmYqtvsjKnP/////3kFzh3mo772oABVyNoXIwP/b0CAGxhQlVMXAnNKqLV0BhUWT9Xg6FjvIa4S15SPYv0l9mOI9u2gz1E61PPffIKyIOIzIRaeX/q9OroYVU//NExKgYWtqyXspKicKh4CALjrmKeizGWndEUfYdOFBFSaEHRt//qv/+YYZcytG2POG43Jj5QwuPpiADbNEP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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExK4AaAQAAHgAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAAAAAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "s1_ch_01": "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xJIS+Oq4PsPGOmVttP////9UuC/+pMNKJyAVInNd/uAB/VTBhQZpXr7fxvCutZujxcf/1MSTNVUBMvC1IaqTHG1/z/mevmakUvOMc0PNiwzGqn/9yaMqpGZjXxUU//NExJkVOp6w/sjFEhUhDuk0iVQjEYtNr2d0F4mEgAgADk3AbEYbg3WUKweaxLWghDQx0bDE4rcR+WzRZIJoFQOuA4hBoypoXEUXND1AAyguwV0coipPlx1qNHNNAP1D//NExJcSOea+X08YAooNgHCNIR4pklLPv+HyF8XIShRNibKJuk+3/L6YuA8gf50fIx5aL5cMDxc/7UIGEp49b/zRcUJiv5MdIhbgEA+rLeKpLCwLOU0RS8fqXbpWguU///NExKEiOebyX4+RIs7LgppkzXGl1UGhbatKogJrXeLoBA+PrF4AQoklFpLskLSUrzBC1eZ2b5/5RxjF/HBikXXjay9tvff2cmd/7bTnEmBlb6////7Q+Lioqxim5gLC//NExGsa2ZLIv9hgAKqruyeq26BQPnHbinEsZYk2C673dMBVIG3yYM1vVEqxmi4fFdX/kdf97pfbN9dUHQo1qUj7SMibcprV/9G/oJBoicKhsv////5YJLUtij74crqG//NExFIUIZMCPnpLCpxnxJOaOj6v12PIWshETKHbgqQqT3/zsurn/zPF6olnpEfk1uwEo3vWNn+TvRQokbiP9y5L/Vc9oJuTl9M1ySlMgQkifEIkCjbXhF1Otzw21Oz///NExFQWwaruPnoHJiHrXfSG/akCigwBf5wRkE4MU64OQ5dzZTYkjNT5Mw264uMEPKrZ0EfnNTqL97Jtl7amo1tiH2VqYQ1UE6KVlaEeWGfghNJK9HsYCaVBktdVZx6d//NExEwSOZLKEHsE7K419DA0JgINAZBgTWDu0o0WUAizj80UxDn8kNlCPnlmsAwiHdRJqyhK6nKa3VvPbp3/TWvY4k4ShyInoTs3xCB7P///31oEwmIByD/7yGge280x//NExFYSKVryVovOVoykRktBEygzAI7aSMGG/7EJm4wIgKLoBej+3pfCiTB0sGkqE1+lYKoktMqquexfdV///qrJELEgJrsFagAKBFWs1CA9uJznjmy3klBCVGtpk3Sx//NExGASEPa5rMpEcAK/qgWEF4mIRNueJU9LMhbUq8S4lzYd6y2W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xKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "s4_ch_01": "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xKwAAAAAAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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qqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExK8AsAQAAOAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAAAAAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExKwAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq", "s6_pa_01": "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GxAIYfRYtYPwICTiNR7pgWobbDt4ISfsIPjE0vFLKL/n//NExCMRSPK87gPGEthmJURBAuCgOiUa48xYxqw9s344XYqYQDmOf//+FjtGKrSqgNgH6zgAFUXpL1oCgHeTNlgGIUI1W+x99C+toMVqIJu3vVblLqWSQrGLIDAszqhz//NExDASGTqsxMISeGF6cal/Nq290ygKGJoCk2n0VNlE3SxlMxVEN1yNq27gP8wh1ze4s8hwxcIH7Qq9wMv8xmXoohzZ2oxrO5kYHqrWI5ZA7UI9CPIcjrb//7yqMgxt//NExDoSGZbeVnpEjrShL///1CrSPFMEiji9SgAVb1NgGlllBsbIXiDYOTGNNFlvbUF488BbTAAK+la0IVux/3be1b9jvj3dEAYcSCRRZOFzCjhG7/rsC4BNs6rmf//q//NExEQR+R62Jg4MECzxv9NAurgaUgH9k68q3AEo748FqW1pjLk+tiSkUnEKrz3QMTwV3K5f+eSEyqrZodVns7c39f3qvdzsJKpTlib3f//kf7Tw1UE6uWqSAZMaiuei//NExE8Q4aLFlnjEui06UDvztDGUKDoISpGhEilYpVx11hHr87c7bKpYZq68DhGo6EHu7bMqMBMNhQD9INH0Ef//62bZEtO6K8Fkokj7kArGORSx7lEfpO0OVcEQa45m//NExF4RwSq9lg4GCm6182WmKFtM65ppHKU3S2lDIazt1Zrr/+/R2a9yFEFBuLrckipyN3//p5XG3iusrFUAOqQScgH/WaLB8pVsBz5UmHp7ogXdHkpjjUDhhVClkZOq//NExGoR8Z65tnmEck1ifQqoc50dVdVUgtVej////KOVxaNBG+NPnuz+r+ZFWVT5YessgWti1SoAZKNDcxAP8KZabBHhKsbfK+f6004+cze72utuoBRKEwbM63cMIj2k//NExHUTCaahlsGEThkFxoKmpUAhtS6X8gkQBaRDt53a48Sd///69mLJpLQrO8H3KztagA9pANQZYRl9A2pFQNTF3HGWCIEHUadxmxaA5QL+B7Y/jXIeydSAwSYA7MMT//NExHsSOLadt08YAobeA+wESCYBgocLUKmFFJ8c8ZEccpkOLJHGxe/jgGPJNJEn0UzcmUjZR//umeUaMbmBkkbrSXSTV/+eNzRk11tyeNSimpJS0Xq///6LtT37/RZA//NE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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV", "s7_ch_01": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYzLjE2LjEwMAAAAAAAAAAAAAAA//OExAAAAAAAAAAAAEluZm8AAAAPAAABYgAAhYAABAcJDA4RExYYGx0gIyUoKi0vMjQ3OTw+QURGSUtOUFNVWFpdX2JlZ2psb3F0dnl7foGDhoiLjZCSlZeanJ+ipKeprK6xs7a4u73Aw8XIys3P0tTX2dze4eTm6evu8PP1+Pr9AAAAAExhdmM2My4yNAAAAAAAAAAAAAAAAALyQAAAAAAAAIWAqo9aKAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NExAAAAANIAAAAAGhVeH1QrnJ/+qFHFkX/9UZnapmEHRUuzuRf/opmIdP//9FRhB0/9UKYYQdF+pmdtGY5FT7Ox0UwwgWQW+aVaGjLsHTACHsxWkPxYXrR7MHJ8OBs//NExFMAAANIAAAAAHOc/OoQAaotMIACgxWao0FDE+vIKEjdro5ILpBJBn9ittcMR0gMCMnnOO3vrEbcPWeF71xXv/5QEAbUyCBBm+dIFGPa6NVHtQUYnXtGky3WVqC9//NExKYPUt14NBAFRKYtQk1dG2pm2K2Ue5Nuot5a7fX2mIKcELitYUCgKGEbdIGFxWjlBAT6ogYtducMnJAgcnd3Z5NOCBAmAyadxD/IIEAAEY93Z920RBNPf77nkAjG//NExLsfax28ADCS7IgwyfxCGRCBl2Dre3u3Z7uz0yZCHPpAwgQPH6Yh2MV9fXeIn193iO7nfr7CE3OI7miV3BAYsz4i/E+Ig0kV1cuIJFpCzRm4s1HDjkmKSO8yo+u8//NExJAeexoADEmHHZzFooFZd7BKqa80pinj6YdHNLRb3qzlpbTcq3vm5svjtiCNMHjLK6CSCJKUvFSfmZP3H01qholtOqECtxWvuUvcp32pql45+tGl1zEzU0abN9JP//NExGkdoxoYLEmMAfrJIUVe7aLW1+NPTRC1hDs+Oigywy8dmqPIESy7TRT6D3L4Qn4YWfb8GGWReYAzUU0zoO1FOjzDCNgpjWQiIMLSOKQNeufmHWYo+tKptMS104UZ//NExEUfyx4MAGJMCM4u2hdQeacav8S5RpK8sHcyMlMynI2Po1NB1Kxtto01NFB0ZKZZDe6KLRC2K28CD31NyvPi5nYsulMqbSZi3ilKjAQMNAhKAdPc9QhH4EuZ7E/7//NExBgWqnIkAHmGJWINuFSUjKF+qFThiSI8lNCdvVii7FHQyeFmqUyzW8HQ/4hadPJUfmY5fXtYpF3mZFtoPj+ofQgceKfoaW/br9qeQK3himlSf2+q1n8DFZ9eHbNK//NExBASSZo0AU8QAGtZIU913ZOqOuR2M9Lv8i2Wdtb+/npoIRrkc6lQKVD2tixYmQioDPjWPuJ4tSGFaZBMoZRcbsfclSoSisWCsVisVCEQioVADqgH3A4AAuLkAwC8//NExBkYisbWX4U4AxwaeOkfuIhAbjxc0343c7QlNN/EgaFgdnvPPR0/jcbuDwtm5hv/xwgWHyZe5BFNZ3sv/8xTlqTQgZ363t//9zD3H0EQxf8sHfhV////////+tv7//NExAkRSmLEAcA4ARdS5p7DgPyJEPBwYDg0aF3HBoQQaMN3MHCGzohcxDTCG44NFU8bvQ4fSYeTcmJBgAXkSk6/AzUPcBA5TSrZ/93iH9oMg2Y0lp/YJsxFYqzwbzao//NExBYSMUcCeAvSDvyQOYSiVDUWlQMC4SEoiwg+LGG69Q1VWCPGm0YwNgHRkbN/Kh/Xtutzt40gR3/iQqwySrttrbrGQf+tZizoFmj7QjnnRqEDAqjkfljMDPTDfDJi//NExCASOPr+WNPQsk6GLsScY7BfGo8A0Hu9qh2uFYJIbr6JqRwN9BuF+5YXDtk/GVg/7//RHYV7LQQg1hhBYR1Fv1+6jGj+bDgYrN9a0sQCFQP3ebGED84qBIDaNWOQ//NExCoSSVLeTAZUGNFcQ5Na1Uf7/U/T/6FTQ1srDyonWVcn/////GdHFQsqhABxAFS84KyBeI2Nc4ArlL9fK7DnCUxNyWokCa//Dx6fcTzfanQDNWvoJJ5hZ7BF+BcB//NExDMSYOrN7IvEeIYOl1oiAJB0WEJHJdmf9K///v0/a1LaGKfejd1ctmHcsOKCOnt46jLNCF8JM8S4xoXhqQcLrf/jmTuv9QBbSosZ6bVayHYx+5V/Vuv1RvcXFnHV//NExDwR0Z8GXjvKdoF//U/b/9H/yPeH6kTGkZTgA/+dxRIwe1tQtWLYgotPpvFnaGKnmOsBJb/JBSJk1614VcOToaKmxxnlR1byqX3b/9W5Iw6sJnTobsWXEMp+//9F//NExEcRqZ7I/noE7sAWvVRIZV5h0yrq1mWWKPOSkV8PbwxujItFStwgAJHC7OKAekfMNNRUsc/kDCf3pMNH9aAKFhx4+IsWALqztYT/1/+v//nQ4qAQk5NC8wtX7zrA//NExFMR6Nq09g5OFgU1KzUu5vij1S5UvPWBbfpv42PnKCM9uYuk44Fk68kTd7ySHgoZUdz71l/lRA4aeiIOhlwiVV//////SqpoEUV3bVyCAfreq70EpHkz7hhQqq0b//NExF4R0PbBvA4QFrsli3iADB4SsuA8T//0Qg1l1msFrOp1d3YMz2rJ8v1V26kbohPmDo1ySPfi2yf/////F9ARJba06KBbwqwjBAtlL/C5dxNnJPgoJNF6mEQwNmbW//NExGkSQb7WXsJErk7csu7FuQOrWGCJMoG8/hZvlwK1fEAslJkkk4e6f///4ZKrHDYoHIYqjCDRYZ8A6BgK1LMhLBINVUTW6xPCkSzz5cG0F4OYMAJQOEANYK2lqQdG//NExHMSEKbNvnhYgroLRRXZVf//////qagp9rLW9//9ElBhphFV/7UBSWoKhAfrGtRCsgmM199uBagSFP8/CuSr/4KASXlZHGOB1ksmwQiKu8P1u0rQkmn/n5RNJDUb//NExH0RWs7yfmgF50xEplg60Gzv1/HTwYUociy1n////tE8io4JjlVeoCIjgMR4TA2Cw4QGTGYNnXn7PDhN+VZjy2Yp1VzLaWMXVolgUqU0OYCIFEpBEzWCjRyQl8FZ//NExIoTqYq0fsGEvAGOQ7///////bVFF6W3Mty8AfzOwI0O433IDaBznMmoR+ciYQ/5ZzssER+dvp1p5DsVk5G6dif3O8xmFSlM6f/16wgzyIeFnX+Nbca9UWHf1IDS//NExI4RGS6kKtDMtCGX7daypLoBWoxArS+rl2VYX8Kr5wHgQVME9VTJTxCSaxlFFJaK/J2foJQs8XJ9RIhj+Yr754q46LD/x4hCJDoiy8/zFcejxZ+NADCp1uIwu8RP//NExJwSKYrOXsGEstb8+ly/wNF2PEwDjn/Z0aBlBSXHOccDAIBHPSAnXbIwVZGBhyVpc7mm4Gz4RMUcOTyxUz4bbtI6l7TSGUu/T5SNUjaYTLsMnD/MMKzzk3lZm/TL//NExKYbef7OXovQOu77ufTn9v6lTvJba07+Kf9/EMvdQvLx+wLgnmZsWl0o6CrZYxcYsCA+HC4OJMf/6RS4WOBYIqB9gHAiDlZAECiYlWYKuEA/WeCAbWdSGj4VPmtE//NExIsdOdLSXg5WHsRhTPZlXVkEYH5osy1cO01aYdCZltRSuU2NB5c4Li2xoOHWVzigGDV3OdKr6tkXpHGdEvp7IqHDp10Mf8Wt4n7lXBJLP//8jWBC9bE1gDGCdZTY//NExGkYmarTHsHNFDAy2hN7+lF0eYVUrpukz5ZVcMCjVA0nnhzVE56YP1xWzY3rVtBXVTRGdLNVVRmOHkwfpUYW3cukkKpo3nXPNzBFKf//nySkINOuAwT9WNBh4FNw//NExFkUATrSVg4OEGkDk5RZBuI7ODvHjXFCURvhrOPW8E0j4gDIxxHkfhNmOEBhy18f1Q1Ba6hN0xdj4mp32NLPV////9Va54OjVWH0qoIB8APWcAcp7CGQ35nSC0tV//NExFwSiU7VtGvKVMIVCE6gJceC6lSoJ7mj18pnvpKfev3Auf6a8dn74fdH6iZoxxfKrpn/30YGNNiB/////s9VVYJBZ3AWMEoR6/uFKIxWEuRPK3DZEhmYpJ1j1LM6//NExGQRmaLFkJLKuFJ6iKy5Ffk/laOgLPUib7FHyXKnFkYmi1L7KaeVf8hW3//peQWLj9F2laAgB+BSgjA3gE7r3ICFh8thYdZwOQCryoOOIFoJxpxE0E5Dihsq1Iq6//NExHARoQLRjgvaDhdqP9tXzth4a3V/b+p25Uyh7Dtn/+j/6q1W3VMetYIAETQDPao0EwJ4+8jkQKnfsG/v4DGQfrALzrfci+aLLw2XVwuW4/x0hxJXHn1//Vm1fU0///NExHwRoZ7SPgvOEFbv1/7/5Cpyd3F/T+z7Wm9C89UxCtZlI03JOABugBVbDoTXeF2uL7qc6q12wm9t1Hbam4SVxiLzy2pnE6tHA3JR45837c7I6GHrHwsSqqJQ9yh4//NExIgSWdrKVovONL1h6w2VO5ZawUpDBKSWiIGGPA9dHvAhUw+CpxjaJNju2kl2hYNPlBa2RsgLmRRSR1HTrK+hK9Wbbm//umpH/9v9/M1YuYWj//6pNjfJBJF2tapA//NExJER4V7lvmvOViBMScb/z86kTDSMfdQgxhHFDRhgslMEpxk4qQZ8/tZiismOv8NEwUwhB8nBX1HkIG2ywNIyP14NPER1X//+vDuWetUBAbWGiz4EZUUqBwIGGl9R//NExJwR8da9lg4OEtqqpBSkwUKBgKCpRFOA3jnFez1mq7KlkTj8dqxWN4bJC7NnM/2oxtbznYcVK6B/9ANF1sn//0vf////6Z0TD00EkJyORyhgf9raOx2rBAmxYLse//NExKcScM61vMPQKnrLvyatPLnsaPs/8XWlQrt0bpdzFaqPKqNbo/ty5pVgnX///57R1EsYOxKpNP///W55o28YIrsZEBjW3TMNOysIhtym43F9grH8/Wka6l5hU/////NExLASaNKA0h7MGPCsr5nuye26L0RHqVkc1Ve1v//XeKEgOAZQ08aUijHeqlrn/5kaKrCVhRY5kBzcl4XSrw7xdzUhLKMctZZCeabtCWePVN1+xYdd///86ERZplx4//NExLkR+e6lvssEOmhlgOETz38lkmk3VR7TJEKpdFQZSRKkgfFSqgaWmVn7cbwAJHAKN6hqFHF3rzIT/OWjXf6/X/2tv+n9a+n1N7sZBTEiQ7ULLLRUoJjQ7SNjgWep//NExMQRqdZ8PsmEbDYt5qhU85yN+w+qFhaZTJNwFWIKDFHCzbiwvnP1fWYprcyMjXLyP8zDL1QezqcpZ7hzCQ1Z4fmcfhWwL2bgp4amn5/rvO5HSvUpRr32zK5TpLsF//NExNARQGpYCDYSCDBvtU/pz+8VptPVTEFNRTQuMFUEuW4zTEeFg6CbYMKDxEwMUx73wCErkocruJSzUoVSi984uhH7fefdc0VJv6ujbFSiRCnZbtVQmysoggdibiQD//NExN4Qic5MUnhEfA9RbOB/tblf4mv/i2aZt9GhSSdKWrP0PK/ufmt5rc3LbpGWVszlyuebNcl6RK8RXAQ8hOELEGaID8YJAbQhbnwLThvDkpoj3eKL8haD6OLicAzJ//NExO4Uiq40CHhG3QKOEVAostbhD9QnVxgAMAb4SlEK0kAaAPoplCrh8DUYorW9u3MWrZtQG5TxP0/MfG9zZZGvlPhsqXVp+wnU06nVRzaxL1uyhq0J+NMI9nsm3Vnn//NExOYOeCJI/CpEACOrs+1oqqo6HHQ2kJwiFQ6vS7KNHHNYgu6c/Vutvd1xI8mRsFShsVLiQU3ksR6uwt82mvz7FQyMnLxfcWP0jaJdRCWPkSE4yUI6YBmFchou53kq//NExP8ZQwooAU8YAWYrUNVoKsldJYcdXbnnh5tjX226FfT/12/J//X8zei19tmoulOvkqqurkIp8+SudbY4OPIT4qhb5TKIcD4AMhhYtQvToTQmQ1DUwK4b5pAxCSDm//NExO0kIyooMY9IAAAjElnw8LOcjvZ+Drs3IOiB2e9rf/6OK6aHsLKGB0HgOGgAKiRZNgBhhJ8yYYtrrxl57bhRI6YceF0KDMJWQSBJ063g70oOAJtjPFkOEuAiCfg8//NExK8TOjo4Dc8QAJQZKgkNKAPX3j6L/bVS1/v+zxOutFjGI6StaM+9RJ9NHIJ3MvrLVQYXcnyYeAkQQa3Tm5nh62wbEEmijpixlSY1gT/tKrwsqAgyQBFgBAJohAai//NExLUSWHY4AGPYCI1lx4AgmTy+epL0TyIHAw7kOfdPTT//yVohTkLYih3RlRgkyTb/Nu0f//0Sn1LRW+nW/HgyYnH5tf3nyZcZ5Q5rYPGPWqA1CaxAhj42mFzASCUx//NExL4PiFJINBvSDDh0woBjBoCBgrNfGoRmEw8XDEo1HQOBhOthVFYCBomHXERDOQyCQp1QgQrWxTq3blG78s+fzvfe6VzNe7I/MwJASxFoyIqIy+my4QEWSw5DIYGV//NExNIWaXJMEN5EVMom8QKBiN////0+J3fr7S0adJoKQBgeVXBAEMoyc8CITA4QKAE5AUJAKA7lwAIQGZjDC7mvBYHGLAcYBAaANAoIAiDDXYfiE46lemdyZysXRbqX//NExMshgZZkUOJe8HSkq/0///5f6e5sxRAUt+SBrxyAOAc8UNDspCXdySd////////9+lGDi0V0dGOhGDu4RURHPk5uSgCcAkkQ/7qjgIN1Lj4gnOChz8yoLGA7Y9lH//NExJgfYtqAAOIFMXE7c8riiiRS9t0BfdacOQwpQuh+JZU1L9VLB3q7SF1dtXzpU4fRa3iBBXUe5CN1LhwOnMQUKwu7NRs7tkbP////z//uUyFA4oKSmZjIJSp0lEBD//NExG0dexKwXtFNPQDPbvjT/8a1UwAZIRBg/+SsSVP8mgcVta0QEVmZ2NkTR8CbNqn+6DSyKZADQFMjQZAt6oF7CLTOjdHTs7kHovgSzm0t3/5SRAGWtVCk///+B9Lz//NExEoT6ZLIfMJElDUkWsFgGtBm43Q260BoFwkyglM9Sj6whCiE6K8phiKJzsOQwhnJ//9+UqM7f1/zf//fdCSNITIyBCgCgw3QTDBMcMOHKRuctB+oILeH1h83ruv4//NExE0SeibxvjhElt8MBvZRqUtUDFSVp2RH/18tmsTfr///v//D5+WX7dINeWQXmCKClMbaoUcptHWGx9yIutiuf9tfJGZJAhe0TckiCIqOqniNvrJGETcMeKuynECA//NExFYQ6psiXhAHhxp8gsXR33d/Qy3M64zi7RCJ3jy8VUkFCzyQ5pkXwIbucvjnEz//qkHEblq9EbxVrNp3EBZoqUof/f22y2SnDQXQZCElMULZJZThyhSM9N9heblw//NExGUSIKrnHAIGFEADhYOic2B0ICB460HRhBITafE8kx0RFKdBcwUo/6O5Yd0K2/Kp+tbbw8QZC8rImVdtvsikkyc2GKpNk0mjdRhqDHmAimzvbwge0sXO4/duVZQF//NExG8R+Kb6XAIGEnpm0LEJg6KmUlbWYrUlB6fnA1X//+0j/zrWUlGpBoCx6tvPpZHLJCAagwOgm7ifuIHSNyA7rlY4hVAIK/4HqT0oo0osW5mnyUlNT9TuOGQZNoDk//NExHoR2NLnGgJMBFTdF7hDLnSzVrY9Qfuvf//0J91Cat7Z3h2a2S4QC0n6aZiP23dijpABE4Eu+vM/9gvrXx5Dp3/Sm1dtBF0yuRX2XFV7MliODORQcsq2yjv/1oT///NExIURkMryXEZEEtIiK//+09bJMZUCB6ytffgwP8wCZgPAXHoSc+cI5mJHALl7Kw9KmQ2+7s+IpoZ8SFwIVzEMTtRS//5mDgJhuyz/U+wHwOv3qEr//8hvKIAhW5Bj//NExJER2McCfg6YCnSIhoZphr9QNZ4KiMmBooM4jWGBN6+lp8rIRgv09fb/qM9hud/QGpT3/Z6t2H6wffBAH1AgGCjmlBggGSCLoYVYnWfOVc804ibcLC59P/////////NExJwR+UriVlpKcvrt0VnZcyUyyvu/5c8nmTIyE6aUy/hdP4R8frhCk6VwyRIaxJBke9S4JHTQYQI6qoQTIzorWPV0lW0aNuK2YUkQMow8elqc0hbZJbbWEYcSACnI//NExKcRSOsbHlJEMgQYKA32vsjEHkHcYOghFR96rFy6E6gRloRSf//p3//8XZE6S/8s/0Yv6ehFgtIcYn7dDnCkP0rpCHv7jOcFpPEVGs00t0kbKCCnJpuna4MjuMTM//NExLQVexrEADjTqH8N7QaFyAIBAaPFwfC1ZRAgC4DGvA5CLH63kydjnYSbCghU5hT/9GkOGQSZY/7j4BPIUxhtNyF4lle67SyMgPiDuNCcgxIuNaOzq8U1ssUHS8Tk//NExLES2urqWhBHcwsIyELoIQKcJgLTTDhfJdbma8UvEbSpj8CznfvZMeXT3faLaKmSnxB1F4n3CM0JrBKPDXqCizwaLf/yz9Q8ArVpZVSyWuOQ8PgKLJnGCEpnI8da//NExLgSMHL6WAJMAjwYDKUyt+WBAba9XSjXrLNmS1UD3sWlhUao/wtxCEyPuddw2SNPv3TsOwFljLvuttTu3c/sn9ecA7TyAyhBgWcWPZQvehzRavd/+v/+1r7aZoYq//NExMIW4QMG/N4MUqAUMggvAseu/Y0BRV+W4TwdW9dvClRzPF22F5FyVWXg7wMREvsKEAchKrXOLq9IUB2CmrgfS04BENlAAg6OQR7Qy0s2jamexXoVBbHzLFBs6OU0//NExLkZSP7+/N4YWuNhtgscBol//6yS6ixfZrVVcKWzoBBSlAgFWoMQRJr76V6ZEpojfy7sRTWlufXTImvaMQABJc8yIlzpECsfkZEx4UbLirVJIlAqNExVRkBZrdWJ//NExKYYyZrONnpFCIImWWnv////V63BpiBAcwgEQeegmKAxWIH4tbpAEgDyPUpPLNZQyeBAdWPcPzFbtzBU1iETCeTYm2bETYCmVlUhp06HB7e5p9aUjA5tZd3///////NExJUS8Lri/m4SMKmMUpOUQDOhAHNpXieKtG6yiyRBE0MHs1wEoNUrQWbimrkZfknjzNQNseExk8IhgFOwWnWLY8NVLFGHYdHQdehez//+rqlb70qAGEElLhANipEC//NExJwScMLWHgvYCEQTSwqAUGfSpKifIgE2ocki3dDOrdSiUdJXa+iG9vlLqyG5S+Y5S/9DfKVUMUpu011UtgzhMS///9cqGx6aQiBSXcUD20licjpgRlab6xrDFAVU//NExKUR6LLZXgvQDlq431Nb38FaT+a/x3hjx+urvDqKypMqJ7TBYk49YOBsrvPWEkNUs8EzsAyz0///+oOlQ2stIggooQpoIIIA1DLoHKilNmOP8TsmK9uIB/uXqrGR//NExLAR4fLBnlpENjgx4iAiZuNQQGJBI0SAZ0LuD6ASUnRmRQIzyCZPqYAIxuEYkiQUbBuorNbYipJniIl4pqaZMzbWYlThmUSkdMU6la/+UFnlu9BJ0vqf//UaPNy4//NExLsSeLqM/08wAJXRUimtCz0v//y8VFU6lovMAHUu5zBycoHwQX134oH/jWUdTaft/ZbUhzOzlpSg5CV+80OM4R8/nyu2tg7jcECwsH+NCyGHK6AxKJSTt/qCI4Qm//NExMQh6uKtlY+QAIcLaqWRQ7f///7r+kzTYiJD90ig/rhfK1UOy9gdC//chMAjLLbx4HHspQPHtoSCbXpOzKszgAbOXUgz6u2p2zmZqn7sXkEHVzkwQ7XQW1AZyPSv//NExI8SeJbmX9gQAP1XVHXJan////UhZw4Rf/selQ5ilaslSU5ZHNHRau6hjlKhwthOwosbw1keMQbx0Lsk1v1wYLLix+EPtvIPoG7zBipnTuKbXHEyqcy43/6nGpdp//NExJgWUpLeFnsEriO2ufxC/nyaP1wRqjtTkuQWhs41n/8aHf1EXCu/EpsMMAO/JPNMajoNOO+kI5whdfkd5WVeoaEJi1xkToyn2ZQgSFY+SIi0zGWfYSKrASs9kxZd//NExJEXQaLuXnsHBhjaKn+j9Fzf7qWoMSzv+60QpxB/2VnPtrcwyGEXUogkypaE+c2QHAJzoKAl/gqKtIy25JO28gqpfCjOqtuGde07s17e/////+iOV0kIRqdP/upw//NExIcUeZrJvovEPIEEAg4MBHCK1h8uHwfSD9f+tRzuwhXCu5yb5SsEcsZrrVWN51lKMwLk8/vUpv2959HrbIRsrkkmLStn///o9QikkP5q0Wh5nKsqHAYwskRohYvl//NExIgSmgbhvDmEOo6tuocfA+/0QJOlZZluqa/xPo3S5AfSGWkks9+2lstkEjtJqGpSCEvqRhq66VwJIHXc7lSFVR26fxTgu6t9cx7zYIdUJJQvt2Fm9vT0r9ujGjr///NExJAVwprZvhiTHf/vStJmpLmdrHCO3RsFEB///bZbbIM5dDsTrYUacYlRAXo6khchrmIBaIvxJ5aEr1BQvLL96efpJcyIj7/DkQulBWGDjwOg7AA54r/qUBf//22///NExIwR+bruXDDE2upVF+//mltE0DkOEEkXDo5G0SFnMYvW0gaIBVRn63v7b3l07TGD7R8SXXMrLYxD2aJ6K5WDORL2f732yOn6O4H0Ko3Z2ZQ1b+2cB+6dNAzek6NY//NExJcRaXr2XGmGKv0hN+sB5kyGDq0OogqOhcBTEBw2xWqKfYo2/4o26YecnBKSFANSVkgqlB5XrQM/8Cmbf9lu/+o9ajSQN5FNBj9XoiBhpBThA9AEKpjZbWGrpRbJ//NExKQPySr6XBMGPoU3ehmue69DUfW65HChcFoIbhRVdvbyn7UyjZZbippucvlgyBjX//z3eo9/Yoqqho7jllsdwAGM4yvElJATQnUg+phxhXLmGjP5Mn3/2InRHtUl//NExLcSOJLnHNZSRAqAOMnHkoHIn4UbZHbQzen+3oh+vzf6tIxihggRxvc0X1+qAKhaMBA7zsZZeLs27TE4o6YO6RNCUTYXxDY3xBNW/9zBTcXNdivIVq0OOjI5GBdk//NExMESSRK6PNPEcBselY1lVVd4CIwZr1hODbvyG3////UktyMQRQEDGtMwUKITORC1LXZc5RnjiVIQvnI0EKOYENfB/StXPfidT4AjjPCAsa1zemo12yMzN/+xxsaj//NExMoRsZbqXnsE5q3NklhnfC7tV3///1zR1CoADgxVKNzhAc7SP+BBo5AzWYzKTNRBycUAK1n9ZQVA92aDmDKnsQhvb9bE2Jbul5Ve6s8qsCH17uQIjUHIjNU60SuH//NExNYSOMapdtPEdCORv/73tqd/DK6qAnspHRn+33//////0cQ/et0Blxy23TX6Qf/Aii0tVJQcYXMWSCrjhmkYzrccxnJD0y5OZ272qb2H+wv1/5V//KerRQGiB8Ej//NExOASSVKgHtMKcB4IGEc7n9v2QUD5w6UPPxcYPLisVtzEB2EUO4ahBIAppxAxO7oBh9wQyBzAK+oJcjIz/bzwChxxhaFMEAbwuVi4FHQmQ0J8GZ1hDuMKACKV1ajo//NExOkXqtKiXtsEkQxlytLThiTwnqiY59BsdnqFgctsXYm3k9/nBaCYIDdjYmyWaiaHraQrvpI8RXNa2SPmBUlWXH7sSRIlXkmA5wSEhgpWSsJ4lAFXxcyCQlMzIDYV//NExN0g2wbeXnpG32JAwjd//seVcgEuKEqT+qpgFxybaNOxgbrO2CkxdyJUxd5CHqjOp01r9jUOocdltJS9fsIImJplJForFr3iP9cYNDBPPv+fNLCgOGHR3zEBSBrp//NExKwaEbqxvslS1GHamXCn+jxm9RVQjc9I6aokN2b7aMuhgf5FMOO3ajGZGZOikS0qaNMXO5y1COmWspOpp9T1aCtwil3PhtxyOfu6e+4kK47F//31BiCIFeCQDHOp//NExJYUobLiXnhHDv1M//+mKyBxD1vQ1VVAFW3f9kCggfu4SYRKv4JGCyojba2mb+43/NszgXnAkt4tHNfM1pd92ZG3nFIv/6L3qcZz2fTV1VgJEKlAYNwihkXRvQut//NExJYTyZ7iXnjFCrR//+z7fuUgCza2REAYKygE4IonACFUppOi0rStHRWhmoY97AhutyDlQOUrIVIxqF76o9bf6n1fjdrf7a+bRti6G///////0//05UohKG1EOfIq//NExJkTIZK6XsGEyAAPv/dCAICB/aQKqIqT8pC872TgyJxCkEGfooxkQ/sKBdwE7V4+gvWtev99Sa6qNl6/x3gxtVZQzOhnwtPRbOd/+voWKyCcXhIWyBR66kI0iJmJ//NExJ8S2ubGXJPENo8kndAziCb59fA/EvDgqU4VtrDq3TD02gqL3PDIj7lOMqSaYoVgx2Gtq+h//bG8a78TMb0c973Y5oH//+9VVB9MtQ8jYJcs1tTTiQGZLA+VT1wH//NExKYTUbKyXsLEUDM0sHyNhsIY9Wln8DDlqLKL/TYG6JVkhEBgq09zqxoiCpFwF874uAhLWj9U6Vzv5X56R+1R0SstLAAUaHeYf62aB4BYFQ0Kg05CrBZdmKi8TQeu//NExKsSOSb3HnrKruWUWnhERDiIy5BZ8kOH7WIi5Pak3hEnKAYMCp9Rjlz63/3Z/Lu0FJyXDGT/W/g/TU04HJJJI/o0CQa1LHzH8dPUzHjcuADQtyM8gatHJBjCorRy//NExLUR+JrGXnsGTl9XbpMVm0HyckbQoUCh5daNk5PFtiHvznKFpORiRj+GVv/8ahCE8jqkYQQOQAgSIMLm+gbOGF6ul9QEI+UAABgMHpsWuvTGEYnvzIIittuuujRy//NExMASaNKnHEjErC5tsgJygkXBRCTkb50Aj///gCZzhDVBIPhwWyQtHemcaFCmQc9h1NqT2X1zaj2WykoWMBgH8oTcnFRzatrkc1HSJhwTwQAQER3WuqhsSe4mIk3H//NExMkgsxrSXChSf6BAGguHsSh5JSLm1///vWpFJ7GKmiI6lCk7qoWoxvJ79Ll0DulU6e4+Ic8m1tsfT3+qaZcqlsHbC43GbDGRamV3x1llWEgaxjUAkJOZ2DAYOWPA//NExJkhGxa9lGBWlaCTM79zMgAAoJCIKMpW0s6TOwTesabCobZqqL/BEvmR9InvTKHmXzNAMWAOcEfi4EIHXi+tNamO/////1s214EU5ZAGAf3mbLSY96AbyChW9xb1//NExGcUuQ7TGNpGpLbi0PHbws/1Rk/3l98oGqjJEy1YDGh4Ij6GpLkCZUkJIlbRf1XtG24F1hoIIxEhFo1CPCP1b//pq1qRKVJTpSGBTeXSEuEB+t1hQjNpmiukJJ6r//NExGcUsWLBtMLQqEqNAMrEjGK21YQkZtQdM5+iivWGn4uPCPdlrB3xBeUDFVQpCKnRz5hB54IuS0ua3iAHZaDzaXqab9Fn/+tJVQsfPCQAAZOtAMEGmYAJw0LwDfBs//NExGcVwO7KdsPKdLrf2SVGN7CoUdXtiExf4J1RviD1Q2qdDdDPQGJG3fSpAosHTpdg1UHiKqyX////49NoFV0dqgQqDD93HTJabu6qEp0eby6UwgKqatmCSaetgXM+//NExGMRWOrGVIvEOFHyj81tSzaHe2hz0HV79NKLrVUKDK0HJ5Aw0CAQFRFnqhr0r///2c3szGpgB7UACw7a4aFQJF8Ki7OG1Pqb9FkY9XP900IT/U6EV5GccHBwgHAA//NExHASAXKo6tPOaA4V53qJh/I+2jTnkIRkIerkzud9T1er0JU5CKc5537EIHAQXzRPReIgDoNf//////+yE/uLuNzm3YWb9PaitdiyKNIS1o8PwCwqME4sRxrB0Tw8//NExHsTqsrmXjgK7NzM0pWdf/M9tSd2d3K+TAzdu4MwYonyZR9cmD4QZg9LIGbJzb74xvrQ+hZhNRUGrfv+zZ0YPwfxj2ouOdc+kLPp7PYvHfCc+EihtX2Zq6bL+SW8//NExH8WUvLIACsHicm1Cnd3GEbMoAGgNQ8UWI6LvgMNtrTOha1jDzo8e2gYO+nsCKiYmXdrEVcBVWrDyijyY8QY5+Gg9BAOeAyj9DALlMVB9WIgmsOBM8oNBd/ezd0E//NExHgSAUL7HBmErIuOaKjzCP3fwmESCTgs8sg0ESLLepUJmImId2sRVQaG3Mg8UklWmj764EwVR+0qxsswAHw04DAI+KwgDBxBAoxzlk0n3NqYthxwqEmh+royMux1//NExIMRUHcXHAGMDhgcwAFbh41K3L/ZiioL2qu7mX8D950OTMcFCCF6oQUyDsS0ZXlqZZr9kU3X5V437l0nm2EKiaFEwSyCQYyCQRgpIt2X0+AwEwqAZ66KtLX1uSbU//NExJASSJcTHAGGGqH7KnzKmZiJjxpxzjJCEQhgCaDX5M3ktMKOEbgEKODKocxIWBjFEIumpTP2P47MfrHkn64J/t647vutFRrr6fTY7Zq93Rbgr0f+iypGlYd4dm5b//NExJkSEZbvEBhG7MDOJIIzwlBKkgQChmoBTcFpCq5fqIvx3qg9DBeljEGKUc4nTugwWlm1LjMuyQq/ZFfgk8ElrLfLarCL7t9dOsNStVCBu67JnRuMBn6EQZJz65ut//NExKMSEOcjHg7GDiajOrVeo/+1FtdVzkmJw2rZgLzxMNapw+Kyur+d9BAtGv1BgRrTQlZb/xEQEU6/ZZ//4/TkFYadpdZK8sA+cZPRD1wNwbS7H1GVrSpAhiW31Aoa//NExK0SGLb7FA6WEt9KgadSgIHXO+A9RAY1dCAq2CANhoMNiFlDhABRo4Dh8JOPuijKP1Eqmf/9IHbT/AyIomUFLY5IUjA/zw2Bfe6gFnRuvlzKX5goJojboSBRRqg7//NExLcRkPLjFgvKHHQjFhxRyh0TOs03ONiRyyReKqS4XAp0qOrDkipraP0nyqL//8oXc17vRGoQVmEX99YiVNaBnwOa/XxK5/oqUC2aJ+jYuVOLmWGngIyN6LgClmCz//NExMMT6MLqVnpGqi0GrnJ7ZGNyev+fkW8TR0Swja0aMf/WTDoTal//+6OHSeIWLMjg2tIyAAX2jSBcQD//ZeeTZ2BVKMcu5NHj05BGPUHZ+yMBLrr8YyJDPq37+bSB//NExMYTMPLeVnlG4tgowDtN46kiMwIYVYglmisc1YCG03/rQkCmiy///+vTb9+QzeIdVTbv2A1DWCiN6xHhUv0skbIGCwaeUxcueuD59vp6XvfoWodDZP9SzihI0q4t//NExMwTsXbuXjvKOgeDQRDo9gxoHrWkBpIf2sEbS///AtqnKRsu6CQVrbLGldaBM30WrK3OFK/F38T0pYTIB6zCjVVn81XHU4dElP4dVwRgT0iPOP/MpSlcqsvqypzi//NExNAS+XbGVsJGbFnlTN/2RRJVhqCrP//PaPxK5KoBB1PWopy2gfy8GcnUET0vzQqnzkxsQXNyjq2Zr7D002o3gjPRwI7o/7IpSyq396UUrZTLJMU4wYMO0lBsNRL5//NExNcTAPsCfmsEVmKkZKz/zuJcgxh518jAJBoFAoGVa9MCAtUDNiQYZUwsEjP4yZV0DMRnZ2qJKUxQSOVT3/3mUTR/9HKDNsCAm1WGZTakqrQolW1vGFFnuErkxb6n//NExN4SiebqXmDEuh55smrX////yEHVCbtxrWtD5VStDiHS9a0NY2VhZYF12KOZRke+R/O1+TVgJQozARmGFHqWZKXw87yrxqup6rhjBHkKeLTPfK//XVo//7ag6joi//NExOYU+Xa+XnoEjgrSlgKRIAjky2ZdFrq0lYokFCgrXkVdMKgL851/hF2ZSnDnUdYhn/FPzzWUGrBdQdMsB0yPSDYQUJQSaAQqBpjpcLqpSDbb0ltdL2QN76qj6LZJ//NExOUSYWZ0TsCGmHXB61qICgAONtikrYwBCE2oFW26/KNIUpEbui8S3oPUf6IeU0NyUMFbdvrMexGX9MiknWhmWZdLBOZwUA94qI5U9XVPf9bp367/u3jV3V3dTbO3//NExO4RaZJs/nhGlIfLW6D+OtUY6aGCqwZwWpHvUhKX1tUAlkAn2zMwBACIHBVBC8OEH89jVzcsjMmJDDGfw9WKtbMx1pbk7aSX7gwgIWAEXaWEXYkpoG4/oK6mCQXV//NExPsVWSpADtGGaIsq6XFHMJiXGGokKrJvEZAsdEyYBQ0YAkEG1IqLPekqnGAmoMxyQohiTYS8wdDQuaY8kZUDVriTM9IqMOQZTBJKHqfaqmVQeW/U2Tpqtsa4CNDj//NExPgWsYIwAMJGUcapQlDqAEZEUxUUAC0bQkHC540fapgCo4TbK5JIsJQInjKhKt5oqExx8LqIB5SQwwEDamBqAaybRVj2mdY1iipwCPS9anRJFG7jLFNVH08WgBoU//NExPAUuZIwAHjEuC7z7NLJVSKxtfFzJ6P5WGtcGAQa98jlpdR7GRMnnkGDWZEcpFyNT5y1Vcy4z42vuZwrfhHDpH5xicqSQvv/DrmULI7ET2pXmV/ukuRH/mZAtdwu//NExPAU2LIwAHpGNLRkPvQ7b0+TZFKqFKFqFWEw/qFRTdWsgs/dUpEhHeqDDq/GMiKGRJS+ZHrtG1N50r0oe/lD9+Zc1bYyC8m5jt4IAlvn3fKV92XwdbsYOM3/ivk6//NExO8ToGowAmJMKBvxdZUmlJ/s9N96cgRIzMiHw5DFJFd/ozsqaVMtmoVSRyZvLR5z8S0JynPs/sYiQ9vKofGaGqAqQSrqzPsu+3JnCnpvkM5x9FyWv+2/5/1ocpFj//NExPMVyoowDHmGJVfTVP8ci+0lXILBOh7XBkrbmuo2FC++su1GYWsV3YHc3cjZjyYl6+VyDSNws82yL0Uy/CZmpxtHyTa/0O7kzv37zJtKchDF8v1ykf3pinPmXTMY//NExO4VAYosAnsGB1Ydw7IrWnq5z2lslXpUkaEAKgfEEeHxN6FW5Fmfuoe32RMPPK5pz75GhTdsj/s+SHplkngZF9pZ6U3cjHLsMyVTjWVl6eZLnJkbbBI5+xVmB8e8//NExO0TqX441GBGXd7T4BjLlTlea6/Ln91jJ+3zqpqVSuFgQVmi2b3DcUNlmM54yucm65lIEF8K2KZsiFkoHf4Et33QQUAG8Mvg2Pjmqup1+McHqBiAOkIHvq7qg3gH//NExPEVkZokAHmGTWFwhwhQll29amWqwjwuFw+TBUIH6l1dP8c8cbF8vlw0QJ///2V+X45g5hUeug7/9v3X7a7r9lmBcFBjNk+J0Jw0GbGXL1UgEu3UC43fEGwnnCTa//NExO0WCgY0N0sYAR1kFFIWGBIQK5LfiRjAHdhnBdDbwBkFgC9EooH7foANI6QcmqtduhJznRU1TWtOs3OvdfxPXzLWuuLZaEQnKrKp9U4oHQ9w7CXIJQI5uVrGk8cM//NExOchiypIAZyYAO/7vn/qu3vv5n///9n/X//vz8qUyGpGkwx7z7jk1rHLpsUbqHHn03LD9KWWSX2UZc3VSAvfSDMCd8O0yiScFLWqr9yy698StfALWlgnDwRMTAgt//NExLMh6xKUv9lYAIPD9twIEfyMYJX7ux1RSJTzn81oCsekKIUXB90S2Li4jnDqBwASUDkeLQQCj+Bu8x+48t79oXxo/qESuU/////5d95gwOGhu/zdeUSSxwNgTh6s//NExH4fqtbVvsCRKmUBdpK6tOtwfhSKGJ660sg0ZXFdmHhkNSq9cVrU0rgXfN0t1NFY9UCSPnS6bzAzMzES4JiNQvBxhfADfCeBUxyBzzM8F/Gw8mO0YRMliKLIrGHO//NExFIhsubJv1hoAjJKcRkOcSjmxmznEUmoquyO6JqkSJ7SUZ//n1pf60tVPQZP//2dbKPo2o/P+ZMeN1u5z9RNAABkcakcktslbuYAAqQBx4NNdCMm4SkOj4hNQJLQ//NExB4ZkXqiXZlAAJCLB0hMXKnG0ABE1g1Sn4HDZprcUWeyQ+FTjFO9t/YcMazREkdQyA6ifGlKKWapNRCbcFoN+M0FjunwWymWNBIn/VSzpcyr+lXSW7ba4bDYbbUa//NExAoUmpb+X48QAmirIAEGLdCW/Cdumrrpb3q2fdG2TfwRySL/9lQ5k/3VFszn903Uk5xmZmIdv+Q4s5EST1VGTr9G/f5/+f6uhFEIdurhEuzvwgoRy0UW2yTgOogO//NExAoUCnsCXcIoAmZzpJt+kjL+h7/z5ProIDRYBARCKY5Xn9JURjuo8joNc5GQqXIQBxckhGARBEeTt/ablU48CCIgHTiVp/7K7ToKjgMR/fdViIeY/24kkggG69iK//NExAwSMFce/tZeKhiIR2gAmEBCwSAYsJ++iXafKVxiDEkkpVjnKBAMNSwDi7FBIJH2/ECwQhg55cj/psb/+sBAL//yPYp5H6V1OaPuQASsYCHD9L8puGQALE0OYlKk//NExBYSGQLWUg4QFJWiX3s2SVO7AhW4cHM9jI4y37YmXubv6PpMXGrBYmqEYjfBMOlTb9ba4Zer////+rS5KhBQCl9kGH/liOhYrI3IdMhRKKXWZCMuKwB5dEv/fnoF//NExCASWU7O6sPKrAXstYQ859aSV7/aJPt8II6uV8aZsaTUhd/23XcwReR0YdUjPdX///+1dW6wAXM2BlXHGw/3Tlp7urbqRFwg3WB4OPUBwAa9xQF3clD+1GHfF/od//NExCkSCNrIfg4QDOxJtZ38FVulREp+WomqzLRsTHjT+j/kvrRT3qosGuYqJRccus3+4wH9IA3EtAwhhet7wp97zK9rrwJ6/jG+EjpTVjVr9r/a94+4+WZv/ZVlSR3V//NExDMR8U7yX09AAjA8BYR+t2C2Rh3V///zvlnlg+cWPgAK3G2225JI2A0QJo5Z+Om6MPUaUynsNYkEY8uGQ6hQIKQODQ+YyKQsBYhTDQAixDDiPkukeE1Mii4/KWWq//NExD4f8napvZpoAj5Ubplgxh2mKaYszclHcnuLdE5piVGRozsMcvspa0GjiLDBFJTGaKSzcvlMdp9zT+t/7I/////+zGBp+YfFf/R0ogIIIKIKaCYJANpyR8LhmQQB//NExBEWkVLFlZhAALHD0Mg67cxq0grs3wEoQBJ6CeXDYXEFkkxWMZRzDKqBRHsaelmjQ3MR+kVfwN7jSK6+4TMtosBf6tbjXJ9P/7lh8gQe/3KlOnoqu1R3YQD+ySOm//NExAkSqabcX88oAC1ajBVUbYuyjVsqri6wys1twVVagriACknCnxh2cLDwsYOD2S39qq6f3pMVxMQdZHL/d0apBEGkuPuT/////op8tZZQKuRgf5NiPjUIj4Nj8GbT//NExBER6U7Y9nnEwme5DItYIxo1Qs+HaoFwvDlzmoEFc3L+7cuprqZ6hSjHW8zwZCV7Xs//yXYsJGi007EL86A7KkrACFC1JGmPTYIRPbuSAsQpLCcCckqhygfIWalb//NExBwRoUrJnnpETjaiWlFOy9S4IM6sYzbqyGuVv/yqUUDRJQNJbSo9JMPIERIGf///t/5Z/ooFSFGKShAf+yWR+8sCUoaPb3I2Saf5aK2SLN4x2pjyuZe3tK17oiHe//NExCgSMUqxHsvKVqVDB4Efv7mIzE//2VBzwxIWqfYzcWYkEiSf///+lVFoVgAxKi7bRWB/bKHIHbefrRiI1TMrgqAcKw/MD082FeFcCwEB0OOHgsft1j2Up8JhbvbR//NExDISMNa9vsMMVFhNN8o7vDAkVid2XC//h////u/9X3ZO/PBRc6ie7kqBi3ei2aibTnKd5RQrMsxWoiX1msOdv9Gd7vOkvrR/k3idICwYrIJI+tlPx9Yhz90X+E69//NExDwP+Ua4AMPEtV3wC+EDBNG8DD/B2hkRfkW6BqEfkbPM4tJNryvz2wVl3GgZruLCJg7+WsrsaSDD92TPoAAtjXc6D9DZwctqReFyKhZ4W93//////cpAVGBBUPD+//NExE8R2TLNlHlPRO2FLrwDxFLgmaQ7UkEt6VxY3FqgSPCZ3h9EER1goSVHD55Qm8QKVVXWeOOGg1cjRrCKEV7///+gWeHQtexCWKax1FUgVAErBwDMjChp0gj29Clk//NExFoSSM7eHHqOwlBlsYBqy00m8eQpqbow/IIWs5yNcpPOgGjXTFRsTOK12np4uNSAUMt9JCuin///4pQ0IBzj6FiJqGBLYMP5QcSicD/HcMZnYC/mTCdnKcNsJ5VV//NExGMSQMrR/gvSGI5bQUeGAjjBU25ZsdAVjkZ+ubl9vr5R4MS4ZwqODxWQSwtRKp////93lZFDo+uE0EgdqpTqwX1yQ0KlCYsqkV1vK41QwS1h+fT9sKJ3jX++IJmZ//NExG0RQWLEPHjE0BsaCoqUkLTEef2tQD8ocDEAP9mXdKSkMfyjvm6Uffro1BjMpr2U+rruYinQ9Nv/9PraRX/nckOIV6uQiub9KU5gwjbM3zhzsTgQA4TOXr4DBzKd//NExHsSAPqcMlPGFLMzO56InpEL4WgcW7nE88OawfBwMF1U4fWH5xgPy8o5Cm8mduOAEBEMIoRLEs/fOz+kyxSQOAhzMz8vX6kNGECUzk+6zCyObGCw8k7qY7h4Ow6B//NExIYU2lK8ABMHpLHEmgIj0BsE4VB4Gzhydx/1zXHeSKlXXcN6xLDTVKOYbTOqttdda1ytcmzVxHNFbLzJaaDpaobw+ZIYC0QllqMMApNRmkJkLiDaOMfYAwTuKuQD//NExIUZ4srICmBQ1MmorgEI+XDcm1xWSPYEYnFDbEqmzpGkrCMvzsI1rlc/0P4/So0ALBk8bDI55X/7v//+qqqpSRt2OOXCAa4ITxBSZEt5gjbFsritqeHcZlXsu/jw//NExHAUEVLAwnpG0Dac+qyykxvI8JqQdLyFrZKK5ATOpHviO3+0169auahrpEqdgF7LazLAQVNlnK33wVr+s7//7wVtR7KDVjjc0dGtQekaZKgHpsXUhEjDseJvzgdP//NExHIWMYr2Xm4EXsWHQSvzQeluSmHWOWQEb/+qJZsjNVVT1RiTIv2Palhj84dJmDzSAlQYitFUoEHs41ftqoQGoK61SKh8tyVaKgVEnAGP3Wjoj/Ge08yTOzzbx9KW//NExGwV0UrZfoMGkgx18YSrp5Dq1LXqKBmET5VzbfId/ILZ/ZwwXWKgqgtdqSVyJYPAN7pUN4TQHT6WCQTvBT/////9VQA36xD+0jKzOJQ22yqG6I7UGhOVHYdcmnjM//NExGcTGNK8vsPEdnmZJR7148mlXfOTz9kaifXcVRZbXf/+ieo/EcU0dTxWoqku79T7CR0xYj/////6FSEXnZLv9uKB/mQdhDmO5zlyn+Ih1GW4n9iNn4rFp6laowDO//NExG0SUMadVNYYMKxS3KiupRISOziRdFo6KWqUR76yqImJlQVF//VOiFAiT/////61BZ9cTacUlkccDCAagh2VUuRllvVZ9KQeYmjY5KuQHIXhZuYCZiNF0Cjhyw59//NExHYSIUrWX08oAiUkgpaQJAMIPAwWpM2TNi4VE+aIDDjDku6NWbIUsCgCMBcCYMIWJ17VutJnniTJcSwTA0HvXsyam/VjnL4wCJuXGYc////5upTXb1/////7zM3T//NExIAh4yKtvY9oAjAuID3L7miFAAAoFArjKsdgtstoAAlU8AgL4IAq0KBfTFeFIYI/BVme3AaBFEDFoKy0hjhZk8fRlEuajwKZmN4okq4jBQPEpPnzU6U0mHQmjCMi//NExEshSqrOX49oAPPMXUC6bnmonC+UkWMDAuHzE3UdKRgdSSnVIt23VWq6nounrRRTrZl//Q/+7f+u/rUlUge+iXd60tWqSIpApW8Lj+0KMC/jSXwT97FmfCdPYsk6//NExBgTgVLVn884APjcfSR5UJDDNKCW+hV6INiDaixmPUg3TtMsvVnSarKg+TJB0dqsE4tDByBk1f////Q6mEEdSIIaYm0t9aQ+K/JCCJZacZLSfhxLsjQl9u0Odme0//NExB0TKWLiVnpFBlt4Yhw7xjC6J45SYiZrcXPeXMr8L6P5vVta+4JERwj4SydP0gMHjXd//9n29dV03WKonGk5JKEBYfkQs1RISi45SHFoq1k/mmO/ZasJow/8sTl///NExCMSUU7aXgvEHu31K2qmegYcM9ysRUdkYKJS1rf0CiVhpLe/8GnrUSM3f///79mGlWCbbdpLrtWB9b9whoTf3uCTVBtMVuRZLjwCieIHvv5bv6sgMp8OfUpvUtco//NExCwR2drWXnmErt0M3RzTNJtn20kJL//V2f1O8KdJVf//a//N/SrAJySSSSRQVvh2E66kn60btpO6a/9/y+fza/5jfmPKMbyBjf+ABA9ccx7gUxszGwSWUjIiIB9i//NExDcSQmLZvmhNHiOZknWCAqawTekhJ1gQABEH6PhgyEOe9PO/7f///+RGP/+Y/ABkCSyGY44xjB+SHkAAAAf/OR5AMfJilEDUNUQZNHIgccDCCEPHOpcK9twpdsg2//NExEEUix7AABBTHeZQVrQyoyn0RIYmIDwXRtzH1c7trtttJDAoScIAASNDtuq19W8ElNKQMtTeeuzk3R4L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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExK8AwAQAAOgAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAAAAAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAAAAAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV", "s7_ch_02": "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xKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTQu//NExKwAAANIAAAAADCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExK8AsAQAAOAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAAAAAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAAAAAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQu//NExKwAAANIAAAAADBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV"};
