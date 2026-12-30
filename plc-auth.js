(() => {
  const url = 'https://xsiedmhlcfvinhjcupir.supabase.co';
  const key = 'sb_publishable_CgjsvGfdZFrOXHg8Nw7Odw_wNefvGPE';
  const form = document.querySelector('#signup-form, #login-form');
  if (!form) return;
  const feedback = document.createElement('p');
  feedback.className = 'auth-feedback';
  feedback.setAttribute('role', 'status');
  form.after(feedback);
  const tell = message => { feedback.textContent = message; };
  if (!window.supabase) {
    form.querySelector('button').disabled = true;
    tell('تعذر تحميل خدمة الحسابات. تأكد من اتصال الإنترنت وأعد فتح الصفحة.');
    return;
  }
  const storage = {
    getItem(k) { return localStorage.getItem(k) ?? sessionStorage.getItem(k); },
    setItem(k, v) {
      const remember = document.querySelector('#remember')?.checked ?? true;
      const target = remember ? localStorage : sessionStorage;
      const other = remember ? sessionStorage : localStorage;
      other.removeItem(k);
      target.setItem(k, v);
    },
    removeItem(k) { localStorage.removeItem(k); sessionStorage.removeItem(k); }
  }; const client = window.supabase.createClient(url, key, {
  auth: {
    storage,
    detectSessionInUrl: true,
experimental: { passkey: true }
  }
});
  const button = form.querySelector('button');
  if (form.id === 'login-form') {
  const faceButton = document.createElement('button');

  faceButton.type = 'button';
  faceButton.textContent = '☺ الدخول بالبصمة';
  faceButton.style.cssText = `
    width: 100%;
    margin-top: 12px;
    padding: 13px;
    border: 1px solid #555b69;
    border-radius: 30px;
    background: #1b212b;
    color: #ffffff;
    font-size: 16px;
    cursor: pointer;
  `;

  form.append(faceButton);

  faceButton.addEventListener('click', async () => {
    faceButton.disabled = true;

    try {
      const { data, error } = await client.auth.signInWithPasskey();

      if (error || !data?.session) {
        tell('تعذر الدخول بالبصمة. جرّب مرة ثانية أو سجّل بالبريد وكلمة السر.');
        return;
      }

      location.assign('app.html#home');
    } catch {
      tell('الجهاز لا يدعم الدخول بالبصمة حاليًا.');
    } finally {
      faceButton.disabled = false;
    }
  });
}
  const busy = async fn => {
    button.disabled = true;
    try { await fn(); } catch (error) {
      tell('تعذر إكمال العملية. تحقق من البيانات والاتصال وحاول مجددًا.');
    } finally { button.disabled = false; }
  };
  if (form.id === 'signup-form') {
    let pendingEmail = '';
    const panel = document.createElement('div');
    panel.className = 'auth-code';
    panel.hidden = true;
    panel.innerHTML = '<label for="email-code">كود تأكيد البريد</label><input id="email-code" inputmode="numeric" autocomplete="one-time-code"><button type="button" id="verify-code">تأكيد الكود</button>';
    feedback.after(panel);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const password = form.querySelector('#password').value;
      if (password !== form.querySelector('#confirm').value) {
        tell('كلمتا المرور مش متطابقتين.'); return;
      }
      busy(async () => {
        const email = form.querySelector('#email').value.trim();
        const { error } = await client.auth.signUp({
          email, password,
          options: { data: { full_name: form.querySelector('#name').value.trim() },
            emailRedirectTo: new URL('index.html', location.href).href }
        });
        if (error) { tell('تعذر إنشاء الحساب. تحقق من البيانات وحاول لاحقًا.'); return; }
        pendingEmail = email;
        panel.hidden = false;
        tell('راجع بريدك لتأكيد الحساب. إذا وصلك كود، اكتبه تحت. إذا وصلك رابط، افتحه.');
      });
    });
    panel.querySelector('button').addEventListener('click', async () => {
      const token = panel.querySelector('input').value.trim();
      if (!pendingEmail || !token) { tell('اكتب كود التأكيد أولًا.'); return; }
      const verify = panel.querySelector('button');
      verify.disabled = true;
      try {
        const { error } = await client.auth.verifyOtp({ email: pendingEmail, token, type: 'email' });
        if (error) { tell('الكود غير صحيح أو انتهت صلاحيته.'); return; }
        tell('تم تأكيد البريد بنجاح.');
        panel.hidden = true;
        await client.auth.signOut();
      } catch { tell('تعذر التحقق من الكود.'); }
      finally { verify.disabled = false; }
    });
  } else {
    const label = document.createElement('label');
    label.innerHTML = '<input id="remember" type="checkbox" style="width:auto"> تذكرني على هذا الجهاز';
    button.before(label);
    form.addEventListener('submit', event => {
      event.preventDefault();
      busy(async () => {
        const { error } = await client.auth.signInWithPassword({
          email: form.querySelector('#username').value.trim(),
          password: form.querySelector('#password').value
        });
        if (error) { tell('تعذر الدخول. تحقق من الإيميل وكلمة المرور وتأكيد البريد.'); return; }
        location.assign('app.html#home');
      });
    });
  }
})();
