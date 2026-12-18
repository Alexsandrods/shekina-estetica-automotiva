/* Camada de dados.
   - Sem config.js preenchido: guarda tudo no navegador (localStorage). Bom para testar.
   - Com SUPABASE_URL e SUPABASE_ANON_KEY em config.js: usa o banco online,
     e o painel recebe os agendamentos feitos em qualquer celular. */
(function () {
  const SB = window.ESTETICA_SUPABASE || {};
  const online = !!(SB.url && SB.anonKey);
  const K = { cfg: "est.config", bk: "est.bookings", auth: "est.auth" };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  function merge(base, over) {
    if (!over) return clone(base);
    const out = clone(base);
    for (const k of Object.keys(over)) {
      const v = over[k];
      out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])
        ? merge(out[k], v) : v;
    }
    return out;
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  /* ---------- Supabase REST, sem SDK ---------- */
  function token() { try { return JSON.parse(localStorage.getItem(K.auth) || "null"); } catch { return null; } }
  async function sb(path, opts = {}) {
    const t = token();
    const res = await fetch(SB.url.replace(/\/$/, "") + path, {
      ...opts,
      headers: {
        apikey: SB.anonKey,
        Authorization: "Bearer " + (t && t.access_token ? t.access_token : SB.anonKey),
        "Content-Type": "application/json",
        Prefer: "return=representation",
        ...(opts.headers || {})
      }
    });
    if (!res.ok) throw new Error((await res.text()) || res.statusText);
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
  }

  /* ---------- local ---------- */
  const loadLocal = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const saveLocal = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const Store = {
    mode: online ? "online" : "local",

    async getConfig() {
      if (online) {
        try {
          const rows = await sb("/rest/v1/settings?id=eq.1&select=data");
          return merge(window.DEFAULT_CONFIG, rows && rows[0] && rows[0].data);
        } catch (e) { console.warn("config online falhou, usando padrão", e); }
      }
      return merge(window.DEFAULT_CONFIG, loadLocal(K.cfg, null));
    },

    async saveConfig(cfg) {
      if (online) {
        const safe = clone(cfg); delete safe.business.pin;
        await sb("/rest/v1/settings?on_conflict=id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify({ id: 1, data: safe })
        });
        return;
      }
      saveLocal(K.cfg, cfg);
    },

    async resetConfig() {
      if (online) return this.saveConfig(clone(window.DEFAULT_CONFIG));
      localStorage.removeItem(K.cfg);
    },

    /* horários ocupados: só data/hora/duração, sem dados do cliente */
    async busySlots() {
      if (online) {
        try { return await sb("/rest/v1/booked_slots?select=date,start,duration"); }
        catch (e) { console.warn(e); return []; }
      }
      return loadLocal(K.bk, []).filter((b) => b.status !== "cancelado")
        .map(({ date, start, duration }) => ({ date, start, duration }));
    },

    async addBooking(b) {
      const row = { ...b, status: "pendente" };
      if (online) {
        // insert sem retorno: o cliente anônimo não pode ler a tabela
        await sb("/rest/v1/bookings", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
        return row;
      }
      const all = loadLocal(K.bk, []);
      const full = { id: uid(), created_at: new Date().toISOString(), ...row };
      all.push(full); saveLocal(K.bk, all);
      return full;
    },

    async listBookings() {
      if (online) return sb("/rest/v1/bookings?select=*&order=date.asc,start.asc");
      return loadLocal(K.bk, []).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    },

    async updateBooking(id, patch) {
      if (online) return sb("/rest/v1/bookings?id=eq." + id, { method: "PATCH", body: JSON.stringify(patch) });
      const all = loadLocal(K.bk, []);
      const i = all.findIndex((b) => b.id === id);
      if (i > -1) { all[i] = { ...all[i], ...patch }; saveLocal(K.bk, all); }
    },

    async deleteBooking(id) {
      if (online) return sb("/rest/v1/bookings?id=eq." + id, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      saveLocal(K.bk, loadLocal(K.bk, []).filter((b) => b.id !== id));
    },

    /* ---------- acesso ao painel ---------- */
    isAuthed() {
      const t = token();
      if (!t) return false;
      if (online) return !!t.access_token && (!t.expires_at || t.expires_at * 1000 > Date.now());
      return t.local === true;
    },
    async login(user, pass) {
      if (online) {
        const res = await fetch(SB.url.replace(/\/$/, "") + "/auth/v1/token?grant_type=password", {
          method: "POST",
          headers: { apikey: SB.anonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ email: user, password: pass })
        });
        if (!res.ok) throw new Error("E-mail ou senha incorretos");
        saveLocal(K.auth, await res.json());
        return;
      }
      const cfg = await this.getConfig();
      if (String(pass) !== String(cfg.business.pin)) throw new Error("Senha incorreta");
      saveLocal(K.auth, { local: true });
    },
    logout() { localStorage.removeItem(K.auth); }
  };

  window.Store = Store;
})();

/* ---------- utilidades de agenda, usadas pelo site e pelo painel ---------- */
window.Sched = {
  toMin: (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; },
  toHHMM: (min) => String(Math.floor(min / 60)).padStart(2, "0") + ":" + String(min % 60).padStart(2, "0"),
  iso: (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"),
  fmtBRL: (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }),
  fmtDur(min) {
    if (min >= 480) return "1 dia" + (min > 600 ? "+" : "");
    const h = Math.floor(min / 60), m = min % 60;
    return (h ? h + "h" : "") + (m ? String(m).padStart(h ? 2 : 1, "0") + (h ? "" : "min") : "");
  },

  /* Horários livres de um dia.
     Serviço que cabe no expediente: precisa terminar até o fechamento.
     Serviço maior que o expediente: só começa na abertura e a entrega é combinada. */
  slotsFor(cfg, dateISO, duration, busy) {
    const d = new Date(dateISO + "T12:00:00");
    const h = cfg.hours.find((x) => x.day === d.getDay());
    if (!h || h.closed || (cfg.booking.blockedDates || []).includes(dateISO)) return [];
    const open = this.toMin(h.open), close = this.toMin(h.close), step = cfg.booking.slotMinutes || 60;
    const dayLen = close - open;
    const long = duration > dayLen;
    const now = new Date();
    const isToday = this.iso(now) === dateISO;
    const nowMin = now.getHours() * 60 + now.getMinutes() + 30;
    const buffer = Number(cfg.booking.bufferMinutes) || 0;
    // cada agendamento ocupa: início -> fim do serviço + carência
    const taken = busy.filter((b) => b.date === dateISO).map((b) => {
      const s = this.toMin(b.start);
      return [s, Math.min(s + Number(b.duration) + buffer, close)];
    });
    const out = [];
    for (let t = open; t < close; t += step) {
      if (long && t !== open) break;
      const end = long ? close : t + duration;
      if (!long && end > close) break;
      // o novo também precisa deixar a carência antes do próximo já marcado
      const endBuf = Math.min(end + buffer, close);
      const overlap = taken.filter(([s, e]) => s < endBuf && e > t).length;
      out.push({ time: this.toHHMM(t), free: overlap < (cfg.booking.boxes || 1) && !(isToday && t < nowMin), long });
    }
    return out;
  }
};
