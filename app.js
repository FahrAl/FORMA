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
function showAuth(mode = 'signup') {
  authMode = mode;
  const signup = mode === 'signup';
  const status = $('#authStatus');
  status.textContent = '';
  delete status.dataset.state;
  $('#authForm').hidden = false;
  $('#authTitle').textContent = translate(signup ? 'أنشئ حسابك' : 'مرحباً بعودتك');
  $('#authDesc').textContent = translate(signup ? 'وابدأ في إنشاء نماذج أفضل اليوم' : 'سجّل الدخول للوصول إلى نماذجك');
  $('#nameField').style.display = signup ? 'block' : 'none';
  $('#authPassword').autocomplete = signup ? 'new-password' : 'current-password';
  $('#authSubmit').textContent = translate(signup ? 'إنشاء حساب' : 'تسجيل الدخول');
  $('#authSwitch').innerHTML = signup
    ? `${translate('لديك حساب؟')} <button data-auth-mode="login">${translate('سجّل الدخول')}</button>`
    : `${translate('ليس لديك حساب؟')} <button data-auth-mode="signup">${translate('أنشئ حساباً')}</button>`;
  $('#authDialog').showModal();
}
function enterApp({ animate = false } = {}) {
  const profile = user();
  if (!profile) return showAuth();

  $('#homeView').classList.add('hidden');
  $('.nav').classList.add('hidden');
  const app = $('#appView');
  app.classList.toggle('app-login-enter', animate);
  app.classList.remove('hidden');

  const firstName = (profile.name || translate('مستخدم')).split(' ')[0];
  $('#userName').textContent = profile.name || translate('مستخدم FORMA');
  $('#userEmail').textContent = profile.email;
  $('#helloName').textContent = firstName;
  $('#avatar').textContent = firstName[0];
  renderDashboard();
  loadWorkspaces().catch(console.error);
  loadPlatformAccess().catch(console.error);
  if (new URLSearchParams(location.search).get('billing') === 'return') {
    for (const tab of document.querySelectorAll('.side-links button')) {
      tab.classList.toggle('active', tab.dataset.tab === 'settings');
    }
    $('.search').classList.add('hidden');
    showSettings();
  }
}

let platformAccess = false;
let platformMetric = 'users';
const platformSeries = { users: 'التسجيلات الجديدة', forms: 'النماذج الجديدة', responses: 'الردود الجديدة' };

async function loadPlatformAccess() {
  const { data, error } = await backend.rpc('forma_is_platform_owner');
  platformAccess = !error && data === true;
  $('[data-tab="ownerAdmin"]').classList.toggle('hidden', !platformAccess);
  $('[data-tab="support"]').classList.toggle('hidden', platformAccess);
}

function platformMovement(daily, key, trackingStartedAt) {
  const current = daily.slice(-30).reduce((sum, day) => sum + Number(day[key]), 0);
  const previous = daily.slice(0, 30).reduce((sum, day) => sum + Number(day[key]), 0);
  const partial = key === 'forms' && (!trackingStartedAt
    || new Date(trackingStartedAt) > new Date(daily[0].day + 'T00:00:00+03:00'));
  return { current, previous, partial, change: previous ? (current - previous) / previous : null };
}

function renderPlatformChart(daily, key) {
  const chart = $('#platformChart');
  const days = daily.slice(-30);
  const max = Math.max(1, ...days.map(day => Number(day[key])));
  const count = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', calendar: 'gregory', timeZone: 'UTC' });
  const label = day => date.format(new Date(day.day + 'T00:00:00Z'));
  chart.innerHTML = `
    <div class="platform-bars" aria-hidden="true">${days.map(day =>
      `<span title="${escapeHtml(label(day))} · ${count.format(day[key])}" style="--bar:${Number(day[key]) / max * 100}%"></span>`
    ).join('')}</div>
    <div class="platform-chart-axis" aria-hidden="true"><span>${label(days[0])}</span><span>${label(days.at(-1))}</span></div>
    <details class="platform-daily"><summary>${translate('عرض القيم اليومية')}</summary>
      <dl>${days.slice().reverse().map(day => `<div><dt>${label(day)}</dt><dd>${count.format(day[key])}</dd></div>`).join('')}</dl>
    </details>`;
}

async function showPlatformDashboard() {
  if (!platformAccess) return;
  const dashboard = $('#dashboard');
  dashboard.innerHTML = `<section class="platform-panel" aria-busy="true"><h2>${translate('إدارة المنصة')}</h2><p role="status">${translate('جارٍ تحميل المؤشرات…')}</p></section>`;
  const panel = $('.platform-panel', dashboard);
  let data, error;
  try {
    ({ data, error } = await backend.rpc('forma_platform_metrics'));
  } catch (requestError) {
    error = requestError;
  }
  if (!panel.isConnected) return;
  panel.removeAttribute('aria-busy');
  if (error || !data?.daily?.length) {
    panel.innerHTML = `<h2>${translate('إدارة المنصة')}</h2><p role="alert">${translate('تعذّر تحميل مؤشرات المنصة.')}</p><button class="btn soft" data-refresh-platform>${translate('تحديث المؤشرات')}</button>`;
    mountSupportInbox(panel);
    return;
  }
  const count = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const totals = data.totals;
  const cards = [
    ['المستخدمون', totals.users, 'الحسابات المؤكدة', totals.verified],
    ['إجمالي النماذج', totals.forms, 'النماذج المنشورة', totals.published],
    ['إجمالي الردود', totals.responses, 'نماذج تلقت ردًا', totals.forms_with_responses],
    ['منشئون نشطون', totals.active_creators, 'آخر 30 يومًا', null],
  ];
  panel.innerHTML = `
    <header class="platform-heading">
      <div><h2>${translate('إدارة المنصة')}</h2><p>${translate('نظرة عامة على نشاط FORMA')}</p></div>
      <button class="btn soft" data-refresh-platform>${translate('تحديث المؤشرات')}</button>
    </header>
    <div class="platform-kpis">${cards.map(([label, value, sub, subValue]) => `
      <article><h3>${translate(label)}</h3><strong>${count.format(value)}</strong>
      <p>${translate(sub)}${subValue == null ? '' : ` · ${count.format(subValue)}`}</p></article>`
    ).join('')}</div>
    <section class="platform-trends">
      <h3>${translate('النمو خلال آخر 30 يومًا')}</h3>
      <p>${translate('مقارنة بالثلاثين يومًا السابقة · توقيت الرياض')}</p>
      <div class="platform-series">${Object.entries(platformSeries).map(([key, label]) => {
        const movement = platformMovement(data.daily, key, data.form_tracking_started_at);
        const change = movement.partial ? translate('بدأ تتبع إنشاء النماذج مؤخرًا')
          : movement.change === null ? translate('لا توجد بيانات للمقارنة')
          : percent.format(movement.change);
        return `<button type="button" data-platform-metric="${key}" aria-pressed="${key === platformMetric}">
          <span>${translate(label)}</span><strong>${count.format(movement.current)}</strong>
          <small class="${movement.partial || movement.change === null ? '' : movement.change < 0 ? 'trend-down' : movement.change > 0 ? 'trend-up' : ''}">${change}</small>
        </button>`;
      }).join('')}</div>
      <div id="platformChart"></div>
    </section>`;
  renderPlatformChart(data.daily, platformMetric);
  $('.platform-series', panel).addEventListener('click', event => {
    const button = event.target.closest('[data-platform-metric]');
    if (!button) return;
    platformMetric = button.dataset.platformMetric;
    for (const item of button.parentElement.querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(item === button));
    }
    renderPlatformChart(data.daily, platformMetric);
  });
  mountSupportInbox(panel);
}

$('#dashboard').addEventListener('click', event => {
  if (event.target.closest('[data-refresh-platform]')) showPlatformDashboard().catch(reportDatabaseError);
});

const supportCategories = { support: 'دعم فني', feedback: 'ملاحظة أو اقتراح' };

function showSupport() {
  if (platformAccess) return;
  $('#dashboard').innerHTML = `
    <section class="support-view">
      <h2>${translate('الدعم والملاحظات')}</h2>
      <form id="supportForm" class="settings-card support-form">
        <label>${translate('نوع الرسالة')}<select name="category">
          ${Object.entries(supportCategories).map(([type, label]) => `<option value="${type}">${translate(label)}</option>`).join('')}
        </select></label>
        <label>${translate('رسالتك')}<textarea name="message" required maxlength="3000" rows="6"></textarea></label>
        <button type="submit" class="btn primary">${translate('إرسال الرسالة')}</button>
        <p class="support-status" role="status"></p>
      </form>
      <section class="settings-card support-history">
        <h3>${translate('رسائلي وردود الدعم')}</h3>
        <div id="supportHistory"></div>
      </section>
    </section>`;
  loadSupportHistory().catch(reportDatabaseError);
}

const supportDateFormat = () => new Intl.DateTimeFormat(locale, {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh',
});

function renderSupportReplies(replies) {
  const date = supportDateFormat();
  return [...replies].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
    .map(reply => `<article class="support-reply">
      <header><strong>${translate('رد إدارة FORMA')}</strong><time>${date.format(new Date(reply.created_at))}</time></header>
      <p dir="auto">${escapeHtml(reply.body)}</p>
    </article>`).join('');
}

