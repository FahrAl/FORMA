const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
let cloudForms = [];
let saving = false;
let builderDirty=false;
let authMode='signup',editing=null,questions=[];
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
  const status = $('#authStatus');
  status.dataset.state = 'error';
  status.textContent = translate('تعذر تسجيل الدخول أو إنشاء الحساب.');
}
function showAuth(mode='signup'){authMode=mode;const signup=mode==='signup';$('#authTitle').textContent=signup?translate('أنشئ حسابك'):translate('مرحباً بعودتك');$('#authDesc').textContent=signup?translate('وابدأ في إنشاء نماذج أفضل اليوم'):translate('سجّل الدخول للوصول إلى نماذجك');$('#nameField').style.display=signup?'block':'none';$('#authSubmit').textContent=signup?translate('إنشاء حساب'):translate('تسجيل الدخول');$('#authSwitch').innerHTML=signup?`${translate("لديك حساب؟")} <button data-auth-mode="login">${translate("سجّل الدخول")}</button>`:`${translate("ليس لديك حساب؟")} <button data-auth-mode="signup">${translate("أنشئ حساباً")}</button>`;$('#authDialog').showModal()}
function enterApp(){const u=user();if(!u)return showAuth();$('#homeView').classList.add('hidden');$('.nav').classList.add('hidden');$('#appView').classList.remove('hidden');const first=(u.name||translate('مستخدم')).split(' ')[0];$('#userName').textContent=u.name||translate('مستخدم FORMA');$('#userEmail').textContent=u.email;$('#helloName').textContent=first;$('#avatar').textContent=first[0];renderDashboard()}
function renderDashboard(filter=''){const forms=cloudForms.filter(f=>f.title.includes(filter));const responses=forms.reduce((n,f)=>n+(f.responses||0),0);$('#dashboard').innerHTML=`<div class="stats"><div class="stat"><small>${translate("إجمالي النماذج")}</small><strong>${forms.length}</strong></div><div class="stat"><small>${translate("الردود")}</small><strong>${responses}</strong></div><div class="stat"><small>${translate("معدل الإكمال")}</small><strong>${responses?'84%':'—'}</strong></div></div><div class="forms-head"><h3>${translate("نماذجي")}</h3><button class="btn primary" data-action="newForm">${translate("＋ نموذج جديد")}</button></div>${forms.length?`<div class="forms-grid">${forms.map(f=>`<article class="form-card"><div class="form-cover"></div><h3>${escapeHtml(f.title)}</h3><p>${f.published?translate('منشور'):translate('مسودة')} · ${f.questions.length} ${translate('سؤال')} · ${f.responses||0} ${translate('رد')}</p><div class="form-actions"><button data-edit="${f.id}">${translate("تعديل")}</button><button data-preview="${f.id}">${translate("معاينة")}</button><button data-copy="${f.id}">${translate("نسخ الرابط")}</button><button class="delete-form" data-delete-form="${f.id}">${translate("حذف")}</button></div></article>`).join('')}</div>`:`<div class="empty"><i></i><h3>${translate("أنشئ أول نموذج لك")}</h3><p>${translate("ابدأ من صفحة فارغة أو استخدم أحد القوالب الجاهزة.")}</p><button class="btn primary" data-action="newForm">${translate("إنشاء نموذج")}</button></div>`}`}

const deleteDialog = $('#deleteFormDialog');
const deleteConfirm = $('#deleteFormConfirm');
let pendingDeletion = null;

$('#dashboard').addEventListener('click', event => {
  const button = event.target.closest('button[data-delete-form]');
  if (!button) return;
  pendingDeletion = cloudForms.find(form => form.id === button.dataset.deleteForm);
  if (!pendingDeletion) return;
  $('#deleteFormMessage').textContent = translate('هل تريد حذف «{title}» نهائيًا؟')
    .replace('{title}', () => pendingDeletion.title);
  $('#deleteFormError').textContent = '';
  deleteDialog.showModal();
});

deleteDialog.addEventListener('cancel', event => {
  if (deleteConfirm.disabled) event.preventDefault();
});

