"use strict";

const STORAGE_KEY = "staywell-desk-demo-v1";
const reservations = [
  { id: "BK-1048", name: "Mila Hart", initials: "MH", dates: "Today · 2 nights", room: "204", type: "Garden king", source: "Direct website", status: "pending" },
  { id: "BK-1049", name: "Jonas Reed", initials: "JR", dates: "Today · 4 nights", room: "108", type: "Courtyard double", source: "Direct website", status: "pending" },
  { id: "BK-1050", name: "Ava Stone", initials: "AS", dates: "Today · 1 night", room: "312", type: "Loft suite", source: "Direct website", status: "pending" },
  { id: "BK-1051", name: "Noah Lane", initials: "NL", dates: "Today · 3 nights", room: "215", type: "Balcony queen", source: "Reception", status: "confirmed" }
];
const taskSeed = [
  { room: "204", task: "Turnover clean · arrival at 14:00", assignee: "M. Ellis" },
  { room: "108", task: "Refresh towels & minibar", assignee: "S. Cole" },
  { room: "312", task: "Departure clean · check-out 11:00", assignee: "M. Ellis" },
  { room: "215", task: "Inspect balcony & restock water", assignee: "J. Park" }
];
const stockSeed = [{ name: "Still water", count: 18 }, { name: "Sparkling water", count: 12 }, { name: "Mini juice", count: 9 }, { name: "Snack basket", count: 6 }];
const facilitySeed = [
  { time: "09:30", facility: "Indoor pool", room: "108", guest: "Jonas Reed", cost: "Complimentary" },
  { time: "11:00", facility: "Spa treatment", room: "204", guest: "Mila Hart", cost: "€45 · demo" }
];

