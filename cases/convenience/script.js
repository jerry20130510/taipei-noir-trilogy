/* ==========================================================================
   午夜超商失蹤案：最後一張發票 v4（雙重反轉・多嫌疑人對質深度推理版）
   嚴守手機 PWA v0.3.4 規範：
   - 單一常駐 const 語音機 = new Audio()，嚴禁重設 currentTime 或呼叫 .load()
   - onended + 演出序號防護；v4 新增台詞暫採動態閱讀秒數 Math.max(ms, 3800 + text.length * 190)
   - 內建跨關卡「📓 案情筆記本」、三段漸進提示、2 場證物對質、3 結局與結案 PNG 圖卡
   ========================================================================== */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  /* ==================== 1. 單一常駐語音與音效引擎 ==================== */
  const 語音機 = new Audio();
  語音機.preload = "auto";

  let 演出序號 = 0;
  let 自動計時器 = null;
  let 靜音中 = false;
  let 自動順播 = true;
  let 音效環境 = null;

  function 播放音效(類型) {
    if (靜音中) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!音效環境) 音效環境 = new AC();
      if (音效環境.state === "suspended") 音效環境.resume();
      const now = 音效環境.currentTime;
      const 播音 = (f, off, dur, peak, type = "sine") => {
        const osc = 音效環境.createOscillator();
        const g = 音效環境.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f, now + off);
        g.gain.setValueAtTime(0.001, now + off);
        g.gain.exponentialRampToValueAtTime(peak, now + off + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + dur);
        osc.connect(g);
        g.connect(音效環境.destination);
        osc.start(now + off);
        osc.stop(now + off + dur + 0.02);
      };
      if (類型 === "ding") {
        播音(880, 0, 0.2, 0.12, "triangle");
        播音(1174.66, 0.12, 0.32, 0.14, "triangle");
      } else if (類型 === "error") {
        播音(220, 0, 0.16, 0.1, "sawtooth");
        播音(175, 0.11, 0.2, 0.09, "sawtooth");
      } else {
        播音(540, 0, 0.06, 0.06, "sine");
      }
    } catch (_) {}
  }

  function 停止目前語音() {
    演出序號 += 1;
    if (自動計時器 !== null) {
      clearTimeout(自動計時器);
      自動計時器 = null;
    }
    語音機.onended = null;
    語音機.onerror = null;
    try { 語音機.pause(); } catch (_) {}
    const wave = $("story-audio-wave");
    if (wave) wave.classList.add("is-hidden");
  }

  /* ==================== 2. 案情筆記本（跨關卡線索庫） ==================== */
  const 全部線索表 = {
    roster: {
      title: "大夜班值班表與進貨基準",
      tag: "序幕資料",
      body: "本店代碼：SJ03（松江三店）。大夜工讀生小宇員工編號：SJ-065。738 號物流司機阿強表定 01:45 進貨；標準退貨箱重 4.0～5.5 kg。",
    },
    receipt_gap: {
      title: "POS 缺號 #0419 與 01:58:40 現金封口袋",
      tag: "第一幕證物",
      body: "發票拼圖顯示 #0418 直接跳 #0420，01:58 有 40 秒人為作廢拖延；01:58:40 有人用現金無會員買了 1 個 NT$15 透明封口袋。",
    },
    manual_pull: {
      title: "配電箱日誌：01:56:50 手動拉閘",
      tag: "第二幕 A 證物",
      body: "系統日誌明確記錄 01:56:50 斷電原因為 MANUAL_PULL（人為手動拉下總閘），並非打雷跳電！",
    },
    red_key: {
      title: "玻璃反光 A：01:57 紅繩備用鑰匙",
      tag: "第二幕 B 證物",
      body: "CAM-03 玻璃門反光清楚拍到 738 號物流司機阿強拿著綁紅繩的倉庫備用鑰匙，溜進保險箱區。",
    },
    beige_heel: {
      title: "玻璃反光 B：01:57 倉庫門縫米色高跟鞋",
      tag: "第二幕 B 證物",
      body: "反光角落拍到 01:57 有一雙米色高跟鞋站在倉庫門口把風——與常客林小姐腳上那雙完全相同！",
    },
    lin_confess: {
      title: "林小姐坦白：欠阿強地下借款被迫把風",
      tag: "對質 1 證詞",
      body: "林小姐承認欠阿強高利貸，01:56 被逼去拉下配電箱總閘、再刻意堵在櫃檯拖住小宇 40 秒，讓阿強有空檔進倉庫拿營收袋。",
    },
    line_msg: {
      title: "小宇手機截圖：阿強 02:13 巷口接應訊息",
      tag: "第三幕 A 證物",
      body: "阿強傳訊：「林小姐剛發訊號說得手了！我車停巷口電線桿下，貨已經塞進貼好別店編碼的退貨箱裡，五分鐘後開走！」",
    },
    fake_box: {
      title: "巷口貨箱 C：偽造 SJ08 編碼＋超重 6.9 kg",
      tag: "第三幕 B 證物",
      body: "貨箱 C 貼了別店代碼 TW-20261225-SJ08-0738C 且重達 6.9 kg（多出 1.4 kg），割開後起出透明封口袋與 NT$ 84,200 藍色營收袋。",
    },
  };

  const 狀態 = {
    開始時間: Date.now(),
    已收錄線索: new Set(),
    已過關機關: new Set(),
    錯誤次數: 0,
    提示次數: 0,
    目前段落鍵: "intro",
    目前台詞索引: 0,
    最後結局鍵: "truth",
  };

  function 計算偵探評級() {
    const 扣分 = 狀態.錯誤次數 + Math.floor(狀態.提示次數 / 2);
    if (扣分 <= 1) return "S";
    if (扣分 <= 4) return "A";
    return "B";
  }

  function 新增線索(鍵) {
    if (!全部線索表[鍵]) return;
    狀態.已收錄線索.add(鍵);
    更新筆記本介面();
  }

  function 更新筆記本介面() {
    const count = 狀態.已收錄線索.size;
    $("nb-count").textContent = String(count);
    $("nb-progress-text").textContent = `${count} / 8`;
    $("nb-rank-text").textContent = 計算偵探評級();
    const list = $("nb-list");
    if (count === 0) {
      list.innerHTML = `<div class="nb-empty">目前尚未收錄證物，開始搜查後線索會自動整理在這裡。</div>`;
      return;
    }
    list.innerHTML = Array.from(狀態.已收錄線索)
      .map((k) => {
        const c = 全部線索表[k];
        return `<div class="nb-item">
          <div class="nb-item-head">
            <span class="nb-item-title">${c.title}</span>
            <span class="nb-item-tag">${c.tag}</span>
          </div>
          <p class="nb-item-body">${c.body}</p>
        </div>`;
      })
      .join("");
  }

  /* ==================== 3. 漸進式提示共用工具（3 段） ==================== */
  function 綁定三段提示(btnId, boxId, hints) {
    let stage = 0;
    const btn = $(btnId);
    const box = $(boxId);
    const reset = () => {
      stage = 0;
      btn.textContent = "💡 漸進提示 (0/3)";
      box.classList.add("is-hidden");
      box.innerHTML = "";
    };
    btn.onclick = () => {
      playingClick();
      if (stage < hints.length) {
        stage += 1;
        狀態.提示次數 += 1;
        更新筆記本介面();
      }
      btn.textContent = `💡 漸進提示 (${stage}/3)`;
      box.classList.remove("is-hidden");
      box.innerHTML = hints
        .slice(0, stage)
        .map((h, i) => `<div><strong>提示 ${i + 1}：</strong>${h}</div>`)
        .join("");
    };
    return reset;
  }

  function playingClick() { 播放音效("click"); }

  /* ==================== 4. 完整雙重反轉劇情腳本 ==================== */
  const 劇情腳本 = {
    intro: {
      actLabel: "序幕｜凌晨兩點的空保險箱",
      nextView: "view-puzzle1",
      onEnter: () => 新增線索("roster"),
      lines: [
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_01.mp3", ms: 4600,
          text: "店長，凌晨兩點暴雨夜叫你趕回松江三店，是因為總部剛剛收到異常警報——店裡的營收保險箱在十分鐘前被打開過。" },
        { bg: "safe.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_safe.mp3", ms: 4600,
          text: "保險箱門鎖完全沒有撬痕，但裡面裝著今天 NT$ 84,200 現金的藍色帆布營收袋，已經憑空消失了。" },
        { bg: "safe.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_v5_01.mp3", ms: 4800,
          text: "偏偏明天早上九點保全運鈔車就要來收款，八萬四千塊如果今晚追不回來，不只我這個店長得扛全責，整間店的大夜班都得停職調查。" },
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_02.mp3", ms: 4600,
          text: "剛才在店裡的只有大夜工讀生小宇、來買東西的常客林小姐，以及進貨的 738 號物流司機阿強。" },
        { bg: "xiaoyu.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_v5_02.mp3", ms: 4800,
          text: "小宇跟了我半年，平常老實到連找零多十塊都會追出去還；不過上個月他家裡出事差點繳不出房租，我還先幫他墊了兩萬塊……希望不會是他一時糊塗。" },
        { bg: "counter.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_v5_03.mp3", ms: 4800,
          text: "至於常客林小姐，她幾乎每晚兩點都會來買一杯熱拿鐵坐在窗邊，平常總會跟小宇閒聊幾句，今晚卻戴著口罩縮在角落，異常安靜。" },
        { bg: "counter.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_roster_v4.mp3", ms: 4600,
          text: "我先抄下值班表備查：小宇員工號 SJ-065、本店代碼 SJ03，阿強 01:45 進貨。今晚三個人都在場，先別急著認定誰是犯人。" },
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_03.mp3", ms: 4600,
          text: "先別急著報警打草驚蛇。收銀機底下的垃圾桶裡有張剛被撕碎的發票，你先把它拼回來，看看兩點前最後一筆交易藏了什麼貓膩！" },
      ],
    },

    afterPuzzle1: {
      actLabel: "第一幕｜01:58 的 40 秒黑洞",
      nextView: "view-puzzle2a",
      lines: [
        { bg: "counter.jpg", speaker: "常客 林小姐", role: "目擊顧客（嫌疑人？）", audio: "v_lin_01.mp3", ms: 4500,
          text: "對、沒錯，01:58 那時候我剛好在櫃檯等結帳，小宇突然很緊張地說收銀機紙捲卡住，硬是讓我等了好一下。" },
        { bg: "counter.jpg", speaker: "常客 林小姐", role: "目擊顧客（嫌疑人？）", audio: "v_lin_02.mp3", ms: 4500,
          text: "我還瞄到他剛剛偷偷刷了一個透明封口袋，用現金付了十五塊，發票一印出來就急急忙忙撕掉丟進垃圾桶！" },
        { bg: "counter.jpg", speaker: "常客 林小姐", role: "目擊顧客（嫌疑人？）", audio: "v_lin_03_v4.mp3", ms: 4500,
          text: "而且我全程都在櫃檯前買熱拿鐵，連倉庫方向都沒走過去過！剛好 01:57 又打雷跳電，我覺得就是小宇趁黑動的手腳。" },
        { bg: "counter.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_v5_04.mp3", ms: 4800,
          text: "怪了……林小姐嘴上說剛結完帳，但她手裡那杯熱拿鐵的杯套早就乾透、連一點熱氣都沒冒，她其實在店裡待得比她說的還要久。" },
        { bg: "xiaoyu.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_01.mp3", ms: 4400,
          text: "店長對不起！那個封口袋是我買的沒錯，可是我真的沒有偷營收袋！" },
        { bg: "xiaoyu.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_v5_01.mp3", ms: 4800,
          text: "店長你知道我最不會說謊！上個月我房租繳不出來，還是你二話不說先借我錢渡過難關，我怎麼可能背叛你偷店裡的營收袋！" },
        { bg: "xiaoyu.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_03.mp3", ms: 4600,
          text: "剛剛外面下大雨，物流司機阿強說他車上重要單據怕淋濕，拜託我幫他買個透明封口袋，還順口跟我借了倉庫那串備用鑰匙去拿退貨箱……" },
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_v5_01.mp3", ms: 4600,
          text: "小宇，感情話留著等一下跟警方解釋！現在保險箱少了八萬四，沒有監視器畫面佐證，你私借備用鑰匙就是頭號嫌疑人。" },
        { bg: "xiaoyu.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_05.mp3", ms: 4600,
          text: "冷藏區監視器一定有拍到走道反光！可是剛才打雷跳電，冷藏庫配電箱的總閘全跳掉了，店長你快幫忙復電調畫面！" },
        { bg: "counter.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_v5_05.mp3", ms: 4600,
          text: "督導，先給我五分鐘。是誰在說謊，把冷藏庫配電箱復電、調出反光畫面就一清二楚了！" },
      ],
    },

    afterConfront1: {
      actLabel: "第二幕反轉｜林小姐的眼淚與內幕",
      nextView: "view-puzzle3",
      onEnter: () => 新增線索("lin_confess"),
      lines: [
        { bg: "counter.jpg", speaker: "常客 林小姐", role: "坦白共犯", audio: "v_lin_04_v4.mp3", ms: 5000,
          text: "對不起……別再問了，我承認！那隻米色高跟鞋是我，01:56:50 拉下配電箱總閘的人也是我……" },
        { bg: "counter.jpg", speaker: "常客 林小姐", role: "坦白共犯", audio: "v_lin_v5_01.mp3", ms: 5000,
          text: "我每天半夜來這裡買熱拿鐵，其實是在躲家裡跟手機響不停的催債電話……只有松江三店亮著燈，讓我覺得喘得過氣。" },
        { bg: "counter.jpg", speaker: "常客 林小姐", role: "坦白共犯", audio: "v_lin_05_v4.mp3", ms: 5200,
          text: "我上個月家裡急用錢，跟阿強的地下放款借了十萬塊還不出來。他威脅我今晚只要幫他拉電閘、再堵在櫃檯拖住小宇 40 秒，就把利息一筆勾銷……" },
        { bg: "xiaoyu.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_v5_02.mp3", ms: 5000,
          text: "林小姐！你平常都會請我喝飲料，我一直當你是好心常客……原來剛剛結帳一下說要改載具、一下說要退刷，全是你故意拖住我的！" },
        { bg: "counter.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_void_v4.mp3", ms: 4800,
          text: "難怪收銀機 01:58 會無端多出一張作廢單 #0419！你故意結帳反悔拖住小宇，好讓阿強拿著紅繩備用鑰匙神不知鬼不覺打開保險箱！" },
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_v5_02.mp3", ms: 4800,
          text: "夠了，眼淚留著等一下跟檢察官說！阿強現在人應該還沒開遠，只要今晚抓到他人贓俱獲，林小姐是不是被脅迫司法自然會查清楚。" },
        { bg: "reflection.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_04.mp3", ms: 4800,
          text: "天啊！真的是阿強！他拿著綁紅繩的備用鑰匙溜進倉庫開了保險箱……糟了，我剛才慌張把手機忘在櫃檯，阿強剛傳來卸貨車位的訊息，店長快幫我解鎖看他停在哪！" },
      ],
    },

    afterPuzzle3: {
      actLabel: "第三幕｜巷口電線桿下攔截",
      nextView: "view-barcode",
      lines: [
        { bg: "truck.jpg", speaker: "司機 阿強", role: "738 號物流司機", audio: "v_aq_01.mp3", ms: 4500,
          text: "喂！店長你大半夜淋雨跑來巷口攔我幹嘛？我只是照表收退貨箱，雨這麼大我趕著跑下一家店耶！" },
        { bg: "truck.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_v5_06.mp3", ms: 4800,
          text: "阿強，別再演了！林小姐剛已經全招了，連你兩點十三分傳給小宇說『貨塞進別店編碼退貨箱』的訊息我都截圖存證了！" },
        { bg: "truck.jpg", speaker: "司機 阿強", role: "738 號物流司機", audio: "v_aq_02_v4.mp3", ms: 4600,
          text: "什麼營收袋？少血口噴人了！車尾這幾個箱子都是照公司條碼封好的，有本事你自己查清楚，亂割壞貨可是要賠錢的！" },
        { bg: "truck.jpg", speaker: "司機 阿強", role: "738 號物流司機", audio: "v_aq_v5_01.mp3", ms: 4600,
          text: "我跟你講，車上四個退貨箱全都長一樣，你割錯一箱搞壞鮮食冷鏈，明天我就直接申訴到你們總部讓你賠到脫褲！" },
      ],
    },

    afterConfront2: {
      actLabel: "終幕｜人贓俱獲與最終處置",
      nextView: "view-choice",
      lines: [
        { bg: "cashbag.jpg", speaker: "大夜店長（你）", role: "松江三店店長", audio: "v_you_cashbag.mp3", ms: 4600,
          text: "阿強，睜大眼睛看清楚！舊條碼底下藏的透明封口袋，裡面裝的就是松江三店 NT$ 84,200 的藍色營收袋！" },
        { bg: "cashbag.jpg", speaker: "司機 阿強", role: "738 號物流司機", audio: "v_aq_03.mp3", ms: 4600,
          text: "可惡……我本來以為貼張舊條碼混進退貨箱就神不知鬼不覺，誰知道你們連發票碎片跟冷藏櫃反光都查得到……" },
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_04.mp3", ms: 4600,
          text: "漂亮，店長！不到半小時就把營收袋完好無缺追回來了，警方五分鐘內就會到巷口把阿強帶回偵辦。" },
        { bg: "counter.jpg", speaker: "督導 林副理", role: "區域督導", audio: "v_sup_05_v4.mp3", ms: 4600,
          text: "至於小宇——他雖然沒拿錢，但私借備用鑰匙又撕掉發票隱瞞。加上被脅迫把風的林小姐，你要怎麼處置，由你做最後決定。" },
        { bg: "xiaoyu.jpg", speaker: "小宇", role: "大夜工讀生", audio: "v_xy_v5_03.mp3", ms: 4600,
          text: "店長……這次是我太天真害整間店差點出大事，不管你要記大過還是開除我，我都沒話說，真的很對不起。" },
      ],
    },
  };

  /* ==================== 5. 畫面切換與故事播放 ==================== */
  const 所有畫面 = Array.from(document.querySelectorAll(".view"));

  function 切換畫面(目標Id) {
    停止目前語音();
    所有畫面.forEach((el) => el.classList.toggle("is-active", el.id === 目標Id));
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (目標Id === "view-puzzle1") 初始化發票拼圖();
    if (目標Id === "view-puzzle2a") 初始化配電箱();
    if (目標Id === "view-puzzle2b") requestAnimationFrame(() => 初始化擦霧勘驗());
    if (目標Id === "view-confront1") 初始化對質1();
    if (目標Id === "view-puzzle3") 初始化九宮格();
    if (目標Id === "view-barcode") 初始化條碼秤重();
    if (目標Id === "view-confront2") 初始化對質2();
  }

  function 進入劇情段落(鍵) {
    const p = 劇情腳本[鍵];
    if (!p) return;
    if (p.onEnter) p.onEnter();
    狀態.目前段落鍵 = 鍵;
    狀態.目前台詞索引 = 0;
    切換畫面("view-story");
    演出目前台詞();
  }

  function 排程下一句(延遲) {
    const 鎖 = 演出序號;
    if (自動計時器 !== null) clearTimeout(自動計時器);
    自動計時器 = setTimeout(() => {
      if (鎖 !== 演出序號) return;
      前進下一句();
    }, 延遲);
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
    $("story-bg").src = 台詞.bg;
    $("story-act-label").textContent = 段落.actLabel;
    $("story-progress").textContent = `${狀態.目前台詞索引 + 1} / ${段落.lines.length}`;
    $("story-speaker").textContent = 台詞.speaker;
    $("story-role").textContent = 台詞.role;
    $("story-text").textContent = 台詞.text;
    $("btn-story-prev").disabled = 狀態.目前台詞索引 === 0;
    const 是末句 = 狀態.目前台詞索引 === 段落.lines.length - 1;
    $("btn-story-next").textContent = 是末句 ? "進入搜查 →" : "下一句 →";

    const 動態毫秒 = Math.max(台詞.ms || 4400, 3800 + 台詞.text.length * 190);
    const wave = $("story-audio-wave");

    if (!台詞.audio || 靜音中) {
      wave.classList.add("is-hidden");
      if (自動順播) 排程下一句(動態毫秒);
      return;
    }

    wave.classList.remove("is-hidden");
    語音機.src = `${台詞.audio}?v=22`;
    語音機.onended = () => {
      if (本次序號 !== 演出序號) return;
      wave.classList.add("is-hidden");
      if (自動順播) 排程下一句(420);
    };
    語音機.onerror = () => {
      if (本次序號 !== 演出序號) return;
      wave.classList.add("is-hidden");
      if (自動順播) 排程下一句(動態毫秒);
    };
    const pr = 語音機.play();
    if (pr && typeof pr.catch === "function") {
      pr.catch(() => {
        if (本次序號 !== 演出序號) return;
        wave.classList.add("is-hidden");
        if (自動順播) 排程下一句(動態毫秒);
      });
    }
  }

  function 前進下一句() {
    const 段落 = 劇情腳本[狀態.目前段落鍵];
    if (!段落) return;
    if (狀態.目前台詞索引 + 1 < 段落.lines.length) {
      狀態.目前台詞索引 += 1;
      演出目前台詞();
    } else {
      切換畫面(段落.nextView);
    }
  }

  function 返回上一句() {
    if (狀態.目前台詞索引 > 0) {
      狀態.目前台詞索引 -= 1;
      演出目前台詞();
    }
  }

  /* ==================== 6. 機關 1：9 片發票拼圖＋2 處異常指認 ==================== */
  const 發票9片 = [
    { id: 0, title: "松江三店 SJ03", sub: "電子發票證明聯", anomaly: false },
    { id: 1, title: "2026-12-25", sub: "機台 POS-02", anomaly: false },
    { id: 2, title: "序號 #0418→#0420", sub: "⚠ 中間缺 #0419", anomaly: true, tag: "缺號 #0419（40 秒作廢黑洞）" },
    { id: 3, title: "時間 01:58:40", sub: "現金／無會員", anomaly: true, tag: "01:58:40 現金無會員交易" },
    { id: 4, title: "透明封口袋 ×1", sub: "防水拉鍊袋", anomaly: false },
    { id: 5, title: "合計 NT$ 15", sub: "實收 15 找零 0", anomaly: false },
    { id: 6, title: "收銀員：SJ-065", sub: "大夜班 小宇", anomaly: false },
    { id: 7, title: "隨機碼 7389", sub: "發票條碼完整", anomaly: false },
    { id: 8, title: "謝謝光臨", sub: "松江三店保留聯", anomaly: false },
  ];

  let p1Order = [];
  let p1Selected = null;
  let p1Phase = "swap"; // swap -> inspect -> done
  let p1FoundAnomalies = new Set();
  const 重設P1提示 = 綁定三段提示("p1-hint-btn", "p1-hint-box", [
    "第 1 列是抬頭／日期／序號；第 2 列是時間／品名／金額；第 3 列是收銀員／隨機碼／謝謝光臨。",
    "拼完 9 片後還沒結束！請找出代表「有人故意拖延時間」以及「極度可疑時間點」的那兩片點擊。",
    "兩處異常分別在：第 1 列最右（序號 #0418→#0420）與第 2 列最左（時間 01:58:40）。",
  ]);

  function 初始化發票拼圖() {
    重設P1提示();
    p1Order = [3, 0, 7, 2, 8, 1, 6, 4, 5];
    p1Selected = null;
    p1Phase = "swap";
    p1FoundAnomalies = new Set();
    $("p1-success-box").classList.add("is-hidden");
    $("p1-guide-text").textContent = "▲ 步驟 1：還原 3×3 發票順序（點兩片交換）";
    $("p1-feedback").textContent = "步驟 1／2：點擊任兩片碎片交換位置，還原完整 9 片發票。";
    $("p1-feedback").className = "feedback-banner";
    繪製發票拼圖();
  }

  function 繪製發票拼圖() {
    const grid = $("p1-grid");
    grid.innerHTML = "";
    let okCount = 0;
    p1Order.forEach((pieceId, idx) => {
      const p = 發票9片[pieceId];
      const isHome = pieceId === idx;
      if (isHome) okCount += 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "receipt-piece";
      if (p1Phase === "swap") {
        if (isHome) btn.classList.add("is-correct");
        if (p1Selected === idx) btn.classList.add("is-selected");
      } else {
        btn.classList.add("is-inspect-mode");
        if (p1FoundAnomalies.has(pieceId)) btn.classList.add("is-anomaly-found");
      }
      btn.innerHTML = `<span class="piece-title">${p.title}</span><span class="piece-sub">${p.sub}</span>`;
      btn.onclick = () => 點擊發票碎片(idx, pieceId);
      grid.appendChild(btn);
    });

    if (p1Phase === "swap") {
      $("p1-counter").textContent = `已歸位 ${okCount} / 9 片`;
      if (okCount === 9) {
        播放音效("ding");
        p1Phase = "inspect";
        $("p1-guide-text").textContent = "🔍 步驟 2：請點擊發票上「2 處異常破綻」";
        $("p1-counter").textContent = "已指認異常 0 / 2 處";
        $("p1-feedback").textContent = "✅ 拼圖還原！現在請親自點出這張發票最可疑的 2 處破綻（缺號與時間）。";
        $("p1-feedback").className = "feedback-banner is-ok";
        繪製發票拼圖();
      }
    } else if (p1Phase === "inspect") {
      $("p1-counter").textContent = `已指認異常 ${p1FoundAnomalies.size} / 2 處`;
    }
  }

  function 點擊發票碎片(idx, pieceId) {
    if (p1Phase === "done") return;
    if (p1Phase === "swap") {
      playingClick();
      if (p1Selected === null) {
        p1Selected = idx;
      } else if (p1Selected === idx) {
        p1Selected = null;
      } else {
        const tmp = p1Order[p1Selected];
        p1Order[p1Selected] = p1Order[idx];
        p1Order[idx] = tmp;
        p1Selected = null;
      }
      繪製發票拼圖();
      return;
    }

    // 步驟 2：異常指認
    const p = 發票9片[pieceId];
    if (p.anomaly) {
      if (!p1FoundAnomalies.has(pieceId)) {
        播放音效("ding");
        p1FoundAnomalies.add(pieceId);
        $("p1-feedback").textContent = `🎯 抓到破綻：${p.tag}！`;
        $("p1-feedback").className = "feedback-banner is-ok";
      }
      繪製發票拼圖();
      if (p1FoundAnomalies.size === 2) {
        p1Phase = "done";
        狀態.已過關機關.add("p1");
        新增線索("receipt_gap");
        $("p1-success-box").classList.remove("is-hidden");
      }
    } else {
      播放音效("error");
      狀態.錯誤次數 += 1;
      更新筆記本介面();
      $("p1-feedback").textContent = "❌ 這一格是正常資訊。再找找「序號跳號」或「可疑交易時間」！";
      $("p1-feedback").className = "feedback-banner is-error";
    }
  }

  /* ==================== 7. 機關 2A：6 閘配電箱邏輯（目標 85A） ==================== */
  const 重設P2A提示 = 綁定三段提示("p2a-hint-btn", "p2a-hint-box", [
    "先鎖定 3 個必開開關：#2 主壓縮冰櫃(30A) + #3 監視主機(20A) + #4 緊急備援(25A) = 75A。",
    "75A 還差 10A 才能剛好達到 85A，且 #1 照明與 #6 咖啡機嚴禁開啟。",
    "唯一正解：開啟 #2(30A) + #3(20A) + #4(25A) + #5 倉庫感應燈(10A) = 85A。",
  ]);

  function 初始化配電箱() {
    重設P2A提示();
    document.querySelectorAll("#p2a-breakers .switch-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", "false");
      btn.classList.remove("is-on");
      btn.querySelector(".sw-state").textContent = "OFF";
    });
    $("p2a-success-box").classList.add("is-hidden");
    $("p2a-feedback").textContent = "請依 4 條安全須知推算唯一合法的 85A 組合。";
    $("p2a-feedback").className = "feedback-banner";
    更新電流表();
  }

  function 取得開啟開關() {
    const ids = [];
    let amps = 0;
    document.querySelectorAll("#p2a-breakers .switch-btn").forEach((btn) => {
      if (btn.getAttribute("aria-pressed") === "true") {
        ids.push(Number(btn.dataset.id));
        amps += Number(btn.dataset.amp);
      }
    });
    return { ids, amps };
  }

  function 更新電流表() {
    const { amps } = 取得開啟開關();
    $("p2a-amp-value").textContent = `${amps} A / 85 A`;
    const pct = Math.min(100, Math.round((amps / 85) * 100));
    const bar = $("p2a-amp-bar");
    bar.style.width = `${pct}%`;
    bar.classList.toggle("is-over", amps > 85);
    bar.classList.toggle("is-exact", amps === 85);
  }

  function 測試送電() {
    const { ids, amps } = 取得開啟開關();
    const has = (id) => ids.includes(id);
    if (has(1) || has(6)) {
      播放音效("error");
      狀態.錯誤次數 += 1;
      更新筆記本介面();
      $("p2a-feedback").textContent = "⚡ 跳電警告！備援模式嚴禁開啟「#1 冷藏照明」或「#6 高功率咖啡機」。";
      $("p2a-feedback").className = "feedback-banner is-error";
      return;
    }
    if (!has(2) || !has(3) || !has(4)) {
      播放音效("error");
      狀態.錯誤次數 += 1;
      更新筆記本介面();
      $("p2a-feedback").textContent = "⚠️ 條件未達！#2 主壓縮冰櫃、#3 監視主機、#4 緊急備援三者缺一不可。";
      $("p2a-feedback").className = "feedback-banner is-error";
      return;
    }
    if (amps !== 85) {
      播放音效("error");
      狀態.錯誤次數 += 1;
      更新筆記本介面();
      $("p2a-feedback").textContent = `⚠️ 目前總電流 ${amps}A，必須剛好等於 85A 才能合閘！`;
      $("p2a-feedback").className = "feedback-banner is-error";
      return;
    }
    播放音效("ding");
    狀態.已過關機關.add("p2a");
    新增線索("manual_pull");
    $("p2a-feedback").textContent = "🟢 合閘復電成功！系統日誌竟顯示 01:56:50 為「手動拉閘」！";
    $("p2a-feedback").className = "feedback-banner is-ok";
    $("p2a-success-box").classList.remove("is-hidden");
  }

  /* ==================== 8. 機關 2B：擦水霧＋3 處反光勘驗 ==================== */
  let fogDone = false;
  let fogDrawing = false;
  let fogCleared = new Set();
  let p2bSpotsFound = new Set();
  const 反光線索說明 = {
    key: { label: "🔴 紅繩備用鑰匙（阿強）", msg: "拍到 738 號司機阿強手握綁紅繩的倉庫備用鑰匙！" },
    shoe: { label: "👠 倉庫門縫米色高跟鞋", msg: "門縫旁站著一雙米色高跟鞋把風——跟常客林小姐腳上的一模一樣！" },
    clock: { label: "🕒 牆上掛鐘 01:57", msg: "掛鐘指向 01:57，正好是拉下總閘後不到 15 秒！" },
  };

  function 初始化擦霧勘驗() {
    fogDone = false;
    fogDrawing = false;
    fogCleared = new Set();
    p2bSpotsFound = new Set();
    $("p2b-hotspots").classList.add("is-hidden");
    $("p2b-found-list").innerHTML = "";
    $("p2b-success-box").classList.add("is-hidden");
    $("p2b-progress").textContent = "已擦除 0%（需達 45%）";
    $("p2b-feedback").textContent = "步驟 1／2：在上方監視畫面來回滑動手指，擦開玻璃水霧。";
    $("p2b-feedback").className = "feedback-banner";
    document.querySelectorAll("#p2b-hotspots .hotspot-pin").forEach((b) => {
      b.classList.remove("is-found");
      b.disabled = false;
    });

    const canvas = $("p2b-canvas");
    const stage = $("p2b-stage");
    const rect = stage.getBoundingClientRect();
    canvas.width = Math.max(300, Math.round(rect.width));
    canvas.height = Math.max(200, Math.round(rect.height));
    const ctx = canvas.getContext("2d");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(210, 224, 240, 0.92)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    for (let i = 0; i < 45; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, 14 + Math.random() * 28, 0, Math.PI * 2);
      ctx.fill();
    }
    canvas.style.pointerEvents = "auto";
  }

  function 擦拭畫布(clientX, clientY) {
    if (fogDone) return;
    const canvas = $("p2b-canvas");
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext("2d");
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.fill();

    const gx = Math.floor((x / canvas.width) * 10);
    const gy = Math.floor((y / canvas.height) * 10);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const nx = gx + dx, ny = gy + dy;
        if (nx >= 0 && nx < 10 && ny >= 0 && ny < 10) fogCleared.add(`${nx},${ny}`);
      }
    }
    const pct = Math.min(100, fogCleared.size);
    $("p2b-progress").textContent = `已擦除 ${pct}%（需達 45%）`;
    if (pct >= 45) 完成擦霧進入勘驗();
  }

  function 完成擦霧進入勘驗() {
    if (fogDone) return;
    fogDone = true;
    播放音效("ding");
    const canvas = $("p2b-canvas");
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.pointerEvents = "none";
    $("p2b-progress").textContent = "水霧已清！請點選 3 處破綻";
    $("p2b-hotspots").classList.remove("is-hidden");
    $("p2b-feedback").textContent = "步驟 2／2：水霧已清除！請逐一點擊畫面中的 3 個放大鏡標記勘驗細節。";
    $("p2b-feedback").className = "feedback-banner is-ok";
  }

  /* ==================== 9. 證物對質通用引擎（對質 1 & 對質 2） ==================== */
  const 對質1題庫 = [
    {
      quote: "「店長你別亂懷疑我！我從頭到尾都只站在櫃檯前面買咖啡，根本連倉庫門口都沒走過去過！」",
      options: [
        { id: "a", text: "📄 出示《01:58:40 透明封口袋發票》", ok: false, wrong: "林小姐冷笑：「那是小宇自己買的發票，憑什麼說我走去倉庫過？」" },
        { id: "b", text: "👠 出示《01:57 倉庫門縫米色高跟鞋反光》", ok: true, right: "💥 正中要害！01:57 倉庫門口拍到一模一樣的米色高跟鞋，她臉色瞬間慘白！" },
        { id: "c", text: "📋 出示《大夜班小宇值班表 SJ-065》", ok: false, wrong: "林小姐聳肩：「小宇的值班表跟我站在哪裡有什麼關係？」" },
      ],
    },
    {
      quote: "「好、就算我走去冷藏區看飲料，01:57 也是外面打雷跳電害監視器黑掉的，跟我一點關係都沒有！」",
      options: [
        { id: "a", text: "⚡ 出示《配電箱 01:56:50 MANUAL_PULL 手動拉閘日誌》", ok: true, right: "💥 絕殺！系統日誌證實是人為手動拉下總閘，剛好比反光早 12 秒，林小姐徹底崩潰！" },
        { id: "b", text: "🔴 出示《阿強拿紅繩備用鑰匙反光》", ok: false, wrong: "林小姐硬拗：「那是阿強進倉庫，又不能證明電是我關的！」" },
        { id: "c", text: "📄 出示《POS 缺號 #0419 紀錄》", ok: false, wrong: "林小姐反駁：「收銀機卡紙跟外面打雷跳電是兩回事吧？」" },
      ],
    },
  ];

  const 對質2題庫 = [
    {
      quote: "「店長你少冤枉好人！這袋子一定是工讀生小宇自己偷的，趁我沒注意偷塞進我退貨箱想嫁禍給我！」",
      options: [
        { id: "a", text: "📋 出示《本店代碼 SJ03 標準值班表》", ok: false, wrong: "阿強冷哼：「那只是你們店裡的值班表，能證明不是小宇塞的嗎？」" },
        { id: "b", text: "🔴 出示《01:57 紅繩鑰匙反光＋林小姐坦白受脅迫把風》", ok: true, right: "💥 漂亮反擊！反光清楚拍到是你本人進倉庫，連幫你拉閘把風的林小姐都全招了！" },
        { id: "c", text: "📦 出示《貨箱 A 與貨箱 B 秤重單》", ok: false, wrong: "阿強嘲笑：「正常貨箱重幾公斤關我屁事？」" },
      ],
    },
    {
      quote: "「就算我進過倉庫拿退貨箱，我怎麼知道哪一箱有問題？條碼都是系統自動印的，我根本沒動過手腳！」",
      options: [
        { id: "a", text: "💬 出示《小宇手機 02:13 訊息＋貨箱 C 偽造 SJ08 貼紙》", ok: true, right: "💥 終極絕殺！你親手傳訊說『塞進貼好別店編碼的退貨箱』，貨箱 C 正是別店 SJ08 還超重 1.4 公斤！" },
        { id: "b", text: "⚡ 出示《01:56:50 配電箱手動拉閘日誌》", ok: false, wrong: "阿強嘴硬：「那是店裡拉電，跟車尾這張條碼貼紙有什麼關係？」" },
        { id: "c", text: "📄 出示《15 元透明封口袋發票》", ok: false, wrong: "阿強狡辯：「封口袋是裝單據用的，又不是我印的條碼！」" },
      ],
    },
  ];

  const 重設C1提示 = 綁定三段提示("c1-hint-btn", "c1-hint-box", [
    "先看清楚林小姐這句話在否認什麼：第 1 題否認「去過倉庫」，第 2 題否認「人為關電」。",
    "點右上角「📓 筆記本」核對第二幕剛收錄的兩項證物。",
    "第 1 題選《米色高跟鞋反光》；第 2 題選《MANUAL_PULL 手動拉閘日誌》。",
  ]);
  const 重設C2提示 = 綁定三段提示("c2-hint-btn", "c2-hint-box", [
    "第 1 題阿強推說沒進倉庫；第 2 題阿強推說不知道哪箱動過條碼。",
    "翻開「📓 筆記本」找能證明「阿強本人進倉庫」與「阿強自白改貼別店編碼」的證據。",
    "第 1 題選《紅繩鑰匙反光＋林小姐坦白》；第 2 題選《02:13 訊息＋偽造 SJ08 貼紙》。",
  ]);

  function 執行對質畫面(prefix, questions, resetHint, onPass) {
    resetHint();
    let idx = 0;
    $(`${prefix}-success-box`).classList.add("is-hidden");

    function 渲染一題() {
      const q = questions[idx];
      $(`${prefix}-round-chip`).textContent = `對質進度 ${idx + 1} / ${questions.length}`;
      $(`${prefix}-quote`).textContent = q.quote;
      $(`${prefix}-feedback`).textContent = "請選出能直接打臉上述謊言的證物！";
      $(`${prefix}-feedback`).className = "feedback-banner";
      const wrap = $(`${prefix}-options`);
      wrap.innerHTML = "";
      q.options.forEach((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "evidence-btn";
        b.textContent = opt.text;
        b.onclick = () => {
          if (opt.ok) {
            播放音效("ding");
            b.classList.add("is-correct");
            wrap.querySelectorAll("button").forEach((x) => { x.disabled = true; });
            $(`${prefix}-feedback`).textContent = opt.right;
            $(`${prefix}-feedback`).className = "feedback-banner is-ok";
            setTimeout(() => {
              if (idx + 1 < questions.length) {
                idx += 1;
                渲染一題();
              } else {
                onPass();
                $(`${prefix}-success-box`).classList.remove("is-hidden");
              }
            }, 950);
          } else {
            播放音效("error");
            狀態.錯誤次數 += 1;
            更新筆記本介面();
            b.classList.add("is-wrong");
            $(`${prefix}-feedback`).textContent = `❌ ${opt.wrong}`;
            $(`${prefix}-feedback`).className = "feedback-banner is-error";
          }
        };
        wrap.appendChild(b);
      });
    }
    渲染一題();
  }

  function 初始化對質1() {
    執行對質畫面("c1", 對質1題庫, 重設C1提示, () => {
      狀態.已過關機關.add("c1");
    });
  }

  function 初始化對質2() {
    執行對質畫面("c2", 對質2題庫, 重設C2提示, () => {
      狀態.已過關機關.add("c2");
    });
  }

  /* ==================== 10. 機關 3A：跨筆記本推導九宮格（正解 1-2-3-6-5） ==================== */
  const 正解九宮格 = [1, 2, 3, 6, 5];
  let p3Seq = [];
  let p3Dragging = false;
  let p3Unlocked = false;
  const 重設P3提示 = 綁定三段提示("p3-hint-btn", "p3-hint-box", [
    "點「📓 翻看值班表」查看第一筆線索，裡面寫著小宇的員工編號。",
    "小宇員工編號是 SJ-065，所以後兩碼依序是 6 和 5。",
    "完整 5 點路徑：從 1 橫拉到 3，再接 6、最後到 5（1 → 2 → 3 → 6 → 5）。",
  ]);

  function 初始化九宮格() {
    重設P3提示();
    p3Seq = [];
    p3Dragging = false;
    p3Unlocked = false;
    $("p3-success-box").classList.add("is-hidden");
    $("p3-feedback").textContent = "先翻「📓 筆記本」查出小宇員工號後兩碼，再從 1 連線 5 個圓點解鎖。";
    $("p3-feedback").className = "feedback-banner";
    重繪九宮格();
  }

  function 加入九宮格節點(n) {
    if (p3Unlocked || p3Seq.includes(n)) return;
    playingClick();
    p3Seq.push(n);
    重繪九宮格();
    if (p3Seq.length === 5) 驗證九宮格();
  }

  function 驗證九宮格() {
    const ok = p3Seq.length === 正解九宮格.length && p3Seq.every((v, i) => v === 正解九宮格[i]);
    if (ok) {
      p3Unlocked = true;
      播放音效("ding");
      狀態.已過關機關.add("p3");
      新增線索("line_msg");
      $("p3-feedback").textContent = "🔓 解鎖成功（1 → 2 → 3 → 6 → 5）！成功攔截阿強 02:13 訊息！";
      $("p3-feedback").className = "feedback-banner is-ok";
      $("p3-success-box").classList.remove("is-hidden");
    } else {
      播放音效("error");
      狀態.錯誤次數 += 1;
      更新筆記本介面();
      $("p3-feedback").textContent = `❌ 路徑 ${p3Seq.join(" → ")} 錯誤！請核對筆記本中的員工編號後兩碼，已自動清空重畫。`;
      $("p3-feedback").className = "feedback-banner is-error";
      setTimeout(() => {
        if (!p3Unlocked) {
          p3Seq = [];
          重繪九宮格();
        }
      }, 650);
    }
  }

  function 重繪九宮格() {
    $("p3-seq-display").textContent = p3Seq.length ? `目前路徑：${p3Seq.join(" → ")}` : "目前路徑：尚未連線";
    document.querySelectorAll("#p3-grid .pattern-dot").forEach((dot) => {
      const n = Number(dot.dataset.node);
      dot.classList.toggle("is-active", p3Seq.includes(n));
    });
    const svg = $("p3-svg");
    if (p3Seq.length < 2) {
      svg.innerHTML = "";
      return;
    }
    const pos = (n) => {
      const col = (n - 1) % 3;
      const row = Math.floor((n - 1) / 3);
      return { x: 50 + col * 100, y: 50 + row * 100 };
    };
    const pts = p3Seq.map((n) => {
      const p = pos(n);
      return `${p.x},${p.y}`;
    }).join(" ");
    svg.innerHTML = `<polyline points="${pts}" fill="none" stroke="#f5b938" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />`;
  }

  /* ==================== 11. 機關 3B：巷口 4 箱重量＋店號編碼雙重比對 ==================== */
  let bcDone = false;
  const 重設BC提示 = 綁定三段提示("bc-hint-btn", "bc-hint-box", [
    "松江三店的正確代碼是 SJ03，標準退貨箱重應落在 4.0～5.5 kg 之間。",
    "阿強傳訊說把貨塞進「貼好別店編碼的退貨箱」，且多了藍色營收袋會重約 1.4 kg。",
    "貨箱 C 代碼是別店 SJ08 且重量 6.9 kg（超標 1.4 kg），割開貨箱 C！",
  ]);

  function 初始化條碼秤重() {
    重設BC提示();
    bcDone = false;
    $("bc-success-box").classList.add("is-hidden");
    $("bc-feedback").textContent = "核對每一箱的「店號代碼（SJ03）」與「實測秤重」，挑出唯一藏有營收袋的異常貨箱！";
    $("bc-feedback").className = "feedback-banner";
    document.querySelectorAll("#bc-grid .box-card").forEach((c) => {
      c.classList.remove("is-wrong", "is-correct");
      c.disabled = false;
    });
  }

  /* ==================== 12. 三結局與結案 PNG 圖卡 ==================== */
  const 結局資料 = {
    strict: {
      badge: "結局 A · 制度與原則",
      name: "鐵面大夜店長",
      summary: "你堅持公司紀律：阿強、林小姐與小宇全數依法移送，總部嘉獎你的果斷，松江三店此後零內鬼。",
    },
    warm: {
      badge: "結局 B · 寬容與自新",
      name: "護短的深夜店長",
      summary: "主謀阿強與把風的林小姐移送法辦；你替未分贓的小宇作保改記大過留用，他從此成了你最可靠的副手。",
    },
    truth: {
      badge: "結局 C · 真相全揭露（v4 完美結局）",
      name: "徹查幕後的深夜神探",
      summary: "你不只追回 NT$ 84,200，更將阿強脅迫常客抵債的地下放款線索一併移交檢警，替林小姐爭取脅迫減刑，也讓小宇戴罪立功！",
    },
  };

  function 進入結局(鍵) {
    狀態.最後結局鍵 = 鍵;
    const d = 結局資料[鍵] || 結局資料.truth;
    const sec = Math.max(1, Math.round((Date.now() - 狀態.開始時間) / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = String(sec % 60).padStart(2, "0");
    const rank = 計算偵探評級();

    $("ending-badge").textContent = d.badge;
    $("ending-title").textContent = `🏆 ${d.name}`;
    $("ending-summary").textContent = d.summary;
    $("stat-rank").textContent = `${rank} 級`;
    $("stat-ending-name").textContent = d.name;
    $("stat-time").textContent = `${mm}:${ss}`;
    切換畫面("view-ending");
    繪製結案圖卡(d, `${mm}:${ss}`, rank);
  }

  function 繪製結案圖卡(d, timeStr, rank) {
    const cv = $("ending-canvas");
    const ctx = cv.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, 1200);
    grad.addColorStop(0, "#0b1220");
    grad.addColorStop(1, "#182436");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 900, 1200);

    ctx.strokeStyle = "#f5b938";
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, 828, 1128);

    ctx.fillStyle = "#f5b938";
    ctx.font = "bold 32px sans-serif";
    ctx.fillText("CASE 02 · v4 深度推理結案認證", 76, 120);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 56px sans-serif";
    ctx.fillText("午夜超商失蹤案", 76, 210);
    ctx.font = "bold 38px sans-serif";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(`達成結局：${d.name}`, 76, 285);

    ctx.fillStyle = "#f5b938";
    ctx.font = "bold 120px sans-serif";
    ctx.fillText(`評級 ${rank}`, 76, 445);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "30px sans-serif";
    ctx.fillText(`辦案用時：${timeStr}　｜　收錄證物：${狀態.已收錄線索.size} / 8`, 76, 520);
    ctx.fillText(`失誤次數：${狀態.錯誤次數} 次　｜　使用提示：${狀態.提示次數} 次`, 76, 570);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "28px sans-serif";
    const lines = [];
    let buf = "";
    for (const ch of d.summary) {
      buf += ch;
      if (buf.length >= 24) { lines.push(buf); buf = ""; }
    }
    if (buf) lines.push(buf);
    lines.forEach((ln, i) => ctx.fillText(ln, 76, 680 + i * 48));

    ctx.fillStyle = "#94a3b8";
    ctx.font = "24px sans-serif";
    ctx.fillText("《台灣深夜職場懸疑三部曲》松江三店大夜班特案組", 76, 1110);
  }

  /* ==================== 13. 事件綁定與選關器 ==================== */
  function 依跳關補齊線索(jump) {
    const order = [
      ["puzzle1", ["roster"]],
      ["puzzle2a", ["roster", "receipt_gap"]],
      ["puzzle2b", ["roster", "receipt_gap", "manual_pull"]],
      ["confront1", ["roster", "receipt_gap", "manual_pull", "red_key", "beige_heel"]],
      ["puzzle3", ["roster", "receipt_gap", "manual_pull", "red_key", "beige_heel", "lin_confess"]],
      ["barcode", ["roster", "receipt_gap", "manual_pull", "red_key", "beige_heel", "lin_confess", "line_msg"]],
      ["confront2", ["roster", "receipt_gap", "manual_pull", "red_key", "beige_heel", "lin_confess", "line_msg", "fake_box"]],
      ["choice", ["roster", "receipt_gap", "manual_pull", "red_key", "beige_heel", "lin_confess", "line_msg", "fake_box"]],
    ];
    const hit = order.find(([k]) => k === jump);
    if (hit) hit[1].forEach((c) => 新增線索(c));
  }

  $("btn-start-game").onclick = () => {
    playingClick();
    狀態.開始時間 = Date.now();
    狀態.已收錄線索.clear();
    狀態.錯誤次數 = 0;
    狀態.提示次數 = 0;
    更新筆記本介面();
    進入劇情段落("intro");
  };

  $("btn-home").onclick = () => { playingClick(); 切換畫面("view-home"); };
  $("btn-notebook").onclick = () => { playingClick(); 更新筆記本介面(); $("notebook-overlay").classList.remove("is-hidden"); };
  $("btn-nb-close").onclick = () => { playingClick(); $("notebook-overlay").classList.add("is-hidden"); };
  $("notebook-overlay").onclick = (e) => { if (e.target.id === "notebook-overlay") $("notebook-overlay").classList.add("is-hidden"); };
  $("btn-p3-open-nb").onclick = () => { playingClick(); 更新筆記本介面(); $("notebook-overlay").classList.remove("is-hidden"); };

  $("btn-mute").onclick = () => {
    靜音中 = !靜音中;
    $("btn-mute").setAttribute("aria-pressed", String(靜音中));
    $("btn-mute").textContent = 靜音中 ? "🔇 關" : "🔊 開";
    if (靜音中) 停止目前語音();
  };

  $("btn-story-prev").onclick = () => { playingClick(); 返回上一句(); };
  $("btn-story-next").onclick = () => { playingClick(); 前進下一句(); };
  $("btn-story-auto").onclick = () => {
    自動順播 = !自動順播;
    $("btn-story-auto").setAttribute("aria-pressed", String(自動順播));
    $("btn-story-auto").classList.toggle("is-on", 自動順播);
    $("btn-story-auto").textContent = 自動順播 ? "▶ 自動：開" : "⏸ 自動：關";
  };

  document.querySelectorAll(".chapter-btn[data-jump]").forEach((btn) => {
    btn.onclick = () => {
      playingClick();
      const j = btn.dataset.jump;
      依跳關補齊線索(j);
      if (j === "intro") 進入劇情段落("intro");
      else 切換畫面(`view-${j}`);
    };
  });

  $("btn-p1-continue").onclick = () => { playingClick(); 進入劇情段落("afterPuzzle1"); };

  document.querySelectorAll("#p2a-breakers .switch-btn").forEach((btn) => {
    btn.onclick = () => {
      playingClick();
      const on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(on));
      btn.classList.toggle("is-on", on);
      btn.querySelector(".sw-state").textContent = on ? "ON" : "OFF";
      更新電流表();
    };
  });
  $("btn-p2a-power").onclick = 測試送電;
  $("btn-p2a-reset").onclick = () => { playingClick(); 初始化配電箱(); };
  $("btn-p2a-continue").onclick = () => { playingClick(); 切換畫面("view-puzzle2b"); };

  const fogCanvas = $("p2b-canvas");
  fogCanvas.addEventListener("pointerdown", (e) => { fogDrawing = true; fogCanvas.setPointerCapture(e.pointerId); 擦拭畫布(e.clientX, e.clientY); });
  fogCanvas.addEventListener("pointermove", (e) => { if (fogDrawing) 擦拭畫布(e.clientX, e.clientY); });
  fogCanvas.addEventListener("pointerup", () => { fogDrawing = false; });
  fogCanvas.addEventListener("pointercancel", () => { fogDrawing = false; });
  $("btn-p2b-cloth").onclick = () => { 完成擦霧進入勘驗(); };

  document.querySelectorAll("#p2b-hotspots .hotspot-pin").forEach((pin) => {
    pin.onclick = () => {
      const k = pin.dataset.spot;
      if (p2bSpotsFound.has(k)) return;
      播放音效("ding");
      p2bSpotsFound.add(k);
      pin.classList.add("is-found");
      pin.textContent = `✅ ${反光線索說明[k].label}`;
      $("p2b-feedback").textContent = 反光線索說明[k].msg;
      $("p2b-feedback").className = "feedback-banner is-ok";
      $("p2b-found-list").innerHTML = Array.from(p2bSpotsFound)
        .map((s) => `<span class="found-chip">✓ ${反光線索說明[s].label}</span>`)
        .join("");
      if (p2bSpotsFound.size === 3) {
        狀態.已過關機關.add("p2b");
        新增線索("red_key");
        新增線索("beige_heel");
        $("p2b-success-box").classList.remove("is-hidden");
      }
    };
  });
  $("btn-p2b-continue").onclick = () => { playingClick(); 切換畫面("view-confront1"); };
  $("btn-c1-continue").onclick = () => { playingClick(); 進入劇情段落("afterConfront1"); };

  const p3Grid = $("p3-grid");
  document.querySelectorAll("#p3-grid .pattern-dot").forEach((dot) => {
    dot.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      p3Dragging = true;
      加入九宮格節點(Number(dot.dataset.node));
    });
  });
  p3Grid.addEventListener("pointermove", (e) => {
    if (!p3Dragging || p3Unlocked) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const dot = el && el.closest ? el.closest(".pattern-dot") : null;
    if (dot) 加入九宮格節點(Number(dot.dataset.node));
  });
  window.addEventListener("pointerup", () => { p3Dragging = false; });
  $("btn-p3-clear").onclick = () => { playingClick(); p3Seq = []; 重繪九宮格(); };
  $("btn-p3-continue").onclick = () => { playingClick(); 進入劇情段落("afterPuzzle3"); };

  document.querySelectorAll("#bc-grid .box-card").forEach((card) => {
    card.onclick = () => {
      if (bcDone) return;
      const box = card.dataset.box;
      if (box === "C") {
        bcDone = true;
        播放音效("ding");
        card.classList.add("is-correct");
        狀態.已過關機關.add("barcode");
        新增線索("fake_box");
        $("bc-feedback").textContent = "💰 命中！貨箱 C 混貼別店 SJ08 編碼又超重 1.4 公斤，裡面正是藍色營收袋！";
        $("bc-feedback").className = "feedback-banner is-ok";
        $("bc-success-box").classList.remove("is-hidden");
      } else {
        播放音效("error");
        狀態.錯誤次數 += 1;
        更新筆記本介面();
        card.classList.add("is-wrong");
        $("bc-feedback").textContent = `❌ 貨箱 ${box} 代碼是正常 SJ03、重量也在 4.0～5.5 kg 內，阿強嗆你亂割要賠錢！再仔細比對！`;
        $("bc-feedback").className = "feedback-banner is-error";
      }
    };
  });
  $("btn-bc-continue").onclick = () => { playingClick(); 切換畫面("view-confront2"); };
  $("btn-c2-continue").onclick = () => { playingClick(); 進入劇情段落("afterConfront2"); };

  $("btn-end-strict").onclick = () => { playingClick(); 進入結局("strict"); };
  $("btn-end-warm").onclick = () => { playingClick(); 進入結局("warm"); };
  $("btn-end-truth").onclick = () => { playingClick(); 進入結局("truth"); };
  $("btn-other-ending").onclick = () => { playingClick(); 切換畫面("view-choice"); };
  $("btn-replay-home").onclick = () => { playingClick(); 切換畫面("view-home"); };
  $("btn-download-card").onclick = () => {
    const a = document.createElement("a");
    a.href = $("ending-canvas").toDataURL("image/png");
    a.download = `midnight-convenience-v4-${狀態.最後結局鍵}.png`;
    a.click();
  };

  更新筆記本介面();
})();