async function loadSupportHistory(page = 0) {
  const history = $('#supportHistory');
  if (!history || platformAccess) return;
  history.setAttribute('aria-busy', 'true');
  const pageSize = 20;
  const { data, error } = await backend.from('forma_support_messages')
    .select('id,category,message,created_at,forma_support_replies(id,body,created_at)')
    .eq('sender_id', account.id)
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize);
  if (!history.isConnected) return;
  history.removeAttribute('aria-busy');
  if (error) {
    history.textContent = translate('تعذّر تحميل رسائل الدعم.');
    return;
  }
  const date = supportDateFormat();
  history.innerHTML = data.slice(0, pageSize).map(message => `
    <details class="support-message">
      <summary><strong>${translate(supportCategories[message.category])}</strong>
      <time>${date.format(new Date(message.created_at))}</time>
      <span>${translate(message.forma_support_replies.length ? 'تم الرد' : 'بانتظار رد الدعم')}</span></summary>
      <p dir="auto">${escapeHtml(message.message)}</p>
      <div class="support-thread">${renderSupportReplies(message.forma_support_replies)}</div>
    </details>`).join('') + (data.length ? '' : `<p>${translate('لا توجد رسائل هنا.')}</p>`) + `
    <div class="support-pagination">
      ${page > 0 ? `<button class="btn soft" data-support-history-page="${page - 1}">${translate('السابق')}</button>` : ''}
      ${data.length > pageSize ? `<button class="btn soft" data-support-history-page="${page + 1}">${translate('التالي')}</button>` : ''}
    </div>`;
}

$('#dashboard').addEventListener('click', event => {
  const button = event.target.closest('[data-support-history-page]');
  if (button) loadSupportHistory(Number(button.dataset.supportHistoryPage)).catch(reportDatabaseError);
});

$('#dashboard').addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-support-reply-form]')) return;
  event.preventDefault();
  if (!platformAccess) return;
  const field = form.elements.reply;
  const button = $('button[type="submit"]', form);
  const status = $('.support-status', form);
  const body = field.value.trim();
  if (!body || button.disabled) {
    if (!body) {
      status.dataset.state = 'error';
      status.textContent = translate('اكتب رسالتك قبل الإرسال.');
      field.focus();
    }
    return;
  }
  button.disabled = true;
  status.dataset.state = 'pending';
  status.textContent = translate('جارٍ إرسال الرسالة…');
  try {
    const { data, error } = await backend.from('forma_support_replies')
      .insert({ message_id: form.dataset.supportReplyForm, body })
      .select('id,body,created_at').single();
    if (error) throw error;
    const card = form.closest('.support-message');
    $('.support-thread', card).insertAdjacentHTML('beforeend', renderSupportReplies([data]));
    if (field.value.trim() === body) field.value = '';
    status.dataset.state = 'success';
    status.textContent = translate('تم إرسال الرد إلى حساب العميل.');
  } catch (error) {
    console.error(error);
    status.dataset.state = 'error';
    status.textContent = translate('تعذّر إرسال الرسالة. حاول مرة أخرى.');
  } finally {
    button.disabled = false;
  }
});

$('#dashboard').addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'supportForm') return;
  event.preventDefault();
  if (platformAccess) return;
  const button = $('button[type="submit"]', form);
  if (button.disabled) return;
  const message = form.elements.message.value.trim();
  const status = $('.support-status', form);
  if (!message) {
    status.dataset.state = 'error';
    status.textContent = translate('اكتب رسالتك قبل الإرسال.');
    form.elements.message.focus();
    return;
  }
  button.disabled = true;
  status.dataset.state = 'pending';
  status.textContent = translate('جارٍ إرسال الرسالة…');
  try {
    const { error } = await backend.from('forma_support_messages').insert({
      category: form.elements.category.value,
      message,
    });
    if (error) throw error;
    if (form.elements.message.value.trim() === message) form.elements.message.value = '';
    status.dataset.state = 'success';
    status.textContent = translate('وصلت رسالتك إلى إدارة FORMA.');
    loadSupportHistory().catch(reportDatabaseError);
  } catch (error) {
    console.error(error);
    status.dataset.state = 'error';
    status.textContent = translate('تعذّر إرسال الرسالة. حاول مرة أخرى.');
  } finally {
    button.disabled = false;
  }
});

function mountSupportInbox(panel) {
  const inbox = document.createElement('section');
  inbox.className = 'support-inbox';
  inbox.innerHTML = `<h3>${translate('صندوق رسائل الدعم والملاحظات')}</h3><div class="support-inbox-list"></div>`;
  panel.append(inbox);
  loadSupportInbox(inbox, 0);
  inbox.addEventListener('click', async event => {
    const pageButton = event.target.closest('[data-support-page]');
    if (pageButton) {
      await loadSupportInbox(inbox, Number(pageButton.dataset.supportPage));
      $('.support-inbox-list', inbox)?.focus();
      return;
    }
    const mark = event.target.closest('[data-support-read]');
    if (!mark || mark.disabled) return;
    mark.disabled = true;
    try {
      const { error } = await backend.from('forma_support_messages').update({ read_at: new Date().toISOString() })
        .eq('id', mark.dataset.supportRead).select('id').single();
      if (error) throw error;
      const card = mark.closest('.support-message');
      $('.support-read-state', card).textContent = translate('مقروءة');
      mark.remove();
      $('summary', card).focus();
    } catch (error) {
      mark.disabled = false;
      reportDatabaseError(error);
    }
  });
}

async function loadSupportInbox(inbox, page) {
  if (!platformAccess) return;
  const list = $('.support-inbox-list', inbox);
  const pageSize = 20;
  list.tabIndex = -1;
  list.setAttribute('aria-busy', 'true');
  for (const button of list.querySelectorAll('button')) button.disabled = true;
  try {
    const { data, error } = await backend.from('forma_support_messages')
      .select('id,sender_email,category,message,created_at,read_at,forma_support_replies(id,body,created_at)')
      .order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize);
    if (error) throw error;
    if (!list.isConnected) return;
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' });
    list.innerHTML = data.slice(0, pageSize).map(message => `
      <details class="support-message">
        <summary><strong>${translate(supportCategories[message.category])}</strong>
          <bdi>${escapeHtml(message.sender_email)}</bdi>
          <time>${date.format(new Date(message.created_at))}</time>
          <span class="support-read-state">${translate(message.read_at ? 'مقروءة' : 'جديدة')}</span>
        </summary>
        <p dir="auto">${escapeHtml(message.message)}</p>
        <div class="support-thread">${renderSupportReplies(message.forma_support_replies)}</div>
        <form class="support-form support-reply-form" data-support-reply-form="${escapeHtml(message.id)}">
          <label>${translate('اكتب ردًا للعميل')}<textarea name="reply" rows="3" maxlength="3000" required></textarea></label>
          <button class="btn primary" type="submit">${translate('إرسال الرد')}</button>
          <p class="support-status" role="status"></p>
        </form>
        ${message.read_at ? '' : `<button type="button" class="btn soft" data-support-read="${escapeHtml(message.id)}">${translate('تحديد كمقروءة')}</button>`}
      </details>`
    ).join('') + (data.length ? '' : `<p>${translate('لا توجد رسائل هنا.')}</p>`) + `
      <div class="support-pagination">
        ${page > 0 ? `<button class="btn soft" data-support-page="${page - 1}">${translate('السابق')}</button>` : ''}
        ${data.length > pageSize ? `<button class="btn soft" data-support-page="${page + 1}">${translate('التالي')}</button>` : ''}
      </div>`;
  } catch (error) {
    console.error(error);
    list.innerHTML = `<p role="alert">${translate('تعذّر تحميل رسائل الدعم.')}</p><button class="btn soft" data-support-page="${page}">${translate('إعادة المحاولة')}</button>`;
  } finally {
    list.removeAttribute('aria-busy');
  }
}

const teamPermissions = {
  create: 'إنشاء النماذج',
  edit: 'تعديل النماذج ونشرها',
  delete: 'حذف النماذج',
  responses: 'عرض الردود وتنزيل المرفقات',
};
let teamWorkspace = null;
let joinedTeams = [];

function workspaceOwner() {
  return teamWorkspace?.owner_id ?? account.id;
}

function canInWorkspace(permission) {
  return !teamWorkspace || teamWorkspace.permissions.includes(permission);
}

async function loadWorkspaces() {
  const { data, error } = await backend.from('forma_team_users')
    .select('owner_id,workspace_name,permissions').neq('owner_id', account.id);
  if (error) return;
  joinedTeams = data;
  const selector = $('#workspaceSelect');
  selector.replaceChildren(new Option(translate('مساحتي الشخصية'), ''), ...data.map(team =>
    new Option(team.workspace_name, team.owner_id)));
  selector.parentElement.hidden = !data.length;
}

