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
        sessionStorage.setItem('plc_pending_email', email);
        location.assign('verify.html');
      });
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


// Email verification on verify.html
(() => {
  const form = document.querySelector('#verify-form');
  if (!form) return;
  const email = sessionStorage.getItem('plc_pending_email');
  const feedback = document.querySelector('#verify-feedback');
  const emailLabel = document.querySelector('#verify-email');
  const resend = document.querySelector('#resend');
  const digits = [...form.querySelectorAll('.digit')];
  const submit = form.querySelector('button[type="submit"]');
  if (!email) {
    feedback.textContent = 'ارجع لإنشاء الحساب واطلب كودًا جديدًا.';
    submit.disabled = true; resend.disabled = true; return;
  }
  emailLabel.textContent = email;
  if (!window.supabase) {
    feedback.textContent = 'تعذر تحميل خدمة الحسابات. حدّث الصفحة.';
    submit.disabled = true; resend.disabled = true; return;
  }
  const client = window.supabase.createClient(
    'https://xsiedmhlcfvinhjcupir.supabase.co',
    'sb_publishable_CgjsvGfdZFrOXHg8Nw7Odw_wNefvGPE'
  );
  const clean = value => value.replace(/[٠-٩۰-۹]/g, c =>
    String(c.charCodeAt(0) - (c >= '۰' ? 1776 : 1632))).replace(/[^0-9]/g, '');
  function fill(index, value) {
    const chars = clean(value).slice(0, digits.length - index);
    [...chars].forEach((char, offset) => { digits[index + offset].value = char; });
    digits[Math.min(index + chars.length, digits.length - 1)].focus();
  }
  digits.forEach((input, index) => {
    input.addEventListener('input', () => {
      const value = input.value;
      input.value = '';
      if (value) fill(index, value);
    });
    input.addEventListener('paste', event => {
      event.preventDefault();
      fill(index, event.clipboardData.getData('text'));
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Backspace' && !input.value && index > 0) digits[index - 1].focus();
    });
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const token = digits.map(input => input.value).join('');
    if (token.length !== 8) { feedback.textContent = 'اكتب الكود المكوّن من 8 أرقام.'; return; }
    submit.disabled = true;
    try {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email' });
      if (error) { feedback.textContent = 'الكود غير صحيح أو انتهت صلاحيته.'; return; }
      sessionStorage.removeItem('plc_pending_email');
      await client.auth.signOut();
      feedback.textContent = 'تم تأكيد البريد بنجاح.';
      location.assign('index.html');
    } catch { feedback.textContent = 'تعذر التحقق. حاول مجددًا.'; }
    finally { submit.disabled = false; }
  });
  resend.addEventListener('click', async () => {
    resend.disabled = true;
    try {
      const { error } = await client.auth.resend({ type: 'signup', email });
      feedback.textContent = error ? 'تعذر الإرسال الآن. حاول لاحقًا.' : 'تم طلب إرسال كود جديد.';
    } catch { feedback.textContent = 'تعذر الإرسال. حاول لاحقًا.'; }
    finally { setTimeout(() => { resend.disabled = false; }, 30000); }
  });
})();
