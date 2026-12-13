// Paste into the browser console while signed in to the Marka workspace.
// Visits each view and reports small text, WCAG contrast failures and
// controls smaller than Apple's 44pt minimum hit target.
(async (views = ["overview", "review", "results", "intake", "rubrics", "materials", "activity", "assessments"]) => {
  const lum = (c) => {
    const m = c.match(/[\d.]+/g);
    if (!m || (m[3] !== undefined && +m[3] < 0.99)) return null;
    const [r, g, b] = m.slice(0, 3).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const bg = (el) => {
    while (el) {
      const c = getComputedStyle(el).backgroundColor;
      const m = c.match(/[\d.]+/g);
      if (m && (m[3] === undefined || +m[3] > 0.95)) return c;
      el = el.parentElement;
    }
    return getComputedStyle(document.body).backgroundColor;
  };
  const report = {};
  for (const v of views) {
    location.hash = "#" + v;
    await new Promise((r) => setTimeout(r, 1800));
    const small = [], contrast = [], targets = [];
    for (const el of document.querySelectorAll(".ws *")) {
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ");
      const cs = getComputedStyle(el);
      if (!text || cs.display === "none" || el.closest(".sr-only")) continue;
      const fs = parseFloat(cs.fontSize);
      if (fs < 12) small.push(`${fs}px ${text.slice(0, 30)}`);
      const a = lum(cs.color), b = lum(bg(el));
      if (a != null && b != null && !el.closest("button:disabled")) {
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const large = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700);
        if (ratio < (large ? 3 : 4.5)) contrast.push(`${ratio.toFixed(2)} ${text.slice(0, 30)}`);
      }
    }
    for (const el of document.querySelectorAll(".ws button, .ws a, .ws input:not([type=checkbox]), .ws select")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height && ((r.width < 44 && r.height < 44) || r.height < 32))
        targets.push(`${Math.round(r.width)}x${Math.round(r.height)} ${(el.getAttribute("aria-label") || el.innerText || "").slice(0, 24)}`);
    }
    report[v] = { small, contrast, targets };
  }
  console.table(Object.fromEntries(Object.entries(report).map(([k, v]) => [k, { small: v.small.length, contrast: v.contrast.length, targets: v.targets.length }])));
  return report;
})();
