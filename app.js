const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
let cloudForms = [];
let saving = false;
let builderDirty=false;
let authMode='signup',editing=null,questions=[];
const defaults=[{id:1,type:'rating',title:translate('كيف تقيّم تجربتك معنا؟')},{id:2,type:'long',title:translate('ما الذي يمكننا تحسينه؟')}];
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
const backend = window.supabase?.createClient(
  'https://dwrbapmtwlcjfwqqxkcz.supabase.co',
  'sb_publishable_CZmgvz-L0qsPkrOVKYtWqA_r6Xh4y08',
);
const siteUrl = 'https://fahral.github.io/FORMA/';
let account = null;

function user() {
  if (!account) return null;
  return { name: account.user_metadata?.name || account.email.split('@')[0], email: account.email };
}

async function signOut() {
  if (!backend) return;
  const { error } = await backend.auth.signOut();
  if (error) showAuthError(error);
  else location.reload();
}

function showAuthError(error) {
  console.error(error);
  $('#authStatus').textContent = translate('تعذر تسجيل الدخول أو إنشاء الحساب.');
}
function showAuth(mode='signup'){authMode=mode;const signup=mode==='signup';$('#authTitle').textContent=signup?translate('أنشئ حسابك'):translate('مرحباً بعودتك');$('#authDesc').textContent=signup?translate('وابدأ في إنشاء نماذج أفضل اليوم'):translate('سجّل الدخول للوصول إلى نماذجك');$('#nameField').style.display=signup?'block':'none';$('#authSubmit').textContent=signup?translate('إنشاء حساب'):translate('تسجيل الدخول');$('#authSwitch').innerHTML=signup?`${translate("لديك حساب؟")} <button data-auth-mode="login">${translate("سجّل الدخول")}</button>`:`${translate("ليس لديك حساب؟")} <button data-auth-mode="signup">${translate("أنشئ حساباً")}</button>`;$('#authDialog').showModal()}
function enterApp(){const u=user();if(!u)return showAuth();$('#homeView').classList.add('hidden');$('.nav').classList.add('hidden');$('#appView').classList.remove('hidden');const first=(u.name||translate('مستخدم')).split(' ')[0];$('#userName').textContent=u.name||translate('مستخدم FORMA');$('#userEmail').textContent=u.email;$('#helloName').textContent=first;$('#avatar').textContent=first[0];renderDashboard()}
function renderDashboard(filter=''){const forms=cloudForms.filter(f=>f.title.includes(filter));const responses=forms.reduce((n,f)=>n+(f.responses||0),0);$('#dashboard').innerHTML=`<div class="stats"><div class="stat"><small>${translate("إجمالي النماذج")}</small><strong>${forms.length}</strong></div><div class="stat"><small>${translate("الردود")}</small><strong>${responses}</strong></div><div class="stat"><small>${translate("معدل الإكمال")}</small><strong>${responses?'84%':'—'}</strong></div></div><div class="forms-head"><h3>${translate("نماذجي")}</h3><button class="btn primary" data-action="newForm">${translate("＋ نموذج جديد")}</button></div>${forms.length?`<div class="forms-grid">${forms.map(f=>`<article class="form-card"><div class="form-cover"></div><h3>${escapeHtml(f.title)}</h3><p>${f.published?translate('منشور'):translate('مسودة')} · ${f.questions.length} ${translate('سؤال')} · ${f.responses||0} ${translate('رد')}</p><div class="form-actions"><button data-edit="${f.id}">${translate("تعديل")}</button><button data-preview="${f.id}">${translate("معاينة")}</button><button data-copy="${f.id}">${translate("نسخ الرابط")}</button><button class="delete-form" data-delete-form="${f.id}">${translate("حذف")}</button></div></article>`).join('')}</div>`:`<div class="empty"><i></i><h3>${translate("أنشئ أول نموذج لك")}</h3><p>${translate("ابدأ من صفحة فارغة أو استخدم أحد القوالب الجاهزة.")}</p><button class="btn primary" data-action="newForm">${translate("إنشاء نموذج")}</button></div>`}`}

