const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};
let builderDirty=false;
let authMode='signup',editing=null,questions=[];
const defaults=[{id:1,type:'rating',title:'كيف تقيّم تجربتك معنا؟'},{id:2,type:'long',title:'ما الذي يمكننا تحسينه؟'}];
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function user(){return store.get('forma_user',null)}
function showAuth(mode='signup'){authMode=mode;const signup=mode==='signup';$('#authTitle').textContent=signup?'أنشئ حسابك':'مرحباً بعودتك';$('#authDesc').textContent=signup?'وابدأ في إنشاء نماذج أفضل اليوم':'سجّل الدخول للوصول إلى نماذجك';$('#nameField').style.display=signup?'block':'none';$('#authSubmit').textContent=signup?'إنشاء حساب':'تسجيل الدخول';$('#authSwitch').innerHTML=signup?'لديك حساب؟ <button data-auth-mode="login">سجّل الدخول</button>':'ليس لديك حساب؟ <button data-auth-mode="signup">أنشئ حساباً</button>';$('#authDialog').showModal()}
function enterApp(){const u=user();if(!u)return showAuth();$('#homeView').classList.add('hidden');$('.nav').classList.add('hidden');$('#appView').classList.remove('hidden');const first=(u.name||'مستخدم').split(' ')[0];$('#userName').textContent=u.name||'مستخدم FORMA';$('#userEmail').textContent=u.email;$('#helloName').textContent=first;$('#avatar').textContent=first[0];renderDashboard()}
function renderDashboard(filter=''){const forms=store.get('forma_forms',[]).filter(f=>f.title.includes(filter));const responses=forms.reduce((n,f)=>n+(f.responses||0),0);$('#dashboard').innerHTML=`<div class="stats"><div class="stat"><small>إجمالي النماذج</small><strong>${forms.length}</strong></div><div class="stat"><small>الردود</small><strong>${responses}</strong></div><div class="stat"><small>معدل الإكمال</small><strong>${responses?'84%':'—'}</strong></div></div><div class="forms-head"><h3>نماذجي</h3><button class="btn primary" data-action="newForm">＋ نموذج جديد</button></div>${forms.length?`<div class="forms-grid">${forms.map(f=>`<article class="form-card"><div class="form-cover"></div><h3>${escapeHtml(f.title)}</h3><p>${f.published?'منشور':'مسودة'} · ${f.questions.length} سؤال · ${f.responses||0} رد</p><div class="form-actions"><button data-edit="${f.id}">تعديل</button><button data-preview="${f.id}">معاينة</button><button data-copy="${f.id}">نسخ الرابط</button><button class="delete-form" data-delete-form="${f.id}">حذف</button></div></article>`).join('')}</div>`:`<div class="empty"><i></i><h3>أنشئ أول نموذج لك</h3><p>ابدأ من صفحة فارغة أو استخدم أحد القوالب الجاهزة.</p><button class="btn primary" data-action="newForm">إنشاء نموذج</button></div>`}`}

