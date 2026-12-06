const summary = document.querySelector("[data-summary]");
const floor = document.querySelector("[data-floor]");
const tablePanel = document.querySelector("[data-table-panel]");
const activityList = document.querySelector("[data-activity]");
const paidHistory = document.querySelector("[data-paid-history]");
const receiptPreview = document.querySelector("[data-receipt-preview]");
const notice = document.querySelector("[data-notice]");
const updatedLabel = document.querySelector("[data-updated]");

let serviceState = null;
let selectedTableId = null;
let selectedReceiptId = null;
let noticeTimeout;

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const replacements = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return replacements[character];
  });

const formatMoney = (cents) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

const formatTime = (value) =>
  new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(value));

const formatDateTime = (value) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));

const orderTotal = (orders) =>
  orders.reduce((total, item) => total + item.unitPriceCents * item.quantity, 0);

function showNotice(message, isError = false) {
  clearTimeout(noticeTimeout);
  notice.textContent = message;
  notice.classList.toggle("success", !isError);
  notice.hidden = false;
  noticeTimeout = setTimeout(() => {
    notice.hidden = true;
  }, 5000);
}

async function request(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "That service update could not be saved.");
  serviceState = result.state;
  render();
  showNotice(result.message);
}

async function refreshState(showFailure = true) {
  try {
    const response = await fetch("/api/state", { cache: "no-store" });
    if (!response.ok) throw new Error("The shared service board could not be reached.");
    serviceState = await response.json();
    updatedLabel.textContent = `Updated ${formatTime(serviceState.updatedAt)}`;
    render();
  } catch (error) {
    updatedLabel.textContent = "Offline";
    if (showFailure) showNotice(error.message, true);
  }
}

function renderSummary() {
  const occupied = serviceState.tables.filter((table) => table.status === "occupied");
  const openCount = serviceState.tables.length - occupied.length;
  const waitingCount = occupied.reduce(
    (count, table) =>
      count + table.orders.filter((item) => !item.delivered).reduce((sum, item) => sum + item.quantity, 0),
    0,
  );
  const activeTotal = occupied.reduce((sum, table) => sum + orderTotal(table.orders), 0);
  const cards = [
    { label: "Tables seated", value: `${occupied.length} / ${serviceState.tables.length}`, icon: "席" },
    { label: "Tables open", value: openCount, icon: "空" },
    { label: "Items waiting", value: waitingCount, icon: "膳" },
    { label: "Open checks", value: formatMoney(activeTotal), icon: "$" },
  ];
  summary.innerHTML = cards
    .map(
      (card) => `
        <article class="summary-card">
          <div><p>${card.label}</p><strong>${card.value}</strong></div>
          <span class="summary-icon" aria-hidden="true">${card.icon}</span>
        </article>`,
    )
    .join("");
}

function renderTableToken(table) {
  const occupied = table.status === "occupied";
  const total = occupied ? orderTotal(table.orders) : 0;
  const selected = table.id === selectedTableId;
  const party = occupied ? `${table.guests} seated` : "Ready";
  return `
    <button
      class="table-token"
      type="button"
      data-table-id="${escapeHtml(table.id)}"
      data-status="${occupied ? "occupied" : "open"}"
      aria-pressed="${selected}"
      aria-label="Table ${escapeHtml(table.label)}, ${occupied ? `${table.guests} guests seated` : "open"}, seats ${table.seats}${occupied ? `, check ${formatMoney(total)}` : ""}"
    >
      <span class="table-token-top">
        <strong>${escapeHtml(table.label)}</strong>
        <span class="seat-count">${table.seats} seats</span>
      </span>
      <span class="table-token-bottom">
        <span class="table-state">${party}</span>
        ${occupied ? `<span class="table-total">${formatMoney(total)}</span>` : ""}
      </span>
    </button>`;
}

