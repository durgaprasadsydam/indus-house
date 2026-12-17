(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toggle = $('.nav-toggle');
  const closeNav = () => toggle.setAttribute('aria-expanded','false');
  toggle.onclick = () => toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => { if (!toggle.contains(e.target)) closeNav(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      closeNav();
      toggle.focus();
    }
  });
  document.addEventListener('focusin', e => { if (!e.target.closest('.mast')) closeNav(); });
  $('[data-year]').textContent = new Date().getFullYear();
  const callDialog = $('.call-dialog');
  const desktopCalls = matchMedia('(min-width: 941px) and (hover: hover) and (pointer: fine)');
  document.querySelectorAll('[data-reserve-call]').forEach(link => link.addEventListener('click', event => {
    if (desktopCalls.matches && callDialog) {
      event.preventDefault();
      if (!callDialog.open) callDialog.showModal();
    }
  }));
  if (callDialog) {
    $('.close', callDialog).addEventListener('click', () => callDialog.close());
    callDialog.addEventListener('click', event => { if (event.target === callDialog) callDialog.close(); });
  }
  const opening = $('[data-opening-date]');
  if (opening) {
    const sanDiegoToday = new Intl.DateTimeFormat('sv-SE', {
      timeZone:'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit'
    }).format(new Date());
    if (sanDiegoToday >= opening.dataset.openingDate) opening.hidden = true;
  }
  if (!$('.hero')) return;

  function trackSection() {
    const top = $('.mast').offsetHeight + 100;
    let current = '#top';
    document.querySelectorAll('main > section[id]').forEach(section => {
      if (!section.hidden && section.getBoundingClientRect().top <= top) current = '#' + section.id;
    });
    if (current === '#philosophy') current = '#story';
    $('#navigation').querySelectorAll('a').forEach(link => {
      if (link.hash && link.hash === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  const mast = $('.mast');
  const hero = $('.hero');
  const updateMast = () => mast.classList.toggle('is-scrolled', hero.getBoundingClientRect().bottom <= mast.offsetHeight);
  window.addEventListener('scroll', () => { trackSection(); updateMast(); }, {passive:true});
  trackSection();
  updateMast();

  const scenes = [...document.querySelectorAll('.scenes img')];
  let scene = 0;
  let desiredScene = 0;
  let changeId = 0;
  let autoplay = 0;
  let paused = reduced;
  const counter = $('.counter');
  const slideDots = [...document.querySelectorAll('.slide-dots [data-slide]')];
  const rotationToggle = $('.rotation-toggle');
  const updateRotationToggle = () => {
    rotationToggle.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    $('span', rotationToggle).innerHTML = paused ? '&#9654;' : '&#10074;&#10074;';
    rotationToggle.classList.toggle('is-paused', paused);
  };
  updateRotationToggle();
  function stepper(container, callback) {
    container.querySelectorAll('[data-step]').forEach(button => {
      button.onclick = () => callback(Number(button.dataset.step));
    });
  }
  async function showScene(step) {
    const target = (desiredScene + step + scenes.length) % scenes.length;
    desiredScene = target;
    const next = scenes[target];
    const request = ++changeId;
    if (!next.getAttribute('src')) next.src = next.dataset.src;
    try { await next.decode(); } catch { if (request === changeId) desiredScene = scene; return; }
    if (request !== changeId) return;
    scene = target;
    for (const img of scenes) img.classList.toggle('current', img === next);
    slideDots.forEach((dot, index) => {
      if (index === scene) dot.setAttribute('aria-current','true');
      else dot.removeAttribute('aria-current');
    });
    counter.firstChild.textContent = String(scene + 1).padStart(2,'0') + ' ';
  }
  function scheduleAutoplay() {
    clearTimeout(autoplay);
    if (paused || document.hidden) return;
    autoplay = setTimeout(async () => {
      await showScene(1);
      scheduleAutoplay();
    }, 6500);
  }
  stepper($('.hero-bar'), async step => {
    clearTimeout(autoplay);
    await showScene(step);
    scheduleAutoplay();
  });
  slideDots.forEach(dot => dot.addEventListener('click', async () => {
    const target = Number(dot.dataset.slide);
    clearTimeout(autoplay);
    await showScene((target - desiredScene + scenes.length) % scenes.length);
    scheduleAutoplay();
  }));
  rotationToggle.addEventListener('click', () => {
    paused = !paused;
    updateRotationToggle();
    scheduleAutoplay();
  });
  hero.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      clearTimeout(autoplay);
      showScene(event.key === 'ArrowRight' ? 1 : -1).then(scheduleAutoplay);
    }
  });
  let touchStart = null;
  hero.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') touchStart = event.clientX; }, {passive:true});
  hero.addEventListener('pointerup', event => {
    if (touchStart === null) return;
    const distance = event.clientX - touchStart;
    touchStart = null;
    if (Math.abs(distance) > 48) {
      clearTimeout(autoplay);
      showScene(distance < 0 ? 1 : -1).then(scheduleAutoplay);
    }
  }, {passive:true});
  document.addEventListener('visibilitychange', scheduleAutoplay);
  scheduleAutoplay();

  const strip = $('.strip');
  const views = [...strip.children];
  const dialog = $('dialog');
  let active = 0;
  stepper($('.gallery-heading'), step => {
    const increment = views[1].offsetLeft - views[0].offsetLeft;
    const end = strip.scrollWidth - strip.clientWidth;
    let left = strip.scrollLeft + step * increment;
    if (step > 0 && strip.scrollLeft >= end - 2) left = 0;
    if (step < 0 && strip.scrollLeft < 2) left = end;
    strip.scrollTo({left,behavior:reduced?'instant':'smooth'});
  });
  function show(i) {
    active = (i + views.length) % views.length;
    const view = views[active];
    const photo = $('img',dialog);
    photo.alt = $('img',view).alt;
    photo.src = view.dataset.full;
    $('span',dialog).textContent = view.textContent.trim();
    if (!dialog.open) dialog.showModal();
  }
  views.forEach((button,i) => button.onclick = () => show(i));
  stepper(dialog, step => show(active + step));
  $('.close',dialog).onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') show(active + 1);
    if (e.key === 'ArrowLeft') show(active - 1);
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
})();
