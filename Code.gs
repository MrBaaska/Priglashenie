/**
 * NEW YEAR GALA 2026 - RSVP + Google Sheets + Gmail
 * Deploy as Web App: Execute as "Me", Who has access "Anyone".
 *
 * АНХНЫ ТОХИРГОО (нэг удаа, гараар Run хийнэ):
 *   1) setupAll()  -> "Цахим урилга" хавтас, RSVP tab, 20:00 тайлангийн trigger үүсгэнэ
 *   2) testDoPost() -> туршилтын мөр + и-мэйл орж байгааг шалгана
 */

const SPREADSHEET_ID = "1qmQNBNi1R6J4czL7edL2fUeFt9jkwz76tkAXmyLcbNE";
const SHEET_NAME = "RSVP";
const FOLDER_NAME = "Цахим урилга";
const NOTIFICATION_EMAIL = "mongol_baaska@mail.ru";
const TIME_ZONE = "Asia/Ulaanbaatar";

const HEADERS = [
  "Бүртгэсэн огноо", "Бүртгүүлэгч", "Утас", "Төгссөн он",
  "Ирц", "Нийт хүний тоо", "Хамт ирэх хүмүүс", "Тайлбар"
];

// ---------- 1. Web App ----------
function doGet() {
  return HtmlService.createHtmlOutput("New Year RSVP system is running.");
}

