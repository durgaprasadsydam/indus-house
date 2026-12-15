(() => {
  const form = document.getElementById('reserve-form');
  const note = document.getElementById('booking-note');
  const status = document.getElementById('reserve-status');
  const button = form.querySelector('button');
  const { date, time, guests } = form.elements;
  const opening = '2026-12-19';
  const localDate = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
  const today = () => localDate.format(new Date());
  const clock = new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const usTime = value => {
    const [h,m] = value.split(':');
    return (Number(h)%12 || 12) + ':' + m + (Number(h)<12 ? ' AM' : ' PM');
  };
  const longDate = value => new Intl.DateTimeFormat('en-US', {
    month:'long',day:'numeric',year:'numeric',timeZone:'UTC'
  }).format(new Date(value + 'T12:00Z'));
  if (today() > opening) document.querySelector('.opening').hidden = true;
  let mode = 'unavailable';
  let requestNumber = 0;
  function message(text) { status.textContent = text; }
  function modeLabel(next) {
    mode = next;
    note.textContent = {
      preview:'Preview only. Times are illustrative. No table will be booked or personal information sent.',
      live:'Select your date and party size to see available times in San Diego.',
      unavailable:'Online reservations are unavailable right now. Please try again later.'
    }[mode];
    button.textContent = mode === 'preview' ? 'Preview Reservation' : 'Reserve a Table';
    for (const field of ['name','phone','email']) form.elements[field].required = mode === 'live';
  }
  // Only used on a static preview or before the restaurant enables the live service.
  function previewTimes(day) {
    return ['12:00','12:30','13:00','13:30','14:00','17:30','18:00','18:30','19:00','19:30','20:00','20:30','21:00']
      .filter(slot => day > today() || (day === today() && slot > clock.format(new Date())));
  }
  async function availability() {
    const serial = ++requestNumber;
    button.disabled = true;
    message('');
    date.min = today() > opening ? today() : opening;
    const day = date.value;
    if (!date.validity.valid && day) {
      time.replaceChildren(new Option('Select a valid date',''));
      return;
    }
    time.replaceChildren(new Option(day ? 'Checking…' : 'Select a date first',''));
    let result;
    try {
      if (location.protocol !== 'file:') {
        const response = await fetch('/api/availability?' + new URLSearchParams({date:day,guests:guests.value}),{cache:'no-store'});
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) result = await response.json();
        else if (response.status !== 404 && !response.ok) throw Error();
      }
      if (serial !== requestNumber) return;
      if (!result && mode === 'live') throw Error();
      modeLabel(result?.mode || 'preview');
      if (result?.minimum) date.min = result.minimum;
      if (!day) return;
      const slots = mode === 'preview' ? previewTimes(day) : result.times;
      if (!slots.length) {
        time.replaceChildren(new Option('No times available',''));
        message('Please choose another date or party size.');
        return;
      }
      time.replaceChildren(...slots.map(slot => new Option(usTime(slot),slot)));
      if (slots.includes('18:00')) time.value = '18:00';
      button.disabled = false;
    } catch {
      if (serial !== requestNumber) return;
      modeLabel('unavailable');
      time.replaceChildren(new Option('Unavailable',''));
    }
  }
  date.onchange = guests.onchange = availability;
  form.addEventListener('input',() => message(''));
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (button.disabled || !form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const summary = longDate(data.date) + ' at ' + usTime(data.time) + ' Pacific Time for ' + data.guests + (data.guests === '1' ? ' guest.' : ' guests.');
    if (mode === 'preview') {
      message('Preview only. ' + summary + ' No reservation was made.');
      status.focus();
      return;
    }
    if (mode !== 'live') return;
    const controls = [...form.elements];
    controls.forEach(field => field.disabled = true);
    message('Checking your table…');
    let refresh = false;
    try {
      const response = await fetch('/api/reservations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      const result = await response.json();
      if (response.ok && result.confirmed) {
        form.reset();
        time.replaceChildren(new Option('Select a date first',''));
        message('Your table is reserved. ' + summary + ' Confirmation number ' + result.reference + '.');
      } else if (response.status === 409) {
        refresh = true;
      } else message(result.error || 'Your reservation could not be confirmed.');
    } catch {
      message('We could not verify your booking. Check your email before trying again.');
    } finally {
      controls.forEach(field => field.disabled = false);
      button.disabled = !date.value;
      if (refresh) {
        await availability();
        message('That time is no longer available. Please choose another time or date.');
      }
      status.focus();
    }
  });
  availability();
})();
