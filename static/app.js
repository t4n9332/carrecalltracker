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
      document.dispatchEvent(new CustomEvent("garage:year"));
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
  }).catch(function () {
    // 색인을 못 받으면 선택 상자가 말없이 잠긴 채로 남는다 → 다른 길을 알려준다
    msg.textContent = "Couldn't load the vehicle list. Reload the page, or pick your make under “Recall checks by make” below.";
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
  var codes, submission = 0;
  function lookupCode(code, out, requestId, nhtsaId, campaignPath) {
    out.textContent = "Checking manufacturer codes…";
    if (!codes) {
      codes = fetch("/static/campaigns.json").then(function (response) {
        if (!response.ok) throw new Error();
        return response.json();
      });
    }
    codes.then(function (index) {
      if (requestId !== submission) return;
      var matches = index[code];
      out.textContent = "";
      if (!Array.isArray(matches) || !matches.length) {
        if (campaignPath) {
          location.href = campaignPath;
          return;
        }
        out.textContent = "No matching code on file. Try the NHTSA number on the notice or check your VIN at NHTSA.";
        if (nhtsaId) {
          var official = document.createElement("a");
          official.href = "https://www.nhtsa.gov/recalls?nhtsaId=" + nhtsaId;
          official.textContent = "Find " + nhtsaId + " at NHTSA";
          out.append(" ", official);
        }
        return;
      }
      out.append("Check the vehicle and campaign against your notice.");
      if (campaignPath) {
        var exact = document.createElement("a");
        exact.href = campaignPath;
        exact.textContent = "NHTSA campaign " + nhtsaId;
        out.append(document.createElement("br"), exact);
      }
      matches.forEach(function (match) {
        var link = document.createElement("a");
        link.href = "/recall/" + match.id.toLowerCase() + "/";
        link.textContent = "Manufacturer code " + match.code + " — " + match.title;
        out.append(document.createElement("br"), link);
      });
    }).catch(function () {
      codes = null;
      if (requestId !== submission) return;
      if (campaignPath) location.href = campaignPath;
      else out.textContent = "The code list did not load. Try the official lookup below.";
    });
  }
  vform.addEventListener("submit", function (e) {
    e.preventDefault();
    // 붙여넣은 값의 공백·하이픈은 버린다 (1HG CM826-33A004352, 24V-744)
    var requestId = ++submission;
    var vin = $("vin").value.toUpperCase().replace(/[^A-Z0-9]/g, ""), out = $("vin-msg");
    // 리콜 통지서의 NHTSA 번호(24V-744, 24V744, 24V744000)면 그 리콜 페이지로 바로 간다
    var camp = /^(\d{2}[VETC])(\d{3})(\d{3})?$/.exec(vin);
    if (camp) {
      var id = (camp[1] + camp[2] + (camp[3] || "000")).toLowerCase();
      out.textContent = "Looking up recall " + id.toUpperCase() + "…";
      fetch("/recall/" + id + "/", { method: "HEAD" }).then(function (r) {
        if (requestId !== submission) return;
        // Some maker codes are also valid short NHTSA IDs for different recalls.
        var path = r.ok ? "/recall/" + id + "/" : "";
        if (path && camp[3]) { location.href = path; return; }
        lookupCode(vin, out, requestId, id.toUpperCase(), path);
      }).catch(function () { if (requestId === submission) out.textContent = "Couldn't look that up right now."; });
      return;
    }
    if (/^[A-Z0-9]{2,16}$/.test(vin)) {
      lookupCode(vin, out, requestId);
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
        if (requestId !== submission) return;
        var v = (j.Results || [])[0] || {}, mk = (v.Make || "").toUpperCase(), mo = (v.Model || "").toUpperCase(), y = v.ModelYear || "";
        if (!mk || !idx) throw 0;
        var name = [y, v.Make, v.Model].join(" ").replace(/\s+/g, " ").trim();
        if (!idx[mk]) { out.textContent = "That VIN decodes to a " + name + ". We don't track that make — use the official NHTSA lookup below."; return; }
        // A similar model name or another year is not a VIN match.
        var ms = idx[mk].m;
        var flat = function (s) { return s.replace(/[^A-Z0-9]/g, ""); };
        var keys = Object.keys(ms).filter(function (k) {
          return mo && flat(k) === flat(mo) && ms[k].y[y] !== undefined;
        });
        if (keys.length !== 1) {
          out.textContent = "Decoded as " + name + ". No exact model-year match on this site. Check your VIN at NHTSA or ";
          var a = document.createElement("a");
          a.href = "/" + idx[mk].s + "/";
          a.textContent = "see all " + idx[mk].t + " models";
          out.append(a, ".");
          return;
        }
        var key = keys[0];
        go(mk, key, y);
      })
      .catch(function () { clearTimeout(timer); if (requestId === submission) out.textContent = "Couldn't decode that VIN right now. Use the official NHTSA lookup below."; });
  });
})();
