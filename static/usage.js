// Optional buyer-page analytics. No third-party request until the reader opts in.
(function () {
  "use strict";
  const box = document.getElementById("usage-choice");
  const review = document.getElementById("usage-review");
  if (!box || !review) return;
  const id = box.dataset.id;
  const key = "crt-analytics-v1";
  const disabled = "ga-disable-" + id;
  const privacy = location.pathname === "/privacy/";
  const blocked = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
  let choice, running = false;
  try { choice = localStorage.getItem(key); } catch (_) { return; }
  if (blocked) return;
  function track() { window.dataLayer.push(arguments); }
  function enable() {
    if (running || privacy || location.hostname !== "carrecalltracker.com") return;
    running = true;
    window[disabled] = false;
    window.dataLayer = window.dataLayer || [];
    track("consent", "default", {analytics_storage:"granted", ad_storage:"denied", ad_user_data:"denied", ad_personalization:"denied"});
    track("js", new Date());
    track("config", id, {
      page_location: location.origin + location.pathname,
      page_referrer: "", allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_domain: "none", cookie_expires: 60 * 60 * 24 * 90, cookie_update: false
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.append(script);
  }
  function show() {
    box.hidden = choice === "no" || choice === "yes";
    review.hidden = !box.hidden;
    if (choice === "yes") enable();
  }
  function pick(value) {
    choice = value;
    try { localStorage.setItem(key, choice); } catch (_) { choice = "no"; }
    if (choice === "no") {
      window[disabled] = true;
      for (const name of ["_ga", "_ga_" + id.slice(2)]) {
        document.cookie = name + "=; Max-Age=0; path=/; Secure; SameSite=Lax";
      }
      if (running) { location.reload(); return; }
    }
    show();
  }
  review.addEventListener("click", () => { box.hidden = false; review.hidden = true; document.getElementById("usage-yes").focus(); });
  document.getElementById("usage-yes").addEventListener("click", () => pick("yes"));
  document.getElementById("usage-no").addEventListener("click", () => pick("no"));
  window.addEventListener("storage", e => {
    if (e.key === key || e.key === null) {
      if (e.newValue !== "yes" && running) { window[disabled] = true; location.reload(); }
      else { choice = e.newValue; show(); }
    }
  });
  const sent = new Set();
  const record = name => {
    if (!running || choice !== "yes" || sent.has(name)) return;
    sent.add(name);
    track("event", name, {send_to:id, page_location:location.origin + location.pathname});
  };
  document.addEventListener("change", e => {
    if (e.target.closest("#buyer-checklist input")) record("checklist_used");
    if (e.target.closest("#year-picker select")) record("years_compared");
  });
  document.addEventListener("click", e => {
    if (e.target.closest("#buyer-print")) record("checklist_print_requested");
    if (e.target.closest(".report-link")) record("history_partner_visit");
  }, true);
  show();
})();