$('#dashboard').addEventListener('click', async event => {
  const button = event.target.closest('button[data-delete-form]');
  if (!button) return;

  const forms = cloudForms;
  const form = forms.find(item => item.id === button.dataset.deleteForm);
  if (!form || !window.confirm(translate('هل تريد حذف «{title}» نهائيًا؟').replace('{title}', () => form.title))) return;

  const { error } = await backend.from('forma_forms').delete().eq('id', form.id);
  if (error) return reportDatabaseError(error);
  cloudForms = cloudForms.filter(item => item.id !== form.id);
  renderDashboard($('#searchForms').value);
  toast(translate('تم حذف النموذج'));
});
function openBuilder(id = null, title = null) {
  const savedForm = cloudForms.find(form => form.id === id);
  editing = id;
  builderDirty = false;
  questions = structuredClone(savedForm?.questions ?? defaults);
  $('#formTitle').value = savedForm?.title || title || translate('نموذج بلا عنوان');
  $('#welcomeTitle').value = savedForm?.welcome || translate('مرحباً بك');
  $('#welcomeDesc').value = savedForm?.desc || translate('يسعدنا أن نسمع رأيك. لن يستغرق هذا النموذج أكثر من دقيقتين.');
  renderQuestions();
  $('#builderDialog').showModal();
}

function requestFormName(suggestedTitle = '') {
  const input = $('#newFormName');
  input.value = suggestedTitle;
  input.setCustomValidity('');
  $('#newFormDialog').showModal();
  input.select();
}

$('#newFormName').addEventListener('input', event => {
  event.target.setCustomValidity('');
});

$('#newFormNameForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = $('#newFormName');
  const title = input.value.trim();
  if (!title) {
    input.setCustomValidity(translate('أدخل اسم النموذج.'));
    input.reportValidity();
    return;
  }
  $('#newFormDialog').close();
  openBuilder(null, title);
});
function renderQuestions() {
  $('#questions').innerHTML = questions.map((question, index) => `
    <div class="question">
      <button class="delete-q" data-delete-q="${question.id}">${translate("حذف")}</button>
      <small>${translate('السؤال')} ${index + 1} · ${typeName(question.type)}</small>
      <input data-q-title="${question.id}" value="${escapeHtml(question.title)}" aria-label="${translate('نص السؤال')}">
      ${question.type === 'choice' ? `<textarea aria-label="${translate('خيارات الإجابة، خيار واحد في كل سطر')}" data-q-options="${question.id}">${escapeHtml((question.options ?? defaultOptions).join('\n'))}</textarea>` : ''}
      <label class="question-required">
        <input type="checkbox" data-q-required="${question.id}" ${question.required ? 'checked' : ''}>
        ${translate('إجابة إلزامية')}
      </label>
    </div>`).join('');
}
const defaultOptions = [translate('الخيار الأول'), translate('الخيار الثاني'), translate('الخيار الثالث')];
function typeName(t){return({text:translate('إجابة قصيرة'),long:translate('إجابة طويلة'),choice:translate('اختيار متعدد'),rating:translate('تقييم'),email:translate('بريد إلكتروني'),date:translate('تاريخ')})[t]}
async function saveForm(publish = false) {
  if (saving || !account) return false;
  const existing = cloudForms.find(form => form.id === editing);
  const record = {
    id: editing ?? crypto.randomUUID(),
    title: $('#formTitle').value.trim() || translate('نموذج بلا عنوان'),
    welcome: $('#welcomeTitle').value,
    description: $('#welcomeDesc').value,
    questions: structuredClone(questions),
    published: publish || existing?.published || false,
    updated_at: new Date().toISOString(),
  };
  saving = true;
  try {
    const { error } = await backend.from('forma_forms').upsert(record);
    if (error) {
      reportDatabaseError(error);
      return false;
    }
    editing = record.id;
    builderDirty = false;
    cloudForms = [
      { ...record, desc: record.description, responses: existing?.responses ?? 0 },
      ...cloudForms.filter(form => form.id !== record.id),
    ];
    renderDashboard($('#searchForms').value);
    toast(translate(publish ? 'تم نشر النموذج وأصبح جاهزاً للمشاركة' : 'تم حفظ النموذج'));
    return true;
  } finally {
    saving = false;
  }
}

function reportDatabaseError(error) {
  console.error(error);
  toast(translate('تعذر الاتصال بقاعدة البيانات.'));
}

async function loadForms() {
  const { data, error } = await backend.from('forma_forms')
    .select('id,title,welcome,description,questions,published,forma_responses(count)')
    .eq('owner_id', account.id).order('updated_at', { ascending: false });
  if (error) return reportDatabaseError(error);
  cloudForms = data.map(form => ({
    ...form,
    desc: form.description,
    responses: form.forma_responses?.[0]?.count ?? 0,
  }));
  renderDashboard();
}

async function copyFormLink(id) {
  if (!cloudForms.find(form => form.id === id)?.published) {
    toast(translate('انشر النموذج أولاً.'));
    return;
  }
  const link = new URL(siteUrl);
  link.searchParams.set('form', id);
  await navigator.clipboard.writeText(link.href);
  toast(translate('تم نسخ رابط النموذج'));
}