$('#workspaceSelect').addEventListener('change', async event => {
  teamWorkspace = joinedTeams.find(team => team.owner_id === event.target.value) ?? null;
  for (const permission of Object.keys(teamPermissions)) {
    $('#appView').classList.toggle(`no-team-${permission}`, !canInWorkspace(permission));
  }
  $('#appView').classList.toggle('team-workspace', Boolean(teamWorkspace));
  cloudForms = [];
  $('#searchForms').value = '';
  $('.search').classList.remove('hidden');
  for (const tab of document.querySelectorAll('.side-links button')) {
    tab.classList.toggle('active', tab.dataset.tab === 'forms');
  }
  renderDashboard();
  await loadForms();
});
function renderDashboard(filter = '') {
  const normalizedFilter = filter.trim().toLocaleLowerCase(locale);
  const forms = cloudForms.filter(form => form.title.toLocaleLowerCase(locale).includes(normalizedFilter))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  const count = new Intl.NumberFormat(locale);
  const responses = cloudForms.reduce((sum, form) => sum + (form.responses || 0), 0);
  const stats = [
    ['إجمالي النماذج', cloudForms.length],
    ['النماذج المنشورة', cloudForms.filter(form => form.published).length],
    ['إجمالي الردود', responses],
  ].filter(([label]) => label !== 'إجمالي الردود' || canInWorkspace('responses'));

  $('#dashboard').innerHTML = `
    <section class="forms-dashboard">
      <section class="new-form-section">
        <h2>${translate('ابدأ نموذجًا جديدًا')}</h2>
        <button class="new-form-tile" data-action="newForm"><span aria-hidden="true">+</span>${translate('نموذج فارغ')}</button>
      </section>
      <header class="forms-head recent-forms-head">
        <h2>${translate('أحدث النماذج')}</h2>
        <ul class="forms-counts">${stats.map(([label, value]) => `
          <li>${translate(label)} <strong>${count.format(value)}</strong></li>`
        ).join('')}</ul>
      </header>
      ${forms.length ? `<div class="forms-grid">${forms.map(form => {
        const closed = form.closes_at && new Date(form.closes_at) <= new Date();
        const state = !form.published ? 'مسودة' : closed ? 'مغلق' : 'منشور';
        const metrics = [
          ...(canInWorkspace('responses') ? [['الردود', form.responses ?? 0]] : []),
          ['الأسئلة', form.questions.length],
          ['أسئلة إلزامية', form.questions.filter(question => question.required).length],
        ];
        return `<article class="form-card dashboard-form">
          <dl class="form-card-metrics">
            ${metrics.map(([label, value]) => `<div><dt>${translate(label)}</dt><dd>${count.format(value)}</dd></div>`).join('')}
          </dl>
          <header><h3 dir="auto">${escapeHtml(form.title)}</h3><span class="form-state ${form.published && !closed ? 'is-open' : ''}">${translate(state)}</span></header>
          <div class="form-actions dashboard-actions">
            <button type="button" class="dashboard-edit" data-edit="${form.id}">${translate('تعديل')}</button>
            <button type="button" class="dashboard-preview" data-preview="${form.id}">${translate('معاينة')}</button>
            ${form.published || canInWorkspace('delete') ? `<details class="form-menu">
              <summary>${translate('المزيد')}</summary>
              <div class="form-menu-content">
                ${form.published ? `<button type="button" data-share-form="${form.id}">${translate('مشاركة النموذج')}</button>` : ''}
                ${canInWorkspace('delete') ? `<button type="button" class="delete-form" data-delete-form="${form.id}">${translate('حذف النموذج')}</button>` : ''}
              </div>
            </details>` : ''}
          </div>
        </article>`;
      }).join('')}</div>` : `<div class="empty"><p>${translate(normalizedFilter ? 'لا توجد نتائج مطابقة.' : 'لا توجد نماذج بعد.')}</p></div>`}
    </section>`;
}

const deleteDialog = $('#deleteFormDialog');

document.addEventListener('click', event => {
  for (const menu of $$('.form-menu[open]')) {
    if (!menu.contains(event.target)) {
      menu.open = false;
    } else if (event.target.closest('.form-menu-content button')) {
      menu.open = false;
      $('summary', menu).focus();
    }
  }
});

$('#dashboard').addEventListener('keydown', event => {
  const menu = event.target.closest('.form-menu[open]');
  if (event.key !== 'Escape' || !menu) return;
  event.preventDefault();
  menu.open = false;
  $('summary', menu).focus();
});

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

const availability = $('#formAvailability');
const deadlinePicker = $('#formDeadlineField');
const deadlineControls = ['Year', 'Month', 'Day', 'Hour', 'Minute'].map(part => $(`#deadline${part}`));
const [deadlineYear, deadlineMonth, deadlineDay, deadlineHour, deadlineMinute] = deadlineControls;
const deadlineError = $('#deadlineError');
for (const option of availability.options) option.textContent = translate(option.textContent);

availability.addEventListener('change', updateDeadlineField);
deadlinePicker.addEventListener('change', event => {
  if (event.target === deadlineYear || event.target === deadlineMonth) populateDeadlineDays();
  deadlineError.textContent = '';
});

function populateDeadlineSelect(select, start, end, format = value => value) {
  select.replaceChildren(...Array.from({ length: end - start + 1 }, (_, index) => {
    const value = start + index;
    return new Option(format(value), value);
  }));
}

function populateDeadlineDays(selected = Number(deadlineDay.value)) {
  const lastDay = new Date(Number(deadlineYear.value), Number(deadlineMonth.value), 0).getDate();
  populateDeadlineSelect(deadlineDay, 1, lastDay);
  deadlineDay.value = Math.min(Math.max(1, selected), lastDay);
}

function initializeDeadline(date) {
  const year = new Date().getFullYear();
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long' });
  const twoDigits = value => String(value).padStart(2, '0');
  populateDeadlineSelect(deadlineYear, year, Math.max(year + 10, date.getFullYear()));
  populateDeadlineSelect(deadlineMonth, 1, 12, month => monthFormat.format(new Date(year, month - 1, 1)));
  populateDeadlineSelect(deadlineHour, 0, 23, twoDigits);
  populateDeadlineSelect(deadlineMinute, 0, 59, twoDigits);
  deadlineYear.value = date.getFullYear();
  deadlineMonth.value = date.getMonth() + 1;
  populateDeadlineDays(date.getDate());
  deadlineHour.value = date.getHours();
  deadlineMinute.value = date.getMinutes();
}

function updateDeadlineField() {
  deadlinePicker.hidden = availability.value !== 'scheduled';
  deadlinePicker.open = !deadlinePicker.hidden;
  deadlineError.textContent = '';
}

function showFormAvailability(closesAt) {
  const date = new Date(closesAt);
  availability.value = !closesAt ? 'open' : date > new Date() ? 'scheduled' : 'closed';
  const nextHour = new Date();
  nextHour.setMinutes(0, 0, 0);
  nextHour.setHours(nextHour.getHours() + 1);
  initializeDeadline(availability.value === 'scheduled' ? date : nextHour);
  updateDeadlineField();
}

function setBuilderSaveStatus(state) {
  const status = $('#builderSaveStatus');
  status.dataset.state = state;
  const messages = {
    saved: '✓ تم الحفظ',
    unsaved: 'تعديلات غير محفوظة',
    saving: 'جارٍ الحفظ…',
    error: 'تعذّر الحفظ',
  };
  status.textContent = translate(messages[state]);
}

function markBuilderDirty() {
  builderDirty = true;
  setBuilderSaveStatus('unsaved');
}

async function closeBuilder() {
  if (saving || coverLoading) return;
  if (builderDirty && !(await saveForm())) return;
  $('#builderDialog').close();
}

let coverImage = null;
let coverLoading = false;
const coverInput = $('#coverImageInput');
const coverError = $('#coverImageError');
const coverFormat = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

function setCoverImage(source) {
  coverImage = source && coverFormat.test(source) ? source : null;
  const preview = $('#coverImagePreview');
  preview.hidden = !coverImage;
  if (coverImage) preview.src = coverImage;
  else preview.removeAttribute('src');
  $('#removeCoverImage').hidden = !coverImage;
  coverInput.value = '';
}

coverInput.addEventListener('change', async () => {
  const file = coverInput.files[0];
  if (!file || coverLoading) return;
  coverError.textContent = '';
  const invalidMessage = translate('اختر صورة JPG أو PNG أو WebP لا تتجاوز 512 كيلوبايت.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 524288) {
    coverInput.value = '';
    coverError.textContent = invalidMessage;
    return;
  }
  coverLoading = true;
  coverInput.disabled = true;
  $('#removeCoverImage').disabled = true;
  try {
    const { type, base64 } = await readAttachment(file);
    const source = `data:${type};base64,${base64}`;
    const image = new Image();
    image.src = source;
    await image.decode();
    setCoverImage(source);
    markBuilderDirty();
  } catch {
    coverInput.value = '';
    coverError.textContent = invalidMessage;
  } finally {
    coverLoading = false;
    coverInput.disabled = false;
    $('#removeCoverImage').disabled = false;
  }
});

$('#removeCoverImage').addEventListener('click', () => {
  setCoverImage(null);
  coverError.textContent = '';
  markBuilderDirty();
});

