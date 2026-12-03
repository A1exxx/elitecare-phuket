(function () {
  "use strict";

  var I18N = window.EC_I18N;
  var STORE_KEY = "ec_lang";
  var WA = "https://wa.me/77058864715";

  /* ---------- language ---------- */
  function supported(code) {
    return I18N.langs.some(function (l) { return l.code === code; });
  }

  // Static language pages (/, /ru/, /th/, /zh/) carry data-page-lang and
  // <link rel=alternate hreflang> to their siblings.
  function altUrl(code) {
    var l = document.querySelector('link[rel="alternate"][hreflang="' + (code === "zh" ? "zh-Hans" : code) + '"]');
    return l ? l.href : null;
  }

  function detectLang() {
    var pl = document.documentElement.getAttribute("data-page-lang");
    if (pl && supported(pl)) {
      var want = null;
      var qq = new URLSearchParams(window.location.search).get("lang");
      if (qq && supported(qq) && qq !== pl) want = qq;
      else if (pl === "en" && !qq) {
        var sv = null;
        try { sv = localStorage.getItem(STORE_KEY); } catch (e) { /* private mode */ }
        var nv = (navigator.language || "en").toLowerCase().slice(0, 2);
        want = supported(sv) ? sv : (supported(nv) ? nv : null);
        if (want === "en") want = null;
      }
      if (want) { var u = altUrl(want); if (u) window.location.replace(u); }
      return pl;
    }
    var q = new URLSearchParams(window.location.search).get("lang");
    if (q && supported(q)) return q;
    try {
      var saved = localStorage.getItem(STORE_KEY);
      if (saved && supported(saved)) return saved;
    } catch (e) { /* private mode */ }
    var nav = (navigator.language || "en").toLowerCase();
    if (nav.indexOf("ru") === 0) return "ru";
    if (nav.indexOf("th") === 0) return "th";
    if (nav.indexOf("zh") === 0) return "zh";
    return "en";
  }

  var lang = detectLang();
  function t(key) {
    var d = I18N.dict[lang] || I18N.dict.en;
    return d[key] || I18N.dict.en[key] || key;
  }

  function applyLang(code) {
    lang = code;
    var htmlLang = code === "zh" ? "zh-CN" : code;
    document.documentElement.lang = htmlLang;
    document.documentElement.setAttribute("data-lang", code);

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });

    // data-i18n-attr="attrName:key" (supports several, comma separated)
    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(",").forEach(function (pair) {
        var bits = pair.split(":");
        if (bits.length === 2) el.setAttribute(bits[0].trim(), t(bits[1].trim()));
      });
    });

    var current = document.getElementById("lang-current");
    var meta = I18N.langs.filter(function (l) { return l.code === code; })[0];
    if (current && meta) current.textContent = meta.short;

    document.querySelectorAll("#lang-menu [role=option]").forEach(function (opt) {
      opt.setAttribute("aria-selected", String(opt.dataset.code === code));
    });

    // Deep-link CTAs carry a message in the visitor's language.
    var pkgCta = document.getElementById("pkg-cta");
    if (pkgCta) pkgCta.href = WA + "?text=" + encodeURIComponent(t("wa.package"));
    var renoCta = document.getElementById("reno-cta");
    if (renoCta) renoCta.href = WA + "?text=" + encodeURIComponent(t("wa.portfolio"));

    // On static language pages the choice is saved only on an explicit click.
    if (!document.documentElement.getAttribute("data-page-lang")) {
      try { localStorage.setItem(STORE_KEY, code); } catch (e) { /* ignore */ }
    }
  }

  /* build the language menu */
  var langBtn = document.getElementById("lang-btn");
  var langMenu = document.getElementById("lang-menu");
  if (langBtn && langMenu) {
    I18N.langs.forEach(function (l) {
      var li = document.createElement("li");
      li.textContent = l.label;
      li.setAttribute("role", "option");
      li.setAttribute("tabindex", "0");
      li.dataset.code = l.code;
      li.addEventListener("click", function () {
        var u = altUrl(l.code);
        if (u && l.code !== lang) {
          try { localStorage.setItem(STORE_KEY, l.code); } catch (e) { /* ignore */ }
          window.location.href = u;
          return;
        }
        applyLang(l.code);
        closeLangMenu();
        langBtn.focus();
      });
      li.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); }
      });
      langMenu.appendChild(li);
    });

    var openLangMenu = function () {
      langMenu.hidden = false;
      langBtn.setAttribute("aria-expanded", "true");
    };
    var closeLangMenu = function () {
      langMenu.hidden = true;
      langBtn.setAttribute("aria-expanded", "false");
    };

    langBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (langMenu.hidden) openLangMenu(); else closeLangMenu();
    });
    document.addEventListener("click", function (e) {
      if (!langMenu.hidden && !langMenu.contains(e.target)) closeLangMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !langMenu.hidden) { closeLangMenu(); langBtn.focus(); }
    });
  }

  applyLang(lang);

  /* ---------- mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var mobileNav = document.getElementById("mobile-nav");
  if (toggle && mobileNav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      mobileNav.classList.toggle("is-open", !open);
    });
    mobileNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        toggle.setAttribute("aria-expanded", "false");
        mobileNav.classList.remove("is-open");
      });
    });
  }

  /* ---------- scroll reveal ---------- */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealEls = document.querySelectorAll(".reveal");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        // Stagger by position on the page, not by observer callback order,
        // so a row of cards always cascades in reading order.
        entries
          .filter(function (entry) { return entry.isIntersecting; })
          .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; })
          .forEach(function (entry, i) {
            var el = entry.target;
            el.style.transitionDelay = Math.min(i, 5) * 60 + "ms";
            el.classList.add("is-visible");
            io.unobserve(el);
          });
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" }
    );
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- blueprint: draw the elevation once it enters view ---------- */
  var pkg = document.getElementById("package");
  if (pkg) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      pkg.classList.add("is-drawn");
    } else {
      var bpIo = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              pkg.classList.add("is-drawn");
              bpIo.disconnect();
            }
          });
        },
        { threshold: 0.2 }
      );
      bpIo.observe(pkg);
    }
  }

  /* ---------- parallax: hero photo and blueprint drift at different rates ---------- */
  var heroBg = document.querySelector(".hero-bg");
  var blueprint = document.querySelector(".blueprint");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (!reduceMotion && (heroBg || blueprint)) {
    var ticking = false;
    var pointerX = 0;
    var pointerY = 0;

    var render = function () {
      var y = window.scrollY;
      var hero = document.querySelector(".hero");
      // The photo is scaled 12% so a 6% drift never exposes an edge.
      if (heroBg && hero && y < hero.offsetHeight) {
        heroBg.style.transform = "translate3d(0," + (y * 0.06).toFixed(1) + "px,0) scale(1.12)";
      }
      if (blueprint) {
        var r = blueprint.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight) {
          var progress = (window.innerHeight - r.top) / (window.innerHeight + r.height);
          var driftY = (0.5 - progress) * 48 + pointerY * 6;
          blueprint.style.transform =
            "translate3d(" + (pointerX * 10).toFixed(1) + "px," + driftY.toFixed(1) + "px,0)";
        }
      }
      ticking = false;
    };

    var request = function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(render);
      }
    };

    window.addEventListener("scroll", request, { passive: true });

    // The drawing leans a few pixels toward the cursor: depth, not a gimmick.
    if (finePointer && pkg && blueprint) {
      pkg.addEventListener(
        "mousemove",
        function (e) {
          var box = pkg.getBoundingClientRect();
          pointerX = (e.clientX - box.left) / box.width - 0.5;
          pointerY = (e.clientY - box.top) / box.height - 0.5;
          request();
        },
        { passive: true }
      );
      pkg.addEventListener("mouseleave", function () {
        pointerX = 0;
        pointerY = 0;
        request();
      });
    }

    render();
  }

  /* ---------- header shadow on scroll ---------- */
  var header = document.querySelector(".site-header");
  if (header) {
    var lifted = null;
    var onScroll = function () {
      var next = window.scrollY > 8;
      if (next === lifted) return; // only touch the DOM when the state actually flips
      lifted = next;
      header.classList.toggle("is-lifted", next);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- lead form -> prefilled WhatsApp message ---------- */
  var form = document.getElementById("lead-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;

      var v = function (id) {
        var el = document.getElementById(id);
        return el && el.value ? el.value.trim() : "";
      };

      var property = v("property-type");
      if (v("bedrooms")) property += ", " + v("bedrooms") + " " + t("wa.bed");
      if (v("bathrooms")) property += " / " + v("bathrooms") + " " + t("wa.bath");
      if (v("size")) property += ", ~" + v("size") + " m²";

      var lines = [
        t("wa.greeting"),
        t("wa.service") + ": " + v("service"),
        t("wa.property") + ": " + property,
      ];
      if (v("location")) lines.push(t("wa.location") + ": " + v("location"));
      if (v("visit-time")) lines.push(t("wa.visit") + ": " + v("visit-time"));
      lines.push(t("wa.name") + ": " + v("name"));
      lines.push(t("wa.phone") + ": " + v("phone"));
      if (v("message")) lines.push(t("wa.message") + ": " + v("message"));

      window.open(WA + "?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
    });
  }
})();
