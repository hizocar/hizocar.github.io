/* survey.js — anonymous Class 1 survey, EN/ES. Answers are stored with language-neutral codes,
   so both pages fill the same sheet. Backend: encuesta-backend/Code.gs (Google Apps Script). */
(function () {
  "use strict";
  // URL of the deployed Apps Script web app (ends in /exec). Empty = the form waits.
  const ENDPOINT = "https://script.google.com/macros/s/AKfycbwJizTLBAj7hOBKXYOKMdxNypEGvcrwRKpTfQeRHHsNFANwO78UJ72e2v7pc2B9VGD1Dw/exec";
  const CLOSES = new Date("2026-12-06T23:59:59-03:00");
  const DONE_KEY = "vc-survey-class1-done";

  const ES = (document.documentElement.lang || "").startsWith("es");
  const T = (en, es) => (ES ? es : en);

  const Q = [
    { k: "useful", type: "scale", req: true,
      q: T("How useful was Class 1?", "¿Qué tan útil fue la clase 1?"),
      lo: T("Not useful", "Nada útil"), hi: T("Very useful", "Muy útil") },
    { k: "reached", type: "one", req: true, steps: true,
      q: T("Did you finish the product? Choose the last step you completed.", "¿Terminaste el producto? Marca el último paso que completaste."),
      opts: [
        ["setup", T("I was still installing the tools", "Me quedé instalando las herramientas")],
        ["local", T("My web worked on my laptop (localhost)", "Mi web funcionó en mi notebook (localhost)")],
        ["github", T("I uploaded it to GitHub", "La subí a GitHub")],
        ["vercel", T("It is live on Vercel and opens on my phone: finished", "Está publicada en Vercel y abre en mi celular: terminado")],
      ] },
    { k: "help", type: "one", req: true,
      q: T("How much help did you need to get there?", "¿Cuánta ayuda necesitaste para llegar ahí?"),
      opts: [["alone", T("I did it on my own", "Lo hice solo/a")], ["some", T("Some help", "Algo de ayuda")], ["lots", T("A lot of help", "Mucha ayuda")]] },
    { k: "teaching", type: "scale", req: true,
      q: T("The way the class was taught: how much did it help you learn?", "La forma de dictar la clase: ¿cuánto te ayudó a aprender?"),
      lo: T("Not at all", "Nada"), hi: T("A lot", "Mucho") },
    { k: "helped", type: "multi",
      q: T("What helped you most? Choose all that apply.", "¿Qué te sirvió más? Marca todas las que correspondan."),
      opts: [
        ["demo", T("The live demo", "La demostración en vivo")],
        ["explain", T("The short explanations", "Las explicaciones cortas")],
        ["lab", T("The guided lab", "El laboratorio guiado")],
        ["peers", T("Help from classmates", "La ayuda de compañeros")],
        ["page", T("The class web page", "La página web de la clase")],
        ["slides", T("The slides", "Las diapositivas")],
      ] },
    { k: "pace", type: "one", req: true,
      q: T("The pace of the class was…", "El ritmo de la clase fue…"),
      opts: [["slow", T("Too slow", "Muy lento")], ["right", T("About right", "Adecuado")], ["fast", T("Too fast", "Muy rápido")]] },
    { k: "mode", type: "one", req: true,
      q: T("Were you in the room or online?", "¿Estuviste presencial u online?"),
      opts: [["in_person", T("In the room", "Presencial")], ["online", T("Online", "Online")]] },
    { k: "challenge", type: "scale", req: true,
      q: T("How challenging was the class?", "¿Qué tan desafiante fue la clase?"),
      lo: T("Very easy", "Muy fácil"), hi: T("Very hard", "Muy difícil") },
    { k: "extras", type: "multi",
      q: T("Did you also finish any of these?", "¿Terminaste también alguna de estas?"),
      opts: [
        ["deck", T("The HTML deck", "La presentación HTML")],
        ["skill", T("My own skill", "Mi propia skill")],
        ["none", T("Neither", "Ninguna")],
      ] },
    { k: "stuck", type: "multi",
      q: T("Where did you get stuck? Choose all that apply.", "¿Dónde te trabaste? Marca todas las que correspondan."),
      opts: [
        ["install", T("Installing code, claude or git", "Instalar code, claude o git")],
        ["github", T("GitHub and VS Code", "GitHub y VS Code")],
        ["vercel", T("Publishing on Vercel", "Publicar en Vercel")],
        ["plugins", T("Plugins or skills", "Plugins o skills")],
        ["prompts", T("Writing prompts to Claude", "Escribirle a Claude")],
        ["none", T("Nowhere", "En ninguna parte")],
      ] },
    { k: "comments", type: "text",
      q: T("What should we change or keep for the next classes?", "¿Qué deberíamos cambiar o mantener en las próximas clases?"),
      ph: T("Anything helps: what confused you, what you would add, what worked.", "Todo sirve: qué te confundió, qué agregarías, qué funcionó.") },
  ];

  const MSG = {
    req: T("Please answer the questions marked with *.", "Responde las preguntas marcadas con *."),
    sending: T("Sending…", "Enviando…"),
    send: T("Send my answers", "Enviar mis respuestas"),
    thanks: T("Thank you. Your answers were saved. They shape Day 2.", "Gracias. Tus respuestas quedaron guardadas y nos ayudan a preparar el día 2."),
    already: T("You already answered from this browser. Thank you.", "Ya respondiste desde este navegador. Gracias."),
    again: T("Answer again", "Responder de nuevo"),
    closed: T("This survey closed on Sunday 6 December.", "Esta encuesta cerró el domingo 6 de diciembre."),
    waiting: T("The survey opens in a few minutes.", "La encuesta se abre en unos minutos."),
    error: T("Your answers could not be sent. Try again in a moment.", "No se pudieron enviar tus respuestas. Intenta de nuevo en un momento."),
    count: T("characters", "caracteres"),
  };

  const root = document.getElementById("vc-survey");
  if (!root) return;
  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") el.className = v; else if (k === "text") el.textContent = v; else el.setAttribute(k, v);
    }
    kids.flat().forEach((c) => c != null && el.append(c));
    return el;
  };
  const store = {
    get: () => { try { return localStorage.getItem(DONE_KEY); } catch (e) { return null; } },
    set: () => { try { localStorage.setItem(DONE_KEY, "1"); } catch (e) { /* private mode */ } },
    clear: () => { try { localStorage.removeItem(DONE_KEY); } catch (e) { /* private mode */ } },
  };

  function note(text, kind) {
    root.replaceChildren(h("p", { class: "svy-note" + (kind ? " is-" + kind : ""), role: "status", text }));
  }

  function field(q, i) {
    const id = "svy-" + q.k;
    const legend = h("legend", { class: "svy-q" }, h("span", { class: "svy-n", text: String(i + 1) }), q.q, q.req ? h("span", { class: "svy-req", "aria-hidden": "true", text: " *" }) : null);
    const fs = h("fieldset", { class: "svy-f", id, "data-k": q.k }, legend);
    if (q.type === "scale") {
      const row = h("div", { class: "svy-scale" });
      for (let v = 1; v <= 5; v++) {
        row.append(h("label", { class: "svy-pt" },
          h("input", { type: "radio", name: q.k, value: String(v), ...(q.req ? { required: "" } : {}) }),
          h("span", { text: String(v) })));
      }
      fs.append(row, h("div", { class: "svy-ends" }, h("span", { text: "1 · " + q.lo }), h("span", { text: "5 · " + q.hi })));
    } else if (q.type === "one" || q.type === "multi") {
      const list = h("div", { class: "svy-opts" });
      q.opts.forEach(([v, label]) => list.append(h("label", { class: "svy-opt" },
        h("input", { type: q.type === "one" ? "radio" : "checkbox", name: q.k, value: v }), h("span", { text: label }))));
      fs.append(list);
    } else {
      const ta = h("textarea", { name: q.k, rows: "5", maxlength: "2000", placeholder: q.ph, "aria-labelledby": id + "-l" });
      legend.id = id + "-l";
      const cnt = h("p", { class: "svy-cnt", text: "0 / 2000 " + MSG.count });
      ta.addEventListener("input", () => { cnt.textContent = ta.value.length + " / 2000 " + MSG.count; });
      fs.append(ta, cnt);
    }
    return fs;
  }

  function build() {
    const form = h("form", { class: "svy", novalidate: "" });
    Q.forEach((q, i) => form.append(field(q, i)));
    // honeypot: people never see it; bots fill it
    form.append(h("label", { class: "svy-hp", "aria-hidden": "true" }, "Website", h("input", { name: "website", tabindex: "-1", autocomplete: "off" })));
    const msg = h("p", { class: "svy-msg", role: "status" });
    const btn = h("button", { type: "submit", class: "svy-btn", text: MSG.send });
    form.append(h("div", { class: "svy-foot" }, btn, msg));

    form.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.type === "checkbox" && form.querySelector('input[name="' + t.name + '"][value="none"]')) {
        const boxes = [...form.querySelectorAll('input[name="' + t.name + '"]')];
        if (t.value === "none" && t.checked) boxes.forEach((b) => { if (b !== t) b.checked = false; });
        else if (t.checked) boxes.find((b) => b.value === "none").checked = false;
      }
      const fs = t.closest(".svy-f");
      if (fs) fs.classList.remove("is-missing");
      if (!form.querySelector(".svy-f.is-missing")) { msg.textContent = ""; msg.className = "svy-msg"; }
    });

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const data = { lang: ES ? "es" : "en", website: form.website.value };
      let missing = null;
      for (const q of Q) {
        const fs = form.querySelector('[data-k="' + q.k + '"]');
        if (q.type === "multi") data[q.k] = [...form.querySelectorAll('input[name="' + q.k + '"]:checked')].map((b) => b.value);
        else if (q.type === "text") data[q.k] = form[q.k].value.trim();
        else {
          const c = form.querySelector('input[name="' + q.k + '"]:checked');
          data[q.k] = c ? c.value : "";
          if (q.req && !c) { fs.classList.add("is-missing"); missing = missing || fs; }
        }
      }
      if (missing) { msg.textContent = MSG.req; msg.className = "svy-msg is-err"; missing.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      btn.disabled = true; btn.textContent = MSG.sending; msg.textContent = ""; msg.className = "svy-msg";
      try {
        // A plain-text body keeps the request "simple", which Apps Script accepts from another domain.
        const res = await fetch(ENDPOINT, { method: "POST", body: JSON.stringify(data) });
        const out = await res.json();
        if (!out.ok) throw new Error(out.error === "closed" ? MSG.closed : MSG.error);
        store.set();
        note(MSG.thanks, "ok");
        root.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) {
        msg.textContent = e.message && e.message !== "Failed to fetch" ? e.message : MSG.error;
        msg.className = "svy-msg is-err";
        btn.disabled = false; btn.textContent = MSG.send;
      }
    });
    root.replaceChildren(form);
  }

  if (new Date() > CLOSES) return note(MSG.closed);
  if (!ENDPOINT) return note(MSG.waiting);
  if (store.get()) {
    note(MSG.already, "ok");
    const again = h("button", { type: "button", class: "svy-link", text: MSG.again });
    again.addEventListener("click", () => { store.clear(); build(); });
    root.append(again);
    return;
  }
  build();
})();