function renderFloor() {
  const zones = [...new Set(serviceState.tables.map((table) => table.zone))];
  floor.innerHTML = zones
    .map((zone) => {
      const tables = serviceState.tables.filter((table) => table.zone === zone);
      return `
        <section class="floor-zone" aria-label="${escapeHtml(zone)}">
          <div class="zone-heading"><span>${escapeHtml(zone)}</span><span>${tables.length} tables · ${tables.reduce((sum, table) => sum + table.seats, 0)} seats</span></div>
          <div class="table-grid">${tables.map(renderTableToken).join("")}</div>
        </section>`;
    })
    .join("");
}

function renderOrderLines(table) {
  if (!table.orders.length) {
    return '<p class="order-empty">No items yet. Add the first order below.</p>';
  }
  return table.orders
    .map(
      (item) => `
        <div class="order-line">
          <span class="order-quantity">${item.quantity}×</span>
          <div>
            <p class="order-name">${escapeHtml(item.name)}</p>
            <span class="order-status ${item.delivered ? "delivered" : ""}">${item.delivered ? "Delivered" : "Waiting"}</span>
          </div>
          ${
            item.delivered
              ? `<span class="order-price">${formatMoney(item.unitPriceCents * item.quantity)}</span>`
              : `<button class="deliver-button" type="button" data-deliver-item="${escapeHtml(item.id)}">Mark delivered</button>`
          }
        </div>`,
    )
    .join("");
}

function renderCurrentReceipt(table) {
  return `
    <div class="receipt" aria-label="Current check receipt">
      <h3>Table ${escapeHtml(table.label)} · Receipt</h3>
      <p class="receipt-caption">${table.guests} guests · ${table.openedAt ? `Opened ${formatDateTime(table.openedAt)}` : "New seating"}</p>
      <div class="receipt-items">
        ${
          table.orders.length
            ? table.orders
                .map(
                  (item) => `
                    <div class="receipt-item">
                      <span>${item.quantity} × ${escapeHtml(item.name)}${item.delivered ? "" : " · waiting"}</span>
                      <span>${formatMoney(item.unitPriceCents * item.quantity)}</span>
                    </div>`,
                )
                .join("")
            : '<span class="receipt-item"><span>No items added</span><span>$0.00</span></span>'
        }
      </div>
      <div class="receipt-total"><span>Menu total</span><span>${formatMoney(orderTotal(table.orders))}</span></div>
      <p class="receipt-note">Before tax or service. No payment is processed here.</p>
    </div>`;
}

function renderPastReceipts(table) {
  const receipts = serviceState.receipts.filter((receipt) => receipt.tableId === table.id).slice(0, 3);
  if (!receipts.length) return "";
  return `
    <div class="subsection">
      <div class="section-rule"><span>Previous checks</span><span>${receipts.length} saved</span></div>
      ${receipts
        .map(
          (receipt) => `
            <button class="receipt-item receipt-link" type="button" data-receipt-id="${escapeHtml(receipt.id)}">
              <span>Paid ${formatDateTime(receipt.closedAt)} · ${receipt.guests} guests</span>
              <strong>${formatMoney(receipt.totalCents)}</strong>
            </button>`,
        )
        .join("")}
    </div>`;
}

