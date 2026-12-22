// 홈: 연식·제조사·차종 선택 + VIN 해독 / 차종 페이지: 연식 필터. 서버 없이 브라우저에서만 돈다.
(function () {
  var $ = function (id) { return document.getElementById(id); };

  // ---- 차종 페이지: 연식 필터 ----
  var chips = document.querySelectorAll("[data-year-chip]");
  if (chips.length) {
    var cards = document.querySelectorAll("[data-years]");
    var pick = function (y) {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.yearChip === y ? "true" : "false"); });
      var shown = 0;
      cards.forEach(function (c) {
        var on = !y || (" " + c.dataset.years + " ").indexOf(" " + y + " ") >= 0;
        c.hidden = !on; if (on) shown++;
      });
      var n = $("year-count");
      if (n) n.textContent = y ? shown + " recall" + (shown === 1 ? "" : "s") + " cover the " + y + " model year." : "";
    };
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        var y = c.dataset.yearChip;
        history.replaceState(null, "", y ? "#y" + y : location.pathname + location.search);
        pick(y);
      });
    });
    // 주소의 #y2021 로 들어오면 그 연식만. 이 차종에 없는 연식이면 전체를 보여준다(0건 화면 방지)
    var fromHash = function (reset) {
      var m = /^#y(\d{4})$/.exec(location.hash);
      if (m && document.querySelector('[data-year-chip="' + m[1] + '"]')) pick(m[1]);
      else if (reset && (m || !location.hash)) pick("");
    };
    fromHash(false);
    window.addEventListener("hashchange", function () { fromHash(true); });
  }

  // ---- My Garage: 저장한 차종(localStorage, 이 기기에만). n = 마지막으로 본 리콜 수 → 홈에서 새 리콜 표시 ----
  var gLoad = function () { try { return JSON.parse(localStorage.getItem("garage") || "[]"); } catch (e) { return []; } };
  var gSave = function (g) { try { localStorage.setItem("garage", JSON.stringify(g)); } catch (e) {} };
  var sb = $("garage-save");
  if (sb) {
    var mk0 = sb.dataset.mk, mo0 = sb.dataset.mo, n0 = +sb.dataset.n;
    var paint = function () {
      var on = gLoad().some(function (v) { return v.mk === mk0 && v.mo === mo0; });
      sb.setAttribute("aria-pressed", on ? "true" : "false");
      sb.textContent = on ? "★ Saved in My Garage" : "☆ Save to My Garage";
      $("garage-note").textContent = on ? "New recalls for this model will be flagged on the home page. Saved on this device only." : "";
    };
    // 저장된 차종 페이지를 열면 "봤음" 처리 (바뀐 게 있을 때만 쓴다 — 저장한 적 없는 방문자의 localStorage 는 건드리지 않는다)
    if (!sb.dataset.keep) {
      var g0 = gLoad(), dirty = false;
      g0.forEach(function (v) { if (v.mk === mk0 && v.mo === mo0 && v.n !== n0) { v.n = n0; dirty = true; } });
      if (dirty) gSave(g0);
    }
    sb.hidden = false; paint();
    sb.addEventListener("click", function () {
      var g = gLoad(), had = g.length;
      g = g.filter(function (v) { return !(v.mk === mk0 && v.mo === mo0); });
      if (g.length === had) g.push({ mk: mk0, mo: mo0, n: n0 });
      gSave(g); paint();
    });
  }
  var gRender = function () {
    var box = $("garage"), ul = $("garage-list"), g = gLoad().filter(function (v) { return idx[v.mk] && idx[v.mk].m[v.mo] && idx[v.mk].m[v.mo].n; });
    if (!box) return;
    box.hidden = !g.length; ul.innerHTML = "";
    g.forEach(function (v) {
      var a = idx[v.mk], b = a.m[v.mo], li = document.createElement("li"), l = document.createElement("a");
      l.href = "/" + a.s + "/" + b.s + "/"; l.textContent = a.t + " " + b.t; li.append(l);
      var s = document.createElement("small"); s.className = "meta";
      s.textContent = b.n + " recall" + (b.n === 1 ? "" : "s") + " · newest " + new Date(b.d + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
      li.append(s);
      if (b.n > v.n) { var nw = document.createElement("span"); nw.className = "new"; nw.textContent = (b.n - v.n) + " new since your last visit"; li.append(nw); }
      var x = document.createElement("button"); x.type = "button"; x.textContent = "Remove"; x.setAttribute("aria-label", "Remove " + a.t + " " + b.t);
      x.addEventListener("click", function () { gSave(gLoad().filter(function (w) { return !(w.mk === v.mk && w.mo === v.mo); })); gRender(); });
      li.append(x); ul.append(li);
    });
  };

  // ---- 홈: 찾기 ----
  var form = $("finder");
  if (!form) return;
  var selY = $("f-year"), selMk = $("f-make"), selMo = $("f-model"), msg = $("f-msg"), idx = null;

  var fill = function (sel, items, label) {
    sel.innerHTML = "";
    sel.add(new Option(label, ""));
    items.forEach(function (it) { sel.add(new Option(it[1], it[0])); });
    sel.disabled = !items.length;
  };
  var modelsFor = function (mk, y) {
    var out = [], ms = idx[mk].m;
    Object.keys(ms).forEach(function (k) { if (!y || ms[k].y[y] !== undefined) out.push([k, ms[k].t]); });
    return out;
  };
  var go = function (mk, mo, y) {
    var a = idx[mk], b = a.m[mo];
    if (y && b.y[y] === 1) location.href = "/used/" + a.s + "/" + b.s + "/" + y + "/";
    else location.href = "/" + a.s + "/" + b.s + "/" + (y && b.y[y] !== undefined ? "#y" + y : "");
  };

  fetch("/static/index.json").then(function (r) { return r.json(); }).then(function (j) {
    idx = j.makes;
    fill(selY, j.years.slice().reverse().map(function (y) { return [y, y]; }), "Any year");
    fill(selMk, Object.keys(idx).map(function (k) { return [k, idx[k].t]; }), "Make");
    fill(selMo, [], "Model");
    gRender();
  }).catch(function () {
    // 색인을 못 받으면 선택 상자가 말없이 잠긴 채로 남는다 → 다른 길을 알려준다
    msg.textContent = "Couldn't load the vehicle list. Reload the page, or pick your make under “Browse by make” below.";
  });
  var refresh = function () { fill(selMo, selMk.value ? modelsFor(selMk.value, selY.value) : [], "Model"); };
  selMk.addEventListener("change", refresh);
  selY.addEventListener("change", refresh);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!idx) return;
    if (!selMk.value) { msg.textContent = "Pick a make first."; selMk.focus(); return; }
    if (!selMo.value) { location.href = "/" + idx[selMk.value].s + "/"; return; }
    go(selMk.value, selMo.value, selY.value);
  });

  // ---- 홈: VIN ----
  var vform = $("vin-form");
  vform.addEventListener("submit", function (e) {
    e.preventDefault();
    // 붙여넣은 값의 공백·하이픈은 버린다 (1HG CM826-33A004352, 24V-744)
    var vin = $("vin").value.toUpperCase().replace(/[^A-Z0-9]/g, ""), out = $("vin-msg");
    // 리콜 통지서의 NHTSA 번호(24V-744, 24V744, 24V744000)면 그 리콜 페이지로 바로 간다
    var camp = /^(\d{2}[VETC])(\d{3})(\d{3})?$/.exec(vin);
    if (camp) {
      var id = (camp[1] + camp[2] + (camp[3] || "000")).toLowerCase();
      out.textContent = "Looking up recall " + id.toUpperCase() + "…";
      fetch("/recall/" + id + "/", { method: "HEAD" }).then(function (r) {
        if (r.ok) { location.href = "/recall/" + id + "/"; return; }
        out.innerHTML = ""; out.append("We don't have recall " + id.toUpperCase() + " — we cover 2018 and newer passenger vehicles from 32 makes. ");
        var a = document.createElement("a"); a.href = "https://www.nhtsa.gov/recalls?nhtsaId=" + id.toUpperCase(); a.rel = "nofollow"; a.textContent = "Look it up at NHTSA"; out.append(a, ".");
      }).catch(function () { out.textContent = "Couldn't look that up right now."; });
      return;
    }
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) { out.textContent = "Enter a 17-character VIN (never contains I, O or Q) or an NHTSA recall number such as 24V744."; return; }
    out.textContent = "Decoding…";
    // 응답이 없으면 "Decoding…" 에서 멈춰 있지 않게 12초에서 끊는다
    var ctl = window.AbortController ? new AbortController() : null, timer = ctl && setTimeout(function () { ctl.abort(); }, 12000);
    fetch("https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/" + vin + "?format=json", ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(timer);
        var v = (j.Results || [])[0] || {}, mk = (v.Make || "").toUpperCase(), mo = (v.Model || "").toUpperCase(), y = v.ModelYear || "";
        if (!mk || !idx) throw 0;
        var name = [y, v.Make, v.Model].join(" ").replace(/\s+/g, " ").trim();
        if (!idx[mk]) { out.textContent = "That VIN decodes to a " + name + ". We don't track that make — use the official NHTSA lookup below."; return; }
        // 차종 이름 맞추기: 기호·공백 차이는 무시(CR-V = CRV). 정확히 같은 게 없으면 앞부분이 같은 것 중
        // 그 연식 리콜이 있는 차종을 먼저, 그다음 이름 길이가 가장 가까운 것.
        // 해독 결과에 차종이 비어 있으면(mo === "") 맞추지 않는다 — 예전엔 "" 가 모든 이름의 앞부분이라 첫 차종으로 잘못 보냈다.
        var ms = idx[mk].m, keys = Object.keys(ms), flat = function (s) { return s.replace(/[^A-Z0-9]/g, ""); }, fmo = flat(mo);
        var key = fmo && keys.filter(function (k) { return flat(k) === fmo; })[0];
        if (!key && fmo) {
          key = keys.filter(function (k) { var fk = flat(k); return fk.indexOf(fmo) === 0 || fmo.indexOf(fk) === 0; })
            .sort(function (a, b) {
              return (ms[b].y[y] !== undefined) - (ms[a].y[y] !== undefined) ||
                     Math.abs(flat(a).length - fmo.length) - Math.abs(flat(b).length - fmo.length);
            })[0];
        }
        if (!key) {
          out.innerHTML = ""; out.append("That VIN decodes to a " + name + ". " + (fmo ? "We have no recalls on file for that model — " : "We couldn't tell which model it is — "));
          var a = document.createElement("a"); a.href = "/" + idx[mk].s + "/"; a.textContent = "see all " + idx[mk].t + " models"; out.append(a, "."); return;
        }
        go(mk, key, y);
      })
      .catch(function () { clearTimeout(timer); out.textContent = "Couldn't decode that VIN right now. Use the official NHTSA lookup below."; });
  });
})();
