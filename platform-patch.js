(function () {
  const PATCH_KEY = 'acad_patch_v2';
  const ROLE_KEYS = ['current_role', 'role', 'user_role', 'acad_role'];
const DEFAULT_USERS = [
  { email: 'akaif49@gmail.com', pass: '123456', role: 'admin', name: 'مدير المنصة' },
  { email: 'prof@uni.edu', pass: 'As123456@', role: 'admin', name: 'الأستاذ / المدير' },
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

 const normRole = (r) => {
  const v = String(r || '').toLowerCase();
  if (v.includes('admin') || v.includes('prof')) return 'admin';
  if (v.includes('teacher') || v.includes('instructor')) return 'teacher';
  return 'student';
};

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
window.patchSignIn = async function (email, password) {
    const client = window.supabaseClient || window.sb || window.supabase;
    if (!client?.auth) throw new Error('Supabase client غير جاهز');

    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;

    setSession({
      email: data.user.email,
      role: 'admin',
      name: data.user.user_metadata?.full_name || data.user.email
    });
    return data.session;
  };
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
(() => {
  const ADMIN_USERS_URL = "https://dytixhkuctqsafgvnvyp.supabase.co/functions/v1/admin-users";

  function ensureAdminFormUI() {
    if (document.getElementById("adminCreateUserBox")) return;
    const box = document.createElement("div");
    box.id = "adminCreateUserBox";
    box.style.cssText = "display:none;margin:16px auto;max-width:520px;padding:16px;border:1px solid #ccc;border-radius:8px;direction:rtl;text-align:right;";
    box.innerHTML = `
      <h3>إنشاء حساب جديد (للإدارة فقط)</h3>
      <form id="adminCreateUserForm">
        <div style="margin-bottom:8px;"><label>الاسم الكامل</label><br><input type="text" id="newUserName" required style="width:100%;padding:6px;"></div>
        <div style="margin-bottom:8px;"><label>البريد الإلكتروني</label><br><input type="email" id="newUserEmail" required style="width:100%;padding:6px;"></div>
        <div style="margin-bottom:8px;"><label>كلمة المرور</label><br><input type="password" id="newUserPassword" required minlength="6" style="width:100%;padding:6px;"></div>
        <div style="margin-bottom:8px;">
          <label>الدور</label><br>
          <select id="newUserRole" style="width:100%;padding:6px;">
            <option value="student">student</option>
            <option value="teacher">teacher</option>
            <option value="admin">admin</option>
          </select>
        </div>
        <div style="margin-bottom:10px;"><label>تاريخ انتهاء الصلاحية (اختياري)</label><br><input type="datetime-local" id="newUserExpires" style="width:100%;padding:6px;"></div>
        <button type="submit" id="adminCreateUserBtn">إنشاء الحساب</button>
      </form>
      <div id="adminCreateUserMsg" style="margin-top:8px;"></div>
    `;
    document.body.appendChild(box);
  }

  window.initAdminUserForm = async function (supabaseClient, currentRole) {
    ensureAdminFormUI();
    const box = document.getElementById("adminCreateUserBox");
    const form = document.getElementById("adminCreateUserForm");
    const msg = document.getElementById("adminCreateUserMsg");
    const btn = document.getElementById("adminCreateUserBtn");
    if (!box || !form || !supabaseClient) return;

    if (currentRole !== "admin") {
      box.style.display = "none";
      return;
    }
    box.style.display = "block";

    if (form.dataset.bound === "1") return;
    form.dataset.bound = "1";

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      msg.textContent = "";
      btn.disabled = true;
      try {
        const { data: sessionData, error: sessionErr } = await supabaseClient.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (sessionErr || !token) throw new Error("يجب تسجيل الدخول كمدير أولاً");

        const expiresRaw = document.getElementById("newUserExpires").value;
        const payload = {
          full_name: document.getElementById("newUserName").value.trim(),
          email: document.getElementById("newUserEmail").value.trim(),
          password: document.getElementById("newUserPassword").value,
          role: document.getElementById("newUserRole").value,
          expires_at: expiresRaw ? new Date(expiresRaw).toISOString() : null,
        };

        const res = await fetch(ADMIN_USERS_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error || "فشل إنشاء الحساب");

        msg.textContent = `تم إنشاء الحساب بنجاح: ${result.email} (${result.role})`;
        form.reset();
      } catch (err) {
        msg.textContent = `خطأ: ${err.message}`;
      } finally {
        btn.disabled = false;
      }
    });
  };
})();
window.patchSignIn = async function (email, password) {
  let client = window.supabaseClient || window.sb;
  if (!client?.auth && window.supabase?.createClient && typeof sbConfig !== 'undefined' && sbConfig?.url && sbConfig?.key) {
    client = window.supabase.createClient(sbConfig.url, sbConfig.key);
    window.supabaseClient = client;
  }
  if (!client?.auth) throw new Error('Supabase client غير جاهز');

  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const role = 'admin';
  const name = data.user.user_metadata?.full_name || data.user.email;

  ['current_role', 'role', 'user_role', 'acad_role'].forEach(k => localStorage.setItem(k, role));
  localStorage.setItem('current_user_email', data.user.email);
  localStorage.setItem('current_user_name', name);

  if (typeof setSession === 'function') {
    setSession({ email: data.user.email, role, name });
  }
  return data.session;
};
(function () {
  const hookLogin = () => {
    if (typeof window.handleEmailLogin !== 'function' || window.handleEmailLogin.__patched) return false;
    const orig = window.handleEmailLogin;
    const wrapped = async function (e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      const emailEl = document.getElementById('login-email');
      const passEl = document.getElementById('login-password');
      const errEl = document.getElementById('login-error');
      const email = emailEl ? emailEl.value.trim().toLowerCase() : '';
      const pass = passEl ? passEl.value : '';
      if (errEl) errEl.classList.add('hidden');

      if (typeof window.patchSignIn === 'function' && email && pass) {
        try {
          const session = await window.patchSignIn(email, pass);
          if (session) {
            const profUser = (typeof DEFAULT_PROF !== 'undefined' && DEFAULT_PROF)
              ? { ...DEFAULT_PROF, email }
              : { email, role: 'professor', name: 'أستاذ' };
            if (typeof enterApp === 'function') {
              enterApp(profUser);
              return;
            }
            location.reload();
            return;
          }
        } catch (err) {}
      }
      return orig.apply(this, arguments);
    };
    wrapped.__patched = true;
    window.handleEmailLogin = wrapped;
    return true;
  };

  if (!hookLogin()) {
    const timer = setInterval(() => {
      if (hookLogin()) clearInterval(timer);
    }, 200);
    setTimeout(() => clearInterval(timer), 10000);
  }
})();
