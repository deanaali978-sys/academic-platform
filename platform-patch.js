(function () {
  const DAYS_AR = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  const PATCH_KEY = 'acad_patch_v2';
  const ROLE_KEYS = ['current_role', 'role', 'user_role', 'acad_role'];

  const DEFAULT_STATE = {
    users: [
      { email: 'admin@uni.edu', pass: '123456', role: 'admin', name: 'مدير المنصة' },
      { email: 'prof@uni.edu', pass: '123456', role: 'admin', name: 'مدير المنصة' },
      { email: 'student@uni.edu', pass: '123456', role: 'student', name: 'طالب (قراءة فقط)' }
    ],
    aiExercises: [
      {
        id: 1,
        title: 'تمرين تطبيقي 1',
        prompt: 'اشرح الفكرة الرئيسية للمحاضرة مع مثال عملي.',
        answer: 'إجابة نموذجية مختصرة.'
      }
    ],
    pdfs: {}
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(PATCH_KEY) || '{}');
      const users = Array.isArray(saved.users) && saved.users.length ? saved.users : DEFAULT_STATE.users;
      const hasAdmin = users.some((u) => String(u.role || '').toLowerCase() === 'admin');
      return {
        users: hasAdmin ? users : DEFAULT_STATE.users.concat(users),
        aiExercises: Array.isArray(saved.aiExercises) ? saved.aiExercises : DEFAULT_STATE.aiExercises,
        pdfs: saved.pdfs && typeof saved.pdfs === 'object' ? saved.pdfs : {}
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_STATE);
    }
  }

  let patchState = loadState();
  const savePatch = () => {
    try {
      localStorage.setItem(PATCH_KEY, JSON.stringify(patchState));
    } catch (_) {}
  };

  const normalizeRole = (val) => {
    const r = String(val || '').trim().toLowerCase();
    if (r === 'admin' || r.includes('مدير')) return 'admin';
    if (r === 'teacher' || r.includes('instructor') || r.includes('أستاذ') || r.includes('استاذ')) return 'teacher';
    return 'student';
  };

  function getCurrentRole() {
    for (const k of ROLE_KEYS) {
      const v = localStorage.getItem(k);
      if (v) return normalizeRole(v);
    }
    return 'student';
  }

  function setCurrentRole(role, email) {
    const cleanRole = normalizeRole(role);
    ROLE_KEYS.forEach((k) => {
      try {
        localStorage.setItem(k, cleanRole);
      } catch (_) {}
    });
    if (email) {
      try {
        localStorage.setItem('current_user_email', String(email).trim().toLowerCase());
      } catch (_) {}
    }
  }

  // المدير فقط يملك حق التعديل والإدارة؛ الطالب (وغير المدير) للقراءة فقط
  const isAdmin = () => getCurrentRole() === 'admin';
  const canEdit = () => isAdmin();

  function findCredentialsInputs() {
    const inputs = Array.from(document.querySelectorAll('input'));
    const emailInput =
      document.querySelector('#loginEmail, #email, input[type="email"]') ||
      inputs.find((i) => /email|mail|user|login/i.test(i.id + ' ' + i.name + ' ' + i.placeholder));
    const passInput =
      document.querySelector('#loginPass, #password, input[type="password"]') ||
      inputs.find((i) => i.type === 'password' || /pass|pwd/i.test(i.id + ' ' + i.name + ' ' + i.placeholder));
    return { emailInput, passInput };
  }

  function findLoginButton(emailInput, passInput) {
    const form = (emailInput && emailInput.closest('form')) || (passInput && passInput.closest('form'));
    if (form) {
      const submitBtn = form.querySelector('button[type="submit"], input[type="submit"], button');
      if (submitBtn) return submitBtn;
    }
    return (
      document.getElementById('loginBtn') ||
      Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"]')).find((b) =>
        /دخول|تسجيل|login|sign/i.test((b.textContent || b.value || '').trim())
      )
    );
  }

  function authenticateUser(email, pass) {
    const em = String(email || '').trim().toLowerCase();
    const pw = String(pass || '');
    if (!em || !pw) return null;
    patchState = loadState();
    return patchState.users.find(
      (u) => String(u.email || '').trim().toLowerCase() === em && String(u.pass || '') === pw
    ) || null;
  }

  function hookCredentialsLogin() {
    const { emailInput, passInput } = findCredentialsInputs();
    const loginBtn = findLoginButton(emailInput, passInput);
    if (!emailInput || !passInput || !loginBtn) return;

    const handleAuth = (e) => {
      const em = emailInput.value.trim().toLowerCase();
      const pw = passInput.value;
      if (!em && !pw) return;

      const user = authenticateUser(em, pw);
      if (!user) {
        e.preventDefault();
        e.stopImmediatePropagation();
        alert('البريد الإلكتروني أو كلمة المرور غير صحيحة أو غير مضافة من قبل المدير.');
        return;
      }

      setCurrentRole(user.role, user.email);
      // إتاحة إتمام الدخول الأصلي ثم إعادة تطبيق الصلاحيات بعد التحديث
      setTimeout(() => {
        setCurrentRole(user.role, user.email);
        runAllPatches();
      }, 120);
      setTimeout(() => {
        setCurrentRole(user.role, user.email);
        runAllPatches();
      }, 600);
    };

    if (!loginBtn.dataset.authPatched) {
      loginBtn.dataset.authPatched = '1';
      loginBtn.addEventListener('click', handleAuth, true);
    }

    const form = emailInput.closest('form') || passInput.closest('form');
    if (form && !form.dataset.authPatched) {
      form.dataset.authPatched = '1';
      form.addEventListener('submit', handleAuth, true);
    }
  }

  function ensureDaysInSelects() {
    document.querySelectorAll('select').forEach((sel) => {
      const txt = Array.from(sel.options).map((o) => o.textContent.trim()).join(' ');
      if (txt.includes('السبت') || txt.includes('الأحد') || /day|week/i.test(sel.id + ' ' + sel.name)) {
        const existing = new Set(Array.from(sel.options).map((o) => o.textContent.trim()));
        DAYS_AR.forEach((d) => {
          if (!existing.has(d)) {
            const opt = document.createElement('option');
            opt.value = d;
            opt.textContent = d;
            sel.appendChild(opt);
          }
        });
      }
    });
  }

  function ensurePdfViewer() {
    if (document.getElementById('patchPdfModal')) return;
    const modal = document.createElement('div');
    modal.id = 'patchPdfModal';
    modal.style.cssText =
      'display:none;position:fixed;inset:0;background:rgba(15,23,42,.72);z-index:99999;padding:20px;align-items:center;justify-content:center;';
    modal.innerHTML =
      '<div style="background:#fff;width:min(1000px,96vw);height:86vh;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #e2e8f0;gap:8px;">' +
          '<strong id="patchPdfTitle">معاينة ملف PDF</strong>' +
          '<div style="display:flex;gap:8px;">' +
            '<a id="patchPdfNewTab" target="_blank" rel="noopener" style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;text-decoration:none;color:#0f172a;font-size:.85rem;">فتح في تبويب</a>' +
            '<button type="button" id="patchPdfClose" style="padding:6px 12px;border:none;border-radius:8px;background:#ef4444;color:#fff;cursor:pointer;">إغلاق</button>' +
          '</div>' +
        '</div>' +
        '<iframe id="patchPdfFrame" style="flex:1;border:0;width:100%;" src=""></iframe>' +
      '</div>';
    document.body.appendChild(modal);
    document.getElementById('patchPdfClose').addEventListener('click', () => {
      modal.style.display = 'none';
      document.getElementById('patchPdfFrame').src = '';
    });
  }

  function attachPdfButtons() {
    ensurePdfViewer();
    document.querySelectorAll('a[href*=".pdf"], [data-pdf], .pdf-link').forEach((el) => {
      if (el.dataset.pdfPatched) return;
      el.dataset.pdfPatched = '1';
      const url = el.dataset.pdf || el.getAttribute('href') || '';
      if (!url) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'فتح PDF';
      btn.style.cssText =
        'margin:0 6px;padding:4px 10px;border-radius:8px;border:1px solid #2563eb;background:#eff6ff;color:#1d4ed8;font-weight:700;cursor:pointer;';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('patchPdfTitle').textContent = el.textContent.trim() || 'ملف المحاضرة PDF';
        document.getElementById('patchPdfNewTab').href = url;
        document.getElementById('patchPdfFrame').src = url;
        document.getElementById('patchPdfModal').style.display = 'flex';
      });
      el.insertAdjacentElement('afterend', btn);
    });

    const existingBox = document.getElementById('patchPdfBindBox');
    if (!isAdmin()) {
      if (existingBox) existingBox.remove();
      return;
    }
    if (!existingBox) {
      const target = document.querySelector('form, .lectures-controls, main') || document.body;
      const box = document.createElement('div');
      box.id = 'patchPdfBindBox';
      box.style.cssText = 'margin:12px 0;padding:10px;border:1px dashed #94a3b8;border-radius:10px;display:flex;gap:8px;flex-wrap:wrap;';
      box.innerHTML =
        '<input id="patchPdfKeyInput" placeholder="اسم/معرف المحاضرة" style="padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<input id="patchPdfUrlInput" placeholder="رابط ملف PDF" style="flex:1;min-width:220px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<button type="button" id="patchSavePdfBtn" style="padding:7px 12px;border:none;border-radius:8px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;">ربط PDF</button>';
      target.prepend(box);
      document.getElementById('patchSavePdfBtn').addEventListener('click', () => {
        if (!isAdmin()) return;
        const k = document.getElementById('patchPdfKeyInput').value.trim();
        const u = document.getElementById('patchPdfUrlInput').value.trim();
        if (!k || !u) return;
        patchState.pdfs[k] = u;
        savePatch();
        alert('تم حفظ رابط PDF للمحاضرة.');
      });
    }
  }

  function ensureAiTab() {
    let sec = document.getElementById('patchAiSection');
    if (!sec) {
      sec = document.createElement('section');
      sec.id = 'patchAiSection';
      sec.style.cssText = 'margin:18px auto;max-width:1100px;padding:16px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;';
      (document.querySelector('main') || document.body).appendChild(sec);
    }
    const adminMode = isAdmin();
    sec.innerHTML =
      '<h3 style="margin:0 0 10px;">التمارين المولّدة بالذكاء الاصطناعي</h3>' +
      (adminMode
        ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
            '<input id="patchAiTopic" placeholder="موضوع التمرين" style="flex:1;min-width:180px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
            '<button type="button" id="patchAiGenBtn" style="padding:8px 14px;border:none;border-radius:8px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;">توليد وحفظ تمرين</button>' +
          '</div>'
        : '<div style="color:#64748b;font-size:.9rem;margin-bottom:8px;">وضع القراءة والاطلاع فقط (التعديل متاح للمدير فقط).</div>') +
      '<div id="patchAiList">' +
        patchState.aiExercises
          .map(
            (x) =>
              '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px;"><b>' +
              x.title +
              '</b><p style="margin:6px 0;">' +
              x.prompt +
              '</p><details><summary>الحل</summary><p style="margin:6px 0 0;">' +
              x.answer +
              '</p></details></div>'
          )
          .join('') +
      '</div>';

    const btn = document.getElementById('patchAiGenBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        if (!isAdmin()) return;
        const topic = (document.getElementById('patchAiTopic').value || 'المادة').trim();
        patchState.aiExercises.unshift({
          id: Date.now(),
          title: 'تمرين AI: ' + topic,
          prompt: 'حلّل مسألة عملية في "' + topic + '" واذكر خطوات الحل.',
          answer: 'تطبيق القواعد الأساسية لـ ' + topic + ' مع التحقق من النتيجة.'
        });
        savePatch();
        ensureAiTab();
      });
    }
  }

  function ensureAdminUserManager() {
    const existing = document.getElementById('patchUserMgr');
    if (!isAdmin()) {
      if (existing) existing.remove();
      return;
    }
    const box = existing || document.createElement('section');
    box.id = 'patchUserMgr';
    box.style.cssText = 'margin:18px auto;max-width:1100px;padding:16px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;';
    box.innerHTML =
      '<h3 style="margin:0 0 10px;">إدارة حسابات المنصة (المدير فقط)</h3>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<input id="puEmail" type="email" placeholder="البريد الإلكتروني" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<input id="puPass" type="text" placeholder="كلمة المرور" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<select id="puRole" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
          '<option value="student">طالب (قراءة فقط)</option>' +
          '<option value="admin">مدير (تحكم كامل)</option>' +
        '</select>' +
        '<button type="button" id="puAddBtn" style="padding:8px 14px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-weight:700;cursor:pointer;">حفظ الحساب</button>' +
      '</div>' +
      '<div id="puList" style="font-size:.9rem;">' +
        patchState.users
          .map(
            (u, idx) =>
              '<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #f1f5f9;">' +
                '<span>• ' + u.email + ' — <b>' + (u.role === 'admin' ? 'مدير' : 'طالب') + '</b></span>' +
                (u.email !== 'admin@uni.edu'
                  ? '<button type="button" data-del-user="' + idx + '" style="padding:2px 8px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;border-radius:6px;cursor:pointer;">حذف</button>'
                  : '') +
              '</div>'
          )
          .join('') +
      '</div>';
    if (!existing) (document.querySelector('main') || document.body).appendChild(box);

    box.querySelector('#puAddBtn').addEventListener('click', () => {
      if (!isAdmin()) return;
      const email = box.querySelector('#puEmail').value.trim().toLowerCase();
      const pass = box.querySelector('#puPass').value.trim();
      const role = normalizeRole(box.querySelector('#puRole').value);
      if (!email || !pass) return;
      patchState.users = patchState.users.filter((u) => u.email.toLowerCase() !== email);
      patchState.users.push({ email, pass, role, name: email.split('@')[0] });
      savePatch();
      ensureAdminUserManager();
      alert('تم حفظ الحساب وباسوورده.');
    });

    box.querySelectorAll('[data-del-user]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isAdmin()) return;
        const idx = Number(btn.getAttribute('data-del-user'));
        patchState.users.splice(idx, 1);
        savePatch();
        ensureAdminUserManager();
      });
    });
  }

  function enforceReadOnlyForNonAdmin() {
    if (isAdmin()) return;
    const selectors = [
      'button[id*="add" i]',
      'button[id*="delete" i]',
      'button[id*="edit" i]',
      'button[id*="save" i]',
      'button[id*="sync" i]',
      'button[id*="import" i]',
      'button[id*="export" i]',
      '[data-admin-only="true"]',
      '.admin-only'
    ];
    document.querySelectorAll(selectors.join(',')).forEach((el) => {
      if (el.closest('#patchPdfModal') || el.closest('#patchAiSection')) return;
      el.style.display = 'none';
      el.disabled = true;
    });
    document.querySelectorAll('main input, main textarea, main select').forEach((inp) => {
      if (inp.closest('#patchAiSection') || inp.closest('#patchPdfModal')) return;
      inp.disabled = true;
    });
  }

  function runAllPatches() {
    hookCredentialsLogin();
    ensureDaysInSelects();
    attachPdfButtons();
    ensureAiTab();
    ensureAdminUserManager();
    enforceReadOnlyForNonAdmin();
  }

  window.addEventListener('DOMContentLoaded', () => {
    runAllPatches();
    const observer = new MutationObserver(() => {
      hookCredentialsLogin();
      ensureDaysInSelects();
      attachPdfButtons();
      enforceReadOnlyForNonAdmin();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
