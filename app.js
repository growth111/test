/*
  데모용 쿠폰 랜딩
  - 입력값은 서버로 전송하지 않음
  - 브라우저(localStorage) 기준 1회 발급 제한
*/

const STORAGE_KEY = "coffee_coupon_v1";

function $(id) {
  return document.getElementById(id);
}

function formatDateK(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function randomChunk(len) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  for (let i = 0; i < len; i += 1) {
    out += alphabet[arr[i] % alphabet.length];
  }
  return out;
}

function isLikelyPhoneOrEmail(value) {
  const v = value.trim();
  const phone = /^\d{2,3}-?\d{3,4}-?\d{4}$/;
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return phone.test(v) || email.test(v);
}

function setHelp(el, msg, kind) {
  el.textContent = msg;
  el.classList.remove("fieldHelp--error", "fieldHelp--ok");
  if (kind === "error") el.classList.add("fieldHelp--error");
  if (kind === "ok") el.classList.add("fieldHelp--ok");
}

function openModal() {
  const modal = $("modal");
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");

  // 포커스 이동
  const copyBtn = $("copyBtn");
  copyBtn.focus();

  // ESC 닫기
  window.addEventListener("keydown", onEscClose);
}

function closeModal() {
  const modal = $("modal");
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  window.removeEventListener("keydown", onEscClose);
}

function onEscClose(e) {
  if (e.key === "Escape") closeModal();
}

function loadIssued() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveIssued(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

function setIssuedUI(issued) {
  const issueBtn = $("issueBtn");
  if (!issued) {
    issueBtn.disabled = false;
    issueBtn.textContent = "쿠폰 발급";
    return;
  }

  issueBtn.disabled = true;
  issueBtn.textContent = "이미 발급됨";
}

function validateForm({ name, contact, agree }) {
  const nameHelp = $("nameHelp");
  const contactHelp = $("contactHelp");
  const agreeHelp = $("agreeHelp");

  let ok = true;

  if (name.trim().length < 2) {
    ok = false;
    setHelp(nameHelp, "이름을 2자 이상 입력해주세요.", "error");
  } else {
    setHelp(nameHelp, "좋아요.", "ok");
  }

  if (!isLikelyPhoneOrEmail(contact)) {
    ok = false;
    setHelp(contactHelp, "연락처(예: 01012345678/010-1234-5678) 또는 이메일을 입력해주세요.", "error");
  } else {
    setHelp(contactHelp, "확인되었습니다.", "ok");
  }

  if (!agree) {
    ok = false;
    setHelp(agreeHelp, "필수 동의 항목에 체크해주세요.", "error");
  } else {
    setHelp(agreeHelp, "", "ok");
  }

  return ok;
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // fallback
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "absolute";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
}

function main() {
  $("year").textContent = String(new Date().getFullYear());

  const form = $("couponForm");
  const resetBtn = $("resetBtn");
  const modal = $("modal");

  const issued = loadIssued();
  if (issued?.code) {
    setIssuedUI(issued);
  }

  resetBtn.addEventListener("click", () => {
    form.reset();
    setHelp($("nameHelp"), "", null);
    setHelp($("contactHelp"), "", null);
    setHelp($("agreeHelp"), "", null);
    setHelp($("copyStatus"), "", null);
  });

  modal.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.close === "true") {
      closeModal();
    }
  });

  $("copyBtn").addEventListener("click", async () => {
    const code = $("couponCode").textContent || "";
    const status = $("copyStatus");
    try {
      await copyText(code);
      setHelp(status, "쿠폰 코드가 복사되었습니다.", "ok");
    } catch {
      setHelp(status, "복사에 실패했습니다. 코드를 길게 눌러 복사해주세요.", "error");
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const already = loadIssued();
    if (already?.code) {
      // 이미 발급된 경우, 코드 다시 보여주기
      $("couponCode").textContent = already.code;
      $("expiryText").textContent = already.expiryText;
      setHelp($("copyStatus"), "이미 발급된 쿠폰입니다. 다시 복사해 사용하세요.", "ok");
      openModal();
      return;
    }

    const name = String($("name").value || "");
    const contact = String($("contact").value || "");
    const agree = Boolean($("agree").checked);

    if (!validateForm({ name, contact, agree })) return;

    const now = new Date();
    const expiry = addDays(now, 7);
    const code = `COFFEE500-${randomChunk(6)}`;

    const payload = {
      code,
      issuedAt: now.toISOString(),
      expiryAt: expiry.toISOString(),
      expiryText: `${formatDateK(now)} ~ ${formatDateK(expiry)}`,
    };

    saveIssued(payload);
    setIssuedUI(payload);

    $("couponCode").textContent = payload.code;
    $("expiryText").textContent = payload.expiryText;
    setHelp($("copyStatus"), "복사 버튼을 눌러 저장하세요.", null);

    openModal();
  });
}

document.addEventListener("DOMContentLoaded", main);
