const http = require("http");
const fs = require("fs").promises;
const os = require("os");
const path = require("path");
const { randomUUID } = require("crypto");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "0.0.0.0";
const dataFile =
  process.env.KIZUNA_DATA_FILE ||
  path.join(os.homedir(), ".kizuna-sushi", "restaurant.json");
const maxBodyBytes = 8192;

const menu = [
  { id: "bluefin-akami", name: "Bluefin Akami Set", category: "Nigiri", priceCents: 3200 },
  { id: "dragon-roll", name: "Kizuna Dragon Roll", category: "Rolls", priceCents: 2400 },
  { id: "seasonal-omakase", name: "Seasonal Omakase", category: "Tasting", priceCents: 11800 },
  { id: "ora-king-salmon", name: "Ora King Salmon", category: "Nigiri", priceCents: 2800 },
];

const tableDefinitions = [
  { id: "counter-1", label: "C1", seats: 2, zone: "Chef counter" },
  { id: "counter-2", label: "C2", seats: 2, zone: "Chef counter" },
  { id: "counter-3", label: "C3", seats: 2, zone: "Chef counter" },
  { id: "table-1", label: "T1", seats: 2, zone: "Dining room" },
  { id: "table-2", label: "T2", seats: 4, zone: "Dining room" },
  { id: "table-3", label: "T3", seats: 4, zone: "Dining room" },
  { id: "table-4", label: "T4", seats: 6, zone: "Dining room" },
  { id: "table-5", label: "T5", seats: 8, zone: "Dining room" },
];

const responseTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

function createInitialState() {
  const now = new Date().toISOString();
  return {
    version: 1,
    tables: tableDefinitions.map((definition) => ({
      ...definition,
      status: definition.id === "counter-1" ? "occupied" : "open",
      guests: definition.id === "counter-1" ? 2 : 0,
      openedAt: definition.id === "counter-1" ? now : null,
      orders:
        definition.id === "counter-1"
          ? [
              {
                id: randomUUID(),
                menuItemId: "bluefin-akami",
                name: "Bluefin Akami Set",
                unitPriceCents: 3200,
                quantity: 1,
                delivered: true,
                createdAt: now,
              },
              {
                id: randomUUID(),
                menuItemId: "dragon-roll",
                name: "Kizuna Dragon Roll",
                unitPriceCents: 2400,
                quantity: 1,
                delivered: false,
                createdAt: now,
              },
            ]
          : [],
    })),
    receipts: [],
    events: [
      {
        id: randomUUID(),
        type: "seated",
        tableId: "counter-1",
        tableLabel: "C1",
        message: "Demo party of 2 seated",
        at: now,
      },
    ],
  };
}

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getTable(state, tableId) {
  const table = state.tables.find((candidate) => candidate.id === tableId);
  if (!table) throw httpError(404, "Table not found.");
  return table;
}

function recordEvent(state, event) {
  state.events.unshift({ id: randomUUID(), at: new Date().toISOString(), ...event });
  state.events = state.events.slice(0, 100);
}

function sumOrder(orders) {
  return orders.reduce((total, item) => total + item.unitPriceCents * item.quantity, 0);
}

function validateCount(value, maximum, label) {
  if (!Number.isInteger(value) || value < 1 || value > maximum) {
    throw httpError(400, `${label} must be a whole number from 1 to ${maximum}.`);
  }
}

function createStateStore(filePath) {
  let state;
  let pendingWrite = Promise.resolve();

  async function save(nextState) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryFile = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    await fs.writeFile(temporaryFile, JSON.stringify(nextState, null, 2), "utf8");
    await fs.rename(temporaryFile, filePath);
  }

  async function load() {
    try {
      state = JSON.parse(await fs.readFile(filePath, "utf8"));
      if (
        state.version !== 1 ||
        !Array.isArray(state.tables) ||
        !Array.isArray(state.receipts) ||
        !Array.isArray(state.events)
      ) {
        throw new Error("The restaurant data file has an unsupported format.");
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      state = createInitialState();
      await save(state);
    }
  }

  function read() {
    return JSON.parse(JSON.stringify(state));
  }

  function update(operation) {
    const write = pendingWrite.then(async () => {
      const nextState = read();
      const result = operation(nextState);
      await save(nextState);
      state = nextState;
      return result;
    });
    pendingWrite = write.catch(() => {});
    return write;
  }

  return { load, read, update };
}

