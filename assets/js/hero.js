// Startseiten-Hero: Slider + Anflug aus dem All auf Wiener Neustadt.
// Benötigt die globalen Bibliotheken d3 (d3-array, d3-geo) und topojson.
(() => {
  // Pfad der Kartendaten relativ zu diesem Skript – funktioniert auch in einem Unterpfad.
  const worldUrl = new URL('../data/countries-50m.json', document.currentScript.src).href;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Anflug ----------
  const TARGET = [16.2146, 47.823]; // Länge, Breite des Hauptsitzes (Fischauer Gasse 221)
  const START = [-42, 16];
  const DURATION = 6500;

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function setupEarth(root) {
    const noop = { play() {} };
    if (!root) return noop;

    const video = root.querySelector('[data-earth-video]');
    if (video) {
      return {
        play() {
          video.currentTime = 0;
          video.play().catch(() => {});
        },
      };
    }

    const canvas = root.querySelector('[data-earth-canvas]');
    const pin = root.querySelector('[data-earth-pin]');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !window.d3 || !window.topojson) return noop;

    const projection = d3.geoOrthographic().clipAngle(90).precision(0.5);
    const path = d3.geoPath(projection, ctx);
    const graticule = d3.geoGraticule10();
    let land = null;
    let austria = null;
    let w = 0;
    let h = 0;
    let raf = 0;
    let progress = 0;

    function draw(p) {
      progress = p;
      if (!w || !h) return;
      const wide = w > 900;
      const cx = wide ? w * 0.68 : w * 0.5;
      const cy = wide ? h * 0.5 : h * 0.3;
      const s0 = wide ? Math.min(w * 0.26, h * 0.4) : Math.min(w * 0.4, h * 0.24);
      const s1 = s0 * 18;
      const turn = ease(clamp01(p / 0.68));
      const zoom = ease(clamp01((p - 0.22) / 0.78));
      const lon = START[0] + (TARGET[0] - START[0]) * turn;
      const lat = START[1] + (TARGET[1] - START[1]) * turn;
      const scale = s0 * Math.pow(s1 / s0, zoom);

      projection.translate([cx, cy]).scale(scale).rotate([-lon, -lat]);
      ctx.clearRect(0, 0, w, h);

      // Atmosphäre
      const glow = ctx.createRadialGradient(cx, cy, scale * 0.92, cx, cy, scale * 1.22);
      glow.addColorStop(0, 'rgba(96, 140, 255, 0.42)');
      glow.addColorStop(1, 'rgba(96, 140, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 1.22, 0, Math.PI * 2);
      ctx.fill();

      // Ozean
      ctx.beginPath();
      path({ type: 'Sphere' });
      ctx.fillStyle = '#0f2050';
      ctx.fill();

      ctx.beginPath();
      path(graticule);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (land) {
        ctx.beginPath();
        path(land);
        ctx.fillStyle = '#27438f';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      if (austria) {
        ctx.beginPath();
        path(austria);
        ctx.fillStyle = `rgba(212, 33, 42, ${0.2 + 0.62 * zoom})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const point = projection(TARGET);
      if (pin && point) {
        pin.style.transform = `translate(${point[0]}px, ${point[1]}px)`;
        pin.dataset.visible = String(p >= 0.94);
      }
    }

    function resize() {
      const rect = root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      projection.clipExtent([
        [-2, -2],
        [w + 2, h + 2],
      ]);
      draw(progress);
    }

    function play() {
      cancelAnimationFrame(raf);
      if (reduceMotion) {
        draw(1);
        return;
      }
      const t0 = performance.now();
      const tick = (now) => {
        const p = clamp01((now - t0) / DURATION);
        draw(p);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      draw(0);
      raf = requestAnimationFrame(tick);
    }

    new ResizeObserver(resize).observe(root);
    resize();

    fetch(worldUrl)
      .then((response) => response.json())
      .then((topo) => {
        const countries = topojson.feature(topo, topo.objects.countries);
        land = countries;
        austria = countries.features.find((f) => f.id === '040') ?? null;
        play();
      })
      .catch(() => draw(1));

    return { play };
  }

  // ---------- Slider ----------
  const slider = document.querySelector('[data-slider]');
  if (!slider) return;

  const slides = [...slider.querySelectorAll('[data-slide]')];
  const dots = [...slider.querySelectorAll('[data-dot]')];
  const pauseBtn = slider.querySelector('[data-pause]');
  const earth = setupEarth(slider.querySelector('[data-earth]'));
  let index = 0;
  let timer = 0;
  let paused = reduceMotion;

  function schedule() {
    window.clearTimeout(timer);
    if (paused || document.hidden) return;
    let duration = Number(slides[index].dataset.duration ?? 8000);
    // Video-Folien bleiben so lange stehen, wie das Video läuft (optional gedeckelt über data-max).
    const media = slides[index].querySelector('video');
    if (media && Number.isFinite(media.duration) && media.duration > 0) {
      // Kurze Schleifen-Videos bleiben mindestens so lange stehen wie eine normale Folie.
      duration = Math.max(media.duration * 1000, media.loop ? duration : 5000);
      if (media.dataset.max) duration = Math.min(duration, Number(media.dataset.max));
      // data-hold: letztes Bild nach Videoende noch kurz stehen lassen
      duration += Number(media.dataset.hold ?? 0);
    }
    timer = window.setTimeout(() => show(index + 1), duration);
  }

  function show(next, replay = true) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.classList.toggle('is-active', active);
      slide.inert = !active;
      slide.setAttribute('aria-hidden', String(!active));
      const clip = slide.querySelector('[data-slide-video]');
      if (clip) {
        if (active && !reduceMotion) {
          clip.currentTime = 0;
          clip.play().catch(() => {});
        } else {
          clip.pause();
        }
      }
    });
    dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
    if (index === 0 && replay) earth.play();
    schedule();
  }

  function setPaused(value) {
    paused = value;
    pauseBtn?.setAttribute('aria-pressed', String(paused));
    if (pauseBtn) {
      const label = paused ? pauseBtn.dataset.labelResume : pauseBtn.dataset.labelPause;
      if (label) pauseBtn.setAttribute('aria-label', label);
    }
    schedule();
  }

  dots.forEach((dot, i) => dot.addEventListener('click', () => show(i)));
  slider.querySelector('[data-prev]')?.addEventListener('click', () => show(index - 1));
  slider.querySelector('[data-next]')?.addEventListener('click', () => show(index + 1));
  pauseBtn?.addEventListener('click', () => setPaused(!paused));
  document.addEventListener('visibilitychange', schedule);

  // Ist der Anflug zu Ende, sofort zur nächsten Folie (Drohnenaufnahme) wechseln.
  // Der Timer in schedule() bleibt als Reserve, falls "ended" nicht ausgelöst wird.
  slider.querySelector('[data-earth-video]')?.addEventListener('ended', () => {
    if (index === 0 && !paused) show(1);
  });

  // Sobald die Videolänge bekannt ist, Folienzeit neu berechnen.
  slider.querySelectorAll('video').forEach((media) => media.addEventListener('loadedmetadata', schedule));

  setPaused(paused);
  show(0, false);
  if (slider.querySelector('[data-earth-video]')) earth.play();
})();