$('#deleteFormPrompt').addEventListener('submit', async event => {
  event.preventDefault();
  if (!pendingDeletion || deleteConfirm.disabled) return;
  const { id } = pendingDeletion;
  const cancel = $('#deleteFormCancel');
  deleteConfirm.disabled = cancel.disabled = true;
  $('#deleteFormError').textContent = '';
  try {
    const { error } = await backend.from('forma_forms').delete().eq('id', id);
    if (error) throw error;
    cloudForms = cloudForms.filter(form => form.id !== id);
    pendingDeletion = null;
    deleteDialog.close();
    renderDashboard($('#searchForms').value);
    $('#dashboard [data-action="newForm"]').focus();
    toast(translate('تم حذف النموذج'));
  } catch (error) {
    console.error(error);
    $('#deleteFormError').textContent = translate('تعذر حذف النموذج.');
  } finally {
    deleteConfirm.disabled = cancel.disabled = false;
  }
});
const formTemplates = {
  "رضا العملاء": [
    ["rating",true,["كيف تقيّم تجربتك معنا؟","How would you rate your experience?","¿Cómo calificas tu experiencia?","Wie bewertest du deine Erfahrung?","Deneyimini nasıl değerlendirirsin?"]],
    ["choice",true,["هل ستوصي بخدمتنا؟","Would you recommend our service?","¿Recomendarías nuestro servicio?","Würdest du unseren Service empfehlen?","Hizmetimizi önerir misin?"],"yes"],
    ["long",false,["ما الذي يمكننا تحسينه؟","What could we improve?","¿Qué podríamos mejorar?","Was können wir verbessern?","Neyi iyileştirebiliriz?"]],
  ],
  "تسجيل فعالية": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["choice",true,["كيف ستحضر الفعالية؟","How will you attend?","¿Cómo asistirás?","Wie nimmst du teil?","Nasıl katılacaksın?"],"attendance"],
    ["long",false,["هل لديك احتياجات تتعلق بإتاحة الوصول؟","Do you have any accessibility needs?","¿Tienes alguna necesidad de accesibilidad?","Hast du Anforderungen an die Barrierefreiheit?","Erişilebilirlik ihtiyacın var mı?"]],
  ],
  "طلب توظيف": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["text",true,["ما الوظيفة التي تتقدم لها؟","Which role are you applying for?","¿A qué puesto te postulas?","Für welche Stelle bewirbst du dich?","Hangi pozisyona başvuruyorsun?"]],
    ["long",true,["لخّص خبرتك ذات الصلة بالوظيفة.","Summarize your relevant experience.","Resume tu experiencia relevante.","Fasse deine relevante Erfahrung zusammen.","İlgili deneyimini özetle."]],
    ["text",false,["رابط السيرة الذاتية أو ملف الأعمال","Link to your résumé or portfolio","Enlace a tu CV o portafolio","Link zu Lebenslauf oder Portfolio","Özgeçmiş veya portföy bağlantısı"]],
  ],
  "استبيان موظفين": [
    ["rating",true,["كيف تقيّم بيئة العمل؟","How would you rate your work environment?","¿Cómo calificas tu entorno de trabajo?","Wie bewertest du dein Arbeitsumfeld?","Çalışma ortamını nasıl değerlendirirsin?"]],
    ["choice",true,["هل تتوفر لك الموارد اللازمة لعملك؟","Do you have the resources you need?","¿Tienes los recursos que necesitas?","Hast du die nötigen Arbeitsmittel?","İhtiyacın olan kaynaklara sahip misin?"],"yes"],
    ["long",false,"ما الذي يمكننا تحسينه؟"],
  ],
  "طلب خدمة": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["text",true,["ما الخدمة التي تحتاجها؟","What service do you need?","¿Qué servicio necesitas?","Welche Leistung benötigst du?","Hangi hizmete ihtiyacın var?"]],
    ["long",true,["اذكر تفاصيل الطلب.","Describe your request.","Describe tu solicitud.","Beschreibe deine Anfrage.","Talebini açıkla."]],
    ["date",false,["ما التاريخ المفضل لتنفيذ الخدمة؟","What date works best for you?","¿Qué fecha te viene mejor?","Welches Datum passt dir am besten?","Hangi tarih senin için uygun?"]],
  ],
  "اختبار معرفي": [
    ["choice",true,["أي كوكب يُعرف بالكوكب الأحمر؟","Which planet is known as the Red Planet?","¿Qué planeta se conoce como el planeta rojo?","Welcher Planet ist als Roter Planet bekannt?","Hangi gezegen Kızıl Gezegen olarak bilinir?"],["المريخ|Mars|Marte|Mars|Mars","الزهرة|Venus|Venus|Venus|Venüs","عطارد|Mercury|Mercurio|Merkur|Merkür"]],
    ["choice",true,["كم ضلعًا للمثلث؟","How many sides does a triangle have?","¿Cuántos lados tiene un triángulo?","Wie viele Seiten hat ein Dreieck?","Bir üçgenin kaç kenarı vardır?"],["2","3","4"]],
    ["choice",true,["ما أكبر محيط على الأرض؟","What is the largest ocean on Earth?","¿Cuál es el océano más grande de la Tierra?","Was ist der größte Ozean der Erde?","Dünya’nın en büyük okyanusu hangisidir?"],["الأطلسي|Atlantic|Atlántico|Atlantik|Atlas","الهادئ|Pacific|Pacífico|Pazifik|Pasifik","الهندي|Indian|Índico|Indischer Ozean|Hint"]],
  ],
};

