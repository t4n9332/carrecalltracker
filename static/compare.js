// Use the same records as the all-years table and the unfiltered recall list.
(function () {
  "use strict";
  const picker = document.getElementById("year-picker");
  if (!picker) return;
  const records = document.getElementById("year-records");
  const rows = new Map(Array.from(records.tBodies[0].rows, row => [row.dataset.modelYear, row]));
  const metrics = records.querySelectorAll("[data-metric]");
  const selects = Array.from(picker.querySelectorAll("select"));
  const years = Array.from(rows.keys()).sort().reverse();
  const checklist = year => rows.get(year).querySelector("a");
  const campaigns = Array.from(document.querySelectorAll("article[data-years]"), card => ({
    years: card.dataset.years.split(" "),
    system: card.dataset.system,
    link: card.querySelector("h2 a"),
    warning: [card.hasAttribute("data-stop") && "Do not drive",
              card.hasAttribute("data-outside") && "Park outside"].filter(Boolean).join(" / ")
  }));
  const params = new URLSearchParams(location.search);
  const filtered = () => document.querySelector('[data-year-chip][aria-pressed="true"]')?.dataset.yearChip;
  const preferred = years.filter(checklist);
  const requested = params.get("year");
  const first = filtered() || (rows.has(requested) ? requested : preferred[0] || years[0]);
  const other = params.get("vs");
  const alternatives = preferred.some(year => year !== first) ? preferred : years;
  const second = rows.has(other) && other !== first ? other :
    alternatives.filter(year => year !== first).sort((a, b) => Math.abs(a - first) - Math.abs(b - first))[0];
  const pair = [first, second];

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function systems(year) {
    const counts = new Map();
    campaigns.forEach(c => {
      if (c.years.includes(year)) counts.set(c.system, (counts.get(c.system) || 0) + 1);
    });
    const list = document.createElement("ul");
    Array.from(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "en"))
      .slice(0, 2).forEach(([name, n]) => list.append(element("li", name + " (" + n + ")")));
    return list;
  }

  function render() {
    const [a, b] = pair;
    selects.forEach((select, i) => { select.value = pair[i]; });
    const body = picker.querySelector("tbody");
    body.replaceChildren();
    function addRow(label, content) {
      const row = body.insertRow();
      const title = element("th", label);
      title.scope = "row";
      row.append(title);
      pair.forEach(year => row.insertCell().append(content(year)));
    }
    metrics.forEach(th => {
      addRow(th.dataset.metric, year => rows.get(year).cells[th.cellIndex].textContent);
    });
    addRow("Top recalled systems", systems);
    if (pair.some(checklist)) {
      addRow("Before you buy", year => {
        const link = checklist(year);
        if (!link) return "No checklist yet";
        const button = link.cloneNode(false);
        button.textContent = year + " checklist";
        return button;
      });
    }

    const warnings = document.getElementById("year-warnings");
    warnings.replaceChildren();
    const groups = [[], [], []];
    campaigns.forEach(c => {
      const matches = pair.filter(year => c.years.includes(year));
      if (!matches.length) return;
      const group = matches.length === 2 ? 0 : pair.indexOf(matches[0]) + 1;
      groups[group].push(c);
      if (c.warning) {
        const p = element("p", "");
        p.className = "warn";
        p.append(element("strong", matches.join(" & ") + " · " + c.warning), " ", c.link.cloneNode(true));
        warnings.append(p);
      }
    });
    const overlap = document.getElementById("year-overlap");
    overlap.replaceChildren(element("h3", "Which recalls overlap?"),
      element("p", "These groups compare only the two selected years. Open a group to see its campaigns."));
    ["Both years", a + " only", b + " only"].forEach((label, i) => {
      const group = groups[i];
      if (!group.length) return;
      const details = document.createElement("details");
      const list = document.createElement("ul");
      group.forEach(c => {
        const item = document.createElement("li");
        item.append(c.link.cloneNode(true));
        list.append(item);
      });
      details.append(element("summary", label + " (" + group.length + ")"), list);
      overlap.append(details);
    });
    const shared = groups[0].length;
    const urgent = warnings.childElementCount;
    document.getElementById("year-summary").textContent =
      "Comparing " + a + " and " + b + ". " + shared + " shared campaign" +
      (shared === 1 ? "" : "s") + ". " + urgent + " campaign" + (urgent === 1 ? "" : "s") +
      " with an urgent advisory.";
  }

  // Selecting the year in the opposite column swaps the pair.
  function change(index, year) {
    if (!rows.has(year) || year === pair[index]) return;
    if (year === pair[1 - index]) pair[1 - index] = pair[index];
    pair[index] = year;
    render();
    const url = new URL(location.href);
    url.searchParams.set("year", pair[0]);
    url.searchParams.set("vs", pair[1]);
    url.hash = "year-comparison";
    history.replaceState(history.state, "", url);
  }
  selects.forEach((select, i) => select.addEventListener("change", () => change(i, select.value)));
  document.querySelector(".year-jump a").addEventListener("click", () => change(0, filtered()));
  render();
  picker.hidden = false;
})();
