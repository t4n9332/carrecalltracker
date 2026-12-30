// My Garage stores only model identifiers, years, campaign IDs and notification choices.
// Download the same public index for every visitor who has saved a vehicle.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const save = $("garage-save"), note = $("garage-note"), list = $("garage-list");
  if (!list && !save) return;
  const toggle = $("garage-toggle"), preference = "garageBrowserAlerts";
  const supportsAlerts = "Notification" in window && window.isSecureContext;
  const hour = 3600000;
  let index, checking = false, lastCheck = 0;

  function load() {
    try {
      const cars = JSON.parse(localStorage.getItem("garage") || "[]");
      if (!Array.isArray(cars)) return [];
      return cars.filter(c => c && typeof c.mk === "string" && typeof c.mo === "string" &&
        (!c.year || /^\d{4}$/.test(c.year)));
    } catch (e) { return []; }
  }
  function store(cars) {
    try {
      if (cars.length) localStorage.setItem("garage", JSON.stringify(cars));
      else {
        localStorage.removeItem("garage");
        localStorage.removeItem(preference);
      }
      return true;
    } catch (e) {
      ($("garage-status") || note).textContent = "Couldn't save changes. Check that this browser allows site storage.";
      return false;
    }
  }
  function optedIn() {
    try { return localStorage.getItem(preference) === "on"; } catch (e) { return false; }
  }
  function same(a, b) {
    return a.mk === b.mk && a.mo === b.mo && (a.year || "") === (b.year || "");
  }
  function vehicle() {
    const chip = document.querySelector('[data-year-chip][aria-pressed="true"]');
    return { mk: save.dataset.mk, mo: save.dataset.mo,
      year: save.dataset.year || (chip && chip.dataset.yearChip) || "" };
  }
  function pageCampaigns(car) {
    if (save.dataset.campaigns) return save.dataset.campaigns.trim().split(/\s+/);
    const ids = [];
    document.querySelectorAll("article[data-years]").forEach(card => {
      if (car.year && !card.dataset.years.split(" ").includes(car.year)) return;
      const link = card.querySelector('a[href^="/recall/"]');
      const match = link && /^\/recall\/([a-z0-9]+)\/$/i.exec(link.getAttribute("href"));
      if (match) ids.push(match[1].toUpperCase());
    });
    return ids;
  }
  function paintSave() {
    if (!save) return;
    const car = vehicle(), saved = load().some(c => same(c, car));
    const scope = car.year || "all years";
    save.hidden = false;
    save.setAttribute("aria-pressed", String(saved));
    save.textContent = (saved ? "★ Saved in My Garage" : "☆ Save to My Garage") + " · " + scope;
    note.textContent = "";
    if (saved) {
      const link = document.createElement("a");
      link.href = "/#garage";
      link.textContent = "View My Garage and manage recall alerts";
      note.append("Saved on this device. ", link);
    }
  }
  if (save) {
    note.setAttribute("role", "status");
    paintSave();
    document.addEventListener("garage:year", paintSave);
    save.addEventListener("click", () => {
      const car = vehicle(), cars = load(), rest = cars.filter(c => !same(c, car));
      if (rest.length === cars.length) {
        car.seen = pageCampaigns(car);
        if (!car.seen.length) {
          note.textContent = "No campaigns found for this selection. Please reload the page.";
          return;
        }
        rest.push(car);
      }
      if (store(rest)) { paintSave(); check(); }
    });
  }

  function matches(car) {
    const model = index && index[car.mk] && index[car.mk][car.mo];
    const rows = model && Array.isArray(model.rows) ?
      model.rows.filter(row => !car.year || row.slice(2).includes(car.year)) : [];
    const seen = new Set(Array.isArray(car.seen) ? car.seen : []);
    return { model, rows, pending: Array.isArray(car.seen) ? rows.filter(row => !seen.has(row[0])) : [] };
  }
  function element(tag, text, css) {
    const el = document.createElement(tag);
    if (css) el.className = css;
    el.textContent = text;
    return el;
  }
  function button(label, name, action) {
    const btn = element("button", label);
    btn.type = "button";
    btn.setAttribute("aria-label", label + " for " + name);
    btn.addEventListener("click", action);
    return btn;
  }
  function drawCar(car) {
    const { model, rows, pending } = matches(car);
    const name = (car.year ? car.year + " " : "") + (model && model.name || car.mk + " " + car.mo);
    const li = document.createElement("li"), info = element("div", "", "garage-car");
    const title = element("strong", name);
    if (model && rows.length) {
      const link = element("a", name);
      link.href = model.url + (car.year ? "#y" + car.year : "");
      title.replaceChildren(link);
    }
    info.append(title);
    const newest = rows.length && new Date(rows[0][1] + "T12:00:00").toLocaleDateString("en-US",
      { year: "numeric", month: "short", day: "numeric" });
    info.append(element("small", rows.length ?
      (car.year ? "" : "All years · ") + rows.length + (rows.length === 1 ? " recall" : " recalls") +
        " · newest " + newest :
      (index ? "No matching data. Check your VIN at NHTSA." : "Waiting for recall data."), "meta"));
    li.append(info);
    if (pending.length || car.review) {
      const updates = element("div", "", "garage-updates");
      if (pending.length) {
        updates.append(element("span", pending.length + " new to My Garage", "new"), " ");
        pending.forEach(([id]) => {
          const link = element("a", id);
          link.href = "/recall/" + id.toLowerCase() + "/";
          updates.append(link);
        });
      }
      if (car.review) updates.append("The count changed since your previous visit. Review the full list.");
      li.append(updates, button("Mark as read", name, () => {
        const cars = load(), current = cars.find(c => same(c, car));
        if (!current) return;
        current.seen = [...new Set((current.seen || []).concat(rows.map(row => row[0])))];
        delete current.review;
        delete current.sent;
        if (store(cars)) render();
      }));
    }
    li.append(button("Remove", name, () => {
      if (store(load().filter(c => !same(c, car)))) render();
    }));
    return li;
  }
  function render() {
    paintSave();
    if (!list) return;
    const cars = load(), enabled = optedIn();
    $("garage-empty").hidden = !!cars.length;
    list.hidden = $("garage-controls").hidden = !cars.length;
    list.replaceChildren(...cars.map(drawCar));
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.textContent = enabled ? "Turn off browser alerts" : "Turn on browser alerts";
    toggle.disabled = !enabled && (!supportsAlerts || Notification.permission === "denied" || !index);
    $("garage-permission").textContent = !supportsAlerts ? "Browser alerts are unavailable here. New matches still appear in My Garage." :
      Notification.permission === "denied" ? "This browser blocks notifications. You can change this in site settings." :
      enabled ? "Browser alerts are on for your saved vehicles." : "";
    if (!cars.length) $("garage-status").textContent = "";
  }

  function notify(ids) {
    // Group overlapping years and models into one notification. A shared tag also
    // lets supporting browsers replace simultaneous notices from different tabs.
    try {
      const alert = new Notification("Car Recall Tracker", {
        body: ids.size + (ids.size === 1 ? " new campaign matches " : " new campaigns match ") +
          "My Garage. Check your VIN at NHTSA to confirm.",
        tag: "garage-recalls", icon: "/static/icon-180.png"
      });
      alert.onclick = () => { alert.close(); window.focus(); location.href = "/#garage"; };
      return true;
    } catch (e) {
      // Some phones expose permission APIs but cannot show desktop notifications.
      try { localStorage.removeItem(preference); } catch (_) {}
      return false;
    }
  }
  function sync() {
    const cars = load(), ids = new Set();
    const send = optedIn() && supportsAlerts && Notification.permission === "granted";
    let changed = false;
    for (const car of cars) {
      const { rows, pending } = matches(car);
      if (!rows.length) continue;
      if (!Array.isArray(car.seen)) {
        // The old format saved only a count. Never announce the whole back catalog.
        if (car.n !== rows.length) car.review = true;
        car.seen = rows.map(row => row[0]);
        delete car.n;
        changed = true;
      }
      if (send) {
        for (const [id, date] of pending) {
          if ((car.sent || []).includes(id)) continue;
          // Historical backfills stay visible in My Garage without a system alert.
          if (Date.parse(date) < Date.now() - 60 * 24 * hour) continue;
          ids.add(id);
          (car.sent || (car.sent = [])).push(id);
        }
      }
    }
    if (!ids.size && !changed) return true;
    if (!store(cars)) return false;
    return !ids.size || notify(ids);
  }
  async function check() {
    if (checking || !load().length || (!list && !optedIn())) return;
    checking = true;
    try {
      const response = await fetch("/static/garage.json", { cache: "no-cache" });
      if (!response.ok) throw Error("Unavailable");
      const data = await response.json();
      if (!data || typeof data !== "object" || !Object.keys(data).length) throw Error("Empty index");
      index = data;
      const ok = navigator.locks ? await navigator.locks.request("garage-notify", sync) : sync();
      lastCheck = Date.now();
      render();
      if (list && ok) $("garage-status").textContent = "Checked for updates at " +
        new Date(lastCheck).toLocaleTimeString("en-US", {hour: "numeric", minute: "2-digit"}) + ".";
      if (!ok && list && !optedIn()) $("garage-permission").textContent =
        "Browser alerts couldn't start. Use NHTSA emails for updates outside this site.";
    } catch (e) {
      if (list) $("garage-status").textContent = "Couldn’t refresh My Garage. Try reloading or check NHTSA directly.";
    } finally { checking = false; }
  }

  if (toggle) {
    toggle.addEventListener("click", async () => {
      const status = $("garage-permission");
      try {
        if (optedIn()) {
          localStorage.removeItem(preference);
          render();
          status.textContent = "Browser alerts are off. My Garage still shows new matches here.";
          return;
        }
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          render();
          status.textContent = "Alerts are off. Allow notifications in your browser to turn them on.";
          return;
        }
        const cars = load();
        if (!cars.length) return;
        // Opt-in applies to future matches, not unread notices already in the list.
        for (const car of cars) car.sent = matches(car).pending.map(row => row[0]);
        if (!store(cars)) return;
        localStorage.setItem(preference, "on");
        render();
      } catch (e) {
        status.textContent = "Couldn’t enable alerts. Check your browser’s notification and storage settings.";
      }
    });
  }
  window.addEventListener("storage", event => {
    if (event.key && !["garage", preference].includes(event.key)) return;
    render();
    if (!index) check();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) { render(); check(); } });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - lastCheck >= hour) check();
  });
  window.setInterval(check, hour);
  render();
  check();
})();
