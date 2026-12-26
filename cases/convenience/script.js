// 《午夜超商失蹤案：最後一張發票》v1 — 台灣深夜職場懸疑系列第二案（全三幕統一寫實電影完整版）
{
  const 找 = id => document.getElementById(id)
  const 框 = 找('panel'), 影像 = 找('feed'), 軸 = 找('seek'), 熱點區 = 找('hotspots')

  // ===== 6 張寫實電影鏡頭切換與 2.5D 視差 =====
  const 鏡頭表 = {
    counter: 找('bg-counter'),
    safe: 找('bg-safe'),
    xiaoyu: 找('bg-xiaoyu'),
    reflection: 找('bg-reflection'),
    truck: 找('bg-truck'),
    cashbag: 找('bg-cashbag')
  }
  let 目前鏡頭 = 'counter'
  function 切鏡頭(名, 推近 = false) {
    if (!鏡頭表[名]) 名 = 'counter'
    if (目前鏡頭 !== 名) {
      Object.entries(鏡頭表).forEach(([k, el]) => {
        el.classList.toggle('active', k === 名)
        if (k !== 名) el.classList.remove('zoom-in')
      })
      目前鏡頭 = 名
    }
    if (推近) {
      const el = 鏡頭表[名]
      el.classList.remove('zoom-in'); void el.offsetWidth; el.classList.add('zoom-in')
    }
  }
  window.addEventListener('pointermove', e => {
    const px = ((e.clientX / innerWidth) - 0.5) * -14
    const py = ((e.clientY / innerHeight) - 0.5) * -8
    document.documentElement.style.setProperty('--px', px.toFixed(1) + 'px')
    document.documentElement.style.setProperty('--py', py.toFixed(1) + 'px')
  })

  // ===== 音效與台灣國語語音引擎（含深夜窗外雨聲環境底噪＋超商自動門叮咚） =====
  let 音場 = null, 靜音 = false, 當前語音 = null, 雨聲增益 = null
  function 啟音() {
    if (!音場) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (Ctx) {
        音場 = new Ctx()
        // 柔和深夜窗外雨聲底噪（粉紅雜訊低通濾波）
        const len = 音場.sampleRate * 2
        const buf = 音場.createBuffer(1, len, 音場.sampleRate)
        const d = buf.getChannelData(0)
        let b0 = 0, b1 = 0, b2 = 0
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1
          b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048
          d[i] = (b0 + b1 + b2 + w * 0.015) * 0.14
        }
        const src = 音場.createBufferSource(); src.buffer = buf; src.loop = true
        const lp = 音場.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100
        雨聲增益 = 音場.createGain(); 雨聲增益.gain.value = 靜音 ? 0 : 0.16
        src.connect(lp); lp.connect(雨聲增益); 雨聲增益.connect(音場.destination); src.start()
      }
    }
    if (音場 && 音場.state === 'suspended') 音場.resume()
  }
  function 播音(種) {
    if (靜音 || !音場) return
    const now = 音場.currentTime
    const osc = 音場.createOscillator(), g = 音場.createGain()
    osc.connect(g); g.connect(音場.destination)
    if (種 === 'beep') { // 條碼掃描槍「嗶」聲
      osc.type = 'sine'; osc.frequency.setValueAtTime(2200, now)
      g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
      osc.start(now); osc.stop(now + 0.12)
    } else if (種 === 'error') { // 條碼異常雙響警報
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(420, now); osc.frequency.setValueAtTime(320, now + 0.12)
      g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28)
      osc.start(now); osc.stop(now + 0.30)
    } else if (種 === 'phone') {
      osc.type = 'triangle'; osc.frequency.setValueAtTime(860, now); osc.frequency.setValueAtTime(1040, now + 0.08)
      g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
      osc.start(now); osc.stop(now + 0.24)
    } else if (種 === 'chime') { // 超商自動門「叮咚」兩音
      osc.type = 'sine'; osc.frequency.setValueAtTime(880, now); osc.frequency.setValueAtTime(660, now + 0.16)
      g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42)
      osc.start(now); osc.stop(now + 0.44)
    } else if (種 === 'sting') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(135, now); osc.frequency.exponentialRampToValueAtTime(62, now + 0.7)
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.75)
      osc.start(now); osc.stop(now + 0.76)
    } else {
      osc.type = 'sine'; osc.frequency.setValueAtTime(680, now)
      g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06)
      osc.start(now); osc.stop(now + 0.07)
    }
  }
  const 語音機 = new Audio()
  語音機.preload = 'auto'
  語音機.volume = 0.96
  let 演出序號 = 0, 語音播畢回呼 = null, 當前開場狀態 = null
  語音機.onended = () => {
    const cb = 語音播畢回呼
    語音播畢回呼 = null
    if (typeof cb === 'function') cb('ended')
  }
  語音機.onerror = () => {
    const cb = 語音播畢回呼
    語音播畢回呼 = null
    if (typeof cb === 'function') cb('error')
  }
  function 念(檔, 播畢回呼 = null) {
    語音播畢回呼 = null
    try { 語音機.pause() } catch {}
    當前語音 = null
    if (!檔 || 靜音) return false
    語音播畢回呼 = 播畢回呼
    語音機.src = 檔 + '.mp3'
    當前語音 = 語音機
    const p = 語音機.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        const cb = 語音播畢回呼
        語音播畢回呼 = null
        if (typeof cb === 'function') cb('rejected')
      })
    }
    return true
  }
  找('mute').onclick = () => {
    靜音 = !靜音
    找('mute').textContent = 靜音 ? '🔇 靜音' : '🔊 有聲'
    if (雨聲增益 && 音場) 雨聲增益.gain.setTargetAtTime(靜音 ? 0 : 0.16, 音場.currentTime, 0.1)
    if (靜音) {
      念('')
      if (當前開場狀態 && 階段 === '開場') {
        const { 序號, 幕秒, 前進 } = 當前開場狀態
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(() => { if (序號 === 演出序號) 前進() }, Math.max(幕秒, 3) * 1000)
      }
    }
  }

  // ===== 遊戲狀態 =====
  let 階段 = '封面', 劇情索引 = 0, 劇情計時 = 0
  let 看過交班本 = false, 查過POS = false, 問過林小姐 = false, 照實呈報 = true
  let 秒 = 0, 放映 = false, 上幀時間 = 0
  const 反光圖 = new Image(); 反光圖.src = 'reflection.jpg'
  const 櫃檯圖 = new Image(); 櫃檯圖.src = 'counter.jpg'

  function 說(誰, 話) {
    找('who').textContent = 誰
    找('line').textContent = 話
    找('caption').hidden = !話
  }
  function 目標物() {
    if (階段 === '查本') return 'book'
    if (階段 === '查POS') return 'pos'
    if (階段 === '問林') return 'phone'
    if (階段 === '查反光') return 'cctv'
    return 'book'
  }
  function 任務字() {
    const 表 = {
      查本: '區督導剛來電催問營收袋。先點櫃檯上的「交班盤點本」確認封袋紀錄。',
      查POS: '02:00 交班本寫已封袋但保險箱全空！點「POS 收銀機」核對兩點前最後三筆發票。',
      問林: '01:58:40 有一筆反常的透明封口袋結帳。點「門市電話」聯繫熟客林小姐，或等小宇回店。',
      查反光: '小宇把紅繩鑰匙借給 738 號物流司機阿強！點上方「冷藏區監視器」抓 01:59:30 的玻璃反光。'
    }
    return 表[階段] || '點選櫃檯上的高亮標記繼續追查。'
  }
  function 按鈕字() {
    const 表 = { 查本: '翻交班本', 查POS: '查 POS 發票', 問林: '撥打門市電話', 查反光: '調冷藏區監視器' }
    return 表[階段] || '繼續調查'
  }
  function 更新探索列() {
    const 探索中 = ['查本', '查POS', '問林', '查反光'].includes(階段)
    找('foot').hidden = !探索中
    熱點區.hidden = !探索中
    找('next-line').hidden = 階段 !== '開場'
    找('skip').hidden = 階段 !== '開場'
    if (探索中) {
      找('hint').textContent = 任務字()
      找('act').textContent = 按鈕字()
      const 目標 = 目標物()
      熱點區.querySelectorAll('.hotspot').forEach(b => {
        b.classList.toggle('target', b.dataset.obj === 目標)
        b.classList.toggle('ringing', 階段 === '問林' && b.dataset.obj === 'phone')
      })
    }
  }
  function 改段(段, 時間, 地點) {
    clearTimeout(劇情計時); 演出序號++; 當前開場狀態 = null
    階段 = 段
    if (時間) 找('time').textContent = 時間
    if (地點) 找('loc').textContent = 地點
    更新探索列()
  }

  function 對話(來源, 標題, 內容, 選項, 靠左下 = true, 靠右下 = false) {
    for (const id of ['video', 'receipt']) 找(id).hidden = true
    框.classList.remove('wide', 'call', 'right')
    if (靠左下) 框.classList.add('call')
    if (靠右下) { 框.classList.add('call'); 框.classList.add('right') }
    找('source').textContent = 來源
    找('title').textContent = 標題
    找('detail').textContent = 內容
    找('actions').replaceChildren(...選項.map(([文字, 動作]) => {
      const 鍵 = document.createElement('button')
      鍵.type = 'button'
      鍵.textContent = 文字
      鍵.onclick = () => { 念(''); 框.close(); 動作?.() }
      return 鍵
    }))
    框.showModal()
    框.scrollTop = 0
  }

  // ===== 開場演出 =====
  const 開場腳本 = [
    { 鏡: 'counter', 誰: '門市電話　／　區督導阿哲', 話: '喂？松江三店嗎？我是阿哲。兩點過十分了，系統還沒看到你們的營收袋入庫通知，怎麼回事？', 秒: 11.5, 音: 'v_sup_01', 效: 'phone' },
    { 鏡: 'safe',    誰: '你　／　拉開櫃檯下保險箱', 話: '（不銹鋼投幣抽屜卡著一張白紙，裡面空空如也。旁邊還留著晚班小宇沒帶走的手機。）', 秒: 3.6, 推: true, 效: 'sting' },
    { 鏡: 'safe',    誰: '區督導阿哲　／　電話中', 話: '一萬八千五不見了？你先別急，小宇交班本上有簽已封袋對吧？立刻核對兩點前最後三筆發票跟門口監視器！', 秒: 11.2, 音: 'v_sup_02' },
    { 鏡: 'counter', 誰: '區督導阿哲　／　電話中', 話: '我現在開車過去。要是現金袋真的在門市裡掉的，總公司明天一早就會發稽核單下來。', 秒: 8.8, 音: 'v_sup_03' }
  ]
  function 播開場() {
    clearTimeout(劇情計時)
    const 本句 = ++演出序號
    if (劇情索引 >= 開場腳本.length) { 當前開場狀態 = null; 結束開場(); return }
    const 幕 = 開場腳本[劇情索引]
    切鏡頭(幕.鏡, !!幕.推)
    說(幕.誰, 幕.話)
    if (幕.效) 播音(幕.效)
    const 前進下一句 = () => {
      if (本句 !== 演出序號) return
      clearTimeout(劇情計時)
      當前開場狀態 = null
      劇情索引++
      播開場()
    }
    當前開場狀態 = { 序號: 本句, 幕秒: 幕.秒, 前進: 前進下一句 }
    if (幕.音 && !靜音) {
      念(幕.音, (狀態) => {
        if (本句 !== 演出序號) return
        clearTimeout(劇情計時)
        const 等毫秒 = 狀態 === 'ended' ? 450 : Math.max(幕.秒, 3) * 1000
        劇情計時 = setTimeout(前進下一句, 等毫秒)
      })
      劇情計時 = setTimeout(前進下一句, Math.max(幕.秒 + 15, 25) * 1000)
    } else {
      念('')
      劇情計時 = setTimeout(前進下一句, 幕.秒 * 1000)
    }
  }
  function 結束開場() { 演出序號++; 當前開場狀態 = null; clearTimeout(劇情計時); 念(''); 切鏡頭('counter'); 說('', ''); 改段('查本', '02:15', '大夜櫃檯') }

  // ===== 第一幕：交班本 → POS 最後三筆發票互動比對 → 聯繫林小姐與小宇歸隊 =====
  const 交班表 = [
    '【松江三店・晚班營收交班紀錄】',
    '營收袋編號：B-0419',
    '清點金額：NT$ 18,500（千元鈔 18 張＋五百元鈔 1 張）',
    '01:55　晚班簽核：陳宇軒（小宇）— 勾選「已封袋待投庫」',
    '02:00　大夜覆核：尚未入庫（投幣口卡紙、現金袋失蹤）'
  ].join('\n')

  const POS紀錄 = [
    '【POS-01 兩點前最後三筆交易明細】',
    '① 01:51:10｜大杯冰拿鐵 ×1｜NT$ 55（現金）',
    '② 01:56:20｜茶葉蛋 ×2＋豆漿｜NT$ 48（悠遊卡）',
    '③ 01:58:40｜熱美式＋大飯糰＋透明封箱膠帶 ×1｜NT$ 185（會員林小姐）',
    '※ 備註：01:58 同期門禁紀錄—「物流外包車 738 號」完成常溫補貨刷卡'
  ].join('\n')

  function 翻交班本() {
    播音('click'); 切鏡頭('safe'); 看過交班本 = true
    對話('松江三店　／　交班盤點本', '01:55 已簽「已封袋」，但 02:00 抽屜全空', '小宇在 01:55 就把 18,500 元營收袋（編號 B-0419）簽了名，卻沒成功投入保險箱。\n接下來立刻檢查 POS 機兩點前的最後三筆交易，看看誰在 01:55～02:00 之間靠過櫃檯。', [
      ['前往 POS 收銀機比對最後三筆發票', () => { 切鏡頭('counter'); 改段('查POS', '02:16'); 查POS機() }],
      ['先放回櫃檯', () => { 切鏡頭('counter'); 改段('查POS', '02:16') }]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 交班表
  }

  function 查POS機() {
    播音('beep'); 切鏡頭('counter'); 查過POS = true
    對話('POS-01 收銀機　／　發票異常比對', '找出 01:55 之後最可疑的時間重疊', '比對下方三筆交易與門禁紀錄，哪一項線索最值得立刻追查？', [
      ['01:58:40 林小姐結帳同時，「物流車 738 號」正好在店內補貨', () => { 切鏡頭('counter'); 改段('問林', '02:17'); 撥給林小姐() }],
      ['01:51:10 那杯 55 元冰拿鐵（時間早於小宇封袋）', () => 對話('POS-01　／　再對一下時間', '01:51 時現金袋還沒封', '小宇是 01:55 才清點完 18,500 元並簽名封袋的，01:51 的客人不可能偷走還沒封好的袋子。再看一次 01:55 之後的紀錄！', [['重新比對 POS', 查POS機]])],
      ['01:56:20 的悠遊卡茶葉蛋交易', () => 對話('POS-01　／　再對一下明細', '這筆只有 48 元一般外帶', '客人刷完悠遊卡就立刻離開了。再看看 01:58:40 那筆交易與備註欄出現了什麼異常人車！', [['重新比對 POS', 查POS機]])]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = POS紀錄
  }

  function 撥給林小姐() {
    播音('phone'); 切鏡頭('counter'); 問過林小姐 = true; 念('v_lin_01')
    對話('門市電話　／　熟客林小姐', '「我只是順便領網購包裹……」', '你透過會員電話禮貌聯繫剛結帳的林小姐。她否認看過藍色營收袋，但補了一句關鍵目擊。', [
      ['追問她結帳時旁邊還有誰', 林小姐證詞]
    ])
  }

  function 林小姐證詞() {
    切鏡頭('counter'); 念('v_lin_02')
    對話('門市電話　／　林小姐的目擊', '「那個穿深色背心的送貨大哥，手抖得很厲害。」', '「我結帳的時候，旁邊那個送貨大哥一直用透明膠帶封一個很大的牛皮紙箱，手抖得蠻厲害的。」\n\n就在你掛上電話那一秒，自動門「叮咚」一聲被撞開——', [
      ['轉頭看衝進門的人（進入第二幕）', 小宇衝回店內]
    ])
  }

  // ===== 第二幕〈冷藏櫃玻璃反光〉：小宇歸隊 → 拖動時間軸抓 01:59:30 反光 → 三選一指認嫌疑人 =====
  function 小宇衝回店內() {
    播音('chime')
    切鏡頭('xiaoyu', true); 改段('查反光', '02:19', '門市入口'); 念('v_xy_01')
    對話('第二幕　／　淋雨衝回來的晚班小宇', '「店長對不起！我剛剛衝去巷口追那台貨車！」', '小宇肩膀全濕、氣喘吁吁衝進自動門。\n「我發現營收袋不見，看到物流車剛開走就追出去，結果紅燈沒追到，連手機都忘在櫃檯下！」', [
      ['問他 01:55 封袋後發生了什麼事', 小宇交代經過]
    ])
  }

  function 小宇交代經過() {
    切鏡頭('xiaoyu'); 念('v_xy_02')
    對話('陳宇軒（小宇）　／　還原 01:55', '「我先把袋子放收銀台內側，先在交班本簽了名……」', '「一點五十五分我把一萬八千五封進藍色營收袋，前面林小姐趕著結帳，我就貪快先簽名，打算結完帳再投進保險箱——」\n\n他突然臉色發白。', [
      ['「這段期間誰靠近過櫃檯或倉庫？」', 小宇想起紅繩鑰匙]
    ])
  }

  function 小宇想起紅繩鑰匙() {
    切鏡頭('xiaoyu'); 念('v_xy_03')
    對話('陳宇軒（小宇）　／　關鍵記憶', '「阿強哥借了倉庫廁所，紅繩鑰匙就是我借他的！」', '「我去後面補飲料那兩分鐘，738 號物流司機阿強哥剛好在店裡，他借了倉庫鑰匙走過收銀台內側！」\n\n你立刻抬頭看向頭頂的冷藏區監視器——那排飲料冷藏櫃的玻璃門，正好反照出收銀台死角！', [
      ['立刻調出冷藏區監視器，找出 01:59:30 反光', 開監視器],
      ['先回櫃檯自己點監視器', () => { 切鏡頭('counter'); 改段('查反光', '02:20', '大夜櫃檯') }]
    ])
  }

  const 可辨反光 = () => 秒 >= 4.6 && 秒 <= 6.6 // 對應 01:59:28 ~ 01:59:36
  function 顯影() {
    const ctx = 影像.getContext('2d')
    const W = 影像.width, H = 影像.height
    ctx.fillStyle = '#040d10'; ctx.fillRect(0, 0, W, H)
    const 是反光幀 = 秒 >= 4.2
    const 圖 = 是反光幀 ? 反光圖 : 櫃檯圖
    if (圖.complete && 圖.naturalWidth > 0) {
      const 放大 = !放映 && 可辨反光()
      ctx.save()
      if (放大) {
        ctx.translate(W / 2, H / 2); ctx.scale(1.85, 1.85); ctx.translate(-W * 0.34, -H * 0.48)
      }
      ctx.drawImage(圖, 0, 0, W, H)
      ctx.restore()
      // 淡淡監視器掃描線與青綠色調
      ctx.fillStyle = 'rgba(0, 32, 28, 0.16)'; ctx.fillRect(0, 0, W, H)
    }
    const ss = Math.floor(10 + 秒 * 4) // 01:59:10 ~ 01:59:42
    找('stamp').textContent = '01:59:' + String(ss).padStart(2, '0')
    軸.value = 秒
    找('toggle').textContent = 放映 ? '暫停' : '播放'
  }
  function 提示監視器() {
    const 文 = 找('detail')
    if (放映) 文.textContent = '拖動時間軸到 01:59:30 附近並停格，放大檢視左側飲料冷藏櫃的玻璃反光。'
    else if (可辨反光()) 文.textContent = '01:59:30 已停格拉近！左側冷藏櫃玻璃清楚照出有人正把藍色營收袋塞進紙箱。'
    else 文.textContent = '這個時間點還沒拍到動手瞬間，請往「01:59:30」附近拖動時間軸。'
  }

  function 開監視器() {
    切鏡頭('counter')
    對話('監視器 CAM-03　／　飲料冷藏區', '找出 01:59:30 的玻璃反光死角', '對照小宇去補飲料的兩分鐘，拖動時間軸到 01:59:30 並停格確認。', [
      ['鎖定這格反光畫面，進入指認', 確認反光],
      ['返回櫃檯', () => 切鏡頭('counter')]
    ], false)
    找('video').hidden = false; 框.classList.add('wide')
    秒 = 0; 放映 = true; 顯影(); 提示監視器()
  }
  軸.oninput = () => { 秒 = Number(軸.value); 放映 = false; 播音('click'); 顯影(); 提示監視器() }
  找('toggle').onclick = () => { if (秒 >= 8) 秒 = 0; 放映 = !放映; 播音('click'); 顯影(); 提示監視器() }
  影像.onclick = () => {
    if (!放映 && 可辨反光()) { 念(''); 框.close(); 確認反光(); return }
    找('toggle').click()
  }

  function 確認反光() {
    if (!可辨反光()) { const 原秒 = 秒; 開監視器(); 秒 = 原秒; 放映 = false; 顯影(); 提示監視器(); return }
    找('loc').textContent = '冷藏區監視器回放'; 找('time').textContent = '01:59:30'
    切鏡頭('reflection', true); 播音('sting')
    const layer = 找('spot-layer'), msg = 找('spot-msg')
    layer.hidden = false; msg.hidden = true
    layer.onclick = e => {
      if (e.target.id === 'spot-target') {
        layer.hidden = true; 播音('beep'); 進入手法推理()
      } else {
        播音('click'); msg.textContent = '這裡沒有異常——仔細看左側飲料冷藏櫃玻璃反光裡的手上動作！'; msg.hidden = false
      }
    }
  }

  function 進入手法推理() {
    對話('冷藏櫃玻璃反光　／　01:59:30', '還原犯案手法：現金袋是怎麼離開收銀台的？', '你抓到了！左側冷藏櫃反光拍到有人把藍色營收袋塞進牛皮紙箱。\n綜合「01:55 封袋簽核」「01:58 林小姐結帳＋物流刷卡」與「紅繩鑰匙」，推斷完整的作案時序與破綻：', [
      ['01:58 阿強趁小宇替林小姐結帳後去補貨，拿借來的鑰匙繞進收銀台內側，把現金袋塞進假退貨箱', 指認阿強],
      ['01:55 小宇故意把現金袋交給林小姐假裝網購包裹帶走，阿強只是在旁邊整理空箱', () => 對話('冷藏櫃玻璃反光　／　時間軸矛盾', '林小姐 01:58 結帳時手上沒拿藍色袋子', '林小姐買的是熱美式與飯糰且只領了自己的包裹，而且 01:59:30 玻璃反光清楚拍到是男司機把藍色袋子塞進牛皮紙箱。再比對一次時序！', [['重新推理手法', 進入手法推理]], false, true)],
      ['01:59 阿強趁大夜交班沒人在櫃檯，直接撬開保險箱把現金袋拿出來塞進紙箱', () => 對話('冷藏櫃玻璃反光　／　物證矛盾', '保險箱完全沒有被撬開的痕跡', '小宇已經坦承 01:55 封袋後「根本還沒投進保險箱」，只是順手放在收銀台內側。再想想他是怎麼進到收銀台內側的！', [['重新推理手法', 進入手法推理]], false, true)]
    ], false, true)
  }

  function 指認阿強() {
    切鏡頭('reflection'); 念('v_xy_04')
    對話('冷藏櫃玻璃反光　／　小宇驚呼', '「真的是阿強哥！」', '沒錯！738 號物流司機阿強趁小宇轉身補飲料，把收銀台內側的藍色營收袋（B-0419）塞進一個常溫退貨紙箱，再用透明膠帶封死！', [
      ['聽小宇說他貨車現在停在哪裡', 準備攔車]
    ], false, true)
  }

  function 準備攔車() {
    切鏡頭('xiaoyu'); 念('v_xy_05')
    對話('陳宇軒（小宇）　／　抓緊時間', '「他一定還在巷口卸貨區理貨！」', '「阿強哥跑這條線都要在巷口整理退貨箱才能發車。店長，帶上手持條碼掃描槍，我們現在衝過去！」', [
      ['抓起手持條碼槍，衝往雨夜巷口（進入第三幕）', 巷口攔車]
    ])
  }

  // ===== 第三幕〈雨夜貨車尾門〉：正面攔截 738 號阿強 → 手持條碼槍實測三箱 → B-0419 證物特寫 → 終局抉擇 =====
  function 巷口攔車() {
    改段('攔車', '02:25', '雨夜巷口卸貨區')
    切鏡頭('truck', true); 念('v_aq_01')
    對話('第三幕　／　物流司機 738 號阿強', '「沒有證據不要亂冤枉人喔！」', '雨夜巷口，738 號物流司機阿強正站在白色貨車尾門旁，身後整齊疊著三個貼著條碼的牛皮退貨紙箱。\n「我照單送完補貨就收退貨箱，上面都有條碼，你們門市規矩不是不能亂拆嗎？」', [
      ['拿出門市手持條碼掃描槍，逐一核對三箱單號', 條碼槍掃描]
    ])
  }

  function 條碼槍掃描(掃描紀錄 = '') {
    切鏡頭('truck')
    if (!掃描紀錄) 念('v_aq_02')
    const 說明 = 掃描紀錄 || '阿強雙手抱胸冷笑：「有本事你就刷出哪一箱有問題啊！」\n你舉起手持條碼掃描槍，對準車斗上三個退貨紙箱逐一掃描：'
    對話('手持條碼掃描槍　／　實測三箱退貨單', 掃描紀錄 ? '掃描結果回傳' : '刷出哪一箱是假退貨箱', 說明, [
      ['掃描「上層・箱 A（飲料報廢退貨）」', () => { 播音('beep'); 條碼槍掃描('【嗶！系統核對正常】\n單號：RT-8821｜品項：常溫飲料報廢｜重量：3.2 kg\n這是晚班合法建檔的正常退貨箱。') }],
      ['掃描「中層・箱 B（雜誌下架退貨）」', () => { 播音('beep'); 條碼槍掃描('【嗶！系統核對正常】\n單號：RT-8822｜品項：過期雜誌退貨｜重量：4.8 kg\n條碼與門市 POS 退貨單完全吻合。') }],
      ['掃描「底層・箱 C（高價禮盒退貨・膠帶重貼過）」', () => {
        播音('error')
        對話('手持條碼掃描槍　／　異常警報！', '查無此退貨單號！重複列印假條碼！', '掃描槍發出刺耳雙響！螢幕跳紅字：\n「錯誤：此單號已於上週結案，非松江三店今晚建檔！」\n封箱膠帶邊緣還殘留著剛撕開的透明膠帶毛邊。阿強臉色瞬間鐵青。', [
          ['當眾割開底層箱 C 的膠帶', 證物現形]
        ])
      }]
    ])
  }

  function 證物現形() {
    改段('破案', '02:27', '貨車尾門')
    切鏡頭('cashbag', true); 播音('sting'); 念('v_aq_03')
    對話('證物特寫　／　B-0419 營收現金袋', 'NT$ 18,500 一毛未少', '割開紙箱，藍色帆布營收袋赫然在目——白色吊牌清楚印著「B-0419」與「18500」。你當場拉開拉鍊點交確認，裡面的千元藍鈔一張未少。\n\n阿強垂下肩膀：「好啦，拜託不要報警啦！我小孩下禮拜要繳學費，那張假條碼是我上禮拜多印的，錢我一毛都沒動……」\n\n遠處傳來警笛與區督導阿哲的煞車聲。', [
      ['交由警方與區督導清點封存，回到店內寫異常報告', 終局抉擇]
    ])
  }

  function 終局抉擇() {
    改段('終局', '02:42', '大夜櫃檯')
    切鏡頭('counter'); 念('v_sup_04')
    對話('最終場　／　區督導阿哲', '「小宇提早簽核這件事，你打算怎麼寫？」', '現金袋 B-0419 一毛沒少，阿強已由警方帶回。阿哲把門市異常報告推到你面前。\n\n「寫實話，小宇這月全勤跟獎金全沒；不寫，萬一總部調 01:55 的監視器，扛責的就是你這個代理店長。」', [
      ['照實寫出「01:55 提早簽核」，但附註「當下單人值班尖峰、建議增設投庫提醒」替小宇求情', () => { 照實呈報 = true; 念('v_sup_05'); 結局總結() }],
      ['把責任攬下來只寫「外包司機竊盜」，替小宇隱瞞提早簽核', () => { 照實呈報 = false; 念('v_sup_05'); 結局總結() }]
    ])
  }

  function 下載稱號圖卡(稱號, 副標, 摘要) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 900, 1200)
    g.addColorStop(0, '#07141a'); g.addColorStop(1, '#040a0d')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200)
    ctx.strokeStyle = 'rgba(126,232,210,.45)'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, 828, 1128)
    ctx.fillStyle = '#7ee8d2'; ctx.font = 'bold 24px "Microsoft JhengHei",sans-serif'
    ctx.fillText('台灣深夜職場懸疑三部曲・第二案結案紀錄', 72, 118)
    ctx.fillStyle = '#fff4db'; ctx.font = 'bold 48px "PMingLiU",serif'
    ctx.fillText('午夜超商失蹤案：最後一張發票', 72, 198)
    ctx.strokeStyle = 'rgba(255,207,128,.3)'; ctx.beginPath(); ctx.moveTo(72, 236); ctx.lineTo(828, 236); ctx.stroke()
    ctx.save(); ctx.translate(450, 460); ctx.rotate(-0.08)
    ctx.strokeStyle = '#ff6352'; ctx.lineWidth = 8; ctx.strokeRect(-300, -86, 600, 172)
    ctx.fillStyle = 'rgba(255,99,82,.12)'; ctx.fillRect(-300, -86, 600, 172)
    ctx.fillStyle = '#ff7b6b'; ctx.font = 'bold 22px "Microsoft JhengHei",sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('大夜店長評定稱號', 0, -34)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 52px "Microsoft JhengHei",sans-serif'
    ctx.fillText(稱號, 0, 38)
    ctx.restore()
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffcf80'; ctx.font = 'bold 28px "Microsoft JhengHei",sans-serif'
    ctx.fillText(副標, 72, 650)
    ctx.fillStyle = '#dcece8'; ctx.font = '25px "Microsoft JhengHei",sans-serif'
    摘要.forEach((line, i) => ctx.fillText(line, 72, 720 + i * 54))
    ctx.fillStyle = '#7ee8d2'; ctx.font = 'bold 26px "Microsoft JhengHei",sans-serif'
    ctx.fillText('「如果是你，異常報告會怎麼寫？」', 72, 1080)
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '20px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席・午夜・末班車｜無劇透結案分享卡', 72, 1126)
    const a = document.createElement('a')
    a.download = '結案稱號卡_午夜超商.png'; a.href = c.toDataURL('image/png'); a.click()
  }

  function 結局總結() {
    改段('通關', '02:50', '松江三店')
    切鏡頭('counter')
    try { const k='tw_midnight_trilogy_v1'; const d=JSON.parse(localStorage.getItem(k)||'{}'); d.convenience=true; localStorage.setItem(k,JSON.stringify(d)) } catch {}
    const 稱號 = 照實呈報 ? '制度改革硬派店長' : '獨自扛責義氣店長'
    const 結語 = 照實呈報
      ? '阿哲看完你在備註欄寫的改進建議，點了點頭：「規矩不能破，但你替他把現場壓力寫進去了，總部那邊我幫他說句話。」\n小宇紅著眼眶跟你道謝，重新把交班本每一欄都核對了一遍。'
      : '你沒寫小宇提早簽核。三天後總部抽查監視器發現時間差，發來一紙書面警告給你。小宇愧疚得不敢看你，隔週遞了辭呈。'
    const 摘要 = [
      '・值班門市：松江三店大夜班（02:14–02:50）',
      '・破案狀態：全額追回失蹤營收袋',
      '・最終報告抉擇：' + (照實呈報 ? '★ 照實記錄並替夥伴爭取制度改善' : '獨自隱瞞扛下書面警告')
    ]
    const 檔案 = ['【松江三店・結案檔案｜稱號：' + 稱號 + '】', ...摘要].join('\n')
    對話('《午夜超商失蹤案：最後一張發票》全三幕通關', 照實呈報 ? '真結局：每一張發票都有時間' : '結局：被蓋掉的時間差', 結語, [
      ['📸 下載結案稱號圖卡（發限動／Threads）', () => { 下載稱號圖卡(稱號, 照實呈報 ? '真結局：每一張發票都有時間' : '妥協結局：被蓋掉的時間差', 摘要); 結局總結() }],
      ['重新值班，體驗另一種結局', () => location.reload()],
      ['留在深夜門市回味', () => 切鏡頭('counter')]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 檔案
  }

  // ===== 熱點與按鈕互動 =====
  function 操作(物) {
    if (!物 || 框.open || 找('foot').hidden) return
    if (物 === 'book') return 翻交班本()
    if (物 === 'pos') return 查POS機()
    if (物 === 'phone') {
      if (階段 === '問林' || !問過林小姐) return 撥給林小姐()
      return 對話('門市電話', '區督導阿哲正在趕來的路上', '林小姐已經提供關鍵目擊：738 號送貨大哥當時手抖著封一個大牛皮紙箱。', [['掛上電話']])
    }
    if (物 === 'cctv') {
      if (階段 === '查反光') return 開監視器()
      return 對話('監視器畫面', '先核對交班本與 POS 發票', '監視器檔案太大，先從交班本與 POS 最後三筆交易縮短要查的時間範圍。', [['返回櫃檯']])
    }
  }

  找('start').onclick = () => {
    啟音(); 找('cover').hidden = true; 找('pause').hidden = false
    改段('開場', '02:14', '大夜櫃檯'); 劇情索引 = 0; 播開場()
  }
  找('next-line').onclick = () => { 劇情索引++; 播開場() }
  找('skip').onclick = () => 結束開場()
  找('pause').onclick = () => {
    const 原開場中 = 階段 === '開場'
    演出序號++; clearTimeout(劇情計時); 當前開場狀態 = null; 念('')
    對話('大夜值勤中　／　暫停', '松江三店便利商店', '點選櫃檯上的高亮物品（POS 機、交班本、門市電話、監視器）調查，或按下方金色按鈕前往目前目標。\n\n' + 任務字(), [
      ['繼續值勤', () => { if (原開場中 && 階段 === '開場') 播開場() }], ['重新開始', () => location.reload()]
    ])
  }
  找('act').onclick = () => 操作(目標物())
  找('guide').onclick = () => {
    const btn = 熱點區.querySelector(`.hotspot[data-obj="${目標物()}"]`)
    if (btn) btn.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.22)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 480 })
  }
  熱點區.querySelectorAll('.hotspot').forEach(b => { b.onclick = () => 操作(b.dataset.obj) })
  框.oncancel = e => e.preventDefault()

  function 迴圈(時間) {
    requestAnimationFrame(迴圈)
    const dt = Math.min(0.09, (時間 - 上幀時間) / 1000)
    上幀時間 = 時間
    if (框.open && !找('video').hidden && 放映) {
      秒 = Math.min(8, 秒 + dt)
      if (秒 >= 8) { 放映 = false; 提示監視器() }
      顯影()
    }
  }
  requestAnimationFrame(迴圈)
}
