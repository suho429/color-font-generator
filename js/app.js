// 상태 하나(state)를 화면 표시와 CSS 복사가 함께 사용합니다.

const COLOR_LABELS = { bg: "배경", surface: "표면", text: "본문", primary: "주요색", accent: "강조색" };
const FONT_LABELS = { heading: "제목", body: "본문" };

const state = {
  colors: {},
  fonts: null,
  warning: false,
  locks: { bg: false, surface: false, text: false, primary: false, accent: false, heading: false, body: false },
};

const preview = document.getElementById("preview");
const toast = document.getElementById("toast");
const rows = {};
const loadedFonts = new Set();
let toastTimer;

function createRow(key, label, kind) {
  const row = document.createElement("li");
  row.className = "row";
  row.innerHTML = `
    ${kind === "색상" ? '<span class="swatch"></span>' : ""}
    <span class="row-label">${label}</span>
    <span class="row-value ${kind === "색상" ? "is-code" : ""}"></span>
    <button type="button" class="lock" aria-pressed="false" aria-label="${label} ${kind} 잠금">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="11" width="14" height="9" rx="2"/>
        <path class="shackle-closed" d="M8 11V8a4 4 0 0 1 8 0v3"/>
        <path class="shackle-open" d="M8 11V7a4 4 0 0 1 7.6-1.7"/>
      </svg>
    </button>`;
  const lock = row.querySelector(".lock");
  lock.addEventListener("click", () => {
    state.locks[key] = !state.locks[key];
    lock.setAttribute("aria-pressed", String(state.locks[key]));
    row.classList.toggle("is-locked", state.locks[key]);
  });
  rows[key] = { value: row.querySelector(".row-value"), swatch: row.querySelector(".swatch") };
  return row;
}

function loadFont(family) {
  if (loadedFonts.has(family)) return;
  loadedFonts.add(family);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = fontUrl([family]);
  link.addEventListener("error", () => {
    loadedFonts.delete(family); // 다음에 다시 뽑히면 재시도합니다.
    link.remove();
    showToast(`${family} 글꼴을 불러오지 못해 기본 글꼴로 표시합니다.`);
  });
  document.head.append(link);
}

function render() {
  for (const role of COLOR_ROLES) {
    const hex = state.colors[role];
    preview.style.setProperty(`--color-${role}`, hex);
    rows[role].value.textContent = hex;
    rows[role].swatch.style.backgroundColor = hex;
  }
  preview.style.setProperty("--on-primary", readableOn(state.colors.primary));
  preview.style.setProperty("--on-accent", readableOn(state.colors.accent));

  for (const role of Object.keys(FONT_LABELS)) {
    const family = state.fonts[role];
    loadFont(family);
    preview.style.setProperty(`--font-${role}`, fontStack(family));
    rows[role].value.textContent = family;
  }
  preview.style.setProperty("--heading-weight", headingWeight(state.fonts.heading));

  document.getElementById("warning").textContent = state.warning
    ? "잠긴 색끼리 대비가 낮아 본문을 읽기 어렵습니다. 배경, 표면, 본문 중 하나의 잠금을 풀어 주세요."
    : "";
}

function generate() {
  const locked = {};
  for (const role of COLOR_ROLES) {
    if (state.locks[role]) locked[role] = state.colors[role];
  }
  const palette = generatePalette(locked);
  state.colors = palette.colors;
  state.warning = palette.warning;
  state.fonts = generateFontPair(state.fonts, state.locks);
  render();
}

function buildCss() {
  const { colors, fonts } = state;
  const colorLines = COLOR_ROLES.map((role) => `  --color-${role}: ${colors[role]};`).join("\n");
  return `@import url("${fontUrl([fonts.heading, fonts.body])}");

/* 제목에는 font-weight: ${headingWeight(fonts.heading)}을 함께 지정하세요. */
:root {
${colorLines}
  --font-heading: ${fontStack(fonts.heading)};
  --font-body: ${fontStack(fonts.body)};
}
`;
}

// Clipboard API가 없거나 거부되는 환경을 위한 예전 방식의 복사입니다.
function copyWithTextarea(text) {
  const previousFocus = document.activeElement;
  const area = document.createElement("textarea");
  area.value = text;
  area.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.append(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  previousFocus?.focus();
  return copied;
}

async function copyCss() {
  const css = buildCss();
  let copied;
  try {
    await navigator.clipboard.writeText(css);
    copied = true;
  } catch {
    copied = copyWithTextarea(css);
  }
  showToast(copied ? "CSS를 복사했습니다." : "복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요.");
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.textContent = ""; }, 3000);
}

document.getElementById("color-rows").append(
  ...COLOR_ROLES.map((role) => createRow(role, COLOR_LABELS[role], "색상"))
);
document.getElementById("font-rows").append(
  ...Object.entries(FONT_LABELS).map(([role, label]) => createRow(role, label, "글꼴"))
);
document.getElementById("generate").addEventListener("click", generate);
document.getElementById("copy").addEventListener("click", copyCss);
generate();
