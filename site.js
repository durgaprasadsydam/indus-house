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
  if (!$('.hero')) return;

  function trackSection() {
    const top = $('.mast').offsetHeight + 100;
    let current = '#top';
    document.querySelectorAll('main > section[id]').forEach(section => {
      if (section.getBoundingClientRect().top <= top) current = '#' + section.id;
    });
    if (['#philosophy','#experience'].includes(current)) current = '#story';
    $('#navigation').querySelectorAll('a').forEach(link => {
      if (link.hash && link.hash === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll',trackSection,{passive:true});
  trackSection();

  const scenes = [...document.querySelectorAll('.scenes img')];
  let scene = 0;
  function stepper(container, callback) {
    container.querySelectorAll('[data-step]').forEach(button => {
      button.onclick = () => callback(Number(button.dataset.step));
    });
  }
  stepper($('.hero-bar'), async step => {
    scene = (scene + step + scenes.length) % scenes.length;
    const next = scenes[scene];
    if (!next.src) next.src = next.dataset.src;
    try { await next.decode(); } catch { return; }
    if (next !== scenes[scene]) return;
    for (const img of scenes) img.classList.toggle('current',img === next);
    $('.counter').firstChild.textContent = String(scene + 1).padStart(2,'0') + ' ';
  });
  const film = $('video');
  const play = $('.film-toggle');
  if (film.dataset.film && !reduced) {
    film.src = film.dataset.film;
    film.hidden = false;
    film.onplaying = () => {
      film.classList.add('current');
      $('.hero-bar .pager').hidden = true;
      play.hidden = false;
      play.textContent = 'Pause film';
    };
    film.onpause = () => { play.textContent = 'Play film'; };
    play.onclick = () => film.paused ? film.play() : film.pause();
    film.play().catch(() => { film.hidden = true; });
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
