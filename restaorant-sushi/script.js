const header = document.querySelector("[data-header]");
const menuToggle = document.querySelector("[data-menu-toggle]");
const mobileNav = document.querySelector("[data-mobile-nav]");
const filterButtons = document.querySelectorAll("[data-filter]");
const dishes = document.querySelectorAll("[data-category]");
const filterMessage = document.querySelector("[data-filter-message]");
const form = document.querySelector("[data-reservation-form]");
const formMessage = document.querySelector("[data-form-message]");

const updateHeader = () => {
  header.classList.toggle("scrolled", window.scrollY > 12);
};

window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") !== "true";
  mobileNav.hidden = !isOpen;
  mobileNav.classList.toggle("open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
});

const closeMobileNav = () => {
  mobileNav.hidden = true;
  mobileNav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
};

mobileNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeMobileNav);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !mobileNav.hidden) {
    closeMobileNav();
    menuToggle.focus();
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    filterButtons.forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });
    let visibleCount = 0;
    dishes.forEach((dish) => {
      const shouldShow = filter === "all" || dish.dataset.category === filter;
      dish.hidden = !shouldShow;
      visibleCount += Number(shouldShow);
    });
    const category = filter === "all" ? "all" : filter;
    filterMessage.textContent = `Showing ${visibleCount} ${category === "all" ? "" : `${category} `}dish${visibleCount === 1 ? "" : "es"}.`;
  });
});

const dateInput = form.querySelector('input[name="date"]');
const today = new Date();
const localToday = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0"),
].join("-");
dateInput.min = localToday;

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = data.get("name").toString().trim();
  const date = new Date(`${data.get("date")}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const guests = form.querySelector('[name="guests"]');
  const experience = form.querySelector('[name="experience"]');
  formMessage.textContent = `Thank you, ${name}. Your ${experience.selectedOptions[0].text.toLowerCase()} request for ${guests.selectedOptions[0].text.toLowerCase()} on ${date} at ${data.get("time")} is ready to review. This preview does not send a live reservation.`;
  form.reset();
});