let sharedForm = null;

async function openSharedForm(id) {
  const { data, error } = await backend.from('forma_forms')
    .select('id,title,welcome,description,questions')
    .eq('id', id).eq('published', true).maybeSingle();
  if (error || !data) {
    $('#homeView').textContent = translate('هذا النموذج غير متاح.');
    return;
  }
  sharedForm = { ...data, desc: data.description };
  preview();
}

function preview(id = null) {
  const saved = id && cloudForms.find(form => form.id === id);
  const form = sharedForm || saved || {
    title: $('#formTitle').value,
    welcome: $('#welcomeTitle').value,
    desc: $('#welcomeDesc').value,
    questions,
  };
  $('#livePreview').innerHTML = `
    <form class="preview-live">
      <small>FORMA · ${escapeHtml(form.title)}</small>
      <h1>${escapeHtml(form.welcome)}</h1>
      <p>${escapeHtml(form.desc)}</p>
      ${form.questions.map(question => {
        const title = escapeHtml(question.title);
        const required = question.required ? ` <span class="required-label">${translate('(إلزامي)')}</span>` : '';
        const field = fieldFor(question);
        return ['choice', 'rating'].includes(question.type)
          ? `<fieldset class="q"><legend>${title}${required}</legend>${field}</fieldset>`
          : `<div class="q"><label for="answer-${question.id}">${title}${required}</label>${field}</div>`;
      }).join('')}
      <button class="btn primary" type="submit">${translate(sharedForm ? 'إرسال الإجابات' : 'تجربة الإرسال')}</button>
      <p class="preview-status" role="status"></p>
    </form>`;
  $('#previewDialog').showModal();
}

function fieldFor(question) {
  const required = question.required ? ' required' : '';
  const name = `answer-${question.id}`;
  const attributes = `id="${name}" name="${name}"${required}`;
  if (question.type === 'long') return `<textarea ${attributes} rows="4"></textarea>`;
  if (['choice', 'rating'].includes(question.type)) {
    const options = question.type === 'rating'
      ? [translate('رائعة'), translate('جيدة'), translate('مقبولة'), translate('ضعيفة')]
      : (question.options?.some(Boolean) ? question.options.filter(Boolean) : defaultOptions);
    return `<div class="choice-list">${options.map((option, index) =>
      `<label><input type="radio" name="${name}" value="${index}"${required}> ${escapeHtml(option)}</label>`
    ).join('')}</div>`;
  }
  const type = ['email', 'date'].includes(question.type) ? question.type : 'text';
  return `<input type="${type}" ${attributes}>`;
}
function escapeHtml(s=''){return s.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){const el=$('#'+b.dataset.go);el?el.scrollIntoView():scrollTo(0,0)}if(b.dataset.action==='signup')showAuth('signup');if(b.dataset.action==='login')showAuth('login');if(b.dataset.authMode)showAuth(b.dataset.authMode);if(b.hasAttribute('data-close'))b.closest('dialog').close();if(b.dataset.action==='logout')signOut();if(b.dataset.action==='newForm')requestFormName();if(b.dataset.action==='previewForm')preview();if(b.dataset.action==='saveDraft')saveForm();if(b.dataset.action==='publishForm' && await saveForm(true))$('#builderDialog').close();if(b.dataset.action==='demo'){$('.form-preview').scrollIntoView({behavior:'smooth'})}if(b.dataset.template){if(user())requestFormName(translate(b.dataset.template));else showAuth('signup')}if(b.dataset.add){builderDirty=true;questions.push({id:Date.now(),type:b.dataset.add,title:translate('اكتب سؤالك هنا')});renderQuestions()}if(b.dataset.deleteQ){builderDirty=true;questions=questions.filter(q=>String(q.id)!==b.dataset.deleteQ);renderQuestions()}if(b.dataset.edit)openBuilder(b.dataset.edit);if(b.dataset.preview)preview(b.dataset.preview);if(b.dataset.copy)copyFormLink(b.dataset.copy).catch(reportDatabaseError);if(b.dataset.tab){$$('.side-links button').forEach(x=>x.classList.toggle('active',x===b));if(b.dataset.tab==='forms')renderDashboard();if(b.dataset.tab==='responses')showResponses().catch(reportDatabaseError);if(b.dataset.tab==='templatesApp')$('#dashboard').innerHTML=`<h2>${translate("القوالب")}</h2><div class="template-page">`+[translate('رضا العملاء'),translate('تسجيل فعالية'),translate('طلب توظيف'),translate('استبيان موظفين'),translate('طلب خدمة'),translate('اختبار معرفي')].map(x=>`<button class="form-card" data-template="${escapeHtml(x)}"><div class="form-cover"></div><h3>${escapeHtml(x)}</h3><p>${translate("استخدم هذا القالب وخصصه كما تريد")}</p></button>`).join('')+'</div>'}});

