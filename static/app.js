// Sliding highlight for every tab bar (top menu and category tabs).
(function () {
  document.querySelectorAll(".tabs").forEach(function (nav) {
    const indicator = nav.querySelector(".tab-indicator");
    const tabs = Array.from(nav.querySelectorAll(".tab"));
    if (!indicator || !tabs.length) return;
    const current = () => nav.querySelector(".tab.is-active") || tabs[0];

    function place(tab) {
      if (!tab) return;
      indicator.style.width = tab.offsetWidth + "px";
      indicator.style.transform = "translateX(" + tab.offsetLeft + "px)";
      indicator.style.opacity = "1";
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("mouseenter", () => place(tab));
      tab.addEventListener("focus", () => place(tab));
      tab.addEventListener("mouseleave", () => place(current()));
      tab.addEventListener("blur", () => place(current()));
    });
    nav.addEventListener("mouseleave", () => place(current()));
    window.addEventListener("resize", () => place(current()));
    place(current());
  });
})();

// Suggestions while typing. The search box submits when you pick one;
// the category box on the recipe form (data-submit="off") just fills in the text.
(function () {
  document.querySelectorAll("input[data-suggest]").forEach(function (input) {
    const box = document.getElementById(input.dataset.box);
    if (!box) return;
    let timer = null;
    let items = [];
    let active = -1;

    function hide() { box.hidden = true; active = -1; }

    function render(list) {
      box.innerHTML = "";
      items = list;
      active = -1;
      if (!list.length) return hide();
      list.forEach(function (text, i) {
        const li = document.createElement("li");
        li.textContent = text;
        li.setAttribute("role", "option");
        li.addEventListener("mousedown", function (e) { e.preventDefault(); choose(i); });
        box.appendChild(li);
      });
      box.hidden = false;
    }

    function mark() {
      Array.from(box.children).forEach(function (li, i) {
        li.classList.toggle("is-active", i === active);
      });
    }

    function choose(i) {
      input.value = items[i];
      hide();
      if (input.dataset.submit !== "off") input.form.submit();
    }

    function fetchSuggestions(value) {
      const url = new URL(input.dataset.suggest, window.location.origin);
      if (input.dataset.query) {
        input.dataset.query.split("&").forEach(function (pair) {
          const [k, v] = pair.split("=");
          url.searchParams.set(k, v);
        });
      }
      url.searchParams.set("q", value);
      return fetch(url).then(function (resp) { return resp.json(); });
    }

    input.addEventListener("input", function () {
      clearTimeout(timer);
      const value = input.value.trim();
      if (!value) return render([]);
      timer = setTimeout(function () {
        fetchSuggestions(value).then(render).catch(function () { render([]); });
      }, 120);
    });

    input.addEventListener("keydown", function (e) {
      if (box.hidden || !items.length) return;
      if (e.key === "ArrowDown") { active = (active + 1) % items.length; mark(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { active = (active - 1 + items.length) % items.length; mark(); e.preventDefault(); }
      else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose(active); }
      else if (e.key === "Escape") { hide(); }
    });

    input.addEventListener("blur", function () { setTimeout(hide, 150); });
  });
})();

// Category boxes: each category becomes its own removable chip. Press Enter or comma to attach.
(function () {
  document.querySelectorAll("[data-tokens]").forEach(function (wrap) {
    const hidden = wrap.querySelector("input[type=hidden]");
    const input = wrap.querySelector("[data-token-input]");
    const list = wrap.querySelector(".token-list");
    const box = wrap.querySelector(".suggest");
    const form = wrap.closest("form");
    let values = (hidden.value || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    let items = [];
    let active = -1;
    let timer = null;

    function sync() { hidden.value = values.join(","); }
    function has(name) { return values.some(function (v) { return v.toLowerCase() === name.toLowerCase(); }); }
    function hide() { box.hidden = true; active = -1; }

    function chipFor(name) {
      return Array.from(list.querySelectorAll(".token")).find(function (chip) {
        return chip.dataset.name.toLowerCase() === name.toLowerCase();
      });
    }

    function addChip(name, animate) {
      const chip = document.createElement("span");
      chip.className = "token" + (animate ? " just-added" : "");
      chip.dataset.name = name;
      const label = document.createElement("span");
      label.textContent = name;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + name);
      remove.textContent = "×";
      remove.addEventListener("click", function () {
        values = values.filter(function (v) { return v !== name; });
        chip.remove();
        sync();
        input.focus();
      });
      chip.append(label, remove);
      list.appendChild(chip);
    }

    function attach(raw) {
      const name = raw.replace(/,/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
      if (!name) return false;
      if (has(name)) {
        // Already attached: replay the highlight so you can see it.
        const existing = chipFor(name);
        if (existing) {
          existing.classList.remove("just-added");
          void existing.offsetWidth;
          existing.classList.add("just-added");
        }
        return false;
      }
      values.push(name);
      addChip(name, true);
      sync();
      return true;
    }

    function choose(i) {
      attach(items[i].value);
      input.value = "";
      hide();
      input.focus();
    }

    function render(list2) {
      const typed = input.value.trim();
      const lower = function (s) { return s.toLowerCase(); };
      const matches = [];
      list2.forEach(function (s) {
        if (!has(s) && !matches.some(function (m) { return lower(m) === lower(s); })) matches.push(s);
      });
      const options = matches.map(function (s) { return { label: s, value: s }; });
      if (typed && !has(typed) && !matches.some(function (m) { return lower(m) === lower(typed); })) {
        options.push({ label: "Add “" + typed + "”", value: typed, add: true });
      }
      box.innerHTML = "";
      items = options.slice(0, 8);
      // The best match is highlighted, so Tab or Enter fills it in as you type.
      active = items.length && !items[0].add ? 0 : -1;
      if (!items.length) return hide();
      items.forEach(function (item, i) {
        const li = document.createElement("li");
        li.textContent = item.label;
        li.setAttribute("role", "option");
        li.classList.toggle("is-active", i === active);
        li.addEventListener("mousedown", function (e) { e.preventDefault(); choose(i); });
        box.appendChild(li);
      });
      box.hidden = false;
    }

    input.addEventListener("input", function () {
      clearTimeout(timer);
      const typed = input.value.trim();
      if (!typed) return render([]);
      timer = setTimeout(function () {
        const url = new URL(wrap.dataset.suggest, window.location.origin);
        url.searchParams.set("kind", "category");
        url.searchParams.set("q", typed);
        fetch(url).then(function (r) { return r.json(); }).then(render).catch(function () { render([]); });
      }, 120);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        if (!box.hidden && active >= 0) return choose(active);
        if (attach(input.value)) input.value = "";
        else input.value = "";
        hide();
      } else if (e.key === "Backspace" && !input.value) {
        const last = list.lastElementChild;
        if (last) {
          values = values.filter(function (v) { return v !== last.dataset.name; });
          last.remove();
          sync();
        }
      } else if (!box.hidden && items.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        Array.from(box.children).forEach(function (li, i) { li.classList.toggle("is-active", i === active); });
        e.preventDefault();
      } else if (e.key === "Tab" && !box.hidden && items.length) {
        e.preventDefault();
        choose(active >= 0 ? active : 0);
      } else if (e.key === "Escape") {
        hide();
      }
    });

    // Text still in the box when you leave or save: use the highlighted match if it
    // continues what you typed ("Holid" -> "Holiday"), otherwise use exactly what you typed.
    function pending() {
      const typed = input.value.trim();
      if (!typed) return "";
      const top = items[0];
      if (top && !top.add && top.value.toLowerCase().indexOf(typed.toLowerCase()) === 0) return top.value;
      return typed;
    }

    input.addEventListener("blur", function () {
      setTimeout(function () {
        const text = pending();
        if (text) attach(text);
        input.value = "";
        hide();
      }, 150);
    });

    if (form) {
      form.addEventListener("submit", function () {
        const text = pending();
        if (text) attach(text);
        input.value = "";
        sync();
      });
    }

    values.forEach(function (name) { addChip(name, false); });
    sync();
  });
})();

// Recipe text size (A− / A+), remembered on this device.
(function () {
  const KEY = "rk-text-scale";
  const MIN = 0.85, MAX = 1.6, STEP = 0.1;
  let scale = parseFloat(localStorage.getItem(KEY)) || 1;
  const apply = () => document.documentElement.style.setProperty("--reader-scale", scale.toFixed(2));
  apply();
  document.querySelectorAll("[data-size]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const next = scale + parseFloat(btn.dataset.size) * STEP;
      scale = Math.min(MAX, Math.max(MIN, Math.round(next * 100) / 100));
      localStorage.setItem(KEY, String(scale));
      apply();
    });
  });
})();