const templateOptions = {
  yes: ['نعم|Yes|Sí|Ja|Evet', 'إلى حد ما|Somewhat|En parte|Teilweise|Kısmen', 'لا|No|No|Nein|Hayır'],
  attendance: ['حضوريًا|In person|Presencial|Vor Ort|Yüz yüze', 'عن بُعد|Online|En línea|Online|Çevrimiçi'],
};
let selectedTemplate = null;

function templateQuestions(key) {
  if (!Object.hasOwn(formTemplates, key)) return [];
  const languageIndex = localeNames.indexOf(locale);
  return formTemplates[key].map(([type, required, title, options], index) => ({
    id: index + 1,
    type,
    required,
    title: Array.isArray(title) ? title[languageIndex] : translate(title),
    ...(options ? {
      options: (Array.isArray(options) ? options : templateOptions[options]).map(option => {
        const labels = option.split('|');
        return labels[languageIndex] ?? labels[0];
      }),
    } : {}),
  }));
}

function showTemplates() {
  $('#dashboard').innerHTML = `<h2>${translate('القوالب')}</h2><div class="template-page">
    ${Object.keys(formTemplates).map(key => `
      <button class="form-card" data-template="${escapeHtml(key)}">
        <h3>${translate(key)}</h3>
        <p>${translate('استخدم هذا القالب وخصصه كما تريد')}</p>
      </button>`).join('')}
  </div>`;
}

function openBuilder(id = null, title = null, template = null) {
  const savedForm = cloudForms.find(form => form.id === id);
  editing = id;
  builderDirty = false;
  questions = savedForm ? structuredClone(savedForm.questions ?? []) : templateQuestions(template);
  $('#formTitle').value = savedForm?.title || title || translate('نموذج بلا عنوان');
  $('#welcomeTitle').value = savedForm?.welcome ?? '';
  $('#welcomeDesc').value = savedForm?.desc ?? '';
  renderQuestions();
  $('#builderDialog').showModal();
}

function requestFormName(suggestedTitle = '', template = null) {
  selectedTemplate = template;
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
  openBuilder(null, title, selectedTemplate);
  selectedTemplate = null;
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
    showSharedFormUnavailable();
    return;
  }
  sharedForm = { ...data, desc: data.description };
  preview();
}

function showSharedFormUnavailable() {
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  message.textContent = translate('هذا النموذج غير متاح.');
  $('#sharedFormContent').replaceChildren(message);
}

