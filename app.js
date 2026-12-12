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
// Share links with a per-form preview image. Set to the Cloudflare Worker address once it is deployed,
// for example 'https://forma-share.example.workers.dev'. Empty keeps the plain site link.
const shareBaseUrl = 'https://forma-share.fahralsharif.workers.dev';
let account = null;
let landingDestination = null;
let landingTemplate = null;
let workspaceAppearance = 'light';
try {
  const preference = localStorage.getItem('forma_workspace_appearance');
  if (['light', 'dark', 'system'].includes(preference)) workspaceAppearance = preference;
  else if (localStorage.getItem('forma_workspace_dark') === 'true') workspaceAppearance = 'dark';
} catch {}
const systemAppearance = matchMedia('(prefers-color-scheme: dark)');
function applyWorkspaceAppearance() {
  $('#appView').classList.toggle('workspace-dark', workspaceAppearance === 'dark'
    || (workspaceAppearance === 'system' && systemAppearance.matches));
}
systemAppearance.addEventListener('change', applyWorkspaceAppearance);

function user() {
  if (!account) return null;
  return { name: account.user_metadata?.name || account.email.split('@')[0], email: account.email };
}

async function signOut() {
  if (!backend) return;
  const { error } = await backend.auth.signOut();
  if (error) toast(translate('تعذّر تسجيل الخروج.'));
  else location.reload();
}

function confirmSignOut() {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'signOutTitle');
  dialog.setAttribute('aria-describedby', 'signOutMessage');
  dialog.innerHTML = `<form method="dialog" class="settings-edit">
    <h2 id="signOutTitle">${translate('تسجيل الخروج')}</h2>
    <p id="signOutMessage">${translate('هل تريد تسجيل الخروج من حسابك؟')}</p>
    <div class="signout-actions"><button class="btn soft" value="cancel" autofocus>${translate('إلغاء')}</button>
      <button class="btn primary" value="confirm">${translate('تسجيل الخروج')}</button></div>
  </form>`;
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'confirm') signOut();
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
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
  applyWorkspaceAppearance();
  $('#sidebarLanguage').append($('#languagePicker'));

  const firstName = displayFirstName(profile.name);
  $('#userName').textContent = profile.name || translate('مستخدم FORMA');
  $('#userEmail').textContent = profile.email;
  $('#helloName').textContent = firstName;
  $('#helloName').dir = 'auto';
  $('#userEmail').dir = 'ltr';
  $('#avatar').textContent = firstName[0] || 'F';
  $('#sidebarMenuName').textContent = $('#userName').textContent;
  showWorkspaceTab($('.side-links [data-tab="forms"]'));
  loadWorkspaces().catch(console.error);
  const access = loadPlatformAccess().catch(console.error);
  if (new URLSearchParams(location.search).get('billing') === 'return' || landingDestination === 'settings') {
    showWorkspaceTab($('.side-links [data-tab="settings"]'));
  } else if (landingDestination === 'support') {
    access.then(() => showWorkspaceTab($('.side-links [data-tab="support"]'))).catch(console.error);
  }
  landingDestination = null;
  if (landingTemplate) {
    const template = landingTemplate;
    landingTemplate = null;
    requestFormName(translate(template), template);
  }
}

function displayFirstName(name) {
  return (name?.trim() || translate('مستخدم')).split(/\s+/)[0]
    .replace(/^[A-Z]{2,}$/, first => first[0] + first.slice(1).toLowerCase());
}

let platformAccess = false;
const workspaceIcons = {
  forms: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  responses: 'M4 5h16v12H9l-5 4z M8 9h8 M8 13h5',
  templatesApp: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M20 21v-2a4 4 0 0 0-2.5-3.7 M17 3.3a4 4 0 0 1 0 7.4',
  ownerAdmin: 'M12 3l8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6z M9 12l2 2 4-4',
  support: 'M4 13v-1a8 8 0 0 1 16 0v1 M4 12h3v6H4z M17 12h3v6h-3z M20 18a3 3 0 0 1-3 3h-4',
  settings: 'M5 5v14 M12 5v14 M19 5v14 M2.5 9h5 M9.5 15h5 M16.5 10h5',
};
const nav = $('#homeNavigation');
const homeMenu = $('#homeMobileMenu');
const homeNavMedia = matchMedia('(max-width: 800px)');
function placeLandingLanguage() {
  if ($('#homeView').classList.contains('hidden')) return;
  const language = $('#languagePicker');
  if (homeNavMedia.matches) $('#mobileLanguage').append(language);
  else {
    homeMenu.open = false;
    $('.nav-actions', nav).prepend(language);
  }
}
placeLandingLanguage();
homeNavMedia.addEventListener('change', placeLandingLanguage);
homeMenu.addEventListener('click', event => {
  if (event.target.closest('a,button[data-action]')) homeMenu.open = false;
});
document.addEventListener('click', event => {
  if (homeMenu.open && !homeMenu.contains(event.target)) homeMenu.open = false;
});
homeMenu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || !homeMenu.open) return;
  event.preventDefault();
  homeMenu.open = false;
  $('summary', homeMenu).focus();
});
$('#footerYear').textContent = String(new Date().getFullYear());
const updateLandingNav = () => nav.classList.toggle('is-scrolled', window.scrollY > 12);
window.addEventListener('scroll', updateLandingNav, { passive: true });
updateLandingNav();
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('landing-enter');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .1 });
  $$('#homeView .section, #homeView #formaFaq').forEach(section => reveal.observe(section));
}
const landingLinks = $$('#homeNavigation nav a');
for (const link of landingLinks) {
  link.addEventListener('click', () => {
    landingLinks.forEach(item => item.removeAttribute('aria-current'));
    link.setAttribute('aria-current', 'location');
  });
}

$('#landingDemo').addEventListener('submit', event => {
  event.preventDefault();
  $('[role="status"]', event.currentTarget).textContent = translate('تمت التجربة. هذا الرد التجريبي لا يُحفظ.');
  const selected = $('input[name="rating"]:checked', event.currentTarget);
  if (selected) {
    $('#demoResponseCount').textContent = new Intl.NumberFormat(locale).format(1);
    $('#demoSelectedResponse').textContent = selected.parentElement.textContent.trim();
  }
});
$('#landingDemo').addEventListener('change', event => {
  $('[role="status"]', event.currentTarget).textContent = '';
});

$('#homeView').addEventListener('click', event => {
  const plan = event.target.closest('[data-landing-plan]');
  const support = event.target.closest('[data-landing-support]');
  const template = event.target.closest('[data-landing-template]');
  if (plan || support) {
    landingDestination = plan ? 'settings' : 'support';
    showAuth('login');
  }
  if (template) {
    landingTemplate = template.dataset.landingTemplate;
    showAuth();
  }
});
for (const tab of $$('.side-links [data-tab]')) {
  tab.dataset.label = tab.textContent.trim();
  tab.setAttribute('aria-label', tab.dataset.label);
  tab.title = tab.dataset.label;
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(svgNamespace, 'svg');
  const path = document.createElementNS(svgNamespace, 'path');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.setAttribute('class', 'workspace-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  path.setAttribute('d', workspaceIcons[tab.dataset.tab]);
  icon.append(path);
  const label = document.createElement('span');
  label.className = 'workspace-tab-label';
  label.textContent = tab.dataset.label;
  tab.replaceChildren(icon, label);
}
const logoutButton = $('#sidebarAccountMenu [data-action="logout"]');
logoutButton.setAttribute('aria-label', translate('تسجيل الخروج'));
logoutButton.title = translate('تسجيل الخروج');
logoutButton.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 21H5V3h9v5m0 8v5m-5-9h12m-4-4 4 4-4 4"/></svg>');
$('.side-links').id = 'workspaceNavigation';
const navigationToggle = document.createElement('button');
navigationToggle.type = 'button';
navigationToggle.className = 'btn soft workspace-menu';
navigationToggle.innerHTML = '<svg class="workspace-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/></svg>';
navigationToggle.setAttribute('aria-label', translate('القائمة'));
navigationToggle.title = translate('القائمة');
navigationToggle.setAttribute('aria-controls', 'workspaceNavigation');
const mobileNavigation = matchMedia('(max-width: 800px)');
navigationToggle.setAttribute('aria-expanded', String(!mobileNavigation.matches));
$('.sidebar .brand').after(navigationToggle);
navigationToggle.addEventListener('click', () => {
  if (!mobileNavigation.matches) {
    const compact = $('#appView').classList.toggle('workspace-compact');
    navigationToggle.setAttribute('aria-expanded', String(!compact));
    try { localStorage.setItem('forma_sidebar_compact', String(compact)); } catch {}
    return;
  }
  const open = $('.sidebar').classList.toggle('navigation-open');
  navigationToggle.setAttribute('aria-expanded', String(open));
});

$('.sidebar-plan [data-open-plans]').addEventListener('click', () => {
  showWorkspaceTab($('.side-links [data-tab="settings"]'));
  $('[data-settings-jump="subscription"]')?.click();
});
const sidebarMenu = $('#sidebarAccountMenu');
const sidebarAccount = $('#sidebarAccount');
try { $('#appView').classList.toggle('workspace-compact', localStorage.getItem('forma_sidebar_compact') === 'true'); } catch {}
sidebarMenu.addEventListener('beforetoggle', event => {
  sidebarAccount.setAttribute('aria-expanded', String(event.newState === 'open'));
  if (event.newState !== 'open') return;
  const box = sidebarAccount.getBoundingClientRect();
  const left = document.documentElement.dir === 'rtl' ? box.right - 248 : box.left;
  sidebarMenu.style.left = Math.max(8, Math.min(innerWidth - 256, left)) + 'px';
  sidebarMenu.style.bottom = Math.max(8, innerHeight - box.top + 8) + 'px';
});
window.addEventListener('resize', () => sidebarMenu.hidePopover());
sidebarMenu.addEventListener('click', event => {
  if (event.target.closest('[data-action="logout"]')) sidebarMenu.hidePopover();
});

function showWorkspaceTab(tab) {
  if (!tab || tab.classList.contains('hidden') || (teamWorkspace && ['users', 'ownerAdmin'].includes(tab.dataset.tab))) return;
  const views = {
    forms: () => renderDashboard($('#searchForms').value),
    responses: showResponses, templatesApp: showTemplates, users: showUsers,
    ownerAdmin: showPlatformDashboard, support: showSupport, settings: showSettings,
  };
  if (!views[tab.dataset.tab]) return;
  for (const item of $$('.side-links [data-tab]')) {
    item.classList.toggle('active', item === tab);
    if (item === tab) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  sidebarMenu.hidePopover();

  const heading = $('#workspacePageTitle');
  heading.textContent = tab.dataset.label;
  heading.tabIndex = -1;
  $('.app-head .search').classList.toggle('hidden', tab.dataset.tab !== 'forms');
  $('#workspaceWelcome').hidden = tab.dataset.tab !== 'forms';
  $('.sidebar').classList.remove('navigation-open');
  navigationToggle.setAttribute('aria-expanded', String(!mobileNavigation.matches && !$('#appView').classList.contains('workspace-compact')));
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  if (document.activeElement !== document.body && !document.querySelector('dialog[open]')) heading.focus({ preventScroll: true });
  Promise.resolve(views[tab.dataset.tab]()).catch(reportDatabaseError);
}

function activeWorkspaceTab() {
  return $('.side-links [aria-current="page"]')?.dataset.tab ?? 'forms';
}

$('#searchForms').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) showWorkspaceTab($('.side-links [data-tab="forms"]'));
});
document.addEventListener('keydown', event => {
  if (event.code === 'KeyN' && !event.repeat && !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
      && account && !$('#appView').classList.contains('hidden') && canInWorkspace('create')
      && !event.target.closest('input,textarea,select,[contenteditable]') && !document.querySelector('dialog[open],#sidebarAccountMenu:popover-open')) {
    event.preventDefault();
    $('.sidebar .new-form').click();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      && !$('#appView').classList.contains('hidden') && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    $('#searchForms').focus();
  }
});
let platformMetric = 'users';
const platformSeries = { users: 'التسجيلات الجديدة', forms: 'النماذج الجديدة', responses: 'الردود الجديدة' };

