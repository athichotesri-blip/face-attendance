// ============================================================
//  ตั้งค่า Google Apps Script Web App URL
//  แก้ไข URL ด้านล่างหากมีการ Deploy GAS ใหม่
// ============================================================
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbzuAntlZ6vKxR2c7crWJNJHJpmdmttKgnSHxqPNSkW6kFeZ2YxDSSDkqWkICjJ_Jwi1/exec';

// ============================================================
// 🔄 ระบบแจ้งเตือนอัปเดตเวอร์ชันใหม่ (PWA Auto-Update Pop-up)
// ============================================================
(function initPwaUpdateNotifier() {
  if (!('serviceWorker' in navigator)) return;

  function showUpdatePopup() {
    if (document.getElementById('pwaUpdatePopup')) return;

    const overlay = document.createElement('div');
    overlay.id = 'pwaUpdatePopup';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.72);backdrop-filter:blur(6px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Sarabun,sans-serif;';

    overlay.innerHTML = `
      <div style="background:#0f172a;border:2px solid #10b981;border-radius:20px;padding:24px 20px;max-width:340px;width:100%;text-align:center;box-shadow:0 16px 40px rgba(0,0,0,0.6);color:#f1f5f9;">
        <div style="font-size:2.6em;margin-bottom:8px;">🚀</div>
        <h3 style="font-family:Prompt,sans-serif;color:#34d399;margin:0 0 8px;font-size:1.2em;">มีอัปเดตระบบเวอร์ชันใหม่!</h3>
        <p style="color:#cbd5e1;font-size:0.92em;margin:0 0 18px;line-height:1.5;">กดปุ่มด้านล่างเพื่อเปลี่ยนเป็นเวอร์ชันล่าสุดทันที</p>
        <button id="btnPwaReloadNow" style="width:100%;padding:12px 16px;border:none;border-radius:12px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-family:Prompt,sans-serif;font-size:1em;font-weight:600;cursor:pointer;box-shadow:0 4px 14px rgba(16,185,129,0.4);">
          🔄 อัปเดตเป็นเวอร์ชันใหม่ทันที
        </button>
      </div>
    `;

    document.body.appendChild(overlay);
    document.getElementById('btnPwaReloadNow').addEventListener('click', function () {
      this.disabled = true;
      this.innerText = '⏳ กำลังโหลดเวอร์ชันใหม่...';
      window.location.reload();
    });
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // ตรวจสอบอัปเดตทันทีเมื่อเปิดหน้าเว็บ
      reg.update().catch(() => {});

      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdatePopup();
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdatePopup();
          }
        });
      });
    }).catch(() => {});
  });
})();
