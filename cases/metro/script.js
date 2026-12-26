// 《最後一班捷運：末班車的遺失公事包》v5 — 直球貓抓老鼠心理戰・硬核解謎版
// 4 大進階跨線索機關：不等距時刻表＋尾隨時間差 → 5 色邏輯矩陣 → 精準雙軸定位 → 限 3 次容錯跨幕公式圓盤鎖
// 嚴守 PWA v0.3.4 語音硬規範：單一常駐 Audio、無 currentTime=0、無 .load()、onended+演出序號+上一句回看
document.addEventListener("DOMContentLoaded", 啟動末班車v5);

function 啟動末班車v5() {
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
    語音機.src = `${檔名}.mp3?v=22`;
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

  /* ===== 2. 站務調查筆記本（7 項參數） ===== */
  const 筆記庫 = {
    briefing: {
      title: "失物編號與 00:57 封站死線",
      tag: "序幕資料",
      body: "拾獲物：M-1108 防盜密碼公事包。00:57 忠孝復興站全面拉下鐵門，逾時未釐清物主須送失物中心，陳小姐明早 9 點標案將徹底毀掉。",
    },
    station_bl18: {
      title: "第一幕逆推：真實進站為 BL18 市政府站",
      tag: "外圈參數",
      body: "不等距行車表：00:26(BL15) − 2分(BL16) − 2分(BL17) − 3分(BL18) ＝ 00:19 市政府站發車。兩人同於 00:17 在 BL18 市政府站進站。",
    },
    gate_2: {
      title: "進站閘門號：2 號閘門",
      tag: "公式參數 A",
      body: "閘門紀錄顯示兩人同於 00:17 刷進 BL18 市政府站「2 號閘門」（閘門號 = 2）。",
    },
    tail_3min: {
      title: "尾隨時間差：3 分鐘",
      tag: "公式參數 B",
      body: "林副理謊稱 00:20 在國父紀念館進站，實際 00:17 在市政府進站，提早了「3 分鐘」尾隨（時間差 = 3）。",
    },
    wire_restored: {
      title: "機房 5 線邏輯矩陣復原",
      tag: "第二幕 A",
      body: "唯一解：#1 紅(PWR)、#2 綠(REC)、#3 藍(CAM-3)、#4 紫(SENSOR)、#5 黃(SYNC)。第 3 車廂影像已完整載入。",
    },
    car_3: {
      title: "雙軸對焦鐵證：第 3 節車廂（00:24:15）",
      tag: "公式參數 C",
      body: "00:24:15 忠孝敦化站前後，CAM-3 拍到林副理伸腳踢包；倒影右上角車廂門牌顯示「03」（車廂號 = 3）。",
    },
    bid_doc: {
      title: "公事包機密封條：投標正本（📄）",
      tag: "中圈參數",
      body: "對焦畫面照出包側貼著「📄 投標正本」機密封條，與陳小姐口供吻合。",
    },
  };

  const 狀態 = { 開始時間: Date.now(), 線索: new Set(), 失誤: 0, 提示: 0 };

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
    找("nb-progress").textContent = `${n} / 7`;
    找("nb-rank").textContent = 評級();
    const list = 找("nb-list");
    if (!n) {
      list.innerHTML = `<div class="nb-card"><p>尚未收錄技術參數，開始值班對決後會自動整理在這裡。</p></div>`;
      return;
    }
    list.innerHTML = Array.from(狀態.線索).map((k) => {
      const c = 筆記庫[k];
      return `<div class="nb-card"><div class="nb-card-head"><span class="nb-card-title">${c.title}</span><span class="nb-card-tag">${c.tag}</span></div><p>${c.body}</p></div>`;
    }).join("");
  }

  function 綁定三段提示(btnId, boxId, hints) {
    let stage = 0;
    const btn = 找(btnId), box = 找(boxId);
    const reset = () => { stage = 0; btn.textContent = "💡 提示 (0/3)"; box.hidden = true; box.innerHTML = ""; };
    btn.onclick = () => {
      播音效("click");
      if (stage < hints.length) { stage += 1; 狀態.提示 += 1; 更新筆記本(); }
      btn.textContent = `💡 提示 (${stage}/3)`;
      box.hidden = false;
      box.innerHTML = hints.slice(0, stage).map((h, i) => `<div><strong>提示 ${i + 1}：</strong>${h}</div>`).join("");
    };
    return reset;
  }

  /* ===== 3. 視圖與進度 ===== */
  const 所有視圖 = ["view-cover", "view-story", "view-p1", "view-p2a", "view-p2b", "view-p3", "view-choice", "view-ending"];
  function 切視圖(id) { 所有視圖.forEach((v) => { 找(v).hidden = v !== id; }); window.scrollTo(0, 0); }
  function 更新進度(幕數, 標籤) {
    找("stage-pill").textContent = 標籤;
    document.querySelectorAll(".prog-seg").forEach((seg) => {
      const n = Number(seg.dataset.seg);
      seg.classList.toggle("done", n < 幕數);
      seg.classList.toggle("active", n === 幕數);
    });
  }
  function 設定訊息(id, 文字, 樣式 = "") {
    const el = 找(id); el.textContent = 文字; el.classList.remove("ok", "warn", "hint");
    if (樣式) el.classList.add(樣式);
  }

  /* ===== 4. 故事播放器 ===== */
  let 當前劇本 = [], 當前句索引 = 0, 劇本結尾字 = "繼續 →", 劇本完成動作 = null;
  function 播放劇本(腳本, 結尾字, 完成動作) {
    停語音(); 當前劇本 = 腳本; 當前句索引 = 0; 劇本結尾字 = 結尾字; 劇本完成動作 = 完成動作;
    切視圖("view-story"); 演出目前這句();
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
    播語音(幕.voice || "", () => { if (!是末句) { 當前句索引 += 1; 演出目前這句(); } }, 閱讀毫秒);
  }

  /* ===== 5. 不反轉直球貓抓老鼠劇本（30 句：15 句沿用原音＋15 句新增職場心理攻防） ===== */
  const 劇本_開場 = [
    { img: "platform_cctv.jpg", time: "00:32", loc: "忠孝復興站 · 末班車清車", speaker: "站內廣播", roleClass: "speaker-pa", voice: "v_pa_01_v4",
      text: "各位旅客您好，板南線最後一班往頂埔方向列車已完成清車，車站即將於 25 分鐘後關閉出入口，請儘速出站。" },
    { img: "chief_wu.jpg", time: "00:33", loc: "忠孝復興站 · 站務對講機", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_01",
      text: "詢問處收到嗎？第三節車廂清車撿到的 M 1108 公事包千萬別隨便給人，有兩個乘客同時跑來認領。" },
    { img: "station.jpg", time: "00:34", loc: "忠孝復興站 · 站務詢問處", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_02_v4",
      text: "記住站務規定：00:57 全面封站前如果還沒確認真物主，就得移交失物中心扣留到明天。這只包帶三層密碼鎖，雙方都急著今晚拿走。" },
    { img: "booth_confront.jpg", time: "00:35", loc: "詢問處窗口 · 對峙現場", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_01",
      text: "站務員，M 1108 公事包是我的，我剛從國父紀念館站上車，在忠孝復興下車講電話忘了拿。" },
    { img: "booth_confront.jpg", time: "00:35", loc: "詢問處窗口 · 施壓威脅", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_v5_01",
      text: "我趕著搭計程車回內湖，現在立刻把公事包還給我！耽誤到我明天上午的簡報，你一個大夜站務員賠得起嗎？" },
    { img: "booth_confront.jpg", time: "00:36", loc: "詢問處窗口 · 對峙現場", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_01_v4",
      text: "胡說！那是我公司的投標公事包！我剛才在車上太累靠窗打瞌睡，醒來發現整只包都不見了！" },
    { img: "booth_confront.jpg", time: "00:36", loc: "詢問處窗口 · 崩潰邊緣", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_v5_01",
      text: "站務員拜託你一定要查清楚！裡面是我們部門熬夜半年才做完的兩億元投標正本，明天早上九點前送不到，整個團隊就全完了！" },
    { img: "booth_confront.jpg", time: "00:37", loc: "詢問處窗口 · 奧客施壓", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_v5_02",
      text: "笑話，誰知道你是不是想碰瓷搶我的包？站長呢？叫你們主管出來，不然我現在就打一九九九投訴你們扣留旅客財物！" },
    { img: "chief_wu.jpg", time: "00:37", loc: "站務室門邊", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_v5_01",
      text: "別被他嗓門嚇到！只要我們照程序查出鐵證，就算他打給局長也站不住腳。距離封站只剩二十分鐘，交給你了！" },
    { img: "station.jpg", time: "00:38", loc: "詢問處終端機", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_check_v4",
      text: "兩位冷靜，我剛調出板南線末班時刻表與 00:18 悠遊卡進站紀錄——讓我親手算一遍行車時間，馬上就知道是誰在說謊。" },
  ];

  const 劇本_幕二前 = [
    { img: "station.jpg", time: "00:40", loc: "詢問處窗口 · 第一次打臉", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_v5_01",
      text: "林副理，別急著打投訴電話。不等距行車表算得清清楚楚，末班車零點十九分從市政府站發車，你零點十七分就刷進市政府站二號閘門了，比你說的早了整整三分鐘！" },
    { img: "booth_confront.jpg", time: "00:40", loc: "詢問處窗口", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_02",
      text: "我只是加班太累記錯上車站名，就算從市政府站上車，也不能證明公事包不是我的。" },
    { img: "booth_confront.jpg", time: "00:41", loc: "詢問處窗口 · 強硬狡辯", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_v5_03",
      text: "而且全台北這麼多人搭末班車，剛好同一個閘門進站犯法嗎？拿不出我動手拿包的畫面，你就沒資格攔我！" },
    { img: "booth_confront.jpg", time: "00:41", loc: "詢問處窗口", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_02_v4",
      text: "我上車時就在市政府站 2 號閘門見過他！他明明一路盯著我的公事包，請你們調第三節車廂監視器，他一定有動手腳！" },
    { img: "platform_cctv.jpg", time: "00:42", loc: "站務室 · 監控機櫃", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_wire_v4",
      text: "糟糕，剛才夜間例行檢修把第 3 車廂的回傳機櫃四條訊號線拔掉了，腳位表也糊掉。你照機房那 4 條邏輯守則推導接回去，我們就能看錄影！" },
    { img: "platform_cctv.jpg", time: "00:42", loc: "站務室 · 監控機櫃", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_v5_02",
      text: "對了，剛換新機櫃總共有五條訊號線，多了紫色感測器線！千萬別插錯燒掉主機，照門板上的四條互斥邏輯慢慢推！" },
  ];

  const 劇本_幕三前 = [
    { img: "metro_reflection.jpg", time: "00:47", loc: "站務室 · 監控螢幕前", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_refl_v4",
      text: "林副理，00:24:15 忠孝敦化站停靠前後的車窗倒影清清楚楚——你趁陳小姐打瞌睡，伸腳把她的公事包踢到對面座位底下！" },
    { img: "booth_confront.jpg", time: "00:47", loc: "詢問處窗口 · 死鴨子嘴硬", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_v5_04",
      text: "列車進站剎車那麼晃，我伸腳不小心碰到地上的包包，順腳往旁邊撥一下不行嗎？這也能算偷？" },
    { img: "booth_confront.jpg", time: "00:48", loc: "詢問處窗口", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_03",
      text: "這倒影這麼暗你們怎麼能咬定是我？除非你們打開公事包驗裡面的文件。" },
    { img: "booth_confront.jpg", time: "00:48", loc: "詢問處窗口 · 露出馬腳", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_v5_05",
      text: "不過我先警告你，這只 M 1108 配的是防盜墨水鎖，轉錯三次裡面文件就全毀了！你一個小站務員要是轉壞了，擔得起嗎？" },
    { img: "briefcase_lock.jpg", time: "00:49", loc: "詢問處桌面 · M-1108 密碼鎖", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_03_v4",
      text: "好，我答應當場開箱！公事包密碼鎖的三層規則刻在鎖側，只要對照今晚查到的站碼、密物與車廂閘門數據就能轉開！" },
    { img: "briefcase_lock.jpg", time: "00:49", loc: "詢問處桌面 · 信任託付", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_v5_02",
      text: "站務員，我看得出來你剛才算時刻表跟調監視器都非常細心。我相信你一定能在三次之內算出正確密碼，拜託你了！" },
    { img: "chief_wu.jpg", time: "00:50", loc: "詢問處桌面", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_03",
      text: "好，我來作證，立刻把這三層符號圓盤轉對位置，當場開箱驗明物主。" },
  ];

  const 劇本_開箱後 = [
    { img: "briefcase_lock.jpg", time: "00:52", loc: "詢問處桌面 · 開箱瞬間", speaker: "大夜站務員（你）", roleClass: "speaker-you", voice: "v_you_briefcase",
      text: "打開了！站長你看，裡面整齊疊著陳小姐公司的投標正本跟工作證，林副理，人贓俱獲，你剛才說的每一句都是謊言。" },
    { img: "booth_confront.jpg", time: "00:52", loc: "詢問處窗口 · 徹底崩潰", speaker: "林副理", roleClass: "speaker-lin", voice: "v_lin_v5_06",
      text: "不、不可能……你竟然真的靠那些零碎紀錄把三層鎖算出來了……陳小姐，我們兩家公司好歹同行，這件事能不能私下和解，別鬧上警局？" },
    { img: "booth_confront.jpg", time: "00:53", loc: "詢問處窗口 · 揚眉吐氣", speaker: "陳小姐", roleClass: "speaker-ch", voice: "v_ch_v5_03",
      text: "林副理，剛才你威脅站務員要打投訴電話的時候可不是這副嘴臉！站務員，真的很謝謝你今晚沒有被他嚇退，守住了我們整個部門半年的心血！" },
    { img: "chief_wu.jpg", time: "00:53", loc: "詢問處 · 封站倒數 4 分鐘", speaker: "站長老吳", roleClass: "speaker-wu", voice: "v_wu_04",
      text: "幹得好，證據確鑿，商業竊密跑不掉了。今晚這件案子，你覺得要怎麼處置最妥當？" },
  ];

  /* ===== 6. 機關 1：不等距時刻表＋尾隨時間差 ===== */
  const 重設P1提示 = 綁定三段提示("btn-p1-hint", "p1-hint-box", [
    "從終點 BL15 忠孝復興（00:26）往回減：忠孝敦化 00:24（−2分）→ 國父紀念館 00:22（−2分）→ 市政府 00:19（−3分）！",
    "所以 00:19 發車的真實上車站就是「BL18 市政府站」！",
    "步驟 2：林副理謊稱 00:20 進站，實際 00:17 就刷進 BL18 市政府站，00:20 − 00:17 ＝ 提早 3 分鐘！",
  ]);

  function 進入機關1() {
    更新進度(1, "第一幕 · 不等距時刻表逆推");
    切視圖("view-p1");
    重設P1提示();
    找("p1-step2").hidden = true;
    document.querySelectorAll("#mrt-track .mrt-node").forEach((n) => n.classList.remove("selected", "wrong", "correct"));
    設定訊息("p1-feedback", "步驟 1：從 00:26 往回逐站扣掉不等距行車時間，點出 00:19 發車的真實上車站！");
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
        設定訊息("p1-feedback", "✓ 精算命中！00:26 − 2 − 2 − 3 ＝ 00:19「BL18 市政府站」！請完成步驟 2 算出尾隨時間差。", "ok");
        找("p1-step2").hidden = false;
      } else {
        播音效("error");
        狀態.失誤 += 1;
        更新筆記本();
        node.classList.add("wrong");
        設定訊息("p1-feedback", "✗ 時間對不上！注意「市政府↔國父紀念館」是 3 分鐘，其餘各站 2 分鐘，再倒推一次！", "warn");
      }
    };
  });

  document.querySelectorAll("#p1-step2 button[data-diff]").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.diff === "3") {
        播音效("ding");
        記錄線索("tail_3min");
        播放劇本(劇本_幕二前, "進入機房 5 線邏輯矩陣 →", 進入機關2A);
      } else {
        播音效("error");
        狀態.失誤 += 1;
        更新筆記本();
        設定訊息("p1-feedback", "✗ 算錯了！林副理謊稱 00:20 進站，但系統紀錄是 00:17 刷卡，兩者相差幾分鐘？", "warn");
      }
    };
  });

  /* ===== 7. 機關 2A：5 色邏輯矩陣接線 ===== */
  const 線色表 = { red: "#ef4444", blue: "#38bdf8", purple: "#c084fc", yellow: "#facc15", green: "#22c55e" };
  let 選中線 = null;
  let 已接線 = {};
  const 重設P2A提示 = 綁定三段提示("btn-p2a-hint", "p2a-hint-box", [
    "由條件 1 與 2 直接確定三條：#1 紅線（最頂）、#3 藍線（正中央）、#5 黃線（最底）。",
    "剩下 #2 與 #4：綠線緊貼紅線正下方 → #2 綠線；紫線在藍與黃之間 → #4 紫線。",
    "完整對應：🔴紅→#1、🟢綠→#2、🔵藍→#3、🟣紫→#4、🟡黃→#5。",
  ]);

  function 進入機關2A() {
    更新進度(2, "第二幕 A · 5 色邏輯矩陣");
    切視圖("view-p2a");
    重設P2A提示();
    選中線 = null;
    已接線 = {};
    document.querySelectorAll(".wire-plug, .wire-socket").forEach((el) => {
      el.classList.remove("active", "done", "wrong");
      el.disabled = false;
    });
    找("wire-svg").innerHTML = "";
    設定訊息("p2a-feedback", "已接通 0 / 5 條。依 4 條互斥條件推導唯一解，點左側色線再點右側插孔！");
  }

  function 畫接線() {
    const svg = 找("wire-svg");
    const boardRect = 找("wire-board").getBoundingClientRect();
    const lines = [];
    Object.entries(已接線).forEach(([color, target]) => {
      const a = document.querySelector(`.wire-plug[data-color="${color}"]`).getBoundingClientRect();
      const b = document.querySelector(`.wire-socket[data-target="${target}"]`).getBoundingClientRect();
      const x1 = ((a.right - boardRect.left) / boardRect.width) * 360;
      const y1 = ((a.top + a.height / 2 - boardRect.top) / boardRect.height) * 340;
      const x2 = ((b.left - boardRect.left) / boardRect.width) * 360;
      const y2 = ((b.top + b.height / 2 - boardRect.top) / boardRect.height) * 340;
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
      if (!選中線) { 設定訊息("p2a-feedback", "請先點擊左側一條色線！", "hint"); return; }
      if (sock.dataset.target === 選中線) {
        播音效("wire");
        已接線[選中線] = sock.dataset.target;
        const p = document.querySelector(`.wire-plug[data-color="${選中線}"]`);
        p.classList.remove("active"); p.classList.add("done");
        sock.classList.add("done");
        選中線 = null;
        畫接線();
        const cnt = Object.keys(已接線).length;
        設定訊息("p2a-feedback", `✓ 接通正確！目前進度 ${cnt} / 5 條。`, "ok");
        if (cnt === 5) {
          記錄線索("wire_restored");
          setTimeout(() => 進入機關2B(), 700);
        }
      } else {
        播音效("error");
        狀態.失誤 += 1;
        更新筆記本();
        sock.classList.add("wrong");
        setTimeout(() => sock.classList.remove("wrong"), 450);
        設定訊息("p2a-feedback", "✗ 違反 5 線互斥守則！請重新核對「頂底紅黃、正中藍、綠貼紅下、紫在藍黃間」。", "warn");
      }
    };
  });

  /* ===== 8. 機關 2B：精準雙軸定位（00:24:15 ±15s ＋ 焦距 72 ±2mm） ===== */
  let p2bSolved = false;
  const 重設P2B提示 = 綁定三段提示("btn-p2b-hint", "p2b-hint-box", [
    "先將上方時間軸移到忠孝敦化站停靠前後：00:24:00～00:24:30（約 240～270 秒處）。",
    "時間軸命中後畫面會瞬間變亮！再用 -2 / +2 微調下方焦距旋鈕，讓倒影完全清晰。",
    "精準數值：時間軸 00:24:15（255 秒處）、焦距 72 mm（70～74 mm 皆可）。",
  ]);

  function 秒轉時間(sec) {
    const mm = 20 + Math.floor(sec / 60);
    const ss = sec % 60;
    return `00:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }

  function 更新雙軸畫面() {
    const tSec = Number(找("time-range").value);
    const fVal = Number(找("focus-range").value);
    const timeOk = Math.abs(tSec - 255) <= 15;
    const focusDiff = Math.abs(fVal - 72);
    const focusOk = focusDiff <= 2;

    找("time-val-chip").textContent = `時間：${秒轉時間(tSec)}${timeOk ? " ✓" : ""}`;
    找("focus-val-chip").textContent = `焦距：${fVal} mm${focusOk ? " ✓" : ""}`;

    const img = 找("focus-img");
    const blurPx = Math.max(0, Math.round((focusDiff / 5) * 1.5));
    img.style.filter = `blur(${blurPx}px) brightness(${timeOk ? 1.0 : 0.32})`;

    if (timeOk && focusOk) {
      if (!p2bSolved) {
        p2bSolved = true;
        播音效("ding");
        記錄線索("car_3");
        記錄線索("bid_doc");
        找("p2b-reveal").hidden = false;
        設定訊息("p2b-feedback", "✓ 雙軸精準鎖定！拍清林副理踢包動作、車廂門牌 03 與投標封條！", "ok");
      }
    } else if (!timeOk) {
      設定訊息("p2b-feedback", `目前時間 ${秒轉時間(tSec)} 尚無動靜，請移往 00:24 忠孝敦化站停靠前後（±15 秒視窗）！`);
    } else {
      設定訊息("p2b-feedback", `時間軸已命中（${秒轉時間(tSec)}）！請用 ±2 微調焦距旋鈕至完全清晰（目前 ${fVal} mm）。`, "hint");
    }
  }

  function 進入機關2B() {
    更新進度(3, "第二幕 B · 精準雙軸定位");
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
    找(id).onclick = () => { 播音效("tick"); const el = 找("time-range"); el.value = String(Math.max(0, Math.min(360, Number(el.value) + d))); 更新雙軸畫面(); };
  });
  [["focus-m10", -10], ["focus-m2", -2], ["focus-p2", 2], ["focus-p10", 10]].forEach(([id, d]) => {
    找(id).onclick = () => { 播音效("tick"); const el = 找("focus-range"); el.value = String(Math.max(0, Math.min(100, Number(el.value) + d))); 更新雙軸畫面(); };
  });
  找("btn-p2b-next").onclick = () => { 播音效("click"); 播放劇本(劇本_幕三前, "破解限 3 次容錯公式鎖 →", 進入機關3); };

  /* ===== 9. 機關 3：限 3 次容錯・跨三幕公式圓盤鎖（BL18 / 📄 / 3×2+3=9） ===== */
  const 圓盤選項 = [
    ["BL15 忠孝復興", "BL16 忠孝敦化", "BL17 國父紀念館", "BL18 市政府", "BL19 永春", "BL20 後山埤"], // idx 3
    ["🔑 鑰匙串", "💻 筆電", "💳 悠遊卡", "📄 投標正本", "📁 財報", "💍 珠寶盒"], // idx 3
    ["1️⃣ 數字 1", "2️⃣ 數字 2", "3️⃣ 數字 3", "4️⃣ 數字 4", "5️⃣ 數字 5", "6️⃣ 數字 6", "7️⃣ 數字 7", "8️⃣ 數字 8", "9️⃣ 數字 9"], // idx 8 (9)
  ];
  const 圓盤正解 = [3, 3, 8];
  let 圓盤位置 = [0, 0, 0];
  let 剩餘次數 = 3;

  const 重設P3提示 = 綁定三段提示("btn-p3-hint", "p3-hint-box", [
    "翻開「📓 筆記本」：外圈是 BL18 市政府、中圈是 📄 投標正本。",
    "內圈公式為「車廂號 × 閘門號 ＋ 尾隨分鐘」：車廂號 = 3、閘門號 = 2、尾隨分鐘 = 3。",
    "先乘後加：3 × 2 + 3 = 9！完整正解：【BL18 市政府】＋【📄 投標正本】＋【9️⃣ 數字 9】。",
  ]);

  function 更新圓盤顯示() {
    [0, 1, 2].forEach((r) => { 找(`ring-val-${r}`).textContent = 圓盤選項[r][圓盤位置[r]]; });
    找("p3-tries-left").textContent = `${剩餘次數} / 3 次`;
  }

  function 進入機關3() {
    更新進度(4, "第三幕 · 限 3 次容錯公式鎖");
    切視圖("view-p3");
    重設P3提示();
    圓盤位置 = [0, 0, 0];
    剩餘次數 = 3;
    更新圓盤顯示();
    設定訊息("p3-feedback", "先翻筆記本確認 3 個數字並套入「車廂號 × 閘門號 ＋ 尾隨分鐘」公式，再按下開箱！");
  }

  document.querySelectorAll(".ring-turn").forEach((btn) => {
    btn.onclick = () => {
      播音效("tick");
      const r = Number(btn.dataset.ring), dir = Number(btn.dataset.dir), len = 圓盤選項[r].length;
      圓盤位置[r] = (圓盤位置[r] + dir + len) % len;
      更新圓盤顯示();
    };
  });

  找("btn-p3-unlock").onclick = () => {
    const okCount = [0, 1, 2].filter((r) => 圓盤位置[r] === 圓盤正解[r]).length;
    if (okCount === 3) {
      播音效("unlock");
      設定訊息("p3-feedback", "🔓 喀嚓！3×2+3=9 一次精準對齊，防盜鎖解除、公事包應聲彈開！", "ok");
      setTimeout(() => 播放劇本(劇本_開箱後, "決定今晚結案方式 →", 進入抉擇), 700);
    } else {
      播音效("error");
      狀態.失誤 += 1;
      剩餘次數 -= 1;
      更新筆記本();
      if (剩餘次數 <= 0) {
        剩餘次數 = 3;
        圓盤位置 = [0, 0, 0];
        更新圓盤顯示();
        設定訊息("p3-feedback", "🚨 連續錯誤 3 次！防盜警鈴響起、鎖芯自動歸零保護（評級扣分），請翻筆記本算好再試！", "warn");
      } else {
        更新圓盤顯示();
        設定訊息("p3-feedback", `✗ 鎖頭未開（目前 ${okCount} / 3 層正確，剩餘 ${剩餘次數} 次安全嘗試）！注意公式先乘後加。`, "warn");
      }
    }
  };

  /* ===== 10. 抉擇與結局 ===== */
  function 進入抉擇() { 更新進度(4, "終幕 · 封站前的抉擇"); 切視圖("view-choice"); }
  let 最後結局 = null;
  function 進入結局(類型) {
    播音效("ding");
    const sec = Math.max(1, Math.round((Date.now() - 狀態.開始時間) / 1000));
    const timeStr = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
    const rk = 評級();
    const isTruth = 類型 === "truth";
    最後結局 = {
      title: isTruth ? "末班車硬核守門人" : "暗夜裡的體面守望者",
      kicker: isTruth ? "真結局 · 奧客竊密當場移送" : "溫情結局 · 證據封存低調結案",
      subtitle: isTruth ? "「面對強勢施壓絕不退讓，你用零漏洞的專業推理守住兩億標案。」" : "「你守住了公事包，也把最後的決定權留給真正的物主。」",
      epilogue: isTruth
        ? "00:56 捷運警察趕抵忠孝復興站，依不等距時刻表、雙軸對焦車窗倒影與開箱人證物證將林副理帶回偵辦。陳小姐含淚致謝，隔天順利得標。"
        : "陳小姐領回完好無缺的投標正本與工作證，站長老吳將所有監控紀錄備份封存。00:57 鐵門緩緩降下，你完成了最硬核的一班大夜。",
      timeStr, rank: rk,
    };
    找("end-kicker").textContent = 最後結局.kicker;
    找("end-title").textContent = 最後結局.title;
    找("end-subtitle").textContent = 最後結局.subtitle;
    找("end-epilogue").textContent = 最後結局.epilogue;
    找("stat-rank").textContent = `${rk} 級`;
    找("stat-clues").textContent = `${狀態.線索.size} / 7`;
    找("stat-time").textContent = timeStr;
    切視圖("view-ending");
  }

  找("btn-end-truth").onclick = () => 進入結局("truth");
  找("btn-end-mercy").onclick = () => 進入結局("mercy");
  找("btn-download-card").onclick = () => {
    if (!最後結局) return;
    const cv = document.createElement("canvas"); cv.width = 900; cv.height = 1200;
    const ctx = cv.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 1200); g.addColorStop(0, "#0b1322"); g.addColorStop(1, "#16263a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200);
    ctx.strokeStyle = "#ffcf80"; ctx.lineWidth = 6; ctx.strokeRect(36, 36, 828, 1128);
    ctx.fillStyle = "#ffcf80"; ctx.font = "bold 32px sans-serif"; ctx.fillText("CASE 03 · v5 硬核對決結案認證", 74, 120);
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 54px sans-serif"; ctx.fillText("最後一班捷運", 74, 205);
    ctx.fillStyle = "#7ee8d2"; ctx.font = "bold 38px sans-serif"; ctx.fillText(`稱號：${最後結局.title}`, 74, 280);
    ctx.fillStyle = "#ffcf80"; ctx.font = "bold 120px sans-serif"; ctx.fillText(`評級 ${最後結局.rank}`, 74, 440);
    ctx.fillStyle = "#cbd5e1"; ctx.font = "30px sans-serif";
    ctx.fillText(`破案用時：${最後結局.timeStr}　｜　參數：${狀態.線索.size} / 7`, 74, 520);
    ctx.fillText(`失誤：${狀態.失誤} 次　｜　使用提示：${狀態.提示} 次`, 74, 570);
    const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "last-metro-v5-card.png"; a.click();
  };

  /* ===== 11. 選關器與全域按鈕 ===== */
  const 幕次清單 = [
    { label: "序幕｜封站倒數與奧客施壓", fn: () => { 記錄線索("briefing"); 播放劇本(劇本_開場, "開始不等距時刻表逆推 →", 進入機關1); } },
    { label: "第一幕｜⏱️ 不等距時刻表＋尾隨時間差", fn: () => { 記錄線索("briefing"); 進入機關1(); } },
    { label: "第二幕 A｜🔌 機房 5 色邏輯矩陣", fn: () => { ["briefing", "station_bl18", "gate_2", "tail_3min"].forEach(記錄線索); 進入機關2A(); } },
    { label: "第二幕 B｜🎛️ 精準雙軸時間／焦距定位", fn: () => { ["briefing", "station_bl18", "gate_2", "tail_3min", "wire_restored"].forEach(記錄線索); 進入機關2B(); } },
    { label: "第三幕｜🔐 限 3 次容錯跨幕公式圓盤鎖", fn: () => { Object.keys(筆記庫).forEach(記錄線索); 進入機關3(); } },
    { label: "終幕｜⚖️ 封站前處置抉擇", fn: () => { Object.keys(筆記庫).forEach(記錄線索); 進入抉擇(); } },
  ];

  function 建選關按鈕(cid) {
    const el = 找(cid); el.innerHTML = "";
    幕次清單.forEach((m) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "chapter-btn"; b.textContent = m.label;
      b.onclick = () => { 播音效("click"); 找("chapter-modal").hidden = true; m.fn(); };
      el.appendChild(b);
    });
  }
  建選關按鈕("modal-chapter-grid");
  建選關按鈕("ending-chapter-grid");

  找("btn-start").onclick = () => {
    播音效("click");
    狀態.開始時間 = Date.now(); 狀態.線索.clear(); 狀態.失誤 = 0; 狀態.提示 = 0;
    記錄線索("briefing");
    播放劇本(劇本_開場, "開始不等距時刻表逆推 →", 進入機關1);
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
  找("btn-mute").onclick = () => { 靜音 = !靜音; 找("btn-mute").textContent = 靜音 ? "🔇" : "🔊"; if (靜音) 停語音(); };
  找("btn-chapters").onclick = () => { 播音效("click"); 找("chapter-modal").hidden = false; };
  找("btn-cover-chapters").onclick = () => { 播音效("click"); 找("chapter-modal").hidden = false; };
  找("btn-close-chapters").onclick = () => { 播音效("click"); 找("chapter-modal").hidden = true; };
  找("btn-notebook").onclick = () => { 播音效("click"); 更新筆記本(); 找("nb-modal").hidden = false; };
  找("btn-p3-open-nb").onclick = () => { 播音效("click"); 更新筆記本(); 找("nb-modal").hidden = false; };
  找("btn-close-nb").onclick = () => { 播音效("click"); 找("nb-modal").hidden = true; };
  找("nb-modal").onclick = (e) => { if (e.target.id === "nb-modal") 找("nb-modal").hidden = true; };

  更新筆記本();
}
