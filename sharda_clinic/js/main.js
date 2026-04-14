/* eslint-env browser */
/* global CLINIC */

/**
 * Main site behaviour: WhatsApp links, sticky nav, mobile menu, scroll reveal, Formspree (AJAX).
 * Loads after js/config.js (must define global CLINIC).
 * wa.me: https://wa.me/<countryCode+number>?text=<encoded message>
 */

    function waUrl(message) {
      const num = CLINIC.phoneWa;
      const text = encodeURIComponent(message);
      return "https://wa.me/" + num + "?text=" + text;
    }

    /** Build Formspree POST URL from config (id only, or full https://formspree.io/f/... URL). */
    function getFormspreeAction(formId) {
      if (!formId || typeof formId !== "string") return "";
      var s = formId.trim();
      if (s.indexOf("http://") === 0 || s.indexOf("https://") === 0) return s;
      return "https://formspree.io/f/" + s.replace(/^\/+/, "");
    }

    function applyClinicConfig() {
      if (typeof CLINIC === "undefined") {
        console.error("sharda_clinic: CLINIC is missing. Load js/config.js before js/main.js in index.html.");
        return;
      }

      function setText(id, text) {
        var el = document.getElementById(id);
        if (el) el.textContent = text;
      }

      function setHref(id, href) {
        var el = document.getElementById(id);
        if (el) el.href = href;
      }

      setText("clinicAddress", CLINIC.addressLine);
      setText("contactAddress", CLINIC.addressLine);

      var phoneEl = document.getElementById("clinicPhoneLink");
      var contactPhone = document.getElementById("contactPhone");
      setText("clinicPhoneLink", CLINIC.phoneDisplay);
      setText("contactPhone", CLINIC.phoneDisplay);
      var telHref = "tel:+" + String(CLINIC.phoneWa).replace(/\D/g, "");
      if (phoneEl) phoneEl.href = telHref;
      if (contactPhone) contactPhone.href = telHref;
      setHref("contactTel", telHref);

      var mapIframe = document.querySelector(".map-wrap iframe");
      if (mapIframe && CLINIC.mapEmbedSrc) mapIframe.src = CLINIC.mapEmbedSrc;

      setHref("instaBtn", CLINIC.instagramUrl);

      var bookMsg = "Hello Dr. Shital, I would like to book an appointment at your homeopathy clinic. Please share available slots. Thank you.";
      var bookHref = waUrl(bookMsg);
      setHref("heroWa", bookHref);
      setHref("navBook", bookHref);
      setHref("mobileBook", bookHref);

      var contactMsg = "Hello Dr. Shital, I have a question about your clinic / products.";
      setHref("contactWa", waUrl(contactMsg));

      document.querySelectorAll(".product-wa").forEach(function (btn) {
        var name = btn.getAttribute("data-product") || "this product";
        var msg = "Hello Dr. Shital, I would like to order: " + name + ". Please confirm availability, price, and delivery/pickup options. Thank you.";
        btn.href = waUrl(msg);
      });

      var contactForm = document.getElementById("contactForm");
      var fsAction = getFormspreeAction(CLINIC.formspreeFormId);
      if (contactForm && fsAction) {
        contactForm.setAttribute("action", fsAction);
      }
    }

    /**
     * Contact form — Formspree via fetch (AJAX) + inline success/error.
     * Falls back to normal POST if fetch fails in very old browsers (rare).
     */
    function setupContactForm() {
      var form = document.getElementById("contactForm");
      var btn = document.getElementById("contactSubmit");
      var elOk = document.getElementById("formSuccess");
      var elErr = document.getElementById("formError");
      var elErrText = document.getElementById("formErrorText");
      if (!form || !btn || !elOk || !elErr || !elErrText) return;

      function hideStatuses() {
        elOk.classList.remove("is-visible");
        elErr.classList.remove("is-visible");
      }

      function clearFieldErrors() {
        form.querySelectorAll(".form-field.has-error").forEach(function (w) {
          w.classList.remove("has-error");
        });
      }

      function validateForm() {
        clearFieldErrors();
        var ok = true;
        var nameInp = form.querySelector('[name="name"]');
        var phoneInp = form.querySelector('[name="phone"]');
        var msgInp = form.querySelector('[name="message"]');
        if (!nameInp || !phoneInp || !msgInp) return false;

        var w;
        if (!nameInp.value.trim()) {
          w = nameInp.closest(".form-field");
          if (w) w.classList.add("has-error");
          ok = false;
        }
        var digits = phoneInp.value.replace(/\D/g, "");
        if (digits.length < 8) {
          w = phoneInp.closest(".form-field");
          if (w) w.classList.add("has-error");
          ok = false;
        }
        if (!msgInp.value.trim() || msgInp.value.trim().length < 3) {
          w = msgInp.closest(".form-field");
          if (w) w.classList.add("has-error");
          ok = false;
        }
        if (!ok && nameInp && nameInp.focus) nameInp.focus();
        return ok;
      }

      form.querySelectorAll(".form-input, .form-textarea").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var wrap = inp.closest(".form-field");
          if (wrap) wrap.classList.remove("has-error");
        });
      });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        hideStatuses();

        var actionUrl = getFormspreeAction(CLINIC.formspreeFormId);
        if (!actionUrl || CLINIC.formspreeFormId === "YOUR_FORM_ID") {
          elErrText.textContent =
            "Set formspreeFormId in js/config.js to your Formspree id (letters after /f/ in the form URL), e.g. xwvaeqab.";
          elErr.classList.add("is-visible");
          var panel = document.getElementById("contactFormPanel");
          if (panel) panel.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        form.setAttribute("action", actionUrl);

        if (!validateForm()) return;

        var originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> <span class="submit-label">Sending…</span>';

        var fd = new FormData(form);

        function restoreButton() {
          btn.disabled = false;
          btn.innerHTML = originalHtml;
        }

        /* Opening the site as file:// often blocks fetch (CORS). Fall back to a normal form POST. */
        function submitNative() {
          restoreButton();
          HTMLFormElement.prototype.submit.call(form);
        }

        if (window.location.protocol === "file:") {
          submitNative();
          return;
        }

        fetch(form.action, {
          method: "POST",
          body: fd,
          headers: { Accept: "application/json" }
        })
          .then(function (res) {
            if (res.ok) {
              form.reset();
              elOk.classList.add("is-visible");
              var p = document.getElementById("contactFormPanel");
              if (p) p.scrollIntoView({ behavior: "smooth", block: "center" });
            } else {
              return res
                .json()
                .then(function (data) {
                  var msg = "Something went wrong. Please try again or use WhatsApp.";
                  if (data && data.error) msg = typeof data.error === "string" ? data.error : (data.error.message || msg);
                  elErrText.textContent = msg;
                  elErr.classList.add("is-visible");
                })
                .catch(function () {
                  elErrText.textContent = "Something went wrong. Please try again or use WhatsApp.";
                  elErr.classList.add("is-visible");
                });
            }
          })
          .catch(function () {
            /* e.g. CORS / offline — normal POST still reaches Formspree */
            submitNative();
          })
          .finally(function () {
            if (window.location.protocol !== "file:") {
              restoreButton();
            }
          });
      });
    }

    /* Sticky nav shadow on scroll */
    function onScrollNav() {
      var nav = document.getElementById("navbar");
      if (!nav) return;
      if (window.scrollY > 12) nav.classList.add("scrolled");
      else nav.classList.remove("scrolled");
    }

    /* Mobile menu */
    function setupMobileMenu() {
      var toggle = document.getElementById("menuToggle");
      var menu = document.getElementById("mobileMenu");
      if (!toggle || !menu) return;
      toggle.addEventListener("click", function () {
        var open = menu.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        menu.setAttribute("aria-hidden", open ? "false" : "true");
        document.body.style.overflow = open ? "hidden" : "";
      });
      menu.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("click", function () {
          menu.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
          document.body.style.overflow = "";
        });
      });
    }

    /* Intersection Observer — fade-in sections */
    function setupReveal() {
      var els = document.querySelectorAll(".reveal");
      if (!("IntersectionObserver" in window)) {
        els.forEach(function (el) { el.classList.add("visible"); });
        return;
      }
      var obs = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("visible");
              obs.unobserve(entry.target);
            }
          });
        },
        { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );
      els.forEach(function (el) { obs.observe(el); });
    }

    function initSite() {
      var yearEl = document.getElementById("year");
      if (yearEl) yearEl.textContent = String(new Date().getFullYear());
      applyClinicConfig();
      setupContactForm();
      setupMobileMenu();
      setupReveal();
      window.addEventListener("scroll", onScrollNav, { passive: true });
      onScrollNav();
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initSite);
    } else {
      initSite();
    }