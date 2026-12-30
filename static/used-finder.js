(function () {
  "use strict";
  const input = document.getElementById("used-search");
  const sections = Array.from(document.querySelectorAll(".used-make"));
  const normalize = text => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const matches = sections.map(section => ({
    section, models: Array.from(section.querySelectorAll(".used-line"), row => ({
      row, makeModel: normalize(row.dataset.search),
      years: Array.from(row.querySelectorAll(".year-links a"))
    }))
  }));
  function filter() {
    const query = input.value.trim();
    const year = (query.match(/\b(?:19|20)\d{2}\b/) || [""])[0];
    const terms = query.replace(year, " ").split(/\s+/).map(normalize).filter(Boolean);
    let count = 0;
    for (const {section, models} of matches) {
      let found = 0;
      for (const {row, makeModel, years} of models) {
        const hit = terms.every(term => makeModel.includes(term));
        let shown = 0;
        for (const link of years) {
          link.hidden = !hit || !!year && link.textContent !== year;
          if (!link.hidden) shown++;
        }
        row.hidden = !shown;
        found += shown;
      }
      section.hidden = !found;
      section.open = !!query && !!found;
      count += found;
    }
    document.getElementById("used-result").textContent = query ? count.toLocaleString("en-US") + (count === 1 ? " checklist found" : " checklists found") : "";
    document.getElementById("used-empty").hidden = !!count;
  }
  input.addEventListener("input", filter);
  document.getElementById("used-clear").addEventListener("click", () => {
    input.value = ""; filter(); input.focus();
  });
  document.querySelector(".hub-controls").hidden = false;
  if (input.value) filter();
})();