$('#dashboard').addEventListener('click', event => {
  const button = event.target.closest('button[data-delete-form]');
  if (!button) return;

  const forms = store.get('forma_forms', []);
  const form = forms.find(item => item.id === button.dataset.deleteForm);
  if (!form || !window.confirm(`هل تريد حذف «${form.title}» نهائيًا؟`)) return;

  store.set('forma_forms', forms.filter(item => item.id !== form.id));
  renderDashboard($('#searchForms').value);
  toast('تم حذف النموذج');
});
function openBuilder(id = null, title = null) {
  const savedForm = store.get('forma_forms', []).find(form => form.id === id);
  editing = id;
  builderDirty = false;
  questions = structuredClone(savedForm?.questions ?? defaults);
  $('#formTitle').value = savedForm?.title || title || 'نموذج بلا عنوان';
  $('#welcomeTitle').value = savedForm?.welcome || 'مرحباً بك';
  $('#welcomeDesc').value = savedForm?.desc || 'يسعدنا أن نسمع رأيك. لن يستغرق هذا النموذج أكثر من دقيقتين.';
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
    input.setCustomValidity('أدخل اسم النموذج.');
    input.reportValidity();
    return;
  }
  $('#newFormDialog').close();
  openBuilder(null, title);
});
function renderQuestions() {
  $('#questions').innerHTML = questions.map((question, index) => `
    <div class="question">
      <button class="delete-q" data-delete-q="${question.id}">حذف</button>
      <small>السؤال ${index + 1} · ${typeName(question.type)}</small>
      <input data-q-title="${question.id}" value="${escapeHtml(question.title)}" aria-label="نص السؤال">
      ${question.type === 'choice' ? `<textarea aria-label="خيارات الإجابة، خيار واحد في كل سطر" data-q-options="${question.id}">${escapeHtml((question.options ?? defaultOptions).join('\n'))}</textarea>` : ''}
      <label class="question-required">
        <input type="checkbox" data-q-required="${question.id}" ${question.required ? 'checked' : ''}>
        إجابة إلزامية
      </label>
    </div>`).join('');
}
const defaultOptions = ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'];
function typeName(t){return({text:'إجابة قصيرة',long:'إجابة طويلة',choice:'اختيار متعدد',rating:'تقييم',email:'بريد إلكتروني',date:'تاريخ'})[t]}
function saveForm(publish){const forms=store.get('forma_forms',[]);const data={id:editing||Date.now().toString(),title:$('#formTitle').value.trim()||'نموذج بلا عنوان',welcome:$('#welcomeTitle').value,desc:$('#welcomeDesc').value,questions,published:publish ?? forms.find(form=>form.id===editing)?.published ?? false,responses:0,updated:new Date().toISOString()};const i=forms.findIndex(x=>x.id===editing);if(i>-1)data.responses=forms[i].responses||0,forms[i]=data;else forms.unshift(data);editing=data.id;builderDirty=false;store.set('forma_forms',forms);renderDashboard();toast(publish?'تم نشر النموذج وأصبح جاهزاً للمشاركة':'تم حفظ النموذج')}
function preview(id = null) {
  const saved = id && store.get('forma_forms', []).find(form => form.id === id);
  const form = saved || {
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
        const required = question.required ? ' <span class="required-label">(إلزامي)</span>' : '';
        const field = fieldFor(question);
        return ['choice', 'rating'].includes(question.type)
          ? `<fieldset class="q"><legend>${title}${required}</legend>${field}</fieldset>`
          : `<div class="q"><label for="answer-${question.id}">${title}${required}</label>${field}</div>`;
      }).join('')}
      <button class="btn primary" type="submit">تجربة الإرسال</button>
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
      ? ['رائعة', 'جيدة', 'مقبولة', 'ضعيفة']
      : (question.options?.some(Boolean) ? question.options.filter(Boolean) : defaultOptions);
    return `<div class="choice-list">${options.map((option, index) =>
      `<label><input type="radio" name="${name}" value="${index}"${required}> ${escapeHtml(option)}</label>`
    ).join('')}</div>`;
  }
  const type = ['email', 'date'].includes(question.type) ? question.type : 'text';
  return `<input type="${type}" ${attributes}>`;
}
function escapeHtml(s=''){return s.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){const el=$('#'+b.dataset.go);el?el.scrollIntoView():scrollTo(0,0)}if(b.dataset.action==='signup')showAuth('signup');if(b.dataset.action==='login')showAuth('login');if(b.dataset.authMode)showAuth(b.dataset.authMode);if(b.hasAttribute('data-close'))b.closest('dialog').close();if(b.dataset.action==='google'){store.set('forma_user',{name:'مستخدم Google',email:'user@gmail.com'});$('#authDialog').close();enterApp();toast('تم تسجيل الدخول بنجاح')}if(b.dataset.action==='logout'){localStorage.removeItem('forma_user');location.reload()}if(b.dataset.action==='newForm')requestFormName();if(b.dataset.action==='previewForm')preview();if(b.dataset.action==='saveDraft')saveForm();if(b.dataset.action==='publishForm'){saveForm(true);$('#builderDialog').close()}if(b.dataset.action==='demo'){$('.form-preview').scrollIntoView({behavior:'smooth'})}if(b.dataset.template){if(user())requestFormName(b.dataset.template);else showAuth('signup')}if(b.dataset.add){builderDirty=true;questions.push({id:Date.now(),type:b.dataset.add,title:'اكتب سؤالك هنا'});renderQuestions()}if(b.dataset.deleteQ){builderDirty=true;questions=questions.filter(q=>String(q.id)!==b.dataset.deleteQ);renderQuestions()}if(b.dataset.edit)openBuilder(b.dataset.edit);if(b.dataset.preview)preview(b.dataset.preview);if(b.dataset.copy){navigator.clipboard?.writeText(location.origin+'/f/'+b.dataset.copy);toast('تم نسخ رابط النموذج')}if(b.dataset.tab){$$('.side-links button').forEach(x=>x.classList.toggle('active',x===b));if(b.dataset.tab==='forms')renderDashboard();if(b.dataset.tab==='responses')$('#dashboard').innerHTML='<h2>الردود</h2><div class="response-list"><h3>لا توجد ردود جديدة بعد</h3><p>عند مشاركة نماذجك، ستظهر الإجابات والتحليلات هنا لحظة بلحظة.</p></div>';if(b.dataset.tab==='templatesApp')$('#dashboard').innerHTML='<h2>القوالب</h2><div class="template-page">'+['رضا العملاء','تسجيل فعالية','طلب توظيف','استبيان موظفين','طلب خدمة','اختبار معرفي'].map(x=>`<button class="form-card" data-template="${x}"><div class="form-cover"></div><h3>${x}</h3><p>استخدم هذا القالب وخصصه كما تريد</p></button>`).join('')+'</div>'}});
$('#authForm').addEventListener('submit',e=>{e.preventDefault();const name=$('#authName').value.trim()||$('#authEmail').value.split('@')[0];store.set('forma_user',{name,email:$('#authEmail').value});$('#authDialog').close();enterApp();toast(authMode==='signup'?'أهلاً بك في FORMA!':'تم تسجيل الدخول بنجاح')});
$('#builderDialog').addEventListener('input', event => {
  builderDirty = true;
  const { qTitle, qOptions, qRequired } = event.target.dataset;
  const question = questions.find(item => String(item.id) === (qTitle ?? qOptions ?? qRequired));
  if (!question) return;
  if (qTitle) question.title = event.target.value;
  if (qOptions) question.options = event.target.value.split('\n').map(option => option.trim());
  if (qRequired) question.required = event.target.checked;
});
$('#livePreview').addEventListener('submit', event => {
  event.preventDefault();
  $('.preview-status', event.target).textContent = 'نجح التحقق من الإجابات في المعاينة.';
});
$('#searchForms').addEventListener('input', event => renderDashboard(event.target.value));
$('#builderDialog').addEventListener('close',()=>{if(builderDirty){saveForm();builderDirty=false}});
if(user())enterApp();
