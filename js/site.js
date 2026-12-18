(async function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = window.Sched;
  const cfg = await Store.getConfig();
  const B = cfg.business;
  const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const DAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const ICONS = {
    moto: '<svg viewBox="0 0 52 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="21" r="7"/><circle cx="42" cy="21" r="7"/><path d="M10 21l8-10h9l5 6h6l4 4M27 11l-3-5h-5M32 17H20"/></svg>',
    carro: '<svg viewBox="0 0 52 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21v-5l5-2 7-6h17l8 6 8 2v5h-4"/><path d="M19 21h14"/><circle cx="14" cy="21" r="4"/><circle cx="38" cy="21" r="4"/><path d="M16 14h22"/></svg>',
    suv: '<svg viewBox="0 0 52 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22v-8l4-2 5-7h22l7 7 8 2v8h-4"/><path d="M19 22h14"/><circle cx="14" cy="22" r="4.5"/><circle cx="38" cy="22" r="4.5"/><path d="M12 12h29M25 5v7"/></svg>',
    utilitario: '<svg viewBox="0 0 52 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22v-7l3-2 4-7h14v8h25v8h-4"/><path d="M18 22h16"/><circle cx="13" cy="22" r="4.5"/><circle cx="39" cy="22" r="4.5"/><path d="M8 13h16"/></svg>'
  };
  const waLink = (text) => "https://wa.me/" + String(B.whatsapp).replace(/\D/g, "") + (text ? "?text=" + encodeURIComponent(text) : "");
  const availVehicles = cfg.vehicles;
  let vehicle = localStorage.getItem("est.vehicle") || "carro";
  if (!availVehicles.find((v) => v.id === vehicle)) vehicle = availVehicles[0].id;
  const services = cfg.services.filter((s) => s.active);
  const priceOf = (s, v) => (s.price && s.price[v] != null && s.price[v] !== "" ? Number(s.price[v]) : null);

  /* ---------- marca ---------- */
  function renderBrand() {
    const el = $("[data-brand]");
    const word = `<span class="wordmark">${esc(B.name)}<small>${esc(B.tagline)}</small></span>`;
    if (B.logo) {
      el.innerHTML = `<img src="${esc(B.logo)}" alt="${esc(B.name)}">`;
      el.querySelector("img").onerror = () => (el.innerHTML = word);
    } else el.innerHTML = word;
    $("[data-foot-name]").textContent = "© " + new Date().getFullYear() + " " + B.name + " " + B.tagline;
    $("[data-fab]").href = waLink("Olá! Vim pelo site e gostaria de mais informações.");
    document.title = B.name + " " + B.tagline + " — Lavagem, polimento e vitrificação";
    const min = Math.min(...services.flatMap((s) => Object.values(s.price || {}).filter((p) => p != null && p !== "").map(Number)));
    if (isFinite(min)) $("[data-from-price]").textContent = S.fmtBRL(min);
  }

  /* ---------- status aberto/fechado ---------- */
  function renderStatus() {
    const now = new Date(), h = cfg.hours.find((x) => x.day === now.getDay());
    const m = now.getHours() * 60 + now.getMinutes();
    const el = $("[data-open-status]");
    if (h && !h.closed && m >= S.toMin(h.open) && m < S.toMin(h.close))
      el.innerHTML = `<span class="status-dot"></span>Aberto até ${h.close}`;
    else if (h && !h.closed && m < S.toMin(h.open))
      el.innerHTML = `<span class="status-dot off"></span>Abre às ${h.open}`;
    else el.innerHTML = `<span class="status-dot off"></span>Fechado agora`;
  }

  /* ---------- seletor de veículo + tabela ---------- */
  function renderSwitch() {
    $("[data-vswitch]").innerHTML = availVehicles.map((v) =>
      `<button type="button" data-v="${v.id}" aria-pressed="${v.id === vehicle}">${ICONS[v.id] || ""}${esc(v.name)}</button>`).join("");
  }
  $("[data-vswitch]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    vehicle = b.dataset.v; localStorage.setItem("est.vehicle", vehicle);
    renderSwitch(); renderTable(); renderPlans();
  });

  function renderTable() {
    const cats = [...new Set(services.map((s) => s.cat))];
    $("[data-ptable]").innerHTML = cats.map((c) => `
      <div class="pcat"><h3>${esc(c)}</h3>${services.filter((s) => s.cat === c).map((s) => {
        const p = priceOf(s, vehicle);
        return `<div class="prow ${p == null ? "na" : ""}">
          <span class="nm">${esc(s.name)}</span>
          <span class="pr">${p == null ? "Não disponível" : S.fmtBRL(p)}</span>
          <span class="ds">${esc(s.desc)}</span>
          <span class="mt"><span>Duração média: ${S.fmtDur(s.duration)}</span>${p == null ? "" : `<button type="button" data-book="${s.id}">Agendar →</button>`}</span>
        </div>`;
      }).join("")}</div>`).join("");
  }
  $("[data-ptable]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-book]"); if (!b) return;
    state.vehicle = vehicle; state.services = [b.dataset.book]; state.step = 1; state.date = null; state.time = null;
    renderBooker(); $("#agendar").scrollIntoView();
  });

  function renderPlans() {
    const vName = availVehicles.find((v) => v.id === vehicle)?.name || "";
    $("[data-plans]").innerHTML = cfg.plans.map((p) => {
      const val = p.price[vehicle];
      return `<article class="plan ${p.featured ? "featured" : ""}">
        <span class="tag">${p.featured ? "Mais escolhido" : ""}</span>
        <h3>${esc(p.name)}</h3>
        <div class="amt">${val != null && val !== "" ? S.fmtBRL(Number(val)) : "—"}<small> /mês</small></div>
        <ul>${p.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
        <a class="btn ${p.featured ? "btn-primary" : "btn-ghost"}" target="_blank" rel="noopener"
           href="${waLink(`Olá! Quero assinar o plano ${p.name} para ${vName}${val ? ` (${S.fmtBRL(Number(val))}/mês)` : ""}. Como funciona?`)}">Assinar ${esc(p.name)}</a>
      </article>`;
    }).join("");
  }

  function renderHours() {
    const today = new Date().getDay();
    const order = [1, 2, 3, 4, 5, 6, 0];
    $("[data-hours]").innerHTML = order.map((d) => {
      const h = cfg.hours.find((x) => x.day === d);
      return `<div class="${d === today ? "today" : ""}"><span>${DAYS[d]}${d === today ? " · hoje" : ""}</span><span>${!h || h.closed ? "Fechado" : h.open + " – " + h.close}</span></div>`;
    }).join("");
    const phone = String(B.whatsapp).replace(/\D/g, "");
    const pretty = phone.length >= 12 ? `(${phone.slice(2, 4)}) ${phone.slice(4, -4)}-${phone.slice(-4)}` : phone;
    $("[data-contact]").innerHTML = `
      <div><dt>WhatsApp</dt><dd><a href="${waLink()}" target="_blank" rel="noopener">${esc(pretty)}</a></dd></div>
      <div><dt>Endereço</dt><dd>${B.mapsUrl ? `<a href="${esc(B.mapsUrl)}" target="_blank" rel="noopener">${esc(B.address)}</a>` : esc(B.address)}</dd></div>
      ${B.instagram ? `<div><dt>Instagram</dt><dd><a href="https://instagram.com/${esc(B.instagram)}" target="_blank" rel="noopener">@${esc(B.instagram)}</a></dd></div>` : ""}
      <a href="#agendar" class="btn btn-primary" style="justify-content:center;margin-top:6px">Agendar agora</a>`;
  }

  /* ---------- agendamento ---------- */
  const state = { step: 0, vehicle: null, services: [], date: null, time: null, name: "", phone: "", car: "", notes: "", done: false };
  let busy = await Store.busySlots();

  const chosen = () => services.filter((s) => state.services.includes(s.id));
  const total = () => chosen().reduce((a, s) => a + (priceOf(s, state.vehicle) || 0), 0);
  const duration = () => chosen().reduce((a, s) => a + Number(s.duration), 0);
  const stepOk = [
    () => !!state.vehicle,
    () => chosen().length > 0,
    () => !!state.date && !!state.time,
    () => state.name.trim().length > 1 && state.phone.replace(/\D/g, "").length >= 10
  ];
  const fmtDate = (iso) => { const d = new Date(iso + "T12:00:00"); return DAYS_SHORT[d.getDay()] + ", " + d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }); };

  function renderSummary() {
    const v = availVehicles.find((x) => x.id === state.vehicle);
    const sv = chosen();
    const el = $("[data-summary]");
    if (!v) { el.innerHTML = `<h4>Seu agendamento</h4><p class="empty">Escolha o tipo de veículo para começar.</p>`; return; }
    el.innerHTML = `<h4>Seu agendamento</h4>
      <div class="line"><span>Veículo</span><span>${esc(v.name)}</span></div>
      ${sv.map((s) => `<div class="line"><span>${esc(s.name)}</span><span>${S.fmtBRL(priceOf(s, state.vehicle) || 0)}</span></div>`).join("")}
      ${sv.length ? `<div class="line"><span>Duração</span><span>${S.fmtDur(duration())}</span></div>` : ""}
      ${state.date ? `<div class="line"><span>Data</span><span>${fmtDate(state.date)}${state.time ? " · " + state.time : ""}</span></div>` : ""}
      <div class="tot"><span>Total estimado</span><b>${S.fmtBRL(total())}</b></div>`;
  }

  function stepVehicle() {
    return `<h3>Qual é o veículo?</h3><p class="sub">O preço de cada serviço muda conforme o porte.</p>
      <div class="vgrid">${availVehicles.map((v) => `<button type="button" class="vcard" data-pick-v="${v.id}" aria-pressed="${state.vehicle === v.id}">
        ${ICONS[v.id] || ""}<b>${esc(v.name)}</b><small>${esc(v.hint)}</small></button>`).join("")}</div>`;
  }
  function stepServices() {
    const avail = services.filter((s) => priceOf(s, state.vehicle) != null);
    const cats = [...new Set(avail.map((s) => s.cat))];
    return `<h3>Quais serviços?</h3><p class="sub">Pode escolher mais de um. Duração e total aparecem no resumo.</p>
      <div class="slist">${cats.map((c) => `<p class="scat">${esc(c)}</p>` + avail.filter((s) => s.cat === c).map((s) => `
        <label class="sitem"><input type="checkbox" value="${s.id}" ${state.services.includes(s.id) ? "checked" : ""} data-pick-s>
          <span><b>${esc(s.name)}</b><small>${S.fmtDur(s.duration)}</small></span>
          <span class="p">${S.fmtBRL(priceOf(s, state.vehicle))}</span></label>`).join("")).join("")}</div>`;
  }
  function stepDate() {
    const days = [];
    const base = new Date();
    for (let i = 0; i < (cfg.booking.daysAhead || 21); i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const iso = S.iso(d);
      const slots = S.slotsFor(cfg, iso, duration(), busy);
      days.push({ iso, d, open: slots.some((s) => s.free) });
    }
    if (!state.date) { const f = days.find((x) => x.open); if (f) state.date = f.iso; }
    const slots = state.date ? S.slotsFor(cfg, state.date, duration(), busy) : [];
    const isLong = slots.length && slots[0].long;
    return `<h3>Escolha data e horário</h3><p class="sub">Horários riscados já estão ocupados.</p>
      <div class="dates">${days.map((x) => `<button type="button" class="date" data-pick-d="${x.iso}" ${x.open ? "" : "disabled"} aria-pressed="${state.date === x.iso}">
        <small>${DAYS_SHORT[x.d.getDay()]}</small><b>${x.d.getDate()}</b><em>${x.d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</em></button>`).join("")}</div>
      <div class="times">${slots.length ? slots.map((s) => `<button type="button" class="time" data-pick-t="${s.time}" ${s.free ? "" : "disabled"} aria-pressed="${state.time === s.time}">${s.time}</button>`).join("") : `<p class="empty" style="color:var(--dim)">Sem horários nesta data.</p>`}</div>
      ${isLong ? `<p class="notice">Este pacote leva mais de um expediente. Você deixa o veículo na abertura e combinamos a entrega pelo WhatsApp.</p>` : ""}`;
  }
  function stepData() {
    return `<h3>Seus dados</h3><p class="sub">Usamos só para confirmar o horário com você.</p>
      <div class="fields">
        <div class="field"><label for="f-name">Nome</label><input id="f-name" data-f="name" autocomplete="name" value="${esc(state.name)}" placeholder="Seu nome"></div>
        <div class="field"><label for="f-phone">WhatsApp</label><input id="f-phone" data-f="phone" inputmode="tel" autocomplete="tel" value="${esc(state.phone)}" placeholder="(11) 99999-9999"></div>
        <div class="field full"><label for="f-car">Modelo, cor e placa (opcional)</label><input id="f-car" data-f="car" value="${esc(state.car)}" placeholder="Ex.: Compass preto, ABC1D23"></div>
        <div class="field full"><label for="f-notes">Observações (opcional)</label><textarea id="f-notes" data-f="notes" placeholder="Algo que devemos saber? Manchas, pelos de pet, riscos...">${esc(state.notes)}</textarea></div>
      </div>`;
  }
  function stepDone() {
    return `<div class="done"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <h3>Pedido enviado!</h3>
      <p>Seu horário está reservado. Se o WhatsApp não abriu sozinho, toque no botão abaixo para mandar a confirmação.</p>
      <a class="btn btn-primary" target="_blank" rel="noopener" href="${state.wa}">Abrir WhatsApp</a>
      <p style="margin-top:22px"><button type="button" class="btn btn-ghost" data-restart>Fazer outro agendamento</button></p></div>`;
  }

  function renderBooker() {
    const stage = $("[data-stage]");
    if (state.done) { stage.innerHTML = stepDone(); renderSummary(); return; }
    const body = [stepVehicle, stepServices, stepDate, stepData][state.step]();
    const last = state.step === 3;
    stage.innerHTML = `<div class="bsteps">${[0, 1, 2, 3].map((i) => `<span class="${i <= state.step ? "on" : ""}"></span>`).join("")}</div>
      ${body}
      <div class="bnav">
        <button type="button" class="btn btn-ghost" data-back ${state.step === 0 ? "style=visibility:hidden" : ""}>Voltar</button>
        <button type="button" class="btn btn-primary" data-next ${stepOk[state.step]() ? "" : "disabled"}>${last ? "Confirmar no WhatsApp" : "Continuar"}</button>
      </div>`;
    renderSummary();
  }
  const refreshNext = () => { const n = $("[data-next]"); if (n) n.disabled = !stepOk[state.step](); };

  function maskPhone(v) {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d ? "(" + d : "";
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  async function confirm() {
    const btn = $("[data-next]"); btn.disabled = true; btn.textContent = "Enviando...";
    busy = await Store.busySlots();
    const still = S.slotsFor(cfg, state.date, duration(), busy).find((s) => s.time === state.time);
    if (!still || !still.free) {
      alert("Esse horário acabou de ser reservado por outra pessoa. Escolha outro, por favor.");
      state.time = null; state.step = 2; renderBooker(); return;
    }
    const v = availVehicles.find((x) => x.id === state.vehicle);
    const sv = chosen();
    const booking = {
      date: state.date, start: state.time, duration: duration(), vehicle: state.vehicle,
      services: sv.map((s) => ({ id: s.id, name: s.name, price: priceOf(s, state.vehicle) })),
      total: total(), name: state.name.trim(), phone: state.phone.replace(/\D/g, ""),
      car_model: state.car.trim(), notes: state.notes.trim()
    };
    const msg = [
      `Olá, ${B.name}! Quero confirmar meu agendamento:`, "",
      `*Data:* ${fmtDate(state.date)} às ${state.time}`,
      `*Veículo:* ${v.name}${booking.car_model ? " — " + booking.car_model : ""}`,
      `*Serviços:*`, ...sv.map((s) => `• ${s.name} — ${S.fmtBRL(priceOf(s, state.vehicle))}`),
      `*Total estimado:* ${S.fmtBRL(booking.total)}`, "",
      `*Nome:* ${booking.name}`, `*WhatsApp:* ${state.phone}`,
      booking.notes ? `*Obs.:* ${booking.notes}` : ""
    ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n").trim();
    try { await Store.addBooking(booking); }
    catch (e) { console.error(e); alert("Não conseguimos salvar o agendamento. Tente de novo ou chame no WhatsApp."); btn.disabled = false; btn.textContent = "Confirmar no WhatsApp"; return; }
    busy.push({ date: booking.date, start: booking.start, duration: booking.duration });
    state.wa = waLink(msg); state.done = true;
    window.open(state.wa, "_blank", "noopener");
    renderBooker();
  }

  const stage = $("[data-stage]");
  stage.addEventListener("click", (e) => {
    const t = e.target;
    const v = t.closest("[data-pick-v]");
    if (v) {
      if (state.vehicle !== v.dataset.pickV) { state.services = state.services.filter((id) => priceOf(services.find((s) => s.id === id), v.dataset.pickV) != null); state.date = null; state.time = null; }
      state.vehicle = v.dataset.pickV; renderBooker(); return;
    }
    const d = t.closest("[data-pick-d]");
    if (d) { state.date = d.dataset.pickD; state.time = null; renderBooker(); return; }
    const tm = t.closest("[data-pick-t]");
    if (tm) { state.time = tm.dataset.pickT; renderBooker(); return; }
    if (t.closest("[data-back]")) { state.step--; renderBooker(); return; }
    if (t.closest("[data-next]")) {
      if (state.step === 3) return confirm();
      state.step++; renderBooker(); stage.scrollIntoView({ block: "nearest" }); return;
    }
    if (t.closest("[data-restart]")) { Object.assign(state, { step: 0, services: [], date: null, time: null, notes: "", done: false }); renderBooker(); }
  });
  stage.addEventListener("change", (e) => {
    if (e.target.matches("[data-pick-s]")) {
      state.services = [...stage.querySelectorAll("[data-pick-s]:checked")].map((i) => i.value);
      state.date = null; state.time = null; renderSummary(); refreshNext();
    }
  });
  stage.addEventListener("input", (e) => {
    const f = e.target.dataset.f; if (!f) return;
    if (f === "phone") e.target.value = maskPhone(e.target.value);
    state[f] = e.target.value; refreshNext();
  });

  /* ---------- header e animações ---------- */
  const top = $("#top");
  const onScroll = () => top.classList.toggle("solid", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .12 });
  document.querySelectorAll(".reveal").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });

  renderBrand(); renderStatus(); renderSwitch(); renderTable(); renderPlans(); renderHours(); renderBooker();
})();