async function showResponses() {
  const dashboard = $('#dashboard');
  dashboard.innerHTML = `<h2>${translate('الردود')}</h2><div class="response-list" aria-busy="true"></div>`;
  const list = $('.response-list', dashboard);
  const { data, error } = await backend.from('forma_responses')
    .select('answers,submitted_at,forma_forms(title,questions)')
    .order('submitted_at', { ascending: false });
  if (list.isConnected) list.removeAttribute('aria-busy');
  if (error) return reportDatabaseError(error);
  list.innerHTML = data.length ? data.map(response => {
    const form = response.forma_forms;
    const answers = form.questions.flatMap(question => {
      const value = response.answers[question.id];
      if (value === undefined || value === '') return [];
      const options = question.type === 'rating'
        ? ['رائعة', 'جيدة', 'مقبولة', 'ضعيفة'].map(translate)
        : question.options?.filter(Boolean) ?? defaultOptions;
      const label = ['choice', 'rating'].includes(question.type) ? options[value] ?? value : value;
      return `<dt>${escapeHtml(question.title)}</dt><dd>${escapeHtml(String(label))}</dd>`;
    }).join('');
    return `<article><h3>${escapeHtml(form.title)}</h3><time>${new Date(response.submitted_at).toLocaleString(locale)}</time><dl>${answers}</dl></article>`;
  }).join('') : `<h3>${translate('لا توجد ردود جديدة بعد')}</h3>`;
}
$('#authForm').addEventListener('submit', async event => {
  event.preventDefault();
  const status = $('#authStatus');
  const submit = $('#authSubmit');
  status.textContent = '';
  if (!backend) return showAuthError(new Error('Supabase client unavailable'));
  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;
  const name = $('#authName').value.trim() || email.split('@')[0];
  submit.disabled = true;
  try {
    const { data, error } = authMode === 'signup'
      ? await backend.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: siteUrl } })
      : await backend.auth.signInWithPassword({ email, password });
    if (error) return showAuthError(error);
    event.target.reset();
    if (!data.session) {
      status.textContent = translate('افتح بريدك لتأكيد الحساب.');
      return;
    }
    account = data.session.user;
    $('#authDialog').close();
    enterApp();
    await loadForms();
  } catch (error) {
    showAuthError(error);
  } finally {
    submit.disabled = false;
  }
});
$('#builderDialog').addEventListener('input', event => {
  builderDirty = true;
  const { qTitle, qOptions, qRequired } = event.target.dataset;
  const question = questions.find(item => String(item.id) === (qTitle ?? qOptions ?? qRequired));
  if (!question) return;
  if (qTitle) question.title = event.target.value;
  if (qOptions) question.options = event.target.value.split('\n').map(option => option.trim());
  if (qRequired) question.required = event.target.checked;
});
$('#livePreview').addEventListener('submit', async event => {
  event.preventDefault();
  if (sharedForm) {
    const button = $('button[type="submit"]', event.target);
    if (button.disabled) return;
    button.disabled = true;
    const answers = Object.fromEntries([...new FormData(event.target)].map(([name, value]) => [name.slice(7), value]));
    const { error } = await backend.rpc('forma_submit_response', {
      form_uuid: sharedForm.id, submitted_answers: answers,
    });
    if (error) {
      button.disabled = false;
      return reportDatabaseError(error);
    }
    $('.preview-status', event.target).textContent = translate('تم إرسال إجابتك.');
    return;
  }
  $('.preview-status', event.target).textContent = translate('نجح التحقق من الإجابات في المعاينة.');
});
$('#searchForms').addEventListener('input', event => renderDashboard(event.target.value));
$('#builderDialog').addEventListener('close',()=>{if(builderDirty){saveForm();builderDirty=false}});
const sharedId = new URL(location.href).searchParams.get('form');
if (sharedId) {
  if (backend) openSharedForm(sharedId).catch(reportDatabaseError);
} else backend?.auth.getSession().then(async ({ data, error }) => {
  if (error) return showAuthError(error);
  account = data.session?.user ?? null;
  if (account) {
    enterApp();
    await loadForms();
  }
}).catch(showAuthError);
