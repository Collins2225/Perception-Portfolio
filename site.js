/* Scroll reveals + mobile menu */
(function () {
    var groups = [
        '.section-header', '.about-text p', '.profile-photo-frame', '.focus-card',
        '.project-card', '.skill-category', '.interest-card', '.contact-content > p', '.contact-btn', '.contact-card'
    ];
    var els = [];
    groups.forEach(function (sel) {
        document.querySelectorAll(sel).forEach(function (el, i) {
            el.classList.add('reveal');
            // small stagger for siblings that appear together
            el.style.setProperty('--d', (Math.min(i % 5, 4) * 0.08) + 's');
            els.push(el);
        });
    });
    if (!('IntersectionObserver' in window)) {
        els.forEach(function (el) { el.classList.add('in'); });
        return;
    }
    var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
            if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
})();

(function () {
    var nav = document.querySelector('.site-nav');
    var btn = document.querySelector('.nav-toggle');
    if (!nav || !btn) return;
    function setOpen(open) {
        nav.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    btn.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    document.addEventListener('click', function (e) { if (!nav.contains(e.target)) setOpen(false); });
    window.addEventListener('resize', function () { if (innerWidth > 960) setOpen(false); });
})();

/* ---------- Real media on project cards ----------
   Reads media/manifest.json, e.g. { "project-1": { "src": "project-1.mp4", "alt": "..." } }
   Cards with no entry (or a file that fails to load) keep their icon. */
(function () {
    var cards = document.querySelectorAll('.projects-grid .project-card');
    if (!cards.length || !window.fetch) return;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Cards whose image is already in the HTML need no manifest round-trip
    var pending = [].filter.call(cards, function (c) { var v = c.querySelector('.project-visual'); return v && !v.classList.contains('has-media'); });
    document.querySelectorAll('.project-media').forEach(function (m) { if (m.complete) m.classList.add('is-loaded'); });
    if (!pending.length) return;

    fetch('media/manifest.json')
        .then(function (r) { return r.ok ? r.json() : {}; })
        .catch(function () { return {}; })
        .then(function (manifest) {
            cards.forEach(function (card, i) {
                var entry = manifest['project-' + (i + 1)];
                if (!entry || !entry.src) return;
                var vis = card.querySelector('.project-visual');
                if (!vis || vis.classList.contains('has-media')) return;
                var isVideo = /\.(mp4|webm|mov)$/i.test(entry.src);
                var el = document.createElement(isVideo ? 'video' : 'img');
                el.className = 'project-media';
                var url = 'media/' + entry.src;
                if (entry.pos) el.style.objectPosition = entry.pos;   // e.g. "50% 100%" keeps the bottom visible
                if (isVideo) {
                    el.muted = true; el.loop = true; el.playsInline = true; el.setAttribute('playsinline', '');
                    el.preload = 'metadata';
                    if (entry.poster) el.poster = 'media/' + entry.poster;
                    el.setAttribute('aria-label', entry.alt || 'Project demo footage');
                    el.src = url + '#t=0.1';
                } else {
                    el.alt = entry.alt || '';
                    el.src = url;
                }
                var ok = function () {
                    vis.insertBefore(el, vis.firstChild);
                    requestAnimationFrame(function () { el.classList.add('is-loaded'); });
                    vis.classList.add('has-media');
                    window.dispatchEvent(new Event('portfolio:media'));
                    if (isVideo) {
                        var tag = document.createElement('span');
                        tag.className = 'rec-tag'; tag.setAttribute('aria-hidden', 'true');
                        tag.innerHTML = '<i></i>REC · CAM 0' + (i + 1);
                        vis.appendChild(tag);
                        if (reduce || !('IntersectionObserver' in window)) return;
                        // play only while on screen
                        new IntersectionObserver(function (es) {
                            es.forEach(function (e) {
                                if (e.isIntersecting) { el.play().then(function () { vis.classList.add('is-playing'); }).catch(function () {}); }
                                else { el.pause(); vis.classList.remove('is-playing'); }
                            });
                        }, { threshold: 0.4 }).observe(vis);
                    }
                };
                el.addEventListener(isVideo ? 'loadeddata' : 'load', ok, { once: true });
                el.addEventListener('error', function () { el.remove(); }, { once: true });
            });
        });
})();

/* ---------- Momentum scrolling (Lenis) ---------- */
(function () {
    if (!window.Lenis) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
        var lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
        function raf(t) { lenis.raf(t); requestAnimationFrame(raf); }
        requestAnimationFrame(raf);
        window.__lenis = lenis;
    } catch (e) { /* normal scrolling stays */ }
})();