async function loadPlatformAccess() {
  const userId = account?.id;
  const { data, error } = await backend.rpc('forma_is_platform_owner');
  if (account?.id !== userId) return;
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
    <div class="platform-plot">
      <div class="platform-scale" aria-hidden="true"><bdi>${count.format(max)}</bdi><bdi>0</bdi></div>
      <div class="platform-bars">${days.map(day =>
        `<span tabindex="0" aria-label="${escapeHtml(label(day))} · ${count.format(day[key])}"
          data-tooltip="${escapeHtml(label(day))} · ${count.format(day[key])}"
          style="--bar:${Number(day[key]) / max * 100}%"></span>`
      ).join('')}</div>
    </div>
    <div class="platform-chart-axis" aria-hidden="true"><span>${label(days[0])}</span><span>${label(days.at(-1))}</span></div>
    <details class="platform-daily"><summary>${translate('عرض القيم اليومية')}</summary>
      <table><thead><tr><th scope="col">${translate('تاريخ')}</th><th scope="col">${translate('العدد')}</th></tr></thead>
        <tbody>${days.slice().reverse().map(day => `<tr><th scope="row">${label(day)}</th><td>${count.format(day[key])}</td></tr>`).join('')}</tbody></table>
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
      <div><p>${translate('نظرة عامة على نشاط FORMA')}</p></div>
      <button class="btn soft" data-refresh-platform>${translate('تحديث المؤشرات')}</button>
    </header>
    <div class="platform-kpis">${cards.map(([label, value, sub, subValue]) => `
      <article><h3>${translate(label)}</h3><strong>${count.format(value)}</strong>
      <p>${translate(sub)}${subValue == null ? '' : ` <bdi>${count.format(subValue)}</bdi>`}</p></article>`
    ).join('')}</div>
    <section class="platform-trends">
      <h3>${translate('النمو خلال آخر 30 يومًا')}</h3>
      <p>${translate('مقارنة بالثلاثين يومًا السابقة · توقيت الرياض')}</p>
      <div class="platform-series">${Object.entries(platformSeries).map(([key, label]) => {
        const movement = platformMovement(data.daily, key, data.form_tracking_started_at);
        const change = movement.partial ? translate('بدأ تتبع إنشاء النماذج مؤخرًا')
          : movement.change === null ? ''
          : `${movement.change > 0 ? '↑' : movement.change < 0 ? '↓' : '•'} ${percent.format(movement.change)}`;
        return `<button type="button" data-platform-metric="${key}" aria-pressed="${key === platformMetric}">
          <span>${translate(label)}</span><strong>${count.format(movement.current)}</strong>
          <small dir="auto" class="${movement.partial || movement.change === null ? '' : movement.change < 0 ? 'trend-down' : movement.change > 0 ? 'trend-up' : ''}">${change}</small>
        </button>`;
      }).join('')}</div>
      ${Object.keys(platformSeries).some(key => platformMovement(data.daily, key, data.form_tracking_started_at).change === null)
        ? `<p>${translate('لا توجد بيانات للمقارنة')}</p>` : ''}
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

const supportCategories = { support: 'دعم فني', feedback: 'ملاحظة', idea: 'اقتراح', billing: 'مشكلة في الدفع' };
const supportImageTypes = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const supportColumns = 'id,category,message,created_at,subject,related_form_id,screenshot_type,closed_at,customer_read_at,forma_support_replies(id,body,created_at,author_role)';
const legacySupportColumns = 'id,category,message,created_at,forma_support_replies(id,body,created_at)';
const missingSupportSchema = error => ['42703', 'PGRST204', 'PGRST202'].includes(error?.code);
const supportDateFormat = () => new Intl.DateTimeFormat(locale, {
  day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', calendar: 'gregory', timeZone: 'Asia/Riyadh',
});

function supportReplyForm(id, staff = false) {
  return `<form class="support-form support-reply-form" data-support-reply-form="${escapeHtml(id)}">
    <label>${translate(staff ? 'اكتب ردًا للعميل' : 'أضف ردًا')}
      <textarea name="reply" rows="3" maxlength="3000" required></textarea></label>
    <button class="btn primary" type="submit">${translate('إرسال الرد')}</button>
    <p class="support-status" role="status"></p>
  </form>`;
}

function showSupport() {
  if (platformAccess) return;
  $('#dashboard').innerHTML = `
    <section class="support-view">
      <p class="support-intro">${translate('تواصل مع الدعم وتابع الردود من صفحة رسائلك.')}</p>
      <section class="support-quick" aria-labelledby="supportQuickTitle">
        <h3 id="supportQuickTitle">${translate('إجابات سريعة')}</h3>
        <details><summary>${translate('لماذا لا يفتح رابط النموذج؟')}</summary>
          <p>${translate('إذا تعذّر فتح النموذج، تأكد أنه منشور وأن استقبال الردود مفتوح.')}</p></details>
        <details><summary>${translate('لماذا لا أستطيع تسجيل الدخول؟')}</summary>
          <p>${translate('إذا تعذّر الدخول بعد التسجيل، تحقق من رابط تأكيد البريد.')}</p></details>
      </section>
      <div class="support-layout">
      <form id="supportForm" class="settings-card support-form">
        <fieldset class="support-categories"><legend>${translate('نوع الرسالة')}</legend>
          ${Object.entries(supportCategories).map(([type, label], index) => `<label><input type="radio" name="category" value="${type}" ${index === 0 ? 'checked' : ''}> ${translate(label)}</label>`).join('')}
        </fieldset>
        <label>${translate('الموضوع')}<input name="subject" maxlength="120" required></label>
        <label>${translate('النموذج المتعلق (اختياري)')}<select name="relatedForm"><option value="">—</option></select></label>
        <label>${translate('رسالتك')}<textarea name="message" required maxlength="1000" rows="6" aria-describedby="supportCount supportPrivacy"
          placeholder="${translate('ماذا حدث؟ وماذا توقعت أن يحدث؟')}"></textarea></label>
        <div class="support-message-meta"><small id="supportPrivacy">${translate('تجنّب كتابة كلمات المرور أو البيانات الحساسة.')}</small><output id="supportCount" dir="ltr">0 / 1000</output></div>
        <label>${translate('أرفق لقطة شاشة (اختياري)')}<input name="screenshot" type="file" accept="image/png,image/jpeg,image/webp"></label>
        <p class="support-field-error" role="alert"></p>
        <button type="submit" class="btn primary" disabled>${translate('إرسال الرسالة')}</button>
        <p class="support-status" role="status"></p>
      </form>
      <section class="settings-card support-history">
        <h3>${translate('رسائلي وردود الدعم')}</h3>
        <div id="supportHistory"></div>
      </section>
      </div>
    </section>`;
  const form = $('#supportForm');
  form.addEventListener('input', () => syncSupportForm(form));
  form.addEventListener('change', () => syncSupportForm(form));
  backend.from('forma_forms').select('id,title').eq('owner_id', account.id).order('title').then(({ data }) => {
    if (!form.isConnected || !data?.length) return;
    form.elements.relatedForm.append(...data.map(item => new Option(item.title, item.id)));
  });
  loadSupportHistory().catch(reportDatabaseError);
}

function syncSupportForm(form) {
  const { subject, message, screenshot } = form.elements;
  const file = screenshot.files[0];
  const invalidFile = file && (!supportImageTypes[file.type] || !file.size || file.size > 512 * 1024);
  screenshot.setAttribute('aria-invalid', String(Boolean(invalidFile)));
  $('.support-field-error', form).textContent = invalidFile ? translate('اختر صورة PNG أو JPG أو WebP لا تتجاوز 512 كيلوبايت.') : '';
  $('#supportCount', form).textContent = `${message.value.length} / 1000`;
  $('button[type="submit"]', form).disabled = Boolean(form.dataset.sending || invalidFile || !subject.value.trim() || !message.value.trim());
}

function renderSupportReplies(replies) {
  const date = supportDateFormat();
  return [...replies].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
    .map(reply => `<article class="support-reply ${reply.author_role === 'customer' ? 'support-customer-message' : ''}">
      <header><strong>${translate(reply.author_role === 'customer' ? 'العميل' : 'رد إدارة FORMA')}</strong><time dir="auto">${date.format(new Date(reply.created_at))}</time></header>
      <p dir="auto">${escapeHtml(reply.body)}</p>
    </article>`).join('');
}

function renderSupportTicket(ticket, staff = false, enhanced = true, open = false) {
  const replies = ticket.forma_support_replies ?? [];
  const ordered = [...replies].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const latestStaff = ordered.findLast(reply => reply.author_role !== 'customer');
  const unread = !staff && enhanced && latestStaff && (!ticket.customer_read_at || latestStaff.created_at > ticket.customer_read_at);
  const replied = ordered.length && ordered.at(-1).author_role !== 'customer';
  const state = ticket.closed_at ? 'مغلقة' : replied ? 'تم الرد' : 'قيد المراجعة';
  const id = escapeHtml(ticket.id);
  const category = translate(supportCategories[ticket.category] ?? supportCategories.support);
  const date = supportDateFormat().format(new Date(ticket.created_at));
  return `<details class="support-message support-ticket" data-ticket-id="${id}" ${open ? 'open' : ''}
      ${unread ? `data-unread-until="${escapeHtml(latestStaff.created_at)}"` : ''}>
    <summary>
      <span class="support-ticket-title"><strong dir="auto">${escapeHtml(ticket.subject || category)}</strong>
        <span class="support-ticket-meta"><bdi>#${id.slice(0, 8)}</bdi><time dir="auto">${date}</time></span>
      </span>
      <span class="status-badge support-ticket-state ${replied && !ticket.closed_at ? 'is-verified' : ''} ${unread ? 'is-unread' : ''}">${translate(state)}</span>
      <span class="support-ticket-chevron" aria-hidden="true"></span>
      <span class="inbox-preview" dir="auto">${escapeHtml(ticket.message.slice(0, 120))}</span>
    </summary>
    ${staff ? `<p><bdi>${escapeHtml(ticket.sender_email)}</bdi> · ${category}</p>` : ''}
    <div class="support-thread">
      <article class="support-reply support-customer-message"><header><strong>${translate('العميل')}</strong><time dir="auto">${date}</time></header>
        <p dir="auto">${escapeHtml(ticket.message)}</p>
        ${ticket.screenshot_type ? `<button class="btn soft" type="button" data-ticket-image="${id}">${translate('تنزيل لقطة الشاشة')}</button>` : ''}
        ${ticket.related_form_id ? `<small>${translate('معرّف النموذج')} <bdi>${escapeHtml(ticket.related_form_id)}</bdi></small>` : ''}
      </article>
      ${renderSupportReplies(ordered)}
    </div>
    ${!ticket.closed_at && (staff || enhanced) ? supportReplyForm(ticket.id, staff) : ''}
    <div class="support-ticket-actions">
      ${enhanced && !ticket.closed_at ? `<button type="button" class="btn soft" data-close-ticket="${id}">${translate('إغلاق التذكرة')}</button>` : ''}
      ${staff && !ticket.read_at ? `<button type="button" class="btn soft" data-support-read="${id}">${translate('تحديد كمقروءة')}</button>` : ''}
      ${staff ? `<span class="support-read-state status-badge ${ticket.read_at ? '' : 'is-unread'}">${translate(ticket.read_at ? 'مقروءة' : 'جديدة')}</span>` : ''}
    </div>
  </details>`;
}

async function loadSupportHistory(page = 0, openId = null) {
  const history = $('#supportHistory');
  if (!history || platformAccess) return;
  history.setAttribute('aria-busy', 'true');
  const pageSize = 20;
  history.dataset.page = page;
  const readPage = columns => backend.from('forma_support_messages')
    .select(columns)
    .eq('sender_id', account.id)
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize);
  let enhanced = true;
  let result = await readPage(supportColumns);
  if (missingSupportSchema(result.error)) {
    enhanced = false;
    result = await readPage(legacySupportColumns);
  }
  if (!history.isConnected || Number(history.dataset.page) !== page) return;
  const { data, error } = result;
  history.removeAttribute('aria-busy');
  if (error) {
    history.textContent = translate('تعذّر تحميل رسائل الدعم.');
    return;
  }
  history.innerHTML = data.slice(0, pageSize).map(ticket => renderSupportTicket(ticket, false, enhanced, ticket.id === openId)).join('')
    + (data.length ? '' : `<p class="support-empty">${translate('لا توجد رسائل بعد. إذا واجهت مشكلة اكتب لنا.')}</p>`) + `
    <div class="support-pagination">
      ${page > 0 ? `<button class="btn soft" data-support-history-page="${page - 1}">${translate('السابق')}</button>` : ''}
      ${data.length > pageSize ? `<button class="btn soft" data-support-history-page="${page + 1}">${translate('التالي')}</button>` : ''}
    </div>`;
}

$('#dashboard').addEventListener('toggle', async event => {
  const ticket = event.target;
  if (!ticket.matches?.('[data-unread-until]') || !ticket.open || platformAccess) return;
  const { data, error } = await backend.rpc('forma_support_mark_customer_read', {
    ticket_id: ticket.dataset.ticketId, seen_until: ticket.dataset.unreadUntil,
  });
  if (!error && data) {
    delete ticket.dataset.unreadUntil;
    $('.support-ticket-state', ticket).classList.remove('is-unread');
  }
}, true);

$('#dashboard').addEventListener('click', event => {
  const button = event.target.closest('[data-support-history-page]');
  if (button) loadSupportHistory(Number(button.dataset.supportHistoryPage)).catch(reportDatabaseError);
});