// Steps you've finished stay ticked on this device, so you can follow along while cooking.
(function () {
  document.querySelectorAll(".step-done").forEach(function (box) {
    const key = "rk-step-" + box.dataset.key;
    box.checked = localStorage.getItem(key) === "1";
    box.addEventListener("change", function () {
      localStorage.setItem(key, box.checked ? "1" : "0");
    });
  });
})();

// Share a recipe as plain text through the phone's own share sheet (Messages, email, notes...).
// Browsers without a share sheet copy the text to the clipboard instead.
document.querySelectorAll("[data-share]").forEach(function (button) {
  const label = button.textContent;
  function flash(text) {
    button.textContent = text;
    setTimeout(function () { button.textContent = label; }, 1800);
  }
  button.addEventListener("click", function () {
    fetch(button.dataset.shareUrl, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("bad"); return r.text(); })
      .then(function (text) {
        if (navigator.share) {
          return navigator.share({ title: button.dataset.shareTitle, text: text })
            .catch(function (err) { if (err && err.name !== "AbortError") throw err; });
        }
        return navigator.clipboard.writeText(text).then(function () { flash("Copied"); });
      })
      .catch(function () { flash("Couldn't share"); });
  });
});

// ---------- shopping list (kept on this device only) ----------
// The list lives in this browser's storage, so each person has their own. The server only turns
// the list into rows and share text when asked, and stores nothing except names saved from "Check these".
(function () {
  const KEY = "recipe-vault-shopping";

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  }
  function save(entries) { localStorage.setItem(KEY, JSON.stringify(entries)); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function post(url, body) {
    return fetch(url, {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }).then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); });
  }
  function setBadge(count) {
    document.querySelectorAll("[data-shop-badge]").forEach(function (b) {
      b.textContent = count ? String(count) : "";
      b.style.display = count ? "" : "none";
    });
  }

  // Recipe page: "Add checked to shopping list" goes into this device's list, then opens it.
  const addForm = document.getElementById("add-to-shop");
  if (addForm) {
    addForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      const recipeId = addForm.dataset.recipeId;
      const recipeTitle = addForm.dataset.recipeTitle;
      const entries = load();
      let added = 0;
      addForm.querySelectorAll('input[name="items"]:checked').forEach(function (box) {
        const text = box.value;
        const already = entries.some(function (e) {
          return e.kind === "line" && e.recipeId === recipeId && e.text === text;
        });
        if (already) return;
        entries.push({ id: newId(), kind: "line", recipeId: recipeId, recipeTitle: recipeTitle,
                       text: text, checked: false });
        added += 1;
      });
      save(entries);
      sessionStorage.setItem("rk-flash", added
        ? "Added " + added + " item(s) to your shopping list."
        : "Those items are already on your list.");
      window.location.href = "/shopping";
    });
  }

  const root = document.getElementById("shop-root");
  if (!root) {
    // Other pages only need the count for the nav badge.
    const entries = load();
    if (entries.length) {
      post(document.body.dataset.shopResolveUrl || "/api/shopping/resolve", { entries: entries })
        .then(function (data) { setBadge(data.open); }).catch(function () {});
    } else {
      setBadge(0);
    }
    return;
  }

  const resolveUrl = root.dataset.resolveUrl;
  const learnUrl = root.dataset.learnUrl;
  let shareText = "";

  function render() {
    return post(resolveUrl, { entries: load() }).then(function (data) {
      root.innerHTML = data.html;
      shareText = data.share_text;
      setBadge(data.open);
    }).catch(function () {
      root.innerHTML = '<p class="muted">Couldn’t prepare the list. Check your connection and reload.</p>';
    });
  }

  function shareList(button) {
    const label = button.textContent;
    function flash(text) {
      button.textContent = text;
      setTimeout(function () { button.textContent = label; }, 1800);
    }
    if (navigator.share) {
      return navigator.share({ title: "Shopping list", text: shareText })
        .catch(function (err) { if (err && err.name !== "AbortError") flash("Couldn’t share"); });
    }
    return navigator.clipboard.writeText(shareText)
      .then(function () { flash("Copied"); })
      .catch(function () { flash("Couldn’t share"); });
  }

  root.addEventListener("click", function (ev) {
    const li = ev.target.closest("li[data-ids]");
    const ids = li ? li.dataset.ids.split(",") : [];
    if (ev.target.closest("[data-toggle]") && li) {
      const wantChecked = !li.classList.contains("done");
      const entries = load();
      entries.forEach(function (e) { if (ids.indexOf(e.id) !== -1) e.checked = wantChecked; });
      save(entries);
      render();
    } else if (ev.target.closest("[data-delete]") && li) {
      save(load().filter(function (e) { return ids.indexOf(e.id) === -1; }));
      render();
    } else if (ev.target.closest("[data-learn]")) {
      const name = ev.target.closest("[data-learn]").dataset.learn;
      post(learnUrl, { name: name }).then(render).catch(render);
    } else if (ev.target.closest("[data-clear-checked]")) {
      save(load().filter(function (e) { return !e.checked; }));
      render();
    } else if (ev.target.closest("[data-clear-all]")) {
      if (confirm("Remove every item from your shopping list?")) {
        save([]);
        render();
      }
    } else if (ev.target.closest("#shop-share")) {
      shareList(ev.target.closest("#shop-share"));
    }
  });

  const addItem = document.getElementById("shop-add");
  if (addItem) {
    addItem.addEventListener("submit", function (ev) {
      ev.preventDefault();
      const input = addItem.querySelector('input[name="name"]');
      const name = input.value.trim();
      if (!name) return;
      const entries = load();
      entries.push({ id: newId(), kind: "manual", name: name, checked: false });
      save(entries);
      input.value = "";
      render();
    });
  }

  const flash = sessionStorage.getItem("rk-flash");
  if (flash) {
    sessionStorage.removeItem("rk-flash");
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = flash;
    root.parentNode.insertBefore(note, root);
  }
  render();
})();

