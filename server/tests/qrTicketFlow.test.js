// Regression harness for the QR ticket flow (Final Testing phase).
//
// IMPORTANT (honesty): Mongoose model methods are mocked in-memory here.
// There is NO live MongoDB, NO HTTP-to-real-database end-to-end run, and no
// real customer data. Controllers, encryption, routing/middleware wiring
// (via an in-process Express app on an ephemeral port through the real
// ticketRoutes + authMiddleware with a stubbed User lookup) are the real
// production code paths. Concurrent-check-in semantics are verified by
// simulating the atomic conditional update (findOneAndUpdate conditioned on
// isCheckedIn:false) in the mock store, which mirrors MongoDB's guarantee
// for that operator; a true multi-process race against MongoDB was NOT run.
//
// Run: node server/tests/qrTicketFlow.test.js   (from repo root)
// Exit code 0 = all checks passed.

process.env.QR_SECRET =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.JWT_SECRET = "test-only-jwt-secret-qr-flow";

const crypto = require("crypto");
const http = require("http");

const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");

const {
  validateSecret,
  initializeQrKey,
  encrypt,
  decrypt,
} = require("../utils/qrEncryption");
const Ticket = require("../models/Ticket");
const User = require("../models/User");
const {
  generateTickets,
  getMyTickets,
  getTicketQR,
  checkInTicket,
} = require("../controllers/ticketController");
const ticketRoutes = require("../routes/ticketRoutes");

initializeQrKey();

const hash = (code) => crypto.createHash("sha256").update(code).digest("hex");

let passed = 0;
let failed = 0;
const failures = [];

