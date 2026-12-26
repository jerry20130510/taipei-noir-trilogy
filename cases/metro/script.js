// 《最後一班捷運：末班車的遺失公事包》v1 — 台灣深夜職場懸疑系列第三案（全三幕統一寫實電影完整版）
{
  const 找 = id => document.getElementById(id)
  const 框 = 找('panel'), 影像 = 找('feed'), 軸 = 找('seek'), 熱點區 = 找('hotspots')

  const 鏡頭表 = {
    station: 找('bg-station'),
    booth: 找('bg-booth'),
    reflection: 找('bg-reflection'),
    platform: 找('bg-platform'),
    briefcase: 找('bg-briefcase'),
    wu: 找('bg-wu')
  }
  let 目前鏡頭 = 'station'
  function 切鏡頭(名, 推近 = false) {
    if (!鏡頭表[名]) 名 = 'station'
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

  // ===== 音效與語音引擎（含地下捷運站深夜空調低頻＋悠遊卡感應「嗶」聲） =====
  let 音場 = null, 靜音 = false, 當前語音 = null, 站內底噪 = null
  function 啟音() {
    if (!音場) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (Ctx) {
        音場 = new Ctx()
        const len = 音場.sampleRate * 2
        const buf = 音場.createBuffer(1, len, 音場.sampleRate)
        const d = buf.getChannelData(0)
        let b0 = 0
        for (let i = 0; i < len; i++) {
          b0 = 0.992 * b0 + (Math.random() * 2 - 1) * 0.03
          d[i] = b0 * 0.22
        }
        const src = 音場.createBufferSource(); src.buffer = buf; src.loop = true
        const lp = 音場.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340
        站內底噪 = 音場.createGain(); 站內底噪.gain.value = 靜音 ? 0 : 0.20
        src.connect(lp); lp.connect(站內底噪); 站內底噪.connect(音場.destination); src.start()
      }
    }
    if (音場 && 音場.state === 'suspended') 音場.resume()
  }
  function 播音(種) {
    if (靜音 || !音場) return
    const now = 音場.currentTime
    const osc = 音場.createOscillator(), g = 音場.createGain()
    osc.connect(g); g.connect(音場.destination)
    if (種 === 'card') { // 悠遊卡刷卡高音「嗶」
      osc.type = 'sine'; osc.frequency.setValueAtTime(1960, now)
      g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      osc.start(now); osc.stop(now + 0.13)
    } else if (種 === 'unlock') { // 密碼鎖解鎖清脆雙響
      osc.type = 'triangle'; osc.frequency.setValueAtTime(1100, now); osc.frequency.setValueAtTime(1480, now + 0.09)
      g.gain.setValueAtTime(0.15, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24)
      osc.start(now); osc.stop(now + 0.25)
    } else if (種 === 'sting') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(128, now); osc.frequency.exponentialRampToValueAtTime(58, now + 0.72)
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.75)
      osc.start(now); osc.stop(now + 0.76)
    } else {
      osc.type = 'sine'; osc.frequency.setValueAtTime(720, now)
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
    if (站內底噪 && 音場) 站內底噪.gain.setTargetAtTime(靜音 ? 0 : 0.20, 音場.currentTime, 0.1)
    if (靜音) {
      念('')
      if (當前開場狀態 && 階段 === '開場') {
        const { 序號, 幕秒, 前進 } = 當前開場狀態
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(() => { if (序號 === 演出序號) 前進() }, Math.max(幕秒, 3) * 1000)
      }
    }
  }

  let 階段 = '封面', 劇情索引 = 0, 劇情計時 = 0, 通報警方 = true
  let 秒 = 0, 放映 = false, 上幀時間 = 0
  const 倒影圖 = new Image(); 倒影圖.src = 'metro_reflection.jpg'
  const 月台圖 = new Image(); 月台圖.src = 'platform_cctv.jpg'

  function 說(誰, 話) {
    找('who').textContent = 誰; 找('line').textContent = 話; 找('caption').hidden = !話
  }
  function 目標物() {
    if (階段 === '查簿') return 'book'
    if (階段 === '查卡') return 'card'
    if (階段 === '查監視') return 'cctv'
    return 'book'
  }
  function 任務字() {
    const 表 = {
      查簿: '兩位乘客同時認領 M-1108 公事包。先點「遺失物登記簿」確認清車拾獲位置。',
      查卡: '兩人說法完全矛盾！點「悠遊卡查詢機」核對林副理與陳小姐的進站紀錄。',
      查監視: '林副理進站車站造假！點上方「月台監視器」調出 00:38:50 第三節車廂車窗倒影。'
    }
    return 表[階段] || '點選櫃檯上的高亮標記繼續調查。'
  }
  function 按鈕字() {
    const 表 = { 查簿: '查遺失物登記簿', 查卡: '刷悠遊卡紀錄', 查監視: '調月台監視器' }
    return 表[階段] || '繼續調查'
  }
  function 更新探索列() {
    const 探索中 = ['查簿', '查卡', '查監視'].includes(階段)
    找('foot').hidden = !探索中
    熱點區.hidden = !探索中
    找('next-line').hidden = 階段 !== '開場'
    找('skip').hidden = 階段 !== '開場'
    if (探索中) {
      找('hint').textContent = 任務字()
      找('act').textContent = 按鈕字()
      const 目標 = 目標物()
      熱點區.querySelectorAll('.hotspot').forEach(b => b.classList.toggle('target', b.dataset.obj === 目標))
    }
  }
  function 改段(段, 時間, 地點) {
    clearTimeout(劇情計時); 演出序號++; 當前開場狀態 = null
    階段 = 段
    if (時間) 找('time').textContent = 時間
    if (地點) 找('loc').textContent = 地點
    更新探索列()
  }

  function 對話(來源, 標題, 內容, 選項, 靠左下 = true, 靠右下 = false, 靠底條 = false) {
    for (const id of ['video', 'receipt', 'lock-box']) 找(id).hidden = true
    框.classList.remove('wide', 'call', 'right', 'bottom')
    if (靠左下) 框.classList.add('call')
    if (靠右下) { 框.classList.add('call'); 框.classList.add('right') }
    if (靠底條) { 框.classList.add('call'); 框.classList.add('bottom') }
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

  // ===== 開場 =====
  const 開場腳本 = [
    { 鏡: 'platform', 誰: '台北捷運廣播　／　忠孝復興站', 話: '各位旅客您好，往南港展覽館方向的末班車即將關門，請尚未上車的旅客把握時間。', 秒: 10.3, 音: 'v_pa_01' },
    { 鏡: 'station',  誰: '站長老吳　／　對講機', 話: '詢問處收到嗎？我是老吳。剛才第三節車廂清車撿到的咖啡色公事包，千萬別隨便給人，有兩個乘客同時跑來認領！', 秒: 12.3, 音: 'v_wu_01', 效: 'sting' },
    { 鏡: 'booth',    誰: '林副理　／　深灰西裝乘客', 話: '站務員，那個編號 M-1108 的咖啡色公事包是我的！我剛從國父紀念館站上車，在忠孝復興下車講電話一時忘了拿，馬上還我！', 秒: 12.5, 音: 'v_lin_01' },
    { 鏡: 'booth',    誰: '陳小姐　／　卡其風衣乘客', 話: '不要給他！那是我老闆託我送去總部的標案文件！我從南港展覽館搭過來，剛才靠窗打個瞌睡，醒來公事包就不見了！', 秒: 12.1, 音: 'v_ch_01' },
    { 鏡: 'station',  誰: '站長老吳　／　對講機', 話: '兩個都說得出車廂跟顏色，一定有一個在說謊。先刷他們的悠遊卡看進站時間，再調月台監視器！', 秒: 5.0 }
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
  function 結束開場() { 演出序號++; 當前開場狀態 = null; clearTimeout(劇情計時); 念(''); 切鏡頭('station'); 說('', ''); 改段('查簿', '00:43', '站務詢問處') }

  // ===== 第一幕：遺失物登記簿 → 悠遊卡紀錄戳破林副理謊言 =====
  const 拾獲單 = [
    '【板南線・忠孝復興站遺失物清車紀錄】',
    '拾獲編號：M-1108（深咖啡色真皮公事包・附三位數密碼鎖）',
    '拾獲位置：往亞東醫院方向末班車・第 3 節車廂左側座位底下',
    '拾獲時間：00:41:10（清車保全交回詢問處）'
  ].join('\n')

  const 悠遊卡表 = [
    '【兩名認領者悠遊卡即時刷卡紀錄】',
    '① 林副理（卡號 EC-409）：00:28 市政府站進站 → 00:40 忠孝復興站出站',
    '② 陳小姐（卡號 EC-712）：00:26 南港展覽館站進站 → 尚未出站（月台層折返）',
    '※ 對照口供：林副理自稱「從國父紀念館站上車」，陳小姐自稱「從南港展覽館站上車」'
  ].join('\n')

  function 查登記簿() {
    播音('click'); 切鏡頭('station')
    對話('遺失物登記簿　／　編號 M-1108', '公事包不是在窗邊，是在對面座位底下', '清車保全是在第 3 節車廂「左側座位底下」撿到公事包的。\n接下來用悠遊卡查詢機核對兩位乘客的進站車站，看看誰的口供有鬼！', [
      ['立刻刷兩人悠遊卡核對進站紀錄', () => { 改段('查卡', '00:44'); 查悠遊卡() }],
      ['先放回檯面', () => 改段('查卡', '00:44')]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 拾獲單
  }

  function 查悠遊卡() {
    播音('card'); 切鏡頭('station')
    對話('悠遊卡查詢機　／　進站時間交叉比對', '誰的進站口供與刷卡紀錄直接矛盾？', '比對下方兩人剛刷出來的悠遊卡紀錄與他們的說詞，抓出說謊的人：', [
      ['林副理說謊：他自稱國父紀念館站上車，紀錄卻顯示 00:28 從市政府站進站', 戳破進站謊言],
      ['陳小姐說謊：她還沒刷卡出站，代表她根本沒搭這班末班車', () => 對話('悠遊卡查詢機　／　再核對一次', '尚未出站是因為她在月台層直接跑回詢問處', '陳小姐 00:26 從南港展覽館進站與口供完全吻合，還沒出站是因為發現掉包後直接在付費區內衝回詢問處。再看看另一位的進站車站！', [['重新比對悠遊卡', 查悠遊卡]])],
      ['兩人紀錄都正常，只是記憶偏差', () => 對話('悠遊卡查詢機　／　再核對一次', '市政府站與國父紀念館站差了一整站', '林副理說得斬釘截鐵是從國父紀念館上車，但刷卡機白紙黑字寫著 00:28 市政府站進站——為什麼他要刻意隱瞞自己早一站就跟陳小姐同車？', [['重新比對悠遊卡', 查悠遊卡]])]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 悠遊卡表
  }

  function 戳破進站謊言() {
    切鏡頭('booth'); 念('v_ch_02')
    對話('陳小姐　／　玻璃詢問窗外', '「他從頭到尾都在說謊！」', '「你看！他明明從市政府站就跟我同車，一路盯著我手上的標案袋，為什麼要謊稱在下一站才上車？」\n林副理臉色微變：「我記錯一站不行嗎？你有證據看到我碰包嗎？」', [
      ['調出 00:38:50 月台監視器，抓第三節車廂倒影（進入第二幕）', () => { 改段('查監視', '00:45', '監控螢幕'); 開監視器() }]
    ])
  }

  // ===== 第二幕：月台監視器停格 00:38:50 → 非送分手法還原推理 =====
  const 可辨倒影 = () => 秒 >= 4.4 && 秒 <= 6.6 // 00:38:48 ~ 00:38:56
  function 顯影() {
    const ctx = 影像.getContext('2d')
    const W = 影像.width, H = 影像.height
    ctx.fillStyle = '#040a10'; ctx.fillRect(0, 0, W, H)
    const 是倒影 = 秒 >= 4.0
    const 圖 = 是倒影 ? 倒影圖 : 月台圖
    if (圖.complete && 圖.naturalWidth > 0) {
      const 放大 = !放映 && 可辨倒影()
      ctx.save()
      if (放大) {
        ctx.translate(W / 2, H / 2); ctx.scale(1.8, 1.8); ctx.translate(-W * 0.35, -H * 0.50)
      }
      ctx.drawImage(圖, 0, 0, W, H)
      ctx.restore()
      ctx.fillStyle = 'rgba(0, 22, 38, 0.16)'; ctx.fillRect(0, 0, W, H)
    }
    const ss = Math.floor(30 + 秒 * 4)
    找('stamp').textContent = '00:38:' + String(ss).padStart(2, '0')
    軸.value = 秒
    找('toggle').textContent = 放映 ? '暫停' : '播放'
  }
  function 提示監視器() {
    const 文 = 找('detail')
    if (放映) 文.textContent = '拖動時間軸到 00:38:50 列車進站煞車的瞬間停格，檢視車窗倒影。'
    else if (可辨倒影()) 文.textContent = '00:38:50 已停格拉近！車窗倒影拍到斜對面西裝男子用皮鞋把公事包勾進自己座位底下！'
    else 文.textContent = '這個時間點列車還沒進站煞車，請拖到「00:38:50」附近停格。'
  }

  function 開監視器() {
    切鏡頭('station')
    對話('監視器 CAM-07　／　第 3 節車廂月台', '停格在 00:38:50 的車窗倒影', '拖動時間軸到列車進站減速的 00:38:50，看清楚公事包是怎麼移到對面座位底下的。', [
      ['鎖定這格倒影，進入手法還原', 還原手法],
      ['返回詢問處', () => 切鏡頭('station')]
    ], false)
    找('video').hidden = false; 框.classList.add('wide')
    秒 = 0; 放映 = true; 顯影(); 提示監視器()
  }
  軸.oninput = () => { 秒 = Number(軸.value); 放映 = false; 播音('click'); 顯影(); 提示監視器() }
  找('toggle').onclick = () => { if (秒 >= 8) 秒 = 0; 放映 = !放映; 播音('click'); 顯影(); 提示監視器() }
  影像.onclick = () => {
    if (!放映 && 可辨倒影()) { 念(''); 框.close(); 還原手法(); return }
    找('toggle').click()
  }

  function 還原手法() {
    if (!可辨倒影()) { const 原秒 = 秒; 開監視器(); 秒 = 原秒; 放映 = false; 顯影(); 提示監視器(); return }
    找('loc').textContent = '第 3 節車廂監視器回放'; 找('time').textContent = '00:38:50'
    切鏡頭('reflection', true); 播音('sting')
    對話('車廂監視器　／　00:38:50', '綜合畫面與悠遊卡紀錄，推斷林副理為何空手下車？', '左側林副理趁右側陳小姐靠窗打瞌睡，用皮鞋將公事包勾離她腳邊，自己卻兩手空空出站。哪一項推論同時吻合所有證據？', [
      ['先將包勾離失主視線，等清車送入遺失物後，搶先報出車廂特徵「合法冒領」以規避竊盜鏡頭', 進入對質],
      ['原本打算在忠孝復興交給月台接應同夥，卻因 00:40 提早刷卡出站而臨時改回詢問處補領', () => 對話('車廂監視器　／　證據矛盾', '月台與閘門並無任何接應同夥', '清車紀錄與監視器都沒有第三人接觸公事包，他 00:40 出站後立刻折返詢問處，正是算準清車保全會把包送來！', [['重新推斷手法', 還原手法]], false, false, true)],
      ['因 00:28 在市政府站誤拿相似公事包，發現拿錯後用腳推回走道，事後回詢問處才想確認內容', () => 對話('車廂監視器　／　口供矛盾', '若只是拿錯，何必謊稱從國父紀念館上車？', '他刻意隱瞞 00:28 從市政府站進站的事實，又強硬要求直接領走標案公事包，明顯是預謀鎖定這只包！', [['重新推斷手法', 還原手法]], false, false, true)]
    ], false, false, true)
  }

  // ===== 第三幕：詢問處對質 → 密碼鎖 804 與包內特徵實測 → 站長老吳終局抉擇 =====
  function 進入對質() {
    改段('對質', '00:46', '站務詢問處')
    切鏡頭('booth', true); 念('v_lin_02')
    對話('第三幕　／　詢問處對質', '「我有公司名片，這公事包明明就是我的！」', '林副理惱羞成怒拍了玻璃台面：「倒影那麼暗，你憑什麼誣賴我？這只包就是我帶上車的！」\n陳小姐立刻站出來直視你。', [
      ['聽陳小姐提出「一試見真章」的驗證方法', 密碼鎖驗證]
    ])
  }

  function 密碼鎖驗證(測試結果 = '') {
    切鏡頭('booth')
    if (!測試結果) 念('v_ch_03')
    const 說明 = 測試結果 || '陳小姐急切說道：「公事包提把內側有我老闆刻的英文縮寫，密碼鎖是 804！既然林副理說包是他的，不如現場考他三項包內外細節！」\n請你主持現場三項查驗：'
    對話('遺失物現場核驗　／　三項實測', 測試結果 ? '核驗結果出爐' : '拆穿冒領者的現場考題', 說明, [
      ['查驗 ①：請林副理報出「提把內側隱藏刻字」', () => { 播音('click'); 密碼鎖驗證('【林副理答錯！】\n林副理支吾猜了「L.C.」，但你翻開提把內側，刻的其實是陳小姐公司老闆的縮寫「H.W.」。林副理額頭開始冒汗。') }],
      ['查驗 ②：請林副理試轉「三位數金屬密碼鎖」', () => { 播音('click'); 密碼鎖驗證('【林副理連續兩次轉不開！】\n他試了「000」跟「123」都紋絲不動，臉色瞬間發白：「我、我太久沒開忘記了！」') }],
      ['查驗 ③：親手撥轉三位數密碼鎖，當眾驗證陳小姐報出的密碼', 親手轉密碼鎖]
    ])
  }

  let 鎖碼 = [0, 0, 0]
  function 親手轉密碼鎖() {
    鎖碼 = [0, 0, 0]
    切鏡頭('briefcase')
    對話('遺失物現場核驗　／　親手開鎖', '撥轉黃銅密碼鎖', '回想陳小姐剛才報出的三位數密碼，點擊下方三個黃銅轉輪撥到正確數字後壓下鎖扣：', [
      ['🔓 壓下鎖扣開包', () => {
        const 碼 = 鎖碼.join('')
        if (碼 !== '804') {
          播音('click')
          親手轉密碼鎖()
          找('lock-msg').textContent = `密碼「${碼}」轉不開！（提示：陳小姐剛才說的是 804）`
          return
        }
        播音('unlock')
        對話('遺失物現場核驗　／　咔噠一聲！', '密碼「804」一次解鎖！', '金屬鎖扣清脆彈開！你當著站長老吳與兩位乘客的面掀開上蓋，露出裡面的機密標案檔案夾與陳小姐老闆的名片夾，全數吻合！', [
          ['檢視公事包證物特寫（M-1108 / 密碼 804）', 證物特寫]
        ])
      }],
      ['回上一頁看查驗項目', () => 密碼鎖驗證('')]
    ])
    找('lock-box').hidden = false
    找('lock-msg').textContent = ''
    document.querySelectorAll('#lock-box .dial').forEach(btn => {
      const i = Number(btn.dataset.i)
      btn.textContent = String(鎖碼[i])
      btn.onclick = () => { 鎖碼[i] = (鎖碼[i] + 1) % 10; btn.textContent = String(鎖碼[i]); 播音('click') }
    })
  }

  function 證物特寫() {
    改段('破案', '00:48', '詢問處鋼檯')
    切鏡頭('briefcase', true); 播音('sting'); 念('v_wu_03')
    對話('證物特寫　／　M-1108 公事包', '密碼鎖 804・標案文件原封未動', '白色吊牌清楚印著「M-1108」，金屬鎖輪停在「804」。陳小姐鬆了一口氣確認標案封條完好無缺。\n\n林副理見大勢已去，壓低聲音把名片推到玻璃縫前。', [
      ['聽林副理最後想說什麼', 林副理求情]
    ])
  }

  function 林副理求情() {
    切鏡頭('wu'); 念('v_lin_03')
    對話('林副理　／　壓低聲音', '「拜託別報捷運警察留案底啦。」', '「我承認我是看到同業標案想借看一眼……大家都是上班族，我名片給你，就當作拿錯同款包私下和解，行不行？」\n\n站長老吳走了過來，把《異常事件通報單》放在你面前。', [
      ['聽站長老吳交代，做出最終簽核', 終局抉擇]
    ])
  }

  function 終局抉擇() {
    改段('終局', '00:52', '站務辦公室')
    切鏡頭('wu'); 念('v_wu_04')
    對話('最終場　／　站長老吳', '「你是當班站務員，這張單由你簽。」', '「依規定通報捷運警察調閱全線監視器，他這輩子職涯大概就毀了；記成『誤認遺失物』私下和解，大家半夜都能準時下班。你怎麼簽？」', [
      ['依規定通報捷運警察，把悠遊卡紀錄與 00:38:50 監視器畫面一併封存移送', () => { 通報警方 = true; 結局總結() }],
      ['記成「乘客誤認同款公事包」，不報警讓雙方私下簽收和解', () => { 通報警方 = false; 結局總結() }]
    ])
  }

  function 下載稱號圖卡(稱號, 副標, 摘要) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 900, 1200)
    g.addColorStop(0, '#07131e'); g.addColorStop(1, '#040a10')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200)
    ctx.strokeStyle = 'rgba(112,216,255,.45)'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, 828, 1128)
    ctx.fillStyle = '#70d8ff'; ctx.font = 'bold 24px "Microsoft JhengHei",sans-serif'
    ctx.fillText('台灣深夜職場懸疑三部曲・第三案結案紀錄', 72, 118)
    ctx.fillStyle = '#fff4db'; ctx.font = 'bold 48px "PMingLiU",serif'
    ctx.fillText('最後一班捷運：遺失公事包', 72, 198)
    ctx.strokeStyle = 'rgba(255,207,128,.3)'; ctx.beginPath(); ctx.moveTo(72, 236); ctx.lineTo(828, 236); ctx.stroke()
    ctx.save(); ctx.translate(450, 460); ctx.rotate(-0.08)
    ctx.strokeStyle = '#ff6352'; ctx.lineWidth = 8; ctx.strokeRect(-290, -86, 580, 172)
    ctx.fillStyle = 'rgba(255,99,82,.12)'; ctx.fillRect(-290, -86, 580, 172)
    ctx.fillStyle = '#ff7b6b'; ctx.font = 'bold 22px "Microsoft JhengHei",sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('大夜站務員評定稱號', 0, -34)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 54px "Microsoft JhengHei",sans-serif'
    ctx.fillText(稱號, 0, 38)
    ctx.restore()
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffcf80'; ctx.font = 'bold 28px "Microsoft JhengHei",sans-serif'
    ctx.fillText(副標, 72, 650)
    ctx.fillStyle = '#dce8f2'; ctx.font = '25px "Microsoft JhengHei",sans-serif'
    摘要.forEach((line, i) => ctx.fillText(line, 72, 720 + i * 54))
    ctx.fillStyle = '#70d8ff'; ctx.font = 'bold 26px "Microsoft JhengHei",sans-serif'
    ctx.fillText('「如果是你，通報單會怎麼簽？」', 72, 1080)
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '20px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席・午夜・末班車｜無劇透結案分享卡', 72, 1126)
    const a = document.createElement('a')
    a.download = '結案稱號卡_最後一班捷運.png'; a.href = c.toDataURL('image/png'); a.click()
  }

  function 結局總結() {
    改段('通關', '00:58', '忠孝復興站')
    切鏡頭('station')
    try { const k='tw_midnight_trilogy_v1'; const d=JSON.parse(localStorage.getItem(k)||'{}'); d.metro=true; localStorage.setItem(k,JSON.stringify(d)) } catch {}
    const 稱號 = 通報警方 ? '末班車最後防線' : '準時下班保命派'
    const 結語 = 通報警方
      ? '老吳收起通報單，拍了拍你的肩膀：「這班站務如果為了省事放水，下一個在末班車打瞌睡的乘客就沒人守了。做得好。」\n陳小姐向你深深鞠躬，帶著完好的標案搭上最後一班計程車。'
      : '你勾選了「誤認遺失物」。一週後新聞爆出該標案疑似遭對手竊密重審，捷運局回頭調閱監視器，你的當班紀錄被列入內部專案檢討。'
    const 摘要 = [
      '・值班車站：板南線・忠孝復興站（00:42–00:58）',
      '・破案狀態：親手解鎖公事包・標案物歸原主',
      '・最終簽核：' + (通報警方 ? '★ 依規定通報捷運警察（真結局）' : '私下和解準時下班（妥協結局）')
    ]
    const 檔案 = ['【忠孝復興站・結案檔案｜稱號：' + 稱號 + '】', ...摘要].join('\n')
    對話('《最後一班捷運：末班車的遺失公事包》全三幕通關', 通報警方 ? '真結局：末班車的最後一道防線' : '結局：被蓋掉的異常紀錄', 結語, [
      ['📸 下載結案稱號圖卡（發限動／Threads）', () => { 下載稱號圖卡(稱號, 通報警方 ? '真結局：末班車的最後一道防線' : '妥協結局：被蓋掉的異常紀錄', 摘要); 結局總結() }],
      ['重新值班，體驗另一種結局', () => location.reload()],
      ['留在深夜捷運站回味', () => 切鏡頭('station')]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 檔案
  }

  function 操作(物) {
    if (!物 || 框.open || 找('foot').hidden) return
    if (物 === 'book') return 查登記簿()
    if (物 === 'card') return 查悠遊卡()
    if (物 === 'cctv') {
      if (階段 === '查監視') return 開監視器()
      return 對話('月台監視器', '先核對遺失物登記簿與悠遊卡', '先確認拾獲車廂位置與兩名乘客的進站時間，就能精準鎖定要查的監視器時段。', [['返回詢問處']])
    }
    if (物 === 'phone') return 對話('詢問處對講機', '站長老吳待命中', '老吳：「先把悠遊卡紀錄跟車廂監視器比對完，證據齊了我就出來幫你壓陣。」', [['放下對講機']])
  }

  找('start').onclick = () => {
    啟音(); 找('cover').hidden = true; 找('pause').hidden = false
    改段('開場', '00:42', '板南線月台'); 劇情索引 = 0; 播開場()
  }
  找('next-line').onclick = () => { 劇情索引++; 播開場() }
  找('skip').onclick = () => 結束開場()
  找('pause').onclick = () => {
    const 原開場中 = 階段 === '開場'
    演出序號++; clearTimeout(劇情計時); 當前開場狀態 = null; 念('')
    對話('大夜值勤中　／　暫停', '板南線・忠孝復興站', '點選詢問處的高亮物品（悠遊卡機、遺失物登記簿、月台監視器）調查，或按下方金色按鈕前往目前目標。\n\n' + 任務字(), [
      ['繼續值班', () => { if (原開場中 && 階段 === '開場') 播開場() }], ['重新開始', () => location.reload()]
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
