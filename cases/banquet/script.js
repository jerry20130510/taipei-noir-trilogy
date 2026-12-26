// 散席之前｜消失的尾牙頭獎 v14 旗艦深度推理版（全寫實多房間自由探索＋雙證據對質＋四大結局）
document.addEventListener('DOMContentLoaded', 啟動旗艦版)

function 啟動旗艦版() {
  const 找 = id => document.getElementById(id)
  const 框 = 找('panel')
  const 熱點區 = 找('hotspots')
  const 影像 = 找('film')
  const 軸 = 找('seek')
  const 鏡頭組 = {
    room: 找('img-room'),
    laochen: 找('img-laochen'),
    stage_happy: 找('img-stage-happy'),
    stage_empty: 找('img-stage-empty'),
    jialing: 找('img-jialing'),
    drawer: 找('img-drawer'),
    booth: 找('img-booth'),
    reflection: 找('img-reflection'),
    mailbox: 找('img-mailbox'),
    goldbar: 找('img-goldbar')
  }

  // 兩段真實動態監控／錄影素材
  const 走廊圖 = new Image(); 走廊圖.src = 'hallway_cctv.jpg'
  const 反光圖 = new Image(); 反光圖.src = 'stage2_reflection.jpg'
  const 亭圖 = new Image(); 亭圖.src = 'stage2_booth.jpg'

  // ===== 遊戲核心狀態 =====
  const STORAGE_META = 'banquet_v14_meta_v1'
  const STORAGE_CP = 'banquet_v14_cp_v1'

  let 階段 = '封面'
  let 幕次 = 1 // 1, 2, 3
  let 目前房間 = 'room'
  let 解鎖房間 = new Set(['room'])
  let 已查熱點 = new Set()
  let 信任值 = 3
  const 滿信任 = 3

  // 劇情播放與語音排程狀態
  let 劇情索引 = 0
  let 劇情計時 = null
  let 演出序號 = 0
  let 進行中劇本 = null
  let 進行中完成 = null

  // 玩家選擇與蒐證旗標
  let 重看 = false
  let 看過簽記 = false
  let 接過主委 = false
  let 辨認過42 = false
  let 問過佳玲 = false
  let 校對完成 = false
  let 完成一幕對質 = false
  let 開過抽屜 = false
  let 補問過佳玲 = false
  let 問過林佑安 = false
  let 抓到反光 = false
  let 完成二幕對質 = false
  let 看過撤場單 = false
  let 秤出452 = false
  let 完成三幕對質 = false

  let 回看秒 = 5.0
  let 師父 = false
  let 當眾 = false
  let 澄清 = false
  let 守原則 = true
  let 答覆 = ''
  let 校差 = 0
  let 秒 = 0
  let 放映 = false
  let 影片模式 = 'corridor'
  let 上幀時間 = 0

  // 辦案筆記本（共 10 條：8 條關鍵物證 + 2 條干擾雜訊）
  const 證據庫 = [
    {
      id: 'ev_weight_sign',
      title: '20:00 驗收簽名單',
      tag: '物證・第一幕',
      noise: false,
      summary: '19:58 金條 428 克＋空盒 200 克（末四碼 0716）；20:00 闔盒過秤 628 克，你僅核對重量，未開盒。'
    },
    {
      id: 'ev_cctv_42',
      title: '後門錄影 20:13 佳玲抱空盒',
      tag: '影像・第一幕',
      noise: false,
      summary: '監視器 02 拍到 42 號許佳玲於 20:13 抱著紅盒走出後門，且她證實拿起來「輕得嚇人」。'
    },
    {
      id: 'ev_scale_sync',
      title: '磅秤校正 20:08 少 428 克',
      tag: '校時・第一幕',
      noise: false,
      summary: '磅秤比大廳快 4 分 20 秒（260 秒）。校正後顯示 20:08:00 秤上 628→200 克，20:12:20 歸零。'
    },
    {
      id: 'ev_noise_xiuqin',
      title: '秀琴姐的手機直式錄影',
      tag: '雜訊・主舞台',
      noise: true,
      summary: '20:28 舞台直式手機影片，只拍到主持人喊「很重」與掀開空盒瞬間，無法看出後台進出狀況。'
    },
    {
      id: 'ev_noise_truck',
      title: '後門貨車司機的簽收單',
      tag: '雜訊・大門',
      noise: true,
      summary: '20:05 飯店廚房外燴冷凍車簽收單，進出動線為地下卸貨區，與獎品間完全無關。'
    },
    {
      id: 'ev_card_log',
      title: '門禁六號卡 20:09:12 由內開門',
      tag: '門禁・第二幕',
      noise: false,
      summary: '第二層抽屜借卡單核章為老陳，領用人為 36 號周柏翰；門禁顯示 20:06:51 刷入、20:09:12 由內開門。'
    },
    {
      id: 'ev_jialing_seal',
      title: '紅封條備用箱與耳機催促',
      tag: '口供・第二幕',
      noise: false,
      summary: '20:08 佳玲在台上頒十年獎；她補充耳機裡有人急催她先送紅盒，且獎品間備用箱原本貼著紅封條。'
    },
    {
      id: 'ev_reflection',
      title: '玻璃反光 20:09:12 身影',
      tag: '影像・第二幕',
      noise: false,
      summary: '林佑安主卡 20:09:12 彎腰瞬間，左側玻璃反光清楚拍到穿深色外套的周柏翰走出獎品間，拿牙齒撕雙面膠封鼓信封。'
    },
    {
      id: 'ev_withdraw',
      title: '撤場單 19:40 改周車',
      tag: '物證・第三幕',
      noise: false,
      summary: '舞台右側「時光信箱」撤場單上，原本的「主辦單位自取」早在 19:40 就被劃掉改成「周車」。'
    },
    {
      id: 'ev_envelope_452',
      title: '452 克雙面膠信封 0716 金條',
      tag: '秤重・第三幕',
      noise: false,
      summary: '時光信箱底層收件人「一年後的周柏翰」鼓信封，電子小秤測得 452 克（吻合 428 克金條＋信封），封口黏兩條雙面膠。'
    }
  ]
  let 已收證據 = new Set()

  // ===== 五大現場與實景熱點定義 =====
  const 房間定義 = {
    room: {
      name: '保全室',
      img: 'room',
      desc: '值班簿、對講機、後門監視器與第二層抽屜。',
      hotspots: () => {
        const list = [
          { id: 'room_book', label: '晚班值班簿', x: 43, y: 74, action: () => 查簿() },
          { id: 'room_radio', label: '對講機', x: 73, y: 72, action: () => 點對講機(), ringing: () => 階段 === '來電' },
          { id: 'room_cctv', label: '後門監視器', x: 81, y: 42, action: () => 點監視器() },
          { id: 'room_stage_tv', label: '宴會廳轉播', x: 58, y: 34, action: () => 點轉播() }
        ]
        if (完成一幕對質 || 幕次 >= 2) {
          list.push({ id: 'room_drawer', label: '第二層抽屜', x: 24, y: 74, action: () => 查抽屜() })
        }
        return list
      }
    },
    stage: {
      name: '主舞台',
      img: 'stage_empty',
      desc: '空紅絨禮盒、第八桌秀琴姐與場控音控台。',
      hotspots: () => [
        { id: 'stage_box', label: '空紅絨禮盒', x: 49, y: 58, action: () => 查空盒() },
        { id: 'stage_xiuqin', label: '第八桌秀琴姐', x: 24, y: 66, action: () => 問秀琴() },
        { id: 'stage_console', label: '場控音控台', x: 78, y: 52, action: () => 查音控台() }
      ]
    },
    gate: {
      name: '大門接駁區',
      img: 'jialing',
      desc: '許佳玲（42號）、顧車的老陳與後門貨車動線。',
      hotspots: () => [
        { id: 'gate_jialing', label: '許佳玲（42號）', x: 48, y: 54, action: () => 大門找佳玲() },
        { id: 'gate_laochen', label: '老陳（顧車中）', x: 22, y: 60, action: () => 大門找老陳() },
        { id: 'gate_truck', label: '後門貨車司機', x: 78, y: 64, action: () => 問貨車司機() }
      ]
    },
    booth: {
      name: '後廊錄影亭',
      img: 'booth',
      desc: '17號攝影師林佑安、錄影亭主卡與獎品間門禁。',
      hotspots: () => [
        { id: 'booth_lin', label: '林佑安（17號）', x: 56, y: 54, action: () => 問林佑安() },
        { id: 'booth_screen', label: '錄影亭主卡螢幕', x: 28, y: 46, action: () => 檢視反光錄影() },
        { id: 'booth_door', label: '獎品間門禁感應器', x: 79, y: 42, action: () => 查門禁與對質二() }
      ]
    },
    mailbox: {
      name: '舞台右側信箱區',
      img: 'mailbox',
      desc: '金色時光信箱、撤場單、電子小秤與周柏翰。',
      hotspots: () => [
        { id: 'mb_sheet', label: '時光信箱撤場單', x: 25, y: 62, action: () => 查撤場單() },
        { id: 'mb_scale', label: '電子小秤', x: 52, y: 70, action: () => 老陳破局() },
        { id: 'mb_zhou', label: '周柏翰（36號）', x: 74, y: 46, action: () => 信箱區對質周柏翰() }
      ]
    }
  }

  // ===== 持久化 Meta（4結局圖鑑）與 Checkpoint 存檔 =====
  function 讀Meta() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_META) || '{}')
      return {
        endings: raw.endings || {}, // { A: 'A1'/'A2', B: true, C: true, D: true }
        subA: raw.subA || {} // { A1: true, A2: true }
      }
    } catch {
      return { endings: {}, subA: {} }
    }
  }
  function 存Meta(meta) {
    try { localStorage.setItem(STORAGE_META, JSON.stringify(meta)) } catch {}
  }
  function 記錄結局(主類, 細項 = '') {
    const meta = 讀Meta()
    meta.endings[主類] = 細項 || true
    if (細項) meta.subA[細項] = true
    存Meta(meta)
    try {
      const k = 'tw_midnight_trilogy_v1'
      const d = JSON.parse(localStorage.getItem(k) || '{}')
      if (主類 === 'A') d.banquet = true
      localStorage.setItem(k, JSON.stringify(d))
    } catch {}
    更新封面按鈕()
  }
  function 已解鎖結局數() {
    const e = 讀Meta().endings
    return ['A', 'B', 'C', 'D'].filter(k => !!e[k]).length
  }

  function 存分歧點(cpId, 標籤) {
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_CP) || '{}')
      all[cpId] = {
        id: cpId,
        label: 標籤,
        savedAt: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
        幕次,
        目前房間,
        解鎖房間: [...解鎖房間],
        已查熱點: [...已查熱點],
        已收證據: [...已收證據],
        時間: 找('time').textContent,
        看過簽記, 接過主委, 辨認過42, 問過佳玲, 校對完成, 完成一幕對質,
        開過抽屜, 補問過佳玲, 問過林佑安, 抓到反光, 完成二幕對質,
        看過撤場單, 秤出452, 完成三幕對質,
        回看秒, 師父, 當眾, 澄清, 答覆, 校差
      }
      localStorage.setItem(STORAGE_CP, JSON.stringify(all))
      更新封面按鈕()
    } catch {}
  }

  function 讀所有分歧點() {
    try { return JSON.parse(localStorage.getItem(STORAGE_CP) || '{}') } catch { return {} }
  }

  function 載入分歧點(cpId) {
    const all = 讀所有分歧點()
    const cp = all[cpId]
    if (!cp) return false
    停播劇本()
    念('')
    啟音()
    找('cover').hidden = true
    找('pause').hidden = false
    找('btn-map').hidden = false
    找('btn-notebook').hidden = false
    找('trust-badge').hidden = false

    幕次 = cp.幕次
    目前房間 = cp.目前房間
    解鎖房間 = new Set(cp.解鎖房間 || ['room'])
    已查熱點 = new Set(cp.已查熱點 || [])
    已收證據 = new Set(cp.已收證據 || [])
    信任值 = 滿信任 // 回到分歧點自動補滿信任值
    看過簽記 = !!cp.看過簽記
    接過主委 = !!cp.接過主委
    辨認過42 = !!cp.辨認過42
    問過佳玲 = !!cp.問過佳玲
    校對完成 = !!cp.校對完成
    完成一幕對質 = !!cp.完成一幕對質
    開過抽屜 = !!cp.開過抽屜
    補問過佳玲 = !!cp.補問過佳玲
    問過林佑安 = !!cp.問過林佑安
    抓到反光 = !!cp.抓到反光
    完成二幕對質 = !!cp.完成二幕對質
    看過撤場單 = !!cp.看過撤場單
    秤出452 = !!cp.秤出452
    完成三幕對質 = !!cp.完成三幕對質
    回看秒 = cp.回看秒 || 5.0
    師父 = !!cp.師父
    當眾 = !!cp.當眾
    澄清 = !!cp.澄清
    答覆 = cp.答覆 || ''
    校差 = cp.校差 || 260

    更新信任顯示()
    更新筆記本UI()
    找('time').textContent = cp.時間 || '20:35'
    切房間(目前房間, false)
    改段('自由探索')
    說('', '')

    if (cpId === 'cp1') 第一幕雙證據對質()
    else if (cpId === 'cp2') 第二幕雙證據對質()
    else if (cpId === 'cp3') 第三幕雙證據對質()
    return true
  }

  // ===== 單一常駐語音引擎＋環境音（嚴守手機 PWA 硬規範 v0.3.1） =====
  const 語音機 = new Audio()
  語音機.preload = 'auto'
  let 靜音 = false
  let 音境 = null
  let 底噪增益 = null
  let 鐘計時 = 0

  function 調底噪(目標) {
    if (底噪增益 && 音境) 底噪增益.gain.setTargetAtTime(靜音 ? 0 : 目標, 音境.currentTime, 0.12)
  }
  語音機.addEventListener('play', () => 調底噪(0.013))
  語音機.addEventListener('pause', () => 調底噪(0.03))
  語音機.addEventListener('ended', () => 調底噪(0.03))

  function 啟音() {
    if (音境) { if (音境.state === 'suspended') 音境.resume(); return }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    音境 = new AC()
    const 長 = 音境.sampleRate * 2
    const 緩 = 音境.createBuffer(1, 長, 音境.sampleRate)
    const 資 = 緩.getChannelData(0)
    let 舊 = 0
    for (let i = 0; i < 長; i++) {
      const 白 = Math.random() * 2 - 1
      舊 = (舊 + 0.035 * 白) / 1.035
      資[i] = 舊 * 2.0
    }
    const 源 = 音境.createBufferSource(); 源.buffer = 緩; 源.loop = true
    const 濾 = 音境.createBiquadFilter(); 濾.type = 'lowpass'; 濾.frequency.value = 195
    底噪增益 = 音境.createGain(); 底噪增益.gain.value = 靜音 ? 0 : 0.03
    源.connect(濾); 濾.connect(底噪增益); 底噪增益.connect(音境.destination); 源.start()
  }

  function 播音(型) {
    if (靜音) return
    啟音()
    if (!音境) return
    const t = 音境.currentTime
    if (型 === 'paper' || 型 === 'drawer') {
      const len = 型 === 'drawer' ? 0.36 : 0.17
      const 長 = Math.floor(音境.sampleRate * len), 緩 = 音境.createBuffer(1, 長, 音境.sampleRate), 資 = 緩.getChannelData(0)
      for (let i = 0; i < 長; i++) 資[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / 長)
      const 源 = 音境.createBufferSource(); 源.buffer = 緩
      const 濾 = 音境.createBiquadFilter()
      濾.type = 型 === 'drawer' ? 'lowpass' : 'bandpass'
      濾.frequency.value = 型 === 'drawer' ? 520 : 1750
      const 增 = 音境.createGain(); 增.gain.setValueAtTime(0.15, t); 增.gain.exponentialRampToValueAtTime(0.001, t + len)
      源.connect(濾); 濾.connect(增); 增.connect(音境.destination); 源.start(t)
    } else if (型 === 'radio') {
      const 長 = Math.floor(音境.sampleRate * 0.11), 緩 = 音境.createBuffer(1, 長, 音境.sampleRate), 資 = 緩.getChannelData(0)
      for (let i = 0; i < 長; i++) 資[i] = (Math.random() * 2 - 1) * (1 - i / 長)
      const 噪 = 音境.createBufferSource(); 噪.buffer = 緩
      const 濾 = 音境.createBiquadFilter(); 濾.type = 'bandpass'; 濾.frequency.value = 2300
      const 噪增 = 音境.createGain(); 噪增.gain.setValueAtTime(0.08, t); 噪增.gain.exponentialRampToValueAtTime(0.001, t + 0.11)
      噪.connect(濾); 濾.connect(噪增); 噪增.connect(音境.destination); 噪.start(t)
      ;[1320, 1760].forEach((f, i) => {
        const 振 = 音境.createOscillator(), 增 = 音境.createGain()
        振.type = 'sine'; 振.frequency.setValueAtTime(f, t + 0.05 + i * 0.085)
        增.gain.setValueAtTime(0.06, t + 0.05 + i * 0.085); 增.gain.exponentialRampToValueAtTime(0.001, t + 0.13 + i * 0.085)
        振.connect(增); 增.connect(音境.destination); 振.start(t + 0.05 + i * 0.085); 振.stop(t + 0.14 + i * 0.085)
      })
    } else if (型 === 'click' || 型 === 'tick' || 型 === 'clock_tick') {
      const 振 = 音境.createOscillator(), 增 = 音境.createGain()
      振.type = 'triangle'
      振.frequency.setValueAtTime(型 === 'clock_tick' ? 1480 : 型 === 'tick' ? 540 : 920, t)
      增.gain.setValueAtTime(型 === 'clock_tick' ? 0.012 : 型 === 'tick' ? 0.035 : 0.055, t)
      增.gain.exponentialRampToValueAtTime(0.0008, t + (型 === 'clock_tick' ? 0.018 : 0.04))
      振.connect(增); 增.connect(音境.destination); 振.start(t); 振.stop(t + 0.045)
    } else if (型 === 'align') {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const 振 = 音境.createOscillator(), 增 = 音境.createGain()
        振.type = 'sine'; 振.frequency.setValueAtTime(f, t + i * 0.07)
        增.gain.setValueAtTime(0.08, t + i * 0.07); 增.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.32)
        振.connect(增); 增.connect(音境.destination); 振.start(t + i * 0.07); 振.stop(t + i * 0.07 + 0.34)
      })
    } else if (型 === 'wrong') {
      [210, 155].forEach((f, i) => {
        const 振 = 音境.createOscillator(), 增 = 音境.createGain()
        振.type = 'sawtooth'; 振.frequency.setValueAtTime(f, t + i * 0.11)
        const 濾 = 音境.createBiquadFilter(); 濾.type = 'lowpass'; 濾.frequency.value = 460
        增.gain.setValueAtTime(0.09, t + i * 0.11); 增.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.22)
        振.connect(濾); 濾.connect(增); 增.connect(音境.destination); 振.start(t + i * 0.11); 振.stop(t + i * 0.11 + 0.24)
      })
    } else if (型 === 'sting') {
      const 振 = 音境.createOscillator(), 增 = 音境.createGain()
      振.type = 'sawtooth'; 振.frequency.setValueAtTime(96, t); 振.frequency.exponentialRampToValueAtTime(40, t + 1.4)
      const 濾 = 音境.createBiquadFilter(); 濾.type = 'lowpass'; 濾.frequency.setValueAtTime(320, t); 濾.frequency.exponentialRampToValueAtTime(90, t + 1.4)
      增.gain.setValueAtTime(0.14, t); 增.gain.exponentialRampToValueAtTime(0.001, t + 1.5)
      振.connect(濾); 濾.connect(增); 增.connect(音境.destination); 振.start(t); 振.stop(t + 1.55)
    }
  }

  // 安全播放單一語音：換 src 前不設 currentTime=0、不呼叫 load()
  function 念(檔, 回調完成 = null, 回退毫秒 = 0) {
    語音機.onended = null
    語音機.onerror = null
    if (!檔) {
      語音機.pause()
      調底噪(0.03)
      return
    }
    if (靜音) {
      語音機.pause()
      if (回調完成 && 回退毫秒 > 0) {
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(回調完成, 回退毫秒)
      }
      return
    }
    const 本次序號 = 演出序號
    let 已回呼 = false
    const 觸發完成 = () => {
      if (已回呼 || 本次序號 !== 演出序號) return
      已回呼 = true
      語音機.onended = null
      語音機.onerror = null
      clearTimeout(劇情計時)
      回調完成?.()
    }
    語音機.pause()
    語音機.src = 檔 + '.mp3'
    if (回調完成) {
      語音機.onended = () => {
        // 語音播完後留 260ms 呼吸間隔再進下一句
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(觸發完成, 260)
      }
      語音機.onerror = () => {
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(觸發完成, Math.max(1500, 回退毫秒))
      }
    }
    const p = 語音機.play()
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (回調完成) {
          clearTimeout(劇情計時)
          劇情計時 = setTimeout(觸發完成, Math.max(1800, 回退毫秒))
        }
      })
    }
  }

  找('mute').onclick = () => {
    靜音 = !靜音
    找('mute').textContent = 靜音 ? '🔇 靜音' : '🔊 有聲'
    調底噪(語音機.paused ? 0.03 : 0.013)
    if (靜音) {
      語音機.pause()
      // 若正在播過場劇本，轉由定時器推進避免卡住
      if (進行中劇本 && 劇情索引 < 進行中劇本.length) {
        const 幕 = 進行中劇本[劇情索引]
        const 舊序 = 演出序號
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(() => {
          if (舊序 !== 演出序號 || !進行中劇本) return
          劇情索引++
          播劇本(進行中劇本, 進行中完成)
        }, (幕.秒 || 3) * 1000)
      }
    }
  }

  // ===== 鏡頭、切房動畫與視差 =====
  function 切鏡頭(名, 推進 = false) {
    Object.entries(鏡頭組).forEach(([k, el]) => {
      if (!el) return
      el.classList.toggle('active', k === 名)
      el.classList.toggle('zoom-in', k === 名 && 推進)
    })
  }

  function 切房間(roomId, 播轉場 = true, 新時間 = '') {
    if (!房間定義[roomId]) return
    const 執行切換 = () => {
      目前房間 = roomId
      const def = 房間定義[roomId]
      找('loc').textContent = def.name
      if (新時間) 找('time').textContent = 新時間
      切鏡頭(def.img)
      渲染熱點()
      更新底部提示()
      更新地圖UI()
    }
    if (!播轉場) {
      執行切換()
      return
    }
    const fade = 找('scene-fade')
    fade.classList.add('flash')
    setTimeout(() => {
      執行切換()
      fade.classList.remove('flash')
    }, 150)
  }

  function 解鎖並通知房間(roomId, 提示字 = '') {
    if (解鎖房間.has(roomId)) return
    解鎖房間.add(roomId)
    更新地圖UI()
    找('btn-map').classList.add('has-new')
    if (提示字) 顯示短提示(提示字)
  }

  window.addEventListener('pointermove', e => {
    if (階段 === '封面' || 框.open) return
    const px = ((e.clientX / innerWidth) - 0.5) * -12
    const py = ((e.clientY / innerHeight) - 0.5) * -8
    const activeImg = 鏡頭組[房間定義[目前房間]?.img || 'room']
    if (activeImg) {
      activeImg.style.setProperty('--px', px.toFixed(1) + 'px')
      activeImg.style.setProperty('--py', py.toFixed(1) + 'px')
    }
  })

  // ===== 信任值與筆記本管理 =====
  function 更新信任顯示(震動 = false) {
    const hearts = '❤️'.repeat(Math.max(0, 信任值)) + '🖤'.repeat(Math.max(0, 滿信任 - 信任值))
    const text = `${hearts} ${信任值}/${滿信任}`
    const badge = 找('trust-badge')
    badge.textContent = text
    if (找('confront-trust')) 找('confront-trust').textContent = '信任值：' + text
    if (震動) {
      badge.classList.remove('shake')
      void badge.offsetWidth
      badge.classList.add('shake')
    }
  }

  function 扣信任(原因配音, 觸發來源 = '') {
    信任值 = Math.max(0, 信任值 - 1)
    播音('wrong')
    更新信任顯示(true)
    if (信任值 <= 0) {
      if (框.open) 框.close()
      結局C_現場撤職(觸發來源)
      return true
    }
    if (原因配音) 念(原因配音)
    return false
  }

  function 收錄證據(evId) {
    if (已收證據.has(evId)) return false
    const item = 證據庫.find(x => x.id === evId)
    if (!item) return false
    已收證據.add(evId)
    播音('align')
    更新筆記本UI()
    找('btn-notebook').classList.add('has-new')
    return true
  }

  function 更新筆記本UI() {
    const n = 已收證據.size
    找('nb-count').textContent = `${n}/10`
    找('nb-drawer-count').textContent = `${n}/10`
    const list = 找('nb-list')
    const inlineList = 找('inline-nb-list')
    if (n === 0) {
      list.innerHTML = '<div class="nb-empty">目前尚未收錄證物或口供。請在各現場翻查物件並與相關人士交談。</div>'
      inlineList.innerHTML = '<div class="nb-empty">尚無已收錄證據。</div>'
      return
    }
    const items = 證據庫.filter(ev => 已收證據.has(ev.id))
    list.replaceChildren(...items.map(ev => {
      const card = document.createElement('article')
      card.className = 'nb-card' + (ev.noise ? ' noise' : '')
      card.innerHTML = `<div class="nb-card-head"><span class="nb-card-title">${ev.title}</span><span class="nb-tag">${ev.tag}</span></div><p>${ev.summary}</p>`
      return card
    }))
    inlineList.replaceChildren(...items.map(ev => {
      const div = document.createElement('div')
      div.className = 'inline-nb-item'
      div.innerHTML = `<b>${ev.title}（${ev.tag}）</b><span>${ev.summary}</span>`
      return div
    }))
  }

  function 更新地圖UI() {
    const grid = 找('map-grid')
    grid.replaceChildren(...Object.entries(房間定義).map(([id, def]) => {
      const unlocked = 解鎖房間.has(id)
      const isCur = 目前房間 === id
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'map-room-btn' + (isCur ? ' current' : '') + (!unlocked ? ' locked' : '')
      btn.disabled = !unlocked
      btn.innerHTML = `<div class="map-room-top"><span>${isCur ? '📍 ' : unlocked ? '🚪 ' : '🔒 '}${def.name}</span><span>${isCur ? '目前位置' : unlocked ? '前往 →' : '未解鎖'}</span></div><span class="map-room-desc">${unlocked ? def.desc : '隨辦案進度解鎖此現場'}</span>`
      btn.onclick = () => {
        if (!unlocked) return
        找('map-drawer').hidden = true
        找('btn-map').classList.remove('has-new')
        if (id !== 目前房間) {
          播音('click')
          切房間(id, true)
        }
      }
      return btn
    }))
  }

  // ===== 實景熱點渲染（無發光劇透） =====
  function 渲染熱點() {
    const 顯示 = !['封面', '交班', '開獎', '接聽'].includes(階段)
    熱點區.hidden = !顯示
    if (!顯示) return
    const def = 房間定義[目前房間]
    if (!def) return
    熱點區.replaceChildren(...def.hotspots().map(h => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'hotspot' + (已查熱點.has(h.id) ? ' checked' : '') + (h.ringing?.() ? ' ringing' : '')
      btn.style.left = h.x + '%'
      btn.style.top = h.y + '%'
      btn.innerHTML = `<span class="dot"></span><span class="tag">${h.label}</span>`
      btn.onclick = () => {
        if (框.open) return
        關閉抽屜()
        已查熱點.add(h.id)
        btn.classList.add('checked')
        h.action()
      }
      return btn
    }))
  }

  function 關閉抽屜() {
    找('notebook-drawer').hidden = true
    找('map-drawer').hidden = true
  }

  function 說(誰, 話) {
    找('caption').hidden = !話
    找('who').textContent = 誰
    找('line').textContent = 話
  }

  function 顯示短提示(文) {
    找('hint').textContent = 文
  }

  // 底部提示列：僅呈現當前局勢，不直接劇透下一步答案；卡關才點 💡 提示
  function 更新底部提示() {
    const actBtn = 找('act')
    actBtn.hidden = true
    if (階段 === '探索') {
      找('hint').textContent = '開獎倒數一分鐘。自由查看保全室，或盯著宴會廳轉播。'
    } else if (階段 === '來電') {
      找('hint').textContent = '舞台開出空盒！桌上的對講機正在閃紅燈。'
    } else if (階段 === '自由探索') {
      if (幕次 === 1) {
        if (!辨認過42 || !校對完成) {
          找('hint').textContent = `【第一幕・搜查中】目前位於「${房間定義[目前房間].name}」，可開 🗺️ 地圖切換現場或 📓 筆記核對時間。`
        } else {
          找('hint').textContent = '第一幕關鍵證據已齊全！可隨時向老陳提交雙證據並簽入值班簿。'
          actBtn.textContent = '⚖️ 進行第一幕對質'
          actBtn.hidden = false
          actBtn.onclick = () => 第一幕雙證據對質()
        }
      } else if (幕次 === 2) {
        if (!開過抽屜 || !補問過佳玲 || !抓到反光) {
          找('hint').textContent = `【第二幕・借卡追蹤】目前位於「${房間定義[目前房間].name}」，善用 🗺️ 地圖往返各現場追查 20:08 進出者。`
        } else {
          找('hint').textContent = '第二幕線索已齊全！可隨時發起獎品間進出者雙證據對質。'
          actBtn.textContent = '⚖️ 進行第二幕對質'
          actBtn.hidden = false
          actBtn.onclick = () => 第二幕雙證據對質()
        }
      } else if (幕次 === 3) {
        if (!看過撤場單 || !秤出452) {
          找('hint').textContent = `【第三幕・時光信箱】目前位於「${房間定義[目前房間].name}」，在信箱區蒐齊撤場與秤重證據。`
        } else {
          找('hint').textContent = '終極鐵證已就位！當面與周柏翰進行第三幕雙證據對質。'
          actBtn.textContent = '⚖️ 終極雙證據對質'
          actBtn.hidden = false
          actBtn.onclick = () => 第三幕雙證據對質()
        }
      }
    } else if (階段 === '終局') {
      找('hint').textContent = '本輪案件已結案，可開啟 ☰ 選單查看結局圖鑑、真相檔案室或跳回分歧點。'
      actBtn.textContent = '🔀 結局圖鑑'
      actBtn.hidden = false
      actBtn.onclick = () => 開啟結局圖鑑()
    }
  }

  function 模糊提示內容() {
    if (階段 === '探索') return '老陳剛剛提醒你留好八點簽名的重量紀錄，桌上還有值班簿與宴會廳轉播。'
    if (階段 === '來電') return '對講機正在閃紅燈，先接聽主委的電話。'
    if (幕次 === 1) {
      if (!辨認過42) return '秀琴姐提到送盒的女生嫌盒子很輕。回保全室調閱後門監視器，停在看清胸牌號碼的那一格。'
      if (!問過佳玲) return '透過對講機或地圖前往「大門接駁區」，找 42 號許佳玲問清楚她拿盒子的狀況。'
      if (!校對完成) return '翻開保全室「晚班值班簿」比對磅單與後門時間，再去監視器主機把快掉的磅秤時鐘校正對齊。'
      return '證據齊了！翻看 📓 筆記本裡「20:08 校正紀錄」與「20:13 後門錄影」，回保全室對講機或按下方按鈕進行對質。'
    }
    if (幕次 === 2) {
      if (!開過抽屜) return '老陳說借卡單在保全室「第二層抽屜」裡，回去拉開看看誰核的章。'
      if (!補問過佳玲) return '開 🗺️ 地圖去「大門接駁區」補問許佳玲 20:08 的行蹤與獎品間細節。'
      if (!問過林佑安) return '開 🗺️ 地圖去「後廊錄影亭」攔住 17 號攝影師林佑安，看他要清的是哪一張卡。'
      if (!抓到反光) return '在「後廊錄影亭」檢視林佑安主卡螢幕，把時間軸拉到門禁紀錄「20:09:12」附近，注意左側玻璃反光！'
      return '門禁六號卡與 20:09:12 玻璃反光已經對上了！去獎品間門禁感應器或按下方按鈕進行第二幕對質。'
    }
    if (幕次 === 3) {
      if (!看過撤場單) return '開 🗺️ 地圖到「舞台右側信箱區」，先檢查貼在郵筒旁的時光信箱撤場單。'
      if (!秤出452) return '用信箱區的「電子小秤」逐一秤重底層可疑牛皮信封，找出重量異常的那一封。'
      return '撤場單的改動時間加上 452 克鼓信封就是鐵證！點周柏翰或按下方按鈕正面對質。'
    }
    return '善用 📓 筆記本核對每個時間點與重量，真相就藏在矛盾裡。'
  }

  function 改段(下段) {
    clearTimeout(劇情計時)
    階段 = 下段
    const 演出中 = ['交班', '開獎'].includes(階段)
    const 遊玩中 = !['封面', '交班', '開獎', '接聽'].includes(階段)
    找('skip').hidden = !演出中
    找('next-line').hidden = !演出中
    找('foot').hidden = !遊玩中
    找('btn-map').hidden = !遊玩中
    找('btn-notebook').hidden = !遊玩中
    找('trust-badge').hidden = 階段 === '封面'
    更新底部提示()
    渲染熱點()
  }

  // ===== 通用對話框控制（內建筆記本速查與高對比按鈕樣式） =====
  function 對話(來源, 標題, 內容, 選項, 設定 = {}) {
    for (const id of ['video', 'sync', 'receipt', 'confront-box', 'extra-view', 'inline-nb']) {
      找(id).hidden = true
    }
    框.classList.remove('wide', 'call', 'still', 'statement')
    if (設定.call || (/主委|老陳|許佳玲|林佑安|周柏翰|秀琴|司機|保全頻道|大門|對質|第三幕|第八場/.test(來源) && !/筆跡|主卡|監視器|圖鑑|檔案室/.test(來源))) {
      框.classList.add('call')
    }
    if (設定.wide) 框.classList.add('wide')
    if (設定.statement) 框.classList.add('statement')
    if (設定.still) 框.classList.add('still')

    // 對話框右上角提供一鍵翻看筆記本（只要已收錄至少 1 條證據即可使用）
    const nbToggle = 找('panel-nb-toggle')
    nbToggle.hidden = 已收證據.size === 0 || !!設定.hideNbBtn
    nbToggle.textContent = '📓 翻看筆記本'

    找('source').textContent = 來源
    找('title').textContent = 標題
    找('detail').textContent = 內容

    找('actions').replaceChildren(...選項.map(opt => {
      const [文字, 動作, 樣式類] = opt
      const 鍵 = document.createElement('button')
      鍵.type = 'button'
      鍵.textContent = 文字
      if (樣式類) 鍵.classList.add(樣式類)
      鍵.onclick = () => {
        念('')
        if (!設定.keepOpen) 框.close()
        動作?.()
      }
      return 鍵
    }))

    if (!框.open) 框.showModal()
    框.scrollTop = 0
  }

  找('panel-nb-toggle').onclick = () => {
    const box = 找('inline-nb')
    box.hidden = !box.hidden
    找('panel-nb-toggle').textContent = box.hidden ? '📓 翻看筆記本' : '📓 收合筆記本'
    播音('paper')
  }
  找('inline-nb-close').onclick = () => {
    找('inline-nb').hidden = true
    找('panel-nb-toggle').textContent = '📓 翻看筆記本'
  }

  // ===== 過場電影劇本播放器（onended 驅動＋演出序號防重疊） =====
  const 交班腳本 = [
    { 鏡: 'laochen', 誰: '老陳　／　帶你入行的師父', 話: '欸，筆要掉了。', 秒: 2.5, 音: 'v_laochen_01' },
    { 鏡: 'room',    誰: '你　／　拿起「寫給明年的我」', 話: '陳先生，您有一封來自去年的信。內容是空的。', 秒: 6.0, 音: 'v_you_01' },
    { 鏡: 'laochen', 誰: '老陳', 話: '我月底就退休了。明年誰拿給我？', 秒: 3.4, 音: 'v_laochen_02' },
    { 鏡: 'room',    誰: '你', 話: '我拿去給你啊。', 秒: 2.0, 音: 'v_you_02' },
    { 鏡: 'room',    誰: '老陳　／　指著螢幕', 話: '投信那個是場控周柏翰。他還問我，退休要不要去幫他搬音響。', 秒: 5.5, 音: 'v_laochen_03' },
    { 鏡: 'room',    誰: '大門　／　無線電', 話: '陳大哥，兩台遊覽車卡住了！', 秒: 3.6, 音: 'v_gate_01', 效: 'radio' },
    { 鏡: 'laochen', 誰: '老陳', 話: '等一下主委來拿單，一定會問你八點金條在不在。', 秒: 4.1, 音: 'v_laochen_04' },
    { 鏡: 'laochen', 誰: '你', 話: '我看他把盒子放上去，六百二十八克。裡面我沒看到。', 秒: 6.2, 音: 'v_you_03' },
    { 鏡: 'laochen', 誰: '老陳　／　點著值班簿', 話: '對。你看見什麼，就簽什麼。', 秒: 3.0, 音: 'v_laochen_05' },
    { 鏡: 'room',    誰: '老陳　／　推門離開', 話: '我去大門顧車。幫我看著台上，頭獎快開了。', 秒: 4.3, 音: 'v_laochen_06' }
  ]

  const 開獎腳本 = [
    { 鏡: 'stage_happy', 誰: '主持人　／　松月廳舞台', 話: '今晚壓軸純金條，即將揭曉！', 秒: 3.8, 音: 'v_host_01' },
    { 鏡: 'stage_happy', 誰: '主持人　／　松月廳舞台', 話: '恭喜第八桌！秀琴姐，兩隻手喔，這個很重！', 秒: 5.8, 音: 'v_host_02' },
    { 鏡: 'stage_happy', 誰: '秀琴　／　第八桌', 話: '幫我錄直的。我媽要看。', 秒: 3.5, 音: 'v_xiuqin_01' },
    { 鏡: 'stage_empty', 誰: '現場　／　紅盒掀開', 話: '（絲絨內襯空無一物。主委拇指僵住，台下安靜了一秒。）', 秒: 3.2, 推: true, 效: 'sting' },
    { 鏡: 'stage_empty', 誰: '主委　／　壓下盒蓋轉向場控', 話: '柏翰，先放影片。', 秒: 2.5, 推: true, 音: 'v_chair_01' }
  ]

  function 停播劇本() {
    演出序號++
    clearTimeout(劇情計時)
    進行中劇本 = null
    進行中完成 = null
    念('')
  }

  function 播劇本(清單, 完成動作) {
    演出序號++
    clearTimeout(劇情計時)
    進行中劇本 = 清單
    進行中完成 = 完成動作
    if (劇情索引 >= 清單.length) {
      進行中劇本 = null
      進行中完成 = null
      完成動作()
      return
    }
    const 本次序號 = 演出序號
    const 幕 = 清單[劇情索引]
    切鏡頭(幕.鏡, !!幕.推)
    說(幕.誰, 幕.話)
    if (幕.效) 播音(幕.效)
    const 進下一句 = () => {
      if (本次序號 !== 演出序號) return
      劇情索引++
      播劇本(清單, 完成動作)
    }
    if (幕.音) {
      念(幕.音, 進下一句, (幕.秒 || 3.5) * 1000)
    } else {
      劇情計時 = setTimeout(進下一句, (幕.秒 || 3.0) * 1000)
    }
  }

  function 結束交班() {
    停播劇本()
    切房間('room', false, '20:27')
    改段('探索')
    說('', '')
  }

  function 獎() {
    停播劇本()
    改段('開獎')
    if (!重看) 找('time').textContent = '20:28'
    找('loc').textContent = '主舞台直播'
    劇情索引 = 0
    播劇本(開獎腳本, 結束開獎)
  }

  function 結束開獎() {
    停播劇本()
    切房間('room', false)
    解鎖並通知房間('stage')
    if (重看) {
      改段(重看)
      重看 = false
      說('', '')
    } else {
      改段('來電')
      播音('radio')
      說('主委　／　對講機呼叫中', '保全室？聽得到嗎？')
      念('v_chair_02')
    }
  }

  // ===== 雙用途動態錄影回放引擎（含手機大面積微調鍵） =====
  const 可辨走廊 = () => 秒 >= 3.75 && 秒 <= 6.4
  const 可辨反光 = () => 秒 >= 5.2 && 秒 <= 6.8 // 對應 20:09:12
  function 走廊時間() { return '20:13:' + String(Math.floor(回看秒 + 1)).padStart(2, '0') }

  function 顯影() {
    const ctx = 影像.getContext('2d')
    const W = 影像.width, H = 影像.height
    ctx.fillStyle = '#071215'; ctx.fillRect(0, 0, W, H)

    if (影片模式 === 'corridor') {
      if (走廊圖.complete && 走廊圖.naturalWidth > 0) {
        const 特寫 = !放映 && 可辨走廊()
        const 進度 = (秒 - 4.8) / 4.8
        ctx.save()
        if (特寫) {
          ctx.translate(W / 2, H / 2); ctx.scale(1.95, 1.95); ctx.translate(-W * 0.455, -H * 0.46)
        } else {
          ctx.translate(W / 2 - 進度 * 64, H / 2 + (放映 ? Math.sin(秒 * 10) * 2 : 0)); ctx.scale(1.16, 1.16); ctx.translate(-W / 2, -H / 2)
        }
        ctx.drawImage(走廊圖, 0, 0, W, H)
        ctx.restore()
        if (!特寫 && (秒 < 2.2 || 秒 > 7.1)) {
          ctx.fillStyle = 'rgba(4,12,15,.44)'; ctx.fillRect(0, 0, W, H)
        }
      }
      找('stamp').textContent = '20:13:' + String(Math.floor(秒 + 1)).padStart(2, '0')
    } else {
      const 是反光幀 = 秒 >= 4.8
      const 圖 = 是反光幀 ? 反光圖 : 亭圖
      if (圖.complete && 圖.naturalWidth > 0) {
        const 放大反光 = !放映 && 可辨反光()
        ctx.save()
        if (放大反光) {
          ctx.translate(W / 2, H / 2); ctx.scale(1.85, 1.85); ctx.translate(-W * 0.30, -H * 0.48)
        }
        ctx.drawImage(圖, 0, 0, W, H)
        ctx.restore()
      }
      const 總秒 = Math.floor(8 * 3600 + 8 * 60 + 50 + 秒 * 4)
      const mm = String(Math.floor((總秒 % 3600) / 60)).padStart(2, '0')
      const ss = String(總秒 % 60).padStart(2, '0')
      找('stamp').textContent = `20:${mm}:${ss}`
    }
    軸.value = 秒.toFixed(2)
    找('toggle').textContent = 放映 ? '暫停' : '播放'
  }

  function 提示錄影() {
    const 文 = 找('detail')
    if (影片模式 === 'corridor') {
      if (放映) 文.textContent = '觀察走過後門的人。可點畫面暫停，或用滑桿／下方微調鍵找看清胸牌的一格。'
      else if (可辨走廊()) 文.textContent = '已停格拉近！看清胸牌「42 號」了，按下方按鈕收錄證據並報給老陳。'
      else 文.textContent = 秒 < 3.75 ? '還沒走到鏡頭前。試著按 [+0.2s] [+1.0s] 或往右拖動時間軸。' : '已經走遠了。試著按 [-0.2s] [-1.0s] 或往左拖回剛出門的區段。'
    } else {
      if (放映) 文.textContent = '對照門禁「20:09:12 由內開門」，留意林佑安彎腰時左側玻璃展示櫃的反光。'
      else if (可辨反光()) 文.textContent = '20:09:12！左側玻璃反光清楚照出獎品間門口走出的人，按下方按鈕親手抓出破綻。'
      else 文.textContent = '這個時間點他的身體擋住了玻璃反光，用滑桿或微調鍵停在「20:09:12」附近。'
    }
  }

  軸.oninput = () => { 秒 = Number(軸.value); 放映 = false; 播音('tick'); 顯影(); 提示錄影() }
  找('toggle').onclick = () => { if (秒 >= 8) 秒 = 0; 放映 = !放映; 播音('click'); 顯影(); 提示錄影() }
  document.querySelectorAll('.nudge-btn').forEach(btn => {
    btn.onclick = () => {
      const delta = Number(btn.dataset.nudge)
      秒 = Math.max(0, Math.min(8, Number((秒 + delta).toFixed(2))))
      放映 = false
      播音('tick')
      顯影()
      提示錄影()
    }
  })

  影像.onclick = () => {
    if (框.classList.contains('still')) return
    if (影片模式 === 'corridor' && !放映 && 可辨走廊() && !辨認過42) { 念(''); 框.close(); 辨認(); return }
    if (影片模式 === 'booth' && !放映 && 可辨反光()) { 念(''); 框.close(); 確認反光(); return }
    找('toggle').click()
  }

  function 錄影() {
    影片模式 = 'corridor'
    const 需辨認 = !辨認過42
    對話('監視器　02　／　後台出口', '誰抱著紅盒？', '拖動時間軸或用微調按鈕，找出能辨識胸牌的畫面並停格。', [
      [需辨認 ? '確認這張畫面，報給老陳' : '重溫完成，返回', 需辨認 ? 辨認 : null, 'btn-primary'],
      ...(需辨認 ? [['先回保全室']] : [])
    ], { wide: true })
    找('video').hidden = false
    秒 = 需辨認 ? 0 : 回看秒
    放映 = 需辨認
    顯影()
    提示錄影()
  }

  function 辨認() {
    if (!可辨走廊()) {
      const 原秒 = 秒
      錄影()
      秒 = 原秒; 放映 = false; 顯影(); 提示錄影()
      return
    }
    回看秒 = 秒
    辨認過42 = true
    收錄證據('ev_cctv_42')
    解鎖並通知房間('gate', '已解鎖新現場：大門接駁區（可透過 🗺️ 地圖前往）')
    找('time').textContent = '20:30'
    改段('自由探索')
    問佳玲選擇方式()
  }

  // ===== 磅秤校時（含手機單手微調大按鈕） =====
  const 紙條 = '19:58　金條 428 克　＋　空盒 200 克\n編號末四碼　0716\n20:00　含盒 628 克　　　核對人　你'
  const 磅單 = '20:12:20　　628 → 200 克\n20:16:40　　200 → 0 克'

  function 時刻(秒數) {
    return '20:' + String(Math.floor(秒數 / 60)).padStart(2, '0') + ':' + String(秒數 % 60).padStart(2, '0')
  }

  function 更新秤() {
    const d = Number(找('offset').value)
    if (d === 260 && 校差 !== 260) 播音('align')
    else if (d !== 校差) 播音('tick')
    校差 = d
    找('check').textContent = d === 260 ? '✔ 兩台時鐘已完全對齊！（快了 4 分 20 秒）' : d < 260 ? '磅秤還快，往右調或按 [+60s] [+10s]。' : '磅秤慢了，往左調或按 [-60s] [-10s]。'
    找('sync').classList.toggle('aligned', d === 260)
    const s = 19 * 3600 + 54 * 60 + 20 - d
    找('clock').textContent = new Date(s * 1000).toISOString().slice(11, 19)
    找('delta').textContent = `往前調 ${Math.floor(d / 60)} 分 ${d % 60} 秒（${d} 秒）`
    找('result').textContent = 時刻(740 - d) + '　628 → 200 克\n' + 時刻(1000 - d) + '　200 → 0 克'
  }
  找('offset').oninput = 更新秤
  document.querySelectorAll('.sync-nudge-btn').forEach(btn => {
    btn.onclick = () => {
      const delta = Number(btn.dataset.sync)
      const next = Math.max(0, Math.min(480, Number(找('offset').value) + delta))
      找('offset').value = next
      更新秤()
    }
  })

  function 校準() {
    對話('設備試音　／　兩台時鐘', '把大廳時鐘與磅秤對齊', '大廳報時 19:50:00 的同一刻，磅秤顯示 19:54:20。拖動滑桿或點擊下方微調按鈕，將兩邊對齊。', [
      ['確認校時並收錄證據', () => {
        校差 = Number(找('offset').value)
        if (校差 !== 260) { 校準(); 找('offset').focus(); return }
        校對完成 = true
        收錄證據('ev_scale_sync')
        找('time').textContent = '20:35'
        更新底部提示()
        對話('校時完成　／　已記入筆記本', '20:08:00　秤上少了 428 克', '校正後真相浮現：20:08:00 秤上就從 628 克掉到 200 克，20:12:20 才整個被抱離展示台。\n\n老陳在對講機那頭等著你提出雙證據並簽入值班簿。', [
          ['立刻向老陳提交雙證據對質', () => 第一幕雙證據對質(), 'btn-primary'],
          ['先繼續在各現場自由探索']
        ])
      }, 'btn-primary'],
      ['回查後門走廊影像', () => 錄影()],
      ['先返回保全室']
    ])
    找('sync').hidden = false
    找('offset').value = 校差
    更新秤()
  }

  // ===== 第一幕各現場互動 =====
  function 點轉播() {
    if (階段 === '探索' && !看過簽記) {
      return 對話('松月廳　／　台側準備中', '「第八桌，請稍等一下！」', '燈光還沒轉過去。桌上那張秤單，老陳說等一下主委會來拿。', [
        ['趁現在翻值班簿看簽名紀錄', () => 查簿(), 'btn-primary'],
        ['直接看開獎直播', () => 獎()],
        ['先看看別處']
      ])
    }
    if (階段 === '探索') return 獎()
    重看 = 階段
    獎()
  }

  function 點對講機() {
    if (階段 === '來電') {
      停播劇本()
      改段('接聽')
      切鏡頭('stage_empty')
      說('主委　／　壓低聲音', '我手上這盒……是空的。')
      念('v_chair_03')
      劇情計時 = setTimeout(() => {
        切房間('room', false)
        改段('來電')
        說('', '')
        接電話()
      }, 2200)
      return
    }
    if (幕次 === 1 && 辨認過42 && !問過佳玲) return 問佳玲選擇方式()
    if (幕次 === 1 && 辨認過42 && 校對完成 && !完成一幕對質) return 第一幕雙證據對質()
    if (幕次 === 2 && 開過抽屜 && 補問過佳玲 && 抓到反光 && !完成二幕對質) return 第二幕雙證據對質()
    if (幕次 === 3 && 看過撤場單 && 秤出452 && !完成三幕對質) return 第三幕雙證據對質()
    對話('保全頻道', 答覆 ? '已通話紀錄' : '老陳的交代', 答覆 || '「你看見什麼，就簽什麼。多去幾個現場看看，別急著下結論。」', [['放下對講機']])
  }

  function 點監視器() {
    if (階段 === '探索' || 階段 === '來電') {
      return 對話('錄影索引', '後門　／　展示台', '老陳留了便條：「送獎品的人走後門。設備試音的片子先別清。」', [['返回']])
    }
    對話('監視器主機', '選擇要檢視的項目', '你站在雙螢幕主機前，可以調閱後門 02 號錄影，或核對設備試音時鐘。', [
      ['調閱後門監視器（20:13 走廊）', () => 錄影(), 'btn-primary'],
      ['核對設備試音與磅秤時鐘', () => 校準()],
      ['離開主機']
    ])
  }

  function 接電話(答過 = false) {
    播音('radio')
    切鏡頭('stage_empty')
    if (!看過簽記) {
      看過簽記 = true
      收錄證據('ev_weight_sign')
      念('v_chair_04')
      對話('主委　／　通話中', '「你八點簽名時有開盒嗎？」', '你低頭翻到那一頁。主委把闔著的紅盒放上展示台，你隔著螢幕看見秤的數字，沒有看見裡面。', [
        ['「沒開。我只看過重量。」', () => 接電話(true), 'btn-primary']
      ])
      找('receipt').hidden = false; 找('receipt').textContent = 紙條
      return
    }
    念('v_chair_03')
    對話('主委　／　擴音已開', '「我手上這盒是空的。」', (答過 ? '「好，我知道你沒開。」' : '「你八點簽名的時候，有打開看嗎？」你說沒有。') + '\n\n話筒裡有人催他快點。\n\n「董事長就在旁邊。你就跟我說，八點金條還在，對吧？」', [
      ['請老陳當著大家的面作證', () => 答話(true)],
      ['自己回答「我只能保證秤上是 628 克」', () => 答話(false)]
    ])
  }

  function 答話(求助) {
    師父 = 求助
    接過主委 = true
    切鏡頭(師父 ? 'laochen' : 'stage_empty')
    念(師父 ? 'v_laochen_07' : 'v_chair_05')
    對話(師父 ? '老陳　／　大門' : '主委　／　關掉擴音', 師父 ? '「要問，先問我。」' : '「是我沒讓他開。」',
      (師父 ? '「規矩我教的。那張單只記重量。」\n倒車警示燈還在閃，那頭沒人再催你。' : '主委轉向董事長，替你把話說完。') +
      '\n\n秀琴湊近話筒。\n「剛剛送來的妹妹呢？她說這個很輕，叫我一隻手拿就好。」\n\n場控周柏翰說她剛報完工時，正要去搭車。', [
        ['立刻調出後門錄影', () => { 切房間('room', false, '20:29'); 改段('自由探索'); 錄影() }, 'btn-primary'],
        ['先自由探索保全室與主舞台', () => { 切房間('room', false, '20:29'); 改段('自由探索') }]
      ])
  }

  function 問佳玲選擇方式() {
    播音('radio')
    念('v_laochen_08')
    對話('老陳　／　大門　·　停格 ' + 走廊時間(), '「四十二號？她就在車門邊。」', '你把胸牌報給老陳。他在名冊上找到許佳玲。車上坐滿了她的同事。\n「你要我怎麼叫她？」', [
      ['請她到旁邊接電話，別喊名字', () => 談話(false)],
      ['當眾叫住她，讓車等一下', () => 談話(true)],
      ['先別喊，我再去別處看看']
    ], { still: true })
    找('video').hidden = false; 影片模式 = 'corridor'; 秒 = 回看秒; 放映 = false; 顯影()
  }

  function 談話(公開) {
    切鏡頭('jialing')
    當眾 = 公開
    問過佳玲 = true
    if (公開) {
      念('v_jialing_01')
      答覆 = '「整車的人都在拍我。我拿起來的時候就很輕。你們自己查。」'
      對話('許佳玲　／　車門邊', '「你一定要這樣叫我嗎？」', 答覆 + '\n\n她掛了電話。老陳傳訊息說，她暫時不願意進保全室。', [
        ['回保全室翻值班簿查磅單', () => { 切房間('room', true, '20:31'); 查簿() }, 'btn-primary'],
        ['留在大門接駁區看看', () => 切房間('gate', false, '20:31')]
      ])
    } else {
      念('v_jialing_02')
      對話('許佳玲　／　大門外', '「喂？對不起。」', '你還沒開口，她就接著說。\n\n「我知道要兩個人去領。我有等，可是耳機一直叫，說主委改了，先送台側，簽名回來補。」', [
        ['「是誰在耳機裡叫妳？」', () => 證詞(true)],
        ['「妳拿起來的時候，有什麼不對？」', () => 證詞(false)]
      ])
    }
  }

  function 證詞(來源) {
    切鏡頭('jialing')
    念(來源 ? 'v_jialing_03' : 'v_jialing_04')
    答覆 = (來源 ? '「主持、場控、道具都在那條線。你要我猜，我一定會猜錯。」\n\n' : '「輕得嚇人。我本來還怕自己搬不動。」\n\n') + '「我兩手去捧，差點撞到下巴。我還問柏翰哥是不是兌換券。他說，妳總算聰明一次。」'
    對話('許佳玲　／　大門接駁區', '「你們不會真的放金條吧？」', 答覆, [
      ['回保全室查值班簿與磅單', () => { 切房間('room', true, '20:31'); 查簿() }, 'btn-primary'],
      ['留在大門接駁區繼續搜查', () => 切房間('gate', false, '20:31')]
    ])
  }

  function 查簿() {
    播音('paper')
    看過簽記 = true
    收錄證據('ev_weight_sign')
    const 選項 = [['放回桌上']]
    if (階段 === '探索') {
      選項.unshift(['夾好秤單，抬頭看開獎', () => 獎(), 'btn-primary'])
    } else if (幕次 === 1 && !校對完成) {
      選項.unshift(['掀起磅單，看看背面老陳的筆跡', () => {
        對話('老陳的筆跡', '「這台又快了。」', '「聽整點前的試音。」\n\n你想起主機留有大廳試音時的畫面。要是兩台設備時間不同，得先對準才知道誰先誰後。', [
          ['前往監視器主機校對時鐘', () => 校準(), 'btn-primary'],
          ['先返回保全室']
        ])
      }, 'btn-primary'])
    } else if (幕次 === 1 && 辨認過42 && 校對完成 && !完成一幕對質) {
      選項.unshift(['向老陳提交雙證據並簽入值班簿', () => 第一幕雙證據對質(), 'btn-primary'])
    }
    const 顯示磅單 = 接過主委 || 辨認過42 || 校對完成
    對話('松月廳　／　晚班值班簿', 顯示磅單 ? '驗收簽名與磅秤本機紀錄' : '你簽的是重量',
      顯示磅單 ? '你把八點的驗收單和磅秤本機列印的紀錄並排放好。\n（如果時間和後門錄影兜不起來，記得檢查背面備註。）' : '主委把闔著的盒子放上展示台。你沒有看見裡面。',
      選項)
    找('receipt').hidden = false
    找('receipt').textContent = 紙條 + (顯示磅單 ? '\n─────────────\n磅秤本機紀錄\n' + 磅單 : '') + (校對完成 ? '\n─────────────\n已校正（大廳時間）：\n20:08:00　628 → 200 克\n20:12:20　200 → 0 克' : '')
  }

  // 主舞台探索熱點
  function 查空盒() {
    念('v_v14_chair_01')
    對話('主委　／　主舞台', '「別拖太久，董事長還在等結論！」', '紅絲絨禮盒內襯壓痕還很新，單盒淨重 200 克。主委壓低聲音催促你趕快給出一個能向高層交代的說法。', [['記下空盒狀態，繼續查案']])
  }

  function 問秀琴() {
    念('v_xiuqin_02')
    const 新增 = 收錄證據('ev_noise_xiuqin')
    對話('第八桌　／　秀琴姐', '「妹妹真的說很輕，叫我單手拿就好！」', '秀琴把剛才錄的直式手機影片給你看：畫面裡只拍到主持人開玩笑說「很重」以及盒蓋掀開瞬間，沒有拍到後台。\n' + (新增 ? '\n（已收錄至辦案筆記本：秀琴姐的手機直式錄影）' : ''), [['謝過秀琴姐，繼續調查']])
  }

  function 查音控台() {
    對話('主舞台側邊　／　場控音控台', '全場耳機都在同一條頻道', '桌上貼著對講頻道表：主持、場控（周柏翰）、道具與部分工讀生共用「Ch-2 舞台執行線」。任何在線上的幹部都能直接發指令。', [['記下頻道資訊']])
  }

  // 大門接駁區探索熱點
  function 大門找佳玲() {
    if (幕次 === 1 && !問過佳玲) {
      問佳玲選擇方式()
      return
    }
    if (幕次 >= 2 && !補問過佳玲) {
      補問過佳玲 = true
      收錄證據('ev_jialing_seal')
      念('v_v14_jialing_02')
      對話('許佳玲　／　大門接駁區補問', '「對了！獎品間備用箱原本貼著紅封條！」', '佳玲努力回想細節：\n\n「20:08 我人在台上頒十年獎，轉播都有拍到！而且我記得進去拿紅盒前，旁邊放牛皮信封跟雜物的備用箱貼著紅封條，但後來經過時封條好像被撕開過……還有，工作群組裡 17 號林佑安剛傳訊息說要清拍到獎品間的檔案！」', [
        ['查看 17 號林佑安的群組訊息', () => 群組警報(), 'btn-primary'],
        ['先記進筆記本，繼續探索']
      ])
      return
    }
    念('v_jialing_05')
    對話('許佳玲　／　大門接駁區', '「我真的沒碰過金條……」', '「20:08 我在台上頒十年獎，之後耳機急著叫我拿盒子送台側，我捧起來就覺得輕得嚇人。」', [['安撫她並繼續搜查']])
  }

  function 大門找老陳() {
    念('v_v14_laochen_03')
    對話('老陳　／　大門接駁區', '「急的時候，先翻翻你的筆記本。」', '「把每個人的時間跟重量排在同一條線上。對不上帳的那個人，就是藏了事。」', [['點頭記下，繼續查案']])
  }

  function 問貨車司機() {
    const 新增 = 收錄證據('ev_noise_truck')
    對話('後門外燴貨車司機', '「我八點零五就卸完冷盤走了啦！」', '司機掏出一張沾著油漬的廚房簽收單：20:05 飯店地下卸貨區簽收外燴冷盤，全程沒上過二樓松月廳。\n' + (新增 ? '\n（已收錄至辦案筆記本：後門貨車司機的簽收單）' : ''), [['核對完畢，放行']])
  }

  // ===== 雙證據對質通用引擎（核心玩法） =====
  function 開啟雙證據對質(cfg) {
    // 自動寫入 Checkpoint 存檔點
    存分歧點(cfg.cpId, cfg.cpLabel)

    let 已選 = new Set()
    const items = 證據庫.filter(ev => 已收證據.has(ev.id))

    const 渲染選單 = () => {
      找('confront-picked').textContent = `已選證據：${已選.size} / 2`
      const list = 找('confront-list')
      list.replaceChildren(...items.map(ev => {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'ev-pick' + (已選.has(ev.id) ? ' selected' : '')
        btn.innerHTML = `<span class="ev-pick-title">${已選.has(ev.id) ? '☑ ' : '☐ '}${ev.title}</span><span class="ev-pick-desc">${ev.summary}</span>`
        btn.onclick = () => {
          播音('tick')
          if (已選.has(ev.id)) 已選.delete(ev.id)
          else if (已選.size < 2) 已選.add(ev.id)
          else {
            // 已選滿兩條時，替換最早選的一條方便單手操作
            const first = 已選.values().next().value
            已選.delete(first)
            已選.add(ev.id)
          }
          找('confront-feedback').hidden = true
          渲染選單()
        }
        return btn
      }))
    }

    const 提交檢核 = () => {
      const fb = 找('confront-feedback')
      if (已選.size !== 2) {
        播音('wrong')
        fb.textContent = '請先從上方筆記本證據中勾選「剛好 2 條」互相印證的證據，再提交對質！'
        fb.hidden = false
        return
      }
      const ok = cfg.answer.every(id => 已選.has(id))
      if (ok) {
        播音('align')
        框.close()
        cfg.onSuccess()
      } else {
        const pickedArr = [...已選]
        const wrongInfo = cfg.onWrong(pickedArr)
        const 撤職 = 扣信任(wrongInfo.voice, cfg.cpLabel)
        if (!撤職) {
          fb.textContent = `❌ 推論遭反駁（信任值 -1）：${wrongInfo.msg}`
          fb.hidden = false
          已選.clear()
          渲染選單()
        }
      }
    }

    const 選項 = [
      ['⚖️ 提交雙證據對質', 提交檢核, 'btn-primary']
    ]
    if (cfg.extraBranch) {
      選項.push([cfg.extraBranch.label, () => { 框.close(); cfg.extraBranch.action() }, 'btn-danger'])
    }
    選項.push(['先退回現場再搜查', () => { 框.close() }])

    對話(cfg.source, cfg.title, cfg.desc, 選項, { call: true, keepOpen: true, hideNbBtn: true })
    找('confront-box').hidden = false
    找('confront-feedback').hidden = true
    更新信任顯示()
    渲染選單()
  }

  // ===== 第一幕對質：雙證據配對 + 唯一有證據的簽名句 =====
  function 第一幕雙證據對質() {
    切鏡頭('laochen')
    念('v_laochen_09')
    開啟雙證據對質({
      cpId: 'cp1',
      cpLabel: '第一幕・值班簿簽名對質',
      source: '第一幕對質　／　老陳與主委在等',
      title: '提出兩條互證的證據，還原時間順序',
      desc: '主委緊盯著你的值班簿，懷疑是佳玲搬盒時偷走金條。請從筆記本勾選「2 條證據」，證明佳玲抱走紅盒之前，重量就已經少掉 428 克：',
      answer: ['ev_scale_sync', 'ev_cctv_42'],
      onWrong: (picked) => {
        if (picked.includes('ev_noise_xiuqin') || picked.includes('ev_noise_truck')) {
          return { voice: 'v_v14_chair_02', msg: '主委拍桌怒斥：「你拿這種無關的雜訊來敷衍董事長嗎？」請挑出能精準對照時間的兩條核心物證！' }
        }
        return { voice: 'v_v14_laochen_01', msg: '老陳搖頭反駁：「光這兩條還拼不出佳玲出門與重量驟降的先後關係，重看校正後的時間點！」' }
      },
      onSuccess: () => 第一幕簽名抉擇()
    })
  }

  const 報告句基礎 = [
    ['八點零八分，秤上少了四百二十八克。', true, '', ''],
    ['八點零八分，盒裡的金條被人取走了。', false, 'v_laochen_10', '老陳反駁：「你在畫面裡，看到誰打開盒子了？秤能分得出金條和同樣重的東西嗎？」'],
    ['八點零八分，佳玲還沒進過獎品間。', false, 'v_laochen_11', '老陳反駁：「八點零八分她人在哪裡？走廊錄影只拍到她 20:13 抱盒出門，之前的行蹤你手上有紀錄嗎？」']
  ]

  function 第一幕簽名抉擇() {
    切鏡頭('laochen')
    const 隨機句 = [...報告句基礎].sort(() => Math.random() - 0.5)
    對話('老陳　／　值班紀錄・待簽', '「這三句，你敢簽哪一句？」', '雙證據已對齊！老陳把筆推過來：「明天人家問起來，這三句裡只有一句每個字都有證據，你簽哪一句？」', [
      ...隨機句.map(([文, 正確, 音, 駁]) => [
        文,
        () => {
          if (正確) {
            完成一幕對質 = true
            第一幕簽名回應()
          } else {
            const 撤職 = 扣信任(音, '第一幕簽名抉擇')
            if (!撤職) {
              對話('老陳　／　尚未簽名（信任值 -1）', '「這句話，你拿不出證據。」', 駁 + '\n\n記得交班時我說過的話：你看見什麼，就簽什麼。', [
                ['重新選擇簽名句', () => 第一幕簽名抉擇(), 'btn-primary']
              ])
            }
          }
        },
        'stmt-opt'
      ]),
      ['請老陳給一點提示', () => {
        念('v_laochen_12')
        對話('老陳　／　提醒', '「你看見什麼，就簽什麼。」', '把三句話默念一遍，有沒有哪一句偷渡了你「沒親眼看見」的推論？', [
          ['回去選一句簽名', () => 第一幕簽名抉擇(), 'btn-primary']
        ])
      }]
    ], { statement: true })
    找('receipt').hidden = false
    找('receipt').textContent = '大廳時間（已校正）｜金條 428 克・空盒 200 克\n20:08:00　628 → 200 克\n20:12:20　200 → 0 克\n' + 走廊時間() + '　佳玲抱盒經過後門'
  }

  function 第一幕簽名回應() {
    if (當眾) {
      切鏡頭('jialing')
      念('v_laochen_13')
      對話('老陳　／　車門旁', '「剛剛有好幾個人在拍她。」', '「你簽的是重量。那段錄影沒拍到她拿金條。車上的人，知道這件事嗎？」', [
        ['開擴音，為當眾攔人道歉，請大家更正', () => { 澄清 = true; 第一幕結尾() }, 'btn-primary'],
        ['只寫進值班簿', () => 第一幕結尾()]
      ])
    } else {
      第一幕結尾()
    }
  }

  function 第一幕結尾() {
    幕次 = 2
    切房間('room', false, '20:36')
    切鏡頭('laochen')
    念('v_laochen_14')
    const 反應 = 當眾
      ? (澄清 ? '佳玲傳來訊息。「我看到群組更正了。等一下我在大門等你，還有線索要告訴你。」' : '車開走了。工作群組裡，那段她被攔下的影片又被轉傳了一次。')
      : '你告訴佳玲，走廊錄影只拍到她送盒子。\n「那你可以跟陳大哥說一下嗎？我怕他也誤會我。」'
    對話('第一幕完成　／　已簽入值班簿', '20:08　秤上少了 428 克', 反應 + '\n\n你「少掉的是什麼，秤沒告訴我。陳哥，我想查那一分鐘誰進過獎品間。」\n' + (師父 ? '剛才替你作證的老陳，這次沉默了很久。' : '老陳停了一下。') + '\n「抽屜第二層。借卡單在下面。還有……你先看最下面，誰核的。」', [
      ['拉開保全室第二層抽屜（進入第二幕）', () => 查抽屜(), 'btn-primary'],
      ['先回保全室自由查看', () => { 切房間('room', false); 改段('自由探索') }]
    ])
  }

  // ===== 第二幕〈那張卡借了三個人〉與多房間追蹤 =====
  const 門禁表 = '臨時卡六號｜領用人：36 號周柏翰（限本人使用）\n核章：老陳\n─────────────\n20:06:51　六號卡刷入\n20:09:12　由內開門\n20:11:54　六號卡刷入\n20:12:29　由內開門'

  function 查抽屜() {
    開過抽屜 = true
    收錄證據('ev_card_log')
    切鏡頭('drawer', true)
    播音('drawer')
    setTimeout(() => 播音('sting'), 320)
    念('v_s2_laochen_01')
    解鎖並通知房間('booth', '已解鎖新現場：後廊錄影亭（請透過 🗺️ 地圖前往）')
    改段('自由探索')
    對話('第二幕　／　第二層抽屜借卡單', '「先別畫。那張卡，三個人輪著拿。」', '最下面是老陳的章，領用欄只有三十六號周柏翰。\n門框響了兩下，老陳把筆抽走：「林佑安七點半進去拍獎品，第一個拿的就是他。我叫柏翰用完掛回台側，別帶走。」\n\n接下來，你可以自由開 🗺️ 地圖前往「大門接駁區」補問佳玲，並前往「後廊錄影亭」攔截林佑安！', [
      ['前往大門接駁區補問許佳玲', () => { 切房間('gate', true, '20:37'); 大門找佳玲() }, 'btn-primary'],
      ['留於保全室，自己用地圖移動', () => 切房間('room', false)]
    ])
    找('receipt').hidden = false; 找('receipt').textContent = 門禁表
  }

  function 群組警報() {
    播音('radio')
    念('v_s2_jialing_02')
    解鎖並通知房間('booth')
    對話('工作群組　／　17 號林佑安', '「拍到的都要清掉對吧？」', '佳玲把手機轉給你：\n\n19:56 林佑安：「幫我把後門那台車留著，散席前我得先把一件很貴的東西載走。」\n20:37 林佑安：「車來了。我先拆，拍到的都要清掉對吧？」\n\n「等一下！他要清的那台，拍得到獎品間那扇門！」', [
      ['立刻前往後廊錄影亭攔人', () => { 切房間('booth', true, '20:39'); 問林佑安() }, 'btn-primary'],
      ['先留在大門看看']
    ])
  }

  function 問林佑安() {
    問過林佑安 = true
    切鏡頭('booth')
    念('v_s2_lin_01')
    對話('林佑安　／　17 號攝影師', '「我清租來的備用機副本啦！」', '「公司的主卡在我腰包裡。八點零八分我全程在錄影亭測試三分鐘，根本沒進獎品間。」\n\n他從腰包抽出主卡插進轉接器。20:06:40 到 20:09:40，他確實一直在畫面裡。', [
      ['調出主卡畫面，尋找獎品間破綻', () => 檢視反光錄影(), 'btn-primary'],
      ['先留在後廊錄影亭看看']
    ])
  }

  function 檢視反光錄影() {
    切鏡頭('booth')
    念('v_s2_jialing_03')
    影片模式 = 'booth'
    對話('林佑安主卡　／　寫給明年的我錄影亭', '找出 20:09:12 的關鍵反光', '佳玲指著螢幕最左邊的玻璃展示櫃：「反光裡照得到獎品間的門！用滑桿或下方微調按鈕停在 20:09:12 附近看看。」', [
      ['確認反光畫面，親手指出破綻', () => 確認反光(), 'btn-primary'],
      ['先回後廊錄影亭']
    ], { wide: true })
    找('video').hidden = false
    秒 = 0; 放映 = true; 顯影(); 提示錄影()
  }

  function 確認反光() {
    if (!可辨反光()) {
      const 原秒 = 秒
      檢視反光錄影()
      秒 = 原秒; 放映 = false; 顯影(); 提示錄影()
      return
    }
    切鏡頭('reflection', true)
    播音('sting')
    const layer = 找('spot-layer'), msg = 找('spot-msg')
    layer.hidden = false; msg.hidden = true
    layer.onclick = e => {
      if (e.target.id === 'spot-target') {
        layer.hidden = true
        播音('align')
        抓到反光 = true
        收錄證據('ev_reflection')
        念('v_v14_you_01')
        更新底部提示()
        對話('玻璃展示櫃反光　／　20:09:12 破綻發現！', '反光裡走出獎品間的身影被拍到了！', '就在林佑安彎腰捂臉的那一秒，左側玻璃展示櫃反光清楚照出獎品間開了門——一個穿深色外套的男人走出來，拿牙齒撕開雙面膠，把一只鼓起來的牛皮信封封死！\n\n（已收錄至筆記本：玻璃反光 20:09:12 身影）', [
          ['立刻發起第二幕雙證據對質', () => 第二幕雙證據對質(), 'btn-primary'],
          ['先回後廊錄影亭檢查門禁']
        ])
      } else {
        播音('tick')
        msg.textContent = '這裡沒有異常——把視線移到畫面左側玻璃展示櫃的反光處點擊！'
        msg.hidden = false
      }
    }
  }

  function 查門禁與對質二() {
    if (!開過抽屜 || !補問過佳玲 || !抓到反光) {
      return 對話('獎品間門禁感應器', '20:06:51 刷入 ／ 20:09:12 由內開門', '單靠門禁紀錄還不夠指認進出者。請確認是否已看過第二層抽屜借卡單、大門補問佳玲，並在錄影亭主卡抓出 20:09:12 的玻璃反光！', [['繼續搜查']])
    }
    第二幕雙證據對質()
  }

  // ===== 第二幕雙證據對質（含結局 B 分歧） =====
  function 第二幕雙證據對質() {
    切鏡頭('reflection')
    開啟雙證據對質({
      cpId: 'cp2',
      cpLabel: '第二幕・獎品間進出者對質',
      source: '第二幕對質　／　鎖定 20:09:12 真兇',
      title: '提出兩條證據，鎖定走出獎品間的人',
      desc: '主委和老陳都在等你的調查報告。請從筆記本勾選「2 條互相印證的證據」，證明 20:09:12 從獎品間走出來封信封的人正是領卡人周柏翰：',
      answer: ['ev_card_log', 'ev_reflection'],
      onWrong: (picked) => {
        if (picked.includes('ev_jialing_seal') || picked.includes('ev_cctv_42')) {
          return { voice: 'v_v14_jialing_01', msg: '佳玲委屈反駁：「我都說了 20:08 我在台上頒十年獎！這兩條對不上 20:09:12 由內開門的人啦！」' }
        }
        return { voice: 'v_v14_zhou_01', msg: '周柏翰冷笑反駁：「光憑這兩條就想扣我帽子？你有門禁時間跟現場影像能對在一起嗎？」' }
      },
      extraBranch: {
        label: '⚠️ 不再深究：直接將林佑安或許佳玲呈報交差',
        action: () => 結局B_抓錯兇手()
      },
      onSuccess: () => 指認周柏翰並推藏匿()
    })
  }

  function 指認周柏翰並推藏匿() {
    完成二幕對質 = true
    切鏡頭('reflection')
    念('v_s2_jialing_04')
    對話('玻璃展示櫃反光　／　許佳玲', '「是柏翰哥！」', '門禁六號卡「20:09:12 由內開門」與左側玻璃反光完全吻合！穿深色外套的 36 號場控周柏翰走出獎品間，拿牙齒撕開雙面膠把鼓信封封死。\n\n就在此刻，大廳廣播突然響起——', [
      ['聽大廳廣播，推測那封信藏去哪了', () => 推測藏匿處(), 'btn-primary']
    ])
  }

  function 推測藏匿處() {
    播音('radio')
    念('v_s2_host_03')
    對話('主持人廣播　／　全場封箱倒數', '「還有人沒投信嗎？我們要封箱囉！」', '佳玲臉色發白：「那種牛皮信封，今晚四百個人每人一個！」\n\n周柏翰把 428 克金條封進鼓起來的牛皮信封，最有可能藏在哪裡運出飯店？', [
      ['舞台右側的金色「時光信箱」郵筒', () => 進入第三幕信箱區(), 'btn-primary'],
      ['塞回紅絲絨禮盒底下', () => 對話('再想一下', '紅盒已經在舞台上被打開過了', '剛才主委當眾打開紅盒裡面全空，而且周柏翰封的是「牛皮信封」。回想開場時他在螢幕前投信的那個箱子？', [['重新判斷', () => 推測藏匿處(), 'btn-primary']])],
      ['放在林佑安的攝影機箱裡', () => 對話('再想一下', '林佑安當時背對走廊', '周柏翰是獨自走出獎品間、把東西封進「牛皮信封」的。今晚有四百個一模一樣的牛皮信封會集中在哪裡？', [['重新判斷', () => 推測藏匿處(), 'btn-primary']])]
    ])
  }

  // ===== 第三幕〈誰帶它回家・還有一格〉 =====
  function 進入第三幕信箱區() {
    幕次 = 3
    解鎖並通知房間('mailbox', '已解鎖最終現場：舞台右側信箱區！')
    切房間('mailbox', true, '20:44')
    改段('自由探索')
    念('v_s2_zhou_01')
    對話('第三幕　／　舞台右側信箱區', '「四百個人的信，你們要一封一封拆嗎？」', '你和佳玲趕到台側，周柏翰正把金色「時光信箱」傾到推車上——底板傳來一聲沉重的「咚」。\n\n主委也衝進來了。先在信箱區蒐齊「撤場單」與「電子小秤」的鐵證，再當面擊潰周柏翰！', [
      ['開始搜查信箱區現場', null, 'btn-primary']
    ])
  }

  function 查撤場單() {
    看過撤場單 = true
    const 新增 = 收錄證據('ev_withdraw')
    更新底部提示()
    播音('paper')
    對話('時光信箱　／　撤場簽收單', '19:40 已被劃掉改成「周車」', '佳玲從郵筒側面抽出撤場單：原本印著的「主辦單位自取」，早在 19:40 就被黑筆劃掉，手寫改成「周車（場控代運）」。\n\n這代表他早在八點之前，就打算把整個時光信箱直接載走！' + (新增 ? '\n\n（已收錄至筆記本：撤場單 19:40 改周車）' : ''), [
      ['記下撤場單鐵證']
    ])
  }

  function 老陳破局(秤過結果 = '') {
    切鏡頭('mailbox')
    if (!秤過結果) 念('v_s2_laochen_02')
    const 說明 = 秤過結果 || '老陳把獎品間帶來的電子小秤放到推車上：「柏翰，還記得我怎麼教你挑壞掉的麥克風嗎？裝了電池的，拿起來比較重。」\n周柏翰臉色一沉，蹲下解開郵筒側門。你從最底層挑出三封最可疑的牛皮信封，輪流放上小秤：'
    對話('老陳　／　電子小秤實測', 秤過結果 ? '電子小秤讀數出爐' : '「裝了電池的，拿起來比較重。」', 說明, [
      ['秤「信封 A：寄給明年的第八桌秀琴姐」', () => { 播音('tick'); 老陳破局('【秤重讀數：28 克】\n普通牛皮信封加上一張寫滿字的信紙，重量完全正常。') }],
      ['秤「信封 B：寄給明年的主持人（附相片）」', () => { 播音('tick'); 老陳破局('【秤重讀數：46 克】\n裡面多夾了一張拍立得相片，但距離 428 克金條差得遠了。') }],
      ['秤「信封 C：寄給一年後的周柏翰（雙面膠封死）」', () => {
        播音('align')
        秤出452 = true
        收錄證據('ev_envelope_452')
        更新底部提示()
        對話('老陳　／　電子小秤實測', '讀數跳上：452 克！', '比普通信封重了超過 420 克——正好吻合 428 克金條加上牛皮信封的重量！封口處還黏著兩條透明雙面膠。\n\n（已收錄至筆記本：452 克雙面膠信封 0716 金條）', [
          ['立刻與周柏翰進行終極雙證據對質', () => 第三幕雙證據對質(), 'btn-primary'],
          ['先回信箱區確認撤場單']
        ])
      }]
    ])
  }

  function 信箱區對質周柏翰() {
    if (!看過撤場單 || !秤出452) {
      念('v_v14_zhou_01')
      return 對話('周柏翰　／　36 號場控', '「沒證據就別擋著我撤場。」', '周柏翰冷冷盯著你。在正面對質之前，務必先檢查郵筒旁的「時光信箱撤場單」，並用「電子小秤」找出最重的那一封信！', [['先去蒐齊信箱區鐵證']])
    }
    第三幕雙證據對質()
  }

  // ===== 第三幕終極雙證據對質（含結局 D 分歧） =====
  function 第三幕雙證據對質() {
    切鏡頭('mailbox')
    開啟雙證據對質({
      cpId: 'cp3',
      cpLabel: '第三幕・信箱區終極對質',
      source: '第三幕終極對質　／　周柏翰與主委',
      title: '拿出雙重鐵證，徹底擊潰周柏翰的辯解',
      desc: '主委低聲勸你「別把尾牙鬧上新聞，當行政疏失算了」；周柏翰則冷笑咬定只是誤拿信封。\n請勾選「2 條鐵證」，當眾戳穿他的預謀與贓物所在：',
      answer: ['ev_withdraw', 'ev_envelope_452'],
      onWrong: () => ({
        voice: 'v_v14_zhou_01',
        msg: '周柏翰冷笑：「這能證明我有計畫把信箱載走、還是能證明金條就在這封信裡？」請選出信箱區剛取得的兩條決定性物證！'
      }),
      extraBranch: {
        label: '⚠️ 妥協：照主委意思當行政疏失壓下來',
        action: () => 結局D_草草結案()
      },
      onSuccess: () => {
        完成三幕對質 = true
        終極揭穿演出()
      }
    })
  }

  function 終極揭穿演出() {
    切鏡頭('mailbox', true)
    念('v_v14_you_02')
    對話('你　／　正面拆穿', '「19:40 你就改了周車，這封 452 克的信，你怎麼解釋？」', '你把撤場單拍在推車上，另一手舉起黏著兩條透明雙面膠的鼓信封。\n\n全場瞬間鴉雀無聲，主委的臉色鐵青。', [
      ['聽周柏翰的反應', () => {
        念('v_v14_zhou_02')
        對話('周柏翰　／　防線崩潰', '「……你連 19:40 那張單都翻出來了？」', '周柏翰盯著電子小秤上的 452 克，肩膀終於垮了下來，不再反抗。', [
          ['當眾撕開這封 452 克的鼓信封', () => 真相揭曉(), 'btn-primary']
        ])
      }, 'btn-primary']
    ])
  }

  function 真相揭曉() {
    找('time').textContent = '20:47'
    找('loc').textContent = '布幕後'
    切鏡頭('goldbar', true)
    播音('align')
    念('v_s3_zhou_02')
    對話('第八場　／　收件人：一年後的周柏翰', '金條末四碼：0、7、1、6', '紅絨布的細毛還黏在金條邊上。你在取回時間欄寫下 20:47，飯店經理請主委封存並報警。\n\n周柏翰低頭說出實情：「上一場賠的錢我先去補了，明天十點十二個人要領薪水。我本來跟主委談好拿兌換券，開場前董事長才改要真品……是我用耳機叫佳玲去拿的。」\n\n佳玲摘下耳機放在他手機上：「把我幾點下班寫好。我自己拍一張。」', [
      ['回到保全室，結束今晚的值班', () => 終局還有一格(), 'btn-primary']
    ])
  }

  function 終局還有一格() {
    切房間('room', true, '20:56')
    切鏡頭('laochen')
    念('v_s3_laochen_03')
    對話('最終場　／　還有一格', '「經理要你簽交班時看到的名單。」', '桌上兩杯熱茶。老陳把那張借卡單攤在你面前——周柏翰底下多了兩個名字：林佑安、許佳玲。都是老陳剛剛補的字。\n\n他把原子筆筆尾遞給你。你接過筆，他的手還沒放。\n\n這一次，你怎麼簽？', [
      ['「陳哥，我交班時沒看過這張。剛才開抽屜，只有一個名字。」（守原則）', () => { 守原則 = true; 結局A_真結局或妥協() }, 'btn-primary'],
      ['替師父簽下去，讓退休前最後一班平安落幕（人情妥協）', () => { 守原則 = false; 結局A_真結局或妥協() }]
    ])
  }

  // ===== 四大結局（A1/A2, B, C, D）＋ 分歧回跳 ＋ 稱號圖卡 =====
  function 結局A_真結局或妥協() {
    記錄結局('A', 守原則 ? 'A1' : 'A2')
    改段('終局')
    找('time').textContent = '21:00'
    切鏡頭('room')
    念('v_v14_you_03')
    const 稱號 = 守原則 ? '鐵面無私守門人' : '人情世故老江湖'
    const 結局標 = 守原則 ? '結局 A1（真結局）：你看見什麼，就簽什麼' : '結局 A2（人情妥協）：未竟的簽名'
    const 尾聲 = 守原則
      ? '老陳看著你，把手收了回去。他從口袋掏出那張「寫給明年的我」，用筆背在借卡單角落寫下「20:56 補記」，笑了一聲：「嗯。出師了。」'
      : '你落筆簽了名。老陳盯著那個簽名很久，把筆帽蓋上，輕聲說：「以後別這樣簽了。這行靠的不是人情。」'
    const 摘要 = [
      '・主委施壓：' + (師父 ? '請老陳出面作證' : '自己扛下 628 克事實'),
      '・對待許佳玲：' + (!當眾 ? '私下保護她的名譽' : 澄清 ? '當眾攔人後公開道歉更正' : '當眾攔人未公開澄清'),
      '・筆記本蒐證：' + `${已收證據.size}/10 條證據（剩餘信任值 ${信任值}/3）`,
      '・最終抉擇：' + (守原則 ? '★ 守住「看見什麼，就簽什麼」原則' : '替師父補簽人情妥協')
    ]
    顯示結局面板('A', 結局標, 稱號, 尾聲, 摘要, 'cp3')
  }

  function 結局B_抓錯兇手() {
    記錄結局('B')
    改段('終局')
    切鏡頭('laochen')
    念('v_v14_laochen_02')
    const 摘要 = [
      '・分歧點：第二幕未鎖定周柏翰，草率將林佑安或許佳玲呈報交差。',
      '・後果：真正的 428 克金條在 20:50 隨金色時光信箱被「周車」載離飯店。',
      '・老陳嘆氣：「你沒看清反光裡的人，害無辜的人背了黑鍋。」'
    ]
    顯示結局面板('B', '結局 B：抓錯兇手・背黑鍋', '草率結案的新手', '你在壓力下把嫌疑指向了現場最好交代的基層人員。散席後，金色時光信箱順利裝上貨車駛離松月廳。老陳望著空蕩蕩的走廊長嘆一口氣，什麼也沒再說。', 摘要, 'cp2')
  }

  function 結局C_現場撤職(地點說明 = '') {
    記錄結局('C')
    改段('終局')
    切鏡頭('stage_empty')
    念('v_v14_zhou_03')
    const 摘要 = [
      `・撤職觸發：於「${地點說明 || '現場對質'}」連續三次提出錯誤證據，信任值歸零 (0/3)。`,
      '・後果：周柏翰趁亂接管現場說詞，主委當場命保全主管將你調離松月廳。',
      '・提示：善用 📓 筆記本核對時間與重量，跳回分歧點就能滿血重試！'
    ]
    顯示結局面板('C', '結局 C：現場撤職', '失格的值班保全', '「連基本證據都兜不攏，別在這裡浪費董事長時間了！」\n周柏翰冷冷看著你被飯店主管請出保全室。你的值班證被收走，松月廳的真相在散席的掌聲裡被徹底掩埋。', 摘要, 幕次 === 1 ? 'cp1' : 幕次 === 2 ? 'cp2' : 'cp3')
  }

  function 結局D_草草結案() {
    記錄結局('D')
    改段('終局')
    切鏡頭('stage_happy')
    念('v_v14_chair_03')
    const 摘要 = [
      '・分歧點：第三幕信箱區選擇聽從主委施壓，將失竊案以「行政疏失」壓下。',
      '・後果：主委私下補發兌換券平息風波，周柏翰帶著 452 克鼓信封全身而退。',
      '・代價：你在值班簿寫下了連自己都不相信的「現場無異常」。'
    ]
    顯示結局面板('D', '結局 D：草草結案・散席吧', '懂事的體制螺絲', '主委滿意地拍了拍你的肩膀：「這才是成熟的做法，散席吧。」\n燈光暗下，賓客滿意離場。只有你知道，那封 452 克的信封正安靜地躺在開往市區的廂型車裡。', 摘要, 'cp3')
  }

  function 顯示結局面板(主類, 標題, 稱號, 尾聲, 摘要, 推薦回跳cp) {
    const 進度 = 已解鎖結局數()
    const cps = 讀所有分歧點()
    const 選項 = [
      ['📸 下載結案稱號圖卡（PNG）', () => { 下載稱號圖卡(稱號, 標題, 摘要); 顯示結局面板(主類, 標題, 稱號, 尾聲, 摘要, 推薦回跳cp) }, 'btn-primary']
    ]
    if (cps[推薦回跳cp]) {
      選項.push([`⏪ 一鍵跳回分歧點重試（${cps[推薦回跳cp].label}）`, () => 載入分歧點(推薦回跳cp)])
    }
    選項.push(
      [`🔀 結局圖鑑（已解鎖 ${進度}/4）`, () => 開啟結局圖鑑()],
      ['📂 開啟真相檔案室（19:40～20:56 時間線）', () => 開啟真相檔案室()],
      ['🔄 從頭開始新值班', () => location.reload()]
    )
    對話(`結案報告　／　已解鎖結局 ${進度}/4`, 標題, 尾聲, 選項, { hideNbBtn: true })
    找('receipt').hidden = false
    找('receipt').textContent = `【值班檔案｜稱號：${稱號}】\n` + 摘要.join('\n')
  }

  // ===== 結局圖鑑（4結局流程圖 + Checkpoint 一鍵跳回） =====
  function 開啟結局圖鑑() {
    const meta = 讀Meta()
    const cps = 讀所有分歧點()
    const 進度 = 已解鎖結局數()
    const 清單 = [
      { key: 'A', name: '結局 A：真結局 / 人情妥協（A1 / A2）', desc: '通過三場雙證據對質，拆穿周柏翰並面對老陳「還有一格」的終極簽名抉擇。' + (meta.subA.A1 || meta.subA.A2 ? `（已解鎖：${[meta.subA.A1 ? 'A1守原則' : '', meta.subA.A2 ? 'A2人情妥協' : ''].filter(Boolean).join('、')}）` : '') },
      { key: 'B', name: '結局 B：抓錯兇手・背黑鍋', desc: '第二幕未以門禁＋反光鎖定真兇，直接將無辜的林佑安或許佳玲呈報交差。' },
      { key: 'C', name: '結局 C：現場撤職', desc: '任一場雙證據對質連續失誤導致信任值歸零 (0/3)，當場遭拔除值班權限。' },
      { key: 'D', name: '結局 D：草草結案・散席吧', desc: '第三幕信箱區向主委施壓低頭，將失竊案包裝成行政疏失壓下。' }
    ]
    const 選項 = []
    ;['cp1', 'cp2', 'cp3'].forEach(id => {
      if (cps[id]) 選項.push([`⏪ 跳回：${cps[id].label}（存於 ${cps[id].savedAt}）`, () => 載入分歧點(id)])
    })
    if (進度 >= 1) 選項.push(['📂 開啟真相檔案室（完整時間線還原）', () => 開啟真相檔案室(), 'btn-primary'])
    選項.push(['返回', null])

    對話('結局流程圖與分歧存檔', `🔀 結局圖鑑（已解鎖 ${進度} / 4）`, '解鎖任一結局即可開啟「真相檔案室」；點擊下方分歧存檔可直接跳回各幕對質重試，免重走第一幕！', 選項, { hideNbBtn: true })
    const box = 找('extra-view')
    box.hidden = false
    box.replaceChildren(...清單.map(item => {
      const ok = !!meta.endings[item.key]
      const div = document.createElement('div')
      div.className = 'ending-card' + (ok ? ' unlocked' : '')
      div.innerHTML = `<div class="ending-card-head"><strong>${ok ? '★ ' : '🔒 '}${item.name}</strong><span>${ok ? '已解鎖' : '未解鎖'}</span></div><p>${item.desc}</p>`
      return div
    }))
  }

  // ===== 真相檔案室（19:40～20:56 完整事件時間線還原） =====
  function 開啟真相檔案室() {
    if (已解鎖結局數() < 1) {
      return 對話('真相檔案室　／　尚未解鎖', '需先完成任一結局', '請先通關任一結局（A / B / C / D），即可解鎖 19:40～20:56 完整事件真相還原。', [['返回']])
    }
    const 時間線 = [
      ['19:40', '場控周柏翰因上一場活動賠款、明早十點須發 12 人薪水，原本以為尾牙頭獎只放兌換券；得知董事長臨時改放真金條後，暗中將「時光信箱」撤場單從「主辦單位自取」改寫成「周車」。'],
      ['19:58 - 20:00', '主委將 428 克純金條（末四碼 0716）放進 200 克紅絲絨盒，闔盒放上保全展示台過秤 628 克。你依規矩核對重量簽名。'],
      ['20:06:51', '周柏翰使用老陳核章的「臨時卡六號」刷進獎品間，趁無人時打開紅盒取出 428 克金條。'],
      ['20:08:00', '校正後的磅秤紀錄顯示重量從 628 克驟降至 200 克（僅剩空盒）。同一時間，許佳玲正在舞台上協助頒發十年獎，林佑安在後廊錄影亭測試設備。'],
      ['20:09:12', '周柏翰由內開門走出獎品間，拿牙齒撕開雙面膠把金條封進鼓起的牛皮信封；這一幕恰好被林佑安彎腰瞬間的左側玻璃展示櫃反光拍下。'],
      ['20:11:54 - 20:13', '周柏翰用「Ch-2 舞台執行線」耳機催促不知情的 42 號許佳玲先去把紅盒抱到台側。20:12:20 磅秤歸零，20:13 佳玲抱著「輕得嚇人」的空盒走過後門監視器。'],
      ['20:28', '第八桌秀琴姐上台掀開空盒，主委臉色大變，急電保全室施壓。'],
      ['20:44 - 20:47', '你在舞台右側信箱區憑「19:40 改周車撤場單」與「電子小秤 452 克雙面膠鼓信封」正面擊潰周柏翰，當眾撕開取出末四碼 0716 金條。'],
      ['20:56', '保全室裡，老陳將補上林佑安與許佳玲名字的借卡單推到你面前——「你看見什麼，就簽什麼」，成為你出師前最後一道考驗。']
    ]
    對話('解鎖檔案　／　松月廳全案還原', '📂 真相檔案室（19:40 ～ 20:56）', '以下為本案完整時間軸與作案手法還原：', [
      ['🔀 返回結局圖鑑', () => 開啟結局圖鑑(), 'btn-primary'],
      ['關閉檔案室']
    ], { hideNbBtn: true })
    const box = 找('extra-view')
    box.hidden = false
    box.replaceChildren(...時間線.map(([t, txt]) => {
      const div = document.createElement('div')
      div.className = 'timeline-item'
      div.innerHTML = `<span class="timeline-time">${t}</span><span class="timeline-text">${txt}</span>`
      return div
    }))
  }

  // ===== 結案稱號 PNG 圖卡生成 =====
  function 下載稱號圖卡(稱號, 副標, 摘要) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200
    const ctx = c.getContext('2d')
    const g = ctx.createLinearGradient(0, 0, 900, 1200)
    g.addColorStop(0, '#091519'); g.addColorStop(1, '#040a0d')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 1200)
    ctx.strokeStyle = 'rgba(255,207,128,.45)'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, 828, 1128)
    ctx.fillStyle = '#86ecd8'; ctx.font = 'bold 24px "Microsoft JhengHei",sans-serif'
    ctx.fillText('散席之前 v14 旗艦深度推理版・結案紀錄', 72, 118)
    ctx.fillStyle = '#fff4db'; ctx.font = 'bold 48px "PMingLiU",serif'
    ctx.fillText('消失的尾牙頭獎', 72, 192)
    ctx.strokeStyle = 'rgba(255,207,128,.3)'; ctx.beginPath(); ctx.moveTo(72, 228); ctx.lineTo(828, 228); ctx.stroke()
    ctx.save(); ctx.translate(450, 440); ctx.rotate(-0.07)
    ctx.strokeStyle = '#ff6352'; ctx.lineWidth = 8; ctx.strokeRect(-300, -86, 600, 172)
    ctx.fillStyle = 'rgba(255,99,82,.12)'; ctx.fillRect(-300, -86, 600, 172)
    ctx.fillStyle = '#ff8a7d'; ctx.font = 'bold 22px "Microsoft JhengHei",sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('值班推理評定稱號', 0, -32)
    ctx.fillStyle = '#fff5e0'; ctx.font = 'bold 52px "Microsoft JhengHei",sans-serif'
    ctx.fillText(稱號, 0, 38)
    ctx.restore()
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffcf80'; ctx.font = 'bold 26px "Microsoft JhengHei",sans-serif'
    ctx.fillText(副標, 72, 620)
    ctx.fillStyle = '#dcece8'; ctx.font = '23px "Microsoft JhengHei",sans-serif'
    摘要.forEach((line, i) => ctx.fillText(line.slice(0, 34), 72, 686 + i * 52))
    ctx.fillStyle = '#86ecd8'; ctx.font = 'bold 25px "Microsoft JhengHei",sans-serif'
    ctx.fillText(`已解鎖結局進度：${已解鎖結局數()} / 4`, 72, 1050)
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = '20px "Microsoft JhengHei",sans-serif'
    ctx.fillText('「如果是你，最後一格會怎麼簽？」｜散席之前 v14', 72, 1110)
    const a = document.createElement('a')
    a.download = '結案稱號卡_散席之前v14.png'; a.href = c.toDataURL('image/png'); a.click()
  }

  // ===== 頂部／封面／底部按鈕綁定 =====
  function 更新封面按鈕() {
    const 進度 = 已解鎖結局數()
    const cps = 讀所有分歧點()
    const 有存檔 = Object.keys(cps).length > 0
    找('cover-continue').hidden = !有存檔
    找('cover-endings').hidden = 進度 === 0 && !有存檔
    找('cover-end-count').textContent = `${進度}/4`
  }
  更新封面按鈕()
  更新筆記本UI()
  更新地圖UI()

  找('start').onclick = () => {
    啟音()
    找('cover').hidden = true
    找('pause').hidden = false
    找('trust-badge').hidden = false
    更新信任顯示()
    改段('交班')
    劇情索引 = 0
    播劇本(交班腳本, 結束交班)
  }

  找('cover-continue').onclick = () => {
    啟音()
    開啟結局圖鑑()
  }
  找('cover-endings').onclick = () => {
    啟音()
    開啟結局圖鑑()
  }

  找('next-line').onclick = () => {
    if (!進行中劇本) return
    劇情索引++
    播劇本(進行中劇本, 進行中完成)
  }
  找('skip').onclick = () => {
    if (階段 === '交班') 結束交班()
    else if (階段 === '開獎') 結束開獎()
  }

  找('btn-map').onclick = () => {
    播音('click')
    找('notebook-drawer').hidden = true
    找('map-drawer').hidden = !找('map-drawer').hidden
    找('btn-map').classList.remove('has-new')
    更新地圖UI()
  }
  找('map-close').onclick = () => { 找('map-drawer').hidden = true }

  找('btn-notebook').onclick = () => {
    播音('paper')
    找('map-drawer').hidden = true
    找('notebook-drawer').hidden = !找('notebook-drawer').hidden
    找('btn-notebook').classList.remove('has-new')
    更新筆記本UI()
  }
  找('nb-close').onclick = () => { 找('notebook-drawer').hidden = true }

  找('btn-tip').onclick = () => {
    播音('click')
    if (幕次 >= 1 && 階段 === '自由探索') 念('v_v14_laochen_03')
    對話('💡 值班方向提示', '目前調查線索方向', 模糊提示內容(), [['知道了，繼續搜查']])
  }

  找('pause').onclick = () => {
    關閉抽屜()
    念('')
    const 進度 = 已解鎖結局數()
    對話('系統選單　／　松月廳 v14', `值班進度：第 ${幕次} 幕（信任值 ${信任值}/3）`, '可在此開啟結局圖鑑、跳回已存檔的分歧對質點，或於通關任一結局後查閱完整真相檔案室。', [
      ['繼續值班', null, 'btn-primary'],
      [`🔀 結局圖鑑與分歧存檔（${進度}/4）`, () => 開啟結局圖鑑()],
      ...(進度 >= 1 ? [['📂 真相檔案室（完整時間線）', () => 開啟真相檔案室()]] : []),
      ['🔄 重新開始（保留結局圖鑑）', () => location.reload()]
    ], { hideNbBtn: true })
  }

  框.oncancel = e => e.preventDefault()

  // ===== 主動畫迴圈 =====
  function 迴圈(時間) {
    requestAnimationFrame(迴圈)
    const dt = Math.min(0.09, (時間 - 上幀時間) / 1000)
    上幀時間 = 時間
    if (框.open && !找('video').hidden && 放映) {
      秒 = Math.min(8, 秒 + dt)
      if (秒 >= 8) { 放映 = false; 提示錄影() }
      顯影()
    }
    if (!找('foot').hidden && !框.open) {
      鐘計時 += dt
      if (鐘計時 >= 1) { 鐘計時 = 0; 播音('clock_tick') }
    }
  }
  requestAnimationFrame(迴圈)
}
