/**
 * Encuesta de la clase 1 · Vibe Coding for Business Leaders (MBA USM)
 * Páginas: https://hizocar.github.io/vibe_coding_mba/survey.html  (EN)
 *          https://hizocar.github.io/vibe_coding_mba/survey-es.html (ES)
 *
 * Anónima: no guarda nombre, correo ni IP. Guarda cada respuesta en una planilla
 * con una hoja "Resumen" que calcula promedios y conteos sola.
 *
 * Instalación (una vez):
 *   1. Abre https://script.google.com/create y pega este archivo completo.
 *   2. Implementar › Nueva implementación › Tipo: Aplicación web
 *      · Ejecutar como: Yo   · Quién tiene acceso: Cualquier usuario
 *   3. Autoriza el permiso de planillas.
 *   4. Copia la URL que termina en /exec en ENDPOINT, al inicio de
 *      vibe_coding_mba/assets/survey.js.
 * La planilla "Encuesta clase 1 · Vibe Coding MBA" se crea sola en tu Drive
 * con la primera respuesta (o al abrir la URL /exec en el navegador).
 */

const CLOSES = new Date("2026-12-06T23:59:59-03:00");
const FILE_NAME = "Encuesta clase 1 · Vibe Coding MBA";
const SHEET = "Respuestas";
const HEADER = ["Recibido", "Idioma", "Útil (1-5)", "Llegó hasta", "Ayuda", "Forma de dictar (1-5)",
  "Lo que más sirvió", "Ritmo", "Modalidad", "Desafío (1-5)", "Extras", "Se trabó en", "Comentarios"];

const ONE = {
  reached: ["setup", "local", "github", "vercel"],
  help: ["alone", "some", "lots"],
  pace: ["slow", "right", "fast"],
  mode: ["in_person", "online"],
};
const MULTI = {
  helped: ["demo", "explain", "lab", "peers", "page", "slides"],
  extras: ["deck", "skill", "none"],
  stuck: ["install", "github", "vercel", "plugins", "prompts", "none"],
};
const LABEL = {
  setup: "instalando", local: "web local", github: "GitHub", vercel: "Vercel (terminado)",
  alone: "solo/a", some: "algo", lots: "mucha",
  slow: "muy lento", right: "adecuado", fast: "muy rápido",
  in_person: "presencial", online: "online",
  demo: "demo", explain: "explicaciones", lab: "laboratorio", peers: "compañeros", page: "página web", slides: "diapositivas",
  deck: "presentación", skill: "skill", none: "ninguna",
  install: "instalar comandos", plugins: "plugins/skills", prompts: "prompts",
};
// "stuck" shares codes with "reached" (github, vercel) but means something else
const STUCK_LABEL = {
  install: "instalar comandos", github: "GitHub y VS Code", vercel: "publicar en Vercel",
  plugins: "plugins/skills", prompts: "prompts", none: "ninguna",
};

function doGet() {
  sheet_();
  return json_({ ok: true, open: new Date() <= CLOSES });
}

function doPost(e) {
  try {
    if (new Date() > CLOSES) return json_({ ok: false, error: "closed" });
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json_({ ok: true }); // honeypot: silently ignore bots
    const scale = (k) => {
      const v = Number(d[k]);
      if (!(v >= 1 && v <= 5 && Math.round(v) === v)) throw new Error("invalid " + k);
      return v;
    };
    const one = (k) => {
      if (ONE[k].indexOf(d[k]) < 0) throw new Error("invalid " + k);
      return LABEL[d[k]] || d[k];
    };
    const multi = (k) => {
      const list = Array.isArray(d[k]) ? d[k].filter((v) => MULTI[k].indexOf(v) >= 0) : [];
      const names = k === "stuck" ? STUCK_LABEL : LABEL;
      return list.map((v) => names[v] || v).join(", ");
    };
    let comments = String(d.comments || "").slice(0, 2000).trim();
    if (/^[=+\-@]/.test(comments)) comments = "'" + comments; // never let a comment become a formula
    const row = [new Date(), d.lang === "es" ? "es" : "en", scale("useful"), one("reached"), one("help"),
      scale("teaching"), multi("helped"), one("pace"), one("mode"), scale("challenge"),
      multi("extras"), multi("stuck"), comments];
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try { sheet_().appendRow(row); } finally { lock.releaseLock(); }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function sheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id).getSheetByName(SHEET);
  const ss = SpreadsheetApp.create(FILE_NAME);
  props.setProperty("SHEET_ID", ss.getId());
  const sh = ss.getSheets()[0];
  sh.setName(SHEET);
  sh.appendRow(HEADER);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, HEADER.length).setFontWeight("bold");
  const r = ss.insertSheet("Resumen");
  const R = "Respuestas!";
  r.getRange("A1:B1").setValues([["Indicador", "Valor"]]).setFontWeight("bold");
  r.getRange("A2:B16").setFormulas([
    ["=\"Respuestas\"", "=COUNTA(" + R + "A2:A)"],
    ["=\"Utilidad promedio (1-5)\"", "=IFERROR(ROUND(AVERAGE(" + R + "C2:C),2),\"\")"],
    ["=\"Forma de dictar promedio (1-5)\"", "=IFERROR(ROUND(AVERAGE(" + R + "F2:F),2),\"\")"],
    ["=\"Desafío promedio (1-5)\"", "=IFERROR(ROUND(AVERAGE(" + R + "J2:J),2),\"\")"],
    ["=\"Terminaron (Vercel)\"", "=COUNTIF(" + R + "D2:D,\"Vercel (terminado)\")"],
    ["=\"Quedaron en GitHub\"", "=COUNTIF(" + R + "D2:D,\"GitHub\")"],
    ["=\"Quedaron en web local\"", "=COUNTIF(" + R + "D2:D,\"web local\")"],
    ["=\"Quedaron instalando\"", "=COUNTIF(" + R + "D2:D,\"instalando\")"],
    ["=\"Necesitaron mucha ayuda\"", "=COUNTIF(" + R + "E2:E,\"mucha\")"],
    ["=\"Presencial\"", "=COUNTIF(" + R + "I2:I,\"presencial\")"],
    ["=\"Online\"", "=COUNTIF(" + R + "I2:I,\"online\")"],
    ["=\"Ritmo muy rápido\"", "=COUNTIF(" + R + "H2:H,\"muy rápido\")"],
    ["=\"Se trabó: GitHub\"", "=COUNTIF(" + R + "L2:L,\"*GitHub*\")"],
    ["=\"Se trabó: Vercel\"", "=COUNTIF(" + R + "L2:L,\"*Vercel*\")"],
    ["=\"Se trabó: instalar comandos\"", "=COUNTIF(" + R + "L2:L,\"*instalar*\")"],
  ]);
  r.autoResizeColumns(1, 2);
  return sh;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