$('#dashboard').addEventListener('click', async event => {
  const button = event.target.closest('[data-close-ticket],[data-ticket-image]');
  if (!button || button.disabled) return;
  const ticket = button.closest('[data-ticket-id]');
  const id = ticket.dataset.ticketId;
  if (button.hasAttribute('data-close-ticket') && button.dataset.confirm !== 'true') {
    button.dataset.confirm = 'true';
    button.textContent = translate('تأكيد إغلاق التذكرة');
    return;
  }
  button.disabled = true;
  try {
    if (button.hasAttribute('data-ticket-image')) {
      const { data, error } = await backend.from('forma_support_messages')
        .select('screenshot_base64,screenshot_type').eq('id', id).single();
      if (error) throw error;
      const extension = supportImageTypes[data.screenshot_type];
      if (!extension || !data.screenshot_base64) throw new Error('Screenshot unavailable');
      const bytes = Uint8Array.from(atob(data.screenshot_base64), char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `forma-support-${id.slice(0, 8)}.${extension}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    const { data, error } = await backend.rpc('forma_support_close', { ticket_id: id });
    if (error) throw error;
    if (!data) throw new Error('Ticket unavailable');
    const badge = $('.support-ticket-state', ticket);
    badge.textContent = translate('مغلقة');
    badge.classList.remove('is-verified');
    $('summary', ticket).focus();
    $('.support-reply-form', ticket)?.remove();
    button.remove();
    toast(translate('تم إغلاق التذكرة.'));
  } catch (error) {
    console.error(error);
    toast(translate('تعذّر إكمال الإجراء.'));
  } finally {
    button.disabled = false;
  }
});

$('#dashboard').addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-support-reply-form]')) return;
  event.preventDefault();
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
    const ticketId = form.dataset.supportReplyForm;
    const { data, error } = await backend.from('forma_support_replies')
      .insert({ message_id: ticketId, body })
      .select('id,body,created_at').single();
    if (error) throw error;
    const card = form.closest('.support-message');
    $('.support-thread', card).insertAdjacentHTML('beforeend', renderSupportReplies([{ ...data, author_role: platformAccess ? 'support' : 'customer' }]));
    const badge = $('.support-ticket-state', card);
    if (badge) {
      badge.textContent = translate(platformAccess ? 'تم الرد' : 'قيد المراجعة');
      badge.classList.toggle('is-verified', platformAccess);
    }
    if (field.value.trim() === body) field.value = '';
    status.dataset.state = 'success';
    status.textContent = translate(platformAccess ? 'تم إرسال الرد إلى حساب العميل.' : 'تم إرسال الرد.');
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
  const subject = form.elements.subject.value.trim();
  const message = form.elements.message.value.trim();
  const status = $('.support-status', form);
  if (!message || !subject) {
    status.dataset.state = 'error';
    status.textContent = translate('اكتب رسالتك قبل الإرسال.');
    (subject ? form.elements.message : form.elements.subject).focus();
    return;
  }
  button.disabled = true;
  form.dataset.sending = 'true';
  status.dataset.state = 'pending';
  status.textContent = translate('جارٍ إرسال الرسالة…');
  try {
    const file = form.elements.screenshot.files[0];
    const screenshot = file ? await readAttachment(file) : null;
    const { error } = await backend.from('forma_support_messages').insert({
      category: form.elements.category.value,
      subject,
      message,
      related_form_id: form.elements.relatedForm.value || null,
      screenshot_base64: screenshot?.base64 ?? null,
      screenshot_type: screenshot?.type ?? null,
    });
    if (error) throw error;
    if (form.isConnected) form.reset();
    status.dataset.state = 'success';
    status.textContent = translate('وصلت رسالتك إلى إدارة FORMA.');
    if (form.isConnected) loadSupportHistory().catch(reportDatabaseError);
  } catch (error) {
    console.error(error);
    status.dataset.state = 'error';
    status.textContent = translate(missingSupportSchema(error)
      ? 'تحتاج محادثات الدعم إلى تحديث قاعدة البيانات.' : 'تعذّر إرسال الرسالة. حاول مرة أخرى.');
  } finally {
    delete form.dataset.sending;
    if (form.isConnected) syncSupportForm(form);
  }
});

function mountSupportInbox(panel) {
  const inbox = document.createElement('section');
  inbox.className = 'support-inbox';
  inbox.innerHTML = `<h3>${translate('صندوق رسائل الدعم والملاحظات')}</h3>
    <label class="inbox-filter">${translate('التصنيف')} <select>
      <option value="">${translate('الكل')}</option>
      ${Object.entries(supportCategories).map(([key, label]) => `<option value="${key}">${translate(label)}</option>`).join('')}
    </select></label><div class="support-inbox-list"></div>`;
  panel.append(inbox);
  loadSupportInbox(inbox, 0);
  $('.inbox-filter select', inbox).addEventListener('change', () => loadSupportInbox(inbox, 0));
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
      $('.support-read-state', card).classList.remove('is-unread');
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
  const category = $('.inbox-filter select', inbox).value;
  const requestId = String(Number(list.dataset.requestId || 0) + 1);
  list.dataset.requestId = requestId;
  list.tabIndex = -1;
  list.setAttribute('aria-busy', 'true');
  for (const button of list.querySelectorAll('button')) button.disabled = true;
  try {
    const readPage = columns => {
      let query = backend.from('forma_support_messages').select(`sender_email,read_at,${columns}`);
      if (category) query = query.eq('category', category);
      return query.order('created_at', { ascending: false }).order('id', { ascending: false })
        .range(page * pageSize, (page + 1) * pageSize);
    };
    let enhanced = true;
    let result = await readPage(supportColumns);
    if (missingSupportSchema(result.error)) {
      enhanced = false;
      result = await readPage(legacySupportColumns);
    }
    const { data, error } = result;
    if (!list.isConnected || list.dataset.requestId !== requestId) return;
    if (error) throw error;
    list.innerHTML = data.slice(0, pageSize).map(ticket => renderSupportTicket(ticket, true, enhanced)).join('')
      + (data.length ? '' : `<p>${translate('لا توجد رسائل هنا.')}</p>`) + `
      <div class="support-pagination">
        ${page > 0 ? `<button class="btn soft" data-support-page="${page - 1}">${translate('السابق')}</button>` : ''}
        ${data.length > pageSize ? `<button class="btn soft" data-support-page="${page + 1}">${translate('التالي')}</button>` : ''}
      </div>`;
  } catch (error) {
    if (list.dataset.requestId !== requestId) return;
    console.error(error);
    list.innerHTML = `<p role="alert">${translate('تعذّر تحميل رسائل الدعم.')}</p><button class="btn soft" data-support-page="${page}">${translate('إعادة المحاولة')}</button>`;
  } finally {
    if (list.dataset.requestId === requestId) list.removeAttribute('aria-busy');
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
  viewingArchive = false;
  $('#searchForms').value = '';
  showWorkspaceTab($('.side-links [data-tab="forms"]'));
  await loadForms();
});
let viewingArchive = false;

function renderDashboard(filter = '') {
  const normalizedFilter = filter.trim().toLocaleLowerCase(locale);
  const forms = cloudForms.filter(form => Boolean(form.archived_at) === viewingArchive
    && form.title.toLocaleLowerCase(locale).includes(normalizedFilter))
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  const count = new Intl.NumberFormat(locale);
  const responses = cloudForms.reduce((sum, form) => sum + (form.responses || 0), 0);
  const stats = [
    ['إجمالي النماذج', cloudForms.length, 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6'],
    ['النماذج المنشورة', cloudForms.filter(form => form.published).length, 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M8 12l2.5 2.5L16 9'],
    ...(canInWorkspace('responses') ? [['إجمالي الردود', responses, 'M4 5h16v12H9l-5 4z M8 9h8 M8 13h5']] : []),
  ];

  $('#dashboard').innerHTML = `
    <section class="forms-dashboard">
      ${cloudForms.length < 3 ? `<section class="new-form-section">
        <h2>${translate('ابدأ نموذجًا جديدًا')}</h2>
        <button class="new-form-tile" data-action="newForm"><span aria-hidden="true">+</span>${translate('نموذج فارغ')}</button>
        <button type="button" class="btn soft" data-open-templates>${translate('القوالب')}</button>
      </section>` : ''}
      <ul class="forms-counts dashboard-counts">${stats.map(([label, value, icon]) => `
        <li><span class="dashboard-count-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${icon}"/></svg></span>
          <div><strong><bdi>${count.format(value)}</bdi></strong><span>${translate(label)}</span></div></li>
      `).join('')}</ul>
      <header class="forms-head recent-forms-head">
        <h2>${translate(viewingArchive ? 'الأرشيف' : 'أحدث النماذج')}</h2>
        <button class="btn soft" type="button" data-toggle-archive>${translate(viewingArchive ? 'نماذجي' : 'الأرشيف')}</button>
      </header>
      ${forms.length ? `<div class="forms-grid ${forms.length === 1 ? 'single-form-grid' : ''}">${forms.map(form => {
        const closed = form.closes_at && new Date(form.closes_at) <= new Date();
        const state = !form.published ? 'مسودة' : closed ? 'مغلق' : 'منشور';
        const metrics = [
          ...(canInWorkspace('responses') ? [['الردود', form.responses ?? 0]] : []),
          ['الأسئلة', form.questions.length],
          ...(form.questions.some(question => question.required) && form.questions.some(question => !question.required)
            ? [['أسئلة إلزامية', form.questions.filter(question => question.required).length]] : []),
        ];
        return `<article class="form-card dashboard-form">
          <dl class="form-card-metrics">
            ${metrics.map(([label, value]) => `<div><dt>${translate(label)}</dt><dd>${count.format(value)}</dd></div>`).join('')}
          </dl>
          <header><h3 dir="auto">${escapeHtml(form.title)}</h3><span class="form-state ${form.published && !closed ? 'is-open' : ''}">${translate(state)}</span></header>
          <p>${translate('آخر تعديل')} <time datetime="${escapeHtml(form.updated_at)}">${formatWorkspaceDate(form.updated_at)}</time></p>
          ${canInWorkspace('responses') && responses && cloudForms.filter(item => item.responses > 0).length > 1 ? `<label class="form-response-share">${translate('حصة النموذج من الردود')}
            <progress max="${responses}" value="${form.responses ?? 0}"></progress></label>` : ''}
          <div class="form-actions dashboard-actions">
            <button type="button" class="dashboard-edit" data-edit="${form.id}">${translate('تعديل')}</button>
            <button type="button" class="dashboard-preview" data-preview="${form.id}">${translate('معاينة')}</button>
            ${form.published ? `<button type="button" data-copy-published="${form.id}">${translate('نسخ الرابط')}</button>` : ''}
            ${form.published || canInWorkspace('delete') || canInWorkspace('create') || canInWorkspace('edit') ? `<details class="form-menu">
              <summary aria-label="${translate('المزيد')}">⋯</summary>
              <div class="form-menu-content">
                ${form.published ? `<button type="button" data-share-form="${form.id}">${translate('مشاركة النموذج')}</button>` : ''}
                ${canInWorkspace('create') ? `<button type="button" data-duplicate-form="${form.id}">${translate('تكرار النموذج')}</button>` : ''}
                ${canInWorkspace('edit') ? `<button type="button" data-archive-form="${form.id}">${translate(form.archived_at ? 'استعادة من الأرشيف' : 'أرشفة النموذج')}</button>` : ''}
                ${canInWorkspace('delete') ? `<button type="button" class="delete-form" data-delete-form="${form.id}">${translate('حذف النموذج')}</button>` : ''}
              </div>
            </details>` : ''}
          </div>
        </article>`;
      }).join('')}</div>` : `<div class="empty"><p>${translate(normalizedFilter ? 'لا توجد نتائج مطابقة.' : 'لا توجد نماذج بعد.')}</p></div>`}
    </section>`;
}

function formatWorkspaceDate(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium', timeStyle: 'short', calendar: 'gregory',
  }).format(date) : '—';
}

$('#dashboard').addEventListener('click', async event => {
  if (event.target.closest('[data-toggle-archive]')) {
    viewingArchive = !viewingArchive;
    renderDashboard($('#searchForms').value);
  }
  const archive = event.target.closest('[data-archive-form]');
  if (archive && canInWorkspace('edit')) {
    const form = cloudForms.find(item => item.id === archive.dataset.archiveForm);
    if (!form || archive.disabled) return;
    archive.disabled = true;
    const archivedAt = form.archived_at ? null : new Date().toISOString();
    try {
      const { error } = await backend.from('forma_forms').update({ archived_at: archivedAt })
        .eq('id', form.id).select('id').single();
      if (error) throw error;
      form.archived_at = archivedAt;
      updateSidebar();
      if (activeWorkspaceTab() === 'forms') renderDashboard($('#searchForms').value);
      toast(translate(archivedAt ? 'تمت أرشفة النموذج' : 'تمت استعادة النموذج'));
    } catch (error) {
      if (isMissingFormColumn(error, 'archived_at')) toast(translate('فعّل تحديث مساحة العمل في Supabase أولًا.'));
      else reportDatabaseError(error);
    } finally {
      archive.disabled = false;
    }
  }
  if (event.target.closest('[data-open-plans]')) showWorkspaceTab($('.side-links [data-tab="settings"]'));
  if (event.target.closest('[data-open-templates]')) showWorkspaceTab($('.side-links [data-tab="templatesApp"]'));
  const duplicate = event.target.closest('[data-duplicate-form]');
  if (duplicate) {
    const form = cloudForms.find(item => item.id === duplicate.dataset.duplicateForm);
    if (form) openBuilder(null, null, null, form);
  }
  const copy = event.target.closest('[data-copy-published]');
  if (copy) {
    const form = cloudForms.find(item => item.id === copy.dataset.copyPublished && item.published);
    if (!form) return;
    try {
      await navigator.clipboard.writeText(publishedFormLink(form.id));
      toast(translate('تم نسخ رابط النموذج'));
    } catch {
      showFormShare(form);
    }
  }
});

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
    await backend.storage.from(formPreviewBucket).remove([`${id}.png`]).catch(() => {});
    const { error } = await backend.from('forma_forms').delete().eq('id', id);
    if (error) throw error;
    cloudForms = cloudForms.filter(form => form.id !== id);
    pendingDeletion = null;
    deleteDialog.close();
    renderDashboard($('#searchForms').value);
    ($('#dashboard [data-action="newForm"]') ?? $('.sidebar [data-action="newForm"]'))?.focus();
    toast(translate('تم حذف النموذج'));
  } catch (error) {
    console.error(error);
    $('#deleteFormError').textContent = translate('تعذر حذف النموذج.');
  } finally {
    deleteConfirm.disabled = cancel.disabled = false;
  }
});
const formTemplates = {
  "تواصل معنا": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["choice",true,["ما موضوع رسالتك؟","What is your message about?","¿Sobre qué es tu mensaje?","Worum geht es in deiner Nachricht?","Mesajın ne hakkında?"],"topic"],
    ["long",true,["رسالتك","Your message","Tu mensaje","Deine Nachricht","Mesajın"]],
  ],
  "رأي العملاء": [
    ["rating",true,["كيف تقيّم تجربتك معنا؟","How would you rate your experience?","¿Cómo calificas tu experiencia?","Wie bewertest du deine Erfahrung?","Deneyimini nasıl değerlendirirsin?"]],
    ["choice",true,["ما مدى احتمال أن توصي بنا لصديق؟","How likely are you to recommend us to a friend?","¿Qué probabilidad hay de que nos recomiendes?","Wie wahrscheinlich ist es, dass du uns weiterempfiehlst?","Bizi bir arkadaşına önerme olasılığın nedir?"],"likely"],
    ["long",false,["ما أكثر ما أعجبك؟","What did you like most?","¿Qué es lo que más te gustó?","Was hat dir am besten gefallen?","En çok neyi beğendin?"]],
    ["long",false,"ما الذي يمكننا تحسينه؟"],
  ],
  "تأكيد حضور فعالية": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["choice",true,["هل ستحضر الفعالية؟","Will you attend the event?","¿Asistirás al evento?","Nimmst du an der Veranstaltung teil?","Etkinliğe katılacak mısın?"],"rsvp"],
    ["choice",false,["كم عدد المرافقين معك؟","How many guests will you bring?","¿Cuántos acompañantes traerás?","Wie viele Begleitpersonen bringst du mit?","Yanında kaç misafir getireceksin?"],"guests"],
    ["long",false,["ملاحظات أو احتياجات خاصة","Notes or special requirements","Notas o necesidades especiales","Hinweise oder besondere Anforderungen","Notlar veya özel ihtiyaçlar"]],
  ],
  "طلب توظيف": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["text",true,["رقم الجوال","Phone number","Número de teléfono","Telefonnummer","Telefon numarası"]],
    ["text",true,["ما الوظيفة التي تتقدم لها؟","Which role are you applying for?","¿A qué puesto te postulas?","Für welche Stelle bewirbst du dich?","Hangi pozisyona başvuruyorsun?"]],
    ["file",true,["أرفق سيرتك الذاتية","Attach your résumé","Adjunta tu CV","Lebenslauf anhängen","Özgeçmişini ekle"]],
    ["long",true,["نبذة عن خبرتك ذات الصلة","Tell us about your relevant experience","Cuéntanos tu experiencia relevante","Erzähl uns von deiner relevanten Erfahrung","İlgili deneyiminden bahset"]],
    ["date",false,["متى يمكنك البدء؟","When can you start?","¿Cuándo puedes empezar?","Ab wann kannst du anfangen?","Ne zaman başlayabilirsin?"]],
  ],
  "نموذج طلب": [
    ["text",true,"الاسم الكامل"],
    ["text",true,["رقم الجوال","Phone number","Número de teléfono","Telefonnummer","Telefon numarası"]],
    ["long",true,["ما المنتجات المطلوبة وكمياتها؟","Which products and quantities do you need?","¿Qué productos y cantidades necesitas?","Welche Produkte und Mengen benötigst du?","Hangi ürünlerden kaç adet istiyorsun?"]],
    ["choice",true,["طريقة الاستلام","Delivery method","Método de entrega","Liefermethode","Teslimat yöntemi"],"delivery"],
    ["text",false,["عنوان التوصيل","Delivery address","Dirección de entrega","Lieferadresse","Teslimat adresi"]],
    ["date",false,["تاريخ الاستلام المفضل","Preferred delivery date","Fecha de entrega preferida","Gewünschtes Lieferdatum","Tercih edilen teslimat tarihi"]],
    ["long",false,["ملاحظات إضافية","Additional notes","Notas adicionales","Weitere Hinweise","Ek notlar"]],
  ],
  "حجز موعد": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["text",true,["رقم الجوال","Phone number","Número de teléfono","Telefonnummer","Telefon numarası"]],
    ["date",true,["التاريخ المفضل للموعد","Preferred appointment date","Fecha preferida para la cita","Gewünschter Termin","Tercih edilen randevu tarihi"]],
    ["choice",true,["الفترة المفضلة","Preferred time of day","Franja horaria preferida","Bevorzugte Tageszeit","Tercih edilen saat aralığı"],"period"],
    ["long",false,["سبب الموعد","Reason for the appointment","Motivo de la cita","Grund für den Termin","Randevu nedeni"]],
  ],
  "تقييم دورة تدريبية": [
    ["rating",true,["كيف تقيّم الدورة بشكل عام؟","How would you rate the course overall?","¿Cómo calificas el curso en general?","Wie bewertest du den Kurs insgesamt?","Kursu genel olarak nasıl değerlendirirsin?"]],
    ["rating",true,["كيف تقيّم أداء المدرّب؟","How would you rate the instructor?","¿Cómo calificas al instructor?","Wie bewertest du die Lehrkraft?","Eğitmeni nasıl değerlendirirsin?"]],
    ["choice",true,["هل حققت الدورة توقعاتك؟","Did the course meet your expectations?","¿El curso cumplió tus expectativas?","Hat der Kurs deine Erwartungen erfüllt?","Kurs beklentilerini karşıladı mı?"],"yes"],
    ["long",false,["ما أكثر ما استفدت منه؟","What was most useful to you?","¿Qué te resultó más útil?","Was war für dich am nützlichsten?","Senin için en faydalı olan neydi?"]],
    ["long",false,["اقتراحات للتحسين","Suggestions for improvement","Sugerencias de mejora","Verbesserungsvorschläge","İyileştirme önerileri"]],
  ],
  "اختبار قصير": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["choice",true,["ما عاصمة اليابان؟","What is the capital of Japan?","¿Cuál es la capital de Japón?","Was ist die Hauptstadt von Japan?","Japonya’nın başkenti neresidir?"],["طوكيو|Tokyo|Tokio|Tokio|Tokyo","أوساكا|Osaka|Osaka|Osaka|Osaka","كيوتو|Kyoto|Kioto|Kyoto|Kyoto"]],
    ["choice",true,["كم عدد قارات العالم؟","How many continents are there?","¿Cuántos continentes hay?","Wie viele Kontinente gibt es?","Kaç kıta vardır?"],["5","6","7"]],
    ["choice",true,["ما أكبر محيط على الأرض؟","What is the largest ocean on Earth?","¿Cuál es el océano más grande de la Tierra?","Was ist der größte Ozean der Erde?","Dünya’nın en büyük okyanusu hangisidir?"],["الأطلسي|Atlantic|Atlántico|Atlantik|Atlas","الهادئ|Pacific|Pacífico|Pazifik|Pasifik","الهندي|Indian|Índico|Indischer Ozean|Hint"]],
  ],
  "بلاغ دعم فني": [
    ["text",true,"الاسم الكامل"],
    ["email",true,"البريد الإلكتروني"],
    ["choice",true,["ما نوع المشكلة؟","What kind of issue is it?","¿Qué tipo de problema es?","Um welche Art von Problem geht es?","Sorun ne türde?"],"issue"],
    ["long",true,["صف المشكلة بالتفصيل","Describe the issue in detail","Describe el problema en detalle","Beschreibe das Problem genau","Sorunu ayrıntılı açıkla"]],
    ["file",false,["أرفق لقطة شاشة (اختياري)","Attach a screenshot (optional)","Adjunta una captura (opcional)","Screenshot anhängen (optional)","Ekran görüntüsü ekle (isteğe bağlı)"]],
  ],
};

const templateOptions = {
  yes: ['نعم|Yes|Sí|Ja|Evet', 'إلى حد ما|Somewhat|En parte|Teilweise|Kısmen', 'لا|No|No|Nein|Hayır'],
  topic: ['استفسار عام|General inquiry|Consulta general|Allgemeine Anfrage|Genel soru', 'دعم فني|Technical support|Soporte técnico|Technischer Support|Teknik destek', 'مبيعات|Sales|Ventas|Vertrieb|Satış', 'أخرى|Other|Otro|Sonstiges|Diğer'],
  likely: ['مرجّح جدًا|Very likely|Muy probable|Sehr wahrscheinlich|Çok olası', 'مرجّح|Likely|Probable|Wahrscheinlich|Olası', 'محايد|Neutral|Neutral|Neutral|Kararsız', 'غير مرجّح|Unlikely|Poco probable|Unwahrscheinlich|Olası değil'],
  rsvp: ['نعم، سأحضر|Yes, I’ll attend|Sí, asistiré|Ja, ich komme|Evet, katılacağım', 'ربما|Maybe|Quizás|Vielleicht|Belki', 'لا، أعتذر|No, I can’t attend|No podré asistir|Nein, leider nicht|Hayır, katılamayacağım'],
  guests: ['لا أحد|None|Ninguno|Keine|Yok', '1|1|1|1|1', '2|2|2|2|2', '3 أو أكثر|3 or more|3 o más|3 oder mehr|3 veya daha fazla'],
  delivery: ['توصيل|Delivery|Envío a domicilio|Lieferung|Adrese teslim', 'استلام من المتجر|Store pickup|Recogida en tienda|Abholung im Geschäft|Mağazadan teslim al'],
  period: ['صباحًا|Morning|Mañana|Vormittag|Sabah', 'ظهرًا|Afternoon|Tarde|Nachmittag|Öğleden sonra', 'مساءً|Evening|Noche|Abend|Akşam'],
  issue: ['تسجيل الدخول|Signing in|Inicio de sesión|Anmeldung|Giriş yapma', 'الدفع|Payment|Pago|Zahlung|Ödeme', 'خلل تقني|Technical bug|Error técnico|Technischer Fehler|Teknik hata', 'أخرى|Other|Otro|Sonstiges|Diğer'],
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

const templateMetadata = [
  ['تواصل', 'استقبل رسائل واستفسارات زوارك في مكان واحد.', 'blue', 'M3 5h18v14H3z M3 5l9 7 9-7'],
  ['تجربة العملاء', 'اعرف رأي عملائك ومدى استعدادهم للتوصية بك.', 'amber', 'm12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z'],
  ['الفعاليات', 'اعرف من سيحضر وعدد المرافقين قبل الفعالية.', 'green', 'M4 6h16v15H4z M8 3v6m8-6v6M4 11h16'],
  ['الموارد البشرية', 'استقبل طلبات المرشحين مع السير الذاتية.', 'blue', 'M3 7h18v13H3z M8 7V4h8v3M3 12h18'],
  ['المبيعات', 'استقبل طلبات الشراء وطريقة الاستلام المفضلة.', 'amber', 'M5 8h14l-1 12H6z M9 8V6a3 3 0 0 1 6 0v2'],
  ['الخدمات', 'دع عملاءك يختارون اليوم والفترة المناسبة لموعدهم.', 'green', 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7v5l3 2'],
  ['التعليم', 'اجمع تقييم المتدربين للدورة والمدرّب.', 'blue', 'm3 9 9-5 9 5-9 5z M6 11v6c3 3 9 3 12 0v-6'],
  ['التعليم', 'اختبر المعرفة بأسئلة اختيار من متعدد.', 'amber', 'M4 4h16v16H4z M8 12l3 3 5-6'],
  ['الدعم', 'استقبل بلاغات المشاكل مع لقطات الشاشة.', 'green', 'M4 5h16v11H9l-5 4z'],
];


function mountTemplateGallery(container, landing = false) {
  const categories = [...new Set(templateMetadata.map(([category]) => category))];
  const numbers = new Intl.NumberFormat(locale);
  let categoryFilter = '';
  container.innerHTML = `
    <div class="template-gallery-controls">
      <div class="template-filters" role="group" aria-label="${translate('التصنيف')}">
        ${['', ...categories].map(category => `<button type="button" data-template-category="${escapeHtml(category)}" aria-pressed="${!category}">${translate(category || 'الكل')}</button>`).join('')}
      </div>
      ${landing ? '' : `<label class="template-search">${translate('البحث')} <input type="search" data-template-search></label>`}
    </div>
    <div class="template-gallery-grid" ${landing ? 'id="landingTemplateGrid" data-collapsed="true"' : ''}></div>
    ${landing ? `<button type="button" class="btn soft template-show-all" aria-expanded="false" aria-controls="landingTemplateGrid">${translate('عرض كل القوالب')}</button>` : ''}`;
  const search = $('[data-template-search]', container);
  const grid = $('.template-gallery-grid', container);
  const showAll = $('.template-show-all', container);
  showAll?.addEventListener('click', () => {
    const expanded = grid.dataset.collapsed === 'true';
    grid.dataset.collapsed = String(!expanded);
    showAll.setAttribute('aria-expanded', String(expanded));
    showAll.textContent = translate(expanded ? 'عرض قوالب أقل' : 'عرض كل القوالب');
  });
  const update = () => {
    const query = (search?.value ?? '').trim().toLocaleLowerCase(locale);
    const cards = Object.entries(formTemplates).map(([key, items], index) => {
      const [category, description, tone, icon] = templateMetadata[index];
      if (categoryFilter && categoryFilter !== category) return '';
      if (!`${translate(key)} ${translate(description)} ${translate(category)}`.toLocaleLowerCase(locale).includes(query)) return '';
      const questions = templateQuestions(key);
      const first = questions[0];
      const sample = first.type === 'rating'
        ? `<div class="template-sample-rating">${['رائعة', 'جيدة', 'مقبولة', 'ضعيفة'].map(label => `<span>${translate(label)}</span>`).join('')}</div>`
        : `<div class="template-sample-fields">${(first.options ?? questions.slice(0, 2).map(item => item.title)).slice(0, 2)
          .map(label => `<span dir="auto">${escapeHtml(label)}</span>`).join('')}</div>`;
      return `<article class="template-gallery-card" data-template-tone="${tone}">
        <div class="template-thumbnail" aria-hidden="true"><div class="template-sample">
          <div class="template-sample-heading"><bdi>${escapeHtml(first.title)}</bdi><bdi>${numbers.format(1)} / ${numbers.format(items.length)}</bdi></div>
          ${sample}</div></div>
        <h3><span class="template-gallery-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${icon}"/></svg></span>${translate(key)}</h3>
        <p>${translate(description)}</p>
        <p class="template-gallery-meta"><bdi>${numbers.format(items.length)}</bdi> ${translate('أسئلة')} · ${translate('قرابة دقيقتين')}</p>
        <div class="template-gallery-actions"><button type="button" class="btn primary" ${landing ? 'data-landing-template' : 'data-template'}="${escapeHtml(key)}">${translate('استخدم القالب')}</button>
        <button type="button" class="btn soft" data-preview-template="${escapeHtml(key)}">${translate('معاينة')}</button></div></article>`;
    }).join('');
    grid.innerHTML = cards || `<p class="empty">${translate('لا توجد نتائج مطابقة.')}</p>`;
    if (showAll) showAll.hidden = grid.childElementCount <= 3;
  };
  search?.addEventListener('input', update);
  $('.template-filters', container).addEventListener('click', event => {
    const button = event.target.closest('[data-template-category]');
    if (!button) return;
    categoryFilter = button.dataset.templateCategory;
    for (const filter of $$('[data-template-category]', container)) {
      filter.setAttribute('aria-pressed', String(filter === button));
    }
    update();
  });
  grid.addEventListener('click', event => {
    const key = event.target.closest('[data-preview-template]')?.dataset.previewTemplate;
    if (key) preview(null, { title: translate(key), questions: templateQuestions(key) });
  });
  update();
}

mountTemplateGallery($('#landingTemplates'), true);

function showTemplates() {
  const dashboard = $('#dashboard');
  dashboard.innerHTML = `<section class="workspace-template-gallery" aria-label="${translate('القوالب')}">
    <p>${translate('اختر قالبًا جاهزًا وعاينه قبل تخصيصه.')}</p>
    ${canInWorkspace('create') ? `<section class="ai-template-card">
      <div><h3>${translate('أنشئ قالبًا بالذكاء الاصطناعي')} <span class="status-badge">${translate('بيتا')}</span></h3>
        <p>${translate('صف النموذج الذي تحتاجه وافتح المسودة في المحرّر.')}</p></div>
      <button type="button" class="btn primary" data-ai-template>${translate('إنشاء بالذكاء الاصطناعي')}</button>
    </section>` : ''}
    <div data-template-gallery></div>
  </section>`;
  mountTemplateGallery($('[data-template-gallery]', dashboard));
  $('[data-ai-template]', dashboard)?.addEventListener('click', openAiTemplate);
}

async function openAiTemplate(event) {
  const button = event.currentTarget;
  if (!account || !canInWorkspace('create') || button.disabled) return;
  const ownerId = workspaceOwner();
  button.disabled = true;
  const plan = await readWorkspacePlan().catch(() => null);
  button.disabled = false;
  if (!button.isConnected || !account || workspaceOwner() !== ownerId || !canInWorkspace('create')) return;
  if (plan !== 'pro') {
    toast(translate(plan ? 'إنشاء النماذج بالذكاء الاصطناعي متاح في باقة برو.' : 'تعذّر إنشاء المسودة. حاول مرة أخرى.'));
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'ai-template-dialog';
  dialog.setAttribute('aria-labelledby', 'aiTemplateTitle');
  dialog.innerHTML = `<form class="settings-edit">
    <h2 id="aiTemplateTitle">${translate('أنشئ قالبًا بالذكاء الاصطناعي')}</h2>
    <label>${translate('صف النموذج')}<textarea name="brief" rows="5" minlength="12" maxlength="600" required
      placeholder="${translate('مثال: استبيان رضا لمطعم من ٥ أسئلة.')}"></textarea></label>
    <small>${translate('تجنّب كتابة كلمات المرور أو البيانات الحساسة.')}</small>
    <div class="signout-actions">
      <button type="submit" class="btn primary"><span class="submission-spinner ai-template-spinner" aria-hidden="true" hidden></span>${translate('ولّد المسودة')}</button>
      <button type="button" class="btn soft" data-close>${translate('إلغاء')}</button>
    </div><p role="status"></p>
  </form>`;
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  $('form', dialog).addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('[type="submit"]', form);
    const spinner = $('.ai-template-spinner', button);
    const status = $('[role="status"]', form);
    const prompt = form.elements.brief.value.trim();
    if (button.disabled || prompt.length < 12) {
      if (!button.disabled) status.textContent = translate('اكتب وصفًا من 12 حرفًا على الأقل.');
      return;
    }
    button.disabled = true;
    spinner.hidden = false;
    form.setAttribute('aria-busy', 'true');
    status.textContent = translate('جارٍ إنشاء المسودة…');
    let timer;
    try {
      const { data, error } = await Promise.race([
        backend.functions.invoke('ai-template', { body: { prompt, locale, workspaceOwner: ownerId } }),
        new Promise(resolve => { timer = setTimeout(() => resolve({ error: { code: 'timeout' } }), 35000); }),
      ]);
      if (error) {
        const details = await error.context?.json?.().catch(() => null);
        const messages = {
          plan: 'إنشاء النماذج بالذكاء الاصطناعي متاح في باقة برو.',
          limit: 'تم بلوغ حد التوليد اليومي.',
          timeout: 'استغرق إنشاء المسودة وقتًا طويلًا. حاول مرة أخرى.',
          auth: 'سجّل الدخول بحساب بريده مؤكّد ثم أعد المحاولة.',
          unavailable: 'خدمة التوليد غير مفعّلة حاليًا.',
          quota_setup: 'خدمة التوليد تحتاج إلى تحديث قاعدة البيانات.',
          provider_access: 'تعذّر الاتصال بخدمة الذكاء الاصطناعي. راجع إعداد المفتاح.',
          provider_billing: 'تعذّر التوليد بسبب رصيد خدمة الذكاء الاصطناعي أو حد الإنفاق.',
          provider_busy: 'خدمة الذكاء الاصطناعي مشغولة. حاول مرة أخرى بعد قليل.',
        };
        const code = details?.code ?? error.code ?? (error.context?.status === 401 ? 'auth' : null);
        status.textContent = translate(messages[code] ?? 'تعذّر إنشاء المسودة. حاول مرة أخرى.');
        return;
      }
      if (!dialog.open || !account || workspaceOwner() !== ownerId || !canInWorkspace('create')) return;
      if (!data?.title || !Array.isArray(data.questions) || !data.questions.length) throw new Error('Invalid template');
      dialog.close();
      openBuilder(null, null, null, null, data);
    } catch {
      status.textContent = translate('تعذّر إنشاء المسودة. حاول مرة أخرى.');
    } finally {
      clearTimeout(timer);
      spinner.hidden = true;
      button.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}

const availability = $('#formAvailability');
const deadlinePicker = $('#formDeadlineField');
const deadlineDateTime = $('#deadlineDateTime');
const deadlineError = $('#deadlineError');
for (const option of availability.options) option.textContent = translate(option.textContent);

availability.addEventListener('change', updateDeadlineField);
deadlineDateTime.addEventListener('input', () => { deadlineError.textContent = ''; });

function initializeDeadline(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  deadlineDateTime.value = local.toISOString().slice(0, 16);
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
  const publish = $('.builder-head [data-action="publishForm"]');
  publish.textContent = translate(cloudForms.some(form => form.id === editing && form.published) ? 'نشر التحديثات' : 'نشر');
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
  if (!$('#builderAppearancePane').hidden) updateThemePreview();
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

function updateThemePreview() {
  const preview = $('#themeLivePreview');
  applyTheme(preview, formTheme);
  const title = $('#formTitle').value.trim() || translate('نموذج بلا عنوان');
  preview.innerHTML = `<div>
    ${coverImage ? `<img src="${escapeHtml(coverImage)}" alt="">` : ''}
    <strong dir="auto">${escapeHtml(title)}</strong>
    <p dir="auto">${escapeHtml(questions[0]?.title || translate('نص السؤال'))}</p>
    <span>${translate('إرسال الإجابات')}</span></div>`;
}

$('#themeControls').addEventListener('change', event => {
  const key = event.target.dataset.themeField;
  if (!Object.hasOwn(themeChoices, key) || !Object.hasOwn(themeChoices[key], event.target.value)) return;
  formTheme = { ...formTheme, [key]: event.target.value };
  $('#themeStatus').textContent = '';
  markBuilderDirty();
  applyTheme($('#builderDialog'), formTheme);
  updateThemePreview();
});

$('#resetTheme').addEventListener('click', () => {
  formTheme = { ...defaultTheme };
  $('#themeStatus').textContent = '';
  renderThemeControls();
  updateThemePreview();
  markBuilderDirty();
});

async function ensureFormCover(form) {
  if (Object.hasOwn(form, 'cover_image')) return true;
  try {
    const { data, error } = await backend.from('forma_forms').select('cover_image').eq('id', form.id).single();
    if (error && !isMissingFormColumn(error, 'cover_image')) throw error;
    form.cover_image = data?.cover_image ?? null;
    return true;
  } catch (error) {
    reportDatabaseError(error);
    return false;
  }
}

let builderOpenRequest = 0;
async function openBuilder(id = null, title = null, template = null, duplicate = null, draft = null) {
  if (!canInWorkspace(id ? 'edit' : 'create')) return;
  const savedForm = draft ?? duplicate ?? cloudForms.find(form => form.id === id);
  const request = ++builderOpenRequest;
  if (savedForm?.id) {
    const owner = workspaceOwner();
    if (!await ensureFormCover(savedForm) || request !== builderOpenRequest
        || !account || owner !== workspaceOwner() || !canInWorkspace(id ? 'edit' : 'create')) return;
  }
  editing = id;
  builderDirty = false;
  setBuilderSaveStatus(id ? 'saved' : 'unsaved');
  questions = savedForm ? structuredClone(savedForm.questions ?? []) : templateQuestions(template);
  $('#formTitle').value = duplicate ? `${translate('نسخة من')} ${duplicate.title}`.slice(0, 250)
    : savedForm?.title || title || translate('نموذج بلا عنوان');
  syncBuilderTitle();
  $('#welcomeTitle').value = savedForm?.welcome?.trim() === $('#formTitle').value.trim() ? '' : savedForm?.welcome ?? '';
  $('#welcomeDesc').value = savedForm?.desc ?? '';
  setCoverImage(savedForm?.cover_image);
  formTheme = normalizeTheme(savedForm?.theme);
  $('#themeStatus').textContent = '';
  renderThemeControls();
  coverError.textContent = '';
  showFormAvailability(duplicate ? null : savedForm?.closes_at);
  $('#allowMultipleResponses').checked = savedForm?.allow_multiple_responses !== false;
  $('#surveyThanks').value = savedForm?.thank_you_message ?? '';
  renderQuestions();
  $('#questionPicker').open = false;
  selectBuilderPanel('questions');
  $('#builderDialog').showModal();
  if (draft) markBuilderDirty();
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
  if (panel === 'appearance') updateThemePreview();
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
    <div class="question" data-question-card="${question.id}">
      <div class="question-toolbar"><small>${translate('السؤال')} ${index + 1} · ${typeName(question.type)}</small>
      <span class="question-grip" draggable="true" data-question-grip="${question.id}" aria-hidden="true">⠿</span>
      <details class="question-menu"><summary aria-label="${translate('المزيد')}">⋯</summary>
        <div><label>${translate('نوع السؤال')}<select data-question-type="${question.id}">
          ${['text','long','choice','rating','email','date','file'].map(type => `<option value="${type}" ${question.type === type ? 'selected' : ''}>${typeName(type)}</option>`).join('')}
        </select></label>
        <button type="button" data-question-copy="${question.id}">${translate('نسخ السؤال')}</button>
        <button type="button" data-question-move="${question.id}" data-direction="-1" ${index === 0 ? 'disabled' : ''}>${translate('نقل لأعلى')}</button>
        <button type="button" data-question-move="${question.id}" data-direction="1" ${index === questions.length - 1 ? 'disabled' : ''}>${translate('نقل لأسفل')}</button>
        <button type="button" class="question-remove" data-delete-q="${question.id}">${translate('حذف')}</button></div></details></div>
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
          aria-label="${translate('حذف الخيار')}" ${options.length === 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v6m4-6v6"/></svg></button>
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

function moveBuilderQuestion(from, to) {
  if (from < 0 || to < 0 || to >= questions.length || from === to) return;
  const [question] = questions.splice(from, 1);
  questions.splice(to, 0, question);
  markBuilderDirty();
  renderQuestions();
  $(`[data-question-card="${question.id}"] summary`)?.focus();
}

const builderQuestions = $('#questions');
builderQuestions.addEventListener('click', event => {
  const button = event.target.closest('[data-question-copy],[data-question-move]');
  if (!button || button.disabled || saving) return;
  const id = button.dataset.questionCopy ?? button.dataset.questionMove;
  const index = questions.findIndex(question => String(question.id) === id);
  if (index < 0) return;
  if (button.dataset.questionMove) {
    moveBuilderQuestion(index, index + Number(button.dataset.direction));
    return;
  }
  const copy = { ...structuredClone(questions[index]), id: crypto.randomUUID() };
  questions.splice(index + 1, 0, copy);
  markBuilderDirty();
  renderQuestions();
  $(`[data-q-title="${copy.id}"]`)?.focus();
});
builderQuestions.addEventListener('change', event => {
  const field = event.target.closest('[data-question-type]');
  if (!field || saving) return;
  const question = questions.find(item => String(item.id) === field.dataset.questionType);
  if (!question || !typeName(field.value)) return;
  question.type = field.value;
  markBuilderDirty();
  renderQuestions();
  $(`[data-question-card="${question.id}"] summary`)?.focus();
});
let draggedQuestionId = null;
builderQuestions.addEventListener('dragstart', event => {
  draggedQuestionId = event.target.closest('[data-question-grip]')?.dataset.questionGrip ?? null;
  if (draggedQuestionId) event.dataTransfer.setData('text/plain', draggedQuestionId);
});
builderQuestions.addEventListener('dragover', event => {
  if (draggedQuestionId && event.target.closest('[data-question-card]')) event.preventDefault();
});
builderQuestions.addEventListener('drop', event => {
  const card = event.target.closest('[data-question-card]');
  if (!draggedQuestionId || !card) return;
  event.preventDefault();
  if (!saving) moveBuilderQuestion(
    questions.findIndex(item => String(item.id) === draggedQuestionId),
    questions.findIndex(item => String(item.id) === card.dataset.questionCard),
  );
  draggedQuestionId = null;
});
builderQuestions.addEventListener('dragend', () => { draggedQuestionId = null; });
function typeName(t){return({text:translate('إجابة قصيرة'),long:translate('إجابة طويلة'),choice:translate('اختيار متعدد'),rating:translate('تقييم'),email:translate('بريد إلكتروني'),date:translate('تاريخ'),file:translate('رفع مرفق')})[t]}
async function saveForm(publish = false) {
  if (saving || coverLoading || !account) return false;
  if (!canInWorkspace(editing ? 'edit' : 'create')) return false;
  const existing = cloudForms.find(form => form.id === editing);
  let closesAt = null;
  if (availability.value === 'scheduled') {
    const date = new Date(deadlineDateTime.value);
    if (!(date > new Date())) {
      deadlineError.textContent = translate('اختر موعد إغلاق في المستقبل.');
      deadlineDateTime.focus();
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
  const thanks = $('#surveyThanks').value.trim();
  if (thanks || existing?.thank_you_message) record.thank_you_message = thanks;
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
      if (isMissingFormColumn(error, 'thank_you_message')) {
        toast(translate('حدّث قاعدة البيانات لحفظ رسالة الشكر.'));
        return false;
      }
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
      { ...existing, ...record, desc: record.description, responses: existing?.responses ?? 0 },
      ...cloudForms.filter(form => form.id !== record.id),
    ];
    renderDashboard($('#searchForms').value);
    refreshFormPreview(cloudForms[0]);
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

function responseVisitKey() {
  return 'forma_responses_seen:' + account.id + ':' + workspaceOwner();
}

function setSidebarBadge(tab, value, isNew = false) {
  const button = $(`.side-links [data-tab="${tab}"]`);
  let badge = $('.sidebar-badge', button);
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'sidebar-badge';
    button.append(badge);
  }
  badge.hidden = value === null || (isNew && !value);
  badge.classList.toggle('sidebar-badge-new', isNew);
  const number = new Intl.NumberFormat(locale).format(value ?? 0);
  const text = isNew ? translate('{count} جديدة').replace('{count}', number) : number;
  badge.textContent = text;
  button.title = badge.hidden ? button.dataset.label : button.dataset.label + ' · ' + text;
  button.setAttribute('aria-label', button.title);
}

function recordResponseVisit() {
  if (!account || !canInWorkspace('responses')) return;
  try { localStorage.setItem(responseVisitKey(), new Date().toISOString()); } catch {}
  setSidebarBadge('responses', 0, true);
}

function updateSidebar() {
  const owner = workspaceOwner();
  const visitor = account.id;
  const current = () => account?.id === visitor && workspaceOwner() === owner;
  $('#sidebarMenuName').textContent = $('#userName').textContent;
  $('#sidebarAccountRole').textContent = translate(teamWorkspace ? 'عضو الفريق' : 'المالك') + ' · ' + $('#currentLanguage').textContent.trim();
  setSidebarBadge('forms', cloudForms.filter(form => !form.archived_at).length);
  setSidebarBadge('responses', 0, true);
  const card = $('.sidebar-plan');
  card.hidden = true;
  $('[data-tab="users"] .sidebar-badge')?.remove();
  if (canInWorkspace('responses') && activeWorkspaceTab() !== 'responses') {
    let seen;
    try {
      const key = responseVisitKey();
      seen = localStorage.getItem(key);
      if (!seen) localStorage.setItem(key, new Date().toISOString());
    } catch {}
    if (seen) backend.from('forma_responses').select('id,forma_forms!inner(owner_id)', { count: 'exact', head: true })
      .eq('forma_forms.owner_id', owner).gt('submitted_at', seen).then(({ count, error }) => {
        if (!error && current() && activeWorkspaceTab() !== 'responses' && localStorage.getItem(responseVisitKey()) === seen) {
          setSidebarBadge('responses', count, true);
        }
      }, console.error);
  }
  if (teamWorkspace) return;
  readWorkspacePlan().then(plan => {
    if (!current()) return;
    if (plan === 'basic') {
      const badge = document.createElement('span');
      badge.className = 'sidebar-badge';
      badge.textContent = translate('بلس') + ' / ' + translate('برو');
      const team = $('[data-tab="users"]');
      $('.sidebar-badge', team)?.remove();
      team.append(badge);
    }
    const count = cloudForms.reduce((sum, form) => sum + form.responses, 0);
    const format = new Intl.NumberFormat(locale);
    $('#sidebarPlanName').textContent = translate(subscriptionPlans.find(item => item.key === plan).name);
    $('#sidebarUsage').textContent = plan === 'basic'
      ? translate('{used} من {total} رد').replace('{used}', format.format(count)).replace('{total}', format.format(500))
      : translate('{used} رد · بلا حد').replace('{used}', format.format(count));
    const progress = $('progress', card);
    progress.hidden = plan !== 'basic';
    progress.value = count;
    card.hidden = false;
    const upgrade = $('[data-open-plans]', card);
    upgrade.hidden = true;
    if (plan === 'basic') backend.functions.invoke('whop-checkout', { body: { action: 'status' } }).then(({ data }) => {
      if (current() && !card.hidden) upgrade.hidden = data?.enabled !== true;
    }).catch(console.error);
  }).catch(console.error);
}

async function loadForms() {
  const ownerId = workspaceOwner();
  const baseColumns = 'id,title,welcome,description,questions,published,updated_at,forma_responses(count)';
  let optional = ['archived_at', 'closes_at', 'allow_multiple_responses', 'theme', 'thank_you_message'];
  let result;
  for (let attempt = 0; attempt <= 5; attempt++) {
    result = await backend.from('forma_forms').select([baseColumns, ...optional].join(','))
      .eq('owner_id', ownerId).order('updated_at', { ascending: false });
    const missing = optional.find(column => isMissingFormColumn(result.error, column));
    if (!missing) break;
    optional = optional.filter(column => column !== missing);
  }
  if (ownerId !== workspaceOwner()) return;
  const { data, error } = result;
  if (error) return reportDatabaseError(error);
  cloudForms = data.map(form => ({
    ...form,
    desc: form.description,
    responses: form.forma_responses?.[0]?.count ?? 0,
  }));
  queueFormPreviews(cloudForms);
  updateSidebar();
  if ($('.side-links [data-tab="forms"]').classList.contains('active')) renderDashboard();
  else updateSettingsUsage();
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
  if (shareBaseUrl) return `${shareBaseUrl.replace(/\/+$/, '')}/f/${encodeFormId(id)}`;
  const link = new URL(siteUrl);
  link.searchParams.set('f', encodeFormId(id));
  return link.href;
}

// FORMA: per-form link preview image (1200x630), drawn in the browser so Arabic shapes correctly.
const formPreviewBucket = 'form-previews';
let formPreviewLogo;
function loadFormPreviewLogo() {
  formPreviewLogo ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = 'brand/horizontal-dark.svg';
  }).catch(error => { formPreviewLogo = null; throw error; });
  return formPreviewLogo;
}

function previewTextDirection(text) {
  return /[؀-ۿ]/.test(text) ? 'rtl' : (/[A-Za-z]/.test(text) ? 'ltr' : 'rtl');
}

function wrapPreviewText(context, text, maxWidth, maxLines) {
  const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  for (let index = 0; index < words.length; index++) {
    const next = line ? `${line} ${words[index]}` : words[index];
    if (context.measureText(next).width <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[index];
    if (lines.length === maxLines) { line = words.slice(index).join(' '); break; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    let last = lines.slice(maxLines - 1).join(' ');
    while (last.length > 1 && context.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1).trimEnd();
    lines.splice(maxLines - 1, lines.length, `${last}…`);
  }
  for (let index = 0; index < lines.length; index++) {
    while (lines[index].length > 1 && context.measureText(lines[index]).width > maxWidth) {
      lines[index] = `${lines[index].slice(0, -2).trimEnd()}…`;
    }
  }
  return lines;
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

async function drawFormPreview(form) {
  const font = 'Alexandria, system-ui, sans-serif';
  await Promise.all([800, 700, 500, 400].map(weight => document.fonts.load(`${weight} 40px Alexandria`, 'نموذج Form'))).catch(() => {});
  const logo = await loadFormPreviewLogo().catch(() => null);
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext('2d');

  const background = context.createLinearGradient(0, 0, 1200, 630);
  background.addColorStop(0, '#2336C7');
  background.addColorStop(1, '#172580');
  context.fillStyle = background;
  context.fillRect(0, 0, 1200, 630);
  const glow = context.createRadialGradient(1020, 63, 0, 1020, 63, 560);
  glow.addColorStop(0, 'rgba(50,71,224,.95)');
  glow.addColorStop(1, 'rgba(50,71,224,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 1200, 630);
  context.fillStyle = 'rgba(255,255,255,.06)';
  context.beginPath();
  context.arc(140, 630, 260, 0, Math.PI * 2);
  context.fill();

  // Form card on the left, showing the form's own first questions.
  const questions = (Array.isArray(form.questions) ? form.questions : [])
    .map(question => String(question?.title ?? question?.label ?? '').trim()).filter(Boolean).slice(0, 3);
  context.save();
  context.shadowColor = 'rgba(10,20,80,.3)';
  context.shadowBlur = 60;
  context.shadowOffsetY = 30;
  context.fillStyle = '#fff';
  roundedRect(context, 96, 125, 420, 380, 28);
  context.fill();
  context.restore();
  context.fillStyle = '#172580';
  roundedRect(context, 236, 159, 248, 16, 8);
  context.fill();
  context.fillStyle = '#DDE2F5';
  roundedRect(context, 180, 187, 304, 10, 5);
  context.fill();
  for (let row = 0; row < 3; row++) {
    const y = 223 + row * 64;
    const active = row === 0;
    context.fillStyle = active ? '#F1F3FE' : '#fff';
    context.strokeStyle = active ? '#2336C7' : '#E6E9F6';
    context.lineWidth = 2;
    roundedRect(context, 129, y, 354, 50, 14);
    context.fill();
    context.stroke();
    context.beginPath();
    context.arc(456, y + 25, active ? 7 : 8.5, 0, Math.PI * 2);
    context.lineWidth = active ? 6 : 3;
    context.strokeStyle = active ? '#2336C7' : '#C3C9E6';
    context.stroke();
    const label = questions[row];
    if (label) {
      context.font = `500 17px ${font}`;
      context.fillStyle = '#3B4470';
      context.direction = 'rtl';
      context.textAlign = 'right';
      context.textBaseline = 'middle';
      const [line] = wrapPreviewText(context, label, 290, 1);
      context.fillText(line, 434, y + 26);
    } else {
      context.fillStyle = '#C9CFEA';
      roundedRect(context, 434 - [176, 224, 144][row], y + 20, [176, 224, 144][row], 10, 5);
      context.fill();
    }
  }
  context.fillStyle = '#2336C7';
  roundedRect(context, 128, 421, 356, 52, 14);
  context.fill();
  context.fillStyle = '#fff';
  context.font = `700 20px ${font}`;
  context.textAlign = 'center';
  context.direction = 'rtl';
  context.fillText(translate('إرسال'), 306, 448);

  // Text column on the right.
  const right = 1104;
  const width = 540;
  if (logo) {
    const logoHeight = 64;
    const logoWidth = logo.naturalWidth && logo.naturalHeight ? logoHeight * logo.naturalWidth / logo.naturalHeight : 210;
    context.drawImage(logo, right - logoWidth + 6, 96, logoWidth, logoHeight);
  }

  const title = String(form.title ?? '').trim() || 'FORMA';
  const description = String(form.desc ?? form.description ?? '').trim();
  let size = 64;
  let titleLines;
  context.direction = previewTextDirection(title);
  context.textAlign = 'right';
  context.textBaseline = 'alphabetic';
  for (; size >= 40; size -= 4) {
    context.font = `800 ${size}px ${font}`;
    titleLines = wrapPreviewText(context, title, width, 3);
    if (titleLines.length <= 2 || size <= 48) break;
  }
  const lineHeight = Math.round(size * 1.32);
  context.font = `400 25px ${font}`;
  const descriptionLines = description ? wrapPreviewText(context, description, width, 2) : [];
  const blockHeight = 46 + 26 + titleLines.length * lineHeight + (descriptionLines.length ? 18 + descriptionLines.length * 40 : 0);
  let y = Math.max(196, 196 + (360 - blockHeight) / 2);

  context.font = `700 20px ${font}`;
  context.direction = 'rtl';
  const chip = translate('نموذج');
  const chipWidth = context.measureText(chip).width + 44;
  context.fillStyle = '#FF9848';
  roundedRect(context, right - chipWidth, y, chipWidth, 46, 23);
  context.fill();
  context.fillStyle = '#fff';
  context.textBaseline = 'middle';
  context.fillText(chip, right - 22, y + 24);
  y += 46 + 26;

  context.textBaseline = 'alphabetic';
  context.direction = previewTextDirection(title);
  context.font = `800 ${size}px ${font}`;
  context.fillStyle = '#fff';
  for (const line of titleLines) {
    y += lineHeight;
    context.fillText(line, right, y - lineHeight * 0.24);
  }
  if (descriptionLines.length) {
    y += 18;
    context.font = `400 25px ${font}`;
    context.fillStyle = '#C9D0FF';
    context.direction = previewTextDirection(description);
    for (const line of descriptionLines) {
      y += 40;
      context.fillText(line, right, y - 10);
    }
  }
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Preview failed')), 'image/png'));
}

function formPreviewSignature(form) {
  const questions = (Array.isArray(form.questions) ? form.questions : []).slice(0, 3).map(question => question?.title ?? '');
  return JSON.stringify([2, form.title, form.desc ?? form.description ?? '', questions, translate('نموذج')]);
}

const formPreviewPending = new Set();
async function refreshFormPreview(form) {
  if (!backend || !form?.id || !form.published || formPreviewPending.has(form.id)) return;
  const signature = formPreviewSignature(form);
  const key = `forma_preview_${form.id}`;
  try { if (localStorage.getItem(key) === signature) return; } catch {}
  formPreviewPending.add(form.id);
  try {
    const blob = await drawFormPreview(form);
    const { error } = await backend.storage.from(formPreviewBucket)
      .upload(`${form.id}.png`, blob, { upsert: true, contentType: 'image/png', cacheControl: '300' });
    if (error) throw error;
    try { localStorage.setItem(key, signature); } catch {}
  } catch (error) {
    console.warn('Form preview image was not saved', error);
  } finally {
    formPreviewPending.delete(form.id);
  }
}

let formPreviewQueue = Promise.resolve();
function queueFormPreviews(forms) {
  for (const form of forms) if (form.published) formPreviewQueue = formPreviewQueue.then(() => refreshFormPreview(form));
}

const shareFormDialog = $('#shareFormDialog');
const shareLink = $('#shareFormLink');
const shareStatus = $('#shareFormStatus');

let qrLibrary;
function loadQrLibrary() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  qrLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'qrcode.js?v=1.4.4';
    script.onload = () => typeof window.qrcode === 'function' ? resolve(window.qrcode) : reject(new Error('QR unavailable'));
    script.onerror = reject;
    document.head.append(script);
  }).catch(error => { qrLibrary = null; throw error; });
  return qrLibrary;
}

async function showFormShare(form, justPublished = false) {
  $('#shareFormHeading').textContent = translate(justPublished
    ? 'تم نشر النموذج وأصبح جاهزاً للمشاركة' : 'مشاركة النموذج');
  $('#shareFormName').textContent = form.title;
  shareLink.value = publishedFormLink(form.id);
  shareStatus.textContent = '';
  refreshFormPreview(form);

  const canvas = $('#shareFormQr');
  canvas.hidden = true;
  const url = shareLink.value;
  shareFormDialog.showModal();
  let qr;
  try {
    const factory = await loadQrLibrary();
    if (!shareFormDialog.open || shareLink.value !== url) return;
    qr = factory(0, 'M');
    qr.addData(url);
    qr.make();
  } catch {
    if (shareFormDialog.open && shareLink.value === url && !shareStatus.textContent) {
      shareStatus.textContent = translate('تعذّر عرض رمز QR.');
    }
    return;
  }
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
  canvas.hidden = false;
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
  let optional = ['closes_at', 'allow_multiple_responses', 'cover_image', 'theme', 'thank_you_message'];
  let result;
  for (;;) {
    result = await query([fields, ...optional].join(','));
    const missing = optional.find(column => isMissingFormColumn(result.error, column));
    if (!missing) break;
    optional = optional.filter(column => column !== missing);
  }
  const { data, error } = result;
  if (error || !data) {
    const closed = !error && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      ? (await backend.rpc('forma_public_form_closed', { form_uuid: id })).data === true : false;
    showSharedFormUnavailable(closed ? 'closed' : undefined);
    return;
  }
  if (data.closes_at && new Date(data.closes_at) <= new Date()) {
    showSharedFormUnavailable('closed');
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

function showSharedFormUnavailable(reason) {
  const closed = reason === 'closed';
  const card = document.createElement('section');
  card.className = 'submission-confirmation form-unavailable';
  card.setAttribute('role', 'status');
  const icon = document.createElement('span');
  icon.className = 'submission-check form-unavailable-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = closed
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>';
  const title = document.createElement('h1');
  title.textContent = translate(closed ? 'النموذج مغلق' : 'النموذج غير متاح');
  const body = document.createElement('p');
  body.textContent = translate(closed
    ? 'أوقف مالك النموذج استقبال الردود حاليًا.'
    : 'قد يكون الرابط غير صحيح، أو أن مالك النموذج أوقف نشره.');
  card.append(icon, title, body);
  $('#sharedFormContent').replaceChildren(card);
}

let previewOpenRequest = 0;
async function preview(id = null, template = null) {
  const saved = id && cloudForms.find(form => form.id === id);
  const request = ++previewOpenRequest;
  if (saved) {
    const owner = workspaceOwner();
    if (!await ensureFormCover(saved) || request !== previewOpenRequest || !account || owner !== workspaceOwner()) return;
  }
  const form = sharedForm || saved || template || {
    title: $('#formTitle').value,
    welcome: $('#welcomeTitle').value,
    desc: $('#welcomeDesc').value,
    closes_at: availability.value === 'scheduled' && deadlineDateTime.value ? new Date(deadlineDateTime.value).toISOString() : null,
    cover_image: coverImage,
    theme: formTheme,
    questions,
  };
  const container = sharedForm ? $('#sharedFormContent') : $('#livePreview');
  applyTheme(container, form.theme);
  const questionsCount = form.questions.length;
  container.innerHTML = `
    <form class="preview-live ${sharedForm ? 'shared-survey' : ''}" aria-labelledby="surveyTitle">
      ${form.cover_image && coverFormat.test(form.cover_image) ? `<img class="survey-cover" src="${escapeHtml(form.cover_image)}" alt="">` : '<div class="survey-accent-strip" aria-hidden="true"></div>'}
      <header class="survey-heading">
        <h1 id="surveyTitle" dir="auto">${escapeHtml(form.title)}</h1>
        ${form.welcome && form.welcome.trim() !== form.title.trim() ? `<h2 dir="auto">${escapeHtml(form.welcome)}</h2>` : ''}
        ${form.desc ? `<p dir="auto">${escapeHtml(form.desc)}</p>` : ''}
      </header>
      <div class="survey-summary">
        <span>${translate('{count} أسئلة').replace('{count}', questionsCount)}</span>
        ${form.closes_at ? `<span>${translate('يُغلق في')} <bdi>${escapeHtml(formatWorkspaceDate(form.closes_at))}</bdi></span>` : ''}
        ${form.questions.some(question => question.required) ? `<span><b class="required-label">*</b> ${translate('سؤال إلزامي')}</span>` : ''}
        <output class="survey-progress-text"></output>
        <progress class="survey-progress" max="${Math.max(1,questionsCount)}" value="0" aria-label="${translate('تقدّم الإجابات')}"></progress>
      </div>
      <div class="survey-questions">
      ${form.questions.map(question => {
        const title = escapeHtml(question.title);
        const required = question.required ? ' <span class="required-label" aria-hidden="true">*</span>' : '';
        const field = fieldFor(question);
        return ['choice', 'rating'].includes(question.type)
          ? `<fieldset class="q" dir="auto"><legend>${title}${required}</legend>${field}</fieldset>`
          : `<div class="q" dir="auto"><label for="answer-${question.id}">${title}${required}</label>${field}</div>`;
      }).join('')}
      </div>
      <div class="survey-actions">
        <button class="btn primary" type="submit">${translate(sharedForm ? 'إرسال الإجابات' : 'تجربة الإرسال')}</button>
        <span class="survey-required-remaining"></span>
        <p class="survey-safety">${translate('لا تُرسل كلمات مرور أو بيانات بنكية عبر هذا النموذج.')}</p>
        <p class="preview-status" role="status"></p>
      </div>
    </form>`;
  setupSurvey($('.preview-live', container));
  if (sharedForm) document.title = `${form.title} | FORMA`;
  else $('#previewDialog').showModal();
}

function setupSurvey(form) {
  const groups = [...form.querySelectorAll('.q')];
  const answered = group => {
    const field = $('input,textarea', group);
    if (field.type === 'radio') return Boolean($('input:checked', group));
    return field.type === 'file' ? Boolean(field.files.length) : Boolean(field.value.trim());
  };
  const updateProgress = () => {
    const completed = groups.filter(answered).length;
    const remaining = groups.filter(group => $('[required]', group) && !answered(group)).length;
    $('.survey-progress', form).value = completed;
    $('.survey-progress-text', form).textContent = translate('{done} من {total}')
      .replace('{done}', completed).replace('{total}', groups.length);
    $('.survey-required-remaining', form).textContent = remaining
      ? translate('الأسئلة الإلزامية المتبقية: {count}').replace('{count}', remaining) : '';
  };
  const showError = (field, message) => {
    const group = field.closest('.q');
    let error = $('.survey-field-error', group);
    if (!error) {
      error = document.createElement('small');
      error.className = 'survey-field-error';
      error.id = field.name + '-error';
      group.append(error);
    }
    error.textContent = message;
    for (const input of group.querySelectorAll('input,textarea')) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      const descriptions = (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id && id !== error.id);
      if (message) descriptions.push(error.id);
      if (descriptions.length) input.setAttribute('aria-describedby', descriptions.join(' '));
      else input.removeAttribute('aria-describedby');
    }
  };
  form.addEventListener('invalid', event => {
    const field = event.target;
    showError(field, field.validity.valueMissing ? translate('هذا السؤال إلزامي') : field.validationMessage);
  }, true);
  const update = event => {
    const field = event.target;
    if (field.validity?.valid && $('.survey-field-error', field.closest('.q'))) showError(field, '');
    updateProgress();
  };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  for (const area of form.querySelectorAll('.survey-file')) {
    area.addEventListener('dragover', event => {
      event.preventDefault();
      area.classList.add('file-dragging');
    });
    area.addEventListener('dragleave', event => {
      if (!area.contains(event.relatedTarget)) area.classList.remove('file-dragging');
    });
    area.addEventListener('drop', event => {
      event.preventDefault();
      area.classList.remove('file-dragging');
      if (!event.dataTransfer.files.length) return;
      const field = $('input', area);
      const files = new DataTransfer();
      files.items.add(event.dataTransfer.files[0]);
      field.files = files.files;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  updateProgress();
}

function fieldFor(question) {
  const required = question.required ? ' required' : '';
  const name = `answer-${question.id}`;
  const attributes = `id="${name}" name="${name}"${required}`;
  if (question.type === 'file') return `<div class="survey-file"><label for="${name}">${translate('اسحب الملف هنا أو اختر من جهازك')}</label><input type="file" ${attributes} accept=".pdf,.png,.jpg,.jpeg" aria-describedby="${name}-hint"><small id="${name}-hint" class="file-hint">${translate('PDF أو PNG أو JPG · الحد الإجمالي 2 ميغابايت')}</small></div>`;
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
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go){const el=$('#'+b.dataset.go);el?el.scrollIntoView():scrollTo(0,0)}if(b.dataset.action==='signup')showAuth('signup');if(b.dataset.action==='login')showAuth('login');if(b.dataset.authMode)showAuth(b.dataset.authMode);if(b.hasAttribute('data-close')){const dialog=b.closest('dialog');if(dialog.id==='builderDialog'){await closeBuilder();return;}dialog.close();}if(b.dataset.action==='logout')confirmSignOut();if(b.dataset.action==='newForm')requestFormName();if(b.dataset.action==='previewForm')preview();if(b.dataset.action==='saveDraft')saveForm();if(b.dataset.action==='demo'){$('.form-preview').scrollIntoView({behavior:'smooth'})}if(b.dataset.template){if(user())requestFormName(translate(b.dataset.template), b.dataset.template);else showAuth('signup')}if(b.dataset.deleteQ){markBuilderDirty();questions=questions.filter(q=>String(q.id)!==b.dataset.deleteQ);renderQuestions()}if(b.dataset.edit)openBuilder(b.dataset.edit);if(b.dataset.preview)preview(b.dataset.preview);if(b.dataset.tab)showWorkspaceTab(b);});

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
  { key: 'basic', name: 'بيسك', price: 0, responses: 'حتى 500 رد', description: 'للبدء وتجربة إنشاء النماذج.', features: ['إنشاء النماذج ومشاركتها', 'تخصيص مظهر النموذج', 'تصدير الردود إلى CSV'] },
  { key: 'plus', name: 'بلس', price: 49, responses: 'ردود غير محدودة', description: 'لمن يجمع الردود باستمرار ويعمل مع فريق.', inherits: 'كل مزايا بيسك', features: ['التعاون مع 3 أعضاء', 'صلاحيات مخصصة للأعضاء'] },
  { key: 'pro', name: 'برو', price: 79, responses: 'ردود غير محدودة', description: 'للفرق التي تعمل على النماذج معًا.', inherits: 'كل مزايا بلس', features: ['إنشاء النماذج بالذكاء الاصطناعي'] },
];
let billingPlan = 'basic';
let billingEnabled = false;

async function readWorkspacePlan() {
  if (teamWorkspace) {
    const { data } = await backend.rpc('forma_workspace_plan', { workspace_owner: workspaceOwner() });
    return ['plus', 'pro'].includes(data) ? data : 'basic';
  }
  const { data } = await backend.from('forma_subscriptions').select('plan')
    .eq('active', true).gt('period_end', new Date().toISOString());
  return data?.some(item => item.plan === 'pro') ? 'pro'
    : data?.some(item => item.plan === 'plus') ? 'plus' : 'basic';
}

function planPrice(plan, prominent = false) {
  if (!plan.price) return `<strong>${translate('مجانًا')}</strong>`;
  const priceFormat = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  });
  const amount = `<bdi>${priceFormat.format(plan.price)}</bdi>`;
  const unit = `<span><bdi>${locale === 'ar' ? 'ر.س.' : 'SAR'}</bdi> / ${translate('شهريًا')}</span>`;
  return prominent ? `<strong>${amount}</strong> ${unit}` : `${amount} ${unit}`;
}

function renderPlans(inSettings = false) {
  const visiblePlans = inSettings && !billingEnabled ? subscriptionPlans.filter(plan => plan.key === billingPlan) : subscriptionPlans;
  return `<div class="plans-grid">${visiblePlans.map(plan => `
    <article class="plan-card ${inSettings && plan.key === billingPlan ? 'is-current' : ''}" data-plan-key="${plan.key}">
      ${plan.key === 'plus' ? `<span class="status-badge plan-recommended">${translate('موصى بها')}</span>` : ''}
      <h3>${translate(plan.name)}</h3>
      <p class="plan-description">${translate(plan.description)}</p>
      <p class="plan-price">${planPrice(plan, true)}</p>
      <div class="plan-action">${renderPlanAction(plan, inSettings)}</div>
      <div class="plan-features">
        ${plan.inherits ? `<p>${translate(plan.inherits)}</p>` : ''}
        <ul>${[plan.responses, ...plan.features].map(feature => `<li>${translate(feature)}</li>`).join('')}</ul>
      </div>
    </article>`).join('')}</div>`;
}

function renderPlanAction(plan, inSettings) {
  if (inSettings && plan.key === billingPlan) return `<p class="plan-status">${translate('خطتك الحالية')}</p>`;
  if (!plan.price && !inSettings) return `<button class="btn plan-public-action" data-plan-action="basic" data-action="signup">${translate('ابدأ مجانًا')}</button>`;
  if (!inSettings && plan.price) return `<button class="btn plan-public-action" data-plan-action="${plan.key}" data-landing-plan="${plan.key}">${translate(plan.key === 'plus' ? 'عرض باقة بلس' : 'عرض باقة برو')}</button>`;
  if (inSettings && billingEnabled && billingPlan === 'basic' && plan.price) {
    return `<button class="btn primary" data-subscribe="${plan.key}">${translate(plan.key === 'plus' ? 'الترقية إلى بلس' : 'الترقية إلى برو')}</button>`;
  }
  if (plan.price && !billingEnabled) {
    return `<p class="plan-status">${translate('الاشتراك غير متاح حاليًا')}</p>`;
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
  $('#settingsUpgrade').hidden = !(billingEnabled && billingPlan === 'basic');
  $('#settingsPlanComparison').hidden = !billingEnabled;
  const subscription = plans.find(item => item.plan === billingPlan);
  $('#billingPeriod').textContent = subscription
    ? `${translate(subscription.cancel_at_period_end ? 'ينتهي في' : 'يتجدد في')} ${formatWorkspaceDate(subscription.period_end)}`
    : '';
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
  pricingContent.innerHTML = renderPlans() + `<details class="landing-comparison public-comparison">
    <summary>${translate('قارن الباقات')}</summary>${renderPlanComparison(true)}</details>`;
}

function renderPlanComparison(landing = false) {
  const comparison = subscriptionPlans.flatMap((plan, tier) => plan.features.map(feature => ({ feature, tier })));
  comparison.splice(1, 0, { feature: 'عدد الردود' });
  return `<div class="plan-table-wrap"><table aria-label="${translate('قارن الباقات')}"><thead><tr><th scope="col">${translate('المميزات')}</th>
      ${subscriptionPlans.map(plan => `<th scope="col">${translate(plan.name)}<small>${planPrice(plan)}</small></th>`).join('')}</tr></thead>
      <tbody>${comparison.map(({ feature, tier }) => `<tr><th scope="row">${translate(feature)}</th>
        ${subscriptionPlans.map((plan, index) => {
          if (tier === undefined) return `<td>${translate(plan.responses)}</td>`;
          const included = index >= tier;
          return `<td class="${included ? 'plan-included' : 'plan-excluded'}" aria-label="${translate(included ? 'متاح' : 'غير متاح')}">${included ? '✓' : '—'}</td>`;
        }).join('')}</tr>`).join('')}</tbody>
      ${landing ? `<tfoot><tr><td></td>${subscriptionPlans.map(plan => `<td>${renderPlanAction(plan, false)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}

function showSettings() {
  const profile = user();
  if (!profile) return;
  billingPlan = 'basic';
  billingEnabled = false;

  const sections = [['account', 'معلومات الحساب'], ['subscription', 'الاشتراك والخطط'], ['security', 'الأمان'], ['appearance', 'المظهر']];
  $('#dashboard').innerHTML = `
    <div class="settings-page">
      <nav class="settings-navigation" aria-label="${translate('الإعدادات')}">
        ${sections.map(([id, label], index) => `<button class="btn soft" type="button" data-settings-jump="${id}" aria-current="${index === 0 ? 'location' : 'false'}">${translate(label)}</button>`).join('')}
      </nav>
      <div class="settings-content">
      <section class="settings-card" id="settings-account" aria-label="${translate('معلومات الحساب')}">
        <div class="settings-profile">
          <span id="settingsAvatar" class="settings-avatar" aria-hidden="true">${escapeHtml(settingsInitials(profile.name))}</span>
          <div><h3 id="settingsName" dir="auto">${escapeHtml(profile.name)}</h3>
          <p><bdi id="settingsEmail">${escapeHtml(profile.email)}</bdi>
            <span class="status-badge ${account.email_confirmed_at ? 'is-verified' : ''}">${account.email_confirmed_at ? '✓ ' : ''}${translate(account.email_confirmed_at ? 'تم التحقق' : 'بانتظار التحقق')}</span></p></div>
        </div>
        <details><summary class="btn soft">${translate('تعديل معلومات الحساب')}</summary>
          <form class="settings-edit" data-account-setting="profile">
            <label>${translate('الاسم الكامل')}<input name="name" value="${escapeHtml(profile.name)}" required maxlength="150" autocomplete="name"></label>
            <label>${translate('البريد الإلكتروني')}<input type="email" name="email" value="${escapeHtml(profile.email)}" required dir="ltr" autocomplete="email"></label>
            <button class="btn soft" type="submit">${translate('حفظ')}</button><p role="status"></p>
          </form>
        </details>
      </section>
      <section class="settings-card settings-plans" id="settings-subscription">
        <div class="settings-subscription-head"><div>
          <h3>${translate('الاشتراك')}</h3>
          <p>${translate('الخطة الحالية')} <strong class="status-badge" id="currentBillingPlan">${translate(subscriptionPlans[0].name)}</strong></p>
          <p id="billingPeriod"></p>
        </div>
        ${!teamWorkspace ? `<dl class="settings-usage">
          <div><dt>${translate('إجمالي النماذج')}</dt><dd id="settingsFormCount"></dd></div>
          <div><dt>${translate('إجمالي الردود')}</dt><dd id="settingsResponseCount"></dd></div>
        </dl>` : ''}</div>
        <div class="settings-upgrade" id="settingsUpgrade" hidden>
          <strong>${translate('اجمع ردودًا غير محدودة مع بلس')}</strong>
          <button type="button" class="btn soft" data-subscribe="plus">${translate('الترقية إلى بلس')}</button>
        </div>
        <p id="billingNotice" role="status"></p>
        <div id="settingsBillingPlans">${renderPlans(true)}</div>
        <details class="settings-comparison landing-comparison" id="settingsPlanComparison" hidden><summary>${translate('قارن الباقات')}</summary>${renderPlanComparison()}</details>
      </section>
      <section class="settings-card" id="settings-security">
        <h3>${translate('الأمان')}</h3>
        <details><summary class="btn soft">${translate('تغيير كلمة المرور')}</summary>
          <form class="settings-edit" data-account-setting="password">
            <label>${translate('كلمة المرور الجديدة')}<input type="password" name="password" required minlength="6" autocomplete="new-password"></label>
            <button class="btn soft" type="submit">${translate('تغيير كلمة المرور')}</button><p role="status"></p>
          </form>
        </details>
      </section>
      <section class="settings-card" id="settings-appearance">
        <h3>${translate('المظهر')}</h3>
        <div class="settings-theme-options" role="group" aria-label="${translate('المظهر')}">
          ${[['light', 'فاتح'], ['dark', 'داكن'], ['system', 'حسب الجهاز']].map(([value, label]) => `<button type="button" class="btn soft" data-workspace-appearance="${value}" aria-pressed="${workspaceAppearance === value}">${translate(label)}</button>`).join('')}
        </div>
      </section>
      </div>
    </div>`;
  updateSettingsUsage();
  refreshBilling($('#settingsBillingPlans')).catch(reportDatabaseError);
}

function settingsInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0] ?? '').join('').toUpperCase() || 'F';
}

function updateSettingsUsage() {
  const forms = $('#settingsFormCount');
  if (!forms) return;
  const number = new Intl.NumberFormat(locale);
  forms.textContent = number.format(cloudForms.length);
  $('#settingsResponseCount').textContent = number.format(cloudForms.reduce((sum, form) => sum + (form.responses ?? 0), 0));
}

$('#dashboard').addEventListener('click', event => {
  const jump = event.target.closest('[data-settings-jump]');
  if (jump) {
    const target = document.getElementById(`settings-${jump.dataset.settingsJump}`);
    for (const link of $$('[data-settings-jump]')) link.setAttribute('aria-current', link === jump ? 'location' : 'false');
    target?.scrollIntoView({ block: 'start' });
    return;
  }
  const button = event.target.closest('[data-workspace-appearance]');
  if (!button) return;
  workspaceAppearance = button.dataset.workspaceAppearance;
  for (const option of $$('[data-workspace-appearance]')) option.setAttribute('aria-pressed', String(option === button));
  applyWorkspaceAppearance();
  try { localStorage.setItem('forma_workspace_appearance', workspaceAppearance); } catch {}
});

$('#dashboard').addEventListener('submit', async event => {
  const form = event.target.closest('[data-account-setting]');
  if (!form) return;
  event.preventDefault();
  const button = $('button[type="submit"]', form);
  if (button.disabled) return;
  const status = $('[role="status"]', form);
  const fields = new FormData(form);
  const profile = form.dataset.accountSetting === 'profile';
  const email = profile ? String(fields.get('email')).trim().toLowerCase() : '';
  const changeEmail = profile && email !== account.email.toLowerCase();
  const name = profile ? String(fields.get('name')).trim() : '';
  if (profile && !name) return;
  button.disabled = true;
  try {
    const { data, error } = await backend.auth.updateUser(profile
      ? { data: { name }, ...(changeEmail ? { email } : {}) }
      : { password: fields.get('password') }, { emailRedirectTo: siteUrl });
    if (error) throw error;
    account = data.user;
    if (profile) {
      $('#userName').textContent = user().name;
      $('#userEmail').textContent = account.email;
      $('#sidebarMenuName').textContent = user().name;
      const settingsName = $('#settingsName');
      if (form.isConnected && settingsName) {
        settingsName.textContent = user().name;
        $('#settingsEmail').textContent = account.email;
        $('#settingsAvatar').textContent = settingsInitials(user().name);
      }
      const firstName = displayFirstName(user().name);
      $('#helloName').textContent = firstName;
      $('#avatar').textContent = firstName[0] || 'F';
    } else form.reset();
    status.textContent = translate(changeEmail ? 'راجع بريدك لتأكيد تغيير العنوان.' : 'تم حفظ التغييرات.');
  } catch (error) {
    console.error(error);
    status.textContent = translate('تعذّر الحفظ');
  } finally {
    button.disabled = false;
  }
});

const teamRoles = {
  'مشاهد': ['responses'],
  'محرر': ['create', 'edit', 'responses'],
  'مشرف': Object.keys(teamPermissions),
};

function teamRole(permissions) {
  return Object.entries(teamRoles).find(([, values]) =>
    values.length === permissions.length && values.every(value => permissions.includes(value)))?.[0] ?? 'مخصص';
}

function teamPermissionFields(selected = []) {
  return `<fieldset class="team-permissions">
    <legend>${translate('الصلاحيات')}</legend>
    <label>${translate('الدور')} <select data-team-role>
      ${['مخصص', ...Object.keys(teamRoles)].map(role => `<option value="${escapeHtml(role)}" ${role === teamRole(selected) ? 'selected' : ''}>${translate(role)}</option>`).join('')}
    </select></label>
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
    <div class="team-grid">
      <form class="settings-card team-user-form" data-team-user-form hidden>
        <h3>${translate('إضافة مستخدم')}</h3>
        <p>${translate('أضف البريد الذي يستخدمه زميلك في FORMA. تظهر له مساحة العمل بعد التحقق من بريده وتسجيل الدخول.')
          .replace('FORMA', '<bdi>FORMA</bdi>')}</p>
        <label>${translate('البريد الإلكتروني')}<input type="email" name="email" required maxlength="254" autocomplete="email" placeholder="name@example.com" dir="ltr"></label>
        ${teamPermissionFields()}
        <button class="btn primary" type="submit" disabled>${translate('إضافة مستخدم')}</button>
        <p class="team-status" role="status"></p>
      </form>
      <section class="settings-card" id="teamPlanGate" aria-busy="true"><p role="status">${translate('جارٍ تحميل المستخدمين…')}</p></section>
      <section class="settings-card">
        <h3>${translate('مستخدمو مساحة العمل')} <bdi id="teamMemberCount"></bdi></h3>
        <div id="teamUserList" aria-busy="true"></div>
      </section>
    </div>`;
  const list = $('#teamUserList');
  const addForm = $('[data-team-user-form]', dashboard);
  const [plan, directory] = await Promise.all([readWorkspacePlan(), backend.rpc('forma_team_directory')]);
  const { data, error } = directory.error?.code === 'PGRST202' ? await backend.from('forma_team_users')
    .select('email,permissions').eq('owner_id', account.id).order('email') : directory;
  if (!list.isConnected) return;
  list.removeAttribute('aria-busy');
  if (error) {
    $('#teamPlanGate').hidden = true;
    list.textContent = translate('تعذّر تحميل المستخدمين. تأكد من تطبيق تحديث المستخدمين في Supabase.');
    return;
  }
  const gate = $('#teamPlanGate');
  gate.removeAttribute('aria-busy');
  const supportsTeam = plan === 'plus' || plan === 'pro';
  $('#teamMemberCount').textContent = supportsTeam ? `${data.length} / 3` : String(data.length);
  addForm.dataset.canInvite = String(supportsTeam && data.length < 3);
  addForm.hidden = addForm.dataset.canInvite !== 'true';
  gate.hidden = !addForm.hidden;
  if (addForm.dataset.canInvite !== 'true') {
    gate.innerHTML = `<h3>${translate('إضافة مستخدم')}</h3><p>${translate(supportsTeam ? 'وصلت إلى حد الأعضاء.' : 'إضافة الأعضاء متاحة في باقتي بلس وبرو.')}</p>`;
    if (!supportsTeam) {
      const availability = await backend.functions.invoke('whop-checkout', { body: { action: 'status' } }).catch(() => null);
      if (gate.isConnected && availability?.data?.enabled === true) gate.insertAdjacentHTML('beforeend',
        `<button type="button" class="btn soft" data-open-plans>${translate('عرض الباقات')}</button>`);
    }
  }
  const emailInput = $('input[name="email"]', addForm);
  const submit = $('button[type="submit"]', addForm);
  const validateInvitation = () => {
    submit.disabled = addForm.dataset.canInvite !== 'true' || !emailInput.validity.valid;
  };
  emailInput.addEventListener('input', validateInvitation);
  validateInvitation();
  list.innerHTML = data.length ? data.map(member => `
    <details class="team-member">
      <summary><span class="member-avatar" aria-hidden="true">${escapeHtml((member.display_name || member.email)[0].toUpperCase())}</span>
        <span><strong><bdi>${escapeHtml(member.display_name || member.email)}</bdi></strong>
          ${member.display_name ? `<small><bdi>${escapeHtml(member.email)}</bdi></small>` : ''}</span>
        <span class="status-badge">${translate(teamRole(member.permissions))}</span>
        ${member.active == null ? '' : `<span class="status-badge ${member.active ? 'is-verified' : ''}">${translate(member.active ? 'نشط' : 'مدعو')}</span>`}
      </summary>
      <form class="team-user-form" data-team-user-form data-edit-email="${escapeHtml(member.email)}">
        ${teamPermissionFields(member.permissions)}
        <div class="form-actions">
          <button class="btn primary" type="submit">${translate('حفظ')}</button>
          <button type="button" class="btn soft" data-revoke-team-access>${translate('إزالة الوصول')}</button>
        </div>
        <p class="team-status" role="status"></p>
      </form>
    </details>`).join('') : `<p>${translate('لا يوجد مستخدمون مضافون بعد.')}</p>`;
  for (const fieldset of list.querySelectorAll('.team-permissions')) {
    const checked = fieldset.querySelectorAll('[name="permission"]:checked').length;
    $('[data-all-permissions]', fieldset).indeterminate = checked > 0 && checked < Object.keys(teamPermissions).length;
  }
}

$('#dashboard').addEventListener('change', event => {
  const fieldset = event.target.closest('.team-permissions');
  if (!fieldset) return;
  const all = $('[data-all-permissions]', fieldset);
  const items = [...fieldset.querySelectorAll('[name="permission"]')];
  const role = $('[data-team-role]', fieldset);
  if (event.target === all) items.forEach(item => { item.checked = all.checked; });
  if (event.target === role && teamRoles[role.value]) {
    items.forEach(item => { item.checked = teamRoles[role.value].includes(item.value); });
  }
  const count = items.filter(item => item.checked).length;
  all.checked = count === items.length;
  all.indeterminate = count > 0 && count < items.length;
  if (event.target !== role) role.value = teamRole(items.filter(item => item.checked).map(item => item.value));
});

$('#dashboard').addEventListener('submit', async event => {
  const form = event.target.closest('[data-team-user-form]');
  if (!form) return;
  event.preventDefault();
  if (teamWorkspace) return;
  if (!form.dataset.editEmail && form.dataset.canInvite !== 'true') return;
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
  dashboard.innerHTML = `<div class="response-list" aria-busy="true"><p role="status">${translate('جارٍ تحميل الردود…')}</p></div>`;
  const list = $('.response-list', dashboard);
  const ownerId = workspaceOwner();
  const groups = new Map();
  const closedForms = new Set(cloudForms.filter(form => form.closes_at && new Date(form.closes_at) <= new Date()).map(form => form.id));
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await backend.from('forma_responses')
      .select('*,forma_forms!inner(title,welcome,description,questions,published)')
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
        status: !response.forma_forms?.published ? 'draft'
          : closedForms.has(response.form_id) ? 'closed' : 'published',
        responses: [],
      };
      group.responses.push(response);
      groups.set(response.form_id, group);
    }
    if (data.length < pageSize) break;
  }
  if (!list.isConnected || ownerId !== workspaceOwner()) return;
  list.removeAttribute('aria-busy');
  recordResponseVisit();
  if (!groups.size) {
    list.innerHTML = `<h3>${translate('لا توجد ردود جديدة بعد')}</h3>`;
    return;
  }
  list.innerHTML = `<div class="view-toolbar">
    <label>${translate('البحث في الردود')} <input type="search" data-response-search></label>
    <details class="response-filters"><summary class="btn soft">${translate('تصفية')}</summary><div class="response-filter-grid">
    <label>${translate('تصفية حسب النموذج')} <select data-response-form><option value="">${translate('كل النماذج')}</option>
      ${[...groups].map(([id, group]) => `<option value="${escapeHtml(id)}">${escapeHtml(group.title)}</option>`).join('')}
    </select></label>
    <label>${translate('حالة النموذج')} <select data-response-state><option value="">${translate('الكل')}</option>
      <option value="published">${translate('منشور')}</option><option value="closed">${translate('مغلق')}</option><option value="draft">${translate('مسودة')}</option>
    </select></label>
    <label>${translate('الفترة')} <select data-response-period><option value="">${translate('الكل')}</option>
      <option value="1">${translate('اليوم')}</option><option value="7">${translate('آخر 7 أيام')}</option>
      <option value="30">${translate('آخر 30 يومًا')}</option><option value="custom">${translate('مخصص')}</option></select></label>
    <label data-custom-period hidden>${translate('من تاريخ')} <input type="date" data-response-from></label>
    <label data-custom-period hidden>${translate('إلى تاريخ')} <input type="date" data-response-to></label>
    <label>${translate('العرض')} <select data-response-view><option value="table">${translate('جدول')}</option><option value="cards">${translate('بطاقات')}</option><option value="summary">${translate('ملخص')}</option></select></label>
    <label>${translate('ترتيب الردود')} <select data-response-sort><option value="newest">${translate('الأحدث أولًا')}</option><option value="oldest">${translate('الأقدم أولًا')}</option></select></label>
    </div></details>
  </div><div data-response-results></div>`;
  const pages = new Map();
  const selection = new Set();
  const canDelete = canInWorkspace('delete');
  const results = $('[data-response-results]', list);
  const render = () => {
    const query = $('[data-response-search]', list).value.trim().toLocaleLowerCase(locale);
    const selected = $('[data-response-form]', list).value;
    const state = $('[data-response-state]', list).value;
    const period = $('[data-response-period]', list).value;
    const from = period === 'custom' ? $('[data-response-from]', list).value : '';
    const to = period === 'custom' ? $('[data-response-to]', list).value : '';
    for (const control of $$('[data-custom-period]', list)) control.hidden = period !== 'custom';
    const since = period && period !== 'custom' ? new Date() : null;
    if (since) {
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - Number(period) + 1);
    }
    const view = $('[data-response-view]', list).value;
    const sort = $('[data-response-sort]', list).value;
    results.dataset.view = view;
    results.innerHTML = [...groups].map(([id, group]) => {
      if ((selected && id !== selected) || (state && group.status !== state)) return '';
      const filtered = group.responses.map((response, index) => ({ response, number: group.responses.length - index }))
        .filter(({ response }) => {
          const sent = new Date(response.submitted_at);
          if (since && sent < since) return false;
          if ((from && sent < new Date(from + 'T00:00:00')) || (to && sent > new Date(to + 'T23:59:59.999'))) return false;
          if (!query) return true;
          const questions = (response.form_snapshot ?? response.forma_forms)?.questions ?? [];
          const text = questions.map(question => {
            const answer = response.answers?.[question.id];
            return `${question.title} ${answer?.attachment_name ?? responseAnswerLabel(question, answer)}`;
          }).join(' ');
          return `${group.title} ${text} ${JSON.stringify(response.answers)}`.toLocaleLowerCase(locale).includes(query);
        });
      if (!filtered.length) return '';
      if (sort === 'oldest') filtered.reverse();
      const columns = group.responses[0].forma_forms?.questions ?? [];
      const tableColumns = columns.filter(question => question.title.trim()).slice(0, 3);
      const page = Math.min(pages.get(id) ?? 0, Math.ceil(filtered.length / 20) - 1);
      return `<section class="response-group" data-response-group="${escapeHtml(id)}">
        <h3><bdi>${escapeHtml(group.title)}</bdi><span>${translate('الردود')} <bdi>${filtered.length}</bdi></span>
          <button class="btn soft" type="button" data-export-responses>${translate('تصدير CSV')}</button>
        </h3>
        ${canDelete && view !== 'summary' ? `<button class="btn response-delete-selected" type="button" data-delete-responses ${group.responses.some(response => selection.has(response.id)) ? '' : 'hidden'}>${translate('حذف الردود المحددة')}</button>` : ''}
        ${view === 'summary' ? renderResponseSummary(columns, filtered) : ''}
        ${view === 'table' ? `<div class="response-table-wrap"><table class="response-table"><thead><tr>
          ${canDelete ? `<th scope="col" class="response-selection-cell">${translate('تحديد')}</th>` : ''}
          <th scope="col">${translate('رقم الرد')}</th>${tableColumns.map(question => `<th scope="col" dir="auto">${escapeHtml(question.title)}</th>`).join('')}<th scope="col">${translate('وقت الإرسال')}</th>
          </tr></thead><tbody>` : ''}
        ${view === 'summary' ? '' : filtered.slice(page * 20, page * 20 + 20).map(({ response, number }) => {
          const checkbox = canDelete ? `<input type="checkbox" class="response-select" value="${escapeHtml(response.id)}"
            aria-label="${translate('تحديد الرد')} ${number}" ${selection.has(response.id) ? 'checked' : ''}>` : '';
          return view === 'table'
            ? `<tr>${canDelete ? `<td class="response-selection-cell">${checkbox}</td>` : ''}<td><button type="button" class="btn soft" data-view-response="${escapeHtml(response.id)}" data-response-number="${number}" aria-label="${translate('الرد رقم')} ${number}"><bdi>${number}</bdi></button></td>
                ${tableColumns.map(question => `<td class="response-answer-cell"><span>${escapeHtml(question.title)}</span><bdi>${escapeHtml(responseColumnValue(response, question) ?? '—')}</bdi></td>`).join('')}
                <td><time datetime="${escapeHtml(response.submitted_at)}">${formatWorkspaceDate(response.submitted_at)}</time></td></tr>`
            : `<div class="response-row">${checkbox}${renderResponse(response, number)}</div>`;
        }).join('')}
        ${view === 'table' ? '</tbody></table></div>' : ''}
        ${view !== 'summary' && filtered.length > 20 ? `<div class="response-pagination">
          <button class="btn soft" data-response-page="${page - 1}" ${page ? '' : 'disabled'}>${translate('السابق')}</button>
          <bdi>${page + 1} / ${Math.ceil(filtered.length / 20)}</bdi>
          <button class="btn soft" data-response-page="${page + 1}" ${(page + 1) * 20 < filtered.length ? '' : 'disabled'}>${translate('التالي')}</button>
        </div>` : ''}
      </section>`;
    }).join('') || `<p class="empty">${translate('لا توجد نتائج مطابقة.')}</p>`;
  };
  $('.view-toolbar', list).addEventListener('input', () => { pages.clear(); selection.clear(); render(); });
  results.addEventListener('change', event => {
    const checkbox = event.target.closest('.response-select');
    if (!checkbox) return;
    if (checkbox.checked) selection.add(checkbox.value);
    else selection.delete(checkbox.value);
    const section = checkbox.closest('[data-response-group]');
    const group = groups.get(section.dataset.responseGroup);
    $('[data-delete-responses]', section).hidden = !group.responses.some(response => selection.has(response.id));
  });
  list.addEventListener('click', event => {
    const row = event.target.closest('[data-view-response]');
    if (row) {
      const group = groups.get(row.closest('[data-response-group]').dataset.responseGroup);
      const response = group.responses.find(item => item.id === row.dataset.viewResponse);
      if (response) showResponseDrawer(response, Number(row.dataset.responseNumber));
      return;
    }
    const remove = event.target.closest('[data-delete-responses]');
    if (remove && !remove.disabled && canDelete && canInWorkspace('delete') && ownerId === workspaceOwner()) {
      const group = groups.get(remove.closest('[data-response-group]').dataset.responseGroup);
      confirmResponseDeletion(group.responses.filter(response => selection.has(response.id)).map(response => response.id));
      return;
    }
    const page = event.target.closest('[data-response-page]');
    if (page && !page.disabled) {
      pages.set(page.closest('[data-response-group]').dataset.responseGroup, Number(page.dataset.responsePage));
      render();
      return;
    }
    const button = event.target.closest('[data-export-responses]');
    if (!button || button.disabled || ownerId !== workspaceOwner() || !canInWorkspace('responses')) return;
    const section = button.closest('[data-response-group]');
    shareResponseFile(groups.get(section.dataset.responseGroup), button);
  });
  render();
}

