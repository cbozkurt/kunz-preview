// Kleine Helfer für alle Seiten: mobiles Menü (Schublade von rechts) und Demo-Formular.
(() => {
  // ---------- Mobiles Menü ----------
  const drawer = document.querySelector('[data-drawer]');
  const backdrop = document.querySelector('[data-drawer-backdrop]');
  const menuBtn = document.querySelector('[data-menu-btn]');
  const closeBtn = document.querySelector('[data-drawer-close]');

  if (drawer && backdrop && menuBtn) {
    const setOpen = (open) => {
      drawer.toggleAttribute('data-open', open);
      backdrop.toggleAttribute('data-open', open);
      drawer.inert = !open;
      drawer.setAttribute('aria-hidden', String(!open));
      menuBtn.setAttribute('aria-expanded', String(open));
      document.documentElement.classList.toggle('is-locked', open); // Seite dahinter nicht scrollen
      if (open) closeBtn?.focus({ preventScroll: true });
      else menuBtn.focus({ preventScroll: true });
    };
    const isOpen = () => drawer.hasAttribute('data-open');

    menuBtn.addEventListener('click', () => setOpen(!isOpen()));
    closeBtn?.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) setOpen(false);
    });
    // Wird das Fenster breit (Desktop-Navigation sichtbar), Menü schließen.
    window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
      if (event.matches && isOpen()) setOpen(false);
    });

    // Wischen nach rechts schließt das Menü – der Finger zieht die Schublade mit.
    let startX = 0;
    let startY = 0;
    let dragX = 0;
    let dragging = false;
    drawer.addEventListener(
      'touchstart',
      (event) => {
        startX = event.touches[0].clientX;
        startY = event.touches[0].clientY;
        dragX = 0;
        dragging = false;
      },
      { passive: true },
    );
    drawer.addEventListener(
      'touchmove',
      (event) => {
        const dx = event.touches[0].clientX - startX;
        const dy = event.touches[0].clientY - startY;
        if (!dragging && dx > 12 && dx > Math.abs(dy) * 1.5) dragging = true;
        if (!dragging) return;
        dragX = Math.max(0, dx);
        drawer.style.transition = 'none';
        drawer.style.transform = `translateX(${dragX}px)`;
      },
      { passive: true },
    );
    drawer.addEventListener('touchend', () => {
      if (!dragging) return;
      drawer.style.transition = '';
      drawer.style.transform = '';
      if (dragX > 70) setOpen(false);
      dragging = false;
    });
  }

  // ---------- Kontakt: geöffnet / geschlossen (Zeit in Wien, reguläre Öffnungszeiten) ----------
  const status = document.querySelector('[data-status]');
  if (status) {
    try {
      const schedule = JSON.parse(status.dataset.schedule);
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Vienna',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const get = (type) => parts.find((part) => part.type === type).value;
      const day = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[get('weekday')];
      const now = Number(get('hour')) * 60 + Number(get('minute'));
      const minutes = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
      const open = (schedule[day] ?? []).some(([from, to]) => now >= minutes(from) && now < minutes(to));
      status.dataset.state = open ? 'open' : 'closed';
      status.querySelector('[data-status-text]').textContent = open ? status.dataset.open : status.dataset.closed;
    } catch {
      /* ohne Statusanzeige bleiben die Öffnungszeiten als Text stehen */
    }
  }

  // ---------- Kontakt: Karte erst nach Klick laden (keine Verbindung zu Dritten ohne Zutun) ----------
  const map = document.querySelector('[data-map]');
  map?.querySelector('[data-map-load]')?.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = map.dataset.src;
    frame.title = map.dataset.title;
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    map.replaceChildren(frame);
  });

  // ---------- Demo-Formular ----------
  const form = document.querySelector('[data-demo-form]');
  const note = document.querySelector('[data-demo-note]');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (note) {
      note.hidden = false;
      note.focus();
    }
  });
})();
