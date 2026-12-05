(() => {
  "use strict";

  // When index.html is opened straight from a folder (file://), talk to the Spring Boot server on localhost:8080.
  const FROM_FILE = location.protocol === "file:";
  const API = (FROM_FILE ? "http://localhost:8080" : "") + "/api/v1/theatre-bookings";
  const $ = (id) => document.getElementById(id);
  const NAME_RE = /^[A-Za-z]+( [A-Za-z]+)*$/;   // letters only (single spaces allowed between words)
  const TIME_RE = /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$/i;
  const REPORTS = {
    date:     { path: "/reports/date",     param: "showDate",     label: "Show date" },
    movie:    { path: "/reports/movie",    param: "movieName",    label: "Movie" },
    customer: { path: "/reports/customer", param: "customerName", label: "Customer" },
  };

  let unitPrice = 150;          // default ticket price (loaded from the server)
  let bookings = [];            // all bookings (used for statistics)
  let view = { type: "all" };   // all | report | id
  let editingId = null;
  let pendingDeleteId = null;
  let highlightId = null;
  let bookingModal, deleteModal;

  // ------------------------------------------------------------ helpers
  const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const prettyDate = (iso) => {
    const [y, m, d] = String(iso).split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };
  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function toast(message, isError = false) {
    const el = document.createElement("div");
    el.className = "toast align-items-center border-0 " + (isError ? "text-bg-danger" : "text-bg-dark");
    el.setAttribute("role", "alert");
    el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
    $("toast-area").appendChild(el);
    el.addEventListener("hidden.bs.toast", () => el.remove());
    new bootstrap.Toast(el, { delay: 3200 }).show();
  }

  // fetch wrapper: JSON in, JSON out, 204 handled safely, readable errors
  async function api(path = "", options = {}) {
    let res;
    try {
      res = await fetch(API + path, { headers: { "Content-Type": "application/json" }, ...options });
    } catch (e) {
      throw new Error("Cannot reach the server. Is the Spring Boot application running?");
    }
    if (res.status === 204) return null;
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (!res.ok) throw new Error((data && data.message) || "Request failed (" + res.status + ")");
    return data;
  }

  // ------------------------------------------------------------ statistics (animated count-up)
  function setNum(el, to, fmt) {
    const from = parseFloat(el.dataset.v || "0");
    el.dataset.v = to;
    if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 650;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderStats() {
    setNum($("stat-count"), bookings.length, String);
    setNum($("stat-seats"), bookings.reduce((s, b) => s + b.seatsBooked, 0), String);
    setNum($("stat-revenue"), Math.round(bookings.reduce((s, b) => s + Number(b.totalAmount), 0)), (n) => "₹" + n.toLocaleString("en-IN"));
    $("stat-price").textContent = "₹" + unitPrice;
  }

  // ------------------------------------------------------------ table
  const ICON_EDIT = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325"/></svg>';
  const ICON_DEL = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z"/><path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z"/></svg>';

  function rowHtml(b, i) {
    return `<tr class="row-in${b.bookingId === highlightId ? " fresh" : ""}" data-ticket="${b.bookingId}" style="--i:${i}">
      <td class="id-cell">#${b.bookingId}</td>
      <td>${esc(b.customerName)}</td>
      <td class="movie-cell">${esc(b.movieName)}</td>
      <td class="text-nowrap">${prettyDate(b.showDate)}</td>
      <td><span class="badge time-badge">${esc(b.showTime)}</span></td>
      <td class="text-end">${b.seatsBooked}</td>
      <td class="text-end total-cell">${money(b.totalAmount)}</td>
      <td class="text-end text-nowrap">
        <button type="button" class="btn btn-outline-primary act-btn" data-edit="${b.bookingId}" title="Edit booking">${ICON_EDIT}Edit</button>
        <button type="button" class="btn btn-outline-danger act-btn" data-delete="${b.bookingId}" title="Cancel booking">${ICON_DEL}Cancel</button>
      </td>
    </tr>`;
  }

  function renderTable(list) {
    const body = $("bookings-body");
    if (!list.length) {
      const msg = view.type === "all"
        ? ["No bookings yet", "Press “New booking” to sell the first ticket."]
        : ["Nothing found", "Try another spelling or a different date."];
      body.innerHTML = `<tr><td colspan="8" class="empty-cell"><div class="empty-title">${msg[0]}</div>${msg[1]}</td></tr>`;
    } else {
      body.innerHTML = [...list].sort((a, b) => b.bookingId - a.bookingId).map(rowHtml).join("");
    }
    $("table-count").textContent = list.length + (list.length === 1 ? " booking" : " bookings");
  }

  // sets title + banner for the current view and draws the table
  function applyView(list) {
    const banner = $("report-banner");
    if (view.type === "report") {
      const cfg = REPORTS[view.kind];
      const seats = list.reduce((s, b) => s + b.seatsBooked, 0);
      const rev = list.reduce((s, b) => s + Number(b.totalAmount), 0);
      const shown = view.kind === "date" ? prettyDate(view.value) : esc(view.value);
      $("table-title").textContent = "Report results";
      $("report-text").innerHTML = `${cfg.label}: <b>${shown}</b> &nbsp;·&nbsp; <b>${list.length}</b> booking${list.length === 1 ? "" : "s"}, <b>${seats}</b> seats, <b>${money(rev)}</b> in sales`;
      banner.hidden = false;
    } else if (view.type === "id") {
      $("table-title").textContent = "Booking #" + view.id;
      $("report-text").innerHTML = `Showing the booking with ID <b>${view.id}</b>`;
      banner.hidden = false;
    } else {
      $("table-title").textContent = "All bookings";
      banner.hidden = true;
    }
    renderTable(list);
  }

  // reloads everything and re-applies the current report / search
  async function refresh() {
    try {
      bookings = await api();
      renderStats();
      let list = bookings;
      if (view.type === "report") {
        const cfg = REPORTS[view.kind];
        list = await api(cfg.path + "?" + new URLSearchParams({ [cfg.param]: view.value }));
      } else if (view.type === "id") {
        try { list = [await api("/" + view.id)]; } catch (e) { view = { type: "all" }; list = bookings; }
      }
      applyView(list);
    } catch (e) {
      $("bookings-body").innerHTML = `<tr><td colspan="8" class="empty-cell"><div class="empty-title">Could not load bookings</div>${esc(e.message)}</td></tr>`;
      toast(e.message, true);
    }
    highlightId = null;
  }

  async function loadPrice() {
    try { unitPrice = Number((await api("/unit-price")).unitPrice); } catch (e) { /* keep default */ }
    renderStats();
  }

  // ------------------------------------------------------------ reports + find
  async function runReport(kind, inputId, e) {
    e.preventDefault();
    const value = $(inputId).value.trim();
    if (!value) {
      $(inputId).classList.add("is-invalid");
      return toast("Enter a value to search for", true);
    }
    $(inputId).classList.remove("is-invalid");
    ["rep-date", "rep-movie", "rep-customer"].filter((x) => x !== inputId).forEach((x) => { $(x).value = x === "rep-date" ? "" : ""; });
    view = { type: "report", kind, value };
    await refresh();
  }

  async function clearReport() {
    ["rep-date", "rep-movie", "rep-customer", "find-id"].forEach((x) => { $(x).value = ""; $(x).classList.remove("is-invalid"); });
    view = { type: "all" };
    await refresh();
  }

  async function findById(e) {
    e.preventDefault();
    const id = parseInt($("find-id").value, 10);
    if (!(id > 0)) return toast("Enter a booking ID", true);
    try {
      const b = await api("/" + id);
      view = { type: "id", id };
      applyView([b]);
    } catch (err) {
      toast(err.message, true);
    }
  }

  // ------------------------------------------------------------ add / edit modal
  const FIELDS = ["customerName", "movieName", "showDate", "showTime", "seatsBooked", "unitPrice"];

  function clearErrors() {
    FIELDS.forEach((f) => $(f).classList.remove("is-invalid"));
    $("modal-error").hidden = true;
  }

  function updateLiveTotal() {
    const seats = parseInt($("seatsBooked").value, 10);
    const price = parseFloat($("unitPrice").value);
    $("live-total").textContent = money(seats > 0 && price > 0 ? seats * price : 0);
  }

  function syncChips() {
    const v = $("showTime").value.trim().toUpperCase();
    document.querySelectorAll("#time-chips .chip").forEach((c) => c.classList.toggle("is-on", c.dataset.time === v));
  }

  // selects a value in a dropdown; adds the option first if it is not in the list (needed when editing old bookings)
  function setSelect(id, value) {
    const sel = $(id), v = String(value);
    if (!sel.options) { sel.value = value; return; }   // field is still a plain <input> (old index.html): just set the value
    let opt = [...sel.options].find((o) => o.value === v || (id === "unitPrice" && Number(o.value) === Number(v)));
    if (!opt) { opt = new Option(id === "unitPrice" ? "₹" + v : v, v); sel.add(opt); }
    sel.value = opt.value;
  }

  function openAdd() {
    editingId = null;
    clearErrors();
    $("booking-form").reset();
    $("seatsBooked").value = 2;
    setSelect("unitPrice", unitPrice);
    $("showDate").value = todayIso();
    $("modal-title").textContent = "New booking";
    $("save-btn").textContent = "Book tickets";
    updateLiveTotal();
    syncChips();
    bookingModal.show();
  }

  function openEdit(b) {
    editingId = b.bookingId;
    clearErrors();
    $("customerName").value = b.customerName;
    setSelect("movieName", b.movieName);
    $("showDate").value = b.showDate;
    $("showTime").value = b.showTime;
    $("seatsBooked").value = b.seatsBooked;
    setSelect("unitPrice", b.unitPrice != null ? b.unitPrice : (b.totalAmount / b.seatsBooked));
    $("modal-title").textContent = "Edit booking #" + b.bookingId;
    $("save-btn").textContent = "Save changes";
    updateLiveTotal();
    syncChips();
    bookingModal.show();
  }

  async function startEdit(id) {
    const local = bookings.find((x) => x.bookingId === id);
    if (local) return openEdit(local);
    try { openEdit(await api("/" + id)); } catch (err) { toast(err.message, true); }
  }

  function validateForm() {
    let ok = true;
    const bad = (id, msg) => { $(id).classList.add("is-invalid"); $("err-" + id).textContent = msg; ok = false; };
    const seats = parseInt($("seatsBooked").value, 10);
    const price = parseFloat($("unitPrice").value);

    if (!NAME_RE.test($("customerName").value.trim())) bad("customerName", "Use only letters (A-Z, a-z) for the customer name.");
    if (!$("movieName").value) bad("movieName", "Please select a movie.");
    if (!$("showDate").value) bad("showDate", "Please choose a show date.");
    if (!TIME_RE.test($("showTime").value.trim())) bad("showTime", "Use the format 07:30 PM.");
    if (!(seats > 0)) bad("seatsBooked", "Seats must be at least 1.");
    if (!(price > 0)) bad("unitPrice", "Please select the ticket price.");
    return ok;
  }

  async function saveBooking(e) {
    e.preventDefault();
    clearErrors();
    if (!validateForm()) return;

    const dto = {
      customerName: $("customerName").value.trim(),
      movieName: $("movieName").value.trim(),
      showDate: $("showDate").value,
      showTime: $("showTime").value.trim(),
      seatsBooked: parseInt($("seatsBooked").value, 10),
      unitPrice: parseFloat($("unitPrice").value),
    };

    const btn = $("save-btn");
    btn.disabled = true;
    try {
      let saved;
      if (editingId === null) {
        saved = await api("", { method: "POST", body: JSON.stringify(dto) });
        toast(`Booked ${saved.seatsBooked} seat${saved.seatsBooked === 1 ? "" : "s"} for ${saved.movieName}`);
      } else {
        saved = await api("/" + editingId, { method: "PUT", body: JSON.stringify(dto) });
        toast(`Booking #${saved.bookingId} updated`);
      }
      highlightId = saved.bookingId;
      bookingModal.hide();
      await refresh();
    } catch (err) {
      $("modal-error").textContent = err.message;
      $("modal-error").hidden = false;
    } finally {
      btn.disabled = false;
    }
  }

  // ------------------------------------------------------------ cancel (delete) with confirmation
  function askDelete(id) {
    const b = bookings.find((x) => x.bookingId === id);
    pendingDeleteId = id;
    $("delete-text").textContent = b
      ? `Booking #${id} for ${b.movieName} (${b.customerName}) will be removed for good.`
      : `Booking #${id} will be removed for good.`;
    deleteModal.show();
  }

  async function confirmDelete() {
    const id = pendingDeleteId;
    if (id === null) return;
    pendingDeleteId = null;
    deleteModal.hide();
    try {
      document.querySelectorAll('tr[data-ticket="' + id + '"]').forEach((t) => t.classList.add("leaving"));
      await Promise.all([api("/" + id, { method: "DELETE" }), new Promise((r) => setTimeout(r, 330))]);
      toast(`Booking #${id} cancelled`);
      await refresh();
    } catch (err) {
      toast(err.message, true);
      refresh();
    }
  }

  // ------------------------------------------------------------ API playground (POST / GET / PUT / DELETE)
  const STATUS_TEXT = { 200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 404: "Not Found", 500: "Server Error" };
  const METHOD_CLASS = { GET: "m-get", POST: "m-post", PUT: "m-put", DELETE: "m-del" };
  const OPS = {
    add:         { method: "POST",   path: "",                  title: "BookingAdd",     body: true },
    list:        { method: "GET",    path: "",                  title: "BookingDisplay" },
    byId:        { method: "GET",    path: "/{id}",             title: "BookingGetById", id: true },
    update:      { method: "PUT",    path: "/{id}",             title: "BookingUpdate",  id: true, body: true },
    cancel:      { method: "DELETE", path: "/{id}",             title: "BookingCancel",  id: true },
    repDate:     { method: "GET",    path: "/reports/date",     title: "Rep: Date",      query: { name: "showDate", type: "date", ph: "" } },
    repMovie:    { method: "GET",    path: "/reports/movie",    title: "Rep: Movie",     query: { name: "movieName", type: "text", ph: "Kantara Chapter 1" } },
    repCustomer: { method: "GET",    path: "/reports/customer", title: "Rep: Customer",  query: { name: "customerName", type: "text", ph: "Ananya Rao" } },
  };
  let currentOp = "list";

  const sampleJson = () => JSON.stringify({
    customerName: "Ananya Rao", movieName: "Kantara Chapter 1", showDate: todayIso(), showTime: "07:30 PM", seatsBooked: 2, unitPrice: unitPrice,
  }, null, 2);

  function selectOp(key) {
    currentOp = key;
    const op = OPS[key];
    document.querySelectorAll("#api-table tbody tr").forEach((tr) => tr.classList.toggle("is-selected", tr.dataset.op === key));
    $("try-method").textContent = op.method;
    $("try-method").className = "method " + METHOD_CLASS[op.method];
    $("try-title").textContent = op.title;
    $("try-path").textContent = API + op.path + (op.query ? "?" + op.query.name + "=…" : "");

    const lastId = bookings.length ? Math.max(...bookings.map((b) => b.bookingId)) : "";
    let html = "";
    if (op.id) html += `<div class="mt-3"><label class="form-label" for="try-id">Booking ID (path)</label><input id="try-id" type="number" min="1" class="form-control" value="${lastId}" placeholder="e.g. 1"></div>`;
    if (op.query) html += `<div class="mt-3"><label class="form-label" for="try-q">${op.query.name} (query)</label><input id="try-q" type="${op.query.type}" class="form-control" value="${op.query.type === "date" ? todayIso() : ""}" placeholder="${op.query.ph}"></div>`;
    if (op.body) html += `<div class="mt-3"><label class="form-label" for="try-json">Request body (JSON)</label><textarea id="try-json" rows="9" class="form-control" spellcheck="false">${esc(sampleJson())}</textarea></div>`;
    if (!html) html = '<p class="text-secondary mt-3 mb-0">This request needs no input. Press send.</p>';
    $("try-fields").innerHTML = html;
    $("try-result").hidden = true;

    const panel = $("try-panel");
    panel.classList.remove("flash");
    void panel.offsetWidth;
    panel.classList.add("flash");
  }

  function showTry(d, msg) {
    const box = $("try-result");
    box.hidden = false;
    box.classList.remove("show");
    void box.offsetWidth;
    box.classList.add("show");
    const code = $("try-code");
    if (!d) {
      code.textContent = "Not sent";
      code.className = "badge rounded-pill code-err";
      $("try-time").textContent = "";
      $("try-req").textContent = "";
      $("try-body").textContent = msg;
      return;
    }
    code.textContent = d.status + " " + (STATUS_TEXT[d.status] || "");
    code.className = "badge rounded-pill " + (d.status < 400 ? "code-ok" : "code-err");
    $("try-time").textContent = d.ms + " ms";
    $("try-req").textContent = d.url;
    $("try-body").textContent = d.body;
  }

  async function sendTry() {
    const op = OPS[currentOp];
    let path = op.path;
    const init = { method: op.method, headers: { "Content-Type": "application/json" } };

    if (op.id) {
      const id = parseInt($("try-id").value, 10);
      if (!(id > 0)) return showTry(null, "Enter a booking ID first.");
      path = path.replace("{id}", id);
    }
    if (op.query) {
      const v = $("try-q").value.trim();
      if (!v) return showTry(null, "Enter a value for " + op.query.name + " first.");
      path += "?" + new URLSearchParams({ [op.query.name]: v });
    }
    if (op.body) {
      const txt = $("try-json").value;
      try { JSON.parse(txt); } catch (e) { return showTry(null, "The JSON body is not valid: " + e.message); }
      init.body = txt;
    }

    const btn = $("try-send");
    btn.disabled = true;
    btn.textContent = "Sending…";
    const t0 = performance.now();
    try {
      const res = await fetch(API + path, init);
      const ms = Math.round(performance.now() - t0);
      let text = "";
      try { text = await res.text(); } catch (e) { /* empty */ }
      let pretty = text;
      try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch (e) { /* not json */ }
      showTry({ status: res.status, ms, url: op.method + " " + API + path, body: pretty || "(empty body)" });

      if (res.ok && op.method !== "GET") {
        try { const out = JSON.parse(text); if (out && out.bookingId) highlightId = out.bookingId; } catch (e) { /* no body */ }
        await refresh();
      }
    } catch (e) {
      showTry(null, "Cannot reach the server. Is the Spring Boot application running?");
    } finally {
      btn.disabled = false;
      btn.textContent = "Send request";
    }
  }

  // ------------------------------------------------------------ init
  function init() {
    bookingModal = new bootstrap.Modal($("booking-modal"));
    deleteModal = new bootstrap.Modal($("delete-modal"));

    // move focus out of a modal before it is hidden (avoids the aria-hidden browser warning)
    ["booking-modal", "delete-modal"].forEach((id) =>
      $(id).addEventListener("hide.bs.modal", () => {
        if (document.activeElement && $(id).contains(document.activeElement)) document.activeElement.blur();
      }));

    if (FROM_FILE) $("file-warning").hidden = false;

    $("brand-link").addEventListener("click", (e) => { e.preventDefault(); bootstrap.Tab.getOrCreateInstance($("tab-office")).show(); });

    // bookings table buttons
    $("btn-add").addEventListener("click", openAdd);
    $("bookings-body").addEventListener("click", (e) => {
      const ed = e.target.closest("[data-edit]");
      const de = e.target.closest("[data-delete]");
      if (ed) startEdit(Number(ed.dataset.edit));
      else if (de) askDelete(Number(de.dataset.delete));
    });
    $("delete-confirm").addEventListener("click", confirmDelete);

    // modal form
    $("booking-form").addEventListener("submit", saveBooking);
    $("booking-modal").addEventListener("shown.bs.modal", () => $("customerName").focus());
    $("seatsBooked").addEventListener("input", updateLiveTotal);
    $("unitPrice").addEventListener("change", updateLiveTotal);   // dropdown

    // ---- Customer name: only small and capital letters are accepted (blocked while typing AND on paste) ----
    const nameBox = $("customerName");
    nameBox.addEventListener("keypress", (e) => {
      if (e.ctrlKey || e.metaKey || e.key.length !== 1) return;     // ignore Enter, Backspace, shortcuts
      if (!/[A-Za-z ]/.test(e.key)) e.preventDefault();             // digits / symbols never appear
    });
    nameBox.addEventListener("input", () => {                       // also cleans pasted or auto-filled text
      const pos = nameBox.selectionStart;
      const clean = nameBox.value.replace(/[^A-Za-z ]/g, "").replace(/ {2,}/g, " ").replace(/^ /, "");
      if (clean !== nameBox.value) {
        const at = Math.max(0, pos - (nameBox.value.length - clean.length));
        nameBox.value = clean;
        nameBox.setSelectionRange(at, at);
      }
    });
    $("seat-minus").addEventListener("click", () => {
      $("seatsBooked").value = Math.max(1, (parseInt($("seatsBooked").value, 10) || 1) - 1);
      $("seatsBooked").classList.remove("is-invalid");
      updateLiveTotal();
    });
    $("seat-plus").addEventListener("click", () => {
      $("seatsBooked").value = (parseInt($("seatsBooked").value, 10) || 0) + 1;
      $("seatsBooked").classList.remove("is-invalid");
      updateLiveTotal();
    });
    $("showTime").addEventListener("input", syncChips);
    $("time-chips").addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      $("showTime").value = c.dataset.time;
      $("showTime").classList.remove("is-invalid");
      syncChips();
    });
    FIELDS.forEach((f) => ["input", "change"].forEach((ev) => $(f).addEventListener(ev, () => $(f).classList.remove("is-invalid"))));

    // reports + find
    $("rep-date-form").addEventListener("submit", (e) => runReport("date", "rep-date", e));
    $("rep-movie-form").addEventListener("submit", (e) => runReport("movie", "rep-movie", e));
    $("rep-customer-form").addEventListener("submit", (e) => runReport("customer", "rep-customer", e));
    $("rep-clear").addEventListener("click", clearReport);
    $("banner-clear").addEventListener("click", clearReport);
    $("find-form").addEventListener("submit", findById);

    // API playground
    $("api-table").querySelector("tbody").addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (!tr || !tr.dataset.op) return;
      selectOp(tr.dataset.op);
      $("try-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    $("try-send").addEventListener("click", sendTry);
    selectOp("list");

    loadPrice();
    refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