function responseColumnValue(response, column) {
  const question = (response.form_snapshot ?? response.forma_forms)?.questions?.find(item =>
    String(item.id) === String(column.id) && item.title === column.title && item.type === column.type);
  const answer = question && response.answers?.[question.id];
  if (answer == null || answer === '') return null;
  return answer.attachment_name ?? responseAnswerLabel(question, answer);
}

function renderResponseSummary(columns, rows) {
  const charts = columns.filter(question => ['choice', 'rating'].includes(question.type)).map(question => {
    const counts = new Map();
    for (const { response } of rows) {
      const label = responseColumnValue(response, question);
      if (label !== null) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    if (!counts.size) return '';
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    return `<section class="response-chart"><h4 dir="auto">${escapeHtml(question.title)}</h4>
      ${[...counts].sort((a,b) => b[1] - a[1]).map(([label, count]) => `<div>
        <bdi>${escapeHtml(label)}</bdi><bdi>${count}</bdi>
        <progress max="${total}" value="${count}" aria-label="${escapeHtml(label)}"></progress></div>`).join('')}</section>`;
  }).join('');
  return charts ? `<div class="response-summary">${charts}</div>` : `<p>${translate('لا توجد إجابات اختيارية لعرض ملخصها.')}</p>`;
}

function showResponseDrawer(response, number) {
  const dialog = document.createElement('dialog');
  dialog.className = 'response-drawer';
  dialog.setAttribute('aria-labelledby', 'responseDrawerTitle');
  dialog.innerHTML = `<header><h2 id="responseDrawerTitle">${translate('الرد رقم')} <bdi>${number}</bdi></h2>
    <button type="button" class="btn soft" data-close autofocus>${translate('إغلاق')}</button></header>
    <time datetime="${escapeHtml(response.submitted_at)}">${formatWorkspaceDate(response.submitted_at)}</time>
    ${renderResponse(response, number, false)}`;
  $('details', dialog).open = true;
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function confirmResponseDeletion(ids) {
  if (!ids.length) return;
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'responseDeleteTitle');
  dialog.setAttribute('aria-describedby', 'responseDeleteMessage');
  dialog.innerHTML = `<form class="settings-edit">
    <h2 id="responseDeleteTitle">${translate('حذف الردود المحددة')}</h2>
    <p id="responseDeleteMessage">${translate('سيتم حذف الردود المحددة ومرفقاتها نهائيًا.')}
      <span class="response-delete-count">${translate('الردود المحددة')} <bdi>${new Intl.NumberFormat(locale).format(ids.length)}</bdi></span></p>
    <div class="form-actions response-delete-actions"><button class="btn soft" type="button" data-close autofocus>${translate('إلغاء')}</button>
      <button class="btn response-delete-confirm" type="submit">${translate('تأكيد الحذف')}</button></div><p role="alert"></p>
  </form>`;
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  $('form', dialog).addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('[type="submit"]', dialog);
    if (button.disabled) return;
    button.disabled = $('[data-close]', dialog).disabled = true;
    try {
      const { error } = await backend.rpc('forma_delete_responses', { response_ids: ids });
      if (error) throw error;
      dialog.close();
      if (activeWorkspaceTab() === 'responses') showResponses().catch(reportDatabaseError);
      loadForms().catch(reportDatabaseError);
    } catch (error) {
      console.error(error);
      $('[role="alert"]', dialog).textContent = translate(error.code === 'PGRST202'
        ? 'فعّل تحديث مساحة العمل في Supabase أولًا.' : 'تعذّر الحفظ');
    } finally {
      button.disabled = $('[data-close]', dialog).disabled = false;
    }
  });
  dialog.addEventListener('cancel', event => {
    if ($('[type="submit"]', dialog).disabled) event.preventDefault();
  });
  document.body.append(dialog);
  dialog.showModal();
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