function preview(id = null) {
  const saved = id && cloudForms.find(form => form.id === id);
  const form = sharedForm || saved || {
    title: $('#formTitle').value,
    welcome: $('#welcomeTitle').value,
    desc: $('#welcomeDesc').value,
    questions,
  };
  const container = sharedForm ? $('#sharedFormContent') : $('#livePreview');
  container.innerHTML = `
    <form class="preview-live ${sharedForm ? 'shared-survey' : ''}" aria-labelledby="surveyTitle">
      <header class="survey-heading">
        <span class="survey-brand" dir="ltr">FORMA</span>
        <h1 id="surveyTitle" dir="auto">${escapeHtml(form.title)}</h1>
        ${form.welcome && form.welcome.trim() !== form.title.trim() ? `<h2 dir="auto">${escapeHtml(form.welcome)}</h2>` : ''}
        ${form.desc ? `<p dir="auto">${escapeHtml(form.desc)}</p>` : ''}
      </header>
      <div class="survey-questions">
      ${form.questions.map(question => {
        const title = escapeHtml(question.title);
        const required = question.required ? ` <span class="required-label">${translate('(إلزامي)')}</span>` : '';
        const field = fieldFor(question);
        return ['choice', 'rating'].includes(question.type)
          ? `<fieldset class="q"><legend>${title}${required}</legend>${field}</fieldset>`
          : `<div class="q"><label for="answer-${question.id}">${title}${required}</label>${field}</div>`;
      }).join('')}
      </div>
      <div class="survey-actions">
        <button class="btn primary" type="submit">${translate(sharedForm ? 'إرسال الإجابات' : 'تجربة الإرسال')}</button>
        <p class="preview-status" role="status"></p>
      </div>
    </form>`;
  if (sharedForm) document.title = `${form.title} | FORMA`;
  else $('#previewDialog').showModal();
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
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){const el=$('#'+b.dataset.go);el?el.scrollIntoView():scrollTo(0,0)}if(b.dataset.action==='signup')showAuth('signup');if(b.dataset.action==='login')showAuth('login');if(b.dataset.authMode)showAuth(b.dataset.authMode);if(b.hasAttribute('data-close'))b.closest('dialog').close();if(b.dataset.action==='logout')signOut();if(b.dataset.action==='newForm')requestFormName();if(b.dataset.action==='previewForm')preview();if(b.dataset.action==='saveDraft')saveForm();if(b.dataset.action==='publishForm' && await saveForm(true))$('#builderDialog').close();if(b.dataset.action==='demo'){$('.form-preview').scrollIntoView({behavior:'smooth'})}if(b.dataset.template){if(user())requestFormName(translate(b.dataset.template), b.dataset.template);else showAuth('signup')}if(b.dataset.add){builderDirty=true;questions.push({id:Date.now(),type:b.dataset.add,title:translate('اكتب سؤالك هنا')});renderQuestions()}if(b.dataset.deleteQ){builderDirty=true;questions=questions.filter(q=>String(q.id)!==b.dataset.deleteQ);renderQuestions()}if(b.dataset.edit)openBuilder(b.dataset.edit);if(b.dataset.preview)preview(b.dataset.preview);if(b.dataset.copy)copyFormLink(b.dataset.copy).catch(reportDatabaseError);if(b.dataset.tab){$$('.side-links button').forEach(x=>x.classList.toggle('active',x===b));$('.search').classList.toggle('hidden',b.dataset.tab!=='forms');if(b.dataset.tab==='forms')renderDashboard($('#searchForms').value);if(b.dataset.tab==='settings')showSettings();if(b.dataset.tab==='responses')showResponses().catch(reportDatabaseError);if(b.dataset.tab==='templatesApp')showTemplates();}});

const subscriptionPlans = [
  { name: 'بداية', price: 0, features: ['إنشاء النماذج ومشاركتها', 'أسئلة اختيارية وإلزامية', 'عرض الردود الفردية'] },
  { name: 'نمو', price: 19, features: ['كل مزايا بداية', 'تصدير الردود إلى CSV', 'تخصيص ألوان النموذج وشعاره'] },
  { name: 'فريق', price: 39, features: ['كل مزايا نمو', 'التعاون مع 3 أعضاء', 'توجيه المشارك حسب إجاباته'] },
];

