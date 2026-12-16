/* =========================================================
   إضافات دليل حسابات الشامي:
   - قائمة جانبية من اليمين
   - الإعدادات العامة (اسم المكتب/التطبيق، العملة)
   - قفل التطبيق بكلمة مرور
   - تصدير / استيراد نسخة احتياطية (ملف + نسخ/لصق لـ Capacitor)
   - طباعة منسقة + نسخ/مشاركة التقرير كحل بديل
   ========================================================= */
(function () {
  "use strict";

  const STORAGE_KEYS = {
    settings: "shami_ext_settings_v1",
    pinHash: "shami_ext_pin_hash_v1"
  };

  function simpleHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.settings);
      return raw ? JSON.parse(raw) : { appName: "دليل حسابات الشامي", currency: "ر.س" };
    } catch (_) {
      return { appName: "دليل حسابات الشامي", currency: "ر.س" };
    }
  }

  function saveSettings(cfg) {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(cfg));
  }

  function getAllAppStorage() {
    const dump = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k === STORAGE_KEYS.pinHash) continue;
      dump[k] = localStorage.getItem(k);
    }
    return JSON.stringify({
      exportedAt: new Date().toISOString(),
      app: "دليل حسابات الشامي",
      data: dump
    }, null, 2);
  }

  function restoreAppStorage(jsonText) {
    const parsed = JSON.parse(jsonText);
    const payload = parsed && parsed.data && typeof parsed.data === "object" ? parsed.data : parsed;
    if (!payload || typeof payload !== "object") {
      throw new Error("صيغة النسخة الاحتياطية غير صالحة");
    }
    Object.keys(payload).forEach((k) => {
      if (k === STORAGE_KEYS.pinHash) return;
      const val = typeof payload[k] === "string" ? payload[k] : JSON.stringify(payload[k]);
      localStorage.setItem(k, val);
    });
  }

  function buildReportHtml(settings) {
    const nowStr = new Date().toLocaleString("ar-SA");
    const tables = Array.from(document.querySelectorAll("table"));
    let bodyHtml = "";
    if (tables.length > 0) {
      bodyHtml = tables.map((t) => t.outerHTML).join("<br/>");
    } else {
      const mainText = (document.body.innerText || "")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !line.includes("☰"))
        .slice(0, 120)
        .map((line) => `<p style="margin:4px 0;">${line.replace(/</g, "&lt;")}</p>`)
        .join("");
      bodyHtml = mainText || "<p>لا توجد بيانات للطباعة.</p>";
    }

    return `
      <div style="border-bottom:2px solid #0f766e;padding-bottom:8px;margin-bottom:10px;">
        <h2 style="margin:0;font-size:18px;">${(settings.appName || "دليل حسابات الشامي").replace(/</g, "&lt;")}</h2>
        <div style="font-size:12px;color:#444;">العملة: ${(settings.currency || "").replace(/</g, "&lt;")} | تاريخ التقرير: ${nowStr}</div>
      </div>
      ${bodyHtml}
    `;
  }

  function initUI() {
    if (document.getElementById("shami-ext-fab")) return;

    const settings = loadSettings();

    // زر فتح القائمة الجانبية
    const fab = document.createElement("button");
    fab.id = "shami-ext-fab";
    fab.className = "shami-ext-fab";
    fab.type = "button";
    fab.title = "القائمة والإعدادات";
    fab.setAttribute("aria-label", "القائمة والإعدادات");
    fab.textContent = "☰";

    // خلفية القائمة
    const backdrop = document.createElement("div");
    backdrop.id = "shami-ext-backdrop";
    backdrop.className = "shami-ext-backdrop";

    // القائمة الجانبية
    const drawer = document.createElement("aside");
    drawer.id = "shami-ext-drawer";
    drawer.className = "shami-ext-drawer";
    drawer.innerHTML = `
      <div class="shami-ext-header">
        <h3 class="shami-ext-title">القائمة والإعدادات</h3>
        <button id="shami-ext-close" class="shami-ext-close" type="button" aria-label="إغلاق">×</button>
      </div>

      <div class="shami-ext-section">
        <h4>الإعدادات العامة</h4>
        <label class="shami-ext-label" for="shami-set-name">اسم التطبيق / المكتب</label>
        <input id="shami-set-name" class="shami-ext-input" type="text" value="${(settings.appName || "").replace(/"/g, "&quot;")}" />
        <label class="shami-ext-label" for="shami-set-curr">عملة العرض الافتراضية</label>
        <input id="shami-set-curr" class="shami-ext-input" type="text" value="${(settings.currency || "").replace(/"/g, "&quot;")}" />
        <div class="shami-ext-btn-row">
          <button id="shami-save-settings" class="shami-ext-btn primary" type="button">حفظ الإعدادات</button>
        </div>
        <div id="shami-settings-status" class="shami-ext-status"></div>
      </div>

      <div class="shami-ext-section">
        <h4>كلمة المرور (قفل التطبيق)</h4>
        <label class="shami-ext-label" for="shami-pin-input">رمز المرور (أرقام أو حروف)</label>
        <input id="shami-pin-input" class="shami-ext-input" type="password" placeholder="أدخل كلمة المرور..." />
        <div class="shami-ext-btn-row">
          <button id="shami-pin-set" class="shami-ext-btn primary" type="button">تفعيل / تحديث</button>
          <button id="shami-pin-clear" class="shami-ext-btn" type="button">إلغاء القفل</button>
          <button id="shami-pin-lock-now" class="shami-ext-btn warn" type="button">قفل الآن</button>
        </div>
        <div id="shami-pin-status" class="shami-ext-status"></div>
      </div>

      <div class="shami-ext-section">
        <h4>النسخة الاحتياطية (متوافق مع الجوال و Capacitor)</h4>
        <div class="shami-ext-btn-row" style="margin-bottom:8px;">
          <button id="shami-export-file" class="shami-ext-btn primary" type="button">تصدير ملف JSON</button>
          <button id="shami-export-copy" class="shami-ext-btn" type="button">نسخ النص</button>
        </div>
        <label class="shami-ext-label" for="shami-import-file">استيراد من ملف JSON</label>
        <input id="shami-import-file" class="shami-ext-input" type="file" accept=".json,application/json,text/plain" />
        <label class="shami-ext-label" for="shami-backup-text">أو لصق نص النسخة الاحتياطية هنا:</label>
        <textarea id="shami-backup-text" class="shami-ext-textarea" placeholder="الصق محتوى النسخة الاحتياطية JSON هنا..."></textarea>
        <div class="shami-ext-btn-row">
          <button id="shami-import-apply" class="shami-ext-btn warn" type="button">استعادة البيانات</button>
        </div>
        <div id="shami-backup-status" class="shami-ext-status"></div>
      </div>

      <div class="shami-ext-section">
        <h4>الطباعة والتقارير</h4>
        <div class="shami-ext-btn-row">
          <button id="shami-print-btn" class="shami-ext-btn primary" type="button">طباعة التقرير</button>
          <button id="shami-share-report" class="shami-ext-btn" type="button">مشاركة / نسخ التقرير</button>
        </div>
        <div id="shami-print-status" class="shami-ext-status"></div>
      </div>
    `;

    // شاشة القفل
    const lockOverlay = document.createElement("div");
    lockOverlay.id = "shami-ext-lock";
    lockOverlay.className = "shami-ext-lock";
    lockOverlay.innerHTML = `
      <div class="shami-ext-lock-box">
        <h3>التطبيق مقفل</h3>
        <p>أدخل كلمة المرور لفتح الحسابات</p>
        <input id="shami-unlock-input" class="shami-ext-lock-input" type="password" placeholder="كلمة المرور" />
        <button id="shami-unlock-btn" class="shami-ext-btn primary" style="width:100%;" type="button">فتح القفل</button>
        <div id="shami-unlock-error" class="shami-ext-status" style="color:#fca5a5;"></div>
      </div>
    `;

    // منطقة الطباعة
    const printArea = document.createElement("div");
    printArea.id = "shami-ext-print-area";

    document.body.appendChild(fab);
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    document.body.appendChild(lockOverlay);
    document.body.appendChild(printArea);

    const openDrawer = () => {
      drawer.classList.add("open");
      backdrop.classList.add("open");
    };
    const closeDrawer = () => {
      drawer.classList.remove("open");
      backdrop.classList.remove("open");
    };

    fab.addEventListener("click", openDrawer);
    document.getElementById("shami-ext-close").addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);

    // حفظ الإعدادات
    document.getElementById("shami-save-settings").addEventListener("click", () => {
      const updated = {
        appName: document.getElementById("shami-set-name").value.trim() || "دليل حسابات الشامي",
        currency: document.getElementById("shami-set-curr").value.trim() || "ر.س"
      };
      saveSettings(updated);
      document.getElementById("shami-settings-status").textContent = "تم حفظ الإعدادات بنجاح.";
    });

    // كلمة المرور
    const pinStatus = document.getElementById("shami-pin-status");
    const updatePinStatusText = () => {
      const hasPin = Boolean(localStorage.getItem(STORAGE_KEYS.pinHash));
      pinStatus.textContent = hasPin ? "حالة القفل: مفعّل" : "حالة القفل: غير مفعّل";
    };
    updatePinStatusText();

    document.getElementById("shami-pin-set").addEventListener("click", () => {
      const val = document.getElementById("shami-pin-input").value;
      if (!val || val.length < 2) {
        pinStatus.textContent = "يرجى إدخال كلمة مرور لا تقل عن حرفين/رقمين.";
        return;
      }
      localStorage.setItem(STORAGE_KEYS.pinHash, simpleHash(val));
      document.getElementById("shami-pin-input").value = "";
      updatePinStatusText();
      pinStatus.textContent = "تم حفظ وتفعيل كلمة المرور.";
    });

    document.getElementById("shami-pin-clear").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.pinHash);
      updatePinStatusText();
    });

    document.getElementById("shami-pin-lock-now").addEventListener("click", () => {
      if (!localStorage.getItem(STORAGE_KEYS.pinHash)) {
        pinStatus.textContent = "قم بتعيين كلمة مرور أولاً.";
        return;
      }
      closeDrawer();
      lockOverlay.classList.add("active");
    });

    const tryUnlock = () => {
      const saved = localStorage.getItem(STORAGE_KEYS.pinHash);
      const entered = document.getElementById("shami-unlock-input").value;
      if (!saved || simpleHash(entered) === saved) {
        document.getElementById("shami-unlock-input").value = "";
        document.getElementById("shami-unlock-error").textContent = "";
        lockOverlay.classList.remove("active");
      } else {
        document.getElementById("shami-unlock-error").textContent = "كلمة المرور غير صحيحة.";
      }
    };
    document.getElementById("shami-unlock-btn").addEventListener("click", tryUnlock);
    document.getElementById("shami-unlock-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") tryUnlock();
    });

    if (localStorage.getItem(STORAGE_KEYS.pinHash)) {
      lockOverlay.classList.add("active");
    }

    // النسخة الاحتياطية: تصدير ونسخ واستيراد
    const backupStatus = document.getElementById("shami-backup-status");
    const backupTextEl = document.getElementById("shami-backup-text");

    document.getElementById("shami-export-file").addEventListener("click", () => {
      const jsonStr = getAllAppStorage();
      backupTextEl.value = jsonStr;
      try {
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `shami-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        backupStatus.textContent = "تم طلب تنزيل الملف (كما تم وضع النسخة في المربع للنسخ السريع).";
      } catch (_) {
        backupStatus.textContent = "التنزيل المباشر غير مدعوم هنا؛ النسخة جاهزة في المربع للنسخ.";
      }
    });

    document.getElementById("shami-export-copy").addEventListener("click", async () => {
      const jsonStr = backupTextEl.value.trim() || getAllAppStorage();
      backupTextEl.value = jsonStr;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(jsonStr);
          backupStatus.textContent = "تم نسخ النسخة الاحتياطية إلى الحافظة.";
          return;
        }
      } catch (_) {}
      backupTextEl.select();
      document.execCommand("copy");
      backupStatus.textContent = "تم تحديد/نسخ نص النسخة الاحتياطية.";
    });

    document.getElementById("shami-import-file").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        backupTextEl.value = String(reader.result || "");
        backupStatus.textContent = "تم تحميل الملف في المربع؛ اضغط «استعادة البيانات» للتأكيد.";
      };
      reader.readAsText(file, "utf-8");
    });

    document.getElementById("shami-import-apply").addEventListener("click", () => {
      const raw = backupTextEl.value.trim();
      if (!raw) {
        backupStatus.textContent = "اختر ملفاً أو الصق نص النسخة الاحتياطية أولاً.";
        return;
      }
      if (!confirm("سيتم استبدال/تحديث البيانات الحالية بالنسخة الاحتياطية. هل تريد المتابعة؟")) return;
      try {
        restoreAppStorage(raw);
        backupStatus.textContent = "تمت استعادة البيانات بنجاح. جاري التحديث...";
        setTimeout(() => location.reload(), 600);
      } catch (err) {
        backupStatus.textContent = "تعذر الاستعادة: " + (err && err.message ? err.message : "ملف غير صالح");
      }
    });

    // الطباعة ومشاركة التقرير
    const printStatus = document.getElementById("shami-print-status");
    document.getElementById("shami-print-btn").addEventListener("click", () => {
      const currentSettings = loadSettings();
      printArea.innerHTML = buildReportHtml(currentSettings);
      document.body.classList.add("shami-ext-printing");
      try {
        window.print();
        printStatus.textContent = "تم استدعاء نافذة الطباعة.";
      } catch (_) {
        printStatus.textContent = "تعذر فتح الطباعة مباشرة؛ استخدم «مشاركة / نسخ التقرير».";
      } finally {
        setTimeout(() => {
          document.body.classList.remove("shami-ext-printing");
        }, 800);
      }
    });

    document.getElementById("shami-share-report").addEventListener("click", async () => {
      const currentSettings = loadSettings();
      const plainText = `${currentSettings.appName || "دليل حسابات الشامي"}\n${new Date().toLocaleString("ar-SA")}\n\n` +
        (document.body.innerText || "").split("\n").filter((l) => l.trim() && !l.includes("☰")).slice(0, 80).join("\n");
      try {
        if (navigator.share) {
          await navigator.share({ title: currentSettings.appName, text: plainText });
          printStatus.textContent = "تمت مشاركة التقرير.";
          return;
        }
      } catch (_) {}
      try {
        await navigator.clipboard.writeText(plainText);
        printStatus.textContent = "تم نسخ نص التقرير إلى الحافظة.";
      } catch (_) {
        printStatus.textContent = "تعذر النسخ التلقائي.";
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUI);
  } else {
    initUI();
  }
})();
