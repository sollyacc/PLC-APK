(() => {
  const url = 'https://xsiedmhlcfvinhjcupir.supabase.co';
  const key = 'sb_publishable_CgjsvGfdZFrOXHg8Nw7Odw_wNefvGPE';
  const form = document.querySelector('#signup-form, #login-form');
  const verifyForm = document.querySelector('#verify-form');
  if (!form && !verifyForm) return;
  const feedback = document.querySelector('#verify-feedback') || document.createElement('p');
  feedback.classList.add('auth-feedback');
  feedback.setAttribute('role', 'status');
  if (form) form.after(feedback);
  const tell = (message, state = '') => { feedback.textContent = message; feedback.dataset.state = state; };
  if (!window.supabase) { tell('تعذر تحميل خدمة الحسابات. تحقق من الإنترنت.', 'error'); return; }
  const storage = {
    getItem(k) { return localStorage.getItem(k) ?? sessionStorage.getItem(k); },
    setItem(k, v) {
      const remember = document.querySelector('#remember')?.checked ?? true;
      const target = remember ? localStorage : sessionStorage;
      (remember ? sessionStorage : localStorage).removeItem(k);
      target.setItem(k, v);
    },
    removeItem(k) { localStorage.removeItem(k); sessionStorage.removeItem(k); }
  };
  const client = window.supabase.createClient(url, key, { auth: { storage, detectSessionInUrl: true } });
  const errorText = error => {
    if (error?.status === 429) return 'طلبات كثيرة. انتظر شوية وحاول مرة ثانية.';
    if (error?.code === 'weak_password') return 'اختار كلمة مرور أقوى.';
    if (error?.code === 'email_not_confirmed') return 'أكد بريدك الإلكتروني أولًا.';
    if (error?.code === 'invalid_credentials') return 'الإيميل أو كلمة المرور غير صحيحة.';
    return 'تعذر إكمال الطلب. تحقق من اتصالك والبيانات وحاول لاحقًا.';
  };
  if (form?.id === 'signup-form') {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const password = form.querySelector('#password').value;
      if (password !== form.querySelector('#confirm').value) { tell('كلمتا المرور مش متطابقتين.', 'error'); return; }
      const button = form.querySelector('button');
      const email = form.querySelector('#email').value.trim();
      button.disabled = true; tell('جاري إنشاء الحساب...');
      try {
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { data: { full_name: form.querySelector('#name').value.trim() },
            emailRedirectTo: new URL('verify.html', location.href).href }
        });
        if (error) { tell(errorText(error), 'error'); return; }
        if (data.session) {
          await client.auth.signOut({ scope: 'local' });
          tell('تأكيد البريد غير مفعّل في Supabase. فعّله قبل المتابعة.', 'error'); return;
        }
        sessionStorage.setItem('plc_pending_email', email);
        location.assign('verify.html');
      } catch { tell('تعذر الاتصال بخدمة الحسابات.', 'error'); }
      finally { button.disabled = false; }
    });
  } else if (form?.id === 'login-form') {
    const label = document.createElement('label');
    label.innerHTML = '<input id="remember" type="checkbox" style="width:auto"> تذكرني على هذا الجهاز';
    form.querySelector('button').before(label);
    const resetLink = document.createElement('button');
    resetLink.type = 'button';
    resetLink.textContent = 'نسيت كلمة السر؟';
    resetLink.style.cssText = 'background:transparent;color:#48cae4;margin-top:8px;padding:6px;';
    form.after(resetLink);
    resetLink.addEventListener('click', async () => {
      const email = form.querySelector('#username').value.trim();
      if (!email || !form.querySelector('#username').checkValidity()) {
        tell('يا طيب! أكتب إيميلك بعدها رص ع نسيت كلمة سر باش نقدروا نبعتولك رابط.');
        form.querySelector('#username').focus(); return;
      }
      resetLink.disabled = true;
      try {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: new URL('reset.html', location.href).href
        });
        tell(error ? errorText(error) : 'تمام يا طيب! لو إيميلك مربوط بسيرفرنا، بنبعتولك عليه رابط باش تغير باسووردك. شيّك ع بريدك.');
      } catch { tell('تعذر إرسال الرسالة. حاول لاحقًا.'); }
      finally { resetLink.disabled = false; }
    });
    if (new URLSearchParams(location.search).get('verified') === '1') {
      tell('تم تأكيد البريد. تقدر تسجل دخولك الآن.', 'success');
      history.replaceState(null, '', location.pathname);
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('button'); button.disabled = true;
      try {
        const { error } = await client.auth.signInWithPassword({
          email: form.querySelector('#username').value.trim(),
          password: form.querySelector('#password').value
        });
        if (error) { tell(errorText(error), 'error'); return; }
        tell('تم تسجيل الدخول بنجاح.', 'success');
      } catch { tell('تعذر الاتصال بخدمة الحسابات.', 'error'); }
      finally { button.disabled = false; }
    });
  }
  if (!verifyForm) return;
  const email = sessionStorage.getItem('plc_pending_email');
  const emailText = document.querySelector('#verify-email');
  const inputs = [...verifyForm.querySelectorAll('.digit')];
  const submit = verifyForm.querySelector('[type=submit]');
  const resend = document.querySelector('#resend');
  let busy = false;
  emailText.textContent = email || '';
  const clear = () => { inputs.forEach(i => { i.value = ''; }); inputs[0].focus(); };
  const verify = async () => {
    if (busy) return;
    const token = inputs.map(i => i.value).join('');
    if (!email) { tell('ابدأ من صفحة إنشاء الحساب.', 'error'); return; }
    if (!/^\d{8}$/.test(token)) { tell('اكتب الأرقام الثمانية أولًا.', 'error'); return; }
    busy = true; submit.disabled = true; tell('جاري التحقق...');
    try {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email' });
      if (error) {
        tell(error.status === 429 ? errorText(error) : 'الكود غير صحيح أو انتهت صلاحيته. جرّب مرة ثانية.', 'error');
        verifyForm.classList.add('invalid'); clear(); return;
      }
      verifyForm.classList.remove('invalid'); verifyForm.classList.add('valid');
      tell('تم تأكيد بريدك بنجاح. بنرجعوا لتسجيل الدخول.', 'success');
      sessionStorage.removeItem('plc_pending_email');
      await client.auth.signOut({ scope: 'local' });
      busy = true;
      setTimeout(() => location.replace('index.html?verified=1'), 1400);
    } catch { tell('تعذر الاتصال بخدمة الحسابات.', 'error'); }
    finally { busy = false; submit.disabled = false; }
  };
  inputs.forEach((input, n) => {
    input.addEventListener('input', () => {
      verifyForm.classList.remove('invalid', 'valid');
      const digits = input.value.replace(/\D/g, '');
      if (digits.length > 1) {
        digits.slice(0, inputs.length - n).split('').forEach((digit, j) => { inputs[n + j].value = digit; });
        if (inputs.every(i => i.value)) verify();
        else inputs[Math.min(n + digits.length, inputs.length - 1)].focus();
        return;
      }
      input.value = digits.slice(-1);
      if (input.value && n < inputs.length - 1) inputs[n + 1].focus();
      if (inputs.every(i => i.value)) verify();
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !input.value && n > 0) inputs[n - 1].focus();
      if (e.key === 'ArrowLeft' && n > 0) inputs[n - 1].focus();
      if (e.key === 'ArrowRight' && n < inputs.length - 1) inputs[n + 1].focus();
    });
    input.addEventListener('paste', e => {
      e.preventDefault();
      const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, inputs.length);
      inputs.forEach((i, j) => { i.value = digits[j] || ''; });
      if (digits.length === inputs.length) verify(); else inputs[Math.min(digits.length, inputs.length - 1)].focus();
    });
  });
  verifyForm.addEventListener('submit', e => { e.preventDefault(); verify(); });
  resend.addEventListener('click', async () => {
    if (!email) { tell('ابدأ من صفحة إنشاء الحساب.', 'error'); return; }
    resend.disabled = true;
    try {
      const { error } = await client.auth.resend({ type: 'signup', email,
        options: { emailRedirectTo: new URL('verify.html', location.href).href } });
      if (error) { tell(errorText(error), 'error'); return; }
      tell('تم طلب إرسال رسالة جديدة.', 'success');
    } catch { tell('تعذر إرسال الرسالة.', 'error'); }
    finally { setTimeout(() => { resend.disabled = false; }, 60000); }
  });
  // The default Supabase email may still contain a confirmation link.
  client.auth.getSession().then(async ({ data }) => {
    if (data.session && location.hash.includes('access_token=')) {
      sessionStorage.removeItem('plc_pending_email');
      await client.auth.signOut({ scope: 'local' });
      location.replace('index.html?verified=1');
    } else if (!email) {
      tell('ابدأ من صفحة إنشاء الحساب للحصول على الكود.', 'error');
      submit.disabled = true; resend.disabled = true;
    }
  }).catch(() => tell('تعذر قراءة حالة التأكيد.', 'error'));
})();
