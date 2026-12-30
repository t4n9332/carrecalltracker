// Keep review progress in these checkboxes only. No VIN or form data is collected.
(function () {
  "use strict";
  var sheet = document.getElementById("buyer-checklist");
  if (!sheet) return;
  var items = sheet.querySelectorAll('label input[type="checkbox"]');
  var count = document.getElementById("buyer-count");
  var clear = document.getElementById("buyer-clear");
  var printButton = document.getElementById("buyer-print");

  function update() {
    var done = 0;
    items.forEach(function (item) { if (item.checked) done++; });
    count.textContent = done + " of " + items.length + " reviewed";
    clear.disabled = done === 0;
  }

  sheet.addEventListener("change", update);
  window.addEventListener("pageshow", update);
  clear.addEventListener("click", function () {
    items.forEach(function (item) { item.checked = false; });
    update();
    items[0].focus();
  });
  if (typeof window.print === "function") {
    printButton.hidden = false;
    printButton.addEventListener("click", function () { window.print(); });
  }
  update();
  sheet.querySelector(".buyer-tools").hidden = false;
})();