const themeChoices = {
  accent: { cobalt: ['أزرق FORMA', '#2336c7'], purple: ['بنفسجي', '#6557ff'], blue: ['أزرق', '#2458ae'], green: ['أخضر', '#237252'], rose: ['وردي', '#a23660'], charcoal: ['فحمي', '#354052'] },
  background: { mist: ['ضبابي', '#f4f3fb'], white: ['أبيض', '#ffffff'], sand: ['رملي', '#f9f2e7'], mint: ['نعناعي', '#eaf5ef'], sky: ['سماوي', '#ebf2fb'] },
  font: { forma: ['خط FORMA', 'Alexandria, system-ui, sans-serif'], system: ['خط الجهاز', 'system-ui, sans-serif'], serif: ['خط كلاسيكي', 'Georgia, "Times New Roman", serif'] },
  title: { compact: ['صغير', '1.6rem'], standard: ['متوسط', '2rem'], large: ['كبير', '2.55rem'] },
  question: { compact: ['صغير', '.95rem'], standard: ['متوسط', '1.05rem'], large: ['كبير', '1.25rem'] },
  body: { compact: ['صغير', '.95rem'], standard: ['متوسط', '1rem'], large: ['كبير', '1.15rem'] },
};
const defaultTheme = { accent: 'cobalt', background: 'mist', font: 'forma', title: 'standard', question: 'standard', body: 'standard' };
let formTheme = { ...defaultTheme };

function normalizeTheme(theme) {
  return Object.fromEntries(Object.entries(defaultTheme).map(([key, value]) => [
    key, typeof theme?.[key] === 'string' && Object.hasOwn(themeChoices[key], theme[key]) ? theme[key] : value,
  ]));
}

function applyTheme(element, theme) {
  const options = normalizeTheme(theme);
  for (const [key, value] of Object.entries(options)) {
    element.style.setProperty(`--survey-${key}`, themeChoices[key][value][1]);
  }
}

function renderThemeControls() {
  const labels = {
    accent: 'لون التمييز', background: 'لون الخلفية', font: 'الخط',
    title: 'حجم العنوان', question: 'حجم السؤال', body: 'حجم النص',
  };
  $('#themeControls').innerHTML = `
    <div class="theme-colors">${['accent', 'background'].map(key => `
      <fieldset class="theme-swatches"><legend>${translate(labels[key])}</legend><div>
        ${Object.entries(themeChoices[key]).map(([value, [label, color]]) => `
          <label class="theme-swatch" style="--swatch:${color}">
            <input type="radio" name="theme-${key}" data-theme-field="${key}" value="${value}" ${formTheme[key] === value ? 'checked' : ''}>
            <span>${translate(label)}</span>
          </label>`).join('')}
      </div></fieldset>`).join('')}</div>
    <div class="theme-type">${['font', 'title', 'question', 'body'].map(key => `
      <label>${translate(labels[key])}<select data-theme-field="${key}">
        ${Object.entries(themeChoices[key]).map(([value, [label]]) => `
          <option value="${value}" ${formTheme[key] === value ? 'selected' : ''}>${translate(label)}</option>`).join('')}
      </select></label>`).join('')}</div>`;
  applyTheme($('#builderDialog'), formTheme);
}

$('#themeControls').addEventListener('change', event => {
  const key = event.target.dataset.themeField;
  if (!Object.hasOwn(themeChoices, key) || !Object.hasOwn(themeChoices[key], event.target.value)) return;
  formTheme = { ...formTheme, [key]: event.target.value };
  $('#themeStatus').textContent = '';
  markBuilderDirty();
  applyTheme($('#builderDialog'), formTheme);
});

$('#resetTheme').addEventListener('click', () => {
  formTheme = { ...defaultTheme };
  $('#themeStatus').textContent = '';
  renderThemeControls();
  markBuilderDirty();
});

function openBuilder(id = null, title = null, template = null) {
  if (!canInWorkspace(id ? 'edit' : 'create')) return;
  const savedForm = cloudForms.find(form => form.id === id);
  editing = id;
  builderDirty = false;
  setBuilderSaveStatus(savedForm ? 'saved' : 'unsaved');
  questions = savedForm ? structuredClone(savedForm.questions ?? []) : templateQuestions(template);
  $('#formTitle').value = savedForm?.title || title || translate('نموذج بلا عنوان');
  syncBuilderTitle();
  $('#welcomeTitle').value = savedForm?.welcome ?? '';
  $('#welcomeDesc').value = savedForm?.desc ?? '';
  setCoverImage(savedForm?.cover_image);
  formTheme = normalizeTheme(savedForm?.theme);
  $('#themeStatus').textContent = '';
  renderThemeControls();
  coverError.textContent = '';
  showFormAvailability(savedForm?.closes_at);
  $('#allowMultipleResponses').checked = savedForm?.allow_multiple_responses !== false;
  renderQuestions();
  $('#questionPicker').open = false;
  selectBuilderPanel('questions');
  $('#builderDialog').showModal();
}

function selectBuilderPanel(panel) {
  $('.builder-body').dataset.builderPanel = panel;
  for (const button of $$('.builder-tabs button')) {
    button.setAttribute('aria-pressed', String(button.dataset.builderTab === panel));
  }
  $('#builderQuestionsPane').hidden = panel !== 'questions';
  $('#builderResponsesPane').hidden = panel !== 'responses';
  $('#builderSettingsPane').hidden = panel !== 'settings';
  $('#builderAppearancePane').hidden = panel !== 'appearance';
}

$('.builder-tabs').addEventListener('click', event => {
  const button = event.target.closest('[data-builder-tab]');
  if (!button || saving || coverLoading) return;
  selectBuilderPanel(button.dataset.builderTab);
  if (button.dataset.builderTab === 'responses') loadBuilderResponses().catch(reportDatabaseError);
});