function renderPlans(inSettings = false) {
  const priceFormat = new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'SAR', maximumFractionDigits: 0,
  });
  return `<div class="plans-grid">${subscriptionPlans.map(plan => `
    <article class="plan-card">
      <h3>${translate(plan.name)}</h3>
      <p class="plan-price"><strong>${priceFormat.format(plan.price)}</strong> <span>${translate('شهريًا')}</span></p>
      <ul>${plan.features.map(feature => `<li>${translate(feature)}</li>`).join('')}</ul>
      ${plan.price
        ? `<p class="plan-status">${translate('مقترحة · غير متاحة للاشتراك حاليًا')}</p>`
        : inSettings
          ? `<p class="plan-status">${translate('خطتك الحالية')}</p>`
          : `<button class="btn primary" data-action="signup">${translate('ابدأ مجاناً')}</button>`}
    </article>`).join('')}</div>`;
}

const pricingSection = $('#pricing');
if (pricingSection) {
  const pricingContent = $('#landingPlans') || pricingSection;
  pricingContent.innerHTML = renderPlans();
}

function showSettings() {
  const profile = user();
  if (!profile) return;

  $('#dashboard').innerHTML = `
    <h2>${translate('الإعدادات')}</h2>
    <div class="settings-grid">
      <section class="settings-card">
        <h3>${translate('معلومات الحساب')}</h3>
        <dl>
          <dt>${translate('الاسم الكامل')}</dt>
          <dd dir="auto">${escapeHtml(profile.name)}</dd>
          <dt>${translate('البريد الإلكتروني')}</dt>
          <dd><bdi>${escapeHtml(profile.email)}</bdi></dd>
          <dt>${translate('حالة البريد الإلكتروني')}</dt>
          <dd>${translate(account.email_confirmed_at ? 'تم التحقق' : 'بانتظار التحقق')}</dd>
        </dl>
      </section>
      <section class="settings-card">
        <h3>${translate('الاشتراك')}</h3>
        <dl>
          <dt>${translate('الخطة الحالية')}</dt>
          <dd>${translate('بداية')}</dd>
        </dl>
        <p>${translate('الاشتراكات المدفوعة غير متاحة حاليًا.')}</p>
      </section>
    </div>
    <section class="settings-plans">
      <h3>${translate('خطط FORMA')}</h3>
      ${renderPlans(true)}
    </section>`;
}

async function showResponses() {
  const dashboard = $('#dashboard');
  dashboard.innerHTML = `<h2>${translate('الردود')}</h2><div class="response-list" aria-busy="true"></div>`;
  const list = $('.response-list', dashboard);
  const { data, error } = await backend.from('forma_responses')
    .select('*,forma_forms(title,welcome,description,questions)')
    .order('submitted_at', { ascending: false });
  if (list.isConnected) list.removeAttribute('aria-busy');
  if (error) return reportDatabaseError(error);
  list.innerHTML = data.length ? data.map(response => {
    const form = response.form_snapshot ?? response.forma_forms;
    const answers = response.answers ?? {};
    const rows = (form?.questions ?? []).map(question => {
      const answer = answers[question.id];
      const label = responseAnswerLabel(question, answer);
      return `<div class="response-answer">
        <dt>${escapeHtml(question.title)}</dt>
        <dd>${escapeHtml(label)}</dd>
      </div>`;
    });
    const knownIds = new Set((form?.questions ?? []).map(question => String(question.id)));
    for (const [id, answer] of Object.entries(answers)) {
      if (knownIds.has(id) || answer === '' || answer == null) continue;
      rows.push(`<div class="response-answer"><dt>${translate('سؤال لم يعد موجودًا')}</dt><dd>${escapeHtml(String(answer))}</dd></div>`);
    }
    return `<details class="response-details">
      <summary>
        <strong>${escapeHtml(form?.title ?? translate('نموذج بلا عنوان'))}</strong>
        <time datetime="${escapeHtml(response.submitted_at)}">${new Date(response.submitted_at).toLocaleString(locale)}</time>
      </summary>
      <div class="response-body">
        ${form?.welcome ? `<h3>${escapeHtml(form.welcome)}</h3>` : ''}
        ${form?.description ? `<p>${escapeHtml(form.description)}</p>` : ''}
        ${response.form_snapshot ? '' : `<p class="response-note">${translate('هذا الرد سابق لحفظ نسخة الاستبيان، وقد تظهر الأسئلة بصيغتها الحالية.')}</p>`}
        ${rows.length ? `<dl>${rows.join('')}</dl>` : `<p>${translate('لا توجد إجابات في هذا الرد.')}</p>`}
      </div>
    </details>`;
  }).join('') : `<h3>${translate('لا توجد ردود جديدة بعد')}</h3>`;
}

