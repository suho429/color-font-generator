// 색상 생성과 대비 계산. 화면(DOM)과 무관한 순수 함수만 둡니다.

const COLOR_ROLES = ["bg", "surface", "text", "primary", "accent"];
const TEXT_CONTRAST = 4.5; // WCAG AA 본문 기준
const PRIMARY_CONTRAST = 3; // 버튼이 배경에 묻히지 않는 기준
const ACCENT_CONTRAST = 1.5; // 강조색은 면으로만 쓰므로 밝은 노랑 계열도 허용

// 주요색을 기준으로 강조색이 놓일 색상환 각도
const HARMONIES = {
  complementary: [180],
  analogous: [30, -30],
  triadic: [120, -120],
};

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const light = l / 100;
  const a = sat * Math.min(light, 1 - light);
  const channel = (n) => {
    const k = (n + hue / 30) % 12;
    const value = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function hexToHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;
  if (delta === 0) return { h: 0, s: 0, l: l * 100 };
  let h;
  if (max === r) h = (60 * ((g - b) / delta) + 360) % 360;
  else if (max === g) h = 60 * ((b - r) / delta) + 120;
  else h = 60 * ((r - g) / delta) + 240;
  return { h, s: (delta / (1 - Math.abs(2 * l - 1))) * 100, l: l * 100 };
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function minContrast(hex, others) {
  return Math.min(...others.map((other) => contrastRatio(hex, other)));
}

function readableOn(hex) {
  return contrastRatio(hex, "#FFFFFF") >= contrastRatio(hex, "#000000") ? "#FFFFFF" : "#000000";
}

// 원하는 명도에서 가장 가까우면서 기준을 만족하는 색을 찾습니다.
// 최대 101단계만 살피고, 불가능하면 대비가 가장 높은 색을 돌려주므로 항상 끝납니다.
// 대비는 반올림 오차가 없도록 최종 HEX 값으로 계산합니다.
function fitLightness(h, s, l, others, target) {
  if (others.length === 0) return hslToHex(h, s, l);
  let best = null;
  let bestRatio = 0;
  for (let step = 0; step <= 100; step += 1) {
    for (const light of [l - step, l + step]) {
      if (light < 0 || light > 100) continue;
      const hex = hslToHex(h, s, light);
      const ratio = minContrast(hex, others);
      if (ratio >= target) return hex;
      if (ratio > bestRatio) {
        best = hex;
        bestRatio = ratio;
      }
    }
  }
  return best;
}

// 잠긴 색이 있으면 그 색과 어울리는 쪽으로 밝은/어두운 테마를 정합니다.
function chooseDarkMode(locked) {
  const isDark = (hex) => luminance(hex) < 0.18;
  if (locked.bg) return isDark(locked.bg);
  if (locked.surface) return isDark(locked.surface);
  if (locked.text) return !isDark(locked.text);

  const dark = Math.random() < 0.3;
  const fill = locked.primary ?? locked.accent; // 버튼에 쓰는 주요색을 우선합니다.
  if (!fill) return dark;
  const target = locked.primary ? PRIMARY_CONTRAST : ACCENT_CONTRAST;
  const [chosen, other] = dark ? ["#2A2A2A", "#F0F0F0"] : ["#F0F0F0", "#2A2A2A"];
  const score = contrastRatio(fill, chosen);
  const keep = score >= target || score >= contrastRatio(fill, other);
  return keep ? dark : !dark;
}

// 채도 배율을 되돌려 저장해야, 잠금을 푼 뒤 조정해도 색이 튀지 않습니다.
function toBaseHsl(hex, saturation) {
  const { h, s, l } = hexToHsl(hex);
  return { h, s: saturation > 0 ? s / saturation : s, l };
}

// 새 조합의 재료(역할별 색조·채도·명도)를 무작위로 뽑습니다.
// 무작위는 여기서만 일어나므로, 이후 미세 조정은 같은 재료로 다시 계산할 수 있습니다.
// locked: { bg: "#...", ... } 형태로 잠긴 색만 전달합니다. saturation: 1이 기본 배율입니다.
function createRecipe(locked, saturation) {
  const offset = pickRandom(pickRandom(Object.values(HARMONIES)));
  let hue = randomBetween(0, 360);
  if (locked.primary) hue = hexToHsl(locked.primary).h;
  else if (locked.accent) hue = hexToHsl(locked.accent).h - offset;

  // 배경, 표면, 본문은 한 계열로 보이도록 잠긴 바탕색의 색조를 따릅니다.
  const ground = locked.bg ?? locked.surface;
  const groundHue = ground ? hexToHsl(ground).h : hue;
  const dark = chooseDarkMode(locked);
  const roll = (h, s, l) => ({ h, s: randomBetween(...s), l: randomBetween(...l) });
  const base = {
    bg: roll(groundHue, [15, 45], dark ? [7, 11] : [94, 97]),
    surface: roll(groundHue, [12, 30], dark ? [14, 18] : [99, 100]),
    text: roll(groundHue, [12, 30], dark ? [90, 95] : [10, 17]),
    primary: roll(hue, [50, 80], dark ? [58, 70] : [34, 50]),
    accent: roll(hue + offset, [65, 90], [55, 68]),
  };
  for (const role of Object.keys(locked)) base[role] = toBaseHsl(locked[role], saturation);
  return { offset, base };
}

// 사용자가 고른 주요색에 맞춰, 잠기지 않은 색의 색조만 옮깁니다.
function recolorRecipe(recipe, primaryHex, locked, saturation) {
  const primary = toBaseHsl(primaryHex, saturation);
  // 회색에는 색조가 없으므로 직전 색조를 유지합니다.
  if (primary.s === 0) primary.h = recipe.base.primary.h;
  const base = { ...recipe.base, primary };
  if (!locked.bg && !locked.surface) {
    for (const role of ["bg", "surface", "text"]) {
      if (!locked[role]) base[role] = { ...base[role], h: primary.h };
    }
  }
  if (!locked.accent) base.accent = { ...base.accent, h: primary.h + recipe.offset };
  return { ...recipe, base };
}

// 재료를 실제 HEX로 바꿉니다. 같은 입력이면 항상 같은 결과가 나옵니다.
function resolvePalette(recipe, locked, saturation) {
  const colors = { ...locked };
  const fit = (role, others, target) => {
    const { h, s, l } = recipe.base[role];
    return fitLightness(h, Math.min(100, s * saturation), l, others, target);
  };

  // 배경 → 본문 → 주요색 순으로, 앞에서 정해진 색에 맞춰 다음 색을 정합니다.
  const lockedText = locked.text ? [locked.text] : [];
  colors.bg ??= fit("bg", lockedText, TEXT_CONTRAST);
  colors.surface ??= fit("surface", lockedText, TEXT_CONTRAST);
  const grounds = [colors.bg, colors.surface];
  colors.text ??= fit("text", grounds, TEXT_CONTRAST);
  colors.primary ??= fit("primary", grounds, PRIMARY_CONTRAST);
  colors.accent ??= fit("accent", grounds, ACCENT_CONTRAST);

  return {
    colors,
    lowTextContrast: minContrast(colors.text, grounds) < TEXT_CONTRAST,
    lowPrimaryContrast: minContrast(colors.primary, grounds) < PRIMARY_CONTRAST,
  };
}