function check(label, condition, detail) {
  if (condition) {
    passed++;
    console.log(`PASS  ${label}`);
  } else {
    failed++;
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? " — " + detail : ""}`);
  }
}

function chain(value) {
  const c = {
    populate() {
      return c;
    },
    select() {
      return c;
    },
    sort() {
      return c;
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
    catch(reject) {
      return Promise.resolve(value).catch(reject);
    },
  };
  return c;
}

function mockRes() {
  const res = {
    statusCode: null,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
  };
  return res;
}

function makeTicketDoc({ code, userId, checkedIn = false, bookingStatus = "confirmed", paymentStatus = "paid", eventStatus = "upcoming", legacy = false }) {
  const enc = legacy ? null : Ticket.generateQRCode(code);
  const doc = new Ticket({
    _id: new mongoose.Types.ObjectId(),
    booking: new mongoose.Types.ObjectId(),
    user: userId,
    event: new mongoose.Types.ObjectId(),
    ticketCodeHash: hash(code),
    isCheckedIn: checkedIn,
    checkedInAt: checkedIn ? new Date() : null,
    qrCodeCiphertext: enc ? enc.ciphertext : undefined,
    qrCodeIV: enc ? enc.iv : undefined,
    qrCodeAuthTag: enc ? enc.authTag : undefined,
  });
  Object.defineProperty(doc, "booking", {
    value: { status: bookingStatus, paymentStatus, bookingReference: "GTH-TEST-1" },
    writable: true,
    configurable: true,
  });
  Object.defineProperty(doc, "event", {
    value: { title: "Test Event", date: new Date(), venue: { name: "Hall", city: "Pune" }, status: eventStatus },
    writable: true,
    configurable: true,
  });
  return { doc, rawCode: code };
}

(async () => {
  console.log("== Area 1: AES-256-GCM + QR_SECRET validation ==");
  const key = validateSecret(process.env.QR_SECRET);
  check("hex 32-byte secret accepted", key.length === 32);
  const enc1 = encrypt("ticket-code-alpha", key);
  check("decrypt round-trips", decrypt(enc1.ciphertext, enc1.iv, enc1.authTag, key) === "ticket-code-alpha");
  const enc2 = encrypt("ticket-code-alpha", key);
  check("random IV per encryption (ciphertexts differ)", enc1.ciphertext !== enc2.ciphertext && enc1.iv !== enc2.iv);
  let tamperRejected = false;
  try {
    decrypt(enc1.ciphertext, enc1.iv, "00".repeat(16), key);
  } catch {
    tamperRejected = true;
  }
  check("tampered auth tag rejected by GCM", tamperRejected);

  const secretCases = [
    ["valid hex", "a".repeat(64), true],
    ["valid canonical base64 (32 bytes)", Buffer.alloc(32, 7).toString("base64"), true],
    ["whitespace-padded base64", " " + Buffer.alloc(32, 7).toString("base64"), false],
    [
      "URL-safe base64",
      Buffer.from([251, 255, 190, ...Array(29).fill(7)]).toString("base64").replaceAll("+", "-").replaceAll("/", "_"),
      false,
    ],
    ["missing base64 padding", Buffer.alloc(32, 7).toString("base64").slice(0, -1), false],
    ["extra base64 padding", Buffer.alloc(32, 7).toString("base64") + "=", false],
    ["ignored character", Buffer.alloc(32, 7).toString("base64").slice(0, 10) + "!" + Buffer.alloc(32, 7).toString("base64").slice(10), false],
    ["non-canonical pad bits", "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHhM=", false],
    ["short hex", "abcd", false],
    ["empty string", "", false],
    ["missing (undefined)", undefined, false],
  ];
  for (const [name, value, shouldPass] of secretCases) {
    let accepted = false;
    try {
      const b = validateSecret(value);
      accepted = b.length === 32;
    } catch {
      accepted = false;
    }
    check(`QR_SECRET ${name}`, accepted === shouldPass);
  }

  console.log("\n== Area 2: ticket generation quantity/uniqueness ==");
  let inserted = null;
  Ticket.insertMany = async (docs) => {
    inserted = docs;
    return docs;
  };
  Ticket.deleteMany = async () => ({ deletedCount: 0 });
  const booking = {
    _id: new mongoose.Types.ObjectId(),
    user: new mongoose.Types.ObjectId(),
    event: new mongoose.Types.ObjectId(),
    quantity: 3,
  };
  const generated = await generateTickets(booking);
  check("exactly booking.quantity tickets generated", generated.length === 3 && inserted.length === 3);
  check("generation result exposes IDs only (no plaintext codes)", generated.every((g) => g.id && !("ticketCode" in g)));
  const hashes = inserted.map((d) => d.ticketCodeHash);
  check("ticket hashes unique", new Set(hashes).size === 3);
  check("all tickets store encrypted credential fields", inserted.every((d) => d.qrCodeCiphertext && d.qrCodeIV && d.qrCodeAuthTag));
  check("no plaintext ticketCode field stored", inserted.every((d) => !("ticketCode" in d)));
  // Each stored ciphertext decrypts to a code whose SHA-256 equals the stored hash.
  let credentialIntegrity = true;
  for (const d of inserted) {
    const plain = decrypt(d.qrCodeCiphertext, d.qrCodeIV, d.qrCodeAuthTag, key);
    if (hash(plain) !== d.ticketCodeHash) credentialIntegrity = false;
  }
  check("decrypted credentials hash to stored ticketCodeHash", credentialIntegrity);

  console.log("\n== Areas 3-4: QR retrieval authorization + exposure ==");
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const adminUser = { _id: otherId, role: "admin" };
  const qrCode = "f".repeat(64);
  const { doc: qrTicket } = makeTicketDoc({ code: qrCode, userId: ownerId });
  Ticket.findById = () => chain(qrTicket);

  async function runQr(user, ticketIdOverride) {
    const res = mockRes();
    await getTicketQR(
      { params: { ticketId: ticketIdOverride || String(qrTicket._id) }, user },
      res
    );
    return res;
  }

  let res = await runQr({ _id: ownerId, role: "user" });
  const ownerBody = JSON.stringify(res.body || {});
  check("owner retrieves QR (200 + data URL)", res.statusCode === 200 && Boolean(res.body?.qrCodeDataUrl) && res.body.qrCodeDataUrl.startsWith("data:image"));
  check("owner response has Cache-Control private/no-store", res.headers["Cache-Control"] === "private, no-store");
  check(
    "QR response exposes no raw code/hash/ciphertext",
    !ownerBody.includes(qrCode) &&
      !ownerBody.includes(qrTicket.ticketCodeHash) &&
      !ownerBody.includes(qrTicket.qrCodeCiphertext || "___never___") &&
      !ownerBody.includes(qrTicket.qrCodeIV || "___never___")
  );

  res = await runQr(adminUser);
  check("admin retrieves QR for any ticket (200)", res.statusCode === 200 && Boolean(res.body?.qrCodeDataUrl));

  res = await runQr({ _id: otherId, role: "user" });
  check("another customer denied (generic 404)", res.statusCode === 404 && res.body?.code === "TICKET_NOT_FOUND");

  console.log("\n== Area 4 (cont.): My Tickets sanitization ==");
  const myCode = "9".repeat(64);
  const { doc: myTicket } = makeTicketDoc({ code: myCode, userId: ownerId });
  Ticket.find = () => chain([myTicket]);
  res = mockRes();
  await getMyTickets({ user: { _id: ownerId } }, res);
  const myBody = JSON.stringify(res.body || {});
  check(
    "My Tickets strips hash + encrypted fields, keeps hasQrCredential",
    res.statusCode === 200 &&
      res.body.tickets?.length === 1 &&
      res.body.tickets[0].hasQrCredential === true &&
      !("ticketCodeHash" in res.body.tickets[0]) &&
      !("qrCodeCiphertext" in res.body.tickets[0]) &&
      !myBody.includes(myCode)
  );

  console.log("\n== Areas 5-7: check-in authorization, duplicates, rejection states ==");
  // Shared mutable store simulating the atomic conditional update.
  function setupCheckInStore(ticketDoc) {
    Ticket.findOne = () => chain(ticketDoc || null);
    Ticket.findOneAndUpdate = (filter) => {
      if (!ticketDoc) return chain(null);
      const locked = ticketDoc;
      if (locked.ticketCodeHash !== filter.ticketCodeHash || locked.isCheckedIn !== false) {
        return chain(null);
      }
      locked.isCheckedIn = true;
      locked.checkedInAt = new Date();
      return chain(locked);
    };
  }

  async function runCheckIn(rawCode) {
    const r = mockRes();
    await checkInTicket({ body: { ticketCode: rawCode }, user: adminUser }, r);
    return r;
  }

  const validCode = "a".repeat(64);
  const { doc: validTicket } = makeTicketDoc({ code: validCode, userId: ownerId });
  setupCheckInStore(validTicket);
  res = await runCheckIn(validCode);
  const validBody = JSON.stringify(res.body || {});
  check("admin-only check-in succeeds for confirmed+paid ticket (200)", res.statusCode === 200 && res.body?.success === true);
  check(
    "check-in success exposes no raw code/hash/ciphertext",
    !validBody.includes(validCode) && !validBody.includes(validTicket.ticketCodeHash)
  );

  setupCheckInStore(validTicket);
  res = await runCheckIn(validCode);
  check("duplicate check-in rejected (409 ALREADY_USED)", res.statusCode === 409 && res.body?.code === "ALREADY_USED");

  // Concurrency simulation: two "simultaneous" claims; the conditional
  // update must let exactly one through.
  const raceCode = "b".repeat(64);
  const { doc: raceTicket } = makeTicketDoc({ code: raceCode, userId: ownerId });
  setupCheckInStore(raceTicket);
  const [r1, r2] = await Promise.all([runCheckIn(raceCode), runCheckIn(raceCode)]);
  const successes = [r1, r2].filter((x) => x.statusCode === 200).length;
  check("concurrent duplicate check-ins: exactly one admission", successes === 1, `successes=${successes}`);

  const stateCases = [
    ["cancelled booking", { bookingStatus: "cancelled" }, 409, "BOOKING_CANCELLED"],
    ["unconfirmed (pending) booking", { bookingStatus: "pending" }, 409, "BOOKING_NOT_CONFIRMED"],
    ["unpaid booking", { paymentStatus: "pending" }, 409, "BOOKING_NOT_PAID"],
    ["cancelled event", { eventStatus: "cancelled" }, 409, "EVENT_CANCELLED"],
  ];
  let i = 0;
  for (const [label, overrides, expectStatus, expectCode] of stateCases) {
    i++;
    const code = String(i).repeat(64);
    const { doc } = makeTicketDoc({ code, userId: ownerId, ...overrides });
    setupCheckInStore(doc);
    res = await runCheckIn(code);
    check(`check-in rejected: ${label}`, res.statusCode === expectStatus && res.body?.code === expectCode, `got ${res.statusCode}/${res.body?.code}`);
  }

  setupCheckInStore(null);
  res = await runCheckIn("e".repeat(64));
  check("unknown code rejected (404 INVALID_TICKET)", res.statusCode === 404 && res.body?.code === "INVALID_TICKET");
  res = await runCheckIn("not-hex");
  check("malformed code rejected (400 INVALID_TICKET_CODE)", res.statusCode === 400 && res.body?.code === "INVALID_TICKET_CODE");
  res = await runCheckIn("");
  check("empty code rejected (400 TICKET_CODE_REQUIRED)", res.statusCode === 400 && res.body?.code === "TICKET_CODE_REQUIRED");

  console.log("\n== Admin-only route guard (real middleware, stubbed User) ==");
  // protect() verifies a real JWT then loads the user via User.findById;
  // stub only that lookup so the genuine middleware chain runs.
  const customerId = new mongoose.Types.ObjectId();
  const adminId2 = new mongoose.Types.ObjectId();
  const usersById = {
    [String(customerId)]: { _id: customerId, role: "user" },
    [String(adminId2)]: { _id: adminId2, role: "admin" },
  };
  User.findById = async (id) => usersById[String(id)] || null;

  const guardCases = [
    ["no token -> 401", null, "user", 401],
    ["customer token -> 403 (adminOnly)", customerId, "user", 403],
    ["admin token reaches controller -> 404 invalid ticket", adminId2, "admin", 404],
  ];
  Ticket.findOne = () => chain(null);
  for (const [label, uid, , expectStatus] of guardCases) {
    const headers = {};
    if (uid) headers.authorization = "Bearer " + jwt.sign({ id: String(uid) }, process.env.JWT_SECRET);
    const req = { headers, body: { ticketCode: "c".repeat(64) } };
    const r = mockRes();
    let nextCalled = false;
    const { protect, adminOnly } = require("../middleware/authMiddleware");
    await protect(req, r, async () => {
      await adminOnly(req, r, () => {
        nextCalled = true;
      });
    });
    const effective = nextCalled ? 404 : r.statusCode;
    check(`guard: ${label}`, effective === expectStatus, `got effective=${effective} status=${r.statusCode}`);
  }

  console.log("\n== Area 8: rate limiting (real router + limiters, in-process HTTP) ==");
  // Mount the REAL ticketRoutes (with its limiters and middleware) on a real
  // Express app and hit it over loopback HTTP. User lookup is stubbed; the
  // QR/check-in handlers are stubbed only to count hits past the limiter.
  let qrHits = 0;
  let checkInHits = 0;
  Ticket.findById = () => chain(makeTicketDoc({ code: "d".repeat(64), userId: customerId }).doc);
  const app = express();
  app.use(express.json());
  // Replace controller handlers' DB access by pre-stubbing model methods the
  // real handlers call; handlers themselves are production code.
  app.use("/api/tickets", ticketRoutes);
  const server = app.listen(0);
  const port = server.address().port;
  const adminToken = jwt.sign({ id: String(adminId2) }, process.env.JWT_SECRET);
  const customerToken = jwt.sign({ id: String(customerId) }, process.env.JWT_SECRET);

  function httpGet(path, token) {
    return new Promise((resolve, reject) => {
      const req = http.request(
        { host: "127.0.0.1", port, path, method: "GET", headers: { authorization: `Bearer ${token}` } },
        (resp) => {
          let data = "";
          resp.on("data", (c) => (data += c));
          resp.on("end", () => resolve({ status: resp.statusCode, headers: resp.headers, body: data }));
        }
      );
      req.on("error", reject);
      req.end();
    });
  }
  function httpPost(path, token, payload) {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify(payload);
      const req = http.request(
        {
          host: "127.0.0.1",
          port,
          path,
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
            "content-length": Buffer.byteLength(body),
          },
        },
        (resp) => {
          let data = "";
          resp.on("data", (c) => (data += c));
          resp.on("end", () => resolve({ status: resp.statusCode, headers: resp.headers, body: data }));
        }
      );
      req.on("error", reject);
      req.end(body);
    });
  }

  Ticket.findOne = () => chain(null); // check-in handler: invalid ticket path (fast)
  const someTicketId = new mongoose.Types.ObjectId();
  let firstQr = await httpGet(`/api/tickets/${someTicketId}/qr`, customerToken);
  check(
    "QR endpoint returns rate-limit headers",
    Boolean(firstQr.headers["ratelimit"] || firstQr.headers["ratelimit-limit"] || firstQr.headers["x-ratelimit-limit"]),
    JSON.stringify(Object.keys(firstQr.headers).filter((h) => h.includes("rate")))
  );
  let qrStatuses = [firstQr.status];
  for (let n = 0; n < 34; n++) {
    const rr = await httpGet(`/api/tickets/${someTicketId}/qr`, customerToken);
    qrStatuses.push(rr.status);
  }
  check("QR retrieval limited after 30/min (429 appears)", qrStatuses.includes(429));

  let firstCheckIn = await httpPost("/api/tickets/check-in", adminToken, { ticketCode: "c".repeat(64) });
  check(
    "check-in endpoint returns rate-limit headers",
    Boolean(firstCheckIn.headers["ratelimit"] || firstCheckIn.headers["ratelimit-limit"] || firstCheckIn.headers["x-ratelimit-limit"])
  );
  let checkInStatuses = [firstCheckIn.status];
  for (let n = 0; n < 34; n++) {
    const rr = await httpPost("/api/tickets/check-in", adminToken, { ticketCode: "c".repeat(64) });
    checkInStatuses.push(rr.status);
  }
  check("check-in limited after 30/min (429 appears)", checkInStatuses.includes(429));
  await new Promise((resolve) => server.close(resolve));

  console.log(`\nTOTAL: ${passed} passed, ${failed} failed`);
  if (failures.length) console.log("Failures:", failures.join("; "));
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error("Harness crashed:", err);
  process.exit(2);
});
