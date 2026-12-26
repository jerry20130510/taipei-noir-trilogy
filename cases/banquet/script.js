// ============================================================================
// 散席之前｜消失的尾牙頭獎 v15（6 關流暢密室故事版）
// 嚴守手機 PWA 語音引擎硬規範（v0.3.1）：單一常駐 Audio、不重設 currentTime、不呼叫 load()
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
  const 找 = (id) => document.getElementById(id)

  // ===== 1. 單一常駐語音引擎與輕量 Web Audio 音效 =====
  const 語音機 = new Audio()
  語音機.preload = 'auto'

  let 靜音 = false
  let 自動順播 = true
  let 音境 = null
  let 演出序號 = 0
  let 劇情計時 = null
  let 當前視圖 = 'cover'
  let 最高進度 = 1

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

  // 純 Web Audio 合成互動音效（零外部檔案依賴，斷網可用）
  function 播音效(類型) {
    if (靜音) return
    啟音()
    if (!音境) return
    const t = 音境.currentTime

    if (類型 === 'click' || 類型 === 'tick') {
      const osc = 音境.createOscillator()
      const gain = 音境.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(類型 === 'tick' ? 760 : 980, t)
      gain.gain.setValueAtTime(0.07, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045)
      osc.connect(gain); gain.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.05)
    } else if (類型 === 'unlock' || 類型 === 'ding') {
      // 咔嗒解鎖 / 叮咚對時三音和弦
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
    } else if (類型 === 'stamp') {
      const osc = 音境.createOscillator()
      const gain = 音境.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(175, t)
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.14)
      gain.gain.setValueAtTime(0.22, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
      osc.connect(gain); gain.connect(音境.destination)
      osc.start(t); osc.stop(t + 0.18)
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

  // 嚴格遵守 PWA 語音播放規範：單一常駐語音機，不重設 currentTime、不呼叫 load()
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
    語音機.src = 檔名 + '.mp3'

    語音機.onended = () => {
      if (本次序號 !== 演出序號) return
      語音燈.hidden = true
      if (完成回呼 && 自動順播) {
        clearTimeout(劇情計時)
        // 語音播完後留 320ms 自然呼吸間隔再自動進下一句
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

  // ===== 2. 關卡總定義與頂部進度列 =====
  const 關卡清單 = [
    { num: 1, tag: '第 1/6 關 · 密碼鎖',       short: '監視器密碼鎖',   start: () => 進關卡1故事() },
    { num: 2, tag: '第 2/6 關 · 監視器定格',   short: '後門胸牌定格',   start: () => 進關卡2故事() },
    { num: 3, tag: '第 3/6 關 · 磅秤對時',     short: '電子磅秤對時',   start: () => 進關卡3故事() },
    { num: 4, tag: '第 4/6 關 · 嫌疑人排除',   short: '誰在 20:08 說謊', start: () => 進關卡4故事() },
    { num: 5, tag: '第 5/6 關 · 照片尋物',     short: '玻璃反光找人',   start: () => 進關卡5故事() },
    { num: 6, tag: '第 6/6 關 · 電子秤抓金條', short: '時光信箱秤金條', start: () => 進關卡6故事() }
  ]

  function 更新進度條(目前關卡, 自訂標籤 = '') {
    if (目前關卡 >= 1 && 目前關卡 <= 6) {
      if (目前關卡 > 最高進度) 最高進度 = 目前關卡
      const info = 關卡清單[目前關卡 - 1]
      找('stage-pill').textContent = 自訂標籤 || info.tag
    } else {
      找('stage-pill').textContent = 自訂標籤 || '序章 · 準備值班'
    }
    document.querySelectorAll('.prog-seg').forEach((seg) => {
      const n = Number(seg.dataset.seg)
      seg.classList.remove('done', 'active')
      if (目前關卡 > 6 || n < 目前關卡) seg.classList.add('done')
      else if (n === 目前關卡) seg.classList.add('active')
    })
  }

  function 切視圖(viewId) {
    當前視圖 = viewId
    // 離開第 2 關時暫停監視器動畫迴圈
    if (viewId !== 'view-p2') p2停止動畫()
    document.querySelectorAll('.view').forEach((el) => {
      el.hidden = el.id !== viewId
    })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // ===== 3. 故事播放器（自動順播 ＋ 隨時手動點下一句） =====
  let 當前劇本 = []
  let 劇本索引 = 0
  let 劇本結束回呼 = null
  let 劇本結束按鈕字 = '進入機關 →'

  const 故事圖 = 找('story-img')
  const 故事時間 = 找('story-time')
  const 故事地點 = 找('story-loc')
  const 故事說話者 = 找('story-speaker')
  const 故事計數 = 找('story-counter')
  const 故事文字 = 找('story-text')
  const 故事下一句鈕 = 找('btn-story-next')

  function 播放劇本(台詞陣列, 結束按鈕文字, 結束回呼) {
    停語音()
    當前劇本 = 台詞陣列
    劇本索引 = 0
    劇本結束按鈕字 = 結束按鈕文字
    劇本結束回呼 = 結束回呼
    切視圖('view-story')
    渲染目前台詞()
  }

  function 渲染目前台詞() {
    停語音()
    const item = 當前劇本[劇本索引]
    if (!item) {
      if (劇本結束回呼) 劇本結束回呼()
      return
    }

    // 切換劇照並重啟輕微推鏡感
    if (item.img) {
      const 目標檔 = item.img
      if (!故事圖.getAttribute('src') || 故事圖.getAttribute('src') !== 目標檔) {
        故事圖.classList.remove('zoom-in')
        故事圖.src = 目標檔
        void 故事圖.offsetWidth
        故事圖.classList.add('zoom-in')
      }
    }
    if (item.time) 故事時間.textContent = item.time
    if (item.loc) 故事地點.textContent = item.loc

    故事說話者.textContent = item.speaker
    故事說話者.className = 'speaker-tag ' + (item.roleClass || 'speaker-you')
    故事計數.textContent = `${劇本索引 + 1} / ${當前劇本.length}`
    故事文字.textContent = item.text

    const 是最後一句 = 劇本索引 === 當前劇本.length - 1
    故事下一句鈕.textContent = 是最後一句 ? 劇本結束按鈕字 : '下一句 →'

    if (item.sfx) 播音效(item.sfx)

    // 播放本句語音；若非最後一句且自動順播開啟，播完自動進下一句
    const 自動進下句 = 是最後一句 ? null : () => {
      劇本索引 += 1
      渲染目前台詞()
    }
    播語音(item.voice || '', 自動進下句, item.ms || 3400)
  }

  故事下一句鈕.addEventListener('click', () => {
    啟音()
    播音效('click')
    if (劇本索引 < 當前劇本.length - 1) {
      劇本索引 += 1
      渲染目前台詞()
    } else {
      停語音()
      if (劇本結束回呼) 劇本結束回呼()
    }
  })

  // ===== 4. 六段連貫故事腳本 =====
  function 進關卡1故事() {
    更新進度條(1)
    播放劇本([
      {
        img: 'laochen.jpg', time: '20:20', loc: '松月飯店 · 保全室',
        speaker: '老陳 · 帶你入行的師父', roleClass: 'speaker-laochen',
        text: '「欸，筆要掉了。我月底就退休了，今晚是最後一班。」',
        voice: 'v_laochen_01', ms: 3000
      },
      {
        img: 'laochen.jpg', time: '20:21', loc: '松月飯店 · 保全室',
        speaker: '老陳', roleClass: 'speaker-laochen',
        text: '「等一下主委來拿單，一定會問你八點金條在不在。」',
        voice: 'v_laochen_04', ms: 4000
      },
      {
        img: 'room.jpg', time: '20:21', loc: '松月飯店 · 保全室',
        speaker: '你 · 晚班保全', roleClass: 'speaker-you',
        text: '「我看他把盒子放上去，六百二十八克。裡面我沒看到。」',
        voice: 'v_you_03', ms: 4600
      },
      {
        img: 'laochen.jpg', time: '20:22', loc: '松月飯店 · 保全室',
        speaker: '老陳 · 點著值班簿', roleClass: 'speaker-laochen',
        text: '「對。你看見什麼，就簽什麼。」',
        voice: 'v_laochen_05', ms: 3200
      },
      {
        img: 'room.jpg', time: '20:23', loc: '松月飯店 · 保全室',
        speaker: '老陳 · 推門去顧車', roleClass: 'speaker-laochen',
        text: '「我去大門顧車。幫我看著台上，頭獎快開了。」',
        voice: 'v_laochen_06', ms: 4200
      },
      {
        img: 'stage_happy.jpg', time: '20:28', loc: '松月廳 · 主舞台',
        speaker: '主持人 · 尾牙現場', roleClass: 'speaker-host',
        text: '「恭喜第八桌！秀琴姐，兩隻手喔，這個很重！」',
        voice: 'v_host_02', ms: 4800
      },
      {
        img: 'stage_empty.jpg', time: '20:28', loc: '松月廳 · 主舞台',
        speaker: '主委 · 臉色驟變', roleClass: 'speaker-chair',
        text: '「柏翰，先放影片！」（主委猛地壓下紅盒蓋，全場一陣騷動）',
        voice: 'v_chair_01', sfx: 'alarm', ms: 3000
      },
      {
        img: 'stage_empty.jpg', time: '20:29', loc: '保全對講機 · 緊急呼叫',
        speaker: '主委 · 壓低聲音急喊', roleClass: 'speaker-chair',
        text: '「保全室！馬上接起來——我手上這盒，是空的！」',
        voice: 'v_chair_03', sfx: 'radio', ms: 3400
      },
      {
        img: 'room.jpg', time: '20:29', loc: '保全室 · 監視器控制箱',
        speaker: '你 · 立刻行動', roleClass: 'speaker-you',
        text: '428 克純金條竟然憑空消失！得立刻調出後門監視器——但控制箱上著 4 位數密碼鎖！',
        voice: 'v_chair_02', ms: 3400
      }
    ], '🔓 解開第 1 關：密碼鎖 →', () => 啟動謎題1())
  }

  function 進關卡2故事() {
    更新進度條(2)
    播放劇本([
      {
        img: 'room.jpg', time: '20:30', loc: '保全室 · 監視器主機',
        speaker: '第八桌秀琴姐 · 對講機插話', roleClass: 'speaker-host',
        text: '「剛剛送紅盒過來的工讀生妹妹跟我說，這盒子輕得要命，叫我一隻手拿就好！」',
        voice: 'v_xiuqin_02', sfx: 'radio', ms: 4800
      },
      {
        img: 'hallway_cctv.jpg', time: '20:30', loc: '監視器 02 · 後門走廊',
        speaker: '你 · 調出 20:13 錄影', roleClass: 'speaker-you',
        text: '控制箱開了！馬上定格後門監視器，看清 20:13 送紅盒的那名員工是幾號胸牌！',
        voice: '', ms: 3200
      }
    ], '🎥 進入第 2 關：監視器定格 →', () => 啟動謎題2())
  }

  function 進關卡3故事() {
    更新進度條(3)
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
        img: 'room.jpg', time: '20:33', loc: '保全室 · 獎品間磅秤紀錄',
        speaker: '你 · 檢查磅秤時間', roleClass: 'speaker-you',
        text: '等等！老陳提過獎品間電子磅秤的時間一直比大廳快。先把磅秤調準，就能算出金條到底幾點消失！',
        voice: '', ms: 3400
      }
    ], '⏱ 進入第 3 關：電子磅秤對時 →', () => 啟動謎題3())
  }

  function 進關卡4故事() {
    更新進度條(4)
    播放劇本([
      {
        img: 'drawer_card.jpg', time: '20:35', loc: '保全室 · 第二層抽屜',
        speaker: '老陳 · 拉開抽屜拿出借卡單', roleClass: 'speaker-laochen',
        text: '「先別急。這是獎品間門禁 6 號卡借卡單——20:06 到 20:09 有人刷卡進過獎品間！」',
        voice: 'v_s2_laochen_01', ms: 5500
      },
      {
        img: 'drawer_card.jpg', time: '20:36', loc: '保全室 · 核對三人口供',
        speaker: '你 · 比對不在場證明', roleClass: 'speaker-you',
        text: '既然佳玲 20:13 才拿到空盒，那 20:08 真正動手的人是誰？馬上比對三位相關人員的口供！',
        voice: '', ms: 3200
      }
    ], '🕵 進入第 4 關：嫌疑人排除法 →', () => 啟動謎題4())
  }

  function 進關卡5故事() {
    更新進度條(5)
    播放劇本([
      {
        img: 'jialing_bus.jpg', time: '20:38', loc: '往後廊錄影亭途中',
        speaker: '許佳玲 · 急步跟上', roleClass: 'speaker-jialing',
        text: '「我們快去後廊錄影亭找攝影師林佑安！他那台主機 20:08 剛好開著錄影！」',
        voice: 'v_s2_jialing_01', ms: 5400
      },
      {
        img: 'stage2_booth.jpg', time: '20:39', loc: '後廊錄影亭 · 17 號林佑安',
        speaker: '林佑安 · 17 號攝影師', roleClass: 'speaker-you',
        text: '「我清的是租來備用機的副本啦！公司主卡在我腰包裡，20:08 我全程在鏡頭前試機，根本沒進獎品間！」',
        voice: 'v_s2_lin_01', ms: 5800
      },
      {
        img: 'stage2_reflection.jpg', time: '20:40', loc: '錄影亭主卡 · 20:09:12',
        speaker: '許佳玲 · 突然指著螢幕左側大喊', roleClass: 'speaker-jialing',
        text: '「等一下！左邊玻璃展示櫃的反光裡……照到獎品間的門打開了！」',
        voice: 'v_s2_jialing_03', sfx: 'alarm', ms: 5200
      }
    ], '🔍 進入第 5 關：玻璃反光尋物 →', () => 啟動謎題5())
  }

  function 進關卡6故事() {
    更新進度條(6)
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
        voice: 'v_s2_zhou_01', ms: 4200
      },
      {
        img: 'stage2_mailbox.jpg', time: '20:45', loc: '舞台右側 · 老陳放下電子小秤',
        speaker: '老陳 · 把電子小秤往桌上一放', roleClass: 'speaker-laochen',
        text: '「柏翰，還記得我怎麼教你挑壞掉的麥克風嗎？裝了電池的，拿起來比較重。」',
        voice: 'v_s2_laochen_02', ms: 5500
      }
    ], '⚖ 進入第 6 關：電子小秤抓金條 →', () => 啟動謎題6())
  }

  function 進終極揭曉故事() {
    更新進度條(7, '結案揭曉 · 真相大白')
    播放劇本([
      {
        img: 'finale_goldbar.jpg', time: '20:47', loc: '舞台布幕後 · 當眾撕開信封',
        speaker: '你 · 舉起 452 克牛皮信封', roleClass: 'speaker-you',
        text: '「19:40 你就偷改撤場單要自己把信箱載走，這封 452 克、用雙面膠封死的信，你怎麼解釋？」',
        voice: 'v_v14_you_02', sfx: 'unlock', ms: 5800
      },
      {
        img: 'finale_goldbar.jpg', time: '20:47', loc: '舞台布幕後 · 金條原形畢露',
        speaker: '周柏翰 · 肩膀徹底垮了下來', roleClass: 'speaker-zhou',
        text: '「……你連 19:40 那張單都翻出來了？」',
        voice: 'v_v14_zhou_02', ms: 5400
      },
      {
        img: 'finale_goldbar.jpg', time: '20:48', loc: '金條末四碼 0716 · 黏著紅絨細毛',
        speaker: '周柏翰 · 低頭坦白', roleClass: 'speaker-zhou',
        text: '「上一場賠的錢我先拿去補了，明天十點十二個人要領薪水……原本談好拿兌換券，開場前董事長才改真金條，是我用耳機叫佳玲去拿的。」',
        voice: 'v_s3_zhou_02', ms: 6200
      }
    ], '🍵 回到保全室 · 最後的選擇 →', () => 啟動最終抉擇())
  }

  // ===== 5. 謎題 1：4 位數密碼鎖（0716） =====
  const p1Digits = [0, 0, 0, 0]
  let p1Active = 0
  let p1Solved = false

  function 初始化謎題1結構() {
    const row = 找('p1-dials')
    row.innerHTML = ''
    for (let i = 0; i < 4; i++) {
      const slot = document.createElement('div')
      slot.className = 'dial-slot'
      slot.innerHTML = `
        <button type="button" class="btn-pad dial-arrow" data-up="${i}" aria-label="第 ${i + 1} 格加一">▲</button>
        <button type="button" class="dial-screen ${i === 0 ? 'active-slot' : ''}" id="p1-slot-${i}" data-slot="${i}" aria-label="第 ${i + 1} 格數字">0</button>
        <button type="button" class="btn-pad dial-arrow" data-down="${i}" aria-label="第 ${i + 1} 格減一">▼</button>
      `
      row.appendChild(slot)
    }

    row.addEventListener('click', (e) => {
      if (p1Solved) return
      const up = e.target.closest('[data-up]')
      const down = e.target.closest('[data-down]')
      const slot = e.target.closest('[data-slot]')
      if (up) {
        const idx = Number(up.dataset.up)
        p1Active = idx
        p1Digits[idx] = (p1Digits[idx] + 1) % 10
        播音效('tick')
        更新謎題1畫面()
      } else if (down) {
        const idx = Number(down.dataset.down)
        p1Active = idx
        p1Digits[idx] = (p1Digits[idx] + 9) % 10
        播音效('tick')
        更新謎題1畫面()
      } else if (slot) {
        p1Active = Number(slot.dataset.slot)
        播音效('click')
        更新謎題1畫面()
      }
    })

    找('p1-numpad').addEventListener('click', (e) => {
      if (p1Solved) return
      const numBtn = e.target.closest('[data-num]')
      if (!numBtn) return
      p1Digits[p1Active] = Number(numBtn.dataset.num)
      p1Active = (p1Active + 1) % 4
      播音效('tick')
      更新謎題1畫面()
    })

    找('p1-clear').addEventListener('click', () => {
      if (p1Solved) return
      p1Digits.fill(0)
      p1Active = 0
      播音效('click')
      更新謎題1畫面()
      設定提示('p1-feedback', '已歸零，請輸入值班簿上的 4 位數密碼。', '')
    })

    找('p1-unlock').addEventListener('click', () => {
      if (p1Solved) return
      const code = p1Digits.join('')
      if (code === '0716') {
        p1Solved = true
        播音效('unlock')
        找('p1-lock-box').classList.add('unlocked')
        找('p1-status').textContent = '🔓 咔嗒！監視器控制箱已解鎖！'
        設定提示('p1-feedback', '✓ 密碼 0716 正確！正在開啟後門監視器畫面……', 'ok')
        setTimeout(() => 進關卡2故事(), 1050)
      } else {
        播音效('wrong')
        觸發震動(找('p1-lock-box'))
        設定提示('p1-feedback', `密碼「${code}」不對喔！再看看上方值班簿紅字標亮的「頭獎金條編號末四碼」。`, 'error')
      }
    })
  }

  function 更新謎題1畫面() {
    for (let i = 0; i < 4; i++) {
      const el = 找(`p1-slot-${i}`)
      el.textContent = String(p1Digits[i])
      el.classList.toggle('active-slot', i === p1Active)
    }
  }

  function 啟動謎題1() {
    停語音()
    更新進度條(1)
    p1Solved = false
    p1Digits.fill(0)
    p1Active = 0
    找('p1-lock-box').classList.remove('unlocked')
    找('p1-status').textContent = '🔒 控制箱已上鎖 · 請輸入 4 位數密碼'
    設定提示('p1-feedback', '', '')
    更新謎題1畫面()
    切視圖('view-p1')
  }

  // ===== 6. 謎題 2：後門監視器定格 ＋ 輸入 2 位胸牌號碼（42） =====
  const p2Img = new Image()
  p2Img.src = 'hallway_cctv.jpg'

  let p2Sec = 0.0
  let p2Playing = true
  let p2Raf = null
  let p2LastTs = 0
  let p2SeenClear = false
  const p2Digits = [0, 0]
  let p2Active = 0

  function p2停止動畫() {
    p2Playing = false
    if (p2Raf) cancelAnimationFrame(p2Raf)
    p2Raf = null
  }

  function p2是否在清晰區間() {
    return p2Sec >= 4.0 && p2Sec <= 7.0
  }

  function 繪製監視器畫面() {
    const canvas = 找('p2-canvas')
    const ctx = canvas.getContext('2d')
    const w = canvas.width
    const h = canvas.height

    ctx.fillStyle = '#06080d'
    ctx.fillRect(0, 0, w, h)

    const 清晰 = p2是否在清晰區間()
    if (清晰) p2SeenClear = true

    // 停在 20:13:04～20:13:07 時自動放大對焦背影胸牌區域
    const zoom = 清晰 ? 1.55 : 1.0
    const focusX = 0.52
    const focusY = 0.44

    if (p2Img.complete && p2Img.naturalWidth > 0) {
      ctx.save()
      const sx = Math.max(0, (p2Img.naturalWidth * focusX) - (p2Img.naturalWidth / zoom) / 2)
      const sy = Math.max(0, (p2Img.naturalHeight * focusY) - (p2Img.naturalHeight / zoom) / 2)
      const sw = p2Img.naturalWidth / zoom
      const sh = p2Img.naturalHeight / zoom
      ctx.drawImage(p2Img, sx, sy, sw, sh, 0, 0, w, h)
      ctx.restore()
    }

    // 監控掃描線與暗角
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1)
    }

    // 模擬走廊人員移動的動態追蹤框與清晰背影胸牌放大鏡
    const progress = p2Sec / 10.0
    const personX = w * (0.22 + progress * 0.52)
    const personY = h * 0.46

    if (清晰) {
      // 黃金區間：自動對焦綠色鎖定框 ＋ 清晰放大胸牌 42
      ctx.strokeStyle = '#4ade80'
      ctx.lineWidth = 3
      ctx.strokeRect(w * 0.34, h * 0.18, w * 0.32, h * 0.58)

      // 放大特寫胸牌視窗（右上角）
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

      // 白底工作證胸牌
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
      // 非黃金區間：動態模糊追蹤框
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.7)'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.strokeRect(personX - 44, personY - 68, 88, 136)
      ctx.setLineDash([])
      ctx.fillStyle = 'rgba(11, 13, 18, 0.8)'
      ctx.fillRect(personX - 58, personY - 94, 116, 22)
      ctx.fillStyle = '#fde68a'
      ctx.font = 'bold 12px "Noto Sans TC", sans-serif'
      ctx.fillText('畫面晃動 · 模糊', personX - 46, personY - 78)
    }

    // 左上角 CAM 02 + REC 紅點 + 時間戳
    ctx.fillStyle = 'rgba(0, 0, 0, 0.74)'
    ctx.fillRect(14, 12, 260, 34)
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(30, 29, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f8fafc'
    ctx.font = 'bold 16px Consolas, monospace'
    const secStr = p2Sec.toFixed(1).padStart(4, '0')
    ctx.fillText(`CAM-02  20:13:0${secStr}`.replace('010.0', '10.0'), 44, 35)

    // 更新外部時間文字與狀態列
    const formatted = p2Sec >= 10 ? '20:13:10.0' : `20:13:0${p2Sec.toFixed(1)}`
    找('p2-time-label').textContent = formatted
    找('p2-range').value = String(p2Sec.toFixed(1))
    const badge = 找('p2-focus-badge')
    if (清晰) {
      badge.classList.add('locked')
      badge.textContent = '✓ 已自動放大對焦背影胸牌！看清號碼後在下方輸入通報老陳'
    } else {
      badge.classList.remove('locked')
      badge.textContent = '目前畫面太模糊，請微調停格在 20:13:04～20:13:07'
    }
  }

  function p2迴圈(ts) {
    if (!p2Playing) return
    if (!p2LastTs) p2LastTs = ts
    const dt = (ts - p2LastTs) / 1000
    p2LastTs = ts
    p2Sec = (p2Sec + dt * 1.15) % 10.0
    繪製監視器畫面()
    p2Raf = requestAnimationFrame(p2迴圈)
  }

  function p2設定播放(play) {
    p2Playing = play
    找('p2-play').textContent = play ? '⏸ 暫停' : '▶ 播放'
    if (play) {
      p2LastTs = 0
      p2Raf = requestAnimationFrame(p2迴圈)
    } else if (p2Raf) {
      cancelAnimationFrame(p2Raf)
      p2Raf = null
    }
  }

  function p2微調(delta) {
    p2設定播放(false)
    p2Sec = Math.max(0, Math.min(10, Math.round((p2Sec + delta) * 10) / 10))
    播音效('tick')
    繪製監視器畫面()
  }

  function 初始化謎題2結構() {
    const row = 找('p2-digits')
    row.innerHTML = ''
    for (let i = 0; i < 2; i++) {
      const slot = document.createElement('div')
      slot.className = 'dial-slot'
      slot.innerHTML = `
        <button type="button" class="btn-pad dial-arrow" data-p2up="${i}" aria-label="胸牌第 ${i + 1} 碼加一">▲</button>
        <button type="button" class="dial-screen ${i === 0 ? 'active-slot' : ''}" id="p2-slot-${i}" data-p2slot="${i}" aria-label="胸牌第 ${i + 1} 碼">0</button>
        <button type="button" class="btn-pad dial-arrow" data-p2down="${i}" aria-label="胸牌第 ${i + 1} 碼減一">▼</button>
      `
      row.appendChild(slot)
    }

    row.addEventListener('click', (e) => {
      const up = e.target.closest('[data-p2up]')
      const down = e.target.closest('[data-p2down]')
      const slot = e.target.closest('[data-p2slot]')
      if (up) {
        const idx = Number(up.dataset.p2up)
        p2Active = idx
        p2Digits[idx] = (p2Digits[idx] + 1) % 10
        播音效('tick')
        更新謎題2數字()
      } else if (down) {
        const idx = Number(down.dataset.p2down)
        p2Active = idx
        p2Digits[idx] = (p2Digits[idx] + 9) % 10
        播音效('tick')
        更新謎題2數字()
      } else if (slot) {
        p2Active = Number(slot.dataset.p2slot)
        播音效('click')
        更新謎題2數字()
      }
    })

    找('p2-numstrip').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-p2n]')
      if (!btn) return
      p2Digits[p2Active] = Number(btn.dataset.p2n)
      p2Active = (p2Active + 1) % 2
      播音效('tick')
      更新謎題2數字()
    })

    找('p2-m10').addEventListener('click', () => p2微調(-1.0))
    找('p2-m02').addEventListener('click', () => p2微調(-0.2))
    找('p2-p02').addEventListener('click', () => p2微調(0.2))
    找('p2-p10').addEventListener('click', () => p2微調(1.0))
    找('p2-play').addEventListener('click', () => {
      播音效('click')
      p2設定播放(!p2Playing)
    })
    找('p2-range').addEventListener('input', (e) => {
      p2設定播放(false)
      p2Sec = Number(e.target.value)
      繪製監視器畫面()
    })

    找('p2-submit').addEventListener('click', () => {
      const code = p2Digits.join('')
      if (code === '42') {
        p2停止動畫()
        播音效('radio')
        設定提示('p2-feedback', '✓ 已通報大門老陳攔住 42 號員工許佳玲！', 'ok')
        setTimeout(() => 進關卡3故事(), 950)
      } else {
        播音效('wrong')
        觸發震動(找('p2-badge-box'))
        const hint = p2SeenClear
          ? `胸牌不是「${code}」喔！再看一次 20:13:04～20:13:07 右上角放大的工作證號碼。`
          : '先把監視器停格在 20:13:04～20:13:07，畫面會自動放大顯示清晰的 2 位數胸牌！'
        設定提示('p2-feedback', hint, 'error')
      }
    })
  }

  function 更新謎題2數字() {
    for (let i = 0; i < 2; i++) {
      const el = 找(`p2-slot-${i}`)
      el.textContent = String(p2Digits[i])
      el.classList.toggle('active-slot', i === p2Active)
    }
  }

  function 啟動謎題2() {
    停語音()
    更新進度條(2)
    p2Sec = 0.0
    p2SeenClear = false
    p2Digits[0] = 0; p2Digits[1] = 0
    p2Active = 0
    更新謎題2數字()
    設定提示('p2-feedback', '', '')
    切視圖('view-p2')
    繪製監視器畫面()
    p2設定播放(true)
  }

  // ===== 7. 謎題 3：調準電子磅秤時間（19:54:20 → 19:50:00） =====
  const P3_REF_SEC = 19 * 3600 + 50 * 60 // 19:50:00
  let p3OffsetSec = 260 // 初始快 4 分 20 秒（260 秒）
  let p3Solved = false

  function 格式時分秒(totalSec) {
    const h = Math.floor(totalSec / 3600) % 24
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
  }

  function 更新謎題3畫面() {
    const curSec = P3_REF_SEC + p3OffsetSec
    找('p3-scale-time').textContent = 格式時分秒(curSec)

    const diffLabel = 找('p3-diff-label')
    const card = 找('p3-scale-card')

    if (p3OffsetSec === 0) {
      card.classList.add('aligned')
      diffLabel.textContent = '✓ 完全對齊！誤差 0 秒'
      if (!p3Solved) {
        p3Solved = true
        播音效('ding')
        找('p3-controls').hidden = true
        找('p3-conclusion').hidden = false
        播語音('v_v14_you_01', null, 4500)
      }
    } else {
      card.classList.remove('aligned')
      const abs = Math.abs(p3OffsetSec)
      const mm = Math.floor(abs / 60)
      const ss = abs % 60
      const dir = p3OffsetSec > 0 ? '快' : '慢'
      diffLabel.textContent = `誤差：${dir} ${mm} 分 ${ss} 秒`
      設定提示(
        'p3-feedback',
        p3OffsetSec > 0
          ? '磅秤比大廳標準時間快，繼續按 [-60s] 或 [-10s] 往回調！'
          : '調過頭變慢囉！按 [+10s] 或 [+60s] 往回補一點。',
        ''
      )
    }
  }

  function 調整磅秤(delta) {
    if (p3Solved) return
    p3OffsetSec = Math.max(-600, Math.min(600, p3OffsetSec + delta))
    播音效('tick')
    更新謎題3畫面()
  }

  function 初始化謎題3結構() {
    找('p3-m60').addEventListener('click', () => 調整磅秤(-60))
    找('p3-m10').addEventListener('click', () => 調整磅秤(-10))
    找('p3-p10').addEventListener('click', () => 調整磅秤(10))
    找('p3-p60').addEventListener('click', () => 調整磅秤(60))
    找('p3-continue').addEventListener('click', () => {
      播音效('click')
      進關卡4故事()
    })
  }

  function 啟動謎題3() {
    停語音()
    更新進度條(3)
    p3OffsetSec = 260
    p3Solved = false
    找('p3-controls').hidden = false
    找('p3-conclusion').hidden = true
    更新謎題3畫面()
    切視圖('view-p3')
  }

  // ===== 8. 謎題 4：3 位嫌疑人頭像排除法 =====
  const p4Cleared = new Set()
  let p4Done = false

  function 初始化謎題4結構() {
    找('p4-grid').addEventListener('click', (e) => {
      if (p4Done) return
      const card = e.target.closest('.suspect-card')
      if (!card) return
      const id = card.dataset.id

      if (p4Cleared.size < 2) {
        // 步驟 1：排除 2 位有明確不在場證明的清白者（jialing, lin）
        if (id === 'jialing' || id === 'lin') {
          if (p4Cleared.has(id)) return
          p4Cleared.add(id)
          播音效('stamp')
          card.classList.add('cleared')
          const stamp = 找(`stamp-${id}`)
          stamp.textContent = '✓ 清白'
          stamp.className = 'stamp stamp-ok'
          stamp.hidden = false

          if (p4Cleared.size < 2) {
            找('p4-step-banner').innerHTML = '步驟 1 / 2：先點出 <strong>2 位</strong> 有明確不在場證明的清白者（1 / 2）'
            設定提示('p4-feedback', '沒錯！他／她有明確的不在場證明。再點出另一位清白者！', 'ok')
          } else {
            找('p4-step-banner').innerHTML = '步驟 2 / 2：現在點出 <strong>唯一說謊的重大嫌疑人</strong>！'
            設定提示('p4-feedback', '兩位清白者已排除！剩下的那位，就是唯一說謊的人——點他蓋章！', 'ok')
          }
        } else {
          // 步驟 1 點到周柏翰
          播音效('wrong')
          觸發震動(card)
          設定提示('p4-feedback', '周柏翰連 6 號門禁卡去哪了都講不清，根本沒有不在場證明！先點出兩位清白者吧。', 'error')
        }
      } else {
        // 步驟 2：指認周柏翰
        if (id === 'zhou') {
          p4Done = true
          播音效('alarm')
          card.classList.add('guilty')
          const stamp = 找('stamp-zhou')
          stamp.textContent = '⚠ 重大嫌疑'
          stamp.className = 'stamp stamp-guilty'
          stamp.hidden = false
          找('p4-step-banner').innerHTML = '🎯 鎖定目標：<strong>36 號場控・周柏翰</strong>！'
          設定提示('p4-feedback', '✓ 鎖定說謊嫌疑人！馬上衝去後廊錄影亭查林佑安的主卡找畫面證據！', 'ok')
          找('p4-continue').hidden = false
        } else {
          播音效('wrong')
          設定提示('p4-feedback', '這位已經蓋上清白印章囉！點選剩下唯一說謊的那位嫌疑人。', 'error')
        }
      }
    })

    找('p4-continue').addEventListener('click', () => {
      播音效('click')
      進關卡5故事()
    })
  }

  function 啟動謎題4() {
    停語音()
    更新進度條(4)
    p4Cleared.clear()
    p4Done = false
    ;['jialing', 'lin', 'zhou'].forEach((id) => {
      const card = 找(`sus-${id}`)
      card.classList.remove('cleared', 'guilty')
      const stamp = 找(`stamp-${id}`)
      stamp.hidden = true
    })
    找('p4-step-banner').innerHTML = '步驟 1 / 2：先點出 <strong>2 位</strong> 有明確不在場證明的清白者（0 / 2）'
    設定提示('p4-feedback', '先仔細讀三人的 20:08 不在場證明，點出 2 位清白者！', '')
    找('p4-continue').hidden = true
    切視圖('view-p4')
  }

  // ===== 9. 謎題 5：照片尋物（玻璃反光熱區 left:18%; top:20%; width:26%; height:52%） =====
  let p5Solved = false

  function 初始化謎題5結構() {
    const stage = 找('p5-stage')
    const ripple = 找('p5-ripple')

    stage.addEventListener('click', (e) => {
      if (p5Solved) return
      const rect = stage.getBoundingClientRect()
      const px = ((e.clientX - rect.left) / rect.width) * 100
      const py = ((e.clientY - rect.top) / rect.height) * 100

      // 正確熱區：left:18%..44%, top:20%..72%
      const hit = px >= 18 && px <= 44 && py >= 20 && py <= 72

      if (hit) {
        p5Solved = true
        播音效('unlock')
        stage.classList.add('zoomed')
        找('p5-found-ring').hidden = false
        找('p5-reveal').hidden = false
        設定提示('p5-feedback', '✓ 找到了！20:09:12 左側玻璃展示櫃反光裡正是周柏翰！', 'ok')
        播語音('v_s2_jialing_04', null, 5800)
      } else {
        播音效('wrong')
        ripple.hidden = false
        ripple.style.left = `${px}%`
        ripple.style.top = `${py}%`
        ripple.style.animation = 'none'
        void ripple.offsetWidth
        ripple.style.animation = ''

        let dirHint = '往左邊玻璃門縫的反光看！'
        if (px < 18) dirHint = '再往右一點點，看左側玻璃展示櫃的反光裡！'
        else if (px > 44) dirHint = '太靠右邊囉！往左邊玻璃門縫的反光看！'
        else if (py < 20) dirHint = '太上面囉！視線往下移到玻璃門縫中央！'
        else if (py > 72) dirHint = '太下面囉！視線往上移到玻璃門縫中央！'

        設定提示('p5-feedback', `這裡沒有異常——${dirHint}`, 'error')
      }
    })

    找('p5-continue').addEventListener('click', () => {
      播音效('click')
      進關卡6故事()
    })
  }

  function 啟動謎題5() {
    停語音()
    更新進度條(5)
    p5Solved = false
    找('p5-stage').classList.remove('zoomed')
    找('p5-found-ring').hidden = true
    找('p5-ripple').hidden = true
    找('p5-reveal').hidden = true
    設定提示('p5-feedback', '提示：仔細看圖片左邊的玻璃展示櫃反光，門縫裡照出了誰？', '')
    切視圖('view-p5')
  }

  // ===== 10. 謎題 6：電子小秤抓金條（4 封信逐一秤重） =====
  const 信封資料 = {
    A: { name: '信封 A · 秀琴姐寫給明年',              grams: 28,  hit: false, desc: '普通手寫信紙，重量完全正常。' },
    B: { name: '信封 B · 主持人（附拍立得）',          grams: 46,  hit: false, desc: '多夾了一張拍立得照片，仍是正常信件。' },
    C: { name: '信封 C · 老陳的空白祝福信',            grams: 18,  hit: false, desc: '只有薄薄一張信紙，輕飄飄的。' },
    D: { name: '信封 D · 寫給一年後的周柏翰（雙面膠封死）', grams: 452, hit: true,  desc: '⚠ 紅燈警報！452g 完美吻合 428g 純金條＋牛皮信封！' }
  }
  let p6AnimTimer = null
  let p6DWeighed = false

  function 動畫跳數(targetGrams, isHit, noteText, itemName) {
    clearInterval(p6AnimTimer)
    if (isHit) { p6DWeighed = true; 找('p6-tear').hidden = false }
    const machine = 找('p6-scale')
    const weightEl = 找('p6-weight')
    const ledEl = 找('p6-led')
    const noteEl = 找('p6-note')
    const plateEl = 找('p6-plate-item')

    plateEl.textContent = `秤盤上：${itemName}`
    machine.classList.remove('alarm')
    ledEl.textContent = '秤重中…'

    let current = 0
    const steps = 16
    let step = 0
    p6AnimTimer = setInterval(() => {
      step += 1
      current = Math.round((targetGrams * step) / steps)
      weightEl.textContent = `${current} g`
      if (step >= steps) {
        clearInterval(p6AnimTimer)
        weightEl.textContent = `${targetGrams} g`
        noteEl.textContent = noteText
        if (isHit) {
          machine.classList.add('alarm')
          ledEl.textContent = '⚠ 超重警報'
          播音效('alarm')
          找('p6-tear').hidden = false
        } else {
          ledEl.textContent = '重量正常'
          播音效('click')
        }
      }
    }, 28)
  }

  function 初始化謎題6結構() {
    找('p6-envelopes').addEventListener('click', (e) => {
      const btn = e.target.closest('.env-btn')
      if (!btn) return
      const key = btn.dataset.env
      const info = 信封資料[key]
      if (!info) return

      播音效('tick')
      動畫跳數(info.grams, info.hit, info.desc, info.name)

      const meta = 找(`env-meta-${key}`)
      if (info.hit) {
        btn.classList.add('weighed-hit')
        meta.textContent = `已秤 · ${info.grams} g（⚠ 符合 428g 金條＋信封！）`
      } else {
        btn.classList.add('weighed')
        meta.textContent = `已秤 · ${info.grams} g（正常）`
      }
    })

    找('p6-tear').addEventListener('click', () => {
      播音效('unlock')
      進終極揭曉故事()
    })
  }

  function 啟動謎題6() {
    停語音()
    clearInterval(p6AnimTimer)
    更新進度條(6)
    找('p6-scale').classList.remove('alarm')
    找('p6-led').textContent = '待機中'
    找('p6-weight').textContent = '0 g'
    找('p6-note').textContent = '請點選下方信封開始秤重'
    找('p6-plate-item').textContent = '秤盤空置中'
    找('p6-tear').hidden = true

    ;['A', 'B', 'C', 'D'].forEach((key) => {
      const btn = 找('p6-envelopes').querySelector(`[data-env="${key}"]`)
      btn.classList.remove('weighed', 'weighed-hit')
      找(`env-meta-${key}`).textContent = '尚未秤重 · 點擊上秤'
    })

    切視圖('view-p6')
  }

  // ===== 11. 最終雙結局抉擇 ＋ 結案稱號 PNG 圖卡下載 =====
  let 最後結局資訊 = null

  function 啟動最終抉擇() {
    停語音()
    更新進度條(7, '最終場 · 最後一格簽名')
    切視圖('view-choice')
    播語音('v_s3_laochen_03', null, 5500)
  }

  function 顯示結局(守住原則) {
    停語音()
    播音效('unlock')
    更新進度條(7, 守住原則 ? '真結局 · 鐵面無私守門人' : '溫情結局 · 人情世故老江湖')

    最後結局資訊 = 守住原則
      ? {
          kicker: '真結局 · 案件完美偵破',
          title: '鐵面無私守門人',
          subtitle: '「你看見什麼，就簽什麼。」',
          photo: 'finale_goldbar.jpg',
          epilogue: '老陳看著你，把手收了回去。他從口袋掏出那張「寫給明年的我」，用筆背在借卡單角落補寫「20:56 補記」，笑了一聲：「嗯，真的出師了。」散席的燈亮起，428 克純金條完好歸位，你也守住了入行第一課。'
        }
      : {
          kicker: '溫情妥協結局 · 案件偵破',
          title: '人情世故老江湖',
          subtitle: '「這行靠的是規矩，但今夜我替師父收尾。」',
          photo: 'laochen.jpg',
          epilogue: '你落筆替老陳簽下名字。老陳盯著那個簽名很久，把筆帽輕輕蓋上，端起熱茶說：「以後別這樣簽了，這行靠的不是人情……不過，謝謝你。」金條順利追回，老陳退休前最後一班平安落幕。'
        }

    找('end-kicker').textContent = 最後結局資訊.kicker
    找('end-title').textContent = 最後結局資訊.title
    找('end-subtitle').textContent = 最後結局資訊.subtitle
    找('end-photo').src = 最後結局資訊.photo
    找('end-epilogue').textContent = 最後結局資訊.epilogue

    切視圖('view-ending')
    播語音('v_v14_you_03', null, 4500)
  }

  // 純前端 Canvas 生成 1080x1350 結案稱號 PNG 圖卡並下載
  function 下載結案圖卡() {
    if (!最後結局資訊) return
    播音效('click')

    const c = document.createElement('canvas')
    c.width = 1080
    c.height = 1350
    const ctx = c.getContext('2d')

    // 深墨黑金漸層背景
    const grad = ctx.createLinearGradient(0, 0, 0, 1350)
    grad.addColorStop(0, '#0b0e16')
    grad.addColorStop(0.55, '#151b29')
    grad.addColorStop(1, '#0b0d12')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 1080, 1350)

    // 雙層金色邊框
    ctx.strokeStyle = '#f5c451'
    ctx.lineWidth = 8
    ctx.strokeRect(42, 42, 996, 1266)
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(60, 60, 960, 1230)

    // 頂部標語
    ctx.fillStyle = '#f5c451'
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px "Noto Sans TC", sans-serif'
    ctx.fillText('散席之前｜消失的尾牙頭獎 v15', 540, 140)

    ctx.fillStyle = '#cbd5e1'
    ctx.font = 'bold 28px "Noto Sans TC", sans-serif'
    ctx.fillText(最後結局資訊.kicker, 540, 210)

    // 主稱號
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 84px "Noto Sans TC", sans-serif'
    ctx.fillText(最後結局資訊.title, 540, 330)

    ctx.fillStyle = '#fde68a'
    ctx.font = 'bold 36px "Noto Sans TC", sans-serif'
    ctx.fillText(最後結局資訊.subtitle, 540, 405)

    // 分隔線
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.5)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(160, 465)
    ctx.lineTo(920, 465)
    ctx.stroke()

    // 6 關全破紀錄區塊
    const items = [
      '✓ 第 1 關｜0716 密碼鎖解開監視器控制箱',
      '✓ 第 2 關｜20:13 後門監視器鎖定 42 號胸牌',
      '✓ 第 3 關｜校正磅秤誤差 4 分 20 秒還佳玲清白',
      '✓ 第 4 關｜嫌疑人排除法戳破 20:08 說謊者',
      '✓ 第 5 關｜左側玻璃反光揪出獎品間身影',
      '✓ 第 6 關｜電子小秤 452g 抓出純金條真兇'
    ]
    ctx.textAlign = 'left'
    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'bold 30px "Noto Sans TC", sans-serif'
    items.forEach((line, idx) => {
      ctx.fillText(line, 140, 560 + idx * 72)
    })

    // 底部印章框
    ctx.fillStyle = '#0f5c2e'
    ctx.fillRect(290, 1020, 500, 92)
    ctx.strokeStyle = '#86efac'
    ctx.lineWidth = 4
    ctx.strokeRect(290, 1020, 500, 92)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 40px "Noto Sans TC", sans-serif'
    ctx.fillText('🏆 6 關全破 · 圓滿結案', 540, 1080)

    const today = new Date().toLocaleDateString('zh-TW')
    ctx.fillStyle = '#94a3b8'
    ctx.font = 'bold 24px Consolas, "Noto Sans TC", sans-serif'
    ctx.fillText(`頭獎金條編號：0716 (428g)  ·  結案日期：${today}`, 540, 1210)

    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = `散席之前_結案稱號_${最後結局資訊.title}.png`
    a.click()
  }

  // ===== 12. 工具函式與選關器 / 全域控制綁定 =====
  function 設定提示(id, msg, type) {
    const el = 找(id)
    el.textContent = msg
    el.classList.remove('error', 'ok')
    if (type) el.classList.add(type)
  }

  function 觸發震動(el) {
    el.classList.remove('shake')
    void el.offsetWidth
    el.classList.add('shake')
  }

  function 建立選關按鈕(容器Id, 點擊後關閉彈窗) {
    const box = 找(容器Id)
    box.innerHTML = ''
    關卡清單.forEach((ch) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'btn-dark btn-chapter'
      btn.innerHTML = `<span>第 ${ch.num} / 6 關</span><strong>${ch.short}</strong>`
      btn.addEventListener('click', () => {
        啟音()
        播音效('click')
        if (點擊後關閉彈窗) 找('chapter-modal').hidden = true
        ch.start()
      })
      box.appendChild(btn)
    })
  }

  function 綁定全域控制() {
    找('btn-start').addEventListener('click', () => {
      啟音()
      播音效('click')
      進關卡1故事()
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

    找('btn-close-modal').addEventListener('click', () => {
      播音效('click')
      找('chapter-modal').hidden = true
    })

    找('chapter-modal').addEventListener('click', (e) => {
      if (e.target.id === 'chapter-modal') 找('chapter-modal').hidden = true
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
      進關卡1故事()
    })
  }

  // ===== 啟動初始化 =====
  初始化謎題1結構()
  初始化謎題2結構()
  初始化謎題3結構()
  初始化謎題4結構()
  初始化謎題5結構()
  初始化謎題6結構()
  建立選關按鈕('modal-chapter-grid', true)
  建立選關按鈕('ending-chapter-grid', false)
  綁定全域控制()
  更新進度條(0, '序章 · 準備值班')
  切視圖('view-cover')
})