function renderTablePanel() {
  const table = serviceState.tables.find((candidate) => candidate.id === selectedTableId);
  if (!table) {
    tablePanel.innerHTML = `
      <div class="empty-selection">
        <span class="empty-mark" aria-hidden="true">季</span>
        <p class="eyebrow">Table details</p>
        <h2 id="table-panel-title">Select a table</h2>
        <p>Choose any table on the floor plan to see its guests, order, and service history.</p>
      </div>`;
    return;
  }

  const occupied = table.status === "occupied";
  const waitingCount = table.orders.filter((item) => !item.delivered).reduce((sum, item) => sum + item.quantity, 0);
  const itemOptions = serviceState.menu
    .map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} · ${formatMoney(item.priceCents)}</option>`)
    .join("");
  const moveOptions = serviceState.tables
    .filter((candidate) => candidate.status === "open" && candidate.seats >= table.guests)
    .map((candidate) => `<option value="${escapeHtml(candidate.id)}">Table ${escapeHtml(candidate.label)} · ${candidate.seats} seats</option>`)
    .join("");

  const seatingForm = `
    <form class="order-form" data-seat-form>
      <label class="field">
        Number of guests
        <select name="guests" required>
          ${Array.from({ length: table.seats }, (_, index) => `<option value="${index + 1}">${index + 1} ${index === 0 ? "guest" : "guests"}</option>`).join("")}
        </select>
      </label>
      <button class="button primary" type="submit">Seat guests</button>
    </form>`;

  const orderForm = `
    <form class="order-form" data-order-form>
      <label class="field">
        Add a menu item
        <select name="menuItemId" required>${itemOptions}</select>
      </label>
      <label class="field quantity-field">
        Qty
        <select name="quantity" required>${[1, 2, 3, 4, 5, 6].map((quantity) => `<option value="${quantity}">${quantity}</option>`).join("")}</select>
      </label>
      <button class="button primary" type="submit">Add item</button>
    </form>`;

  const actionForm =
    occupied && moveOptions
      ? `
        <form class="table-action-form" data-move-form>
          <label class="field">
            Move party and open check to
            <select name="toTableId" required>${moveOptions}</select>
          </label>
          <button class="button button-outline" type="submit">Move table</button>
        </form>`
      : "";

  const closeDisabled = !table.orders.length || waitingCount > 0;
  const closeLabel = waitingCount ? `Deliver ${waitingCount} waiting item${waitingCount === 1 ? "" : "s"} first` : "Mark paid & reopen table";

  tablePanel.innerHTML = `
    <div class="detail-heading">
      <div><p class="eyebrow">${escapeHtml(table.zone)} · Table details</p><h2 id="table-panel-title">Table ${escapeHtml(table.label)}</h2></div>
      <span class="status-pill ${occupied ? "occupied" : ""}">${occupied ? "Seated" : "Open"}</span>
    </div>
    ${
      occupied
        ? `
          <div class="table-meta">
            <span><strong>${table.guests}</strong> / ${table.seats} guests</span>
            <span><strong>${table.orders.length}</strong> order lines</span>
            <span><strong>${waitingCount}</strong> waiting to deliver</span>
          </div>
          <div class="section-rule"><span>Kitchen &amp; service</span><span>${table.orders.reduce((sum, item) => sum + item.quantity, 0)} items</span></div>
          <div class="order-list">${renderOrderLines(table)}</div>
          ${orderForm}
          ${renderCurrentReceipt(table)}
          ${actionForm}
          <button class="button primary close-table" type="button" data-close-table ${closeDisabled ? "disabled" : ""}>${closeLabel}</button>
          ${renderPastReceipts(table)}
        `
        : `
          <div class="empty-selection">
            <span class="empty-mark" aria-hidden="true">空</span>
            <p class="eyebrow">Ready for guests</p>
            <h2>Seats ${table.seats}</h2>
            <p>Seat a party at this table to start a check and send items to the kitchen.</p>
            ${seatingForm}
            ${renderPastReceipts(table)}
          </div>`
    }`;
}

function renderActivity() {
  const events = serviceState.events.slice(0, 8);
  activityList.innerHTML = events.length
    ? events
        .map(
          (event) => `
            <div class="activity-row">
              <time class="activity-time" datetime="${escapeHtml(event.at)}">${formatTime(event.at)}</time>
              <p class="activity-description">${escapeHtml(event.message)}</p>
              <span class="activity-table">${escapeHtml(event.tableLabel)}${event.toTableLabel ? ` → ${escapeHtml(event.toTableLabel)}` : ""}</span>
            </div>`,
        )
        .join("")
    : '<p class="activity-empty">Service updates will appear here.</p>';
}

function renderPaidHistory() {
  const receipts = serviceState.receipts.slice(0, 8);
  paidHistory.innerHTML = receipts.length
    ? receipts
        .map(
          (receipt) => `
            <button class="paid-check ${receipt.id === selectedReceiptId ? "selected" : ""}" type="button" data-receipt-id="${escapeHtml(receipt.id)}" aria-pressed="${receipt.id === selectedReceiptId}">
              <span><strong>${escapeHtml(receipt.tableLabel)}</strong><small>${formatDateTime(receipt.closedAt)} · ${receipt.guests} guests</small></span>
              <span><strong>${formatMoney(receipt.totalCents)}</strong><small>Paid check</small></span>
            </button>`,
        )
        .join("")
    : '<p class="activity-empty">Completed checks will appear here after a table is marked paid.</p>';

  const receipt = serviceState.receipts.find((candidate) => candidate.id === selectedReceiptId);
  receiptPreview.innerHTML = receipt ? renderSavedReceipt(receipt) : "";
}

function renderSavedReceipt(receipt) {
  return `
    <div class="receipt saved-receipt" aria-label="Saved paid receipt">
      <div class="saved-receipt-heading">
        <div><p class="eyebrow">Closed check</p><h3>Table ${escapeHtml(receipt.tableLabel)}</h3></div>
        <span class="status-pill">Paid</span>
      </div>
      <p class="receipt-caption">${receipt.guests} guests · ${formatDateTime(receipt.openedAt)} to ${formatDateTime(receipt.closedAt)}</p>
      <div class="receipt-items">
        ${receipt.items
          .map(
            (item) => `
              <div class="receipt-item">
                <span>${item.quantity} × ${escapeHtml(item.name)}</span>
                <span>${formatMoney(item.unitPriceCents * item.quantity)}</span>
              </div>`,
          )
          .join("")}
      </div>
      <div class="receipt-total"><span>Menu total</span><span>${formatMoney(receipt.totalCents)}</span></div>
      <p class="receipt-note">Recorded locally · no payment details stored</p>
    </div>`;
}

function render() {
  if (!serviceState) return;
  if (!serviceState.tables.some((table) => table.id === selectedTableId)) {
    selectedTableId = serviceState.tables[0]?.id || null;
  }
  renderSummary();
  renderFloor();
  renderTablePanel();
  renderActivity();
  renderPaidHistory();
}

floor.addEventListener("click", (event) => {
  const button = event.target.closest("[data-table-id]");
  if (!button) return;
  selectedTableId = button.dataset.tableId;
  selectedReceiptId = null;
  render();
});

tablePanel.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  try {
    if (form.matches("[data-seat-form]")) {
      await request(`/api/tables/${selectedTableId}/seat`, { guests: Number(formData.get("guests")) });
    } else if (form.matches("[data-order-form]")) {
      await request(`/api/tables/${selectedTableId}/items`, {
        menuItemId: formData.get("menuItemId"),
        quantity: Number(formData.get("quantity")),
      });
    } else if (form.matches("[data-move-form]")) {
      const destinationId = formData.get("toTableId");
      await request(`/api/tables/${selectedTableId}/move`, { toTableId: destinationId });
      selectedTableId = destinationId;
    }
    render();
  } catch (error) {
    showNotice(error.message, true);
  }
});

tablePanel.addEventListener("click", async (event) => {
  const deliverButton = event.target.closest("[data-deliver-item]");
  if (deliverButton) {
    try {
      await request(
        `/api/tables/${selectedTableId}/items/${deliverButton.dataset.deliverItem}/deliver`,
        {},
      );
    } catch (error) {
      showNotice(error.message, true);
    }
    return;
  }

  const receiptButton = event.target.closest("[data-receipt-id]");
  if (receiptButton) {
    selectedReceiptId = receiptButton.dataset.receiptId;
    renderPaidHistory();
  }

  if (event.target.closest("[data-close-table]")) {
    const table = serviceState.tables.find((candidate) => candidate.id === selectedTableId);
    if (!table || !window.confirm(`Mark table ${table.label} paid and reopen it? No payment will be processed.`)) {
      return;
    }
    try {
      await request(`/api/tables/${selectedTableId}/close`, {});
    } catch (error) {
      showNotice(error.message, true);
    }
  }
});

paidHistory.addEventListener("click", (event) => {
  const button = event.target.closest("[data-receipt-id]");
  if (!button) return;
  selectedReceiptId = button.dataset.receiptId;
  renderPaidHistory();
});

document.querySelector("[data-refresh]").addEventListener("click", () => refreshState());
refreshState();
window.setInterval(() => {
  if (!document.hidden) refreshState(false);
}, 7000);
