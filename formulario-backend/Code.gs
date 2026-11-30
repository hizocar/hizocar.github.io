/**
 * Reservas de presentaciones · https://hizocar.github.io/formulario/
 *
 * Una página pública muestra los bloques libres; cada grupo elige uno.
 * Este script guarda las reservas en una planilla, impide que dos grupos
 * tomen el mismo bloque, envía la confirmación con el link de Meet y crea
 * el evento en el calendario del profesor.
 *
 * Instalación (una vez):
 *   1. Abre https://script.google.com/create y pega este archivo completo.
 *   2. Escribe el link de Meet en MEET_URL (abajo).
 *   3. Implementar › Nueva implementación › Tipo: Aplicación web
 *      · Ejecutar como: Yo   · Quién tiene acceso: Cualquier usuario
 *   4. Autoriza los permisos (planilla, correo y calendario).
 *   5. Copia la URL que termina en /exec en ENDPOINT, al inicio del <script>
 *      de formulario/index.html.
 * La planilla "Reservas de presentaciones" se crea sola en tu Drive con la
 * primera visita. Para liberar un bloque, borra su fila en la planilla.
 */

const MEET_URL = "https://meet.google.com/xxx-xxxx-xxx"; // ← un único link para todas las reuniones
const INSTRUCTOR = "hizocar@gmail.com";
const SEND_EMAIL = true;       // confirmación al correo del grupo
const ADD_TO_CALENDAR = true;  // un evento por reserva en tu calendario

const SUBJECTS = ["Analítica para los Negocios I", "Analítica para los Negocios II", "EGEI"];
const MINUTES = 15;            // 10 de presentación + 5 de preguntas
const TZ = "-03:00";           // Chile, horario de verano

// Ventanas disponibles: [fecha, inicio, fin]. Se cortan en bloques de 15 minutos.
const WINDOWS = [
  ["2026-11-30", "13:00", "14:00"], ["2026-11-30", "18:00", "20:00"],
  ["2026-12-01", "13:00", "15:00"], ["2026-12-01", "18:00", "18:30"],
  ["2026-12-02", "13:00", "14:00"], ["2026-12-02", "17:00", "19:00"],
  ["2026-12-03", "13:00", "14:00"], ["2026-12-03", "17:30", "18:30"],
];

const SHEET = "Reservas";
const HEADER = ["Recibido", "Bloque", "Inicio", "Asignatura", "Grupo", "Correo", "Evento"];

function slots() {
  const out = [];
  WINDOWS.forEach(([day, from, to]) => {
    let t = new Date(`${day}T${from}:00${TZ}`);
    const end = new Date(`${day}T${to}:00${TZ}`);
    while (t.getTime() + MINUTES * 60000 <= end.getTime()) {
      out.push({ id: Utilities.formatDate(t, "GMT-3", "yyyy-MM-dd'T'HH:mm"), start: t.toISOString() });
      t = new Date(t.getTime() + MINUTES * 60000);
    }
  });
  return out;
}

function sheet() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty("SHEET_ID");
  let ss = id ? SpreadsheetApp.openById(id) : null;
  if (!ss) {
    ss = SpreadsheetApp.create("Reservas de presentaciones");
    props.setProperty("SHEET_ID", ss.getId());
  }
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.getSheets()[0].setName(SHEET);
    sh.appendRow(HEADER);
    sh.setFrozenRows(1);
  }
  return sh;
}

