(function () {
  const DAYS_AR = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  const PATCH_KEY = 'acad_patch_v1';

  const patchState = (() => {
    try {
      return Object.assign(
        {
          users: [
            { email: 'prof@uni.edu', pass: '123456', role: 'admin', name: 'مدير المنصة' },
            { email: 'ali@uni.edu', pass: '123456', role: 'student', name: 'طالب' }
          ],
          aiExercises: [
            { id: 1, title: 'تمرين تطبيقي 1', prompt: 'اشرح الفكرة الرئيسية للمحاضرة مع مثال عملي.', answer: 'إجابة نموذجية مختصرة.' }
          ],
          pdfs: {}
        },
        JSON.parse(localStorage.getItem(PATCH_KEY) || '{}')
      );
    } catch (_) {
      return { users: [], aiExercises: [], pdfs: {} };
    }
  })();

  const savePatch = () => localStorage.setItem(PATCH_KEY, JSON.stringify(patchState));

  const getCurrentRole = () => {
    const raw = (localStorage.getItem('current_role') || localStorage.getItem('role') || '').toLowerCase();
    if (raw.includes('admin') || raw.includes('prof') || raw.includes('مدير')) return 'admin';
    if (raw.includes('teacher') || raw.includes('instructor') || raw.includes('أستاذ')) return 'teacher';
    return 'student';
  };

  const canEdit = () => {
    const r = getCurrentRole();
    return r === 'admin' || r === 'teacher';
  };

  function ensureDaysInSelects() {
    document.querySelectorAll('select').forEach((sel) => {
      const txt = Array.from(sel.options).map((o) => o.textContent.trim()).join(' ');
      if (txt.includes('السبت') || txt.includes('الأحد') || sel.id.toLowerCase().includes('day')) {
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
    modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(15,23,42,.72);z-index:99999;padding:20px;align-items:center;justify-content:center;';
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
    const editAllowed = canEdit();
    document.querySelectorAll('a[href*=".pdf"], [data-pdf], .pdf-link').forEach((el) => {
      if (el.dataset.pdfPatched) return;
      el.dataset.pdfPatched = '1';
      const url = el.dataset.pdf || el.getAttribute('href') || '';
      if (!url) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'فتح PDF';
      btn.style.cssText = 'margin:0 6px;padding:4px 10px;border-radius:8px;border:1px solid #2563eb;background:#eff6ff;color:#1d4ed8;font-weight:700;cursor:pointer;';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('patchPdfTitle').textContent = el.textContent.trim() || 'ملف المحاضرة PDF';
        document.getElementById('patchPdfNewTab').href = url;
        document.getElementById('patchPdfFrame').src = url;
        document.getElementById('patchPdfModal').style.display = 'flex';
      });
      el.insertAdjacentElement('afterend', btn);
    });

    if (editAllowed && !document.getElementById('patchPdfUrlInput')) {
      const target = document.querySelector('form, .lectures-controls, main') || document.body;
      const box = document.createElement('div');
      box.style.cssText = 'margin:12px 0;padding:10px;border:1px dashed #94a3b8;border-radius:10px;display:flex;gap:8px;flex-wrap:wrap;';
      box.innerHTML =
        '<input id="patchPdfKeyInput" placeholder="اسم/معرف المحاضرة" style="padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<input id="patchPdfUrlInput" placeholder="رابط ملف PDF" style="flex:1;min-width:220px;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<button type="button" id="patchSavePdfBtn" style="padding:7px 12px;border:none;border-radius:8px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;">ربط PDF</button>';
      target.prepend(box);
      document.getElementById('patchSavePdfBtn').addEventListener('click', () => {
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
    if (document.getElementById('patchAiSection')) return;
    const sec = document.createElement('section');
    sec.id = 'patchAiSection';
    sec.style.cssText = 'margin:18px auto;max-width:1100px;padding:16px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;';
    const editAllowed = canEdit();
    sec.innerHTML =
      '<h3 style="margin:0 0 10px;">التمارين المولّدة بالذكاء الاصطناعي</h3>' +
      (editAllowed
        ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
            '<input id="patchAiTopic" placeholder="موضوع التمرين" style="flex:1;min-width:180px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
            '<button type="button" id="patchAiGenBtn" style="padding:8px 14px;border:none;border-radius:8px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;">توليد وحفظ تمرين</button>' +
          '</div>'
        : '<div style="color:#64748b;font-size:.9rem;margin-bottom:8px;">وضع الطالب: قراءة واطلاع فقط.</div>') +
      '<div id="patchAiList"></div>';
    (document.querySelector('main') || document.body).appendChild(sec);

    const renderAi = () => {
      const list = document.getElementById('patchAiList');
      if (!list) return;
      list.innerHTML = patchState.aiExercises
        .map((x) => '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px;"><b>' + x.title + '</b><p style="margin:6px 0;">' + x.prompt + '</p><details><summary>الحل</summary><p style="margin:6px 0 0;">' + x.answer + '</p></details></div>')
        .join('');
    };
    renderAi();

    const btn = document.getElementById('patchAiGenBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        const topic = (document.getElementById('patchAiTopic').value || 'المادة').trim();
        patchState.aiExercises.unshift({
          id: Date.now(),
          title: 'تمرين AI: ' + topic,
          prompt: 'حلّل مسألة عملية في "' + topic + '" واذكر خطوات الحل.',
          answer: 'تطبيق القواعد الأساسية لـ ' + topic + ' مع التحقق من النتيجة.'
        });
        savePatch();
        renderAi();
      });
    }
  }

  function ensureAdminUserManager() {
    if (getCurrentRole() !== 'admin' || document.getElementById('patchUserMgr')) return;
    const box = document.createElement('section');
    box.id = 'patchUserMgr';
    box.style.cssText = 'margin:18px auto;max-width:1100px;padding:16px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;';
    box.innerHTML =
      '<h3 style="margin:0 0 10px;">إدارة حسابات الطلاب والأساتذة (المدير فقط)</h3>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<input id="puEmail" type="email" placeholder="البريد الإلكتروني" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<input id="puPass" type="password" placeholder="كلمة المرور" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;">' +
        '<select id="puRole" style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;"><option value="student">طالب</option><option value="teacher">أستاذ</option><option value="admin">مدير</option></select>' +
        '<button type="button" id="puAddBtn" style="padding:8px 14px;border:none;border-radius:8px;background:#0f766e;color:#fff;font-weight:700;cursor:pointer;">إضافة حساب</button>' +
      '</div>' +
      '<div id="puList" style="font-size:.9rem;"></div>';
    (document.querySelector('main') || document.body).appendChild(box);

    const drawUsers = () => {
      const el = document.getElementById('puList');
      if (!el) return;
      el.innerHTML = patchState.users.map((u) => '<div>• ' + u.email + ' — <b>' + u.role + '</b></div>').join('');
    };
    drawUsers();

    document.getElementById('puAddBtn').addEventListener('click', () => {
      const email = document.getElementById('puEmail').value.trim().toLowerCase();
      const pass = document.getElementById('puPass').value;
      const role = document.getElementById('puRole').value;
      if (!email || !pass) return;
      patchState.users = patchState.users.filter((u) => u.email.toLowerCase() !== email);
      patchState.users.push({ email, pass, role, name: email.split('@')[0] });
      savePatch();
      drawUsers();
      alert('تم حفظ الحساب وباسوورده.');
    });
  }

  function enforceStudentReadOnly() {
    if (canEdit()) return;
    const selectors = [
      'button[id*="add" i]',
      'button[id*="delete" i]',
      'button[id*="edit" i]',
      'button[id*="save" i]',
      'button[id*="sync" i]',
      '[data-admin-only="true"]',
      '.admin-only'
    ];
    document.querySelectorAll(selectors.join(',')).forEach((el) => {
      if (el.closest('#patchPdfModal')) return;
      el.style.display = 'none';
    });
  }

  function hookCredentialsLogin() {
    const emailInput = document.querySelector('input[type="email"], #loginEmail, #email');
    const passInput = document.querySelector('input[type="password"], #loginPass, #password');
    const loginBtn = document.getElementById('loginBtn') || Array.from(document.querySelectorAll('button')).find((b) => b.textContent.includes('دخول'));
    if (!emailInput || !passInput || !loginBtn || loginBtn.dataset.credHooked) return;
    loginBtn.dataset.credHooked = '1';

    loginBtn.addEventListener(
      'click',
      (e) => {
        const em = emailInput.value.trim().toLowerCase();
        const pw = passInput.value;
        if (!em || !pw) return;
        const found = patchState.users.find((u) => u.email.toLowerCase() === em && u.pass === pw);
        if (!found) {
          e.stopImmediatePropagation();
          e.preventDefault();
          alert('البريد الإلكتروني أو كلمة المرور غير مطابقة للحسابات المعتمدة من المدير.');
          return;
        }
        localStorage.setItem('current_role', found.role);
        localStorage.setItem('current_user_email', found.email);
      },
      true
    );
  }

  window.addEventListener('DOMContentLoaded', () => {
    ensureDaysInSelects();
    hookCredentialsLogin();
    attachPdfButtons();
    ensureAiTab();
    ensureAdminUserManager();
    enforceStudentReadOnly();
  });
})();
