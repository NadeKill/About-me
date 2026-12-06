const themeToggles = document.querySelectorAll("[data-theme-toggle]");

themeToggles.forEach((toggle) => {
  toggle.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark");
    toggle.setAttribute("aria-pressed", String(isDark));
    toggle.querySelector("span:last-child").textContent = isDark
      ? "Mod luminos"
      : "Mod întunecat";
  });
});

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const revealItems = document.querySelectorAll("[data-reveal]");

if (!prefersReducedMotion.matches && "IntersectionObserver" in window && revealItems.length) {
  document.documentElement.classList.add("motion-ready");

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.12,
    rootMargin: "0px 0px -32px 0px"
  });

  revealItems.forEach((item) => revealObserver.observe(item));
}