function responseAnswerLabel(question, value) {
  if (value == null || value === '') return translate('لم يُجب');
  if (question.type === 'rating') {
    const ratings = ['رائعة', 'جيدة', 'مقبولة', 'ضعيفة'];
    return ratings[value] ? translate(ratings[value]) : String(value);
  }
  if (question.type === 'choice') {
    const choices = question.options?.filter(Boolean);
    return (choices?.length ? choices : defaultOptions)[value] ?? String(value);
  }
  return String(value);
}
$('#authForm').addEventListener('submit', async event => {
  event.preventDefault();
  const status = $('#authStatus');
  const submit = $('#authSubmit');
  if (submit.disabled) return;
  delete status.dataset.state;
  status.textContent = '';
  if (!backend) return showAuthError(new Error('Supabase client unavailable'));
  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;
  const name = $('#authName').value.trim() || email.split('@')[0];
  const signingUp = authMode === 'signup';
  submit.disabled = true;
  try {
    const { data, error } = signingUp
      ? await backend.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: siteUrl } })
      : await backend.auth.signInWithPassword({ email, password });
    const duplicate = signingUp && (
      ['user_already_exists', 'email_exists'].includes(error?.code)
      || (!error && !data.session && Array.isArray(data.user?.identities) && data.user.identities.length === 0)
    );
    if (duplicate) {
      if ($('#authDialog').open) {
        showAuth('login');
        status.dataset.state = 'error';
        status.textContent = translate('هذا البريد مرتبط بحساب موجود. سجّل الدخول للمتابعة.');
        status.tabIndex = -1;
        status.focus();
      }
      return;
    }
    if (error) return showAuthError(error);
    if (!data.session) {
      status.dataset.state = 'success';
      status.textContent = translate('تحقق من بريدك ({email}). افتح رابط التأكيد لإكمال إنشاء حسابك، ثم سجّل الدخول.')
        .replace('{email}', () => email);
      status.tabIndex = -1;
      status.focus();
      return;
    }
    account = data.session.user;
    event.target.reset();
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
async function submitPreview(event) {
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
    const confirmation = document.createElement('section');
    confirmation.className = 'submission-confirmation';
    const check = document.createElement('span');
    check.className = 'submission-check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';
    const title = document.createElement('h1');
    title.textContent = translate('تم إرسال إجابتك.');
    title.tabIndex = -1;
    const thanks = document.createElement('p');
    thanks.textContent = translate('شكرًا لك على المشاركة.');
    confirmation.append(check, title, thanks);
    $('#sharedFormContent').replaceChildren(confirmation);
    title.focus();
    return;
  }
  $('.preview-status', event.target).textContent = translate('نجح التحقق من الإجابات في المعاينة.');
}
$('#livePreview').addEventListener('submit', submitPreview);
$('#sharedFormContent').addEventListener('submit', submitPreview);
$('#searchForms').addEventListener('input', event => renderDashboard(event.target.value));
$('#builderDialog').addEventListener('close',()=>{if(builderDirty){saveForm();builderDirty=false}});
const sharedId = new URL(location.href).searchParams.get('form');
if (sharedId !== null) {
  if (backend && sharedId) openSharedForm(sharedId).catch(showSharedFormUnavailable);
  else showSharedFormUnavailable();
} else backend?.auth.getSession().then(async ({ data, error }) => {
  if (error) return showAuthError(error);
  account = data.session?.user ?? null;
  if (account) {
    enterApp();
    await loadForms();
  }
}).catch(showAuthError);