function freshState() {
  return { reservationStatus: {}, tasks: taskSeed.map(() => false), stock: stockSeed.map((item) => item.count), orders: [], defects: [], folio: [], facilities: [] };
}
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    const initial = freshState();
    if (!saved || typeof saved !== "object") return initial;
    return {
      reservationStatus: saved.reservationStatus && typeof saved.reservationStatus === "object" ? saved.reservationStatus : {},
      tasks: initial.tasks.map((value, index) => Array.isArray(saved.tasks) && typeof saved.tasks[index] === "boolean" ? saved.tasks[index] : value),
      stock: initial.stock.map((value, index) => Array.isArray(saved.stock) && Number.isInteger(saved.stock[index]) && saved.stock[index] >= 0 ? saved.stock[index] : value),
      orders: Array.isArray(saved.orders) ? saved.orders.filter((item) => item && typeof item === "object") : [],
      defects: Array.isArray(saved.defects) ? saved.defects.filter((item) => item && typeof item === "object") : [],
      folio: Array.isArray(saved.folio) ? saved.folio.filter((item) => item && typeof item === "object") : [],
      facilities: Array.isArray(saved.facilities) ? saved.facilities.filter((item) => item && typeof item === "object") : []
    };
  } catch (error) {
    console.warn("Could not read the Staywell demo state; using sample data.", error);
    return freshState();
  }
}
let state = loadState();
let toastTimer;
let samplePhotoAttached = false;
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const money = (amount) => `€${Number(amount).toFixed(2)}`;
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Could not save the Staywell demo state.", error);
    showToast("This browser could not save the demo change.");
  }
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2800);
}
function getStatus(reservation) {
  return state.reservationStatus[reservation.id] || reservation.status;
}
function renderReservations() {
  const rows = document.getElementById("reservation-rows");
  rows.innerHTML = reservations.map((reservation) => {
    const status = getStatus(reservation);
    const label = status === "pending" ? "Needs review" : status === "confirmed" ? "Confirmed" : "Declined";
    return `<tr><td>${escapeHTML(reservation.name)}<small class="table-sub">${escapeHTML(reservation.id)}</small></td><td>${escapeHTML(reservation.dates)}</td><td>${escapeHTML(reservation.room)} · ${escapeHTML(reservation.type)}</td><td>${escapeHTML(reservation.source)}</td><td><span class="status-tag ${status === "confirmed" ? "status-confirmed" : status === "declined" ? "status-declined" : ""}">${label}</span></td><td><div class="table-actions"><button type="button" data-reservation="${reservation.id}" data-action="confirm" ${status !== "pending" ? "disabled" : ""}>Confirm</button><button type="button" data-reservation="${reservation.id}" data-action="decline" ${status !== "pending" ? "disabled" : ""}>Decline</button></div></td></tr>`;
  }).join("");
  const pending = reservations.filter((reservation) => getStatus(reservation) === "pending").length;
  document.getElementById("pending-count").textContent = pending;
  document.getElementById("booking-summary").textContent = `${pending} awaiting review`;
  document.getElementById("arrivals-pending-label").textContent = `${pending} need review`;
  document.getElementById("arrival-list").innerHTML = reservations.slice(0, 3).map((reservation) => {
    const status = getStatus(reservation);
    return `<div class="arrival-row"><div class="guest-cell"><span class="guest-avatar" aria-hidden="true">${escapeHTML(reservation.initials)}</span><span class="guest-name">${escapeHTML(reservation.name)}<small>${escapeHTML(reservation.room)} · ${escapeHTML(reservation.type)}</small></span></div><span class="arrival-meta">${escapeHTML(reservation.dates)}</span><span class="status-tag ${status === "confirmed" ? "status-confirmed" : status === "declined" ? "status-declined" : ""}">${status === "pending" ? "Review" : status === "confirmed" ? "Confirmed" : "Declined"}</span><button class="row-action" type="button" data-go="reservations">Open</button></div>`;
  }).join("");
}
function renderHousekeeping() {
  document.getElementById("housekeeping-tasks").innerHTML = taskSeed.map((task, index) => `<div class="house-task ${state.tasks[index] ? "is-done" : ""}"><input type="checkbox" id="task-${index}" data-task="${index}" ${state.tasks[index] ? "checked" : ""} /><label for="task-${index}">${escapeHTML(task.task)}</label><small>${escapeHTML(task.assignee)}</small><span class="room-tag">Room ${escapeHTML(task.room)}</span></div>`).join("");
  document.getElementById("inventory-list").innerHTML = stockSeed.map((item, index) => `<div class="inventory-row"><span>${escapeHTML(item.name)}</span><button class="stock-button" type="button" data-stock="${index}" data-delta="-1" aria-label="Decrease ${escapeHTML(item.name)}">−</button><span class="inventory-count">${state.stock[index]}</span><button class="stock-button" type="button" data-stock="${index}" data-delta="1" aria-label="Increase ${escapeHTML(item.name)}">+</button></div>`).join("");
  const openTasks = state.tasks.filter((done) => !done).length;
  document.getElementById("task-count").textContent = `${openTasks} open`;
  document.getElementById("open-task-stat").textContent = openTasks;
  document.getElementById("defect-list").innerHTML = state.defects.map((defect) => `<div class="defect-item"><strong>Room ${escapeHTML(defect.room)}</strong><span>${escapeHTML(defect.description)}</span>${defect.photoAttached ? '<span class="status-tag">Demo photo placeholder</span>' : ""}<span class="status-tag">Logged</span></div>`).join("");
}
function renderOrders() {
  const list = document.getElementById("service-orders");
  list.innerHTML = state.orders.slice().reverse().map((order) => `<article class="order-card"><span class="order-badge" aria-hidden="true">♨</span><span class="order-copy"><strong>${escapeHTML(order.item)} × ${order.quantity}</strong><small>Room ${escapeHTML(order.room)} · ${escapeHTML(order.settlement)} · ${escapeHTML(order.time)}</small></span><span class="order-price">${money(order.total)}</span></article>`).join("");
  document.getElementById("orders-empty").hidden = state.orders.length > 0;
  document.getElementById("orders-total").textContent = `${state.orders.length} ${state.orders.length === 1 ? "order" : "orders"}`;
  document.getElementById("service-order-count").textContent = state.orders.length;
}
function renderFolio() {
  document.getElementById("folio-list").innerHTML = state.folio.slice().reverse().map((entry) => `<article class="folio-card"><span class="order-badge" aria-hidden="true">${entry.source === "Restaurant" ? "◒" : "⌂"}</span><span class="order-copy"><strong>${escapeHTML(entry.description)}</strong><small>${escapeHTML(entry.source)} · Room ${escapeHTML(entry.room)} · ${escapeHTML(entry.time)}${entry.covered ? " · Meal package" : ""}</small></span><span class="order-price">${entry.covered ? "Included" : money(entry.amount)}</span></article>`).join("");
  document.getElementById("folio-empty").hidden = state.folio.length > 0;
  document.getElementById("folio-total").textContent = `${state.folio.length} ${state.folio.length === 1 ? "entry" : "entries"}`;
  document.getElementById("room-charge-count").textContent = state.folio.filter((entry) => !entry.covered).length;
}
function renderFacilities() {
  const bookings = facilitySeed.concat(state.facilities).sort((a, b) => a.time.localeCompare(b.time));
  document.getElementById("facility-list").innerHTML = bookings.map((booking) => `<div class="schedule-row"><span class="schedule-time">${escapeHTML(booking.time)}</span><span class="facility-icon" aria-hidden="true">${booking.facility.toLowerCase().includes("spa") ? "✦" : booking.facility.toLowerCase().includes("court") ? "⌁" : "⌂"}</span><span><strong>${escapeHTML(booking.facility)}</strong><small>Room ${escapeHTML(booking.room)} · ${escapeHTML(booking.guest || "Sample guest")}</small></span><span class="schedule-cost">${escapeHTML(booking.cost)}</span></div>`).join("");
  document.getElementById("facility-total").textContent = `${bookings.length} bookings`;
  document.getElementById("facility-booking-count").textContent = bookings.length;
}
function renderAll() {
  renderReservations();
  renderHousekeeping();
  renderOrders();
  renderFolio();
  renderFacilities();
}
function navigate(viewName) {
  const panel = document.querySelector(`[data-panel="${viewName}"]`);
  if (!panel) return;
  document.querySelectorAll("[data-panel]").forEach((section) => {
    const active = section === panel;
    section.hidden = !active;
    section.classList.toggle("is-visible", active);
  });
  document.querySelectorAll(".nav-item[data-view]").forEach((button) => {
    const active = button.dataset.view === viewName;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const heading = panel.querySelector("h1");
  document.getElementById("current-module").textContent = heading ? heading.textContent.replace(" ✦", "") : "Overview";
  if (window.matchMedia("(max-width: 760px)").matches) window.scrollTo({ top: 0, behavior: "smooth" });
}
function addFolio(entry) {
  state.folio.push({ ...entry, time: new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" }).format(new Date()) });
}

document.getElementById("today-label").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date());
document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.view)));
document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-go]");
  if (target) navigate(target.dataset.go);
  const reservationButton = event.target.closest("[data-reservation][data-action]");
  if (reservationButton && !reservationButton.disabled) {
    state.reservationStatus[reservationButton.dataset.reservation] = reservationButton.dataset.action === "confirm" ? "confirmed" : "declined";
    saveState();
    renderReservations();
    showToast(`Sample booking ${reservationButton.dataset.action === "confirm" ? "confirmed" : "declined"}.`);
  }
  const stockButton = event.target.closest("[data-stock][data-delta]");
  if (stockButton) {
    const index = Number(stockButton.dataset.stock);
    state.stock[index] = Math.max(0, state.stock[index] + Number(stockButton.dataset.delta));
    saveState();
    renderHousekeeping();
  }
});
document.addEventListener("change", (event) => {
  if (event.target.matches("[data-task]")) {
    state.tasks[Number(event.target.dataset.task)] = event.target.checked;
    saveState();
    renderHousekeeping();
    showToast(event.target.checked ? "Housekeeping task marked complete." : "Housekeeping task reopened.");
  }
});
document.getElementById("room-service-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const item = form.elements.namedItem("item").selectedOptions[0];
  const quantity = Math.min(8, Math.max(1, Number(form.elements.quantity.value) || 1));
  const total = Number(item.dataset.price) * quantity;
  const settlement = form.elements.settlement.value;
  const order = { room: form.elements.room.value, item: item.value, quantity, total, settlement, time: new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit" }).format(new Date()) };
  state.orders.push(order);
  if (settlement === "room charge") addFolio({ source: "Room service", room: order.room, description: `${order.item} × ${quantity}`, amount: total, covered: false });
  saveState();
  renderOrders();
  renderFolio();
  form.reset();
  showToast(`Demo order placed for room ${order.room}.`);
});
document.getElementById("defect-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  state.defects.push({ room: form.elements.room.value, description: form.elements.description.value.trim(), photoAttached: samplePhotoAttached });
  saveState();
  renderHousekeeping();
  samplePhotoAttached = false;
  document.getElementById("attach-sample-photo").setAttribute("aria-pressed", "false");
  document.getElementById("attach-sample-photo").textContent = "＋ Attach sample photo to next issue";
  form.reset();
  showToast("Room issue added to the local demo log.");
});
document.getElementById("attach-sample-photo").addEventListener("click", (event) => {
  samplePhotoAttached = !samplePhotoAttached;
  event.currentTarget.setAttribute("aria-pressed", String(samplePhotoAttached));
  event.currentTarget.textContent = samplePhotoAttached ? "✓ Sample photo placeholder attached" : "＋ Attach sample photo to next issue";
});
document.getElementById("fill-sample-guest").addEventListener("click", () => {
  document.getElementById("guest-name").value = "Mila Hart";
  document.getElementById("guest-nationality").value = "Canadian · sample";
  document.getElementById("guest-document").value = "DEMO-4821";
  document.getElementById("guest-arrival").value = new Date().toISOString().slice(0, 10);
  document.getElementById("guest-feedback").textContent = "Fictional sample details filled in. No document was scanned.";
});
document.getElementById("guest-form").addEventListener("submit", (event) => {
  event.preventDefault();
  document.getElementById("guest-feedback").textContent = "Demo check-in complete. No guest record was sent or saved.";
  showToast("Sample check-in completed (simulation only).");
});
document.getElementById("pos-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const item = form.elements.namedItem("item").selectedOptions[0];
  const covered = document.getElementById("package-included").checked;
  const room = form.elements.room.value;
  addFolio({ source: "Restaurant", room, description: item.value, amount: Number(item.dataset.price), covered });
  saveState();
  renderFolio();
  form.reset();
  showToast(covered ? "Meal marked package-included in the demo folio." : `Demo restaurant charge posted to room ${room}.`);
});
document.getElementById("facility-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const option = form.elements.facility.selectedOptions[0];
  const amount = Number(option.dataset.price);
  const booking = { facility: option.value, room: form.elements.room.value, time: form.elements.time.value, guest: "Sample guest", cost: amount > 0 ? `${money(amount)} · demo` : "Complimentary" };
  state.facilities.push(booking);
  if (amount > 0) addFolio({ source: "Facility", room: booking.room, description: booking.facility, amount, covered: false });
  saveState();
  renderFacilities();
  renderFolio();
  showToast(amount > 0 ? `Facility reserved; demo charge added to room ${booking.room}.` : "Complimentary facility reserved in the demo.");
});
renderAll();
