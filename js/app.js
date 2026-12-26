// 상태 하나(state)를 화면 표시와 CSS 복사가 함께 사용합니다.

const COLOR_LABELS = { bg: "배경", surface: "표면", text: "본문", primary: "주요색", accent: "강조색" };
const FONT_LABELS = { heading: "제목", body: "본문" };

const state = {
  colors: {},
  fonts: null,
  recipe: null, // 미세 조정 때 다시 계산할 색상 재료
  saturation: 1,
  warning: "",
  locks: { bg: false, surface: false, text: false, primary: false, accent: false, heading: false, body: false },
};

const preview = document.getElementById("preview");
const toast = document.getElementById("toast");
const picker = document.getElementById("primary-picker");
const saturation = document.getElementById("saturation");
const rows = {};
const loadedFonts = new Set();
let toastTimer;

function createRow(key, label, kind) {
  const row = document.createElement("li");
  row.className = "row";
  row.innerHTML = `
    ${kind === "색상" ? '<span class="swatch"></span>' : ""}
    <span class="row-label">${label}</span>
    ${kind === "색상" ? '<button type="button" class="row-value is-code" title="HEX 코드 복사"></button>' : '<span class="row-value"></span>'}
    <button type="button" class="lock" aria-pressed="false" aria-label="${label} ${kind} 잠금">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="11" width="14" height="9" rx="2"/>
        <path class="shackle-closed" d="M8 11V8a4 4 0 0 1 8 0v3"/>
        <path class="shackle-open" d="M8 11V7a4 4 0 0 1 7.6-1.7"/>
      </svg>
    </button>`;
  const lock = row.querySelector(".lock");
  if (kind === "색상") {
    row.querySelector(".row-value").addEventListener("click", () => copyText(state.colors[key], "HEX 코드를 복사했습니다."));
  }
  lock.addEventListener("click", () => setLock(key, !state.locks[key]));
  rows[key] = { row, lock, value: row.querySelector(".row-value"), swatch: row.querySelector(".swatch") };
  return row;
}

function setLock(key, locked) {
  state.locks[key] = locked;
  rows[key].lock.setAttribute("aria-pressed", String(locked));
  rows[key].row.classList.toggle("is-locked", locked);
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
  picker.value = state.colors.primary.toLowerCase();
  document.getElementById("saturation-value").textContent = `${saturation.value}%`;
  const contrasts = {
    bg: contrastRatio(state.colors.text, state.colors.bg),
    surface: contrastRatio(state.colors.text, state.colors.surface),
    primary: contrastRatio(readableOn(state.colors.primary), state.colors.primary),
    accent: contrastRatio(readableOn(state.colors.accent), state.colors.accent),
  };
  for (const cell of document.querySelectorAll("[data-contrast]")) {
    // 기준에 못 미치는 값이 반올림으로 4.5가 되지 않도록 내림합니다.
    const ratio = Math.floor(contrasts[cell.dataset.contrast] * 10) / 10;
    cell.textContent = `글자 대비 ${ratio.toFixed(1)}:1`;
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

  document.getElementById("warning").textContent = state.warning;
  const bgRatio = contrastRatio(state.colors.bg, state.colors.text);
  const surfaceRatio = contrastRatio(state.colors.surface, state.colors.text);
  document.getElementById("contrast-summary").textContent =
    `본문 대비 · 배경 ${bgRatio.toFixed(2)}:1 · 표면 ${surfaceRatio.toFixed(2)}:1 · 일반 텍스트 AA ${Math.min(bgRatio, surfaceRatio) >= 4.5 ? "충족" : "미달"}`;
}

function lockedColors() {
  const locked = {};
  for (const role of COLOR_ROLES) {
    if (state.locks[role]) locked[role] = state.colors[role];
  }
  return locked;
}

function updatePalette() {
  const palette = resolvePalette(state.recipe, lockedColors(), state.saturation);
  state.colors = palette.colors;
  state.warning = "";
  if (palette.lowTextContrast) {
    state.warning = "잠긴 색끼리 대비가 낮아 본문을 읽기 어렵습니다. 배경, 표면, 본문 중 하나의 잠금을 풀어 주세요.";
  } else if (palette.lowPrimaryContrast) {
    state.warning = "주요색이 배경이나 표면과 비슷해 버튼이 잘 보이지 않을 수 있습니다. 명도를 바꾸거나 새로 생성해 보세요.";
  }
}

function generate() {
  state.recipe = createRecipe(lockedColors(), state.saturation);
  updatePalette();
  state.fonts = generateFontPair(state.fonts, state.locks);
  render();
}

// 고른 색이 다음 생성에서 사라지지 않도록 주요색을 자동으로 잠급니다.
function pickPrimary() {
  state.colors.primary = picker.value.toUpperCase();
  setLock("primary", true);
  state.recipe = recolorRecipe(state.recipe, state.colors.primary, lockedColors(), state.saturation);
  updatePalette();
  render();
}

function changeSaturation() {
  state.saturation = Number(saturation.value) / 100;
  updatePalette();
  render();
}

function showView(name) {
  for (const button of document.querySelectorAll("[data-show]")) {
    button.setAttribute("aria-pressed", String(button.dataset.show === name));
  }
  for (const view of document.querySelectorAll("[data-view]")) {
    view.hidden = view.dataset.view !== name;
  }
  preview.scrollTop = 0;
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

async function copyText(text, successMessage) {
  let copied;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    copied = copyWithTextarea(text);
  }
  if (copied) {
    showToast(successMessage);
  } else {
    const field = document.createElement("textarea");
    field.className = "manual-copy";
    field.value = text;
    field.setAttribute("aria-label", "직접 복사할 내용");
    const previousFocus = document.activeElement;
    document.body.append(field);
    field.addEventListener("blur", () => field.remove(), { once: true });
    field.addEventListener("keydown", event => {
      if (event.key === "Escape") previousFocus?.focus();
    });
    field.focus();
    field.select();
    showToast("자동 복사에 실패했습니다. 선택된 내용을 직접 복사해 주세요.");
  }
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
picker.addEventListener("input", pickPrimary);
saturation.addEventListener("input", changeSaturation);
for (const button of document.querySelectorAll("[data-show]")) {
  button.addEventListener("click", () => showView(button.dataset.show));
}
document.getElementById("copy").addEventListener("click", () => copyText(buildCss(), "CSS를 복사했습니다."));
document.addEventListener("keydown", event => {
  if (event.code !== "Space" || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest("button, a, input, textarea, select, [contenteditable]")) return;
  event.preventDefault();
  generate();
});
generate();
