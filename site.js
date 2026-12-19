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
  // Soft-opening announcement: hides itself once the opening time (San Diego) has passed.
  // After launch, also delete the .opening-banner paragraph from index.html.
  const opening = $('[data-opening-ends]');
  if (opening && Date.now() >= Date.parse(opening.dataset.openingEnds)) opening.hidden = true;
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

  function stepper(container, callback) {
    container.querySelectorAll('[data-step]').forEach(button => {
      button.onclick = () => callback(Number(button.dataset.step));
    });
  }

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
