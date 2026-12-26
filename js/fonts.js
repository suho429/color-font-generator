// 한글을 지원하는 Google Fonts 글꼴과, 직접 고른 제목·본문 조합입니다.
// weights가 비어 있으면 굵기가 400 하나뿐인 글꼴입니다.

const FONTS = {
  "Noto Sans KR": { weights: [400, 700], fallback: "sans-serif" },
  "IBM Plex Sans KR": { weights: [400, 700], fallback: "sans-serif" },
  "Gothic A1": { weights: [400, 700], fallback: "sans-serif" },
  "Nanum Gothic": { weights: [400, 700], fallback: "sans-serif" },
  "Gowun Dodum": { weights: [], fallback: "sans-serif" },
  "Orbit": { weights: [], fallback: "sans-serif" },
  "Noto Serif KR": { weights: [400, 700], fallback: "serif" },
  "Nanum Myeongjo": { weights: [400, 700], fallback: "serif" },
  "Gowun Batang": { weights: [400, 700], fallback: "serif" },
  "Hahmlet": { weights: [400, 700], fallback: "serif" },
  "Song Myung": { weights: [], fallback: "serif" },
  "Diphylleia": { weights: [], fallback: "serif" },
  "Black Han Sans": { weights: [], fallback: "sans-serif" },
  "Do Hyeon": { weights: [], fallback: "sans-serif" },
  "Gasoek One": { weights: [], fallback: "sans-serif" },
  "Gugi": { weights: [], fallback: "sans-serif" },
  "Jua": { weights: [], fallback: "sans-serif" },
  "Bagel Fat One": { weights: [], fallback: "sans-serif" },
  "Sunflower": { weights: [500, 700], fallback: "sans-serif" },
};

const FONT_PAIRS = [
  { mood: "modern", heading: "Gothic A1", body: "Noto Sans KR" },
  { mood: "modern", heading: "IBM Plex Sans KR", body: "Noto Sans KR" },
  { mood: "modern", heading: "Noto Sans KR", body: "IBM Plex Sans KR" },
  { mood: "modern", heading: "Noto Sans KR", body: "Gowun Dodum" },
  { mood: "modern", heading: "Gowun Dodum", body: "Noto Sans KR" },
  { mood: "modern", heading: "Orbit", body: "IBM Plex Sans KR" },
  { mood: "classic", heading: "Noto Serif KR", body: "Noto Sans KR" },
  { mood: "classic", heading: "Noto Serif KR", body: "Gowun Batang" },
  { mood: "classic", heading: "Nanum Myeongjo", body: "Nanum Gothic" },
  { mood: "classic", heading: "Gowun Batang", body: "Gowun Dodum" },
  { mood: "classic", heading: "Hahmlet", body: "Gothic A1" },
  { mood: "classic", heading: "Song Myung", body: "Gowun Batang" },
  { mood: "classic", heading: "Diphylleia", body: "Noto Serif KR" },
  { mood: "impact", heading: "Black Han Sans", body: "Noto Sans KR" },
  { mood: "impact", heading: "Do Hyeon", body: "Nanum Gothic" },
  { mood: "impact", heading: "Gasoek One", body: "IBM Plex Sans KR" },
  { mood: "impact", heading: "Gugi", body: "Gothic A1" },
  { mood: "playful", heading: "Jua", body: "Gowun Dodum" },
  { mood: "playful", heading: "Bagel Fat One", body: "Nanum Gothic" },
  { mood: "playful", heading: "Sunflower", body: "Gowun Dodum" },
];

// current: { heading, body } 또는 null, locks: { heading, body } 잠금 여부
function generateFontPair(current, locks) {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const toPair = ({ heading, body }) => ({ heading, body });

  if (!current) return toPair(pick(FONT_PAIRS));
  if (locks.heading && locks.body) return { ...current };

  if (!locks.heading && !locks.body) {
    return toPair(pick(FONT_PAIRS.filter(
      (pair) => pair.heading !== current.heading || pair.body !== current.body
    )));
  }

  const fixed = locks.heading ? "heading" : "body";
  const free = locks.heading ? "body" : "heading";
  const withFixed = FONT_PAIRS.filter((pair) => pair[fixed] === current[fixed]);
  const others = withFixed.filter((pair) => pair[free] !== current[free]);
  if (others.length > 0) return toPair(pick(others));

  // 다른 조합이 없으면 분위기가 같은 조합에서 나머지 글꼴만 빌려옵니다.
  const moods = withFixed.map((pair) => pair.mood);
  const similar = FONT_PAIRS.filter((pair) =>
    moods.includes(pair.mood) && pair[free] !== current[free] && pair[free] !== current[fixed]
  );
  return { [fixed]: current[fixed], [free]: pick(similar)[free] };
}

function headingWeight(family) {
  return FONTS[family].weights.includes(700) ? 700 : 400;
}

function fontStack(family) {
  return `"${family}", ${FONTS[family].fallback}`;
}

function fontUrl(families) {
  const query = families.map((family) => {
    const { weights } = FONTS[family];
    const name = family.replaceAll(" ", "+");
    return `family=${name}${weights.length ? `:wght@${weights.join(";")}` : ""}`;
  });
  return `https://fonts.googleapis.com/css2?${query.join("&")}&display=swap`;
}