async function loadBuilderResponses() {
  const list = $('#builderResponsesList');
  const formId = editing;
  if (!formId || !canInWorkspace('responses')) {
    list.textContent = translate(formId ? 'لا تملك صلاحية عرض الردود.' : 'احفظ النموذج أولًا لعرض ردوده.');
    return;
  }
  list.textContent = translate('جارٍ تحميل الردود…');
  const { data, error } = await backend.from('forma_responses')
    .select('*,forma_forms(title,welcome,description,questions)')
    .eq('form_id', formId).order('submitted_at', { ascending: false }).limit(50);
  if (editing !== formId) return;
  if (error) {
    list.textContent = translate('تعذّر تحميل الردود.');
    return;
  }
  list.innerHTML = data.length
    ? (data.length === 50 ? `<p>${translate('عرض أحدث 50 ردًا')}</p>` : '') +
      data.map((response, index) => renderResponse(response, data.length - index)).join('')
    : `<p>${translate('لا توجد ردود جديدة بعد')}</p>`;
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
      ${question.type === 'choice' ? renderChoiceOptions(question) : ''}
      <label class="question-required">
        <input type="checkbox" data-q-required="${question.id}" ${question.required ? 'checked' : ''}>
        ${translate('إجابة إلزامية')}
      </label>
    </div>`).join('');
}
const defaultOptions = [translate('الخيار الأول'), translate('الخيار الثاني'), translate('الخيار الثالث')];

function renderChoiceOptions(question) {
  const options = question.options ?? defaultOptions;
  return `<div class="option-editor">
    ${options.map((option, index) => `
      <div class="option-editor-row">
        <span class="option-marker" aria-hidden="true"></span>
        <input id="choice-${question.id}-${index}" data-choice-question="${question.id}" data-choice-index="${index}"
          value="${escapeHtml(option)}" aria-label="${translate('الخيار رقم {number}').replace('{number}', index + 1)}">
        <button type="button" class="btn soft option-remove" data-choice-remove="${question.id}" data-choice-index="${index}"
          ${options.length === 1 ? 'disabled' : ''}>${translate('حذف الخيار')}</button>
      </div>`).join('')}
    <button type="button" class="btn soft option-add" data-choice-add="${question.id}">${translate('إضافة خيار')}</button>
  </div>`;
}

$('#questions').addEventListener('click', event => {
  const button = event.target.closest('[data-choice-add], [data-choice-remove]');
  if (!button || button.disabled) return;
  const { choiceAdd, choiceRemove, choiceIndex } = button.dataset;
  const question = questions.find(item => String(item.id) === (choiceAdd ?? choiceRemove));
  if (!question || question.type !== 'choice') return;
  const options = question.options ??= [...defaultOptions];
  let focusIndex = options.length;
  if (choiceAdd) {
    options.push('');
  } else {
    const index = Number(choiceIndex);
    if (options.length <= 1 || !Number.isInteger(index) || index < 0 || index >= options.length) return;
    options.splice(index, 1);
    focusIndex = Math.min(index, options.length - 1);
  }
  markBuilderDirty();
  renderQuestions();
  document.getElementById(`choice-${question.id}-${focusIndex}`)?.focus();
});
function typeName(t){return({text:translate('إجابة قصيرة'),long:translate('إجابة طويلة'),choice:translate('اختيار متعدد'),rating:translate('تقييم'),email:translate('بريد إلكتروني'),date:translate('تاريخ'),file:translate('رفع مرفق')})[t]}
async function saveForm(publish = false) {
  if (saving || coverLoading || !account) return false;
  if (!canInWorkspace(editing ? 'edit' : 'create')) return false;
  const existing = cloudForms.find(form => form.id === editing);
  let closesAt = null;
  if (availability.value === 'scheduled') {
    const [year, month, day, hour, minute] = deadlineControls.map(select => Number(select.value));
    const date = new Date(year, month - 1, day, hour, minute);
    if (!(date > new Date())) {
      deadlinePicker.open = true;
      deadlineError.textContent = translate('اختر موعد إغلاق في المستقبل.');
      deadlineYear.focus();
      return false;
    }
    closesAt = date.toISOString();
  } else if (availability.value === 'closed') {
    closesAt = existing?.closes_at && new Date(existing.closes_at) <= new Date()
      ? existing.closes_at
      : new Date().toISOString();
  }
  const record = {
    id: editing ?? crypto.randomUUID(),
    owner_id: workspaceOwner(),
    title: $('#formTitle').value.trim() || translate('نموذج بلا عنوان'),
    welcome: $('#welcomeTitle').value,
    description: $('#welcomeDesc').value,
    questions: structuredClone(questions),
    published: publish || existing?.published || false,
    closes_at: closesAt,
    updated_at: new Date().toISOString(),
  };
  const allowMultiple = $('#allowMultipleResponses').checked;
  if (coverImage || existing?.cover_image) record.cover_image = coverImage;
  if (existing?.theme || Object.keys(defaultTheme).some(key => formTheme[key] !== defaultTheme[key])) {
    record.theme = formTheme;
  }
  if (!allowMultiple || existing?.allow_multiple_responses === false) record.allow_multiple_responses = allowMultiple;
  saving = true;
  setBuilderSaveStatus('saving');
  const editor = $('#builderDialog');
  const controls = [...editor.querySelectorAll('.builder-head button, #formTitle')];
  const body = $('.builder-body', editor);
  body.inert = true;
  controls.forEach(control => { control.disabled = true; });
  try {
    const writeRecord = () => {
      const table = backend.from('forma_forms');
      return editing
        ? table.update(record).eq('id', record.id).eq('owner_id', record.owner_id).select('id').single()
        : table.insert(record).select('id').single();
    };
    let { error } = await writeRecord();
    if (isMissingClosingColumn(error)) {
      if (closesAt !== null) {
        toast(translate('فعّل تحديث مواعيد الإغلاق في Supabase، أو اختر مفتوح دائمًا.'));
        return false;
      }
      delete record.closes_at;
      ({ error } = await writeRecord());
    }
    if (error) {
      if (isMissingFormColumn(error, 'theme')) {
        selectBuilderPanel('appearance');
        $('#themeStatus').textContent = translate('فعّل تحديث المظهر في Supabase أولًا.');
        return false;
      }
      if (isMissingFormColumn(error, 'cover_image')) {
        selectBuilderPanel('appearance');
        coverError.textContent = translate('فعّل تحديث صورة الغلاف في Supabase أولًا.');
        coverError.scrollIntoView({ block: 'nearest' });
        return false;
      }
      if (isMissingFormColumn(error, 'allow_multiple_responses')) {
        toast(translate('فعّل تحديث حدود الردود في Supabase أولًا.'));
        return false;
      }
      reportDatabaseError(error);
      return false;
    }
    editing = record.id;
    builderDirty = false;
    setBuilderSaveStatus('saved');
    cloudForms = [
      { ...record, desc: record.description, responses: existing?.responses ?? 0 },
      ...cloudForms.filter(form => form.id !== record.id),
    ];
    renderDashboard($('#searchForms').value);
    if (!publish) toast(translate('تم حفظ النموذج'));
    return true;
  } catch (error) {
    reportDatabaseError(error);
    return false;
  } finally {
    saving = false;
    body.inert = false;
    controls.forEach(control => { control.disabled = false; });
    if ($('#builderSaveStatus').dataset.state === 'saving') setBuilderSaveStatus('error');
  }
}

function isMissingClosingColumn(error) {
  return isMissingFormColumn(error, 'closes_at');
}

function isMissingFormColumn(error, column) {
  return ['42703', 'PGRST204'].includes(error?.code) && (error.message ?? '').includes(column);
}

function reportDatabaseError(error) {
  console.error(error);
  toast(translate('تعذر الاتصال بقاعدة البيانات.'));
}

async function loadForms() {
  const ownerId = workspaceOwner();
  const { data, error } = await backend.from('forma_forms')
    .select('*,forma_responses(count)')
    .eq('owner_id', ownerId).order('updated_at', { ascending: false });
  if (ownerId !== workspaceOwner()) return;
  if (error) return reportDatabaseError(error);
  cloudForms = data.map(form => ({
    ...form,
    desc: form.description,
    responses: form.forma_responses?.[0]?.count ?? 0,
  }));
  if ($('.side-links [data-tab="forms"]').classList.contains('active')) renderDashboard();
}

function encodeFormId(id) {
  const bytes = id.replaceAll('-', '').match(/../g).map(hex => parseInt(hex, 16));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function decodeFormId(code) {
  if (!/^[A-Za-z0-9_-]{21}[AQgw]$/.test(code)) return null;
  const bytes = atob(code.replaceAll('-', '+').replaceAll('_', '/') + '==');
  const hex = Array.from(bytes, byte => byte.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function publishedFormLink(id) {
  const link = new URL(siteUrl);
  link.searchParams.set('f', encodeFormId(id));
  return link.href;
}

const shareFormDialog = $('#shareFormDialog');
const shareLink = $('#shareFormLink');
const shareStatus = $('#shareFormStatus');

function showFormShare(form, justPublished = false) {
  $('#shareFormHeading').textContent = translate(justPublished
    ? 'تم نشر النموذج وأصبح جاهزاً للمشاركة' : 'مشاركة النموذج');
  $('#shareFormName').textContent = form.title;
  shareLink.value = publishedFormLink(form.id);
  shareStatus.textContent = '';

  const qr = qrcode(0, 'M');
  qr.addData(shareLink.value);
  qr.make();
  const canvas = $('#shareFormQr');
  canvas.setAttribute('aria-label', translate('رمز QR للنموذج'));
  const scale = 6;
  const margin = 4;
  const modules = qr.getModuleCount();
  canvas.width = canvas.height = (modules + margin * 2) * scale;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  for (let row = 0; row < modules; row++) {
    for (let column = 0; column < modules; column++) {
      if (qr.isDark(row, column)) {
        context.fillRect((column + margin) * scale, (row + margin) * scale, scale, scale);
      }
    }
  }
  shareFormDialog.showModal();
}

async function copyShareLink() {
  try {
    await navigator.clipboard.writeText(shareLink.value);
    shareStatus.textContent = translate('تم نسخ رابط النموذج');
  } catch {
    shareLink.focus();
    shareLink.select();
    shareStatus.textContent = translate('انسخ الرابط المحدد يدويًا.');
  }
}

$('#copyShareForm').addEventListener('click', copyShareLink);
$('#nativeShareForm').addEventListener('click', async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: $('#shareFormName').textContent, url: shareLink.value });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  await copyShareLink();
});

document.addEventListener('click', async event => {
  const publish = event.target.closest('[data-action="publishForm"]');
  if (publish) {
    if (!await saveForm(true)) return;
    const form = cloudForms.find(item => item.id === editing && item.published);
    $('#builderDialog').close();
    if (form) showFormShare(form, true);
    return;
  }
  const share = event.target.closest('[data-share-form]');
  if (!share) return;
  const form = cloudForms.find(item => item.id === share.dataset.shareForm && item.published);
  if (form) showFormShare(form);
});

let sharedForm = null;

async function openSharedForm(id) {
  const fields = 'id,title,welcome,description,questions';
  const query = columns => backend.from('forma_forms').select(columns)
    .eq('id', id).eq('published', true).maybeSingle();
  let optional = ['closes_at', 'allow_multiple_responses', 'cover_image', 'theme'];
  let result;
  for (;;) {
    result = await query([fields, ...optional].join(','));
    const missing = optional.find(column => isMissingFormColumn(result.error, column));
    if (!missing) break;
    optional = optional.filter(column => column !== missing);
  }
  const { data, error } = result;
  if (error || !data || (data.closes_at && new Date(data.closes_at) <= new Date())) {
    showSharedFormUnavailable();
    return;
  }
  sharedForm = { ...data, desc: data.description };
  applyTheme($('#sharedFormView'), data.theme);
  if (sharedForm.allow_multiple_responses === false && readBrowserReceipt(sharedForm.id)) {
    showSubmissionConfirmation(true);
    return;
  }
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
    cover_image: coverImage,
    theme: formTheme,
    questions,
  };
  const container = sharedForm ? $('#sharedFormContent') : $('#livePreview');
  applyTheme(container, form.theme);
  container.innerHTML = `
    <form class="preview-live ${sharedForm ? 'shared-survey' : ''}" aria-labelledby="surveyTitle">
      ${form.cover_image && coverFormat.test(form.cover_image) ? `<img class="survey-cover" src="${escapeHtml(form.cover_image)}" alt="">` : ''}
      <header class="survey-heading">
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
  if (question.type === 'file') return `<input type="file" ${attributes} accept=".pdf,.png,.jpg,.jpeg" aria-describedby="${name}-hint"><small id="${name}-hint" class="file-hint">${translate('PDF أو PNG أو JPG · الحد الإجمالي 2 ميغابايت')}</small>`;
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
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){const el=$('#'+b.dataset.go);el?el.scrollIntoView():scrollTo(0,0)}if(b.dataset.action==='signup')showAuth('signup');if(b.dataset.action==='login')showAuth('login');if(b.dataset.authMode)showAuth(b.dataset.authMode);if(b.hasAttribute('data-close')){const dialog=b.closest('dialog');if(dialog.id==='builderDialog'){await closeBuilder();return;}dialog.close();}if(b.dataset.action==='logout')signOut();if(b.dataset.action==='newForm')requestFormName();if(b.dataset.action==='previewForm')preview();if(b.dataset.action==='saveDraft')saveForm();if(b.dataset.action==='demo'){$('.form-preview').scrollIntoView({behavior:'smooth'})}if(b.dataset.template){if(user())requestFormName(translate(b.dataset.template), b.dataset.template);else showAuth('signup')}if(b.dataset.deleteQ){markBuilderDirty();questions=questions.filter(q=>String(q.id)!==b.dataset.deleteQ);renderQuestions()}if(b.dataset.edit)openBuilder(b.dataset.edit);if(b.dataset.preview)preview(b.dataset.preview);if(b.dataset.tab){window.scrollTo({top:0,left:0,behavior:'instant'});$$('.side-links button').forEach(x=>x.classList.toggle('active',x===b));$('.search').classList.toggle('hidden',b.dataset.tab!=='forms');if(b.dataset.tab==='forms')renderDashboard($('#searchForms').value);if(b.dataset.tab==='settings')showSettings();if(b.dataset.tab==='support')showSupport();if(b.dataset.tab==='ownerAdmin')showPlatformDashboard().catch(reportDatabaseError);if(b.dataset.tab==='users')showUsers().catch(reportDatabaseError);if(b.dataset.tab==='responses')showResponses().catch(reportDatabaseError);if(b.dataset.tab==='templatesApp')showTemplates();}});