function sendJson(response, statusCode, value) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let tooLarge = false;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      if (tooLarge) return;
      body += chunk;
      if (Buffer.byteLength(body, "utf8") > maxBodyBytes) tooLarge = true;
    });
    request.on("end", () => {
      if (tooLarge) return reject(httpError(413, "Request body is too large."));
      try {
        const value = JSON.parse(body);
        if (!value || typeof value !== "object" || Array.isArray(value)) {
          throw httpError(400, "Request body must be a JSON object.");
        }
        resolve(value);
      } catch {
        reject(httpError(400, "Request must contain a valid JSON object."));
      }
    });
    request.on("error", reject);
  });
}

function getView(state) {
  return {
    menu,
    tables: state.tables,
    receipts: state.receipts,
    events: state.events,
    updatedAt: new Date().toISOString(),
  };
}

function createServer(store) {
  return http.createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const pathname = url.pathname;
    try {
      if (request.method === "GET" && pathname === "/api/state") {
        return sendJson(response, 200, getView(store.read()));
      }

      const tableMatch = pathname.match(/^\/api\/tables\/([a-z0-9-]+)\/(seat|items|move|close)$/);
      const deliverMatch = pathname.match(
        /^\/api\/tables\/([a-z0-9-]+)\/items\/([a-f0-9-]+)\/deliver$/,
      );

      if (request.method === "POST" && (tableMatch || deliverMatch)) {
        const body = await readJson(request);
        const result = await store.update((state) => {
          if (deliverMatch) {
            const table = getTable(state, deliverMatch[1]);
            if (table.status !== "occupied") throw httpError(409, "This table is not occupied.");
            const item = table.orders.find((order) => order.id === deliverMatch[2]);
            if (!item) throw httpError(404, "Order item not found.");
            if (item.delivered) throw httpError(409, "This item is already marked delivered.");
            item.delivered = true;
            recordEvent(state, {
              type: "delivered",
              tableId: table.id,
              tableLabel: table.label,
              message: `${item.quantity} × ${item.name} delivered`,
            });
            return { message: "Item marked delivered." };
          }

          const [, tableId, action] = tableMatch;
          const table = getTable(state, tableId);

          if (action === "seat") {
            if (table.status !== "open") throw httpError(409, "This table is already occupied.");
            validateCount(body.guests, table.seats, "Guest count");
            table.status = "occupied";
            table.guests = body.guests;
            table.openedAt = new Date().toISOString();
            table.orders = [];
            recordEvent(state, {
              type: "seated",
              tableId: table.id,
              tableLabel: table.label,
              message: `Party of ${table.guests} seated`,
            });
            return { message: `${table.label} is now occupied.` };
          }

          if (table.status !== "occupied") throw httpError(409, "Seat guests before updating this table.");

          if (action === "items") {
            const item = menu.find((menuItem) => menuItem.id === body.menuItemId);
            if (!item) throw httpError(400, "Choose an item from the menu.");
            validateCount(body.quantity, 12, "Quantity");
            const order = {
              id: randomUUID(),
              menuItemId: item.id,
              name: item.name,
              unitPriceCents: item.priceCents,
              quantity: body.quantity,
              delivered: false,
              createdAt: new Date().toISOString(),
            };
            table.orders.push(order);
            recordEvent(state, {
              type: "ordered",
              tableId: table.id,
              tableLabel: table.label,
              message: `${order.quantity} × ${order.name} ordered`,
            });
            return { message: "Item added to the order." };
          }

          if (action === "move") {
            const destination = getTable(state, body.toTableId);
            if (destination.id === table.id) throw httpError(400, "Choose a different table.");
            if (destination.status !== "open") throw httpError(409, "The destination table is occupied.");
            if (table.guests > destination.seats) {
              throw httpError(409, `${destination.label} does not have enough seats for this party.`);
            }
            destination.status = "occupied";
            destination.guests = table.guests;
            destination.openedAt = table.openedAt;
            destination.orders = table.orders;
            table.status = "open";
            table.guests = 0;
            table.openedAt = null;
            table.orders = [];
            recordEvent(state, {
              type: "moved",
              tableId: table.id,
              tableLabel: table.label,
              toTableId: destination.id,
              toTableLabel: destination.label,
              message: `Party moved from ${table.label} to ${destination.label}`,
            });
            return { message: `Party moved to ${destination.label}.` };
          }

          if (action === "close") {
            if (!table.orders.length) throw httpError(409, "Add at least one item before closing the table.");
            if (table.orders.some((item) => !item.delivered)) {
              throw httpError(409, "Deliver all outstanding items before closing the table.");
            }
            const closedAt = new Date().toISOString();
            const receipt = {
              id: randomUUID(),
              tableId: table.id,
              tableLabel: table.label,
              guests: table.guests,
              openedAt: table.openedAt,
              closedAt,
              items: table.orders.map((item) => ({ ...item })),
              totalCents: sumOrder(table.orders),
            };
            state.receipts.unshift(receipt);
            state.receipts = state.receipts.slice(0, 50);
            recordEvent(state, {
              type: "paid",
              tableId: table.id,
              tableLabel: table.label,
              receiptId: receipt.id,
              message: `${table.label} closed · $${(receipt.totalCents / 100).toFixed(2)}`,
            });
            table.status = "open";
            table.guests = 0;
            table.openedAt = null;
            table.orders = [];
            return { message: `${table.label} marked paid and reopened.` };
          }
        });
        return sendJson(response, 200, { ...result, state: getView(store.read()) });
      }

      if (request.method !== "GET") {
        return sendJson(response, 405, { error: "Method not allowed." });
      }

      const pages = {
        "/": "index.html",
        "/index.html": "index.html",
        "/staff": "staff.html",
        "/staff.html": "staff.html",
        "/styles.css": "styles.css",
        "/script.js": "script.js",
        "/staff.css": "staff.css",
        "/staff.js": "staff.js",
        "/assets/chef.svg": "assets/chef.svg",
        "/assets/dining.svg": "assets/dining.svg",
        "/assets/hero-sushi.svg": "assets/hero-sushi.svg",
        "/assets/nigiri.svg": "assets/nigiri.svg",
        "/assets/rolls.svg": "assets/rolls.svg",
        "/assets/salmon.svg": "assets/salmon.svg",
      };
      const fileName = pages[pathname];
      if (!fileName) {
        return sendJson(response, 404, { error: "Page not found." });
      }
      const content = await fs.readFile(path.join(root, fileName));
      response.writeHead(200, {
        "Content-Type": responseTypes[path.extname(fileName)] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(content);
    } catch (error) {
      if (response.headersSent) return response.destroy();
      const statusCode = error.statusCode || 500;
      if (statusCode >= 500) console.error(error);
      sendJson(response, statusCode, {
        error: statusCode >= 500 ? "The restaurant data could not be saved." : error.message,
      });
    }
  });
}

async function start() {
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("PORT must be a valid TCP port.");
  }
  const store = createStateStore(dataFile);
  await store.load();
  const server = createServer(store);
  server.listen(port, host, () => {
    const address = server.address();
    console.log(`Kizuna guest site: http://localhost:${address.port}`);
    console.log(`Staff dashboard:   http://localhost:${address.port}/staff`);
    console.log(`Staff data file:   ${dataFile}`);
    if (host === "0.0.0.0" || host === "::") {
      console.warn("LAN mode has no sign-in. Use only on a trusted private network; never expose this server to the public internet.");
      console.log("Staff can use the restaurant computer's local IP address on the same Wi-Fi.");
    }
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Could not start the restaurant server:", error.message);
    process.exitCode = 1;
  });
}
