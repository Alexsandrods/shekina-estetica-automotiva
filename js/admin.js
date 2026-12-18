(async function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = window.Sched;
  const root = $("#root");
  const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const DSH = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const STATUS = { pendente: "Pendente", confirmado: "Confirmado", concluido: "Concluído", cancelado: "Cancelado" };

  function toast(msg, bad) {
    const t = $("#toast"); t.textContent = msg; t.style.background = bad ? "var(--bad)" : "var(--ok)";
    t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2400);
  }

  /* ---------- login ---------- */
  if (!Store.isAuthed()) {
    const online = Store.mode === "online";
    root.innerHTML = `<div class="login"><form>
      <h1>Painel</h1><p>${online ? "Entre com o e-mail e a senha do administrador." : "Digite a senha do painel. No primeiro acesso, a senha é 1234 — troque em Marca & contato."}</p>
      ${online ? `<input class="inp" name="u" type="email" placeholder="E-mail" required autocomplete="username">` : ""}
      <input class="inp" name="p" type="password" placeholder="Senha" required autocomplete="current-password" autofocus>
      <button class="btn primary" style="height:46px">Entrar</button><span class="err"></span></form></div>`;
    root.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      try { await Store.login(f.u ? f.u.value : "", f.p.value); location.reload(); }
      catch (err) { f.querySelector(".err").textContent = err.message; }
    });
    return;
  }

  /* ---------- estado ---------- */
  let cfg = await Store.getConfig();
  let draft = JSON.parse(JSON.stringify(cfg));
  let bookings = await Store.listBookings();
  let tab = location.hash.slice(1) || "agenda";
  let filter = "proximos";
  let dirty = false;

  const ICON = {
    agenda: '<path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z"/>',
    precos: '<path d="M20 12l-8 8-9-9V3h8l9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    planos: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    horarios: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    marca: '<path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.3 9.2l6.1-.6z"/>',
    site: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    sair: '<path d="M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 17l5-5-5-5M15 12H4"/>'
  };
  const ic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

  function setPath(obj, path, val) {
    const ks = path.split("."); let o = obj;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = val;
  }
  const markDirty = () => { dirty = true; $(".savebar")?.classList.add("show"); };

  function shell() {
    const pend = bookings.filter((b) => b.status === "pendente").length;
    const tabs = [["agenda", "Agenda"], ["precos", "Serviços e preços"], ["planos", "Planos"], ["horarios", "Horários e agenda"], ["marca", "Marca e contato"]];
    root.innerHTML = `<div class="app">
      <nav class="side">
        <div class="brand"><b>${esc(cfg.business.name)}</b><small>Painel</small></div>
        ${tabs.map(([k, n]) => `<button class="tab" data-tab="${k}" aria-selected="${tab === k}">${ic(k)}${n}${k === "agenda" && pend ? `<span class="badge">${pend}</span>` : ""}</button>`).join("")}
        <div class="foot">
          <a class="tab" href="index.html" target="_blank">${ic("site")}Ver site</a>
          <button class="tab" data-logout>${ic("sair")}Sair</button>
          <p class="mode">${Store.mode === "online" ? "Banco online" : "Modo teste: dados salvos neste navegador"}</p>
        </div>
      </nav>
      <main class="main" id="main"></main>
    </div>
    <div class="savebar ${dirty ? "show" : ""}"><span>Alterações não salvas</span>
      <button class="btn" data-discard>Descartar</button><button class="btn primary" data-save>Salvar e publicar</button></div>`;
    renderTab();
  }

  function renderTab() {
    const m = $("#main");
    m.innerHTML = { agenda: viewAgenda, precos: viewPrices, planos: viewPlans, horarios: viewHours, marca: viewBrand }[tab]();
  }

  /* ---------- AGENDA ---------- */
  function viewAgenda() {
    const today = S.iso(new Date());
    const in7 = S.iso(new Date(Date.now() + 7 * 864e5));
    const active = bookings.filter((b) => b.status !== "cancelado");
    const kToday = active.filter((b) => b.date === today).length;
    const kWeek = active.filter((b) => b.date >= today && b.date <= in7);
    const kPend = bookings.filter((b) => b.status === "pendente").length;
    const month = today.slice(0, 7);
    const kDone = bookings.filter((b) => b.status === "concluido" && b.date.startsWith(month)).reduce((a, b) => a + Number(b.total || 0), 0);

    let list = bookings;
    if (filter === "proximos") list = bookings.filter((b) => b.date >= today && (b.status === "pendente" || b.status === "confirmado"));
    if (filter === "hoje") list = bookings.filter((b) => b.date === today);
    if (filter === "pendentes") list = bookings.filter((b) => b.status === "pendente");
    if (filter === "historico") list = bookings.filter((b) => b.date < today || b.status === "concluido" || b.status === "cancelado").slice().reverse();

    const byDay = {};
    list.forEach((b) => (byDay[b.date] = byDay[b.date] || []).push(b));
    const dayLabel = (iso) => {
      const d = new Date(iso + "T12:00:00");
      const rel = iso === today ? "Hoje · " : iso === S.iso(new Date(Date.now() + 864e5)) ? "Amanhã · " : "";
      return rel + DAYS[d.getDay()] + ", " + d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
    };
    const vName = (id) => cfg.vehicles.find((v) => v.id === id)?.name || id;
    const fmtPhone = (p) => { p = String(p || ""); return p.length >= 10 ? `(${p.slice(0, 2)}) ${p.slice(2, -4)}-${p.slice(-4)}` : p; };
    const end = (b) => S.toHHMM(Math.min(S.toMin(b.start) + Number(b.duration), 24 * 60 - 1));

    return `<div class="head"><div><h1>Agenda</h1><p>Agendamentos feitos pelo site. Confirme com o cliente pelo WhatsApp.</p></div>
        <button class="btn" data-refresh>Atualizar</button></div>
      <div class="kpis">
        <div class="card kpi"><span>Hoje</span><b>${kToday}</b></div>
        <div class="card kpi"><span>Próximos 7 dias</span><b>${kWeek.length}</b></div>
        <div class="card kpi"><span>Aguardando confirmação</span><b style="color:${kPend ? "var(--warn)" : "inherit"}">${kPend}</b></div>
        <div class="card kpi"><span>Concluído no mês</span><b>${S.fmtBRL(kDone)}</b></div>
      </div>
      <div class="filters">${[["proximos", "Próximos"], ["hoje", "Hoje"], ["pendentes", "Pendentes"], ["historico", "Histórico"], ["todos", "Todos"]]
        .map(([k, n]) => `<button class="chip" data-filter="${k}" aria-pressed="${filter === k}">${n}</button>`).join("")}</div>
      ${Object.keys(byDay).length ? Object.keys(byDay).map((d) => `<div class="day"><h3>${dayLabel(d)}</h3>${byDay[d].map((b) => `
        <div class="bk">
          <div class="t">${esc(b.start)}<small>até ${end(b)}</small></div>
          <div class="who"><b>${esc(b.name)}</b>
            <div class="meta">${esc(vName(b.vehicle))}${b.car_model ? " · " + esc(b.car_model) : ""} · <a href="https://wa.me/55${esc(String(b.phone).replace(/^55/, ""))}" target="_blank">${fmtPhone(b.phone)}</a></div>
            <div class="sv">${(b.services || []).map((s) => esc(s.name)).join(" + ")}</div>
            ${b.notes ? `<div class="nt">“${esc(b.notes)}”</div>` : ""}</div>
          <div class="side-r"><span class="st ${b.status}">${STATUS[b.status] || b.status}</span><span class="tot">${S.fmtBRL(Number(b.total || 0))}</span>
            <div class="acts">
              ${b.status === "pendente" ? `<button class="btn sm ok" data-act="confirmar" data-id="${b.id}">Confirmar</button>` : ""}
              ${b.status === "confirmado" ? `<button class="btn sm ok" data-act="concluir" data-id="${b.id}">Concluído</button><button class="btn sm wa" data-act="pronto" data-id="${b.id}">Avisar: pronto</button>` : ""}
              ${b.status === "pendente" || b.status === "confirmado" ? `<button class="btn sm bad" data-act="cancelar" data-id="${b.id}">Cancelar</button>` : ""}
              ${b.status === "cancelado" || b.status === "concluido" ? `<button class="btn sm" data-act="reabrir" data-id="${b.id}">Reabrir</button><button class="btn sm bad" data-act="excluir" data-id="${b.id}">Excluir</button>` : ""}
            </div></div>
        </div>`).join("")}</div>`).join("") : `<div class="empty">Nenhum agendamento aqui ainda.<br>Os pedidos feitos no site aparecem nesta tela.</div>`}`;
  }

  function waClient(b, text) {
    const p = String(b.phone).replace(/\D/g, "");
    window.open("https://wa.me/" + (p.startsWith("55") ? p : "55" + p) + "?text=" + encodeURIComponent(text), "_blank", "noopener");
  }
  async function act(kind, id) {
    const b = bookings.find((x) => x.id === id); if (!b) return;
    const d = new Date(b.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
    const first = b.name.split(" ")[0];
    if (kind === "confirmar") {
      await Store.updateBooking(id, { status: "confirmado" });
      waClient(b, `Olá, ${first}! Seu horário na ${cfg.business.name} está confirmado: ${d} às ${b.start}. ${(b.services || []).map((s) => s.name).join(" + ")}. Até lá!`);
    }
    if (kind === "pronto") waClient(b, `Olá, ${first}! Seu veículo está pronto para retirada na ${cfg.business.name}. Total: ${S.fmtBRL(Number(b.total || 0))}. Obrigado pela preferência!`);
    if (kind === "concluir") await Store.updateBooking(id, { status: "concluido" });
    if (kind === "reabrir") await Store.updateBooking(id, { status: "pendente" });
    if (kind === "cancelar") {
      if (!window.confirm(`Cancelar o agendamento de ${b.name}? O horário volta a ficar livre no site.`)) return;
      await Store.updateBooking(id, { status: "cancelado" });
      if (window.confirm("Avisar o cliente pelo WhatsApp?")) waClient(b, `Olá, ${first}. Precisamos cancelar seu horário de ${d} às ${b.start} na ${cfg.business.name}. Podemos remarcar? É só responder aqui.`);
    }
    if (kind === "excluir") { if (!window.confirm("Excluir de vez este registro?")) return; await Store.deleteBooking(id); }
    bookings = await Store.listBookings(); shell();
  }

  /* ---------- SERVIÇOS E PREÇOS ---------- */
  function viewPrices() {
    const V = draft.vehicles;
    return `<div class="head"><div><h1>Serviços e preços</h1><p>Mude qualquer valor e clique em “Salvar e publicar”. O site atualiza na hora.</p></div>
        <button class="btn" data-add-service>+ Novo serviço</button></div>
      <div class="ptab-wrap"><table class="ptab"><thead><tr>
        <th>Ativo</th><th>Serviço</th><th>Categoria</th><th>Duração (min)</th>${V.map((v) => `<th>${esc(v.name)}</th>`).join("")}<th></th></tr></thead><tbody>
        ${draft.services.map((s, i) => `<tr class="${s.active ? "" : "off"}">
          <td><input type="checkbox" class="switch" data-k="services.${i}.active" data-type="bool" ${s.active ? "checked" : ""} aria-label="Ativo"></td>
          <td><div class="nmcell"><input class="inp" data-k="services.${i}.name" value="${esc(s.name)}"><textarea class="ta" data-k="services.${i}.desc" placeholder="Descrição">${esc(s.desc)}</textarea></div></td>
          <td class="cat"><input class="inp" data-k="services.${i}.cat" value="${esc(s.cat)}" list="cats"></td>
          <td class="d"><input class="inp money" type="number" min="15" step="15" data-k="services.${i}.duration" data-type="num" value="${s.duration}"></td>
          ${V.map((v) => `<td class="c"><input class="inp money" type="number" min="0" step="5" placeholder="—" data-k="services.${i}.price.${v.id}" data-type="price" value="${s.price[v.id] ?? ""}"></td>`).join("")}
          <td><button class="btn sm bad" data-del-service="${i}" title="Remover">✕</button></td>
        </tr>`).join("")}</tbody></table></div>
      <datalist id="cats">${[...new Set(draft.services.map((s) => s.cat))].map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
      <p class="hint">Preço em branco = serviço não aparece para aquele tipo de veículo. A duração define quanto tempo o horário fica bloqueado na agenda (mais a carência configurada em “Horários e agenda”).</p>`;
  }

  /* ---------- PLANOS ---------- */
  function viewPlans() {
    const V = draft.vehicles;
    return `<div class="head"><div><h1>Planos mensais</h1><p>O botão “Assinar” do site abre o WhatsApp com o plano escolhido.</p></div>
        <button class="btn" data-add-plan>+ Novo plano</button></div>
      <div class="g3">${draft.plans.map((p, i) => `<div class="card stack">
        <label class="lb">Nome<input class="inp" data-k="plans.${i}.name" value="${esc(p.name)}"></label>
        <label class="lb" style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" class="switch" data-k="plans.${i}.featured" data-type="bool" ${p.featured ? "checked" : ""}>Destacar como “mais escolhido”</label>
        <label class="lb">O que inclui (um item por linha)<textarea class="ta" rows="5" data-k="plans.${i}.items" data-type="lines">${esc(p.items.join("\n"))}</textarea></label>
        <div class="g4" style="grid-template-columns:1fr 1fr">${V.map((v) => `<label class="lb">${esc(v.name)} (R$/mês)<input class="inp money" type="number" min="0" step="1" data-k="plans.${i}.price.${v.id}" data-type="price" value="${p.price[v.id] ?? ""}"></label>`).join("")}</div>
        <button class="btn sm bad" data-del-plan="${i}">Remover plano</button>
      </div>`).join("")}</div>`;
  }

  /* ---------- HORÁRIOS ---------- */
  function viewHours() {
    const bk = draft.booking;
    const order = [1, 2, 3, 4, 5, 6, 0];
    const ex = (() => {
      const s = draft.services.find((x) => x.active) || { name: "Serviço", duration: 60 };
      const st = 13 * 60, en = st + Number(s.duration), nx = en + Number(bk.bufferMinutes || 0);
      return `Exemplo: ${esc(s.name)} (${s.duration} min) marcada às 13:00 termina às ${S.toHHMM(en)}. Com ${bk.bufferMinutes || 0} min de carência, o próximo horário livre ${Number(bk.boxes) > 1 ? "nesse box " : ""}é a partir de ${S.toHHMM(Math.ceil(nx / bk.slotMinutes) * bk.slotMinutes)}.`;
    })();
    return `<div class="head"><div><h1>Horários e agenda</h1><p>Funcionamento, intervalo entre clientes e dias bloqueados.</p></div></div>
      <div class="g2">
        <div class="card"><p class="sec-t" style="margin-top:0">Funcionamento</p>
          ${order.map((d) => { const i = draft.hours.findIndex((h) => h.day === d); const h = draft.hours[i]; return `
          <div class="hrow"><b>${DAYS[d]}</b>
            <input type="checkbox" class="switch" data-k="hours.${i}.closed" data-type="boolinv" ${h.closed ? "" : "checked"} aria-label="Aberto">
            <input class="inp" type="time" data-k="hours.${i}.open" value="${h.open}" ${h.closed ? "disabled" : ""}>
            <input class="inp" type="time" data-k="hours.${i}.close" value="${h.close}" ${h.closed ? "disabled" : ""}></div>`; }).join("")}
        </div>
        <div class="stack">
          <div class="card stack"><p class="sec-t" style="margin-top:0">Regras do agendamento</p>
            <label class="lb">Carência entre um cliente e outro
              <select class="sel" data-k="booking.bufferMinutes" data-type="num">${[0, 10, 15, 20, 30, 45, 60].map((m) => `<option value="${m}" ${Number(bk.bufferMinutes) === m ? "selected" : ""}>${m ? m + " minutos" : "Sem carência"}</option>`).join("")}</select></label>
            <label class="lb">Horários abrem de quanto em quanto tempo
              <select class="sel" data-k="booking.slotMinutes" data-type="num">${[15, 20, 30, 60].map((m) => `<option value="${m}" ${Number(bk.slotMinutes) === m ? "selected" : ""}>A cada ${m} minutos</option>`).join("")}</select></label>
            <label class="lb">Veículos atendidos ao mesmo tempo (boxes)
              <input class="inp" type="number" min="1" max="20" data-k="booking.boxes" data-type="num" value="${bk.boxes}"></label>
            <label class="lb">Aceitar agendamento até quantos dias à frente
              <input class="inp" type="number" min="1" max="120" data-k="booking.daysAhead" data-type="num" value="${bk.daysAhead}"></label>
            <p class="hint" style="margin:0">${ex}</p>
          </div>
          <div class="card"><p class="sec-t" style="margin-top:0">Dias bloqueados (feriados, folgas)</p>
            <div style="display:flex;gap:8px"><input class="inp" type="date" id="blk"><button class="btn" data-add-block>Bloquear</button></div>
            <div class="tags">${(bk.blockedDates || []).sort().map((d, i) => `<span>${new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })}<button data-del-block="${esc(d)}" aria-label="Remover">✕</button></span>`).join("") || `<p class="hint" style="margin:0">Nenhum dia bloqueado.</p>`}</div>
          </div>
        </div>
      </div>`;
  }

  /* ---------- MARCA ---------- */
  function viewBrand() {
    const b = draft.business;
    return `<div class="head"><div><h1>Marca e contato</h1><p>Logo, WhatsApp que recebe os agendamentos, endereço e senha do painel.</p></div></div>
      <div class="g2">
        <div class="card stack">
          <p class="sec-t" style="margin-top:0">Logo</p>
          <div class="logo-box"><div class="pv">${b.logo ? `<img src="${esc(b.logo)}" alt="Logo" onerror="this.replaceWith(document.createTextNode('Sem logo'))">` : "Sem logo"}</div>
            <div class="stack" style="gap:8px"><label class="btn" style="cursor:pointer">Enviar logo<input type="file" accept="image/*" data-logo hidden></label>
            ${b.logo ? `<button class="btn sm bad" data-del-logo>Remover logo</button>` : ""}
            <span class="hint" style="margin:0">PNG com fundo transparente fica melhor. Sem logo, o site mostra o nome.</span></div></div>
          <label class="lb">Nome da loja<input class="inp" data-k="business.name" value="${esc(b.name)}"></label>
          <label class="lb">Complemento<input class="inp" data-k="business.tagline" value="${esc(b.tagline)}"></label>
        </div>
        <div class="card stack">
          <p class="sec-t" style="margin-top:0">Contato</p>
          <label class="lb">WhatsApp que recebe os agendamentos (com DDD)<input class="inp" inputmode="tel" data-k="business.whatsapp" data-type="phone" value="${esc(b.whatsapp)}" placeholder="5511999999999"></label>
          <label class="lb">Endereço<input class="inp" data-k="business.address" value="${esc(b.address)}"></label>
          <label class="lb">Link do Google Maps (opcional)<input class="inp" data-k="business.mapsUrl" value="${esc(b.mapsUrl)}"></label>
          <label class="lb">Instagram (sem @)<input class="inp" data-k="business.instagram" value="${esc(b.instagram)}"></label>
          ${Store.mode === "local" ? `<label class="lb">Senha do painel<input class="inp" data-k="business.pin" value="${esc(b.pin)}"></label>` : ""}
        </div>
      </div>
      <p class="sec-t">Backup</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" data-export>Baixar backup (preços + agenda)</button>
        <label class="btn" style="cursor:pointer">Restaurar backup<input type="file" accept="application/json" data-import hidden></label>
        <button class="btn bad" data-reset>Voltar preços ao padrão</button>
      </div>`;
  }

  /* ---------- eventos ---------- */
  root.addEventListener("click", async (e) => {
    const t = e.target;
    const tb = t.closest("[data-tab]");
    if (tb) { tab = tb.dataset.tab; history.replaceState(null, "", "#" + tab); shell(); return; }
    if (t.closest("[data-logout]")) { Store.logout(); location.reload(); return; }
    if (t.closest("[data-refresh]")) { bookings = await Store.listBookings(); shell(); toast("Agenda atualizada"); return; }
    const fl = t.closest("[data-filter]"); if (fl) { filter = fl.dataset.filter; renderTab(); return; }
    const a = t.closest("[data-act]"); if (a) return act(a.dataset.act, a.dataset.id);

    if (t.closest("[data-add-service]")) {
      draft.services.push({ id: "s" + Date.now().toString(36), cat: "Lavagem", name: "Novo serviço", desc: "", duration: 60, active: true, price: Object.fromEntries(draft.vehicles.map((v) => [v.id, null])) });
      markDirty(); renderTab(); return;
    }
    const ds = t.closest("[data-del-service]");
    if (ds) { const s = draft.services[+ds.dataset.delService]; if (confirm(`Remover “${s.name}”?`)) { draft.services.splice(+ds.dataset.delService, 1); markDirty(); renderTab(); } return; }
    if (t.closest("[data-add-plan]")) { draft.plans.push({ id: "p" + Date.now().toString(36), name: "Novo plano", featured: false, items: ["Item do plano"], price: Object.fromEntries(draft.vehicles.map((v) => [v.id, null])) }); markDirty(); renderTab(); return; }
    const dp = t.closest("[data-del-plan]");
    if (dp) { if (confirm("Remover este plano?")) { draft.plans.splice(+dp.dataset.delPlan, 1); markDirty(); renderTab(); } return; }
    if (t.closest("[data-add-block]")) {
      const v = $("#blk").value; if (!v) return;
      draft.booking.blockedDates = [...new Set([...(draft.booking.blockedDates || []), v])]; markDirty(); renderTab(); return;
    }
    const db = t.closest("[data-del-block]");
    if (db) { draft.booking.blockedDates = draft.booking.blockedDates.filter((d) => d !== db.dataset.delBlock); markDirty(); renderTab(); return; }
    if (t.closest("[data-del-logo]")) { draft.business.logo = ""; markDirty(); renderTab(); return; }

    if (t.closest("[data-save]")) {
      const btn = t.closest("[data-save]"); btn.disabled = true;
      try {
        draft.services.forEach((s) => { if (!s.id) s.id = "s" + Math.random().toString(36).slice(2, 8); });
        await Store.saveConfig(draft); cfg = JSON.parse(JSON.stringify(draft)); dirty = false; shell(); toast("Salvo. O site já mostra os novos valores.");
      } catch (err) {
        btn.disabled = false;
        toast(/quota/i.test(err.message) ? "Logo muito pesada. Envie uma imagem menor." : "Erro ao salvar: " + err.message, true);
      }
      return;
    }
    if (t.closest("[data-discard]")) { draft = JSON.parse(JSON.stringify(cfg)); dirty = false; shell(); return; }
    if (t.closest("[data-export]")) {
      const blob = new Blob([JSON.stringify({ config: cfg, bookings }, null, 2)], { type: "application/json" });
      const a2 = document.createElement("a"); a2.href = URL.createObjectURL(blob); a2.download = "backup-estetica-" + S.iso(new Date()) + ".json"; a2.click(); return;
    }
    if (t.closest("[data-reset]")) {
      if (!confirm("Voltar serviços, preços, planos e horários ao padrão? Logo, contato e agenda continuam.")) return;
      const keep = draft.business; draft = JSON.parse(JSON.stringify(window.DEFAULT_CONFIG)); draft.business = keep; markDirty(); renderTab();
    }
  });

  root.addEventListener("input", (e) => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    let v = el.value;
    switch (el.dataset.type) {
      case "bool": v = el.checked; break;
      case "boolinv": v = !el.checked; break;
      case "num": v = Number(v) || 0; break;
      case "price": v = v === "" ? null : Math.max(0, Number(v)); break;
      case "lines": v = v.split("\n").map((x) => x.trim()).filter(Boolean); break;
      case "phone": v = v.replace(/\D/g, ""); break;
    }
    setPath(draft, k, v); markDirty();
    if (el.dataset.type === "bool" && k.startsWith("services.")) el.closest("tr").classList.toggle("off", !v);
    if (el.dataset.type === "boolinv") el.closest(".hrow").querySelectorAll("input[type=time]").forEach((x) => (x.disabled = v));
  });
  root.addEventListener("change", async (e) => {
    const el = e.target;
    if (el.matches("select[data-k]")) { setPath(draft, el.dataset.k, Number(el.value)); markDirty(); renderTab(); return; }
    if (el.matches("[data-logo]") && el.files[0]) {
      // reduz a imagem para caber no armazenamento do navegador
      const img = new Image(); img.src = URL.createObjectURL(el.files[0]); await img.decode();
      const max = 480, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      draft.business.logo = c.toDataURL("image/png"); markDirty(); renderTab(); return;
    }
    if (el.matches("[data-import]") && el.files[0]) {
      try {
        const data = JSON.parse(await el.files[0].text());
        if (!data.config) throw new Error("arquivo inválido");
        if (!confirm("Restaurar este backup? Os preços atuais e a agenda deste navegador serão substituídos.")) return;
        await Store.saveConfig(data.config);
        if (Store.mode === "local" && Array.isArray(data.bookings)) localStorage.setItem("est.bookings", JSON.stringify(data.bookings));
        location.reload();
      } catch (err) { toast("Backup inválido: " + err.message, true); }
    }
  });
  addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  // novos agendamentos feitos em outra aba aparecem sozinhos
  addEventListener("storage", async (e) => { if (e.key === "est.bookings") { bookings = await Store.listBookings(); if (!dirty) shell(); } });

  shell();
})();
