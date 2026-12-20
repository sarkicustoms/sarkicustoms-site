// Sarki Customs — small progressive enhancements. The page works without JS.
(() => {
  'use strict';

  // Social links still set to href="#" are placeholders. CSS shows them as
  // "Soon"; here we also take them out of the keyboard tab order and stop
  // them jumping to the top. Put a real URL in the href and they switch on.
  document.querySelectorAll('.social a[href="#"]').forEach((link) => {
    link.setAttribute('aria-disabled', 'true');
    link.setAttribute('tabindex', '-1');
    link.addEventListener('click', (event) => event.preventDefault());
  });

  // Highlight the nav link for the section currently on screen.
  const navLinks = new Map();
  document.querySelectorAll('.site-nav a[href^="#"]').forEach((link) => {
    const section = document.getElementById(link.hash.slice(1));
    if (section && !section.hidden) navLinks.set(section, link);
  });

  if ('IntersectionObserver' in window && navLinks.size > 0) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = navLinks.get(entry.target);
        if (entry.isIntersecting) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' }); // a thin band across the middle of the screen
    navLinks.forEach((_, section) => observer.observe(section));
  }

  // SHOP: checkout code goes here once the store launches.
  // See README.md → "Adding the shop later".
})();