function doPost(e) {
  let result = { ok: false, message: "Бүртгэхэд алдаа гарлаа." };
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(20000);
    const p = (e && e.parameter) ? e.parameter : {};

    const leaderName = clean_(p.leaderName, 100);
    const phone = clean_(p.phone, 30);
    const graduationYear = clean_(p.graduationYear, 4);
    const attendance = clean_(p.attendance, 20);
    const attendeeNames = clean_(p.attendeeNames, 2000);
    const attendeeCount = Number(p.attendeeCount || 0);
    const notes = clean_(p.notes, 500);

    if (!leaderName || !phone || !/^\d{4}$/.test(graduationYear) ||
        !["Ирнэ", "Ирэхгүй"].includes(attendance)) {
      throw new Error("Мэдээллээ бүрэн зөв бөглөнө үү.");
    }
    if (attendance === "Ирнэ") {
      if (!Number.isInteger(attendeeCount) || attendeeCount < 1 || attendeeCount > 30) {
        throw new Error("Хүний тоо 1–30 хооронд байна.");
      }
      if (!attendeeNames) throw new Error("Хамт ирэх хүмүүсийн нэрийг оруулна уу.");
    }
    if (attendance === "Ирэхгүй" && attendeeCount !== 0) {
      throw new Error("Ирэхгүй гэсэн бүртгэлийн хүний тоо 0 байна.");
    }

    const sheet = getSheet_();

    // Давхар утас шалгах (зөвхөн цифрээр)
    const lastRow = sheet.getLastRow();
    let duplicate = false;
    if (lastRow > 1) {
      const key = phone.replace(/\D/g, "");
      const phones = sheet.getRange(2, 3, lastRow - 1, 1).getDisplayValues().flat();
      duplicate = phones.some(x => x.replace(/\D/g, "") === key);
    }

    const submittedAt = new Date();
    const range = sheet.getRange(lastRow + 1, 1, 1, 8);
    // "@" = текст формат: томьёо/+976 зэрэг утгууд яг бичсэнээр хадгалагдана
    range.setNumberFormats([["yyyy-mm-dd hh:mm", "@", "@", "@", "@", "0", "@", "@"]]);
    range.setValues([[submittedAt, leaderName, phone, graduationYear,
                      attendance, attendeeCount, attendeeNames, notes]]);
    SpreadsheetApp.flush();

    try {
      sendRegistrationEmail_({ submittedAt, leaderName, phone, graduationYear,
                               attendance, attendeeNames, attendeeCount, notes, duplicate });
    } catch (emailError) {
      console.error("Gmail error: " + emailError.message);
    }

    result = {
      ok: true,
      message: duplicate
        ? "Өмнө нь энэ утсаар бүртгэл хийгдсэн байна. Шинэ мэдээлэл нэмэгдлээ."
        : "Бүртгэл амжилттай хадгалагдлаа. Баярлалаа!"
    };
  } catch (error) {
    console.error(error);
    result = { ok: false, message: String(error.message || error) };
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }

  const msg = JSON.stringify(result.message).replace(/</g, "\\u003c");
  return HtmlService.createHtmlOutput(
    '<!doctype html><html><body><script>' +
    'window.top.postMessage({type:"NEWYEAR_RSVP_RESULT",ok:' + result.ok +
    ',message:' + msg + '},"*");' +
    '</script></body></html>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ---------- 2. Gmail мэдэгдэл ----------
function sendRegistrationEmail_(data) {
  const dateText = Utilities.formatDate(data.submittedAt, TIME_ZONE, "yyyy-MM-dd HH:mm");
  const subject = data.attendance === "Ирнэ"
    ? "Шинэ жилийн уулзалтын шинэ бүртгэл - " + data.attendeeCount + " хүн"
    : "Шинэ жилийн уулзалт - ирэхгүй гэсэн хариу";

  const body = `
ШИНЭ ЖИЛИЙН УУЛЗАЛТЫН ШИНЭ БҮРТГЭЛ

Бүртгэсэн огноо: ${dateText}

Бүртгүүлэгч: ${data.leaderName}
Утас: ${data.phone}
Төгссөн он: ${data.graduationYear}

Ирц: ${data.attendance}
Нийт хүний тоо: ${data.attendeeCount}

Хамт ирэх хүмүүс:
${data.attendeeNames || "Бүртгүүлээгүй"}

Нэмэлт тайлбар:
${data.notes || "Байхгүй"}

${data.duplicate ? "АНХААРУУЛГА: Энэ утас өмнө нь бүртгэгдсэн." : ""}

Бүртгэл Google Sheets-д хадгалагдсан.
`;
  MailApp.sendEmail({ to: NOTIFICATION_EMAIL, subject: subject, body: body, name: "New Year Gala 2026" });
}

// ---------- 3. Өдрийн тайлан ----------
function sendDailySummary() {
  const sheet = getSheet_();
  const today = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy-MM-dd");
  let rows = [];
  if (sheet.getLastRow() > 1) {
    rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
  }
  const todayRows = rows.filter(r =>
    r[0] instanceof Date && Utilities.formatDate(r[0], TIME_ZONE, "yyyy-MM-dd") === today);

  const attending = todayRows.filter(r => r[4] === "Ирнэ");
  const notAttending = todayRows.filter(r => r[4] === "Ирэхгүй");
  const totalPeople = attending.reduce((s, r) => s + Number(r[5] || 0), 0);

  const details = todayRows.map((r, i) => `
${i + 1}. ${r[1]}
Утас: ${r[2]}
Төгссөн он: ${r[3]}
Ирц: ${r[4]}
Хүний тоо: ${r[5]}
Хамт ирэх хүмүүс: ${r[6] || "Байхгүй"}
`).join("\n");

  const body = `
ШИНЭ ЖИЛИЙН УУЛЗАЛТЫН ӨДРИЙН ТАЙЛАН

Огноо: ${today}

Нийт бүртгэл: ${todayRows.length}
Ирнэ гэсэн бүртгэл: ${attending.length}
Ирэхгүй гэсэн бүртгэл: ${notAttending.length}

Ирэх нийт хүний тоо: ${totalPeople}

ӨНӨӨДРИЙН БҮРТГЭЛ:

${details || "Өнөөдөр шинэ бүртгэл ирээгүй байна."}

Бүртгэлийн дэлгэрэнгүй Google Sheets-д хадгалагдсан.
`;
  MailApp.sendEmail({
    to: NOTIFICATION_EMAIL,
    subject: "Өдрийн ирцийн тайлан - " + today,
    body: body,
    name: "New Year Gala 2026"
  });
}

// ---------- 4. Анхны тохиргоо (гараар нэг удаа Run) ----------
function setupAll() {
  getSheet_();          // RSVP tab + толгой мөр
  setupFolder();        // "Цахим урилга" хавтас
  setupDailySummaryTrigger();
  Logger.log("Бүх тохиргоо амжилттай.");
}

function setupFolder() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
  DriveApp.getFileById(SPREADSHEET_ID).moveTo(folder);
  try { DriveApp.getFileById(ScriptApp.getScriptId()).moveTo(folder); } catch (e) {}
  Logger.log("Хавтас: " + folder.getUrl());
}

function setupDailySummaryTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "sendDailySummary") ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger("sendDailySummary")
    .timeBased().everyDays(1).atHour(20).inTimezone(TIME_ZONE).create();
}

// ---------- 5. Туслах ----------
function getSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, 8).setFontWeight("bold").setBackground("#172640").setFontColor("#ffffff");
  }
  return sheet;
}

function clean_(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function testDoPost() {
  doPost({ parameter: {
    leaderName: "ТЕСТ", phone: "+97699119911", graduationYear: "2018",
    attendance: "Ирнэ", attendeeNames: "Тест нэр", attendeeCount: "1", notes: "туршилт"
  }});
}