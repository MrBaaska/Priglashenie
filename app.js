/*
  SETUP:
  1) Deploy Code.gs as a Google Apps Script Web App.
  2) Paste the Web App URL (ends with /exec) between the quotes below.
  3) Upload your Veo-3 video as assets/invitation.mp4.
*/
const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwP01O3Bhz_azsul0bHbokfZ7uqlhN4u3MGLMdHeS1Il-wuW1sWvXcBxJKgAS-TrZ95/exec";

const form = document.getElementById("rsvpForm");
const attendance = document.getElementById("attendance");
const namesWrap = document.getElementById("attendeeNamesWrap");
const countWrap = document.getElementById("countWrap");
const attendeeNames = document.getElementById("attendeeNames");
const attendeeCount = document.getElementById("attendeeCount");
const statusBox = document.getElementById("formStatus");
const submitButton = document.getElementById("submitButton");
const video = document.getElementById("invitationVideo");
const videoFallback = document.getElementById("videoFallback");

function startInvitationVideo() {
  video.play().then(() => {
    videoFallback.hidden = true;
  }).catch((error) => {
    videoFallback.hidden = false;
    if (error.name !== "NotAllowedError") {
      videoFallback.querySelector("span").textContent = "Урилгын видеог тоглуулахад алдаа гарлаа.";
      console.error("Could not play the invitation video.", error);
    }
  });
}

video.addEventListener("loadedmetadata", startInvitationVideo);
video.addEventListener("error", () => videoFallback.hidden = false);
videoFallback.querySelector(".play-symbol").addEventListener("click", startInvitationVideo);
if (video.readyState >= 1) startInvitationVideo();

function updateAttendanceFields() {
  const attending = attendance.value === "Ирнэ";
  namesWrap.hidden = !attending;
  countWrap.hidden = !attending;
  attendeeNames.required = attending;
  attendeeCount.required = attending;
  attendeeCount.disabled = !attending;
  if (!attending) {
    attendeeNames.value = "";
    attendeeCount.value = "0";
  } else if (Number(attendeeCount.value) < 1) {
    attendeeCount.value = "1";
  }
}
attendance.addEventListener("change", updateAttendanceFields);
updateAttendanceFields();

let waitingForResponse = false;
let responseTimer;

function resetButton() {
  submitButton.disabled = false;
  submitButton.innerHTML = 'БҮРТГЭЛ ИЛГЭЭХ <span>→</span>';
}

window.addEventListener("message", (event) => {
  if (event.data?.type !== "NEWYEAR_RSVP_RESULT") return;
  if (!waitingForResponse) return;
  clearTimeout(responseTimer);
  waitingForResponse = false;
  resetButton();
  if (event.data.ok) {
    statusBox.textContent = event.data.message || "Бүртгэл амжилттай хадгалагдлаа. Баярлалаа!";
    statusBox.className = "form-status success";
    form.reset();
    updateAttendanceFields();
  } else {
    statusBox.textContent = event.data.message || "Бүртгэхэд алдаа гарлаа. Дахин оролдоно уу.";
    statusBox.className = "form-status error";
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  statusBox.textContent = "";
  statusBox.className = "form-status";

  if (!GAS_WEB_APP_URL.startsWith("https://script.google.com/")) {
    statusBox.textContent = "Бүртгэлийн систем холбогдоогүй байна. Code.gs Web App URL-ийг app.js файлд оруулна уу.";
    statusBox.className = "form-status error";
    return;
  }

  if (attendance.value === "Ирнэ") {
    const lines = attendeeNames.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (lines.length > 0 && lines.length !== Number(attendeeCount.value)) {
      statusBox.textContent = `Нэрсийн мөрийн тоо (${lines.length}) болон хүний тоо (${attendeeCount.value}) таарахгүй байна. Нэг мөрөнд нэг хүний нэр бичнэ үү.`;
      statusBox.className = "form-status error";
      return;
    }
  }

  const payload = {
    leaderName: form.elements.leaderName.value.trim(),
    phone: form.elements.phone.value.trim(),
    graduationYear: form.elements.graduationYear.value.trim(),
    attendance: attendance.value,
    attendeeNames: attendeeNames.value.trim(),
    attendeeCount: attendance.value === "Ирнэ" ? attendeeCount.value : "0",
    notes: form.elements.notes.value.trim(),
    source: window.location.href
  };

  const postForm = document.createElement("form");
  postForm.method = "POST";
  postForm.action = GAS_WEB_APP_URL;
  postForm.target = "submitFrame";
  postForm.acceptCharset = "UTF-8";
  Object.entries(payload).forEach(([key, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value;
    postForm.appendChild(input);
  });
  document.body.appendChild(postForm);

  waitingForResponse = true;
  submitButton.disabled = true;
  submitButton.textContent = "ИЛГЭЭЖ БАЙНА...";
  statusBox.textContent = "Таны бүртгэлийг илгээж байна...";
  statusBox.className = "form-status";
  responseTimer = setTimeout(() => {
    if (!waitingForResponse) return;
    waitingForResponse = false;
    resetButton();
    statusBox.textContent = "Хариу ирэх хугацаа дууслаа. Интернэт болон Apps Script тохиргоогоо шалгаад дахин оролдоно уу.";
    statusBox.className = "form-status error";
  }, 20000);
  postForm.submit();
  postForm.remove();
});