function renderResponse(response, number, includeDate = true) {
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
        <strong aria-label="${translate('الرد رقم')} ${number}">${includeDate ? translate('الرد رقم') + ' ' : ''}<bdi>${number}</bdi></strong>
        ${includeDate ? `<time datetime="${escapeHtml(response.submitted_at)}">${formatWorkspaceDate(response.submitted_at)}</time>` : ''}
      </summary>
      <div class="response-body">
        ${form?.welcome ? `<h3>${escapeHtml(form.welcome)}</h3>` : ''}
        ${form?.description ? `<p>${escapeHtml(form.description)}</p>` : ''}
        ${response.form_snapshot ? '' : `<p class="response-note">${translate('قد تختلف بعض الأسئلة عن وقت إرسال الرد.')}</p>`}
        ${rows.length ? `<dl>${rows.join('')}</dl>` : `<p>${translate('لا توجد إجابات في هذا الرد.')}</p>`}
      </div>
    </details>`;
}

function responseAttachment(responseId, questionId, value, label) {
  if (typeof value?.attachment_name !== 'string') return escapeHtml(label);
  const attributes = `data-attachment-response="${escapeHtml(responseId)}" data-attachment-question="${escapeHtml(String(questionId))}"`;
  return `<div class="attachment-actions"><bdi>${escapeHtml(value.attachment_name)}</bdi>
    <button type="button" class="btn soft" ${attributes} data-attachment-preview>${translate('معاينة المرفق')}</button>
    <button type="button" class="btn soft" ${attributes}>${translate('تنزيل المرفق')}</button></div>`;
}

function previewAttachment(bytes, { file_name, file_type }) {
  if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file_type)) return false;
  const url = URL.createObjectURL(new Blob([bytes], { type: file_type }));
  const dialog = document.createElement('dialog');
  dialog.className = 'attachment-preview-dialog';
  dialog.setAttribute('aria-label', translate('معاينة المرفق'));
  const heading = document.createElement('h2');
  heading.dir = 'auto';
  heading.textContent = file_name;
  const preview = document.createElement(file_type === 'application/pdf' ? 'iframe' : 'img');
  if (preview.tagName === 'IFRAME') preview.title = file_name;
  else preview.alt = file_name;
  preview.src = url;
  const actions = document.createElement('div');
  actions.className = 'attachment-preview-actions';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn soft';
  close.textContent = translate('إغلاق');
  close.addEventListener('click', () => dialog.close());
  const download = document.createElement('a');
  download.className = 'btn soft';
  download.href = url;
  download.download = file_name;
  download.textContent = translate('تنزيل المرفق');
  actions.append(close, download);
  dialog.append(heading, preview, actions);
  dialog.addEventListener('close', () => {
    dialog.remove();
    URL.revokeObjectURL(url);
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return true;
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-attachment-response]');
  if (!button || button.disabled) return;
  button.disabled = true;
  try {
    const { data, error } = await backend.from('forma_response_attachments')
      .select('file_name,file_type,file_base64')
      .eq('response_id', button.dataset.attachmentResponse)
      .eq('question_id', button.dataset.attachmentQuestion).single();
    if (error) throw error;
    const bytes = Uint8Array.from(atob(data.file_base64), char => char.charCodeAt(0));
    if (button.hasAttribute('data-attachment-preview')) {
      if (button.isConnected && !previewAttachment(bytes, data)) toast(translate('معاينة المرفق غير متاحة.'));
      return;
    }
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
  thanks.textContent = (!alreadySent && sharedForm.thank_you_message) || translate('شكرًا لك، وصلتنا إجابتك.');
  thanks.dir = 'auto';
  confirmation.append(check, title, thanks);
  if (!alreadySent && sharedForm.allow_multiple_responses !== false) {
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn primary';
    again.textContent = translate('إرسال إجابة أخرى');
    again.addEventListener('click', () => { preview(); const heading = $('#surveyTitle'); heading.tabIndex = -1; heading.focus(); });
    confirmation.append(again);
  }
  $('#sharedFormContent').replaceChildren(confirmation);
  title.focus();
}

function submissionErrorMessage(error, hasFileQuestion, singleResponse) {
  if (error?.code === 'PGRST202' && hasFileQuestion) return 'رفع المرفقات غير متاح لهذا النموذج حاليًا.';
  if (error?.code === 'PGRST202' && singleResponse) return 'إعداد الرد الواحد غير متاح لهذا النموذج حاليًا.';
  if (error?.message === 'FORMA_PLAN_RESPONSE_LIMIT') return 'بلغت مساحة العمل الحد المسموح للردود.';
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
$('#surveyThanks').addEventListener('input', markBuilderDirty);
$('#livePreview').addEventListener('submit', submitPreview);
$('#sharedFormContent').addEventListener('submit', submitPreview);
$('#searchForms').addEventListener('input', event => { if (activeWorkspaceTab() === 'forms') renderDashboard(event.target.value); });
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
  if (backend && sharedId) openSharedForm(sharedId).catch(() => showSharedFormUnavailable());
  else showSharedFormUnavailable();
} else backend?.auth.getSession().then(async ({ data, error }) => {
  if (error) return showAuthError(error);
  account = data.session?.user ?? null;
  if (account) {
    enterApp();
    await loadForms();
  }
}).catch(showAuthError);