// ---------- pantry tracker (kept on this device only) ----------
// Tap an item to add it to the pantry, tap again to take it off. "Find recipes" sends the pantry
// and the kind of meal to the server, which ranks the recipes.
(function () {
  const root = document.getElementById("pantry-add");
  const KEY = "recipe-vault-pantry";
  if (!document.querySelector(".chip[data-item]") && !document.getElementById("pantry-find")) return;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; }
  }
  function save(items) { localStorage.setItem(KEY, JSON.stringify(items)); }
  function same(a, b) { return a.toLowerCase() === b.toLowerCase(); }
  let meal = "Any meal";

  function render() {
    const items = load();
    document.getElementById("pantry-count").textContent = "(" + items.length + ")";
    document.querySelectorAll(".chip[data-item]").forEach(function (chip) {
      const on = items.some(function (i) { return same(i, chip.dataset.item); });
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // Anything added by typing, not from the lists above, shows in its own row.
    const names = Array.from(document.querySelectorAll(".chip[data-item]")).map(function (c) { return c.dataset.item; });
    const other = items.filter(function (i) { return !names.some(function (n) { return same(n, i); }); });
    const row = document.getElementById("pantry-other");
    row.innerHTML = "";
    other.forEach(function (name) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip active";
      chip.textContent = name;
      chip.setAttribute("aria-pressed", "true");
      chip.addEventListener("click", function () { toggle(name); });
      row.appendChild(chip);
    });
    row.hidden = other.length === 0;
  }

  function toggle(name) {
    const items = load();
    const at = items.findIndex(function (i) { return same(i, name); });
    if (at === -1) items.push(name); else items.splice(at, 1);
    save(items);
    render();
  }

  document.querySelectorAll(".chip[data-item]").forEach(function (chip) {
    chip.addEventListener("click", function () { toggle(chip.dataset.item); });
  });

  root.addEventListener("submit", function (ev) {
    ev.preventDefault();
    const input = root.querySelector('input[name="item"]');
    const name = input.value.trim();
    if (!name) return;
    const items = load();
    if (!items.some(function (i) { return same(i, name); })) items.push(name);
    save(items);
    input.value = "";
    render();
  });

  document.getElementById("pantry-clear").addEventListener("click", function () {
    if (confirm("Empty your pantry?")) { save([]); render(); }
  });

  document.querySelectorAll("#pantry-meals .chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      meal = chip.dataset.meal;
      document.querySelectorAll("#pantry-meals .chip").forEach(function (c) {
        const on = c === chip;
        c.classList.toggle("active", on);
        c.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  });

  function resultCard(r) {
    const card = document.createElement("article");
    card.className = "card";
    card.style.margin = "0 0 .8rem";
    const title = document.createElement("h3");
    title.style.margin = "0 0 .3rem";
    const link = document.createElement("a");
    link.href = "/recipes/" + r.id;
    link.textContent = r.title;
    title.appendChild(link);
    card.appendChild(title);
    const score = document.createElement("p");
    score.className = "muted";
    score.style.margin = "0 0 .4rem";
    score.textContent = r.matched + " of " + r.total + " ingredients on hand (" + r.percent + "%)";
    card.appendChild(score);
    const have = document.createElement("p");
    have.style.margin = "0 0 .3rem";
    have.textContent = "You have: " + r.have.join(", ");
    card.appendChild(have);
    if (r.missing.length) {
      const missing = document.createElement("p");
      missing.className = "muted";
      missing.style.margin = "0";
      missing.textContent = "Still need: " + r.missing.slice(0, 8).join(", ") + (r.missing.length > 8 ? " and " + (r.missing.length - 8) + " more" : "");
      card.appendChild(missing);
    }
    return card;
  }

  function note(text) {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = text;
    return p;
  }

  document.getElementById("pantry-find").addEventListener("click", function () {
    const out = document.getElementById("pantry-results");
    const items = load();
    out.innerHTML = "";
    if (!items.length) { out.appendChild(note("Tap a few items above first, then find recipes.")); return; }
    out.appendChild(note("Looking through your recipes…"));
    fetch("/api/pantry/match", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items, meal: meal }),
    }).then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); })
      .then(function (data) {
        out.innerHTML = "";
        if (!data.results.length) {
          out.appendChild(note(meal === "Any meal"
            ? "None of your recipes use these items yet. Try adding a few more."
            : "No " + meal.toLowerCase() + " recipes use these items yet. Try another meal, or add more items."));
          return;
        }
        out.appendChild(note("Closest matches first, out of " + data.recipes_checked + " recipes."));
        data.results.forEach(function (r) { out.appendChild(resultCard(r)); });
      })
      .catch(function () { out.innerHTML = ""; out.appendChild(note("Couldn’t search right now. Check your connection and try again.")); });
  });

  render();
})();

// Recipe form: a category is required before saving. Stop the save here and point at the field.
(function () {
  const form = document.querySelector("form.recipe-form");
  if (!form) return;
  form.addEventListener("submit", function (ev) {
    const category = form.querySelector('input[name="category"]');
    if (category && !category.value.trim()) {
      ev.preventDefault();
      const message = document.getElementById("category-error");
      if (message) message.hidden = false;
      const input = form.querySelector("[data-token-input]");
      if (input) input.focus();
    }
  });
  const category = form.querySelector('input[name="category"]');
  if (category) {
    form.querySelector("[data-token-input]")?.addEventListener("input", function () {
      const message = document.getElementById("category-error");
      if (message && category.value.trim()) message.hidden = true;
    });
  }
})();
