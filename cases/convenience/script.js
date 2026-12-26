/* ==========================================================================
   午夜超商失蹤案：最後一張發票 v3（專屬機關重製版）
   嚴格遵守手機 PWA v0.3.4 規範：
   - 單一常駐 const 語音機 = new Audio()，嚴禁重設播放進度或重新載入音訊
   - onended + 演出序號防護，無語音／靜音採用 Math.max(ms, 3800 + text.length * 190)
   - 四大專屬觸控機關（6片發票拼圖／配電箱邏輯／擦玻璃水霧／九宮格＋假條碼）
   ========================================================================== */

(() => {
  "use strict";

  /* ==================== 1. 單一常駐語音引擎（PWA v0.3.4） ==================== */
  const 語音機 = new Audio();
  語音機.preload = "auto";

  let 演出序號 = 0;
  let 自動計時器 = null;
  let 靜音中 = false;
  let 自動順播 = true;
  let 音效環境 = null;

  /**
   * 播放清脆互動提示音（Web Audio API，斷網可用、零外部依賴）
   */
  function 播放音效(類型) {
    if (靜音中) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!音效環境) 音效環境 = new AudioCtx();
      if (音效環境.state === "suspended") 音效環境.resume();

      const now = 音效環境.currentTime;
      const 播單音 = (freq, startOffset, dur, gainPeak, wave = "sine") => {
        const osc = 音效環境.createOscillator();
        const gain = 音效環境.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(音效環境.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };

      if (類型 === "ding") {
        // 過關叮咚音效
        播單音(880, 0, 0.22, 0.12, "triangle");
        播單音(1174.66, 0.14, 0.36, 0.14, "triangle");
      } else if (類型 === "error") {
        播單音(220, 0, 0.18, 0.1, "sawtooth");
        播單音(180, 0.12, 0.22, 0.09, "sawtooth");
      } else {
        // 輕微點擊音
        播單音(540, 0, 0.07, 0.06, "sine");
      }
    } catch (_) {
      // 忽略瀏覽器未解鎖音效的狀況
    }
  }

  /**
   * 停止當前語音與自動順播排程（嚴禁重設播放進度或強制重載）
   */
  function 停止目前語音() {
    演出序號 += 1;
    if (自動計時器 !== null) {
      clearTimeout(自動計時器);
      自動計時器 = null;
    }
    語音機.onended = null;
    語音機.onerror = null;
    try {
      語音機.pause();
    } catch (_) {
      // 忽略尚未開始播放時的 pause 錯誤
    }
  }

  /* ==================== 2. 全域遊戲狀態與劇情腳本 ==================== */
  const 狀態 = {
    開始時間: Date.now(),
    已過關機關: new Set(),
    目前段落鍵: "intro",
    目前台詞索引: 0,
    最後結局鍵: "strict",
  };

  /**
   * 完整劇情段落（嚴格對齊 6 張圖與 16 支核心配音檔）
   */
  const 劇情腳本 = {
    intro: {
      actLabel: "序幕｜凌晨兩點的空保險箱",
      nextView: "view-puzzle1",
      lines: [
        {
          bg: "counter.jpg",
          speaker: "督導 林副理",
          role: "區域督導",
          audio: "v_sup_01.mp3",
          ms: 4500,
          text: "店長，凌晨兩點暴雨夜叫你趕回松江三店，是因為總部剛剛收到異常警報——店裡的營收保險箱在十分鐘前被打開過。",
        },
        {
          bg: "safe.jpg",
          speaker: "大夜店長（你）",
          role: "松江三店店長",
          audio: "v_you_safe.mp3",
          ms: 4600,
          text: "保險箱門鎖完全沒有撬痕，但裡面裝著今天 NT$ 84,200 現金的藍色帆布營收袋，已經憑空消失了。",
        },
        {
          bg: "counter.jpg",
          speaker: "督導 林副理",
          role: "區域督導",
          audio: "v_sup_02.mp3",
          ms: 4500,
          text: "剛才在店裡的只有大夜工讀生小宇、來買東西的常客林小姐，以及進貨的 738 號物流司機阿強。",
        },
        {
          bg: "counter.jpg",
          speaker: "督導 林副理",
          role: "區域督導",
          audio: "v_sup_03.mp3",
          ms: 4500,
          text: "先別急著報警打草驚蛇。收銀機底下的垃圾桶裡有張剛被撕碎的發票，你先把它拼回來，看看兩點前最後一筆交易藏了什麼貓膩！",
        },
      ],
    },

    afterPuzzle1: {
      actLabel: "第一幕｜01:58:40 的透明封口袋",
      nextView: "view-puzzle2a",
      lines: [
        {
          bg: "counter.jpg",
          speaker: "常客 林小姐",
          role: "目擊顧客",
          audio: "v_lin_01.mp3",
          ms: 4400,
          text: "對、沒錯，01:58 那時候我剛好在櫃檯等結帳，小宇突然很緊張地說收銀機紙捲卡住，硬是讓我等了好一下。",
        },
        {
          bg: "counter.jpg",
          speaker: "常客 林小姐",
          role: "目擊顧客",
          audio: "v_lin_02.mp3",
          ms: 4400,
          text: "我還瞄到他剛剛偷偷刷了一個透明封口袋，用現金付了十五塊，發票一印出來就急急忙忙撕掉丟進垃圾桶！",
        },
        {
          bg: "xiaoyu.jpg",
          speaker: "小宇",
          role: "大夜工讀生",
          audio: "v_xy_01.mp3",
          ms: 4300,
          text: "店長對不起！那個封口袋是我買的沒錯，可是我真的沒有偷營收袋！",
        },
        {
          bg: "xiaoyu.jpg",
          speaker: "小宇",
          role: "大夜工讀生",
          audio: "v_xy_03.mp3",
          ms: 4400,
          text: "剛剛外面下大雨，物流司機阿強說他車上重要單據怕淋濕，拜託我幫他買個透明封口袋，還順口跟我借了倉庫那串備用鑰匙去拿退貨箱……",
        },
        {
          bg: "xiaoyu.jpg",
          speaker: "小宇",
          role: "大夜工讀生",
          audio: "v_xy_05.mp3",
          ms: 4500,
          text: "冷藏區監視器一定有拍到走道反光！可是剛才打雷跳電，冷藏庫配電箱的總閘全跳掉了，店長你快幫忙復電調畫面！",
        },
      ],
    },

    afterPuzzle2b: {
      actLabel: "第二幕｜玻璃門反光的真相",
      nextView: "view-puzzle3",
      lines: [
        {
          bg: "reflection.jpg",
          speaker: "小宇",
          role: "大夜工讀生",
          audio: "v_xy_04.mp3",
          ms: 4600,
          text: "天啊！真的是阿強！他拿著綁紅繩的備用鑰匙溜進倉庫開了保險箱……糟了，我剛才慌張把手機忘在櫃檯，阿強剛傳來卸貨車位的訊息，店長快幫我解鎖看他停在哪！",
        },
      ],
    },

    afterPuzzle3: {
      actLabel: "第三幕｜巷口電線桿下對質",
      nextView: "view-barcode",
      lines: [
        {
          bg: "truck.jpg",
          speaker: "司機 阿強",
          role: "738 號物流司機",
          audio: "v_aq_01.mp3",
          ms: 4400,
          text: "喂！店長你大半夜淋雨跑來巷口攔我幹嘛？我只是照表收退貨箱，雨這麼大我趕著跑下一家店耶！",
        },
        {
          bg: "truck.jpg",
          speaker: "司機 阿強",
          role: "738 號物流司機",
          audio: "v_aq_02.mp3",
          ms: 4500,
          text: "什麼營收袋？少血口噴人了！車尾這三個箱子都是照公司條碼封好的，有本事你自己查清楚，亂割壞貨可是要賠錢的！",
        },
      ],
    },

    afterBarcode: {
      actLabel: "終幕｜人贓俱獲",
      nextView: "view-choice",
      lines: [
        {
          bg: "cashbag.jpg",
          speaker: "大夜店長（你）",
          role: "松江三店店長",
          audio: "v_you_cashbag.mp3",
          ms: 4500,
          text: "阿強，睜大眼睛看清楚！舊條碼底下藏的透明封口袋，裡面裝的就是松江三店 NT$ 84,200 的藍色營收袋！",
        },
        {
          bg: "cashbag.jpg",
          speaker: "司機 阿強",
          role: "738 號物流司機",
          audio: "v_aq_03.mp3",
          ms: 4400,
          text: "可惡……我本來以為貼張舊條碼混進退貨箱就神不知鬼不覺，誰知道你們連發票碎片跟冷藏櫃反光都查得到……",
        },
        {
          bg: "counter.jpg",
          speaker: "督導 林副理",
          role: "區域督導",
          audio: "v_sup_04.mp3",
          ms: 4500,
          text: "漂亮，店長！不到半小時就把營收袋完好無缺追回來了，警方五分鐘內就會到巷口把阿強帶回偵辦。",
        },
        {
          bg: "counter.jpg",
          speaker: "督導 林副理",
          role: "區域督導",
          audio: "v_sup_05.mp3",
          ms: 4500,
          text: "至於小宇——他雖然沒拿錢，但私借備用鑰匙又撕掉發票隱瞞。你是這間店的店長，要怎麼處置他，由你做最後決定。",
        },
      ],
    },
  };

  /* ==================== 3. 畫面切換與導覽 ==================== */
  const 所有畫面 = Array.from(document.querySelectorAll(".view"));

  function 切換畫面(目標Id) {
    停止目前語音();
    所有畫面.forEach((el) => {
      el.classList.toggle("is-active", el.id === 目標Id);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });

    // 進入特定機關時進行初始化或重繪
    if (目標Id === "view-puzzle1") 初始化發票拼圖();
    if (目標Id === "view-puzzle2a") 初始化配電箱();
    if (目標Id === "view-puzzle2b") {
      // 等畫面顯示後再量測容器尺寸繪製水霧層
      requestAnimationFrame(() => 初始化擦霧畫布());
    }
    if (目標Id === "view-puzzle3") 初始化九宮格();
    if (目標Id === "view-barcode") 初始化條碼比對();
  }

  function 進入劇情段落(段落鍵) {
    狀態.目前段落鍵 = 段落鍵;
    狀態.目前台詞索引 = 0;
    切換畫面("view-story");
    演出目前台詞();
  }

  function 排程下一句(延遲毫秒) {
    const 鎖定序號 = 演出序號;
    if (自動計時器 !== null) clearTimeout(自動計時器);
    自動計時器 = setTimeout(() => {
      if (鎖定序號 !== 演出序號) return;
      前進下一句();
    }, 延遲毫秒);
  }

  function 演出目前台詞() {
    const 段落 = 劇情腳本[狀態.目前段落鍵];
    if (!段落) return;
    const 台詞 = 段落.lines[狀態.目前台詞索引];
    if (!台詞) {
      切換畫面(段落.nextView);
      return;
    }

    停止目前語音();
    const 本次序號 = 演出序號;

    // 更新畫面元素
    document.getElementById("story-bg").src = 台詞.bg;
    document.getElementById("story-act-label").textContent = 段落.actLabel;
    document.getElementById("story-progress").textContent = `${狀態.目前台詞索引 + 1} / ${段落.lines.length}`;
    document.getElementById("story-speaker").textContent = 台詞.speaker;
    document.getElementById("story-role").textContent = 台詞.role;
    document.getElementById("story-text").textContent = 台詞.text;

    const 上一句鈕 = document.getElementById("btn-story-prev");
    const 下一句鈕 = document.getElementById("btn-story-next");
    const 語音提示 = document.getElementById("story-audio-wave");

    上一句鈕.disabled = 狀態.目前台詞索引 === 0;
    下一句鈕.textContent =
      狀態.目前台詞索引 === 段落.lines.length - 1 ? "進入搜查 →" : "下一句 →";

    // 無語音／靜音動態閱讀秒數公式（PWA v0.3.4 硬性規定）
    const 閱讀毫秒 = Math.max(台詞.ms || 4200, 3800 + 台詞.text.length * 190);

    if (!靜音中 && 台詞.audio) {
      語音提示.textContent = "🎙️ 語音播放中…";
      語音機.src = 台詞.audio + "?v=18";

      語音機.onended = () => {
        if (本次序號 !== 演出序號) return;
        語音提示.textContent = "✅ 本句語音結束";
        if (自動順播) 排程下一句(550);
      };

      語音機.onerror = () => {
        if (本次序號 !== 演出序號) return;
        語音提示.textContent = "📖 文字閱讀模式";
        if (自動順播) 排程下一句(閱讀毫秒);
      };

      const playPromise = 語音機.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (本次序號 !== 演出序號) return;
          語音提示.textContent = "📖 點擊「下一句」或自動閱讀中";
          if (自動順播) 排程下一句(閱讀毫秒);
        });
      }
    } else {
      語音提示.textContent = 靜音中 ? "🔇 靜音閱讀模式" : "📖 文字閱讀模式";
      if (自動順播) 排程下一句(閱讀毫秒);
    }
  }

  function 前進下一句() {
    const 段落 = 劇情腳本[狀態.目前段落鍵];
    if (!段落) return;
    if (狀態.目前台詞索引 < 段落.lines.length - 1) {
      狀態.目前台詞索引 += 1;
      演出目前台詞();
    } else {
      切換畫面(段落.nextView);
    }
  }

  function 退回上一句() {
    if (狀態.目前台詞索引 > 0) {
      狀態.目前台詞索引 -= 1;
      演出目前台詞();
    }
  }

  /* ==================== 4. 第一幕機關：撕碎發票 6 片拼圖 ==================== */
  const 發票碎片定義 = [
    {
      id: 0,
      slotHint: "左上 (1)",
      main: "松江三店",
      sub: "電子發票證明聯",
      isBarcode: false,
    },
    {
      id: 1,
      slotHint: "右上 (2)",
      main: "01:58:40",
      sub: "2026-12-25 深夜",
      isBarcode: false,
    },
    {
      id: 2,
      slotHint: "左中 (3)",
      main: "透明封口袋 ×1",
      sub: "規格：加厚防潑水",
      isBarcode: false,
    },
    {
      id: 3,
      slotHint: "右中 (4)",
      main: "合計 NT$ 15",
      sub: "應稅銷售額",
      isBarcode: false,
    },
    {
      id: 4,
      slotHint: "左下 (5)",
      main: "現金（無會員）",
      sub: "備註：未刷載具",
      isBarcode: false,
    },
    {
      id: 5,
      slotHint: "右下 (6)",
      main: "MJ-01584073",
      sub: "底部驗證條碼",
      isBarcode: true,
    },
  ];

  // 固定初始打亂（確保 0 / 6 片歸位，保證可玩性）
  let 發票順序 = [4, 2, 5, 0, 1, 3];
  let 發票選中索引 = null;
  let 發票已解開 = false;

  function 初始化發票拼圖() {
    發票順序 = [4, 2, 5, 0, 1, 3];
    發票選中索引 = null;
    發票已解開 = false;
    document.getElementById("p1-success-box").classList.add("is-hidden");
    document.getElementById("p1-hint-box").classList.add("is-hidden");
    設定回饋("p1-feedback", "請點擊任兩張碎片交換位置，還原這張關鍵發票。", "");
    渲染發票拼圖();
  }

  function 渲染發票拼圖() {
    const grid = document.getElementById("p1-grid");
    grid.innerHTML = "";

    let 歸位數 = 0;
    發票順序.forEach((pieceId, idx) => {
      if (pieceId === idx) 歸位數 += 1;
    });

    document.getElementById("p1-counter").textContent = `已歸位 ${歸位數} / 6 片`;

    發票順序.forEach((pieceId, idx) => {
      const piece = 發票碎片定義[pieceId];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "puzzle-tile";
      btn.dataset.index = String(idx);
      btn.dataset.pieceId = String(pieceId);

      if (發票已解開) {
        btn.classList.add("is-solved");
      } else if (發票選中索引 === idx) {
        btn.classList.add("is-selected");
      }

      const 位置標籤 = `第 ${idx + 1} 格`;
      const 歸位標記 = pieceId === idx ? "✅ 已歸位" : "點選交換";

      btn.innerHTML = `
        <span class="tile-slot-tag"><span>${位置標籤}</span><span>${歸位標記}</span></span>
        <span class="tile-main">${piece.main}</span>
        <span class="tile-sub">${piece.sub}</span>
        ${piece.isBarcode ? '<span class="tile-barcode" aria-hidden="true"></span>' : ""}
      `;

      btn.addEventListener("click", () => 點擊發票碎片(idx));
      grid.appendChild(btn);
    });
  }

  function 點擊發票碎片(點擊索引) {
    if (發票已解開) return;

    if (發票選中索引 === null) {
      發票選中索引 = 點擊索引;
      播放音效("click");
      設定回饋("p1-feedback", `已選取第 ${點擊索引 + 1} 格（亮金框），請再點另一張碎片交換位置！`, "");
      渲染發票拼圖();
      return;
    }

    if (發票選中索引 === 點擊索引) {
      發票選中索引 = null;
      播放音效("click");
      設定回饋("p1-feedback", "已取消選取，請重新選擇要交換的碎片。", "");
      渲染發票拼圖();
      return;
    }

    // 交換兩張碎片
    const 暫存 = 發票順序[發票選中索引];
    發票順序[發票選中索引] = 發票順序[點擊索引];
    發票順序[點擊索引] = 暫存;
    發票選中索引 = null;

    const 全數歸位 = 發票順序.every((pieceId, idx) => pieceId === idx);
    if (全數歸位) {
      發票已解開 = true;
      狀態.已過關機關.add("p1");
      播放音效("ding");
      設定回饋("p1-feedback", "🎉 6 片發票全數歸位！01:58:40 有人特地現金購買了透明封口袋！", "is-success");
      document.getElementById("p1-success-box").classList.remove("is-hidden");
    } else {
      播放音效("click");
      const 歸位數 = 發票順序.filter((p, i) => p === i).length;
      設定回饋("p1-feedback", `已交換位置！目前已有 ${歸位數} / 6 片歸位，繼續加油。`, "");
    }
    渲染發票拼圖();
  }

  /* ==================== 5. 第二幕機關 A：冷藏庫配電箱開關邏輯 ==================== */
  const 配電箱狀態 = { 1: false, 2: false, 3: false, 4: false };
  const 配電箱安培 = { 1: 20, 2: 30, 3: 25, 4: 35 };
  let 配電箱已解開 = false;

  function 初始化配電箱() {
    配電箱狀態[1] = false;
    配電箱狀態[2] = false;
    配電箱狀態[3] = false;
    配電箱狀態[4] = false;
    配電箱已解開 = false;
    document.getElementById("p2a-success-box").classList.add("is-hidden");
    設定回饋("p2a-feedback", "請撥動開關並計算安培數，目標：剛好 60A 且符合貼紙條件。", "");
    更新配電箱畫面();
  }

  function 更新配電箱畫面() {
    let 總安培 = 0;
    const 按鈕清單 = document.querySelectorAll("#p2a-breakers .switch-btn");
    按鈕清單.forEach((btn) => {
      const id = Number(btn.dataset.id);
      const 開啟中 = Boolean(配電箱狀態[id]);
      if (開啟中) 總安培 += 配電箱安培[id];
      btn.classList.toggle("is-on", 開啟中);
      btn.setAttribute("aria-pressed", String(開啟中));
      const stateEl = btn.querySelector(".sw-state");
      if (stateEl) stateEl.textContent = 開啟中 ? "ON" : "OFF";
    });

    const valEl = document.getElementById("p2a-amp-value");
    const barEl = document.getElementById("p2a-amp-bar");
    valEl.textContent = `${總安培} A / 60 A`;

    const 百分比 = Math.min(100, Math.round((總安培 / 60) * 100));
    barEl.style.width = `${百分比}%`;

    valEl.classList.remove("is-exact", "is-over");
    barEl.classList.remove("is-exact", "is-over");
    if (總安培 === 60) {
      valEl.classList.add("is-exact");
      barEl.classList.add("is-exact");
    } else if (總安培 > 60) {
      valEl.classList.add("is-over");
      barEl.classList.add("is-over");
    }
  }

  function 驗證配電箱送電() {
    if (配電箱已解開) return;

    const 總安培 =
      (配電箱狀態[1] ? 20 : 0) +
      (配電箱狀態[2] ? 30 : 0) +
      (配電箱狀態[3] ? 25 : 0) +
      (配電箱狀態[4] ? 35 : 0);

    // 條件 ②：冰櫃與照明不可同時開啟
    if (配電箱狀態[1] && 配電箱狀態[2]) {
      播放音效("error");
      設定回饋("p2a-feedback", "⚡ 瞬間跳電！條件 ②：『冰櫃』不可與『照明』同時開啟。", "is-error");
      return;
    }

    // 條件 ①：必須同時開啟監視主機與緊急備援
    if (!配電箱狀態[3] || !配電箱狀態[4]) {
      播放音效("error");
      設定回饋("p2a-feedback", "⚠️ 過載保護未啟動！條件 ①：必須同時開啟『#3 監視主機』與『#4 緊急備援』。", "is-error");
      return;
    }

    // 條件 ③：總負載必須剛好 60A
    if (總安培 !== 60) {
      播放音效("error");
      設定回饋(
        "p2a-feedback",
        `⚠️ 目前總負載為 ${總安培}A（${總安培 > 60 ? "超載" : "不足"}），條件 ③ 要求必須剛好等於 60A！`,
        "is-error"
      );
      return;
    }

    // 唯一正解：#3 (25A) + #4 (35A) = 60A
    配電箱已解開 = true;
    狀態.已過關機關.add("p2a");
    播放音效("ding");
    設定回饋("p2a-feedback", "🟢 復電成功！監視主機與緊急備援穩定供電 60A，畫面已連線。", "is-success");
    document.getElementById("p2a-success-box").classList.remove("is-hidden");
  }

  /* ==================== 6. 第二幕機關 B：手指擦掉冷藏櫃玻璃水霧 ==================== */
  let 擦霧已解開 = false;
  let 正在擦拭 = false;
  let 上次檢查時間 = 0;

  function 初始化擦霧畫布() {
    擦霧已解開 = false;
    正在擦拭 = false;
    document.getElementById("p2b-success-box").classList.add("is-hidden");
    document.getElementById("p2b-progress").textContent = "已擦除 0%（需達 45%）";
    設定回饋("p2b-feedback", "請在上方監視畫面來回滑動手指，擦開玻璃上的水霧。", "");

    const canvas = document.getElementById("p2b-canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    canvas.width = 640;
    canvas.height = 400;

    // 繪製深夜冷藏玻璃厚重水霧與水珠質感
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, "rgba(218, 232, 245, 0.94)");
    grad.addColorStop(0.5, "rgba(195, 214, 232, 0.96)");
    grad.addColorStop(1, "rgba(210, 226, 242, 0.94)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 加上細微凝結水珠
    for (let i = 0; i < 120; i += 1) {
      const x = (i * 73) % canvas.width;
      const y = (i * 47) % canvas.height;
      const r = 2 + (i % 5);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fill();
    }

    // 霧面中央提示字
    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("💨 玻璃佈滿深夜水霧", canvas.width / 2, canvas.height / 2 - 12);
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("用手指在此來回擦拭看清反光", canvas.width / 2, canvas.height / 2 + 26);
  }

  function 擦拭畫布點(clientX, clientY) {
    if (擦霧已解開) return;
    const canvas = document.getElementById("p2b-canvas");
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const 筆刷 = ctx.createRadialGradient(x, y, 10, x, y, 42);
    筆刷.addColorStop(0, "rgba(0, 0, 0, 1)");
    筆刷.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = 筆刷;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const now = Date.now();
    if (now - 上次檢查時間 > 120) {
      上次檢查時間 = now;
      計算擦霧比例();
    }
  }

  function 計算擦霧比例() {
    if (擦霧已解開) return;
    const canvas = document.getElementById("p2b-canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

    let 抽樣總數 = 0;
    let 已擦除數 = 0;
    // 每 16 個像素抽樣一次，兼顧手機順暢度與準確度
    for (let i = 3; i < imgData.length; i += 64) {
      抽樣總數 += 1;
      if (imgData[i] < 110) 已擦除數 += 1;
    }

    const 比例 = Math.round((已擦除數 / 抽樣總數) * 100);
    document.getElementById("p2b-progress").textContent = `已擦除 ${比例}%（需達 45%）`;

    if (比例 >= 45) {
      完成擦霧機關();
    }
  }

  function 完成擦霧機關() {
    if (擦霧已解開) return;
    擦霧已解開 = true;
    狀態.已過關機關.add("p2b");

    // 自動清除剩餘全部水霧，讓玩家看清整張反光證據圖
    const canvas = document.getElementById("p2b-canvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    document.getElementById("p2b-progress").textContent = "已擦除 100% ✅ 畫面清晰！";
    播放音效("ding");
    設定回饋("p2b-feedback", "🎯 抓包！738 號物流司機阿強拿著紅繩鑰匙溜進倉庫！", "is-success");
    document.getElementById("p2b-success-box").classList.remove("is-hidden");
  }

  /* ==================== 7. 第三幕機關 A：小宇手機 3×3 九宮格圖形鎖 ==================== */
  // 正解：1 → 2 → 3 → 6 → 9（畫出「7」字，呼應 738 號貨車）
  const 九宮格正解 = [1, 2, 3, 6, 9];
  let 九宮格路徑 = [];
  let 九宮格已解開 = false;
  let 九宮格拖曳中 = false;
  let 本次拖曳跨點 = false;

  // 3×3 節點在 300×300 SVG 座標系中的圓心位置
  const 節點座標 = {
    1: { x: 50, y: 50 },
    2: { x: 150, y: 50 },
    3: { x: 250, y: 50 },
    4: { x: 50, y: 150 },
    5: { x: 150, y: 150 },
    6: { x: 250, y: 150 },
    7: { x: 50, y: 250 },
    8: { x: 150, y: 250 },
    9: { x: 250, y: 250 },
  };

  function 初始化九宮格() {
    九宮格路徑 = [];
    九宮格已解開 = false;
    九宮格拖曳中 = false;
    本次拖曳跨點 = false;
    document.getElementById("p3-success-box").classList.add("is-hidden");
    設定回饋("p3-feedback", "請滑過或依序點擊圓點，從 1 出發畫出「7」字。", "");
    渲染九宮格();
  }

  function 加入九宮格節點(nodeNum) {
    if (九宮格已解開) return;
    if (九宮格路徑.includes(nodeNum)) return;

    九宮格路徑.push(nodeNum);
    播放音效("click");
    渲染九宮格();
    檢查九宮格是否過關(false);
  }

  function 渲染九宮格(游標點 = null) {
    const dots = document.querySelectorAll("#p3-grid .pattern-dot");
    dots.forEach((dot) => {
      const n = Number(dot.dataset.node);
      const 在路徑中 = 九宮格路徑.includes(n);
      dot.classList.toggle("is-active", 在路徑中 && !九宮格已解開);
      dot.classList.toggle("is-unlocked", 在路徑中 && 九宮格已解開);
    });

    const seqText = 九宮格路徑.length ? 九宮格路徑.join(" → ") : "尚未連線";
    document.getElementById("p3-seq-display").textContent = `目前路徑：${seqText}`;

    // 繪製 SVG 連線
    const svg = document.getElementById("p3-svg");
    const strokeColor = 九宮格已解開 ? "#22c55e" : "#f5b938";
    let markup = "";

    for (let i = 0; i < 九宮格路徑.length - 1; i += 1) {
      const p1 = 節點座標[九宮格路徑[i]];
      const p2 = 節點座標[九宮格路徑[i + 1]];
      markup += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${strokeColor}" stroke-width="10" stroke-linecap="round" />`;
    }

    // 拖曳中的跟手預覽線
    if (九宮格拖曳中 && 游標點 && 九宮格路徑.length > 0 && !九宮格已解開) {
      const last = 節點座標[九宮格路徑[九宮格路徑.length - 1]];
      markup += `<line x1="${last.x}" y1="${last.y}" x2="${游標點.x}" y2="${游標點.y}" stroke="rgba(245, 185, 56, 0.7)" stroke-width="6" stroke-linecap="round" stroke-dasharray="8 8" />`;
    }

    svg.innerHTML = markup;
  }

  function 檢查九宮格是否過關(是否剛放開拖曳) {
    if (九宮格已解開) return;

    const 完全吻合 =
      九宮格路徑.length === 九宮格正解.length &&
      九宮格路徑.every((val, i) => val === 九宮格正解[i]);

    if (完全吻合) {
      九宮格已解開 = true;
      九宮格拖曳中 = false;
      狀態.已過關機關.add("p3");
      播放音效("ding");
      渲染九宮格();
      設定回饋("p3-feedback", "🔓 圖形正確（1 → 2 → 3 → 6 → 9）！小宇手機已解鎖！", "is-success");
      document.getElementById("p3-success-box").classList.remove("is-hidden");
      return;
    }

    // 若使用者畫了 5 個以上但不正確，或一次拖曳放開超過 2 個點仍不對，給提示並允許重來
    if (九宮格路徑.length >= 5 || (是否剛放開拖曳 && 本次拖曳跨點 && 九宮格路徑.length >= 2)) {
      播放音效("error");
      設定回饋(
        "p3-feedback",
        `❌ 路徑「${九宮格路徑.join(" → ")}」不正確！請按「重畫」，從左上 1 開始畫出「7」字（1 → 2 → 3 → 6 → 9）。`,
        "is-error"
      );
      if (是否剛放開拖曳 && 本次拖曳跨點) {
        // 滑動畫錯後短暫停留再清空，方便立刻再畫一次
        setTimeout(() => {
          if (!九宮格已解開) {
            九宮格路徑 = [];
            渲染九宮格();
          }
        }, 550);
      }
    }
  }

  function 座標轉SVG(clientX, clientY) {
    const wrap = document.getElementById("p3-pattern-wrap");
    const rect = wrap.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 300,
      y: ((clientY - rect.top) / rect.height) * 300,
    };
  }

  function 尋找命中節點(svgPt) {
    for (let n = 1; n <= 9; n += 1) {
      const c = 節點座標[n];
      const dist = Math.hypot(svgPt.x - c.x, svgPt.y - c.y);
      if (dist <= 36) return n;
    }
    return null;
  }

  /* ==================== 8. 第三幕機關 B：巷口 3 箱條碼比對 ==================== */
  let 條碼已解開 = false;

  function 初始化條碼比對() {
    條碼已解開 = false;
    document.getElementById("bc-success-box").classList.add("is-hidden");
    設定回饋("bc-feedback", "請仔細核對條碼日期（今日為 2026-12-25）與封條細節，點擊要割開的貨箱。", "");
    document.querySelectorAll("#bc-grid .box-card").forEach((card) => {
      card.classList.remove("is-wrong", "is-correct");
    });
  }

  function 查驗貨箱(boxKey, cardEl) {
    if (條碼已解開) return;

    if (boxKey === "C") {
      條碼已解開 = true;
      狀態.已過關機關.add("bc");
      cardEl.classList.add("is-correct");
      播放音效("ding");
      設定回饋("bc-feedback", "💰 命中！貨箱 C 貼著 11 月的舊條碼，割開裡面就是藍色營收袋！", "is-success");
      document.getElementById("bc-success-box").classList.remove("is-hidden");
    } else {
      cardEl.classList.add("is-wrong");
      播放音效("error");
      設定回饋(
        "bc-feedback",
        `❌ 貨箱 ${boxKey} 的條碼日期為今日 2026-12-25 且封條完整，裡面只是正常貨物！快檢查別箱！`,
        "is-error"
      );
    }
  }

  /* ==================== 9. 雙結局與結案 PNG 圖卡繪製 ==================== */
  const 結局定義 = {
    strict: {
      badge: "結局 A · 制度與原則",
      title: "🛡️ 鐵面大夜店長",
      shortName: "鐵面大夜店長",
      summary:
        "你選擇守住門市內控底線：阿強依業務侵占與竊盜現行犯送辦，小宇私借鑰匙與撕毀發票的紀錄也如實呈報總部。暴雨停歇後，松江三店的規矩比以往更穩固。",
      quote: "「制度不是無情，而是保護每一個守規矩的人。」",
      accent: "#38bdf8",
    },
    warm: {
      badge: "結局 B · 寬容與自新",
      title: "☕ 護短的深夜店長",
      shortName: "護短的深夜店長",
      summary:
        "你將主謀阿強移送法辦，同時替及時坦白、協助破案且未分贓的小宇向督導求情，改以大過留店察看。天亮前，小宇紅著眼眶泡了一杯熱美式，發誓絕不再犯。",
      quote: "「這杯深夜咖啡算我請你，但下一次我絕不會心軟。」",
      accent: "#f5b938",
    },
  };

  function 進入結局(結局鍵) {
    狀態.最後結局鍵 = 結局鍵;
    const end = 結局定義[結局鍵] || 結局定義.strict;
    切換畫面("view-ending");
    播放音效("ding");

    document.getElementById("ending-badge").textContent = end.badge;
    document.getElementById("ending-title").textContent = end.title;
    document.getElementById("ending-summary").textContent = end.summary;
    document.getElementById("stat-ending-name").textContent = end.shortName;

    const 解開數 = Math.max(狀態.已過關機關.size, 1);
    document.getElementById("stat-puzzles").textContent = `${解開數} / 5`;

    const 總秒數 = Math.max(1, Math.floor((Date.now() - 狀態.開始時間) / 1000));
    const 分 = String(Math.floor(總秒數 / 60)).padStart(2, "0");
    const 秒 = String(總秒數 % 60).padStart(2, "0");
    const 用時字串 = `${分}:${秒}`;
    document.getElementById("stat-time").textContent = 用時字串;

    繪製結案圖卡(end, `${解開數} / 5`, 用時字串);
  }

  /**
   * 繪製 900×1200 高解析度結案紀念 PNG 圖卡（純向量繪製確保本機 file:// 下載 100% 不觸發 CORS 汙染）
   */
  function 繪製結案圖卡(end, puzzlesText, timeText) {
    const canvas = document.getElementById("ending-canvas");
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    // 背景深藍夜色漸層
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#0b1120");
    bgGrad.addColorStop(0.55, "#111b2e");
    bgGrad.addColorStop(1, "#090d16");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 外框與角落裝飾
    ctx.strokeStyle = end.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, W - 104, H - 104);

    // 頂部案件印章
    ctx.fillStyle = end.accent;
    ctx.fillRect(80, 92, 320, 48);
    ctx.fillStyle = "#0b0d12";
    ctx.font = "900 24px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("CASE 02 · CLOSED", 102, 125);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 22px monospace";
    ctx.textAlign = "right";
    ctx.fillText("2026-12-25 02:30", W - 80, 125);

    // 案件標題
    ctx.textAlign = "left";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "900 46px sans-serif";
    ctx.fillText("午夜超商失蹤案", 80, 220);

    ctx.fillStyle = "#f5b938";
    ctx.font = "800 32px sans-serif";
    ctx.fillText("最後一張發票 v3｜結案報告書", 80, 272);

    // 分隔線
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, 312);
    ctx.lineTo(W - 80, 312);
    ctx.stroke();

    // 關鍵證物區塊
    ctx.fillStyle = "#162033";
    ctx.fillRect(80, 346, W - 160, 250);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 346, W - 160, 250);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "800 24px sans-serif";
    ctx.fillText("🔎 破案關鍵證物鏈", 110, 396);

    const 證物清單 = [
      "1. 發票碎片拼圖：01:58:40 現金購買透明封口袋 (NT$ 15)",
      "2. 冷藏庫配電箱：#3 監視主機 + #4 緊急備援 = 60A 復電",
      "3. 玻璃水霧反光：738 號司機阿強持紅繩鑰匙潛入倉庫",
      "4. 手機九宮格鎖：「7」字解鎖攔截巷口假條碼貨箱 C",
    ];
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "600 22px sans-serif";
    證物清單.forEach((line, idx) => {
      ctx.fillText(line, 110, 446 + idx * 38);
    });

    // 達成結局大徽章
    ctx.fillStyle = "#132238";
    ctx.fillRect(80, 636, W - 160, 240);
    ctx.strokeStyle = end.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 636, W - 160, 240);

    ctx.textAlign = "center";
    ctx.fillStyle = end.accent;
    ctx.font = "800 24px sans-serif";
    ctx.fillText(end.badge, W / 2, 688);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 50px sans-serif";
    ctx.fillText(end.title, W / 2, 760);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 24px sans-serif";
    ctx.fillText(end.quote, W / 2, 828);

    // 底部破案統計
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(80, 916, W - 160, 140);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 916, W - 160, 140);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 22px sans-serif";
    ctx.fillText("追回營收金額", 215, 964);
    ctx.fillText("解開專屬機關", W / 2, 964);
    ctx.fillText("辦案總用時", W - 215, 964);

    ctx.fillStyle = "#f5b938";
    ctx.font = "900 34px monospace";
    ctx.fillText("NT$ 84,200", 215, 1018);
    ctx.fillText(puzzlesText, W / 2, 1018);
    ctx.fillText(timeText, W - 215, 1018);

    // 頁尾浮水印
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 20px sans-serif";
    ctx.fillText("松江三店大夜班密室搜查檔案 · Midnight Convenience v3", W / 2, 1120);
  }

  /* ==================== 10. 工具函式與事件綁定 ==================== */
  function 設定回饋(elementId, 文字, 狀態類名) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = 文字;
    el.classList.remove("is-error", "is-success");
    if (狀態類名) el.classList.add(狀態類名);
  }

  function 綁定全部事件() {
    // 頂部導覽列
    document.getElementById("btn-home").addEventListener("click", () => {
      播放音效("click");
      切換畫面("view-home");
    });

    document.getElementById("btn-chapters").addEventListener("click", () => {
      播放音效("click");
      切換畫面("view-home");
      const drawer = document.getElementById("chapter-drawer");
      if (drawer) drawer.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    document.getElementById("btn-mute").addEventListener("click", (e) => {
      靜音中 = !靜音中;
      const btn = e.currentTarget;
      btn.setAttribute("aria-pressed", String(靜音中));
      btn.textContent = 靜音中 ? "🔇 語音：關" : "🔊 語音：開";
      if (靜音中) {
        停止目前語音();
      } else if (document.getElementById("view-story").classList.contains("is-active")) {
        演出目前台詞();
      }
    });

    // 首頁開始按鈕與選關器
    document.getElementById("btn-start-game").addEventListener("click", () => {
      播放音效("click");
      狀態.開始時間 = Date.now();
      進入劇情段落("intro");
    });

    document.querySelectorAll(".chapter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        播放音效("click");
        const jump = btn.dataset.jump;
        if (jump === "intro") 進入劇情段落("intro");
        else if (jump === "puzzle1") 切換畫面("view-puzzle1");
        else if (jump === "puzzle2a") 切換畫面("view-puzzle2a");
        else if (jump === "puzzle2b") 切換畫面("view-puzzle2b");
        else if (jump === "puzzle3") 切換畫面("view-puzzle3");
        else if (jump === "barcode") 切換畫面("view-barcode");
        else if (jump === "choice") 切換畫面("view-choice");
      });
    });

    // 故事控制列（← 上一句 / 自動順播 / 下一句 →）
    document.getElementById("btn-story-prev").addEventListener("click", () => {
      播放音效("click");
      退回上一句();
    });

    document.getElementById("btn-story-next").addEventListener("click", () => {
      播放音效("click");
      前進下一句();
    });

    document.getElementById("btn-story-auto").addEventListener("click", (e) => {
      自動順播 = !自動順播;
      const btn = e.currentTarget;
      btn.classList.toggle("is-on", 自動順播);
      btn.setAttribute("aria-pressed", String(自動順播));
      btn.textContent = 自動順播 ? "▶ 自動順播：開" : "⏸ 自動順播：關";
      if (!自動順播 && 自動計時器 !== null) {
        clearTimeout(自動計時器);
        自動計時器 = null;
      }
    });

    // 第一幕：發票拼圖
    document.getElementById("p1-hint-btn").addEventListener("click", () => {
      播放音效("click");
      document.getElementById("p1-hint-box").classList.toggle("is-hidden");
    });

    document.getElementById("btn-p1-continue").addEventListener("click", () => {
      播放音效("click");
      進入劇情段落("afterPuzzle1");
    });

    // 第二幕 A：配電箱
    document.querySelectorAll("#p2a-breakers .switch-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (配電箱已解開) return;
        const id = Number(btn.dataset.id);
        配電箱狀態[id] = !配電箱狀態[id];
        播放音效("click");
        更新配電箱畫面();
      });
    });

    document.getElementById("btn-p2a-power").addEventListener("click", 驗證配電箱送電);

    document.getElementById("btn-p2a-reset").addEventListener("click", () => {
      if (配電箱已解開) return;
      播放音效("click");
      初始化配電箱();
    });

    document.getElementById("btn-p2a-continue").addEventListener("click", () => {
      播放音效("click");
      切換畫面("view-puzzle2b");
    });

    // 第二幕 B：手指擦霧 Canvas + 無障礙抹布保底鈕
    const fogCanvas = document.getElementById("p2b-canvas");
    fogCanvas.addEventListener("pointerdown", (e) => {
      if (擦霧已解開) return;
      正在擦拭 = true;
      fogCanvas.setPointerCapture(e.pointerId);
      擦拭畫布點(e.clientX, e.clientY);
    });

    fogCanvas.addEventListener("pointermove", (e) => {
      if (!正在擦拭 || 擦霧已解開) return;
      擦拭畫布點(e.clientX, e.clientY);
    });

    const 結束擦拭 = () => {
      if (!正在擦拭) return;
      正在擦拭 = false;
      計算擦霧比例();
    };
    fogCanvas.addEventListener("pointerup", 結束擦拭);
    fogCanvas.addEventListener("pointercancel", 結束擦拭);

    document.getElementById("btn-p2b-cloth").addEventListener("click", () => {
      完成擦霧機關();
    });

    document.getElementById("btn-p2b-continue").addEventListener("click", () => {
      播放音效("click");
      進入劇情段落("afterPuzzle2b");
    });

    // 第三幕 A：九宮格圖形鎖（同時支援「手指按住滑動」與「依序點擊圓點」）
    const patternWrap = document.getElementById("p3-pattern-wrap");
    patternWrap.addEventListener("pointerdown", (e) => {
      if (九宮格已解開) return;
      const svgPt = 座標轉SVG(e.clientX, e.clientY);
      const node = 尋找命中節點(svgPt);
      if (node !== null) {
        九宮格拖曳中 = true;
        本次拖曳跨點 = false;
        patternWrap.setPointerCapture(e.pointerId);
        加入九宮格節點(node);
      }
    });

    patternWrap.addEventListener("pointermove", (e) => {
      if (!九宮格拖曳中 || 九宮格已解開) return;
      const svgPt = 座標轉SVG(e.clientX, e.clientY);
      const node = 尋找命中節點(svgPt);
      if (node !== null && !九宮格路徑.includes(node)) {
        本次拖曳跨點 = true;
        加入九宮格節點(node);
      }
      渲染九宮格(svgPt);
    });

    const 結束九宮格拖曳 = () => {
      if (!九宮格拖曳中) return;
      九宮格拖曳中 = false;
      渲染九宮格(null);
      檢查九宮格是否過關(true);
    };
    patternWrap.addEventListener("pointerup", 結束九宮格拖曳);
    patternWrap.addEventListener("pointercancel", 結束九宮格拖曳);

    // 鍵盤無障礙支援：Enter / Space 也能依序選點
    document.querySelectorAll("#p3-grid .pattern-dot").forEach((dot) => {
      dot.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          加入九宮格節點(Number(dot.dataset.node));
        }
      });
    });

    document.getElementById("btn-p3-clear").addEventListener("click", () => {
      if (九宮格已解開) return;
      播放音效("click");
      九宮格路徑 = [];
      設定回饋("p3-feedback", "已清空，請從左上 1 開始畫出「7」字（1 → 2 → 3 → 6 → 9）。", "");
      渲染九宮格();
    });

    document.getElementById("btn-p3-continue").addEventListener("click", () => {
      播放音效("click");
      進入劇情段落("afterPuzzle3");
    });

    // 第三幕 B：巷口 3 箱條碼比對
    document.querySelectorAll("#bc-grid .box-card").forEach((card) => {
      card.addEventListener("click", () => {
        查驗貨箱(card.dataset.box, card);
      });
    });

    document.getElementById("btn-bc-continue").addEventListener("click", () => {
      播放音效("click");
      進入劇情段落("afterBarcode");
    });

    // 終幕雙結局與 PNG 下載
    document.getElementById("btn-end-strict").addEventListener("click", () => 進入結局("strict"));
    document.getElementById("btn-end-warm").addEventListener("click", () => 進入結局("warm"));

    document.getElementById("btn-download-card").addEventListener("click", () => {
      播放音效("click");
      const canvas = document.getElementById("ending-canvas");
      const link = document.createElement("a");
      link.download = `midnight-convenience-v3-${狀態.最後結局鍵}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    });

    document.getElementById("btn-other-ending").addEventListener("click", () => {
      播放音效("click");
      const nextEnd = 狀態.最後結局鍵 === "strict" ? "warm" : "strict";
      進入結局(nextEnd);
    });

    document.getElementById("btn-replay-home").addEventListener("click", () => {
      播放音效("click");
      切換畫面("view-home");
    });
  }

  // 啟動初始化
  document.addEventListener("DOMContentLoaded", () => {
    綁定全部事件();
  });
})();
