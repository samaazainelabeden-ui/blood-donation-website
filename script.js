/* Blood Donation App – shared logic. Vanilla JS, state kept in localStorage. */
(function () {
  "use strict";

  /* ---------- Sample data (frontend demo, no backend) ---------- */
  const USER = { name: "Mahmoud Ahmed", greetingName: "Mr. Mahmoud", type: "O-", area: "Dokki, Giza", lastDonation: "June 12, 2026" };

  const LOCATIONS = [
    { id: "qasr", name: "Qasr Al Ainy Hospital", area: "Dokki", km: 2.3 },
    { id: "helal", name: "Al Helal Hospital", area: "Agouza", km: 4.1 },
    { id: "bank", name: "Regional Blood Bank", area: "Downtown", km: 6 }
  ];

  const NEARBY = [
    { id: "n1", hospital: "Qasr Al Ainy Hospital", km: 2.3, type: "O-", urgency: "urgent", bags: 1 },
    { id: "n2", hospital: "Al Helal Hospital", km: 4.1, type: "B+", urgency: "today", bags: 2 }
  ];

  const URGENCY = {
    urgent: { label: "Very urgent", short: "Urgent", desc: "Blood needed within hours", cls: "urgent" },
    today: { label: "Within a day", short: "Today", desc: "Blood needed today or early tomorrow", cls: "today" },
    planned: { label: "Scheduled", short: "Planned", desc: "Surgery or treatment in the coming days", cls: "planned" }
  };

  const TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const KEY = "bloodAppState";

  /* ---------- State ---------- */
  const defaults = { ready: true, font: "large", draft: { type: null, urgency: "urgent", bags: 1, location: "qasr", phone: "01012345678" }, requests: [], responded: {} };

  function load() {
    try { return Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return JSON.parse(JSON.stringify(defaults)); }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ } }
  let state = load();

  /* ---------- Helpers ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const loc = id => LOCATIONS.find(l => l.id === id) || LOCATIONS[0];
  const bagsText = n => n + (n === 1 ? " bag" : " bags");

  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2600);
  }

  function currentRequest() {
    const id = new URLSearchParams(location.search).get("id");
    return state.requests.find(r => r.id === id) || state.requests[state.requests.length - 1] || null;
  }

  /* ---------- Shared chrome ---------- */
  function buildChrome() {
    document.documentElement.dataset.font = state.font;
    const page = document.body.dataset.page;
    const top = document.createElement("nav");
    top.className = "topbar"; top.setAttribute("aria-label", "Main");
    [["index.html", "Home", "home"], ["request.html", "Request Blood", "request"], ["alerts.html", "Donor Alert", "alerts"]].forEach(([href, label, key]) => {
      const a = document.createElement("a");
      a.className = "pill" + (page === key ? " active" : ""); a.href = href; a.textContent = label;
      if (page === key) a.setAttribute("aria-current", "page");
      top.appendChild(a);
    });
    document.body.prepend(top);

    const tabs = $("#tabbar");
    if (tabs) {
      const active = document.body.dataset.tab;
      tabs.className = "tabbar"; tabs.setAttribute("aria-label", "App sections");
      tabs.innerHTML = [["index.html", "🏠", "Home", "home"], ["requests.html", "📋", "My Requests", "requests"], ["account.html", "👤", "My Account", "account"]]
        .map(([h, i, l, k]) => `<a class="tab${active === k ? " active" : ""}" href="${h}"${active === k ? ' aria-current="page"' : ""}><span class="i" aria-hidden="true">${i}</span>${l}</a>`).join("");
    }
  }

  /* ---------- Page: Home ---------- */
  function initHome() {
    $("#greeting").textContent = "Hello, " + USER.greetingName;
    $("#readyLine").textContent = state.ready
      ? `Your blood type is ${USER.type} and you're ready to donate`
      : `Your blood type is ${USER.type} and donor alerts are off`;
    const list = $("#nearby");
    list.innerHTML = NEARBY.map(n => `
      <a class="card link" href="alerts.html?id=${n.id}">
        <span class="badge">${n.type}</span>
        <span class="info"><div class="title">${n.hospital}</div><div class="meta">${n.km} km · Needs ${bagsText(n.bags)}</div></span>
        <span class="tag ${URGENCY[n.urgency].cls}">${URGENCY[n.urgency].short}</span>
      </a>`).join("");
  }

  /* ---------- Page: Request wizard ---------- */
  function initRequest() {
    const d = state.draft;
    const steps = $$("[data-step]");
    let step = 1;
    const unknownHelp = $("#unknownHelp");

    function show(n) {
      step = n;
      steps.forEach(s => s.classList.toggle("hidden", +s.dataset.step !== n));
      $$(".progress span").forEach((b, i) => b.classList.toggle("on", i < n));
      if (n === 3) renderReview();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    /* Step 1 */
    function renderTypes() {
      $("#typeGrid").innerHTML = TYPES.map(t => `<button type="button" class="type-btn${d.type === t ? " sel" : ""}" data-type="${t}" aria-pressed="${d.type === t}">${t}</button>`).join("");
      $("#unknownBtn").classList.toggle("sel", d.type === "?");
      unknownHelp.classList.toggle("hidden", d.type !== "?");
      $("#next1").disabled = !d.type;
      $("#typeError").textContent = "";
    }
    $("#typeGrid").addEventListener("click", e => {
      const b = e.target.closest("[data-type]"); if (!b) return;
      d.type = b.dataset.type; save(state); renderTypes();
    });
    $("#unknownBtn").addEventListener("click", () => { d.type = "?"; save(state); renderTypes(); });
    $("#next1").addEventListener("click", () => { if (!d.type) { $("#typeError").textContent = "Please choose a blood type to continue."; return; } show(2); });

    /* Step 2 */
    $("#urgencyList").innerHTML = Object.entries(URGENCY).map(([k, u]) => `
      <button type="button" class="option" data-urg="${k}" role="radio"><span><div class="t">${u.label}</div><div class="d">${u.desc}</div></span><span class="radio"></span></button>`).join("");
    $("#locList").innerHTML = LOCATIONS.map(l => `
      <button type="button" class="option" data-loc="${l.id}" role="radio"><span><div class="t">${l.name}</div><div class="d">${l.area}, ${l.km} km</div></span><span class="radio"></span></button>`).join("");

    function renderStep2() {
      $$("[data-urg]").forEach(b => { const on = b.dataset.urg === d.urgency; b.classList.toggle("sel", on); b.setAttribute("aria-checked", on); });
      $$("[data-loc]").forEach(b => { const on = b.dataset.loc === d.location; b.classList.toggle("sel", on); b.setAttribute("aria-checked", on); });
      $("#bags").textContent = d.bags;
      $("#minus").disabled = d.bags <= 1; $("#plus").disabled = d.bags >= 10;
    }
    $("#urgencyList").addEventListener("click", e => { const b = e.target.closest("[data-urg]"); if (b) { d.urgency = b.dataset.urg; save(state); renderStep2(); } });
    $("#locList").addEventListener("click", e => { const b = e.target.closest("[data-loc]"); if (b) { d.location = b.dataset.loc; save(state); renderStep2(); } });
    $("#minus").addEventListener("click", () => { if (d.bags > 1) { d.bags--; save(state); renderStep2(); } });
    $("#plus").addEventListener("click", () => { if (d.bags < 10) { d.bags++; save(state); renderStep2(); } });
    $("#next2").addEventListener("click", () => show(3));
    $("#back2").addEventListener("click", () => show(1));

    /* Step 3 */
    const phone = $("#phone");
    const phoneOk = v => /^01[0125]\d{8}$/.test(v.replace(/\s|-/g, ""));
    function renderReview() {
      const l = loc(d.location), u = URGENCY[d.urgency];
      $("#rvType").textContent = d.type === "?" ? "?" : d.type;
      $("#rvCases").textContent = bagsText(d.bags).replace("bag", "case").replace("cases", "cases");
      $("#rvUrg").textContent = u.label; $("#rvUrg").className = "tag " + u.cls;
      $("#rvLoc").textContent = l.name; $("#rvArea").textContent = `${l.area}, ${l.km} km`;
      $("#rvTypeNote").classList.toggle("hidden", d.type !== "?");
      phone.value = d.phone;
    }
    phone.addEventListener("input", () => { phone.classList.remove("invalid"); $("#phoneError").textContent = ""; });
    $("#back3").addEventListener("click", () => show(2));
    $("#send").addEventListener("click", () => {
      const v = phone.value.trim();
      if (!phoneOk(v)) {
        phone.classList.add("invalid");
        $("#phoneError").textContent = "Enter a valid Egyptian mobile number (11 digits, e.g. 01012345678).";
        phone.focus(); return;
      }
      d.phone = v.replace(/\s|-/g, "");
      const req = { id: "r" + Date.now(), type: d.type, urgency: d.urgency, bags: d.bags, location: d.location, phone: d.phone, status: "open", created: new Date().toISOString() };
      state.requests.push(req);
      state.draft = Object.assign({}, defaults.draft);
      save(state);
      location.href = "status.html?id=" + req.id;
    });

    renderTypes(); renderStep2(); show(1);
  }

  /* ---------- Page: Request status ---------- */
  function initStatus() {
    const r = currentRequest();
    if (!r) { location.replace("request.html"); return; }
    if (r.status === "closed") { location.replace("closed.html?id=" + r.id); return; }
    $("#stType").textContent = r.type === "?" ? "?" : r.type;
    $("#stHospital").textContent = loc(r.location).name;
    $("#stNotified").textContent = 14; $("#stAgreed").textContent = 2; $("#stOnWay").textContent = 1;
    $("#received").addEventListener("click", () => {
      r.status = "closed"; save(state); location.href = "closed.html?id=" + r.id;
    });
  }

  /* ---------- Page: Closed ---------- */
  function initClosed() { /* static confirmation; navigation handled by links */ }

  /* ---------- Page: My Requests ---------- */
  function initRequests() {
    const list = $("#reqList");
    if (!state.requests.length) {
      list.innerHTML = `<div class="empty"><div class="big-emoji" aria-hidden="true">📋</div><div><b>No requests yet</b><p>Requests you send will appear here so you can follow them.</p></div><a class="btn btn-primary" href="request.html">I Need Blood</a></div>`;
      return;
    }
    list.innerHTML = state.requests.slice().reverse().map(r => {
      const closed = r.status === "closed", u = URGENCY[r.urgency];
      const date = new Date(r.created).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      return `<a class="card link" href="${closed ? "closed.html" : "status.html"}?id=${r.id}">
        <span class="badge">${r.type}</span>
        <span class="info"><div class="title">${loc(r.location).name}</div><div class="meta">${bagsText(r.bags)} · ${date}</div></span>
        <span class="tag ${closed ? "done" : u.cls}">${closed ? "Closed" : u.short}</span></a>`;
    }).join("");
  }

  /* ---------- Page: Account ---------- */
  function initAccount() {
    $("#acName").textContent = USER.name; $("#acArea").textContent = USER.area; $("#acType").textContent = USER.type;
    $("#acLast").textContent = `${USER.lastDonation} · Ready again`;
    const sw = $("#readySwitch"); sw.checked = state.ready;
    const note = $("#readyNote");
    const upd = () => { note.textContent = sw.checked ? "You'll receive alerts" : "Alerts are paused"; };
    upd();
    sw.addEventListener("change", () => { state.ready = sw.checked; save(state); upd(); toast(sw.checked ? "You're ready to donate" : "Donor alerts turned off"); });

    const names = { normal: "Normal", large: "Large", xl: "Extra large" };
    const order = ["normal", "large", "xl"];
    const fs = $("#fontBtn");
    const showFont = () => { $("#fontVal").textContent = names[state.font] + " (current)"; };
    showFont();
    fs.addEventListener("click", () => {
      state.font = order[(order.indexOf(state.font) + 1) % order.length];
      document.documentElement.dataset.font = state.font; save(state); showFont();
    });
  }

  /* ---------- Page: Donor Alert ---------- */
  function initAlerts() {
    const list = $("#alertList");
    const focusId = new URLSearchParams(location.search).get("id");
    function render() {
      list.innerHTML = NEARBY.map(n => {
        const st = state.responded[n.id];
        const compatible = true;
        return `<div class="card" id="${n.id}" style="${focusId === n.id ? "border-color:var(--accent)" : ""}; flex-wrap:wrap">
          <span class="badge">${n.type}</span>
          <span class="info"><div class="title">${n.hospital}</div><div class="meta">${n.km} km · Needs ${bagsText(n.bags)}</div></span>
          <span class="tag ${URGENCY[n.urgency].cls}">${URGENCY[n.urgency].short}</span>
          <div style="width:100%;display:flex;gap:10px;margin-top:6px">
            ${st === "yes" ? `<span class="tag done" style="padding:12px 16px;font-size:.95rem">✔ You agreed to donate – thank you!</span><button class="btn btn-ghost btn-sm" data-act="undo" data-id="${n.id}">Cancel</button>`
              : st === "no" ? `<span class="tag" style="background:#222c42;color:var(--muted);padding:12px 16px;font-size:.95rem">Declined</span><button class="btn btn-ghost btn-sm" data-act="undo" data-id="${n.id}">Undo</button>`
              : `<button class="btn btn-primary btn-sm" data-act="yes" data-id="${n.id}" style="flex:1">I can donate</button><button class="btn btn-ghost btn-sm" data-act="no" data-id="${n.id}" style="flex:1">Not now</button>`}
          </div></div>`;
      }).join("");
    }
    list.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const id = b.dataset.id, act = b.dataset.act;
      if (act === "undo") delete state.responded[id]; else state.responded[id] = act;
      save(state); render();
      if (act === "yes") toast("Thank you! The requester has been notified.");
    });
    $("#alertStatus").textContent = state.ready
      ? `You're set to receive alerts for ${USER.type} requests near ${USER.area}.`
      : "Donor alerts are turned off. Turn them on in My Account.";
    render();
    if (focusId) { const el = document.getElementById(focusId); if (el) el.scrollIntoView({ block: "center" }); }
  }

  /* ---------- Boot ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    buildChrome();
    const init = { home: initHome, request: initRequest, status: initStatus, closed: initClosed, requests: initRequests, account: initAccount, alerts: initAlerts }[document.body.dataset.page];
    if (init) init();
  });
})();
