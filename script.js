// 台灣深夜職場懸疑三部曲合輯入口頁邏輯（本機進度紀錄＋實景原聲 6 秒試聽）
{
  const KEY = 'tw_midnight_trilogy_v1'
  const 預設 = { banquet: false, convenience: false, metro: false }
  function 讀() {
    try { return { ...預設, ...JSON.parse(localStorage.getItem(KEY) || '{}') } }
    catch { return { ...預設 } }
  }
  function 寫(資料) {
    try { localStorage.setItem(KEY, JSON.stringify(資料)) } catch {}
  }
  function 渲染() {
    const 紀錄 = 讀()
    let 完成 = 0
    for (const k of ['banquet', 'convenience', 'metro']) {
      const el = document.getElementById('st-' + k)
      if (!el) continue
      if (紀錄[k]) {
        完成++
        el.textContent = '✓ 已開啟值班'
        el.classList.add('done')
      } else {
        el.textContent = '尚未值班'
        el.classList.remove('done')
      }
    }
    const pill = document.getElementById('progress-pill')
    if (pill) pill.textContent = `遊玩紀錄：${完成} / 3 案`
  }

  // 入口頁一鍵試聽實景原聲（輪播三案最具氛圍的代表配音）
  const 試聽清單 = [
    'cases/convenience/v_sup_01.mp3',
    'cases/banquet/v_laochen_01.mp3',
    'cases/metro/v_pa_01.mp3'
  ]
  let 試聽索引 = 0, 試聽音 = null
  const previewBtn = document.getElementById('preview-audio')
  if (previewBtn) {
    previewBtn.addEventListener('click', () => {
      if (試聽音 && !試聽音.paused) {
        試聽音.pause(); 試聽音.currentTime = 0
        previewBtn.textContent = '🔊 試聽 6 秒實景原聲'
        return
      }
      試聽音 = new Audio(試聽清單[試聽索引 % 試聽清單.length])
      試聽索引++
      previewBtn.textContent = '⏹ 播放中（點此停止）'
      試聽音.onended = () => { previewBtn.textContent = '🔊 再聽下一段原聲' }
      試聽音.play().catch(() => { previewBtn.textContent = '🔊 試聽 6 秒實景原聲' })
    })
  }

  document.querySelectorAll('[data-mark]').forEach(link => {
    link.addEventListener('click', () => {
      const 紀錄 = 讀()
      紀錄[link.dataset.mark] = true
      寫(紀錄)
    })
  })
  const resetBtn = document.getElementById('reset-progress')
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      寫({ ...預設 })
      渲染()
    })
  }
  渲染()
}

// 全站入口通關碼鎖（SHA-256 驗證）＋ PWA Service Worker 註冊
{
  const GATE_KEY = 'tw_trilogy_gate_ok_v1'
  const GATE_SALT = 'tw-noir-trilogy-2026:'
  const GATE_HASH = '64d1012aa7f89a7fc69d4d02347cedbd3e82ddc9a36c805bfd4d8c0723a079e8'
  const GATE_TOKEN = '64d1012aa7f89a7f'
  const overlay = document.getElementById('gate-overlay')
  const form = document.getElementById('gate-form')
  const input = document.getElementById('gate-input')
  const errEl = document.getElementById('gate-err')

  async function sha256Hex(str) {
    const data = new TextEncoder().encode(str)
    const buf = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
  }

  try {
    if (localStorage.getItem(GATE_KEY) === GATE_TOKEN && overlay) {
      overlay.hidden = true
    }
  } catch {}

  if (form && input && overlay) {
    form.addEventListener('submit', async e => {
      e.preventDefault()
      const code = (input.value || '').trim()
      if (!code) return
      try {
        const h = await sha256Hex(GATE_SALT + code)
        if (h === GATE_HASH) {
          try { localStorage.setItem(GATE_KEY, GATE_TOKEN) } catch {}
          overlay.hidden = true
          if (errEl) errEl.textContent = ''
        } else {
          if (errEl) errEl.textContent = '通關碼錯誤，請重新輸入。'
          input.select()
        }
      } catch {
        if (errEl) errEl.textContent = '請使用 HTTPS 網址開啟以進行安全驗證。'
      }
    })
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  }
  const installBtn = document.getElementById('pwa-install-btn')
  const tipEl = document.getElementById('pwa-tip')
  const barEl = document.getElementById('pwa-bar')
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
  if (isStandalone && barEl) barEl.style.display = 'none'
  let deferredPrompt = null
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    deferredPrompt = e
    if (installBtn) installBtn.hidden = false
    if (tipEl) tipEl.textContent = '📱 點一下右側按鈕，把三部曲加到手機桌面全螢幕遊玩！'
  })
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return
      deferredPrompt.prompt()
      await deferredPrompt.userChoice
      deferredPrompt = null
      installBtn.hidden = true
    })
  }
}
