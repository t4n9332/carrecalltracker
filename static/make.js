// The complete directory is in HTML. Only filter it on the device.
(function () {
  "use strict";
  const byId = id => document.getElementById(id);
  const query = byId("model-filter");
  const year = byId("make-year");
  const status = byId("make-count");
  const normal = text => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const models = Array.from(byId("make-models").children, item => ({
    item, name: normal(item.dataset.model), years: item.dataset.listed.split(" "),
    link: item.querySelector("a"), label: item.querySelector("small"),
    summary: item.querySelector("small").textContent
  }));

  function filter() {
    const term = normal(query.value);
    const y = year.value;
    let count = 0;
    for (const model of models) {
      const visible = model.name.includes(term) && (!y || model.years.includes(y));
      model.item.hidden = !visible;
      if (!visible) continue;
      count++;
      model.link.hash = y && model.years.length > 1 ? "y" + y : "";
      model.label.textContent = y ? y + " recalls on file" : model.summary;
    }
    status.textContent = count
      ? count + (count === 1 ? " model" : " models") + (y ? " with campaigns on file for " + y + "." : " with recalls on file.")
      : "No match in our records. Try another year or check your VIN at NHTSA above.";
  }
  query.addEventListener("input", filter);
  year.addEventListener("change", filter);
  byId("make-reset").addEventListener("click", () => {
    year.value = query.value = "";
    filter();
    query.focus();
  });
  byId("make-filter").hidden = false;
  filter();
  window.addEventListener("pageshow", filter);
})();
