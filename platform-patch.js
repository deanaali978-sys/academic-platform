function () {
  const PATCH_KEY = 'acad_patch_v2';
  const ROLE_KEYS = ['current_role', 'role', 'user_role', 'acad_role'];

  const DEFAULT_USERS = [
    { email: 'admin@uni.edu', pass: '123456', role: 'admin', name: 'مدير المنصة' },
    { email: 'student@uni.edu', pass: '123456', role: 'student', name: 'طالب (قراءة فقط)' }
  ];

  function readState() {
    try {
      const s = JSON.parse(localStorage.getItem(PATCH_KEY) || '{}');
      const users = Array.isArray(s.users) && s.users.length ? s.users : DEFAULT_USERS.slice();
      return {
        users,
        aiExercises: Array.isArray(s.aiExercises) ? s.aiExercises : [],
        pdfs: s.pdfs && typeof s.pdfs === 'object' ? s.pdfs : {}
      };
    } catch (_) {
      return { users: DEFAULT_USERS.slice(), aiExercises: [], pdfs: {} };
    }
  }

  let state = readState();
  const saveState = () => localStorage.setItem(PATCH_KEY, JSON.stringify(state));

  const normRole = (r) => (String(r || '').toLowerCase().includes('admin') ? 'admin' : 'student');

  function setSession(user) {
    const role = normRole(user.role);
    ROLE_KEYS.forEach((k) => localStorage.setItem(k, role));
    localStorage.setItem('current_user_email', user.email.toLowerCase());
    localStorage.setItem('acad_active_user', JSON.stringify({ email: user.email, role, name: user.name || user.email }));
  }

  function getSession() {
    try {
      const u = JSON.parse(localStorage.getItem('acad_active_user') || 'null');
      if (u && u.email) return { ...u, role: normRole(u.role) };
    } catch (_) {}
    const role = normRole(ROLE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean));
    return { email: localStorage.getItem('current_user_email') || '', role };
  }

  function applyRoleLock() {
    const sess = getSession();
    const isAdmin = sess.role === 'admin';
    if (isAdmin) return;

    document.querySelectorAll('button, a, input[type="button"], input[type="submit"]').forEach((el) => {
      if (el.closest('#patchAuthBar') || el.closest('#patchPdfModal') || el.closest('#patchAiSection')) return;
      const t = (el.textContent || el.value || '').trim();
      if (/إضافة|حذف|تعديل|حفظ|مزامنة|رفع|استيراد|تصدير|add|delete|edit|save|sync/i.test(t)) {
        el.style.display = 'none';
        el.disabled = true;
      }
    });
  }

  function renderAuthBar() {
    if (document.getElementById('patchAuthBar')) return;
    const bar = document.createElement('div');
    bar.id = 'patchAuthBar';
    bar.style.cssText =
      'position:fixed;bottom:12px;left:12px;z-index:99998;background:#0f172a;color:#fff;padding:10px 12px;border-radius:12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12px;box-shadow:0 10px 25px rgba(0,0,0,.25);';
    bar.innerHTML =
      '<span id="patchSessLabel">غير مسجل</span>' +
      '<input id="paEmail" type="email" placeholder="البريد" style="padding:5px 8px;border-radius:6px;border:0;color:#0f172a;width:150px;">' +
      '<input id="paPass" type="password" placeholder="كلمة المرور" style="padding:5px 8px;border-radius:6px;border:0;color:#0f172a;width:110px;">' +
      '<button id="paLogin" type="button" style="padding:5px 10px;border-radius:6px;border:0;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">دخول</button>' +
      '<button id="paLogout" type="button" style="padding:5px 8px;border-radius:6px;border:0;background:#475569;color:#fff;cursor:pointer;">خروج</button>';
    document.body.appendChild(bar);

    const refreshLabel = () => {
      const s = getSession();
      document.getElementById('patchSessLabel').textContent =
        (s.email || 'زائر') + ' (' + (s.role === 'admin' ? 'مدير' : 'طالب - قراءة فقط') + ')';
    };
    refreshLabel();

    document.getElementById('paLogin').addEventListener('click', () => {
      state = readState();
      const em = document.getElementById('paEmail').value.trim().toLowerCase();
      const pw = document.getElementById('paPass').value;
      const found = state.users.find((u) => u.email.toLowerCase() === em && u.pass === pw);
      if (!found) {
        alert('الحساب أو كلمة المرور غير موجودة في قائمة المدير.');
        return;
      }
      setSession(found);
      refreshLabel();
      location.reload();
    });

    document.getElementById('paLogout').addEventListener('click', () => {
      ROLE_KEYS.forEach((k) => localStorage.removeItem(k));
      localStorage.removeItem('acad_active_user');
      localStorage.removeItem('current_user_email');
      refreshLabel();
      location.reload();
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    saveState();
    renderAuthBar();
    applyRoleLock();
    new MutationObserver(applyRoleLock).observe(document.body, { childList: true, subtree: true });
  });
})();