const questionPicker = $('#questionPicker');
questionPicker.addEventListener('click', event => {
  const option = event.target.closest('[data-add]');
  if (!option || saving) return;
  const question = { id: Date.now(), type: option.dataset.add, title: translate('اكتب سؤالك هنا') };
  questions.push(question);
  questionPicker.open = false;
  markBuilderDirty();
  renderQuestions();
  const titleInput = $('#questions').querySelector(`[data-q-title="${question.id}"]`);
  titleInput.focus();
  titleInput.select();
});

const subscriptionPlans = [
  { key: 'basic', name: 'بيسك', price: 0, features: ['إنشاء النماذج ومشاركتها', 'أسئلة اختيارية وإلزامية', 'عرض الردود الفردية'] },
  { key: 'plus', name: 'بلس', price: 49, features: ['كل مزايا بيسك', 'تصدير الردود إلى CSV', 'تخصيص ألوان النموذج وشعاره'] },
  { key: 'pro', name: 'برو', price: 79, features: ['كل مزايا بلس', 'التعاون مع 3 أعضاء', 'توجيه المشارك حسب إجاباته'] },
];
let billingPlan = 'basic';
let billingEnabled = false;

function renderPlans(inSettings = false) {
  const priceFormat = new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'SAR', maximumFractionDigits: 0,
  });
  return `<div class="plans-grid">${subscriptionPlans.map(plan => `
    <article class="plan-card">
      <h3>${translate(plan.name)}</h3>
      <p class="plan-price"><strong>${priceFormat.format(plan.price)}</strong> <span>${translate('شهريًا')}</span></p>
      <ul>${plan.features.map(feature => `<li>${translate(feature)}</li>`).join('')}</ul>
      ${renderPlanAction(plan, inSettings)}
    </article>`).join('')}</div>`;
}

function renderPlanAction(plan, inSettings) {
  if (inSettings && plan.key === billingPlan) return `<p class="plan-status">${translate('خطتك الحالية')}</p>`;
  if (!plan.price && !inSettings) return `<button class="btn primary" data-action="signup">${translate('ابدأ مجاناً')}</button>`;
  if (inSettings && billingEnabled && billingPlan === 'basic' && plan.price) {
    return `<button class="btn primary" data-subscribe="${plan.key}">${translate('اشتراك')}</button>`;
  }
  if (plan.price && (!inSettings || !billingEnabled)) {
    return `<p class="plan-status">${translate('مقترحة · غير متاحة للاشتراك حاليًا')}</p>`;
  }
  return '';
}

async function refreshBilling(settings) {
  const [subscriptions, availability] = await Promise.all([
    backend.from('forma_subscriptions').select('plan,period_end,cancel_at_period_end')
      .eq('active', true).gt('period_end', new Date().toISOString()),
    backend.functions.invoke('whop-checkout', { body: { action: 'status' } }),
  ]);
  if (!settings.isConnected) return;
  const plans = subscriptions.data ?? [];
  billingPlan = plans.some(item => item.plan === 'pro') ? 'pro'
    : plans.some(item => item.plan === 'plus') ? 'plus' : 'basic';
  billingEnabled = !subscriptions.error && !availability.error && availability.data?.enabled === true;
  const currentPlan = subscriptionPlans.find(item => item.key === billingPlan);
  $('#currentBillingPlan').textContent = translate(currentPlan.name);
  $('#settingsBillingPlans').innerHTML = renderPlans(true);
  const notice = $('#billingNotice');
  const returned = new URLSearchParams(location.search).get('billing') === 'return';
  notice.textContent = translate(returned && billingPlan === 'basic'
    ? 'ننتظر تأكيد الاشتراك من Whop. حدّث الصفحة بعد لحظات.'
    : (billingEnabled ? '' : 'الاشتراكات المدفوعة غير متاحة حاليًا.'));
}

$('#dashboard').addEventListener('click', async event => {
  const button = event.target.closest('[data-subscribe]');
  if (!button || button.disabled || !billingEnabled) return;
  const notice = $('#billingNotice');
  button.disabled = true;
  try {
    const { data, error } = await backend.functions.invoke('whop-checkout', {
      body: { plan: button.dataset.subscribe },
    });
    if (error) throw error;
    const url = new URL(data.url);
    if (url.origin !== 'https://whop.com' || !url.pathname.startsWith('/checkout/')) throw new Error('Invalid checkout URL');
    location.assign(url.href);
  } catch {
    notice.textContent = translate('تعذّر فتح صفحة الدفع. حاول مرة أخرى.');
    button.disabled = false;
  }
});

const pricingSection = $('#pricing');
if (pricingSection) {
  const pricingContent = $('#landingPlans') || pricingSection;
  pricingContent.innerHTML = renderPlans();
}

