// 《最後一班捷運：末班車的遺失公事包》v4 — 封站倒數＋硬核連環解謎版
// 4 大跨線索硬核機關（零直給答案）：時刻表逆推 → 四色邏輯排錯 → 雙軸時間／焦距定位 → 跨三筆記本三層圓盤鎖
// 嚴守 PWA v0.3.4 語音硬規範：單一常駐 Audio、無 currentTime=0、無 .load()、onended+演出序號+上一句回看
document.addEventListener("DOMContentLoaded", 啟動末班車v4);

function 啟動末班車v4() {
  const 找 = (id) => document.getElementById(id);

  /* ===== 1. 音效與單一常駐語音引擎 ===== */
  const 語音機 = new Audio();
  語音機.preload = "auto";
  let 靜音 = false;
  let 自動順播 = true;
  let 演出序號 = 0;
  let 劇情計時 = null;
  let 音境 = null;
  const 語音燈 = 找("voice-indicator");

  function 啟音() {
    if (!音境) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) 音境 = new AC();
    }
    if (音境 && 音境.state === "suspended") 音境.resume().catch(() => {});
  }

  function 播音效(類型) {
    if (靜音) return;
    啟音();
    if (!音境) return;
    const t = 音境.currentTime;
    const 單音 = (f, off, dur, peak, type = "sine") => {
      const osc = 音境.createOscillator(), g = 音境.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t + off);
      g.gain.setValueAtTime(peak, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
      osc.connect(g); g.connect(音境.destination);
      osc.start(t + off); osc.stop(t + off + dur + 0.02);
    };
    if (類型 === "click" || 類型 === "tick") {
      單音(類型 === "tick" ? 760 : 540, 0, 0.05, 0.06, "triangle");
    } else if (類型 === "ding" || 類型 === "wire" || 類型 === "unlock") {
      (類型 === "wire" ? [660, 880] : [523, 659, 784]).forEach((f, i) => 單音(f, i * 0.08, 0.22, 0.09, "sine"));
    } else if (類型 === "error") {
      [340, 240].forEach((f, i) => 單音(f, i * 0.11, 0.1, 0.08, "sawtooth"));
    }
  }

  function 停語音() {
    演出序號 += 1;
    clearTimeout(劇情計時);
    語音機.onended = null;
    語音機.onerror = null;
    try { 語音機.pause(); } catch {}
    語音燈.hidden = true;
  }

  function 播語音(檔名, 完成回呼 = null, 預設毫秒 = 4400) {
    clearTimeout(劇情計時);
    語音機.onended = null;
    語音機.onerror = null;
    const 本次序號 = 演出序號;
    const 安全觸發 = () => {
      if (本次序號 !== 演出序號) return;
      語音燈.hidden = true;
      if (完成回呼) 完成回呼();
    };
    if (!檔名 || 靜音) {
      try { 語音機.pause(); } catch {}
      語音燈.hidden = true;
      if (完成回呼 && 自動順播) 劇情計時 = setTimeout(安全觸發, 預設毫秒);
      return;
    }
    try { 語音機.pause(); } catch {}
    語音機.src = `${檔名}.mp3?v=21`;
    語音機.onended = () => {
      if (本次序號 !== 演出序號) return;
      語音燈.hidden = true;
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時);
        劇情計時 = setTimeout(安全觸發, 340);
      }
    };
    語音機.onerror = () => {
      if (本次序號 !== 演出序號) return;
      語音燈.hidden = true;
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時);
        劇情計時 = setTimeout(安全觸發, 預設毫秒);
      }
    };
    const p = 語音機.play();
    if (p && typeof p.then === "function") {
      p.then(() => { if (本次序號 === 演出序號) 語音燈.hidden = false; }).catch(() => {
        if (本次序號 !== 演出序號) return;
        語音燈.hidden = true;
        if (完成回呼 && 自動順播) {
          clearTimeout(劇情計時);
          劇情計時 = setTimeout(安全觸發, 預設毫秒);
        }
      });
    }
  }

  /* ===== 2. 站務調查筆記本與狀態 ===== */
  const 筆記庫 = {
    briefing: {
      title: "失物編號與封站時限",
      tag: "序幕資料",
      body: "拾獲物：M-1108 黑色硬殼公事包（三層同心圓盤鎖）。清車時間 00:26 忠孝復興站；全站 00:57 封站，務必在封站前釐清真物主。",
    },
    station_bl18: {
      title: "第一幕逆推：真實進站為 BL18 市政府站",
      tag: "外圈線索",
      body: "末班車 00:26 抵 BL15 忠孝復興，每站 2 分鐘，00:20 發車處為 BL18 市政府站。林副理與陳小姐同於 00:18 刷進 BL18 市政府站「2 號閘門」！",
    },
    gate_2: {
      title: "進站閘門參數：2 號閘門",
      tag: "內圈算式 A",
      body: "閘門系統日誌確認兩人同在 00:18 刷進 BL18 市政府站「2 號閘門」（數字 = 2）。",
    },
    wire_restored: {
      title: "機房四色邏輯復原紀錄",
      tag: "第二幕 A",
      body: "確認腳位：#1 紅(PWR)、#2 綠(REC)、#3 藍(CAM-3)、#4 黃(SYNC)。第 3 節車廂 00:20～00:26 影像已全段載入。",
    },
    car_3: {
      title: "雙軸對焦鐵證：第 3 節車廂（00:24:15）",
      tag: "內圈算式 B",
      body: "00:24:15 忠孝敦化站停靠前後，CAM-3 拍到林副理伸腳將公事包踢入對面座底；倒影右上角車廂門牌清楚顯示「03」（車廂號 = 3）。",
    },
    bid_doc: {
      title: "公事包機密封條：投標正本（📄）",
      tag: "中圈線索",
      body: "對焦畫面照出公事包側邊貼著明日上午招標用的「📄 投標正本」機密封條，與陳小姐口供完全吻合。",
    },
  };

  const 狀態 = {
    開始時間: Date.now(),
    線索: new Set(),
    失誤: 0,
    提示: 0,
  };

  function 評級() {
    const 扣 = 狀態.失誤 + Math.floor(狀態.提示 / 2);
    if (扣 <= 1) return "S";
    if (扣 <= 4) return "A";
    return "B";
  }

  function 記錄線索(k) {
    if (!筆記庫[k]) return;
    狀態.線索.add(k);
    更新筆記本();
  }

  function 更新筆記本() {
    const n = 狀態.線索.size;
    找("nb-count").textContent = String(n);
    找("nb-progress").textContent = `${n} / 6`;
    找("nb-rank").textContent = 評級();
    const list = 找("nb-list");
    if (!n) {
      list.innerHTML = `<div class="nb-card"><p>尚未收錄技術參數，開始值班搜查後會自動整理在這裡。</p></div>`;
      return;
    }
    list.innerHTML = Array.from(狀態.線索)
      .map((k) => {
        const c = 筆記庫[k];
        return `<div class="nb-card">
          <div class="nb-card-head">
            <span class="nb-card-title">${c.title}</span>
            <span class="nb-card-tag">${c.tag}</span>
          </div>
          <p>${c.body}</p>
        </div>`;
      })
      .join("");
  }

  function 綁定三段提示(btnId, boxId, hints) {
    let stage = 0;
    const btn = 找(btnId), box = 找(boxId);
    const reset = () => {
      stage = 0;
      btn.textContent = "💡 提示 (0/3)";
      box.hidden = true;
      box.innerHTML = "";
    };
    btn.onclick = () => {
      播音效("click");
      if (stage < hints.length) {
        stage += 1;
        狀態.提示 += 1;
        更新筆記本();
      }
      btn.textContent = `💡 提示 (${stage}/3)`;
      box.hidden = false;
      box.innerHTML = hints.slice(0, stage).map((h, i) => `<div><strong>提示 ${i + 1}：</strong>${h}</div>`).join("");
    };
    return reset;
  }

  /* ===== 3. 視圖與進度 ===== */
  const 所有視圖 = ["view-cover", "view-story", "view-p1", "view-p2a", "view-p2b", "view-p3", "view-choice", "view-ending"];
  function 切視圖(id) {
    所有視圖.forEach((v) => { 找(v).hidden = v !== id; });
    window.scrollTo(0, 0);
  }
  function 更新進度(幕數, 標籤) {
    找("stage-pill").textContent = 標籤;
    document.querySelectorAll(".prog-seg").forEach((seg) => {
      const n = Number(seg.dataset.seg);
      seg.classList.toggle("done", n < 幕數);
      seg.classList.toggle("active", n === 幕數);
    });
  }
  function 設定訊息(id, 文字, 樣式 = "") {
    const el = 找(id);
    el.textContent = 文字;
    el.classList.remove("ok", "warn", "hint");
    if (樣式) el.classList.add(樣式);
  }

  /* ===== 4. 故事播放器 ===== */
  let 當前劇本 = [], 當前句索引 = 0, 劇本結尾字 = "繼續 →", 劇本完成動作 = null;
  function 播放劇本(腳本, 結尾字, 完成動作) {
    停語音();
    當前劇本 = 腳本;
    當前句索引 = 0;
    劇本結尾字 = 結尾字;
    劇本完成動作 = 完成動作;
    切視圖("view-story");
    演出目前這句();
  }
  function 演出目前這句() {
    const 幕 = 當前劇本[當前句索引];
    if (!幕) { 停語音(); if (劇本完成動作) 劇本完成動作(); return; }
    演出序號 += 1;
    找("story-img").src = 幕.img;
    找("story-time").textContent = 幕.time;
    找("story-loc").textContent = 幕.loc;
    const sp = 找("story-speaker");
    sp.textContent = 幕.speaker;
    sp.className = "speaker-tag " + (幕.roleClass || "speaker-pa");
    找("story-counter").textContent = `${當前句索引 + 1} / ${當前劇本.length}`;
    找("story-text").textContent = 幕.text;
    const 是末句 = 當前句索引 === 當前劇本.length - 1;
    找("btn-story-prev").hidden = 當前句索引 === 0;
    找("btn-story-next").textContent = 是末句 ? 劇本結尾字 : "下一句 →";
    const 閱讀毫秒 = Math.max(幕.ms || 4600, 3800 + (幕.text || "").length * 190);
    播語音(幕.voice || "", () => {
      if (!是末句) { 當前句索引 += 1; 演出目前這句(); }
    }, 閱讀毫秒);
  }

  /* ===== 5. 拉長封站鋪陳劇本（22 句，沿用 11 支原音＋11 句新增細節） ===== */
  const 劇本_開場 = [
    { img: "platform_cctv.jpg", time: "00:32", loc: "忠孝復興站 · 末班車清車", speaker: "站內廣播", roleClass: "speaker-pa", voice: "v_pa_01_v4",
      text: "各位旅客您好，板南線最後一班往頂埔方向列車已完成清車，車站即將於 25 分鐘後關閉出入口，請儘速出站。" },
    { img: "chief_wu.jpg", time: "00:33", loc: "忠孝復興站 · 站務對講機", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_01",
      text: "詢問處收到嗎？第三節車廂清車撿到的 M 1108 公事包千萬別隨便給人，有兩個乘客同時跑來認領。" },
    { img: "station.jpg", time: "00:34", loc: "忠孝復興站 · 站務詢問處", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_02_v4",
      text: "記住站務規定：00:57 全面封站前如果還沒確認真物主，就得移交失物中心扣留到明天。這只包帶三層密碼鎖，雙方都急著今晚拿走。" },
    { img: "booth_confront.jpg", time: "00:35", loc: "詢問處窗口 · 對峙現場", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_01",
      text: "站務員，M 1108 公事包是我的，我剛從國父紀念館站上車，在忠孝復興下車講電話忘了拿。" },
    { img: "booth_confront.jpg", time: "00:36", loc: "詢問處窗口 · 對峙現場", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_01_v4",
      text: "胡說！那是我公司的投標公事包！我剛才在車上太累靠窗打瞌睡，醒來發現整只包都不見了！" },
    { img: "station.jpg", time: "00:37", loc: "詢問處終端機", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_check_v4",
      text: "兩位冷靜，我剛調出板南線末班時刻表與 00:18 悠遊卡進站紀錄——讓我親手算一遍行車時間，馬上就知道是誰在說謊。" },
  ];

  const 劇本_幕二前 = [
    { img: "booth_confront.jpg", time: "00:40", loc: "詢問處窗口", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_02",
      text: "我只是加班太累記錯上車站名，就算從市政府站上車，也不能證明公事包不是我的。" },
    { img: "booth_confront.jpg", time: "00:41", loc: "詢問處窗口", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_02_v4",
      text: "我上車時就在市政府站 2 號閘門見過他！他明明一路盯著我的公事包，請你們調第三節車廂監視器，他一定有動手腳！" },
    { img: "platform_cctv.jpg", time: "00:42", loc: "站務室 · 監控機櫃", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_wire_v4",
      text: "糟糕，剛才夜間例行檢修把第 3 車廂的回傳機櫃四條訊號線拔掉了，腳位表也糊掉。你照機房那 4 條邏輯守則推導接回去，我們就能看錄影！" },
  ];

  const 劇本_幕三前 = [
    { img: "metro_reflection.jpg", time: "00:47", loc: "站務室 · 監控螢幕前", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_refl_v4",
      text: "林副理，00:24:15 忠孝敦化站停靠前後的車窗倒影清清楚楚——你趁陳小姐打瞌睡，伸腳把她的公事包踢到對面座位底下！" },
    { img: "booth_confront.jpg", time: "00:48", loc: "詢問處窗口", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_03",
      text: "這倒影這麼暗你們怎麼能咬定是我？除非你們打開公事包驗裡面的文件。" },
    { img: "briefcase_lock.jpg", time: "00:49", loc: "詢問處桌面 · M-1108 密碼鎖", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_03_v4",
      text: "好，我答應當場開箱！公事包密碼鎖的三層規則刻在鎖側，只要對照今晚查到的站碼、密物與車廂閘門數據就能轉開！" },
    { img: "chief_wu.jpg", time: "00:50", loc: "詢問處桌面", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_03",
      text: "好，我來作證，立刻把這三層符號圓盤轉對位置，當場開箱驗明物主。" },
  ];

  const 劇本_開箱後 = [
    { img: "briefcase_lock.jpg", time: "00:52", loc: "詢問處桌面 · 開箱瞬間", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_briefcase",
      text: "打開了！站長你看，裡面整齊疊著陳小姐公司的投標正本跟工作證，林副理，人贓俱獲，你剛才說的每一句都是謊言。" },
    { img: "chief_wu.jpg", time: "00:53", loc: "詢問處 · 封站倒數 4 分鐘", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_04",
      text: "幹得好，證據確鑿，商業竊密跑不掉了。今晚這件案子，你覺得要怎麼處置最妥當？" },
  ];

  /* ===== 6. 機關 1：板南線時刻表逆推 ===== */
  const 重設P1提示 = 綁定三段提示("btn-p1-hint", "p1-hint-box", [
    "末班車 00:26 抵忠孝復興（BL15），兩人於 00:20 上車，兩者相差 6 分鐘。",
    "每站固定行車 2 分鐘，6 ÷ 2 = 3 站！從 BL15 往回數 3 站是哪一站？",
    "BL15 忠孝復興 → BL16 忠孝敦化(00:24) → BL17 國父紀念館(00:22) → BL18 市政府站(00:20)。請點選「BL18 市政府站」！",
  ]);

  function 進入機關1() {
    更新進度(1, "第一幕 · 時刻表時空逆推");
    切視圖("view-p1");
    重設P1提示();
    找("p1-step2").hidden = true;
    document.querySelectorAll("#mrt-track .mrt-node").forEach((n) => n.classList.remove("selected", "wrong", "correct"));
    設定訊息("p1-feedback", "步驟 1：從「00:26 抵忠孝復興、每站 2 分鐘」倒推，點選末班車 00:20 發車的那一站！");
  }

  document.querySelectorAll("#mrt-track .mrt-node").forEach((node) => {
    node.onclick = () => {
      const st = node.dataset.station;
      document.querySelectorAll("#mrt-track .mrt-node").forEach((n) => n.classList.remove("selected", "wrong"));
      if (st === "cityhall") {
        播音效("ding");
        node.classList.add("correct");
        記錄線索("station_bl18");
        記錄線索("gate_2");
        設定訊息("p1-feedback", "✓ 精準逆推！00:26 減 3 站 × 2 分鐘 ＝ 00:20「BL18 市政府站」！已收錄站碼 BL18 與 2 號閘門至筆記本。", "ok");
        找("p1-step2").hidden = false;
      } else {
        播音效("error");
        狀態.失誤 += 1;
        更新筆記本();
        node.classList.add("wrong");
        設定訊息("p1-feedback", "✗ 時間對不上！00:26 抵 BL15 忠孝復興，每站 2 分鐘，00:20 上車距離忠孝復興應為幾站？", "warn");
      }
    };
  });

  找("btn-p1-accuse-lin").onclick = () => {
    播音效("ding");
    播放劇本(劇本_幕二前, "進入機房邏輯接線 →", 進入機關2A);
  };
  找("btn-p1-accuse-ch").onclick = () => {
    播音效("error");
    狀態.失誤 += 1;
    更新筆記本();
    設定訊息("p1-feedback", "✗ 再看一次口供！林副理聲稱從國父紀念館（BL17）上車，但刷卡紀錄證實兩人同在 BL18 市政府站進站！", "warn");
  };

  /* ===== 7. 機關 2A：四色邏輯排錯接線 ===== */
  const 線色表 = { red: "#ef4444", blue: "#38bdf8", yellow: "#facc15", green: "#22c55e" };
  let 選中線 = null;
  let 已接線 = {};
  const 重設P2A提示 = 綁定三段提示("btn-p2a-hint", "p2a-hint-box", [
    "先用條件 1 與條件 2：紅、黃在邊界（#1、#4），黃固定在 #4 SYNC，所以紅線一定在 #1 PWR！",
    "中間剩下 #2 REC 與 #3 CAM-3；依條件 3「綠線在藍線正上方」，所以綠接 #2、藍接 #3。",
    "完整對應：🔴紅→#1 PWR、🟢綠→#2 REC、🔵藍→#3 CAM-3、🟡黃→#4 SYNC。",
  ]);

  function 進入機關2A() {
    更新進度(2, "第二幕 A · 機房邏輯接線");
    切視圖("view-p2a");
    重設P2A提示();
    選中線 = null;
    已接線 = {};
    document.querySelectorAll(".wire-plug, .wire-socket").forEach((el) => {
      el.classList.remove("active", "done", "wrong");
      el.disabled = false;
    });
    找("wire-svg").innerHTML = "";
    設定訊息("p2a-feedback", "已接通 0 / 4 條。請先推導 4 條邏輯條件，點左側色線再點右側對應插孔！");
  }

  function 畫接線() {
    const svg = 找("wire-svg");
    const boardRect = 找("wire-board").getBoundingClientRect();
    const lines = [];
    Object.entries(已接線).forEach(([color, target]) => {
      const a = document.querySelector(`.wire-plug[data-color="${color}"]`).getBoundingClientRect();
      const b = document.querySelector(`.wire-socket[data-target="${target}"]`).getBoundingClientRect();
      const x1 = ((a.right - boardRect.left) / boardRect.width) * 360;
      const y1 = ((a.top + a.height / 2 - boardRect.top) / boardRect.height) * 280;
      const x2 = ((b.left - boardRect.left) / boardRect.width) * 360;
      const y2 = ((b.top + b.height / 2 - boardRect.top) / boardRect.height) * 280;
      lines.push(`<path d="M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}" stroke="${線色表[color]}" stroke-width="6" fill="none" stroke-linecap="round"/>`);
    });
    svg.innerHTML = lines.join("");
  }

  document.querySelectorAll(".wire-plug").forEach((plug) => {
    plug.onclick = () => {
      if (已接線[plug.dataset.color]) return;
      播音效("click");
      document.querySelectorAll(".wire-plug").forEach((p) => p.classList.remove("active"));
      plug.classList.add("active");
      選中線 = plug.dataset.color;
    };
  });

  document.querySelectorAll(".wire-socket").forEach((sock) => {
    sock.onclick = () => {
      if (!選中線) {
        設定訊息("p2a-feedback", "請先點擊左側一條色線！", "hint");
        return;
      }
      if (sock.dataset.target === 選中線) {
        播音效("wire");
        已接線[選中線] = sock.dataset.target;
        const p = document.querySelector(`.wire-plug[data-color="${選中線}"]`);
        p.classList.remove("active");
        p.classList.add("done");
        sock.classList.add("done");
        選中線 = null;
        畫接線();
        const cnt = Object.keys(已接線).length;
        設定訊息("p2a-feedback", `✓ 接通正確！目前進度 ${cnt} / 4 條。`, "ok");
        if (cnt === 4) {
          記錄線索("wire_restored");
          setTimeout(() => 進入機關2B(), 700);
        }
      } else {
        播音效("error");
        狀態.失誤 += 1;
        更新筆記本();
        sock.classList.add("wrong");
        setTimeout(() => sock.classList.remove("wrong"), 450);
        設定訊息("p2a-feedback", "✗ 違反機房邏輯條件！再核對一次 4 條守則（邊界線與綠藍上下關係）。", "warn");
      }
    };
  });

  /* ===== 8. 機關 2B：雙軸定位（時間軸 00:24:15 ±20s ＋ 焦距 68~76 mm） ===== */
  let p2bSolved = false;
  const 重設P2B提示 = 綁定三段提示("btn-p2b-hint", "p2b-hint-box", [
    "先調上方「時間軸」：末班車 00:24 停靠忠孝敦化站，把時間調到 00:24:00～00:24:35 之間。",
    "時間對準後，畫面會從暗轉亮！接著調下方「焦距旋鈕」，把模糊度降到最低。",
    "精準數值：時間軸拉到 00:24:15（約 255 秒處），焦距旋鈕調到 72 mm 即可雙軸鎖定！",
  ]);

  function 秒轉時間(sec) {
    const mm = 20 + Math.floor(sec / 60);
    const ss = sec % 60;
    return `00:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }

  function 更新雙軸畫面() {
    const tSec = Number(找("time-range").value); // 0..360 => 00:20:00..00:26:00, target 255 (00:24:15) +-20
    const fVal = Number(找("focus-range").value); // 0..100, target 72 +-4
    const timeOk = Math.abs(tSec - 255) <= 20;
    const focusDiff = Math.abs(fVal - 72);
    const focusOk = focusDiff <= 4;

    找("time-val-chip").textContent = `時間：${秒轉時間(tSec)}${timeOk ? " ✓" : ""}`;
    找("focus-val-chip").textContent = `焦距：${fVal} mm${focusOk ? " ✓" : ""}`;

    const img = 找("focus-img");
    const blurPx = Math.max(0, Math.round((focusDiff / 6) * 1.4));
    const bright = timeOk ? 1.0 : 0.35;
    img.style.filter = `blur(${blurPx}px) brightness(${bright})`;

    if (timeOk && focusOk) {
      if (!p2bSolved) {
        p2bSolved = true;
        播音效("ding");
        記錄線索("car_3");
        記錄線索("bid_doc");
        找("p2b-reveal").hidden = false;
        設定訊息("p2b-feedback", "✓ 雙軸完美鎖定！已拍清林副理踢包動作、車廂門牌 03 與投標封條！", "ok");
      }
    } else if (!timeOk) {
      設定訊息("p2b-feedback", `目前時間 ${秒轉時間(tSec)} 車廂沒有動靜，請移往 00:24 忠孝敦化站停靠前後！`);
    } else {
      設定訊息("p2b-feedback", `時間軸已命中案發瞬間（${秒轉時間(tSec)}）！現在微調焦距旋鈕讓倒影清晰（目前 ${fVal} mm）。`, "hint");
    }
  }

  function 進入機關2B() {
    更新進度(3, "第二幕 B · 雙軸定位與調焦");
    切視圖("view-p2b");
    重設P2B提示();
    p2bSolved = false;
    找("time-range").value = "60";
    找("focus-range").value = "15";
    找("p2b-reveal").hidden = true;
    更新雙軸畫面();
  }

  找("time-range").oninput = () => { 播音效("tick"); 更新雙軸畫面(); };
  找("focus-range").oninput = () => { 播音效("tick"); 更新雙軸畫面(); };
  [["time-m30", -30], ["time-m10", -10], ["time-p10", 10], ["time-p30", 30]].forEach(([id, d]) => {
    找(id).onclick = () => {
      播音效("tick");
      const el = 找("time-range");
      el.value = String(Math.max(0, Math.min(360, Number(el.value) + d)));
      更新雙軸畫面();
    };
  });
  [["focus-m15", -15], ["focus-m5", -5], ["focus-p5", 5], ["focus-p15", 15]].forEach(([id, d]) => {
    找(id).onclick = () => {
      播音效("tick");
      const el = 找("focus-range");
      el.value = String(Math.max(0, Math.min(100, Number(el.value) + d)));
      更新雙軸畫面();
    };
  });
  找("btn-p2b-next").onclick = () => {
    播音效("click");
    播放劇本(劇本_幕三前, "破解跨線索三層圓盤鎖 →", 進入機關3);
  };

  /* ===== 9. 機關 3：跨三筆記本破解三層同心圓盤鎖 ===== */
  const 圓盤選項 = [
    ["BL15 忠孝復興", "BL16 忠孝敦化", "BL17 國父紀念館", "BL18 市政府", "BL19 永春", "BL20 後山埤"], // target idx 3
    ["🔑 鑰匙串", "💻 筆電", "💳 悠遊卡", "📄 投標正本", "📁 財報", "💍 珠寶盒"], // target idx 3
    ["1️⃣ 數字 1", "2️⃣ 數字 2", "3️⃣ 數字 3", "4️⃣ 數字 4", "5️⃣ 數字 5", "6️⃣ 數字 6"], // target idx 4 (3+2=5)
  ];
  const 圓盤正解 = [3, 3, 4];
  let 圓盤位置 = [0, 0, 0];

  const 重設P3提示 = 綁定三段提示("btn-p3-hint", "p3-hint-box", [
    "點「📓 翻看筆記本參數」：外圈查第一幕算出的車站代碼；中圈查第二幕拍到的包內密物。",
    "內圈是算術題：第二幕拍到車廂門牌是「3」，第一幕刷卡閘門是「2」，3 + 2 = 5！",
    "完整正解：外圈【BL18 市政府】、中圈【📄 投標正本】、內圈【5️⃣ 數字 5】。",
  ]);

  function 更新圓盤顯示() {
    [0, 1, 2].forEach((r) => {
      找(`ring-val-${r}`).textContent = 圓盤選項[r][圓盤位置[r]];
    });
  }

  function 進入機關3() {
    更新進度(4, "第三幕 · 跨筆記本圓盤鎖");
    切視圖("view-p3");
    重設P3提示();
    圓盤位置 = [0, 0, 0];
    更新圓盤顯示();
    設定訊息("p3-feedback", "翻開筆記本核對三項跨幕線索，全部對齊金色指針後按下開箱！");
  }

  document.querySelectorAll(".ring-turn").forEach((btn) => {
    btn.onclick = () => {
      播音效("tick");
      const r = Number(btn.dataset.ring);
      const dir = Number(btn.dataset.dir);
      const len = 圓盤選項[r].length;
      圓盤位置[r] = (圓盤位置[r] + dir + len) % len;
      更新圓盤顯示();
    };
  });

  找("btn-p3-unlock").onclick = () => {
    const okCount = [0, 1, 2].filter((r) => 圓盤位置[r] === 圓盤正解[r]).length;
    if (okCount === 3) {
      播音效("unlock");
      設定訊息("p3-feedback", "🔓 喀嚓！三層圓盤完全對齊，M-1108 公事包應聲彈開！", "ok");
      setTimeout(() => 播放劇本(劇本_開箱後, "決定今晚結案方式 →", 進入抉擇), 700);
    } else {
      播音效("error");
      狀態.失誤 += 1;
      更新筆記本();
      設定訊息("p3-feedback", `✗ 鎖頭紋絲不動（目前有 ${okCount} / 3 層正確）！請點「📓 翻看筆記本參數」核對站碼、密物與「車廂＋閘門」相加結果。`, "warn");
    }
  };

  /* ===== 10. 抉擇與結局 ===== */
  function 進入抉擇() {
    更新進度(4, "終幕 · 封站前的抉擇");
    切視圖("view-choice");
  }

  let 最後結局 = null;
  function 進入結局(類型) {
    播音效("ding");
    const sec = Math.max(1, Math.round((Date.now() - 狀態.開始時間) / 1000));
    const timeStr = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
    const rk = 評級();
    const isTruth = 類型 === "truth";
    最後結局 = {
      title: isTruth ? "末班車硬核守門人" : "暗夜裡的體面守望者",
      kicker: isTruth ? "真結局 · 商業竊密當場移送" : "溫情結局 · 證據封存低調結案",
      subtitle: isTruth
        ? "「在封站前 3 分鐘，你用零失誤的推理守住了整份投標命脈。」"
        : "「你守住了公事包，也把最後的選擇權留給了真正的物主。」",
      epilogue: isTruth
        ? "00:56 捷運警察抵達忠孝復興站，依時刻表紀錄、對焦車窗倒影與開箱人證物證將林副理帶回偵辦。陳小姐含淚致謝，隔天順利得標。"
        : "陳小姐領回完好無缺的投標正本與工作證，站長老吳將雙軸對焦影像備份封存供日後提告。00:57 鐵門緩緩降下，你完成了最硬核的一班大夜。",
      timeStr,
      rank: rk,
    };
    找("end-kicker").textContent = 最後結局.kicker;
    找("end-title").textContent = 最後結局.title;
    找("end-subtitle").textContent = 最後結局.subtitle;
    找("end-epilogue").textContent = 最後結局.epilogue;
    找("stat-rank").textContent = `${rk} 級`;
    找("stat-clues").textContent = `${狀態.線索.size} / 6`;
    找("stat-time").textContent = timeStr;
    切視圖("view-ending");
  }

  找("btn-end-truth").onclick = () => 進入結局("truth");
  找("btn-end-mercy").onclick = () => 進入結局("mercy");
  找("btn-download-card").onclick = () => {
    if (!最後結局) return;
    const cv = document.createElement("canvas");
    cv.width = 900; cv.height = 1200;
    const ctx = cv.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 1200);
    g.addColorStop(0, "#0b1322"); g.addColorStop(1, "#16263a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200);
    ctx.strokeStyle = "#ffcf80"; ctx.lineWidth = 6; ctx.strokeRect(36, 36, 828, 1128);
    ctx.fillStyle = "#ffcf80"; ctx.font = "bold 32px sans-serif";
    ctx.fillText("CASE 03 · v4 硬核連環解謎認證", 74, 120);
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 54px sans-serif";
    ctx.fillText("最後一班捷運", 74, 205);
    ctx.fillStyle = "#7ee8d2"; ctx.font = "bold 38px sans-serif";
    ctx.fillText(`稱號：${最後結局.title}`, 74, 280);
    ctx.fillStyle = "#ffcf80"; ctx.font = "bold 120px sans-serif";
    ctx.fillText(`評級 ${最後結局.rank}`, 74, 440);
    ctx.fillStyle = "#cbd5e1"; ctx.font = "30px sans-serif";
    ctx.fillText(`破案用時：${最後結局.timeStr}　｜　參數：${狀態.線索.size} / 6`, 74, 520);
    ctx.fillText(`失誤：${狀態.失誤} 次　｜　使用提示：${狀態.提示} 次`, 74, 570);
    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = "last-metro-v4-card.png";
    a.click();
  };

  /* ===== 11. 選關器與全域按鈕 ===== */
  const 幕次清單 = [
    { label: "序幕｜末班車清車與雙人認領", fn: () => { 記錄線索("briefing"); 播放劇本(劇本_開場, "開始時刻表逆推 →", 進入機關1); } },
    { label: "第一幕｜⏱️ 板南線時刻表時空逆推", fn: () => { 記錄線索("briefing"); 進入機關1(); } },
    { label: "第二幕 A｜🔌 機房四色邏輯排錯", fn: () => { ["briefing", "station_bl18", "gate_2"].forEach(記錄線索); 進入機關2A(); } },
    { label: "第二幕 B｜🎛️ 雙軸時間／焦距定位", fn: () => { ["briefing", "station_bl18", "gate_2", "wire_restored"].forEach(記錄線索); 進入機關2B(); } },
    { label: "第三幕｜🔐 跨筆記本三層圓盤鎖", fn: () => { Object.keys(筆記庫).forEach(記錄線索); 進入機關3(); } },
    { label: "終幕｜⚖️ 封站前處置抉擇", fn: () => { Object.keys(筆記庫).forEach(記錄線索); 進入抉擇(); } },
  ];

  function 建選關按鈕(containerId) {
    const el = 找(containerId);
    el.innerHTML = "";
    幕次清單.forEach((m) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chapter-btn";
      b.textContent = m.label;
      b.onclick = () => { 播音效("click"); 找("chapter-modal").hidden = true; m.fn(); };
      el.appendChild(b);
    });
  }
  建選關按鈕("modal-chapter-grid");
  建選關按鈕("ending-chapter-grid");

  找("btn-start").onclick = () => {
    播音效("click");
    狀態.開始時間 = Date.now();
    狀態.線索.clear();
    狀態.失誤 = 0;
    狀態.提示 = 0;
    記錄線索("briefing");
    播放劇本(劇本_開場, "開始時刻表逆推 →", 進入機關1);
  };
  找("btn-restart-all").onclick = () => 找("btn-start").click();
  找("btn-story-prev").onclick = () => { 播音效("click"); if (當前句索引 > 0) { 當前句索引 -= 1; 演出目前這句(); } };
  找("btn-story-next").onclick = () => {
    播音效("click");
    if (當前句索引 + 1 < 當前劇本.length) { 當前句索引 += 1; 演出目前這句(); }
    else { 停語音(); if (劇本完成動作) 劇本完成動作(); }
  };
  找("btn-auto-toggle").onclick = () => {
    自動順播 = !自動順播;
    找("btn-auto-toggle").setAttribute("aria-pressed", String(自動順播));
    找("btn-auto-toggle").textContent = 自動順播 ? "自動：開" : "自動：關";
  };
  找("btn-mute").onclick = () => {
    靜音 = !靜音;
    找("btn-mute").textContent = 靜音 ? "🔇" : "🔊";
    if (靜音) 停語音();
  };
  找("btn-chapters").onclick = () => { 播音效("click"); 找("chapter-modal").hidden = false; };
  找("btn-cover-chapters").onclick = () => { 播音效("click"); 找("chapter-modal").hidden = false; };
  找("btn-close-chapters").onclick = () => { 播音效("click"); 找("chapter-modal").hidden = true; };
  找("btn-notebook").onclick = () => { 播音效("click"); 更新筆記本(); 找("nb-modal").hidden = false; };
  找("btn-p3-open-nb").onclick = () => { 播音效("click"); 更新筆記本(); 找("nb-modal").hidden = false; };
  找("btn-close-nb").onclick = () => { 播音效("click"); 找("nb-modal").hidden = true; };
  找("nb-modal").onclick = (e) => { if (e.target.id === "nb-modal") 找("nb-modal").hidden = true; };

  更新筆記本();
}
