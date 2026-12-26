// ============================================================================
// 散席之前｜消失的尾牙頭獎 v16（真實密室逃脫・道具連鎖故事版）
// 嚴守手機 PWA 語音引擎硬規範（v0.3.1）：單一常駐 Audio、不重設 currentTime、不呼叫 load()
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
  const 找 = (id) => document.getElementById(id)

  // ===== 1. 單一常駐語音引擎與 Web Audio 合成音效 =====
  const 語音機 = new Audio()
  語音機.preload = 'auto'

  let 靜音 = false
  let 自動順播 = true
  let 音境 = null
  let 演出序號 = 0
  let 劇情計時 = null
  let 當前視圖 = 'view-cover'

  const 語音燈 = 找('voice-indicator')

  function 啟音() {
    if (音境) {
      if (音境.state === 'suspended') 音境.resume()
      return
    }
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    音境 = new AC()
  }

  // 純 Web Audio 互動音效（零外部依賴，斷網可用）
  function 播音效(類型) {
    if (靜音) return
    啟音()
    if (!音境) return
    const t = 音境.currentTime

    if (類型 === 'click' || 類型 === 'tick') {
      const osc = 音境.createOscillator()
      const gain = 音境.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(類型 === 'tick' ? 780 : 1020, t)
      gain.gain.setValueAtTime(0.07, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045)
      osc.connect(gain); gain.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.05)
    } else if (類型 === 'pickup') {
      // 撿到道具的清脆雙音
      [660, 990].forEach((freq, i) => {
        const osc = 音境.createOscillator()
        const gain = 音境.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, t + i * 0.07)
        gain.gain.setValueAtTime(0.1, t + i * 0.07)
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.2)
        osc.connect(gain); gain.connect(音境.destination)
        osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.22)
      })
    } else if (類型 === 'unlock' || 類型 === 'ding') {
      // 咔嗒解鎖 / 叮咚開機三音和弦
      const notes = 類型 === 'unlock' ? [440, 659.25, 880] : [523.25, 659.25, 1046.5]
      notes.forEach((freq, i) => {
        const osc = 音境.createOscillator()
        const gain = 音境.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, t + i * 0.075)
        gain.gain.setValueAtTime(0.11, t + i * 0.075)
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.075 + 0.34)
        osc.connect(gain); gain.connect(音境.destination)
        osc.start(t + i * 0.075); osc.stop(t + i * 0.075 + 0.36)
      })
    } else if (類型 === 'uv') {
      // 紫外光開啟的柔和上升電音
      const osc = 音境.createOscillator()
      const gain = 音境.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(320, t)
      osc.frequency.exponentialRampToValueAtTime(1180, t + 0.32)
      gain.gain.setValueAtTime(0.09, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38)
      osc.connect(gain); gain.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.4)
    } else if (類型 === 'slice') {
      // 美工刀劃開雙面膠的俐落聲
      const osc = 音境.createOscillator()
      const gain = 音境.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(1200, t)
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.16)
      gain.gain.setValueAtTime(0.08, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
      osc.connect(gain); gain.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.2)
    } else if (類型 === 'wrong') {
      [210, 150].forEach((freq, i) => {
        const osc = 音境.createOscillator()
        const gain = 音境.createGain()
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(freq, t + i * 0.11)
        const filt = 音境.createBiquadFilter()
        filt.type = 'lowpass'; filt.frequency.value = 480
        gain.gain.setValueAtTime(0.09, t + i * 0.11)
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.2)
        osc.connect(filt); filt.connect(gain); gain.connect(音境.destination)
        osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.22)
      })
    } else if (類型 === 'alarm') {
      [880, 660, 880].forEach((freq, i) => {
        const osc = 音境.createOscillator()
        const gain = 音境.createGain()
        osc.type = 'square'
        osc.frequency.setValueAtTime(freq, t + i * 0.14)
        const filt = 音境.createBiquadFilter()
        filt.type = 'lowpass'; filt.frequency.value = 1600
        gain.gain.setValueAtTime(0.07, t + i * 0.14)
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.14 + 0.12)
        osc.connect(filt); filt.connect(gain); gain.connect(音境.destination)
        osc.start(t + i * 0.14); osc.stop(t + i * 0.14 + 0.13)
      })
    } else if (類型 === 'radio') {
      [1320, 1760].forEach((freq, i) => {
        const osc = 音境.createOscillator()
        const gain = 音境.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, t + i * 0.08)
        gain.gain.setValueAtTime(0.08, t + i * 0.08)
        gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.12)
        osc.connect(gain); gain.connect(音境.destination)
        osc.start(t + i * 0.08); osc.stop(t + i * 0.08 + 0.14)
      })
    }
  }

  // 嚴格遵守 PWA 語音播放規範：單一常駐語音機，不重設播放進度、不呼叫 load()
  function 停語音() {
    演出序號 += 1
    clearTimeout(劇情計時)
    語音機.onended = null
    語音機.onerror = null
    語音機.pause()
    語音燈.hidden = true
  }

  function 播語音(檔名, 完成回呼 = null, 預設毫秒 = 3200) {
    clearTimeout(劇情計時)
    語音機.onended = null
    語音機.onerror = null
    const 本次序號 = 演出序號

    const 安全觸發 = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼) 完成回呼()
    }

    if (!檔名 || 靜音) {
      語音機.pause()
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        劇情計時 = setTimeout(安全觸發, 預設毫秒)
      }
      return
    }

    語音機.pause()
    語音機.src = 檔名 + '.mp3?v=18'

    語音機.onended = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時)
        // 語音結束後留 320ms 自然換氣再順播下一句
        劇情計時 = setTimeout(安全觸發, 320)
      }
    }

    語音機.onerror = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時)
        劇情計時 = setTimeout(安全觸發, 預設毫秒)
      }
    }

    const p = 語音機.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (本次序號 === 演出序號) 語音燈.hidden = false
      }).catch(() => {
        if (本次序號 !== 演出序號) return
        語音燈.hidden = true
        if (完成回呼 && 自動順播) {
          clearTimeout(劇情計時)
          劇情計時 = setTimeout(安全觸發, 預設毫秒)
        }
      })
    }
  }

  // ===== 2. 底部常駐道具欄系統（4 格實體槽位＋手持裝備） =====
  const 道具定義 = {
    key:      { id: 'key',      icon: '🗝️', name: '抽屜小鑰匙' },
    uv:       { id: 'uv',       icon: '🔦', name: '紫外檢驗燈' },
    receipt:  { id: 'receipt',  icon: '📄', name: '驗收單殘頁', inspectable: true },
    sdcard:   { id: 'sdcard',   icon: '💾', name: '主卡記憶卡' },
    cable:    { id: 'cable',    icon: '🔌', name: '讀卡機轉接線' },
    battery:  { id: 'battery',  icon: '🔋', name: '乾電池一組' },
    cutter:   { id: 'cutter',   icon: '🔪', name: '美工刀' }
  }

  let 道具欄 = [] // 最多 4 格，存道具 id
  let 手持道具Id = null

  function 清空道具欄() {
    道具欄 = []
    手持道具Id = null
    渲染道具欄()
  }

  function 獲得道具(id) {
    if (!道具定義[id] || 道具欄.includes(id)) return
    if (道具欄.length >= 4) return
    道具欄.push(id)
    播音效('pickup')
    渲染道具欄()
  }

  function 消耗道具(id) {
    道具欄 = 道具欄.filter((x) => x !== id)
    if (手持道具Id === id) 手持道具Id = null
    渲染道具欄()
  }

  function 持有道具(id) {
    return 道具欄.includes(id)
  }

  function 設定手持(id) {
    if (id && !道具欄.includes(id)) return
    手持道具Id = (手持道具Id === id) ? null : id
    播音效('click')
    渲染道具欄()
  }

  function 渲染道具欄() {
    const slots = document.querySelectorAll('#inv-slots .inv-slot')
    slots.forEach((btn, idx) => {
      const id = 道具欄[idx]
      btn.classList.remove('empty', 'equipped')
      if (!id) {
        btn.classList.add('empty')
        btn.innerHTML = `<span class="inv-name">空槽 ${idx + 1}</span>`
        btn.setAttribute('aria-label', `道具槽 ${idx + 1} 空`)
        btn.dataset.itemId = ''
      } else {
        const def = 道具定義[id]
        const isEq = 手持道具Id === id
        if (isEq) btn.classList.add('equipped')
        btn.innerHTML = `<span class="inv-icon" aria-hidden="true">${def.icon}</span><span class="inv-name">${def.name}</span>`
        btn.setAttribute('aria-label', `${def.name}${isEq ? '（手持中，點擊取消）' : '（點擊手持裝備）'}`)
        btn.dataset.itemId = id
      }
    })

    const banner = 找('equip-banner')
    const bannerText = 找('equip-banner-text')
    if (手持道具Id && 道具定義[手持道具Id]) {
      const def = 道具定義[手持道具Id]
      banner.hidden = false
      bannerText.textContent = `已手持：${def.icon} ${def.name} — 點擊畫面目標使用`
    } else {
      banner.hidden = true
    }

    // 場景外框高亮提示目前正手持道具
    ;['r1-stage', 'r2-stage', 'r3-stage'].forEach((sid) => {
      const el = 找(sid)
      if (el) el.classList.toggle('equip-active', Boolean(手持道具Id))
    })
  }

  找('inv-slots').addEventListener('click', (e) => {
    const slot = e.target.closest('.inv-slot')
    if (!slot || !slot.dataset.itemId) return
    const id = slot.dataset.itemId
    // 點「驗收單殘頁」可以直接再打開特寫重看前兩碼
    if (id === 'receipt') {
      播音效('click')
      開啟特寫('📄 撕了一半的驗收單（左半殘頁）', `
        <div class="paper-closeup">
          <div>松月飯店尾牙頭獎入庫驗收單（殘頁）</div>
          <p style="margin:8px 0 4px;">品項：999.9 純金條（428g）</p>
          <p style="margin:4px 0;">右半邊被人撕掉了，只剩下左半字跡：</p>
          <div class="paper-code">頭獎編號前兩碼：07</div>
        </div>
      `)
      return
    }
    設定手持(id)
  })

  找('btn-unequip').addEventListener('click', () => {
    設定手持(null)
  })

  // ===== 3. 視圖切換與三幕進度條 =====
  const 密室視圖集合 = new Set(['view-room1', 'view-room2', 'view-room3'])

  const 幕次清單 = [
    { act: 1, tag: '第一幕 · 保全室密室',     short: '保全室密碼箱＋監視器＋磅秤', start: () => 進第一幕開場故事() },
    { act: 2, tag: '第二幕 · 後廊錄影亭密室', short: '錄影亭讀主卡＋玻璃反光尋物', start: () => 進第二幕過場故事() },
    { act: 3, tag: '第三幕 · 舞台信箱密室',   short: '修復小秤抓金條＋雙結局',     start: () => 進第三幕過場故事() }
  ]

  function 更新進度(幕次, 自訂文字 = '') {
    if (幕次 >= 1 && 幕次 <= 3) {
      找('stage-pill').textContent = 自訂文字 || 幕次清單[幕次 - 1].tag
    } else {
      找('stage-pill').textContent = 自訂文字 || '序章 · 準備值班'
    }
    document.querySelectorAll('.prog-seg').forEach((seg) => {
      const n = Number(seg.dataset.seg)
      seg.classList.remove('done', 'active')
      if (幕次 > 3 || n < 幕次) seg.classList.add('done')
      else if (n === 幕次) seg.classList.add('active')
    })
  }

  function 切視圖(viewId) {
    當前視圖 = viewId
    if (viewId !== 'view-cctv') cctv停止動畫()

    document.querySelectorAll('.view').forEach((el) => {
      el.hidden = el.id !== viewId
    })

    const 顯示道具欄 = 密室視圖集合.has(viewId)
    找('inventory-dock').hidden = !顯示道具欄
    找('app-shell').classList.toggle('with-dock', 顯示道具欄)
    if (!顯示道具欄) {
      手持道具Id = null
      渲染道具欄()
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // ===== 4. 故事播放器（自動順播 ＋ 隨時手動下一句） =====
  let 當前劇本 = []
  let 劇本索引 = 0
  let 劇本結束回呼 = null
  let 劇本結束字 = '進入現場 →'

  const 故事圖 = 找('story-img')
  const 故事時間 = 找('story-time')
  const 故事地點 = 找('story-loc')
  const 故事說話者 = 找('story-speaker')
  const 故事計數 = 找('story-counter')
  const 故事文字 = 找('story-text')
  const 故事下一句鈕 = 找('btn-story-next')

  function 播放劇本(台詞陣列, 結束按鈕字, 結束回呼) {
    停語音()
    當前劇本 = 台詞陣列
    劇本索引 = 0
    劇本結束字 = 結束按鈕字
    劇本結束回呼 = 結束回呼
    切視圖('view-story')
    渲染台詞()
  }

  function 渲染台詞() {
    停語音()
    const item = 當前劇本[劇本索引]
    if (!item) {
      if (劇本結束回呼) 劇本結束回呼()
      return
    }

    if (item.img && 故事圖.getAttribute('src') !== item.img) {
      故事圖.classList.remove('zoom-in')
      故事圖.src = item.img
      void 故事圖.offsetWidth
      故事圖.classList.add('zoom-in')
    }
    if (item.time) 故事時間.textContent = item.time
    if (item.loc) 故事地點.textContent = item.loc

    故事說話者.textContent = item.speaker
    故事說話者.className = 'speaker-tag ' + (item.roleClass || 'speaker-you')
    故事計數.textContent = `${劇本索引 + 1} / ${當前劇本.length}`
    故事文字.textContent = item.text

    const 是末句 = 劇本索引 === 當前劇本.length - 1
    const 上一句鈕 = 找('btn-story-prev')
    if (上一句鈕) 上一句鈕.hidden = 劇本索引 === 0
    故事下一句鈕.textContent = 是末句 ? 劇本結束字 : '下一句 →'

    if (item.sfx) 播音效(item.sfx)

    const 自動進下句 = 是末句 ? null : () => {
      劇本索引 += 1
      渲染台詞()
    }
    const 閱讀毫秒 = Math.max(item.ms || 4200, 3800 + (item.text || '').length * 190)
    播語音(item.voice || '', 自動進下句, 閱讀毫秒)
  }

  if (找('btn-story-prev')) {
    找('btn-story-prev').addEventListener('click', () => {
      啟音()
      播音效('click')
      if (劇本索引 > 0) {
        劇本索引 -= 1
        渲染台詞()
      }
    })
  }

  故事下一句鈕.addEventListener('click', () => {
    啟音()
    播音效('click')
    if (劇本索引 < 當前劇本.length - 1) {
      劇本索引 += 1
      渲染台詞()
    } else {
      停語音()
      if (劇本結束回呼) 劇本結束回呼()
    }
  })

  // ===== 5. 特寫彈窗與共用提示工具 =====
  function 開啟特寫(標題, html內容) {
    找('closeup-title').textContent = 標題
    找('closeup-body').innerHTML = html內容
    找('closeup-modal').hidden = false
  }

  function 關閉特寫() {
    找('closeup-modal').hidden = true
  }

  function 設定訊息(id, 文字, 類型 = '') {
    const el = 找(id)
    if (!el) return
    el.textContent = 文字
    el.classList.remove('ok', 'error', 'hint')
    if (類型) el.classList.add(類型)
  }

  function 震動(el) {
    if (!el) return
    el.classList.remove('shake')
    void el.offsetWidth
    el.classList.add('shake')
  }

  // ============================================================================
  // 第一幕｜保全室密室（4 熱點道具連鎖 → 0716 密碼鎖 → 監視器停格 → 磅秤對時）
  // ============================================================================
  const r1State = {
    mugChecked: false,
    drawerOpened: false,
    boardLit: false,
    boxUnlocked: false
  }

  function 進第一幕開場故事() {
    更新進度(1, '第一幕 · 尾牙頭獎失竊')
    播放劇本([
      {
        img: 'laochen.jpg', time: '20:20', loc: '松月飯店 · 保全室',
        speaker: '老陳 · 帶你入行的師父', roleClass: 'speaker-laochen',
        text: '「欸，筆要掉了。我月底就退休了，今晚是最後一班。」',
        voice: 'v_laochen_01', ms: 3200
      },
      {
        img: 'laochen.jpg', time: '20:21', loc: '松月飯店 · 保全室',
        speaker: '老陳', roleClass: 'speaker-laochen',
        text: '「等一下主委來拿單，一定會問你八點金條在不在。」',
        voice: 'v_laochen_04', ms: 3800
      },
      {
        img: 'room.jpg', time: '20:21', loc: '松月飯店 · 保全室',
        speaker: '你 · 晚班保全', roleClass: 'speaker-you',
        text: '「我看他把盒子放上去，六百二十八克。裡面我沒看到。」',
        voice: 'v_you_03', ms: 4400
      },
      {
        img: 'laochen.jpg', time: '20:22', loc: '松月飯店 · 保全室',
        speaker: '老陳 · 點著值班簿', roleClass: 'speaker-laochen',
        text: '「對。你看見什麼，就簽什麼。」',
        voice: 'v_laochen_05', ms: 3000
      },
      {
        img: 'room.jpg', time: '20:23', loc: '松月飯店 · 保全室',
        speaker: '老陳 · 推門去顧車', roleClass: 'speaker-laochen',
        text: '「我去大門顧車。幫我看著台上，頭獎快開了。」',
        voice: 'v_laochen_06', ms: 3800
      },
      {
        img: 'stage_happy.jpg', time: '20:28', loc: '松月廳 · 主舞台',
        speaker: '主持人 · 尾牙現場', roleClass: 'speaker-host',
        text: '「恭喜第八桌！秀琴姐，兩隻手喔，這個很重！」',
        voice: 'v_host_02', ms: 4600
      },
      {
        img: 'stage_empty.jpg', time: '20:28', loc: '松月廳 · 主舞台',
        speaker: '主委 · 臉色驟變', roleClass: 'speaker-chair',
        text: '「柏翰，先放影片！」（主委猛地壓下紅盒蓋，台下一陣騷動）',
        voice: 'v_chair_01', sfx: 'alarm', ms: 3000
      },
      {
        img: 'stage_empty.jpg', time: '20:29', loc: '主舞台側 · 緊急通話',
        speaker: '主委 · 壓低聲音', roleClass: 'speaker-chair',
        text: '「不要聲張！立刻查後門監視器，看誰動過頭獎紅盒！」',
        voice: 'v_chair_02', ms: 3400
      },
      {
        img: 'stage_empty.jpg', time: '20:29', loc: '保全對講機 · 緊急呼叫',
        speaker: '主委 · 急喊', roleClass: 'speaker-chair',
        text: '「保全室！馬上接起來——我手上這盒，是空的！」',
        voice: 'v_chair_03', sfx: 'radio', ms: 3600
      }
    ], '🔎 進入第一幕密室：保全室 →', () => 啟動第一幕密室())
  }

  function 啟動第一幕密室() {
    停語音()
    更新進度(1, '第一幕 · 保全室密室')
    清空道具欄()
    r1State.mugChecked = false
    r1State.drawerOpened = false
    r1State.boardLit = false
    r1State.boxUnlocked = false

    找('r1-uv-overlay').hidden = true
    找('r1-note-half1').textContent = '抽屜殘頁：尚未取得'
    找('r1-note-half1').classList.remove('found')
    找('r1-note-half2').textContent = '白板紫光：尚未照射'
    找('r1-note-half2').classList.remove('found')

    ;['hs-r1-mug', 'hs-r1-drawer', 'hs-r1-board', 'hs-r1-box'].forEach((id) => {
      找(id).classList.remove('done')
    })

    設定訊息('r1-feedback', '428 克純金條不翼而飛！快在保全室翻找道具，解開後門監視器控制箱。')
    切視圖('view-room1')
  }

  // 第一幕 4 個場景熱點互動
  找('r1-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    // 1. 桌邊老陳馬克杯
    if (key === 'r1-mug') {
      if (!r1State.mugChecked) {
        r1State.mugChecked = true
        獲得道具('key')
        hs.classList.add('done')
        設定訊息('r1-feedback', '移開老陳的熱茶杯墊，底下藏著一把「🗝️ 抽屜小鑰匙」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r1-feedback', '老陳的馬克杯還冒著熱氣，杯墊底下已經沒有其他東西了。')
      }
      return
    }

    // 2. 上鎖辦公桌抽屜
    if (key === 'r1-drawer') {
      if (r1State.drawerOpened) {
        播音效('click')
        開啟特寫('📄 撕了一半的驗收單（左半殘頁）', `
          <div class="paper-closeup">
            <div>松月飯店尾牙頭獎入庫驗收單（殘頁）</div>
            <p style="margin:8px 0 4px;">左半邊清晰留著字跡：</p>
            <div class="paper-code">頭獎編號前兩碼：07</div>
          </div>
        `)
        return
      }
      if (手持道具Id === 'key') {
        消耗道具('key')
        r1State.drawerOpened = true
        hs.classList.add('done')
        播音效('unlock')
        獲得道具('uv')
        獲得道具('receipt')
        找('r1-note-half1').textContent = '抽屜殘頁：前兩碼 07'
        找('r1-note-half1').classList.add('found')
        設定訊息('r1-feedback', '咔嗒！鑰匙解開抽屜！裡面找到「🔦 紫外檢驗燈」與「📄 撕了一半的驗收單」！', 'ok')
        開啟特寫('🔓 抽屜已解鎖！發現兩樣關鍵物品', `
          <div class="paper-closeup">
            <div>📄 撕了一半的驗收單（已收進道具欄）</div>
            <p style="margin:8px 0 4px;">殘頁左半字跡清楚寫著：</p>
            <div class="paper-code">頭獎編號前兩碼：07</div>
            <p style="margin:10px 0 0; font-size:0.9rem; color:#7c2d12;">同時獲得 <strong>🔦 紫外檢驗燈</strong>（已收入底部道具欄）！</p>
          </div>
        `)
      } else if (手持道具Id) {
        播音效('wrong')
        設定訊息('r1-feedback', '這個道具打不開抽屜喔！先放下或換上正確的鑰匙試試。', 'error')
      } else {
        播音效('wrong')
        設定訊息('r1-feedback', '抽屜鎖著，老陳習慣把備用鑰匙藏在桌邊順手的地方。', 'error')
      }
      return
    }

    // 3. 牆上白板值班表
    if (key === 'r1-board') {
      if (r1State.boardLit) {
        播音效('uv')
        開啟特寫('🔦 紫外光下的白板值班表', `
          <div class="uv-closeup">
            <div>藍紫光一照，隱形墨水立刻浮現！</div>
            <div class="uv-glow-text">後兩碼：16</div>
            <p style="margin:0; font-size:0.88rem; color:#d8b4fe;">結合抽屜殘頁的前兩碼，就能湊齊監視器控制箱的 4 位數密碼！</p>
          </div>
        `)
        return
      }
      if (手持道具Id === 'uv') {
        r1State.boardLit = true
        消耗道具('uv')
        hs.classList.add('done')
        播音效('uv')
        找('r1-uv-overlay').hidden = false
        找('r1-note-half2').textContent = '白板紫光：後兩碼 16'
        找('r1-note-half2').classList.add('found')
        設定訊息('r1-feedback', '紫光掃過白板值班表，隱形墨水浮現發光字跡「後兩碼：16」！', 'ok')
        開啟特寫('🔦 紫外光顯影成功！', `
          <div class="uv-closeup">
            <div>藍紫光掃過白板右下角，防偽隱形墨水亮了起來！</div>
            <div class="uv-glow-text">後兩碼：16</div>
            <p style="margin:0; font-size:0.88rem; color:#d8b4fe;">現在去點右側牆上的「監視器控制箱」，輸入湊齊的 4 位數密碼吧！</p>
          </div>
        `)
      } else if (手持道具Id) {
        播音效('wrong')
        設定訊息('r1-feedback', '這東西對白板沒反應。便條寫著要用「紫光」照。', 'error')
      } else {
        播音效('click')
        設定訊息('r1-feedback', '白板上只有普通值班表，右下角貼著老陳便條：「防偽隱形墨水留後兩碼，用紫光照」。')
      }
      return
    }

    // 4. 後門監視器控制箱（彈出 4 格密碼鎖，絕不提示答案）
    if (key === 'r1-box') {
      播音效('click')
      開啟密碼鎖彈窗()
    }
  })

  // 第一幕漸進提示
  找('btn-r1-hint').addEventListener('click', () => {
    播音效('click')
    if (!r1State.mugChecked) {
      設定訊息('r1-feedback', '💡 提示：先點桌邊左下方的「老陳馬克杯」，移開杯墊找備用鑰匙！', 'hint')
    } else if (!r1State.drawerOpened) {
      設定訊息('r1-feedback', '💡 提示：先點底部道具欄裡的「🗝️ 抽屜小鑰匙」手持裝備，再去點「上鎖抽屜」！', 'hint')
    } else if (!r1State.boardLit) {
      設定訊息('r1-feedback', '💡 提示：先點底部道具欄裡的「🔦 紫外檢驗燈」手持裝備，再去點牆上的「白板值班表」！', 'hint')
    } else {
      設定訊息('r1-feedback', '💡 提示：上下兩半線索都湊齊了（請看上方「現場筆記」），點擊右側「監視器控制箱」輸入 4 位數密碼！', 'hint')
    }
  })

  // ===== 第一幕彈窗：4 格密碼鎖（面板絕不提示答案） =====
  const lockDigits = [0, 0, 0, 0]
  let lockActive = 0
  let lockSolved = false

  function 初始化密碼鎖() {
    const row = 找('lock-dials')
    row.innerHTML = ''
    for (let i = 0; i < 4; i++) {
      const slot = document.createElement('div')
      slot.className = 'dial-slot'
      slot.innerHTML = `
        <button type="button" class="btn-pad dial-arrow" data-up="${i}" aria-label="第 ${i + 1} 格加一">▲</button>
        <button type="button" class="dial-screen ${i === 0 ? 'active-slot' : ''}" id="lock-slot-${i}" data-slot="${i}" aria-label="第 ${i + 1} 格數字">0</button>
        <button type="button" class="btn-pad dial-arrow" data-down="${i}" aria-label="第 ${i + 1} 格減一">▼</button>
      `
      row.appendChild(slot)
    }

    row.addEventListener('click', (e) => {
      if (lockSolved) return
      const up = e.target.closest('[data-up]')
      const down = e.target.closest('[data-down]')
      const slot = e.target.closest('[data-slot]')
      if (up) {
        const idx = Number(up.dataset.up)
        lockActive = idx
        lockDigits[idx] = (lockDigits[idx] + 1) % 10
        播音效('tick')
        更新密碼鎖畫面()
      } else if (down) {
        const idx = Number(down.dataset.down)
        lockActive = idx
        lockDigits[idx] = (lockDigits[idx] + 9) % 10
        播音效('tick')
        更新密碼鎖畫面()
      } else if (slot) {
        lockActive = Number(slot.dataset.slot)
        播音效('click')
        更新密碼鎖畫面()
      }
    })

    找('lock-numpad').addEventListener('click', (e) => {
      if (lockSolved) return
      const numBtn = e.target.closest('[data-num]')
      if (!numBtn) return
      lockDigits[lockActive] = Number(numBtn.dataset.num)
      lockActive = (lockActive + 1) % 4
      播音效('tick')
      更新密碼鎖畫面()
    })

    找('lock-clear').addEventListener('click', () => {
      if (lockSolved) return
      lockDigits.fill(0)
      lockActive = 0
      播音效('click')
      更新密碼鎖畫面()
      設定訊息('lock-feedback', '已歸零。請輸入由現場線索湊齊的 4 位數密碼。')
    })

    找('lock-unlock').addEventListener('click', () => {
      if (lockSolved) return
      const code = lockDigits.join('')
      if (code === '0716') {
        lockSolved = true
        r1State.boxUnlocked = true
        播音效('unlock')
        找('lock-box').classList.add('unlocked')
        找('lock-status').textContent = '🔓 咔嗒！後門監視器控制箱已解鎖！'
        設定訊息('lock-feedback', '✓ 密碼正確！正在開啟 20:13 後門監視器畫面……', 'ok')
        setTimeout(() => {
          找('lock-modal').hidden = true
          啟動後門監視器()
        }, 950)
      } else {
        播音效('wrong')
        震動(找('lock-box'))
        設定訊息('lock-feedback', `密碼「${code}」錯誤！請回到保全室湊齊前後兩段線索再輸入。`, 'error')
      }
    })

    找('btn-close-lock').addEventListener('click', () => {
      播音效('click')
      找('lock-modal').hidden = true
    })
  }

  function 更新密碼鎖畫面() {
    for (let i = 0; i < 4; i++) {
      const el = 找(`lock-slot-${i}`)
      el.textContent = String(lockDigits[i])
      el.classList.toggle('active-slot', i === lockActive)
    }
  }

  function 開啟密碼鎖彈窗() {
    lockSolved = false
    lockDigits.fill(0)
    lockActive = 0
    找('lock-box').classList.remove('unlocked')
    找('lock-status').textContent = '請輸入 4 位數防偽密碼以開啟監視器'
    設定訊息('lock-feedback', '面板上沒有任何提示，必須靠現場找到的前後兩半線索拼出密碼。')
    更新密碼鎖畫面()
    找('lock-modal').hidden = false
  }

  // ===== 第一幕收尾機關 1｜後門監視器停格（Canvas + hallway_cctv.jpg） =====
  const cctvImg = new Image()
  cctvImg.src = 'hallway_cctv.jpg'

  let cctvSec = 0.0
  let cctvPlaying = true
  let cctvRaf = null
  let cctvLastTs = 0

  function cctv停止動畫() {
    cctvPlaying = false
    if (cctvRaf) cancelAnimationFrame(cctvRaf)
    cctvRaf = null
  }

  function cctv清晰區間() {
    return cctvSec >= 4.0 && cctvSec <= 7.0
  }

  function 繪製監視器() {
    const canvas = 找('cctv-canvas')
    const ctx = canvas.getContext('2d')
    const w = canvas.width
    const h = canvas.height

    ctx.fillStyle = '#06080d'
    ctx.fillRect(0, 0, w, h)

    const 清晰 = cctv清晰區間()
    const zoom = 清晰 ? 1.55 : 1.0
    const focusX = 0.52
    const focusY = 0.44

    if (cctvImg.complete && cctvImg.naturalWidth > 0) {
      ctx.save()
      const sx = Math.max(0, (cctvImg.naturalWidth * focusX) - (cctvImg.naturalWidth / zoom) / 2)
      const sy = Math.max(0, (cctvImg.naturalHeight * focusY) - (cctvImg.naturalHeight / zoom) / 2)
      const sw = cctvImg.naturalWidth / zoom
      const sh = cctvImg.naturalHeight / zoom
      ctx.drawImage(cctvImg, sx, sy, sw, sh, 0, 0, w, h)
      ctx.restore()
    }

    // 監控掃描線
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)

    const progress = cctvSec / 10.0
    const personX = w * (0.22 + progress * 0.52)
    const personY = h * 0.46

    if (清晰) {
      ctx.strokeStyle = '#4ade80'
      ctx.lineWidth = 3
      ctx.strokeRect(w * 0.34, h * 0.18, w * 0.32, h * 0.58)

      // 右上角放大胸牌 42
      const bx = w - 216
      const by = 52
      ctx.fillStyle = 'rgba(9, 13, 20, 0.92)'
      ctx.fillRect(bx, by, 194, 128)
      ctx.strokeStyle = '#f5c451'
      ctx.lineWidth = 3
      ctx.strokeRect(bx, by, 194, 128)

      ctx.fillStyle = '#f5c451'
      ctx.font = 'bold 14px "Noto Sans TC", sans-serif'
      ctx.fillText('🔍 自動放大對焦 · 胸牌', bx + 14, by + 24)

      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(bx + 36, by + 38, 122, 74)
      ctx.fillStyle = '#b91c1c'
      ctx.fillRect(bx + 36, by + 38, 122, 18)
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 11px sans-serif'
      ctx.fillText('松月尾牙工作證', bx + 54, by + 51)
      ctx.fillStyle = '#0f172a'
      ctx.font = '900 44px Consolas, monospace'
      ctx.fillText('42', bx + 68, by + 100)
    } else {
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.72)'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.strokeRect(personX - 44, personY - 68, 88, 136)
      ctx.setLineDash([])
      ctx.fillStyle = 'rgba(11, 13, 18, 0.82)'
      ctx.fillRect(personX - 58, personY - 94, 116, 22)
      ctx.fillStyle = '#fde68a'
      ctx.font = 'bold 12px "Noto Sans TC", sans-serif'
      ctx.fillText('畫面晃動 · 模糊', personX - 46, personY - 78)
    }

    // 左上角時間戳
    ctx.fillStyle = 'rgba(0, 0, 0, 0.76)'
    ctx.fillRect(14, 12, 260, 34)
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(30, 29, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 16px Consolas, monospace'
    const formatted = cctvSec >= 10 ? '20:13:10.0' : `20:13:0${cctvSec.toFixed(1)}`
    ctx.fillText(`CAM-02  ${formatted}`, 44, 35)

    找('cctv-time-label').textContent = formatted
    找('cctv-range').value = String(cctvSec.toFixed(1))

    const badge = 找('cctv-focus-badge')
    const reportBtn = 找('btn-cctv-report')
    if (清晰) {
      badge.classList.add('locked')
      badge.textContent = '✓ 已自動放大對焦！背影胸牌清晰顯示：42 號'
      reportBtn.hidden = false
      設定訊息('cctv-feedback', '鎖定清晰畫面！送紅盒的人是 42 號員工，立刻通報大門老陳攔人！', 'ok')
    } else {
      badge.classList.remove('locked')
      badge.textContent = '目前畫面模糊，請停格在 20:13:04～20:13:07'
    }
  }

  function cctv迴圈(ts) {
    if (!cctvPlaying) return
    if (!cctvLastTs) cctvLastTs = ts
    const dt = (ts - cctvLastTs) / 1000
    cctvLastTs = ts
    cctvSec = (cctvSec + dt * 1.1) % 10.0
    繪製監視器()
    cctvRaf = requestAnimationFrame(cctv迴圈)
  }

  function cctv設定播放(play) {
    cctvPlaying = play
    找('cctv-play').textContent = play ? '⏸ 暫停' : '▶ 播放'
    if (play) {
      cctvLastTs = 0
      cctvRaf = requestAnimationFrame(cctv迴圈)
    } else if (cctvRaf) {
      cancelAnimationFrame(cctvRaf)
      cctvRaf = null
    }
  }

  function cctv微調(delta) {
    cctv設定播放(false)
    cctvSec = Math.max(0, Math.min(10, Math.round((cctvSec + delta) * 10) / 10))
    播音效('tick')
    繪製監視器()
  }

  function 啟動後門監視器() {
    停語音()
    更新進度(1, '第一幕 · 後門監視器停格')
    cctvSec = 0.0
    找('btn-cctv-report').hidden = true
    設定訊息('cctv-feedback', '調整時間軸或點微調按鈕，停格在 20:13:04～20:13:07 看清胸牌！')
    切視圖('view-cctv')
    繪製監視器()
    cctv設定播放(true)
  }

  找('cctv-m10').addEventListener('click', () => cctv微調(-1.0))
  找('cctv-m02').addEventListener('click', () => cctv微調(-0.2))
  找('cctv-p02').addEventListener('click', () => cctv微調(0.2))
  找('cctv-p10').addEventListener('click', () => cctv微調(1.0))
  找('cctv-play').addEventListener('click', () => {
    播音效('click')
    cctv設定播放(!cctvPlaying)
  })
  找('cctv-range').addEventListener('input', (e) => {
    cctv設定播放(false)
    cctvSec = Number(e.target.value)
    繪製監視器()
  })
  找('btn-cctv-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('cctv-feedback', '💡 提示：先按「⏸ 暫停」，再點 [+1.0s] 或拖動滑桿到 20:13:05.0 左右，右上角會自動放大胸牌 42！', 'hint')
  })
  找('btn-cctv-report').addEventListener('click', () => {
    cctv停止動畫()
    播音效('radio')
    進接駁車對話故事()
  })

  function 進接駁車對話故事() {
    更新進度(1, '第一幕 · 接駁車攔下 42 號')
    播放劇本([
      {
        img: 'jialing_bus.jpg', time: '20:31', loc: '飯店大門 · 接駁車邊',
        speaker: '老陳 · 對講機回報', roleClass: 'speaker-laochen',
        text: '「四十二號？是禮儀組許佳玲，她就在接駁車門邊！我請她過來接電話。」',
        voice: 'v_laochen_08', sfx: 'radio', ms: 4200
      },
      {
        img: 'jialing_bus.jpg', time: '20:32', loc: '飯店大門 · 接駁車邊',
        speaker: '許佳玲 · 42 號（紅著眼眶）', roleClass: 'speaker-jialing',
        text: '「喂？對不起……耳機一直催我說主委改流程，叫我先把紅盒送到台側，簽名回來再補。」',
        voice: 'v_jialing_02', ms: 5600
      },
      {
        img: 'jialing_bus.jpg', time: '20:32', loc: '飯店大門 · 接駁車邊',
        speaker: '許佳玲 · 42 號', roleClass: 'speaker-jialing',
        text: '「我兩手去捧的時候輕得嚇人，差點撞到下巴！我拿到時裡面就已經是空的了！」',
        voice: 'v_jialing_04', ms: 5800
      },
      {
        img: 'room.jpg', time: '20:33', loc: '保全室 · 鎖定真正關鍵',
        speaker: '你 · 立刻反應過來', roleClass: 'speaker-you',
        text: '「如果 20:13 佳玲拿到盒子時就已經是空的，那 20:00 到 20:13 之間，到底是誰刷卡進過獎品間？」',
        voice: 'v_v14_you_01', ms: 5200
      }
    ], '🪪 查獎品間門禁刷卡紀錄（進入第二幕）→', () => 進第二幕過場故事())
  }

  // ===== 第一幕收尾機關 2｜電子磅秤對時（19:54:20 → 19:50:00） =====
  const CLOCK_REF_SEC = 19 * 3600 + 50 * 60
  let clockOffsetSec = 260 // 快 4 分 20 秒
  let clockSolved = false

  function 格式時分秒(totalSec) {
    const h = Math.floor(totalSec / 3600) % 24
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
  }

  function 更新磅秤畫面() {
    找('clock-scale-time').textContent = 格式時分秒(CLOCK_REF_SEC + clockOffsetSec)
    const card = 找('clock-scale-card')
    const diff = 找('clock-diff-label')

    if (clockOffsetSec === 0) {
      card.classList.add('aligned')
      diff.textContent = '✓ 完全對齊！誤差 0 秒'
      if (!clockSolved) {
        clockSolved = true
        播音效('ding')
        找('clock-controls').hidden = true
        找('clock-conclusion').hidden = false
        設定訊息('clock-feedback', '✓ 對時完成！20:08 金條就消失了，20:13 才拿盒子的佳玲是清白的！', 'ok')
        播語音('v_v14_you_01', null, 4800)
      }
    } else {
      card.classList.remove('aligned')
      const abs = Math.abs(clockOffsetSec)
      const mm = Math.floor(abs / 60)
      const ss = abs % 60
      const dir = clockOffsetSec > 0 ? '快' : '慢'
      diff.textContent = `誤差：${dir} ${mm} 分 ${ss} 秒`
      設定訊息(
        'clock-feedback',
        clockOffsetSec > 0
          ? '磅秤比大廳標準時間快，請按 [-60s] 或 [-10s] 往回調！'
          : '調過頭變慢囉！按 [+10s] 或 [+60s] 補回來。'
      )
    }
  }

  function 調整磅秤(delta) {
    if (clockSolved) return
    clockOffsetSec = Math.max(-600, Math.min(600, clockOffsetSec + delta))
    播音效('tick')
    更新磅秤畫面()
  }

  function 啟動磅秤對時() {
    停語音()
    更新進度(1, '第一幕 · 電子磅秤對時')
    clockOffsetSec = 260
    clockSolved = false
    找('clock-controls').hidden = false
    找('clock-conclusion').hidden = true
    切視圖('view-clock')
    更新磅秤畫面()
  }

  找('clock-m60').addEventListener('click', () => 調整磅秤(-60))
  找('clock-m10').addEventListener('click', () => 調整磅秤(-10))
  找('clock-p10').addEventListener('click', () => 調整磅秤(10))
  找('clock-p60').addEventListener('click', () => 調整磅秤(60))
  找('btn-clock-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('clock-feedback', '💡 提示：19:54:20 比 19:50:00 快了 4 分 20 秒，連按 4 次 [-60s] 再按 2 次 [-10s] 就能對齊！', 'hint')
  })
  找('btn-clock-next').addEventListener('click', () => {
    播音效('click')
    進第二幕過場故事()
  })

  // ============================================================================
  // 第二幕｜後廊錄影亭密室（3 熱點道具連鎖 → 反光尋物）
  // ============================================================================
  const r2State = {
    bagChecked: false,
    crateChecked: false,
    cablePlugged: false,
    cardRead: false
  }

  function 進第二幕過場故事() {
    更新進度(2, '第二幕 · 門禁卡與錄影亭')
    播放劇本([
      {
        img: 'drawer_card.jpg', time: '20:35', loc: '保全室 · 借卡單',
        speaker: '老陳 · 拿出門禁借卡單', roleClass: 'speaker-laochen',
        text: '「先別急。這是獎品間門禁 6 號卡借卡單——20:06 到 20:09 有人刷卡進過獎品間！」',
        voice: 'v_s2_laochen_01', ms: 5400
      },
      {
        img: 'jialing_bus.jpg', time: '20:37', loc: '往後廊錄影亭途中',
        speaker: '許佳玲 · 20:08 在台上頒獎有不在場證明', roleClass: 'speaker-jialing',
        text: '「20:08 我全程在台上頒獎！我們快去後廊錄影亭找攝影師林佑安，他那台主機當時開著錄影！」',
        voice: 'v_s2_jialing_01', ms: 5400
      },
      {
        img: 'stage2_booth.jpg', time: '20:39', loc: '後廊錄影亭 · 17 號林佑安',
        speaker: '林佑安 · 急著撤場的攝影師', roleClass: 'speaker-you',
        text: '「我清的是備用機副本！公司主卡我塞在背包裡，讀卡機線剛收進雜物箱，要看畫面你們自己接筆電讀！」',
        voice: 'v_s2_lin_01', ms: 5800
      }
    ], '🔎 進入第二幕密室：後廊錄影亭 →', () => 啟動第二幕密室())
  }

  function 啟動第二幕密室() {
    停語音()
    更新進度(2, '第二幕 · 後廊錄影亭密室')
    清空道具欄()
    r2State.bagChecked = false
    r2State.crateChecked = false
    r2State.cablePlugged = false
    r2State.cardRead = false

    找('r2-status-cable').textContent = '讀卡機轉接線：未連接'
    找('r2-status-cable').classList.remove('found')
    找('r2-status-card').textContent = '攝影主卡：未插入'
    找('r2-status-card').classList.remove('found')

    ;['hs-r2-bag', 'hs-r2-crate', 'hs-r2-laptop'].forEach((id) => {
      找(id).classList.remove('done')
    })

    設定訊息('r2-feedback', '翻找錄影亭裡的背包與雜物箱，把讀卡機線和主卡找出來接上筆電！')
    切視圖('view-room2')
  }

  找('r2-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    // 1. 地上的攝影背包
    if (key === 'r2-bag') {
      if (!r2State.bagChecked) {
        r2State.bagChecked = true
        獲得道具('sdcard')
        hs.classList.add('done')
        設定訊息('r2-feedback', '拉開攝影背包暗袋，撿到「💾 主卡記憶卡」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r2-feedback', '攝影背包暗袋已經空了。')
      }
      return
    }

    // 2. 腳架旁雜物箱
    if (key === 'r2-crate') {
      if (!r2State.crateChecked) {
        r2State.crateChecked = true
        獲得道具('cable')
        hs.classList.add('done')
        設定訊息('r2-feedback', '撥開雜物箱裡的鏡頭布，找到「🔌 讀卡機轉接線」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r2-feedback', '雜物箱裡只剩幾條備用魔鬼氈與鏡頭布。')
      }
      return
    }

    // 3. 錄影亭筆電
    if (key === 'r2-laptop') {
      if (!r2State.cablePlugged) {
        if (手持道具Id === 'cable') {
          消耗道具('cable')
          r2State.cablePlugged = true
          播音效('unlock')
          找('r2-status-cable').textContent = '讀卡機轉接線：✓ 已插上'
          找('r2-status-cable').classList.add('found')
          設定訊息('r2-feedback', '咔噠！已把「🔌 讀卡機轉接線」插上筆電！現在手持「💾 主卡記憶卡」點擊筆電讀取！', 'ok')
        } else if (手持道具Id === 'sdcard') {
          播音效('wrong')
          設定訊息('r2-feedback', '筆電還沒接上讀卡機轉接線，記憶卡插不進去喔！先去雜物箱找轉接線並插上。', 'error')
        } else {
          播音效('wrong')
          設定訊息('r2-feedback', '筆電沒接讀卡機，無法讀取主卡。先去翻找「🔌 讀卡機轉接線」與「💾 主卡記憶卡」！', 'error')
        }
        return
      }

      if (!r2State.cardRead) {
        if (手持道具Id === 'sdcard') {
          消耗道具('sdcard')
          r2State.cardRead = true
          hs.classList.add('done')
          播音效('ding')
          找('r2-status-card').textContent = '攝影主卡：✓ 讀取成功'
          找('r2-status-card').classList.add('found')
          設定訊息('r2-feedback', '✓ 主卡讀取成功！正在播放 20:09:12 錄影畫面……', 'ok')
          setTimeout(() => 進反光尋物前導(), 900)
        } else {
          播音效('wrong')
          設定訊息('r2-feedback', '讀卡機已經接好了！請點擊底部道具欄的「💾 主卡記憶卡」手持裝備，再點筆電讀取。', 'error')
        }
      }
    }
  })

  找('btn-r2-hint').addEventListener('click', () => {
    播音效('click')
    if (!r2State.crateChecked) {
      設定訊息('r2-feedback', '💡 提示：先點右下角的「雜物箱」撿起讀卡機轉接線！', 'hint')
    } else if (!r2State.cablePlugged) {
      設定訊息('r2-feedback', '💡 提示：先點底部道具欄的「🔌 讀卡機轉接線」手持裝備，再點中間的「錄影亭筆電」！', 'hint')
    } else if (!r2State.bagChecked) {
      設定訊息('r2-feedback', '💡 提示：點左下角地上的「攝影背包」撿起主卡記憶卡！', 'hint')
    } else {
      設定訊息('r2-feedback', '💡 提示：點底部道具欄的「💾 主卡記憶卡」手持裝備，再點「錄影亭筆電」讀取 20:09:12 畫面！', 'hint')
    }
  })

  function 進反光尋物前導() {
    更新進度(2, '第二幕 · 20:09:12 錄影畫面')
    播放劇本([
      {
        img: 'stage2_reflection.jpg', time: '20:40', loc: '錄影亭主卡 · 20:09:12',
        speaker: '許佳玲 · 突然指著螢幕左側大喊', roleClass: 'speaker-jialing',
        text: '「等一下！左邊玻璃展示櫃的反光裡……照到獎品間的門打開了！」',
        voice: 'v_s2_jialing_03', sfx: 'alarm', ms: 5200
      }
    ], '🔍 親自點出玻璃反光裡的身影 →', () => 啟動反光尋物())
  }

  // ===== 第二幕收尾機關｜玻璃反光尋物（熱區 left:18%; top:20%; width:26%; height:52%） =====
  let refSolved = false

  function 啟動反光尋物() {
    停語音()
    更新進度(2, '第二幕 · 玻璃反光尋物')
    refSolved = false
    找('ref-stage').classList.remove('zoomed')
    找('ref-ripple').hidden = true
    找('ref-found-ring').hidden = true
    找('ref-reveal').hidden = true
    設定訊息('ref-feedback', '仔細觀察 20:09:12 畫面，點出反光中偷走出獎品間的身影！')
    切視圖('view-reflect')
  }

  找('ref-stage').addEventListener('click', (e) => {
    if (refSolved) return
    const rect = 找('ref-stage').getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * 100
    const py = ((e.clientY - rect.top) / rect.height) * 100

    // 熱區 left:18%..44%, top:20%..72%
    const hit = px >= 18 && px <= 44 && py >= 20 && py <= 72

    if (hit) {
      refSolved = true
      播音效('unlock')
      找('ref-stage').classList.add('zoomed')
      找('ref-found-ring').hidden = false
      找('ref-reveal').hidden = false
      設定訊息('ref-feedback', '✓ 抓到了！左側玻璃反光中正是周柏翰拿著牛皮信封走出獎品間！', 'ok')
      播語音('v_s2_jialing_04', null, 5800)
    } else {
      播音效('wrong')
      const ripple = 找('ref-ripple')
      ripple.hidden = false
      ripple.style.left = `${px}%`
      ripple.style.top = `${py}%`
      ripple.style.animation = 'none'
      void ripple.offsetWidth
      ripple.style.animation = ''

      let dir = '往左側玻璃反光處看！'
      if (px < 18) dir = '再往右一點點，對準左側玻璃門縫的反光！'
      else if (px > 44) dir = '太靠右邊囉！視線往左移到左側玻璃反光處！'
      else if (py < 20) dir = '太上面囉！視線往下移到玻璃中央！'
      else if (py > 72) dir = '太下面囉！視線往上移到玻璃中央！'

      設定訊息('ref-feedback', `這裡沒異常——${dir}`, 'error')
    }
  })

  找('btn-ref-hint').addEventListener('click', () => {
    播音效('click')
    設定訊息('ref-feedback', '💡 提示：點畫面「左半邊中段」（約左起 1/3 處的玻璃展示櫃反光）！', 'hint')
  })

  找('btn-ref-next').addEventListener('click', () => {
    播音效('click')
    進第三幕廣播與過場()
  })

  // ============================================================================
  // 第三幕｜舞台右側信箱密室（4 熱點道具連鎖 → 秤重 452g → 美工刀劃開 → 雙結局）
  // ============================================================================
  const r3State = {
    audioChecked: false,
    basketChecked: false,
    scalePowered: false,
    hasCutter: false,
    dWeighed: false
  }

  function 進第三幕廣播與過場() {
    更新進度(3, '第三幕 · 攔截時光信箱')
    播放劇本([
      {
        img: 'stage2_reflection.jpg', time: '20:42', loc: '後廊錄影亭 · 大廳廣播響起',
        speaker: '主持人廣播 · 全場封箱倒數', roleClass: 'speaker-host',
        text: '「各位同仁，『寫給明年的我』時光信箱要封箱囉！還有人沒投信嗎？」',
        voice: 'v_s2_host_03', sfx: 'radio', ms: 5400
      },
      {
        img: 'stage2_mailbox.jpg', time: '20:44', loc: '舞台右側 · 時光信箱推車',
        speaker: '周柏翰 · 36 號場控（冷笑擋在推車前）', roleClass: 'speaker-zhou',
        text: '「四百個人的信都在裡面，你們要一封一封拆嗎？」',
        voice: 'v_s2_zhou_01', ms: 4400
      },
      {
        img: 'stage2_mailbox.jpg', time: '20:45', loc: '舞台右側 · 老陳端來電子小秤',
        speaker: '老陳 · 按了電源卻沒亮', roleClass: 'speaker-laochen',
        text: '「柏翰，還記得我怎麼教你挑壞掉的麥克風嗎？裝了電池的，拿起來比較重……咦，這台小秤沒電了！」',
        voice: 'v_s2_laochen_02', ms: 5600
      }
    ], '🔎 進入第三幕密室：舞台右側 →', () => 啟動第三幕密室())
  }

  function 進第三幕過場故事() {
    進第三幕廣播與過場()
  }

  function 啟動第三幕密室() {
    停語音()
    更新進度(3, '第三幕 · 舞台右側信箱密室')
    清空道具欄()
    r3State.audioChecked = false
    r3State.basketChecked = false
    r3State.scalePowered = false
    r3State.hasCutter = false
    r3State.dWeighed = false

    找('r3-status-scale').textContent = '電子小秤：沒電關機'
    找('r3-status-scale').classList.remove('found')
    找('r3-status-cutter').textContent = '拆封工具：尚未取得'
    找('r3-status-cutter').classList.remove('found')

    ;['hs-r3-audio', 'hs-r3-basket', 'hs-r3-scale', 'hs-r3-mailbox'].forEach((id) => {
      找(id).classList.remove('done')
    })

    設定訊息('r3-feedback', '老陳的電子小秤沒電了，快在舞台右側找電池裝上，並準備拆封雙面膠的工具！')
    切視圖('view-room3')
  }

  找('r3-stage').addEventListener('click', (e) => {
    const hs = e.target.closest('.hotspot')
    if (!hs) return
    const key = hs.dataset.hs

    // 1. 音響器材箱
    if (key === 'r3-audio') {
      if (!r3State.audioChecked) {
        r3State.audioChecked = true
        獲得道具('battery')
        hs.classList.add('done')
        設定訊息('r3-feedback', '打開音響器材箱側袋，撿到「🔋 乾電池一組」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r3-feedback', '音響器材箱裡只剩幾支無線麥克風海綿套。')
      }
      return
    }

    // 2. 舞台膠帶工具籃
    if (key === 'r3-basket') {
      if (!r3State.basketChecked) {
        r3State.basketChecked = true
        r3State.hasCutter = true
        獲得道具('cutter')
        hs.classList.add('done')
        找('r3-status-cutter').textContent = '拆封工具：✓ 已有美工刀'
        找('r3-status-cutter').classList.add('found')
        設定訊息('r3-feedback', '在舞台膠帶工具籃裡翻出撤場用的「🔪 美工刀」！已收進底部道具欄。', 'ok')
      } else {
        播音效('click')
        設定訊息('r3-feedback', '工具籃裡只剩幾捲黑色大力膠帶。')
      }
      return
    }

    // 3. 沒電的電子小秤
    if (key === 'r3-scale') {
      if (r3State.scalePowered) {
        播音效('click')
        設定訊息('r3-feedback', '電子小秤已亮起綠燈顯示「0 g」！現在可以點上方的「金色時光信箱」逐封秤重！', 'ok')
        return
      }
      if (手持道具Id === 'battery') {
        消耗道具('battery')
        r3State.scalePowered = true
        hs.classList.add('done')
        播音效('ding')
        找('r3-status-scale').textContent = '電子小秤：✓ 已開機 (0 g)'
        找('r3-status-scale').classList.add('found')
        設定訊息('r3-feedback', '滴一聲！電子小秤亮起綠燈「0 g」！現在點上方的「金色時光信箱」把可疑信封抓出來秤！', 'ok')
      } else if (手持道具Id) {
        播音效('wrong')
        設定訊息('r3-feedback', '小秤需要電池才能開機喔！先去左邊音響器材箱找「🔋 乾電池一組」。', 'error')
      } else {
        播音效('wrong')
        設定訊息('r3-feedback', '電池槽是空的，去旁邊器材箱找找電池。', 'error')
      }
      return
    }

    // 4. 金色時光信箱
    if (key === 'r3-mailbox') {
      if (!r3State.scalePowered) {
        播音效('wrong')
        設定訊息('r3-feedback', '先幫老陳把電子小秤裝上電池再開箱，才抓得出哪一封藏了 428 克純金條！', 'error')
        return
      }
      播音效('click')
      開啟信箱秤重彈窗()
    }
  })

  找('btn-r3-hint').addEventListener('click', () => {
    播音效('click')
    if (!r3State.audioChecked) {
      設定訊息('r3-feedback', '💡 提示：先點左下角的「音響器材箱」撿起乾電池！', 'hint')
    } else if (!r3State.scalePowered) {
      設定訊息('r3-feedback', '💡 提示：先點底部道具欄的「🔋 乾電池一組」手持裝備，再點「電子小秤」裝上電池開機！', 'hint')
    } else if (!r3State.basketChecked) {
      設定訊息('r3-feedback', '💡 提示：順手點右下角「膠帶工具籃」拿「🔪 美工刀」，等下就能劃開被厚雙面膠封死的信封！', 'hint')
    } else {
      設定訊息('r3-feedback', '💡 提示：點中央的「金色時光信箱」，把 4 封可疑信封放上電子小秤抓出 452g 那封！', 'hint')
    }
  })

  // ===== 第三幕彈窗：4 封可疑信封＋電子數位秤 =====
  const 信封表 = {
    A: { name: '信封 A · 秀琴姐寫給明年', grams: 28, hit: false, desc: '普通手寫信紙，重量正常。' },
    B: { name: '信封 B · 主持人（附拍立得）', grams: 46, hit: false, desc: '多夾了一張拍立得照片，仍在正常範圍。' },
    C: { name: '信封 C · 老陳的空白祝福信', grams: 18, hit: false, desc: '只有薄薄一張信紙，輕飄飄的。' },
    D: { name: '信封 D · 周柏翰（雙面膠封死）', grams: 452, hit: true, desc: '⚠ 紅燈警報！452g 完美吻合 428g 純金條＋厚牛皮信封！' }
  }
  let mbAnimTimer = null

  function 更新拆封按鈕狀態() {
    const btn = 找('btn-mb-open-d')
    if (!r3State.dWeighed) {
      btn.hidden = true
      return
    }
    btn.hidden = false
    if (持有道具('cutter')) {
      btn.textContent = '🔪 用美工刀劃開雙面膠'
      btn.className = 'btn-gold btn-xl'
    } else {
      btn.textContent = '拆開這封 452 克信封'
      btn.className = 'btn-red btn-xl'
    }
  }

  function 開啟信箱秤重彈窗() {
    clearInterval(mbAnimTimer)
    找('mb-scale').classList.remove('alarm')
    找('mb-led').textContent = '🟢 已開機 · 待機中'
    找('mb-weight').textContent = '0 g'
    找('mb-plate-item').textContent = '秤盤空置中'
    找('mb-note').textContent = '點擊下方可疑信封放上電子小秤'
    設定訊息('mb-feedback', r3State.dWeighed ? '已鎖定 452g 可疑信封！' : '逐一點選信封秤重，找出藏著 428g 純金條的那一封！')
    更新拆封按鈕狀態()
    找('mailbox-modal').hidden = false
  }

  找('mb-envelopes').addEventListener('click', (e) => {
    const btn = e.target.closest('.env-btn')
    if (!btn) return
    const key = btn.dataset.env
    const info = 信封表[key]
    if (!info) return

    播音效('tick')
    clearInterval(mbAnimTimer)

    const machine = 找('mb-scale')
    const weightEl = 找('mb-weight')
    const ledEl = 找('mb-led')
    const noteEl = 找('mb-note')
    const plateEl = 找('mb-plate-item')

    plateEl.textContent = `秤盤上：${info.name}`
    machine.classList.remove('alarm')
    ledEl.textContent = '⚖ 秤重中…'

    let step = 0
    const steps = 14
    mbAnimTimer = setInterval(() => {
      step += 1
      weightEl.textContent = `${Math.round((info.grams * step) / steps)} g`
      if (step >= steps) {
        clearInterval(mbAnimTimer)
        weightEl.textContent = `${info.grams} g`
        noteEl.textContent = info.desc
        const meta = 找(`env-meta-${key}`)
        if (info.hit) {
          r3State.dWeighed = true
          machine.classList.add('alarm')
          ledEl.textContent = '🚨 紅燈超重警報'
          btn.classList.add('weighed-hit')
          meta.textContent = `已秤 · ${info.grams} g（⚠ 428g 純金條＋牛皮信封！）`
          播音效('alarm')
          設定訊息('mb-feedback', '抓到了！信封 D 重達 452 克，但封口被兩層厚雙面膠死死黏住！', 'ok')
          更新拆封按鈕狀態()
        } else {
          ledEl.textContent = '🟢 重量正常'
          btn.classList.add('weighed')
          meta.textContent = `已秤 · ${info.grams} g（正常）`
          播音效('click')
        }
      }
    }, 26)
  })

  找('btn-mb-open-d').addEventListener('click', () => {
    if (!持有道具('cutter')) {
      播音效('wrong')
      震動(找('btn-mb-open-d'))
      設定訊息('mb-feedback', '被兩層厚雙面膠死死封住，徒手撕不開！請先按右上角「返回現場」，去工具籃找美工刀！', 'error')
      return
    }
    消耗道具('cutter')
    播音效('slice')
    找('mailbox-modal').hidden = true
    進終極揭曉故事()
  })

  找('btn-close-mailbox').addEventListener('click', () => {
    clearInterval(mbAnimTimer)
    播音效('click')
    找('mailbox-modal').hidden = true
  })

  // ===== 終極揭曉與雙結局 =====
  function 進終極揭曉故事() {
    更新進度(4, '結案揭曉 · 金條原形畢露')
    播放劇本([
      {
        img: 'finale_goldbar.jpg', time: '20:47', loc: '舞台布幕後 · 劃開雙面膠信封',
        speaker: '你 · 舉起 452 克牛皮信封', roleClass: 'speaker-you',
        text: '「19:40 你就偷改撤場單要自己把信箱載走，這封 452 克、用雙面膠封死的信，你怎麼解釋？」',
        voice: 'v_v14_you_02', sfx: 'unlock', ms: 5800
      },
      {
        img: 'finale_goldbar.jpg', time: '20:47', loc: '舞台布幕後 · 金條 0716 原形畢露',
        speaker: '周柏翰 · 肩膀徹底垮了下來', roleClass: 'speaker-zhou',
        text: '「……你連 19:40 那張單都翻出來了？」',
        voice: 'v_v14_zhou_02', ms: 5200
      },
      {
        img: 'finale_goldbar.jpg', time: '20:48', loc: '金條末四碼 0716 · 黏著紅絨細毛',
        speaker: '周柏翰 · 低頭坦白', roleClass: 'speaker-zhou',
        text: '「上一場賠的錢我先拿去補了，明天十點十二個人要領薪水……原本談好拿兌換券，開場前董事長才改真金條，是我用耳機叫佳玲去拿的。」',
        voice: 'v_s3_zhou_02', ms: 6200
      }
    ], '🍵 回到保全室 · 最後的選擇 →', () => 啟動最終抉擇())
  }

  let 最後結局 = null

  function 啟動最終抉擇() {
    停語音()
    更新進度(4, '最終場 · 還有一格簽名')
    切視圖('view-choice')
    播語音('v_s3_laochen_03', null, 5600)
  }

  function 顯示結局(守住原則) {
    停語音()
    播音效('unlock')
    更新進度(4, 守住原則 ? '真結局 · 鐵面無私守門人' : '溫情結局 · 人情世故老江湖')

    最後結局 = 守住原則
      ? {
          kicker: '真結局 · 案件完美偵破',
          title: '鐵面無私守門人',
          subtitle: '「你看見什麼，就簽什麼。」',
          photo: 'finale_goldbar.jpg',
          epilogue: '老陳看著你，把手收了回去。他從口袋掏出那張「寫給明年的我」，用筆背在借卡單角落補寫「20:56 補記」，笑了一聲：「嗯，真的出師了。」散席的燈亮起，428 克純金條 0716 完好歸位，你也守住了入行第一課。'
        }
      : {
          kicker: '溫情妥協結局 · 案件偵破',
          title: '人情世故老江湖',
          subtitle: '「這行靠的是規矩，但今夜我替師父收尾。」',
          photo: 'laochen.jpg',
          epilogue: '你落筆替老陳簽下名字。老陳盯著那個簽名很久，把筆帽輕輕蓋上，端起熱茶說：「以後別這樣簽了，這行靠的不是人情……不過，謝謝你。」金條 0716 順利追回，老陳退休前最後一班平安落幕。'
        }

    找('end-kicker').textContent = 最後結局.kicker
    找('end-title').textContent = 最後結局.title
    找('end-subtitle').textContent = 最後結局.subtitle
    找('end-photo').src = 最後結局.photo
    找('end-epilogue').textContent = 最後結局.epilogue

    切視圖('view-ending')
    播語音('v_v14_you_03', null, 4600)
  }

  // 純前端 Canvas 生成 1080×1350 結案稱號 PNG 圖卡
  function 下載結案圖卡() {
    if (!最後結局) return
    播音效('click')

    const c = document.createElement('canvas')
    c.width = 1080
    c.height = 1350
    const ctx = c.getContext('2d')

    const grad = ctx.createLinearGradient(0, 0, 0, 1350)
    grad.addColorStop(0, '#0b0e16')
    grad.addColorStop(0.55, '#151b29')
    grad.addColorStop(1, '#0b0d12')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1080, 1350)

    ctx.strokeStyle = '#f5c451'
    ctx.lineWidth = 8
    ctx.strokeRect(42, 42, 996, 1266)
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(60, 60, 960, 1230)

    ctx.fillStyle = '#f5c451'
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px "Noto Sans TC", sans-serif'
    ctx.fillText('散席之前｜消失的尾牙頭獎 v16', 540, 140)

    ctx.fillStyle = '#cbd5e1'
    ctx.font = 'bold 28px "Noto Sans TC", sans-serif'
    ctx.fillText(最後結局.kicker, 540, 210)

    ctx.fillStyle = '#ffffff'
    ctx.font = '900 84px "Noto Sans TC", sans-serif'
    ctx.fillText(最後結局.title, 540, 330)

    ctx.fillStyle = '#fde68a'
    ctx.font = 'bold 36px "Noto Sans TC", sans-serif'
    ctx.fillText(最後結局.subtitle, 540, 405)

    ctx.strokeStyle = 'rgba(245, 196, 81, 0.5)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(160, 465)
    ctx.lineTo(920, 465)
    ctx.stroke()

    const records = [
      '✓ 第一幕｜鑰匙開抽屜＋紫光照白板湊齊 0716',
      '✓ 第一幕｜後門監視器鎖定 42 號＋校正磅秤誤差',
      '✓ 第二幕｜轉接線接筆電讀主卡＋玻璃反光抓包',
      '✓ 第三幕｜裝乾電池修小秤秤出 452g 紅燈警報',
      '✓ 第三幕｜美工刀劃開雙面膠找回 0716 純金條'
    ]
    ctx.textAlign = 'left'
    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'bold 30px "Noto Sans TC", sans-serif'
    records.forEach((line, idx) => {
      ctx.fillText(line, 130, 565 + idx * 80)
    })

    ctx.fillStyle = '#14532d'
    ctx.fillRect(260, 1020, 560, 92)
    ctx.strokeStyle = '#86efac'
    ctx.lineWidth = 4
    ctx.strokeRect(260, 1020, 560, 92)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 40px "Noto Sans TC", sans-serif'
    ctx.fillText('🏆 三幕密室全破 · 圓滿結案', 540, 1080)

    const today = new Date().toLocaleDateString('zh-TW')
    ctx.fillStyle = '#94a3b8'
    ctx.font = 'bold 24px Consolas, "Noto Sans TC", sans-serif'
    ctx.fillText(`頭獎金條編號：0716 (428g)  ·  結案日期：${today}`, 540, 1210)

    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = `散席之前v16_結案稱號_${最後結局.title}.png`
    a.click()
  }

  // ===== 6. 選關器與全域事件綁定 =====
  function 建立選關列表(容器Id, 關閉彈窗) {
    const box = 找(容器Id)
    box.innerHTML = ''
    幕次清單.forEach((m) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'btn-dark btn-chapter'
      btn.innerHTML = `<span>第 ${m.act} / 3 幕</span><strong>${m.short}</strong>`
      btn.addEventListener('click', () => {
        啟音()
        播音效('click')
        if (關閉彈窗) 找('chapter-modal').hidden = true
        m.start()
      })
      box.appendChild(btn)
    })
  }

  function 綁定全域事件() {
    找('btn-start').addEventListener('click', () => {
      啟音()
      播音效('click')
      進第一幕開場故事()
    })

    找('btn-cover-chapters').addEventListener('click', () => {
      啟音()
      播音效('click')
      找('chapter-modal').hidden = false
    })

    找('btn-chapters').addEventListener('click', () => {
      啟音()
      播音效('click')
      找('chapter-modal').hidden = false
    })

    找('btn-close-chapters').addEventListener('click', () => {
      播音效('click')
      找('chapter-modal').hidden = true
    })

    找('chapter-modal').addEventListener('click', (e) => {
      if (e.target.id === 'chapter-modal') 找('chapter-modal').hidden = true
    })

    找('btn-close-closeup').addEventListener('click', () => {
      播音效('click')
      關閉特寫()
    })
    找('btn-closeup-ok').addEventListener('click', () => {
      播音效('click')
      關閉特寫()
    })
    找('closeup-modal').addEventListener('click', (e) => {
      if (e.target.id === 'closeup-modal') 關閉特寫()
    })

    找('btn-mute').addEventListener('click', () => {
      靜音 = !靜音
      找('btn-mute').textContent = 靜音 ? '🔇 靜音' : '🔊 有聲'
      if (靜音) {
        語音機.pause()
        語音燈.hidden = true
      } else {
        啟音()
        播音效('click')
      }
    })

    找('btn-auto-toggle').addEventListener('click', () => {
      自動順播 = !自動順播
      const btn = 找('btn-auto-toggle')
      btn.textContent = 自動順播 ? '自動順播：開' : '自動順播：關'
      btn.setAttribute('aria-pressed', String(自動順播))
      播音效('click')
    })

    找('btn-end-truth').addEventListener('click', () => 顯示結局(true))
    找('btn-end-mercy').addEventListener('click', () => 顯示結局(false))
    找('btn-download-card').addEventListener('click', () => 下載結案圖卡())
    找('btn-restart-all').addEventListener('click', () => {
      播音效('click')
      進第一幕開場故事()
    })
  }

  // ===== 啟動初始化 =====
  初始化密碼鎖()
  建立選關列表('modal-chapter-grid', true)
  建立選關列表('ending-chapter-grid', false)
  綁定全域事件()
  渲染道具欄()
  更新進度(0, '序章 · 準備值班')
  切視圖('view-cover')
})