function bookings(sh) {
  const v = sh.getDataRange().getValues().slice(1);
  // Sheets turns a text like 2026-12-03T18:15 into a date; read both forms back as the slot id.
  const id = (x) => (x instanceof Date ? Utilities.formatDate(x, "GMT-3", "yyyy-MM-dd'T'HH:mm") : String(x).replace(/^'/, ""));
  return v.filter((r) => r[1]).map((r) => ({ slot: id(r[1]), subject: r[3], group: r[4] }));
}

// GET: bloques con su estado (libre / reservado / pasado). No expone nombres ni correos.
function doGet() {
  const taken = new Set(bookings(sheet()).map((b) => b.slot));
  const now = Date.now();
  const list = slots().map((s) => ({
    id: s.id,
    start: s.start,
    status: taken.has(s.id) ? "taken" : new Date(s.start).getTime() <= now ? "past" : "free",
  }));
  return json({ ok: true, minutes: MINUTES, subjects: SUBJECTS, slots: list });
}

// POST: reserva un bloque, con bloqueo para que dos grupos no tomen el mismo.
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return json({ ok: true }); // trampa para bots
    const subject = oneOf(d.subject, SUBJECTS, "la asignatura");
    const group = text(d.group, "el nombre del grupo", 60);
    const email = mail(d.email);
    const slot = slots().find((s) => s.id === d.slot);
    if (!slot) throw new Error("Elige un horario de la lista.");
    if (new Date(slot.start).getTime() <= Date.now()) throw new Error("Ese horario ya pasó. Elige otro.");

    const sh = sheet();
    const all = bookings(sh);
    if (all.some((b) => b.slot === slot.id)) throw new Error("Otro grupo acaba de tomar ese horario. Elige otro.");
    const key = (s, g) => s + "|" + String(g).trim().toLowerCase();
    if (all.some((b) => key(b.subject, b.group) === key(subject, group))) {
      throw new Error(`"${group}" ya tiene un horario en ${subject}. Para cambiarlo, escribe a ${INSTRUCTOR}.`);
    }

    const start = new Date(slot.start);
    const end = new Date(start.getTime() + MINUTES * 60000);
    const when = whenText(start, end);
    let eventId = "";
    if (ADD_TO_CALENDAR) {
      const ev = CalendarApp.getDefaultCalendar().createEvent(`Presentación · ${group} (${subject})`, start, end, {
        location: MEET_URL,
        description: `Grupo: ${group}\nAsignatura: ${subject}\nContacto: ${email}\nMeet: ${MEET_URL}`,
      });
      eventId = ev.getId();
    }
    sh.appendRow([new Date(), "'" + slot.id, start, subject, group, email, eventId]); // apostrophe keeps it as text

    if (SEND_EMAIL) {
      MailApp.sendEmail({
        to: email,
        replyTo: INSTRUCTOR,
        subject: `Presentación confirmada: ${group} · ${when}`,
        body:
          `Hola,\n\nSu presentación quedó agendada.\n\n` +
          `Grupo: ${group}\nAsignatura: ${subject}\nHorario: ${when} (hora de Chile)\n` +
          `Duración: 10 minutos de presentación y 5 de preguntas\nLink de Meet: ${MEET_URL}\n\n` +
          `Conéctense unos minutos antes. Si necesitan cambiar el horario, respondan este correo.\n\nSebastián Azócar`,
      });
    }
    return json({ ok: true, when, meet: MEET_URL, message: `Listo: ${group} presenta el ${when}.` });
  } catch (err) {
    return json({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function whenText(start, end) {
  const days = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const local = new Date(start.getTime() - 3 * 3600000); // a hora de Chile para leer día y mes
  const hm = (d) => Utilities.formatDate(d, "GMT-3", "HH:mm");
  return `${days[local.getUTCDay()]} ${local.getUTCDate()} de ${months[local.getUTCMonth()]}, ${hm(start)}–${hm(end)}`;
}

function oneOf(v, options, label) {
  if (options.indexOf(v) < 0) throw new Error(`Elige ${label}.`);
  return v;
}

function text(v, label, max) {
  const s = String(v || "").replace(/\s+/g, " ").trim();
  if (!s) throw new Error(`Escribe ${label}.`);
  return s.slice(0, max);
}

function mail(v) {
  const s = String(v || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Error("Escribe un correo válido.");
  return s.slice(0, 120);
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
