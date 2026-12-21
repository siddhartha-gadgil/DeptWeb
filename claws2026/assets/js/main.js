document.addEventListener('DOMContentLoaded', () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // The faint IISc drawing behind the page (styled in CSS) zooms in as you scroll.
  const bg = document.createElement('div');
  bg.id = 'dynamic-bg';
  document.body.prepend(bg);
  const zoomBackground = () => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = Math.min(window.scrollY / Math.max(maxScroll, 1), 1);
    bg.style.transform = `translateX(-2.28%) translateY(5%) scale(${1 + progress * 0.6})`;
  };
  window.addEventListener('scroll', zoomBackground, { passive: true });
  zoomBackground();

  // Mobile menu
  const menuToggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('nav-links');
  const setMenu = (open) => {
    nav.classList.toggle('active', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  };
  menuToggle.addEventListener('click', () => setMenu(!nav.classList.contains('active')));
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));

  // Participant search
  const searchInput = document.getElementById('participant-search');
  const participantList = document.getElementById('participant-list');
  if (searchInput && participantList) {
    const participants = Array.from(participantList.children);
    searchInput.addEventListener('input', () => {
      const query = searchInput.value.toLowerCase();
      let visible = 0;
      participants.forEach(li => {
        li.hidden = !li.textContent.toLowerCase().includes(query);
        if (!li.hidden) visible += 1;
      });
      document.getElementById('participant-empty').hidden = visible !== 0;
    });
  }

  // Certificate search: names show once two letters are typed; dots and spaces don't matter
  const certInput = document.getElementById('certificate-search');
  const certList = document.getElementById('certificate-list');
  if (certInput && certList) {
    const squash = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
    const certs = Array.from(certList.children);
    const filterCerts = () => {
      const query = squash(certInput.value);
      let visible = 0;
      certs.forEach(li => {
        li.hidden = query.length < 2 || !squash(li.textContent).includes(query);
        if (!li.hidden) visible += 1;
      });
      document.getElementById('certificate-empty').hidden = visible !== 0 || query.length < 2;
    };
    certInput.addEventListener('input', filterCerts);
    filterCerts();
  }

  // Rotate the short preview while the full list is closed.
  const participantDetails = document.getElementById('participants-details');
  const participantPreview = document.getElementById('participant-preview');
  if (participantDetails && participantPreview && participantList) {
    const people = Array.from(participantList.children);
    let previewOffset = 0;
    const updatePreview = () => {
      participantPreview.replaceChildren();
      for (let i = 0; i < Math.min(3, people.length); i += 1) {
        const card = document.createElement('div');
        const person = people[(previewOffset + i) % people.length];
        const name = document.createElement('strong');
        name.textContent = person.querySelector('strong')?.textContent || '';
        card.append(name);
        const institution = person.querySelector('span')?.textContent;
        if (institution) {
          const affiliation = document.createElement('span');
          affiliation.textContent = institution;
          card.append(affiliation);
        }
        participantPreview.append(card);
      }
    };
    participantDetails.addEventListener('toggle', () => {
      participantPreview.hidden = participantDetails.open;
    });
    if (people.length > 3) {
      window.setInterval(() => {
        if (participantDetails.open || reducedMotion.matches || document.hidden) return;
        participantPreview.classList.add('is-changing');
        window.setTimeout(() => {
          if (!participantDetails.open && !document.hidden && !reducedMotion.matches) {
            previewOffset = (previewOffset + 3) % people.length;
            updatePreview();
          }
          participantPreview.classList.remove('is-changing');
        }, 450);
      }, 5000);
    }
  }

  // Programme: live markers (over, now, up next) on the table and the now/next line under the title; kept current every 30s.
  const istClock = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 16); // e.g. 2026-12-16T11:05
  const istNow = istClock();
  const glance = document.querySelector('.glance');
  const timed = Array.from(glance.querySelectorAll('td[data-start]'));
  // one item per cell per day, in time order; a cell merged across days is there once for each
  const items = timed.flatMap(td => td.dataset.days.split(',').map(day => ({
    td, day, start: `${day}T${td.dataset.start}`, end: `${day}T${td.dataset.end}`,
  }))).sort((a, b) => (a.start < b.start ? -1 : 1));
  const live = document.getElementById('live');
  const liveRow = (label, item, meta) => {
    const row = document.createElement('span');
    row.className = 'live-row';
    const b = document.createElement('b');
    b.textContent = label;
    const main = document.createElement('span');
    const name = item.td.querySelector('strong');
    if (name) {
      const title = item.td.querySelector('.what').textContent;
      main.append(name.cloneNode(true), title.includes('to be announced') ? '' : ` ${title}`);
    } else main.textContent = item.td.lastChild.textContent.trim(); // the text after the cell's time
    const time = document.createElement('small');
    time.textContent = meta;
    row.append(b, main, time);
    return row;
  };
  const markLive = () => {
    const now = istClock();
    const today = now.slice(0, 10);
    const running = now >= `${items[0].day}T00:00` && now < items[items.length - 1].end;
    const current = running && items.find(item => item.start <= now && now < item.end);
    const next = running && items.find(item => item.start > now && !item.td.classList.contains('break'));
    timed.forEach(td => {
      const own = items.filter(item => item.td === td);
      const oneDay = own.length === 1; // a cell across several days only fades once all are over
      td.classList.toggle('done', own[own.length - 1].end <= now);
      td.classList.toggle('now', oneDay && own[0] === current);
      td.classList.toggle('next', oneDay && own[0] === next);
    });
    glance.querySelectorAll('[data-day]').forEach(el => el.classList.toggle('today', el.dataset.day === today));

    live.hidden = !running;
    live.replaceChildren();
    if (current) {
      const row = liveRow('Now', current, current.td.dataset.end === '24:00' ? '' : `until ${current.td.dataset.end}`);
      row.querySelector('b').insertAdjacentHTML('afterbegin', '<i class="live-dot" aria-hidden="true"></i>');
      live.append(row);
    }
    if (next) {
      const minutes = Math.round((Date.parse(`${next.start}:00+05:30`) - Date.now()) / 60e3);
      const day = next.day === today ? '' : `${new Date(next.day).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} `;
      live.append(liveRow('Next', next, `${day}${next.td.dataset.start}${minutes < 60 ? ` · in ${minutes} min` : ''}`));
    }
  };
  markLive();
  window.setInterval(markLive, 30e3);

  // Search the page's people, talks, programme and main sections.
  const siteSearch = document.getElementById('site-search-input');
  const searchResults = document.getElementById('site-search-results');
  const entries = [];
  const addEntry = (element, label, category, searchable) => {
    if (!label) return;
    if (!element.id) element.id = `site-search-target-${entries.length}`;
    entries.push({ element, label, category, searchable: (searchable || label).toLowerCase() });
  };
  document.querySelectorAll('.speaker-card').forEach(card => {
    addEntry(card, card.querySelector('.speaker-info strong').textContent.trim(), 'Speaker', card.textContent);
  });
  document.querySelectorAll('.talk-card').forEach(card => {
    addEntry(card, card.querySelector('.talk-title').textContent.trim(), `Talk · ${card.dataset.speaker}`, card.textContent);
  });
  document.querySelectorAll('#participant-list li').forEach(item => {
    addEntry(item, item.querySelector('strong').textContent.trim(), 'Participant', item.textContent);
  });
  timed.forEach(td => {
    const days = td.dataset.days.split(',').map(day => new Date(day).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }));
    const time = td.dataset.end === '24:00' ? `${td.dataset.start} onwards` : `${td.dataset.start}–${td.dataset.end}`;
    const label = td.querySelector('strong')?.textContent || td.lastChild.textContent.trim();
    addEntry(td, label, `Programme · ${days[0]}${days.length > 1 ? `–${days[days.length - 1]}` : ''} ${time}`, td.innerText);
  });
  document.querySelectorAll('main section[id]').forEach(section => {
    addEntry(section, section.querySelector('h1, h2')?.textContent.trim() || section.id, 'Section', section.textContent);
  });
  const closeResults = () => {
    searchResults.hidden = true;
    siteSearch.setAttribute('aria-expanded', 'false');
  };
  siteSearch.addEventListener('input', () => {
    const query = siteSearch.value.trim().toLowerCase();
    searchResults.replaceChildren();
    if (!query) { closeResults(); return; }
    const matches = entries.filter(entry => entry.searchable.includes(query)).slice(0, 8);
    if (!matches.length) {
      const message = document.createElement('p');
      message.textContent = 'No results found.';
      searchResults.append(message);
    }
    matches.forEach(entry => {
      const link = document.createElement('a');
      link.href = `#${entry.element.id}`;
      const title = document.createElement('strong');
      title.textContent = entry.label;
      const category = document.createElement('span');
      category.textContent = entry.category;
      link.append(title, category);
      link.addEventListener('click', () => {
        if (entry.category === 'Participant') {
          participantDetails.open = true;
          searchInput.value = '';
          searchInput.dispatchEvent(new Event('input'));
        }
        closeResults();
      });
      searchResults.append(link);
    });
    searchResults.hidden = false;
    siteSearch.setAttribute('aria-expanded', 'true');
  });
  siteSearch.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeResults();
    if (event.key === 'Enter') {
      const firstResult = searchResults.querySelector('a');
      if (firstResult && !searchResults.hidden) { event.preventDefault(); firstResult.click(); }
    }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-search')) closeResults();
  });

  // Highlight the nav link of the section in view.
  const sections = document.querySelectorAll('main section[id]');
  const scrollSpy = () => {
    sections.forEach(section => {
      const top = section.offsetTop - 150;
      const inView = window.scrollY > top && window.scrollY <= top + section.offsetHeight;
      document.querySelector(`.nav-links a[href="#${section.id}"]`)?.classList.toggle('active', inView);
    });
  };
  window.addEventListener('scroll', scrollSpy, { passive: true });
  scrollSpy();

  // Talks: without JS the cards are a plain list; here they become a carousel
  // with the previous and next talk receding on either side.
  const talksBox = document.getElementById('talks-carousel');
  const cards = Array.from(talksBox.querySelectorAll('.talk-card'));
  const dots = Array.from(talksBox.querySelectorAll('.talk-dots button'));
  const counter = document.getElementById('talks-counter');
  const toggle = document.getElementById('talks-toggle');
  const track = talksBox.querySelector('.talk-track');
  const listLabel = toggle.textContent;
  const isList = () => talksBox.classList.contains('expanded');
  let current = 0;

  const show = (index, animate = true) => {
    const n = cards.length;
    const list = isList();
    const moving = animate && !list && !reducedMotion.matches && cards.some(card => card.classList.contains('active'));
    const from = track.offsetHeight;
    track.style.height = '';
    track.classList.toggle('instant', !animate);
    current = (index + n) % n;
    cards.forEach((card, i) => {
      card.classList.toggle('active', !list && i === current);
      card.classList.toggle('prev', !list && n > 2 && i === (current - 1 + n) % n);
      card.classList.toggle('next', !list && n > 1 && i === (current + 1) % n);
      card.inert = !list && i !== current;
    });
    dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === current)));
    counter.textContent = `${current + 1} / ${n}`;
    // the track takes the new card's height; ease into it rather than jump
    const to = track.offsetHeight;
    track.classList.remove('instant');
    if (moving && to !== from) {
      track.style.height = `${from}px`;
      track.getBoundingClientRect(); // start from the old height
      track.style.height = `${to}px`;
    }
  };
  track.addEventListener('transitionend', event => {
    if (event.target === track) track.style.height = '';
  });

  talksBox.classList.remove('expanded');
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    toggle.textContent = talksBox.classList.toggle('expanded') ? 'Show as carousel' : listLabel;
    show(current);
  });
  document.getElementById('talks-prev').addEventListener('click', () => show(current - 1));
  document.getElementById('talks-next').addEventListener('click', () => show(current + 1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));

  talksBox.addEventListener('keydown', event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || isList() || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest('.talk-card')) talksBox.focus(); // the focused card is about to slide away
    show(current + step);
  });

  // Hidden cards are inert, so clicks on the side cards land on the track.
  track.addEventListener('click', event => {
    if (isList()) return;
    const { left, right } = cards[current].getBoundingClientRect();
    if (event.clientX < left) show(current - 1);
    else if (event.clientX > right) show(current + 1);
  });

  // Touch swipe; mouse users have the arrows, dots and side cards.
  let swipeX = null;
  track.addEventListener('pointerdown', event => {
    swipeX = event.pointerType === 'mouse' || isList() ? null : event.clientX;
  });
  track.addEventListener('pointerup', event => {
    if (swipeX !== null && Math.abs(event.clientX - swipeX) > 50) show(current + (event.clientX < swipeX ? 1 : -1));
    swipeX = null;
  });
  track.addEventListener('pointercancel', () => { swipeX = null; });

  // Links to #talk-… (speaker grid, programme, search, shared URLs) open that talk.
  // no animation here: the browser scrolls to the card and should find it in place, not mid-flight
  const openFromHash = (hash) => {
    const index = cards.findIndex(card => `#${card.id}` === hash);
    if (index >= 0) show(index, false);
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#talk-"]');
    if (link) openFromHash(link.getAttribute('href'));
  });
  window.addEventListener('hashchange', () => openFromHash(location.hash));
  // start on the talk running now or next; before and after the conference that is the first one
  const upcoming = cards.findIndex(card => `${card.dataset.day}T${card.querySelector('.talk-time').textContent.slice(-5)}` > istNow);
  show(Math.max(upcoming, 0));
  openFromHash(location.hash);
});
