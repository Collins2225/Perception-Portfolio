/* Scroll reveals + mobile menu */
(function () {
    var groups = [
        '.section-header', '.about-text p', '.profile-photo-frame', '.focus-card',
        '.project-card', '.skill-category', '.interest-card', '.contact-content > p', '.contact-btn'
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