function showSettings() {
  const profile = user();
  if (!profile) return;
  billingPlan = 'basic';
  billingEnabled = false;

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
          <dd id="currentBillingPlan">${translate(subscriptionPlans[0].name)}</dd>
        </dl>
        <p id="billingNotice" role="status"></p>
      </section>
    </div>
    <section class="settings-plans">
      <h3>${translate('خطط FORMA')}</h3>
      <div id="settingsBillingPlans">${renderPlans(true)}</div>
    </section>`;
  refreshBilling($('#settingsBillingPlans')).catch(reportDatabaseError);
}

function teamPermissionFields(selected = []) {
  return `<fieldset class="team-permissions">
    <legend>${translate('الصلاحيات')}</legend>
    <label><input type="checkbox" data-all-permissions ${selected.length === Object.keys(teamPermissions).length ? 'checked' : ''}> ${translate('كل الصلاحيات')}</label>
    ${Object.entries(teamPermissions).map(([value, label]) => `
      <label><input type="checkbox" name="permission" value="${value}" ${selected.includes(value) ? 'checked' : ''}> ${translate(label)}</label>
    `).join('')}
  </fieldset>`;
}

async function showUsers() {
  if (teamWorkspace) return;
  const dashboard = $('#dashboard');
  dashboard.innerHTML = `
    <h2>${translate('المستخدمون')}</h2>
    <div class="team-grid">
      <form class="settings-card team-user-form" data-team-user-form>
        <h3>${translate('إضافة مستخدم')}</h3>
        <p>${translate('أضف البريد الذي يستخدمه زميلك في FORMA. تظهر له مساحة العمل بعد التحقق من بريده وتسجيل الدخول.')}</p>
        <label>${translate('البريد الإلكتروني')}<input type="email" name="email" required maxlength="254" autocomplete="off"></label>
        ${teamPermissionFields()}
        <button class="btn primary" type="submit">${translate('إضافة مستخدم')}</button>
        <p class="team-status" role="status"></p>
      </form>
      <section class="settings-card">
        <h3>${translate('مستخدمو مساحة العمل')}</h3>
        <div id="teamUserList" aria-busy="true"></div>
      </section>
    </div>`;
  const list = $('#teamUserList');
  const { data, error } = await backend.from('forma_team_users')
    .select('email,permissions').eq('owner_id', account.id).order('email');
  if (!list.isConnected) return;
  list.removeAttribute('aria-busy');
  if (error) {
    list.textContent = translate('تعذّر تحميل المستخدمين. تأكد من تطبيق تحديث المستخدمين في Supabase.');
    return;
  }
  list.innerHTML = data.length ? data.map(member => `
    <details class="team-member">
      <summary><bdi>${escapeHtml(member.email)}</bdi></summary>
      <form class="team-user-form" data-team-user-form data-edit-email="${escapeHtml(member.email)}">
        ${teamPermissionFields(member.permissions)}
        <div class="form-actions">
          <button class="btn primary" type="submit">${translate('حفظ')}</button>
          <button type="button" class="btn soft" data-revoke-team-access>${translate('إزالة الوصول')}</button>
        </div>
        <p class="team-status" role="status"></p>
      </form>
    </details>`).join('') : `<p>${translate('لا يوجد مستخدمون مضافون بعد.')}</p>`;
}

$('#dashboard').addEventListener('change', event => {
  const fieldset = event.target.closest('.team-permissions');
  if (!fieldset) return;
  const all = $('[data-all-permissions]', fieldset);
  const items = [...fieldset.querySelectorAll('[name="permission"]')];
  if (event.target === all) items.forEach(item => { item.checked = all.checked; });
  const count = items.filter(item => item.checked).length;
  all.checked = count === items.length;
  all.indeterminate = count > 0 && count < items.length;
});

$('#dashboard').addEventListener('submit', async event => {
  const form = event.target.closest('[data-team-user-form]');
  if (!form) return;
  event.preventDefault();
  if (teamWorkspace) return;
  const data = new FormData(form);
  const email = (form.dataset.editEmail ?? data.get('email')).trim().toLowerCase();
  const status = $('.team-status', form);
  const submit = $('button[type="submit"]', form);
  if (!email || submit.disabled) return;
  if (email === account.email.toLowerCase()) {
    status.textContent = translate('هذا هو بريد حسابك الحالي.');
    return;
  }
  submit.disabled = true;
  const member = { owner_id: account.id, email, workspace_name: user().name.slice(0, 150), permissions: data.getAll('permission') };
  try {
    const result = form.dataset.editEmail
      ? await backend.from('forma_team_users').update({ permissions: member.permissions })
        .eq('owner_id', account.id).eq('email', email)
      : await backend.from('forma_team_users').insert(member);
    if (result.error) {
      status.textContent = translate(result.error.code === '23505'
        ? 'هذا المستخدم مضاف بالفعل.'
        : 'تعذّر حفظ المستخدم. تأكد من تطبيق تحديث المستخدمين في Supabase.');
    } else {
      toast(translate('تم حفظ صلاحيات المستخدم.'));
      if (form.isConnected) await showUsers();
    }
  } catch (error) {
    console.error(error);
    status.textContent = translate('تعذّر حفظ المستخدم. تأكد من تطبيق تحديث المستخدمين في Supabase.');
  } finally {
    submit.disabled = false;
  }
});

$('#dashboard').addEventListener('click', async event => {
  const button = event.target.closest('[data-revoke-team-access]');
  if (!button || button.disabled || teamWorkspace) return;
  const form = button.closest('[data-team-user-form]');
  if (button.dataset.confirm !== 'true') {
    button.dataset.confirm = 'true';
    button.textContent = translate('تأكيد إزالة الوصول');
    return;
  }
  button.disabled = true;
  try {
    const { error } = await backend.from('forma_team_users').delete()
      .eq('owner_id', account.id).eq('email', form.dataset.editEmail);
    if (error) throw error;
    if (form.isConnected) await showUsers();
  } catch (error) {
    reportDatabaseError(error);
  } finally {
    button.disabled = false;
  }
});

async function showResponses() {
  if (!canInWorkspace('responses')) return;
  const dashboard = $('#dashboard');
  dashboard.innerHTML = `<h2>${translate('الردود')}</h2><div class="response-list" aria-busy="true"></div>`;
  const list = $('.response-list', dashboard);
  const ownerId = workspaceOwner();
  const groups = new Map();
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await backend.from('forma_responses')
      .select('*,forma_forms!inner(title,welcome,description,questions)')
      .eq('forma_forms.owner_id', ownerId)
      .order('submitted_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (!list.isConnected || ownerId !== workspaceOwner()) return;
    if (error) {
      list.removeAttribute('aria-busy');
      console.error(error);
      const message = document.createElement('p');
      message.setAttribute('role', 'alert');
      message.textContent = translate('تعذّر تحميل الردود.');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn soft';
      retry.textContent = translate('حاول مرة أخرى');
      retry.addEventListener('click', showResponses);
      list.replaceChildren(message, retry);
      return;
    }
    for (const response of data) {
      const group = groups.get(response.form_id) ?? {
        title: response.forma_forms?.title ?? response.form_snapshot?.title ?? translate('نموذج بلا عنوان'),
        responses: [],
      };
      group.responses.push(response);
      groups.set(response.form_id, group);
    }
    if (data.length < pageSize) break;
  }
  list.removeAttribute('aria-busy');
  if (!groups.size) {
    list.innerHTML = `<h3>${translate('لا توجد ردود جديدة بعد')}</h3>`;
    return;
  }
  list.innerHTML = `
    <label class="response-filter">${translate('تصفية حسب النموذج')}
      <select><option value="">${translate('كل النماذج')}</option>
        ${[...groups].map(([id, group]) => `<option value="${escapeHtml(id)}">${escapeHtml(group.title)} · ${group.responses.length}</option>`).join('')}
      </select>
    </label>
    ${[...groups].map(([id, group]) => `
      <section class="response-group" data-response-group="${escapeHtml(id)}">
        <h3><bdi>${escapeHtml(group.title)}</bdi> <span>${translate('الردود')} · ${group.responses.length}</span>
          <button class="btn soft" type="button" data-export-responses>${translate('مشاركة ملف الردود')}</button>
        </h3>
        ${group.responses.map((response, index) => renderResponse(response, group.responses.length - index)).join('')}
      </section>`).join('')}`;
  $('.response-filter select', list).addEventListener('change', event => {
    const selected = event.target.value;
    for (const section of list.querySelectorAll('[data-response-group]')) {
      section.hidden = Boolean(selected && section.dataset.responseGroup !== selected);
    }
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-export-responses]');
    if (!button || button.disabled || ownerId !== workspaceOwner() || !canInWorkspace('responses')) return;
    const section = button.closest('[data-response-group]');
    shareResponseFile(groups.get(section.dataset.responseGroup), button);
  });
}

function responseCsvCell(value) {
  const text = String(value ?? '');
  // Keep user-entered spreadsheet formulas as literal text.
  const safe = /^(?:\s*[=+\-@]|[\t\r\n])/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function responseCsv(responses) {
  const columns = new Map();
  const rows = responses.map(response => {
    const form = response.form_snapshot ?? response.forma_forms;
    const answers = response.answers ?? {};
    const values = new Map();
    const questionIds = new Set();
    for (const question of form?.questions ?? []) {
      questionIds.add(String(question.id));
      const key = JSON.stringify([question.id, question.title]);
      columns.set(key, question.title);
      const answer = answers[question.id];
      values.set(key, answer?.attachment_name ?? (answer == null || answer === '' ? '' : responseAnswerLabel(question, answer)));
    }
    for (const [id, answer] of Object.entries(answers)) {
      if (questionIds.has(id) || answer == null || answer === '') continue;
      const key = JSON.stringify([id]);
      columns.set(key, `${translate('سؤال لم يعد موجودًا')} (${id})`);
      values.set(key, answer?.attachment_name ?? String(answer));
    }
    return { submittedAt: response.submitted_at, values };
  });
  const headers = [translate('وقت الإرسال'), ...columns.values()];
  const records = rows.map(row => [row.submittedAt, ...Array.from(columns.keys(), key => row.values.get(key))]);
  return '\uFEFF' + [headers, ...records].map(row => row.map(responseCsvCell).join(',')).join('\r\n') + '\r\n';
}

async function shareResponseFile(group, button) {
  button.disabled = true;
  try {
    const name = group.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 100);
    const file = new File([responseCsv(group.responses)], `${name || 'FORMA'}-responses.csv`, { type: 'text/csv;charset=utf-8' });
    const files = [file];
    if (navigator.canShare?.({ files }) && navigator.share) {
      try {
        await navigator.share({ files, title: group.title });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    button.disabled = false;
  }
}

function renderResponse(response, number) {
    const form = response.form_snapshot ?? response.forma_forms;
    const answers = response.answers ?? {};
    const rows = (form?.questions ?? []).map(question => {
      const answer = answers[question.id];
      const label = responseAnswerLabel(question, answer);
      return `<div class="response-answer">
        <dt>${escapeHtml(question.title)}</dt>
        <dd>${responseAttachment(response.id, question.id, answer, label)}</dd>
      </div>`;
    });
    const knownIds = new Set((form?.questions ?? []).map(question => String(question.id)));
    for (const [id, answer] of Object.entries(answers)) {
      if (knownIds.has(id) || answer === '' || answer == null) continue;
      rows.push(`<div class="response-answer"><dt>${translate('سؤال لم يعد موجودًا')}</dt><dd>${responseAttachment(response.id, id, answer, String(answer))}</dd></div>`);
    }
    return `<details class="response-details">
      <summary>
        <strong>${translate('الرد رقم')} ${number}</strong>
        <time datetime="${escapeHtml(response.submitted_at)}">${new Date(response.submitted_at).toLocaleString(locale)}</time>
      </summary>
      <div class="response-body">
        ${form?.welcome ? `<h3>${escapeHtml(form.welcome)}</h3>` : ''}
        ${form?.description ? `<p>${escapeHtml(form.description)}</p>` : ''}
        ${response.form_snapshot ? '' : `<p class="response-note">${translate('هذا الرد سابق لحفظ نسخة الاستبيان، وقد تظهر الأسئلة بصيغتها الحالية.')}</p>`}
        ${rows.length ? `<dl>${rows.join('')}</dl>` : `<p>${translate('لا توجد إجابات في هذا الرد.')}</p>`}
      </div>
    </details>`;
}

function responseAttachment(responseId, questionId, value, label) {
  if (typeof value?.attachment_name !== 'string') return escapeHtml(label);
  return `<button type="button" class="btn soft attachment-download" data-attachment-response="${escapeHtml(responseId)}"
    data-attachment-question="${escapeHtml(String(questionId))}">${translate('تنزيل المرفق')} · <bdi>${escapeHtml(value.attachment_name)}</bdi></button>`;
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-attachment-response]');
  if (!button || button.disabled) return;
  button.disabled = true;
  try {
    const { data, error } = await backend.from('forma_response_attachments')
      .select('file_name,file_base64')
      .eq('response_id', button.dataset.attachmentResponse)
      .eq('question_id', button.dataset.attachmentQuestion).single();
    if (error) throw error;
    const bytes = Uint8Array.from(atob(data.file_base64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = data.file_name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    reportDatabaseError(error);
  } finally {
    button.disabled = false;
  }
});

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
    if (signingUp && !data.session) {
      if (!$('#authDialog').open || authMode !== 'signup') return;
      const title = $('#authTitle');
      title.textContent = translate('تم إرسال رابط التحقق');
      $('#authDesc').textContent = translate('تحقق من بريدك ({email}). افتح رابط التأكيد لإكمال إنشاء حسابك، ثم سجّل الدخول.')
        .replace('{email}', () => `\u2068${email}\u2069`);
      $('#authPassword').value = '';
      $('#authForm').hidden = true;
      $('#authSwitch').innerHTML = `<button type="button" class="btn primary full" data-auth-mode="login">${translate('تسجيل الدخول')}</button>`;
      title.tabIndex = -1;
      title.focus();
      return;
    }
    account = data.session.user;
    event.target.reset();
    $('#authDialog').close();
    enterApp({ animate: true });
    await loadForms();
  } catch (error) {
    showAuthError(error);
  } finally {
    submit.disabled = false;
  }
});
function syncBuilderTitle() {
  const field = $('#formTitle');
  if (/[\r\n]/.test(field.value)) field.value = field.value.replace(/[\r\n]+/g, ' ');
  field.parentElement.dataset.title = field.value;
  $('#builderCanvasTitle').textContent = field.value;
}

$('#formTitle').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
});

$('#builderDialog').addEventListener('input', event => {
  if (event.target === coverInput) return;
  if (event.target.id === 'formTitle') syncBuilderTitle();
  markBuilderDirty();
  const { qTitle, choiceQuestion, choiceIndex, qRequired } = event.target.dataset;
  const question = questions.find(item => String(item.id) === (qTitle ?? choiceQuestion ?? qRequired));
  if (!question) return;
  if (qTitle) question.title = event.target.value;
  if (choiceQuestion) {
    const options = question.options ??= [...defaultOptions];
    options[Number(choiceIndex)] = event.target.value;
  }
  if (qRequired) question.required = event.target.checked;
});
function readAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, base64: reader.result.split(',')[1] });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const submissionProgress = $('#submissionProgress');
submissionProgress.addEventListener('cancel', event => event.preventDefault());

function readBrowserReceipt(id) {
  try { return localStorage.getItem(`forma_reply:${id}`) === 'sent'; }
  catch { return false; }
}

function browserResponseToken(id) {
  const key = `forma_reply_token:${id}`;
  const previous = localStorage.getItem(key);
  if (previous) return previous;
  const token = crypto.randomUUID();
  localStorage.setItem(key, token);
  return token;
}

function rememberResponse(id) {
  try { localStorage.setItem(`forma_reply:${id}`, 'sent'); } catch {}
}

function showSubmissionConfirmation(alreadySent = false) {
  const confirmation = document.createElement('section');
  confirmation.className = 'submission-confirmation';
  const check = document.createElement('span');
  check.className = 'submission-check';
  check.setAttribute('aria-hidden', 'true');
  check.textContent = '✓';
  const title = document.createElement('h1');
  title.textContent = translate(alreadySent ? 'سبق إرسال رد لهذا النموذج.' : 'تم إرسال إجابتك.');
  title.tabIndex = -1;
  const thanks = document.createElement('p');
  thanks.textContent = translate('شكرًا لك');
  confirmation.append(check, title, thanks);
  $('#sharedFormContent').replaceChildren(confirmation);
  title.focus();
}

function submissionErrorMessage(error, hasFileQuestion, singleResponse) {
  if (error?.code === 'PGRST202' && hasFileQuestion) return 'رفع المرفقات غير متاح لهذا النموذج حاليًا.';
  if (error?.code === 'PGRST202' && singleResponse) return 'إعداد الرد الواحد غير متاح لهذا النموذج حاليًا.';
  if (error?.message === 'Form is not accepting responses') return 'هذا النموذج مغلق ولا يستقبل ردودًا.';
  if (error?.message === 'Required answer is missing') return 'أكمل جميع الأسئلة الإلزامية قبل الإرسال.';
  return 'تعذر إرسال الإجابات. حاول مرة أخرى.';
}

async function submitPreview(event) {
  event.preventDefault();
  if (sharedForm) {
    const button = $('button[type="submit"]', event.target);
    if (button.disabled) return;
    button.disabled = true;
    const status = $('.preview-status', event.target);
    status.textContent = '';
    const fields = [...new FormData(event.target)].map(([name, value]) => [name.slice(7), value]);
    const files = fields.filter(([, value]) => value instanceof File && value.name);
    const allowed = ['application/pdf', 'image/png', 'image/jpeg'];
    if (files.some(([, file]) => !allowed.includes(file.type) || !file.size || [...file.name].length > 180)
        || files.reduce((total, [, file]) => total + file.size, 0) > 2097152) {
      button.disabled = false;
      status.textContent = translate('تحقق من نوع المرفقات وحجمها قبل الإرسال.');
      return;
    }
    const hasFileQuestion = sharedForm.questions.some(question => question.type === 'file');
    const singleResponse = sharedForm.allow_multiple_responses === false;
    submissionProgress.showModal();
    let repeated = false;
    try {
      const payload = { form_uuid: sharedForm.id, submitted_answers: Object.fromEntries(fields.filter(([, v]) => typeof v === 'string')) };
      if (hasFileQuestion) {
        payload.submitted_files = Object.fromEntries(await Promise.all(files.map(async ([id, file]) => [id, await readAttachment(file)])));
      }
      let method = hasFileQuestion ? 'forma_submit_with_attachments' : 'forma_submit_response';
      if (singleResponse) {
        method = 'forma_submit_from_browser';
        payload.submitted_files ??= null;
        payload.browser_token = browserResponseToken(sharedForm.id);
      }
      const { error } = await backend.rpc(method, payload);
      repeated = singleResponse && error?.code === '23505'
        && (error.message ?? '').includes('forma_single_response_per_browser');
      if (error && !repeated) throw error;
    } catch (error) {
      console.error(error);
      button.disabled = false;
      status.textContent = translate(submissionErrorMessage(error, hasFileQuestion, singleResponse));
      return;
    } finally {
      submissionProgress.close();
    }
    if (singleResponse) rememberResponse(sharedForm.id);
    showSubmissionConfirmation(repeated);
    return;
  }
  $('.preview-status', event.target).textContent = translate('نجح التحقق من الإجابات في المعاينة.');
}
$('#livePreview').addEventListener('submit', submitPreview);
$('#sharedFormContent').addEventListener('submit', submitPreview);
$('#searchForms').addEventListener('input', event => renderDashboard(event.target.value));
$('#builderDialog').addEventListener('cancel', event => {
  event.preventDefault();
  if (questionPicker.open && !$('#builderQuestionsPane').hidden) {
    questionPicker.open = false;
    $('summary', questionPicker).focus();
    return;
  }
  closeBuilder();
});
const shareParams = new URL(location.href).searchParams;
const sharedId = shareParams.get('form') ?? decodeFormId(shareParams.get('f'));
if (shareParams.has('form') || shareParams.has('f')) {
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
