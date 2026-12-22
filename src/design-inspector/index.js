import { controls } from "./controls.js";
import { glyph } from "./icons.js";
import { groups, inspect, output, selectors, suggestions } from "./model.js";
import theme from "./theme.js";

export function install({
  project,
  scss = false,
  page = () => location.pathname,
}) {
  if (!project) throw Error("Set a project id for design-inspector");
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  let key,
    rows = [],
    past = [],
    future = [],
    enabled = true,
    selected,
    match = "",
    global = false,
    controller,
    host,
    root,
    panel,
    main,
    hover,
    outline,
    guides,
    spacing,
    hoveredEl,
    altDown = false,
    activeRegion = null,
    picking = false,
    collapsed = false,
    changes = false,
    frame,
    last,
    storageError = false;
  const prefsKey = "design-inspector:prefs";
  let themeMode = "auto",
    docked = false;
  try {
    const p = JSON.parse(localStorage.getItem(prefsKey) || "{}");
    if (["auto", "light", "dark"].includes(p.theme)) themeMode = p.theme;
    docked = !!p.docked;
  } catch {}
  function savePrefs() {
    try {
      localStorage.setItem(
        prefsKey,
        JSON.stringify({ theme: themeMode, docked }),
      );
    } catch {}
  }
  function applyTheme() {
    if (!host) return;
    if (themeMode === "auto") delete host.dataset.theme;
    else host.dataset.theme = themeMode;
  }
  function isDark() {
    return (
      themeMode === "dark" ||
      (themeMode === "auto" &&
        matchMedia("(prefers-color-scheme:dark)").matches)
    );
  }
  const hiddenLayers = new Map();
  const opened = new Set([
      "Position",
      "Auto layout",
      "Appearance",
      "Fill",
      "Selection colors",
    ]),
    split = new Set();
  const keyFor = () => JSON.stringify(["design-inspector:v1", project, page()]);
  function apply() {
    sheet.replaceSync("");
    if (!enabled) return;
    for (const { selector, property, value } of rows) {
      try {
        const i = sheet.insertRule(selector + "{}", sheet.cssRules.length);
        sheet.cssRules[i].style.setProperty(property, value, "important");
      } catch {}
    }
  }
  function load() {
    picking = false;
    if (hover) hover.hidden = true;
    key = keyFor();
    past = [];
    future = [];
    selected = null;
    match = "";
    last = null;
    enabled = true;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      rows = Array.isArray(saved) ? saved : [];
    } catch {
      rows = [];
      storageError = true;
    }
    apply();
    if (controller) render();
  }
  function save() {
    apply();
    try {
      if (rows.length) localStorage.setItem(key, JSON.stringify(rows));
      else localStorage.removeItem(key);
      storageError = false;
    } catch {
      storageError = true;
    }
  }
  function commit(next, group) {
    if (JSON.stringify(next) === JSON.stringify(rows)) return;
    if (!group || last !== group || future.length) {
      past.push(rows);
      if (past.length > 150) past.shift();
    }
    last = group;
    future = [];
    rows = next;
    save();
  }
  function history(from, to) {
    if (!from.length) return;
    last = null;
    to.push(rows);
    rows = from.pop();
    save();
    render();
  }
  function node(parent, tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    parent.append(n);
    return n;
  }
  function button(parent, text, fn, title = text, active = false) {
    const n = node(parent, "button", text, active ? "active" : "");
    const symbol = {
      "↶": "undo-2",
      "↷": "redo-2",
      "↺": "rotate-ccw",
      "×": "x",
      "−": "minus",
      "+": "plus",
      "☀": "sun",
      "☾": "moon",
      "◫": "panel-right",
    }[text];
    if (symbol) {
      n.textContent = "";
      glyph(n, symbol);
      n.setAttribute("aria-label", title);
      n.classList.add("tool");
    }
    if (title === "Pick an element") glyph(n, "mouse-pointer-2");
    n.title = title;
    n.type = "button";
    n.onclick = fn;
    return n;
  }
  function menu(parent, values, current, fn, title) {
    const n = node(parent, "select");
    n.title = title;
    for (const [value, label] of values) {
      const o = node(n, "option", label);
      o.value = value;
    }
    n.value = current;
    n.onchange = () => fn(n.value);
    return n;
  }
  function select(el) {
    if (!el || el === host) return;
    selected = el;
    match = "";
    changes = false;
    picking = false;
    hover.hidden = true;
    render();
    main.scrollTop = 0;
  }
  function drag(handle, start, move, end = () => {}) {
    handle.onpointerdown = (e) => {
      if (
        (e.target !== handle && !e.target.matches("header span")) ||
        e.button !== 0
      )
        return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      let prevX = e.clientX,
        prevY = e.clientY;
      start(e);
      handle.onpointermove = (m) => {
        move(
          m.clientX - e.clientX,
          m.clientY - e.clientY,
          m,
          m.clientX - prevX,
          m.clientY - prevY,
        );
        prevX = m.clientX;
        prevY = m.clientY;
      };
      handle.onlostpointercapture = () => {
        handle.onpointermove = null;
        end();
      };
    };
  }
  function clamp(x, y) {
    if (docked) {
      panel.style.left = "";
      panel.style.top = "";
      return;
    }
    panel.style.left =
      Math.max(0, Math.min(x, innerWidth - panel.offsetWidth)) + "px";
    panel.style.top =
      Math.max(0, Math.min(y, innerHeight - panel.offsetHeight)) + "px";
  }
  function draw(n, el) {
    n.hidden = !el?.isConnected;
    if (!n.hidden) {
      const { x, y, width, height } = el.getBoundingClientRect();
      if (n === outline)
        n.dataset.size = Math.round(width) + " × " + Math.round(height);
      Object.assign(n.style, {
        left: x + "px",
        top: y + "px",
        width: width + "px",
        height: height + "px",
      });
    }
  }
  function drawGuides() {
    if (!guides) return;
    guides.replaceChildren();
    if (
      !altDown ||
      picking ||
      !selected?.isConnected ||
      !hoveredEl?.isConnected ||
      hoveredEl === selected
    )
      return;
    const a = selected.getBoundingClientRect(),
      b = hoveredEl.getBoundingClientRect();
    const box = node(guides, "div", null, "guide-target");
    Object.assign(box.style, {
      left: b.left + "px",
      top: b.top + "px",
      width: b.width + "px",
      height: b.height + "px",
    });
    const line = (x, y, w, h, label) => {
      const dist = Math.round(Math.max(w, h));
      if (dist <= 0) return;
      const l = node(guides, "div", null, "guide-line");
      Object.assign(l.style, {
        left: x + "px",
        top: y + "px",
        width: Math.max(1, w) + "px",
        height: Math.max(1, h) + "px",
      });
      const tag = node(l, "span", String(label ?? dist));
      tag.className = w >= h ? "h" : "v";
    };
    const aInsideB =
      a.left >= b.left &&
      a.right <= b.right &&
      a.top >= b.top &&
      a.bottom <= b.bottom;
    const bInsideA =
      b.left >= a.left &&
      b.right <= a.right &&
      b.top >= a.top &&
      b.bottom <= a.bottom;
    if (aInsideB || bInsideA) {
      const inner = aInsideB ? a : b,
        outer = aInsideB ? b : a;
      const cx = inner.left + inner.width / 2,
        cy = inner.top + inner.height / 2;
      line(cx, outer.top, 0, inner.top - outer.top);
      line(cx, inner.bottom, 0, outer.bottom - inner.bottom);
      line(outer.left, cy, inner.left - outer.left, 0);
      line(inner.right, cy, outer.right - inner.right, 0);
    } else {
      const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      const midY =
        overlapY > 0
          ? Math.max(a.top, b.top) + overlapY / 2
          : a.top + a.height / 2;
      if (b.left > a.right) line(a.right, midY, b.left - a.right, 0);
      else if (a.left > b.right) line(b.right, midY, a.left - b.right, 0);
      const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const midX =
        overlapX > 0
          ? Math.max(a.left, b.left) + overlapX / 2
          : a.left + a.width / 2;
      if (b.top > a.bottom) line(midX, a.bottom, 0, b.top - a.bottom);
      else if (a.top > b.bottom) line(midX, b.bottom, 0, a.top - b.bottom);
    }
  }
  function drawSpacing() {
    if (!spacing) return;
    spacing.replaceChildren();
    if (!activeRegion || !selected?.isConnected) return;
    const r = selected.getBoundingClientRect(),
      cs = getComputedStyle(selected);
    const rect = (x, y, w, h, cls) => {
      if (w <= 0.5 || h <= 0.5) return;
      const d = node(spacing, "div", null, cls);
      Object.assign(d.style, {
        left: x + "px",
        top: y + "px",
        width: w + "px",
        height: h + "px",
      });
    };
    const pt = parseFloat(cs.paddingTop) || 0,
      pr = parseFloat(cs.paddingRight) || 0,
      pb = parseFloat(cs.paddingBottom) || 0,
      pl = parseFloat(cs.paddingLeft) || 0;
    if (activeRegion.startsWith("padding")) {
      const all = activeRegion === "padding";
      if (
        all ||
        activeRegion === "padding-block" ||
        activeRegion === "padding-top"
      )
        rect(r.left, r.top, r.width, pt, "pad-box");
      if (
        all ||
        activeRegion === "padding-block" ||
        activeRegion === "padding-bottom"
      )
        rect(r.left, r.bottom - pb, r.width, pb, "pad-box");
      if (
        all ||
        activeRegion === "padding-inline" ||
        activeRegion === "padding-left"
      )
        rect(r.left, r.top + pt, pl, r.height - pt - pb, "pad-box");
      if (
        all ||
        activeRegion === "padding-inline" ||
        activeRegion === "padding-right"
      )
        rect(r.right - pr, r.top + pt, pr, r.height - pt - pb, "pad-box");
    } else if (activeRegion.includes("gap")) {
      const kids = Array.from(selected.children)
        .filter((c) => c !== host)
        .map((c) => c.getBoundingClientRect())
        .filter((k) => k.width > 0 || k.height > 0);
      const col =
        cs.display.includes("flex") && cs.flexDirection.startsWith("column");
      for (let i = 0; i < kids.length - 1; i++) {
        const a = kids[i],
          b = kids[i + 1];
        if (col) {
          if (b.top > a.bottom)
            rect(
              r.left + pl,
              a.bottom,
              r.width - pl - pr,
              b.top - a.bottom,
              "gap-box",
            );
        } else if (
          b.left > a.right &&
          Math.abs(b.top - a.top) < Math.max(a.height, b.height)
        ) {
          rect(
            a.right,
            r.top + pt,
            b.left - a.right,
            r.height - pt - pb,
            "gap-box",
          );
        } else if (b.top > a.bottom) {
          rect(
            r.left + pl,
            a.bottom,
            r.width - pl - pr,
            b.top - a.bottom,
            "gap-box",
          );
        }
      }
    }
  }
  function tick() {
    if (key !== keyFor()) load();
    draw(outline, selected);
    drawGuides();
    drawSpacing();
    frame = requestAnimationFrame(tick);
  }
  function render() {
    const scroll = main?.scrollTop || 0;
    panel.classList.toggle("docked", docked);
    applyTheme();
    panel.replaceChildren();
    const head = node(panel, "header");
    glyph(node(head, "span", "Design inspector"), "grip-vertical");
    let rect;
    drag(
      head,
      () => {
        rect = panel.getBoundingClientRect();
      },
      (x, y) => {
        if (docked && (Math.abs(x) > 4 || Math.abs(y) > 4)) {
          docked = false;
          panel.classList.remove("docked");
          savePrefs();
        }
        clamp(rect.x + x, rect.y + y);
      },
    );
    button(
      head,
      picking ? "Selecting…" : "Pick",
      () => {
        picking = !picking;
        hover.hidden = true;
        collapsed = false;
        render();
      },
      "Pick an element",
      picking,
    );
    button(
      head,
      isDark() ? "☀" : "☾",
      () => {
        themeMode = isDark() ? "light" : "dark";
        savePrefs();
        render();
      },
      isDark() ? "Switch to light theme" : "Switch to dark theme",
    );
    button(
      head,
      "◫",
      () => {
        docked = !docked;
        if (docked) collapsed = false;
        savePrefs();
        render();
      },
      docked ? "Float panel" : "Dock to right",
      docked,
    );
    button(
      head,
      collapsed ? "+" : "−",
      () => {
        collapsed = !collapsed;
        if (collapsed && docked) {
          docked = false;
          savePrefs();
        }
        render();
      },
      "Collapse or expand",
    );
    button(head, "×", close, "Hide inspector");
    main = node(panel, "main");
    main.hidden = collapsed;
    const nav = node(main, "nav");
    button(nav, "↶", () => history(past, future), "Undo").disabled =
      !past.length;
    button(nav, "↷", () => history(future, past), "Redo").disabled =
      !future.length;
    button(
      nav,
      enabled ? "Preview on" : "Preview off",
      () => {
        enabled = !enabled;
        apply();
        render();
      },
      "Compare with original",
      enabled,
    );
    button(
      nav,
      changes ? "Properties" : "Changes (" + rows.length + ")",
      () => {
        changes = !changes;
        render();
      },
    );
    if (storageError)
      node(main, "p", "Storage unavailable. Draft is in memory only.");
    if (changes) showChanges();
    else if (!selected?.isConnected)
      node(
        main,
        "p",
        picking
          ? "Click an element. Esc cancels."
          : "Choose Pick to inspect the page.",
      );
    else properties();
    main.scrollTop = scroll;
    clamp(panel.offsetLeft, panel.offsetTop);
  }
  function showChanges() {
    if (!rows.length) node(main, "p", "No changes on this page.");
    for (const r of rows) {
      const a = node(main, "article");
      node(a, "strong", r.selector);
      node(a, "div", r.property + " · " + r.original + " → " + r.value);
      button(a, "Reset", () => {
        commit(rows.filter((v) => v !== r));
        render();
      });
    }
    const f = node(main, "footer");
    for (const kind of ["CSS", ...(scss ? ["SCSS"] : []), "Tokens", "Prompt"]) {
      const data = output(rows, kind);
      const b = button(f, "Copy " + kind, async () => {
        try {
          await navigator.clipboard.writeText(data);
          b.textContent = "Copied ✓";
        } catch {
          const t = node(main, "textarea");
          t.value = data;
          t.select();
        }
      });
      b.disabled = !data;
    }
    button(f, "Clear all", () => {
      commit([]);
      render();
    }).disabled = !rows.length;
  }
  function properties() {
    const el = selected,
      [single, ...matches] = selectors(el),
      target = match || single;
    const info = inspect(el, sheet);
    node(
      main,
      "p",
      el.localName + " " + Array.from(el.classList, (c) => "." + c).join(" "),
    );
    node(main, "code", target).title = target;
    const tree = node(main, "section");
    button(tree, "↑ Parent", () => select(el.parentElement)).disabled =
      !el.parentElement;
    const children = Array.from(el.children).filter((c) => c !== host);
    menu(
      tree,
      [
        ["", "↓ " + children.length],
        ...children.map((c, i) => [
          String(i),
          i + 1 + " · " + c.localName + " " + c.className,
        ]),
      ],
      "",
      (i) => {
        if (i !== "") select(children[i]);
      },
      "Select child",
    ).className = "fill";
    const scope = node(main, "section");
    menu(
      scope,
      [
        ["", "Single"],
        ...Array.from(new Set(matches), (s) => [
          s,
          "All " + s + " (" + document.querySelectorAll(s).length + ")",
        ]),
      ],
      match,
      (s) => {
        match = s;
        render();
      },
      "Selector scope",
    ).className = "fill";
    button(
      scope,
      "Reset",
      () => {
        commit(rows.filter((r) => r.selector !== target));
        render();
      },
      "Reset current target",
    );
    if (!enabled) {
      node(main, "p", "Turn preview on to resume editing.");
      return;
    }
    function group(name, build) {
      const d = node(main, "details");
      node(d, "summary", name);
      let built = false;
      function fill() {
        if (!built) {
          built = true;
          build(d);
        }
      }
      d.open = opened.has(name);
      if (d.open) fill();
      d.ontoggle = () => {
        if (!d.isConnected) return;
        if (d.open) {
          opened.add(name);
          fill();
        } else opened.delete(name);
      };
    }
    let count = 0;
    function field(parent, p, selector = target, mirror) {
      const token = p.startsWith("--"),
        subject = selector === ":root" ? document.documentElement : el;
      const old = rows.find((r) => r.selector === selector && r.property === p);
      const computed = getComputedStyle(subject).getPropertyValue(p).trim();
      const original =
        old?.original ?? (subject === el ? info.read(p) : computed);
      const row = node(parent, "div", null, "row" + (old ? " changed" : ""));
      const label = node(row, "label", p);
      const input = node(row, "input");
      input.value = old?.value ?? original;
      const percent = p === "opacity" && /^([0-9.]+)%?$/.test(input.value);
      if (percent && !input.value.endsWith("%"))
        input.value = Number((Number(input.value) * 100).toFixed(3)) + "%";
      if (p === "rotate" && input.value === "none") input.value = "0deg";
      input.title = p + " · computed " + computed;
      input.id = "field" + count++;
      label.htmlFor = input.id;
      const options = token ? [] : suggestions(p, info.tokens);
      if (options.length) {
        const list = node(row, "datalist");
        list.id = "options" + count;
        input.setAttribute("list", list.id);
        for (const v of options) node(list, "option").value = v;
      }
      let dirty = false,
        session = {},
        slider;
      function update(value, batch = session) {
        input.value = value;
        if (
          row.classList.contains("compact") &&
          /^-?(?:\d+|\d*\.\d+)$/.test(value) &&
          p !== "background-color"
        ) {
          value += p === "opacity" ? "%" : p === "rotate" ? "deg" : "px";
        }
        if (percent && value.endsWith("%") && !original.endsWith("%"))
          value = String(parseFloat(value) / 100);
        if (mirror) mirror.value = value;
        const valid =
          value.trim() &&
          !/url\s*\(|image-set\s*\(|[;{}]/i.test(value) &&
          CSS.supports(p, value);
        input.setAttribute("aria-invalid", String(!valid));
        if (!valid) return;
        const next = rows.filter(
          (r) => r.selector !== selector || r.property !== p,
        );
        if (
          (p === "left" || p === "top") &&
          value !== original &&
          getComputedStyle(el).position === "static"
        ) {
          field(document.createDocumentFragment(), "position").update(
            "relative",
            batch,
          );
          next.splice(
            0,
            next.length,
            ...rows.filter((r) => r.selector !== selector || r.property !== p),
          );
        }
        if (value !== original)
          next.push({
            selector,
            property: p,
            original,
            value,
            computed: old?.computed ?? computed,
            component:
              el
                .closest("[data-component],[data-testid]")
                ?.getAttribute("data-component") ||
              el.closest("[data-testid]")?.getAttribute("data-testid") ||
              el.closest("section,main,article,header,footer")?.localName,
            viewport: [innerWidth, innerHeight],
            page: page(),
          });
        commit(next, batch);
        dirty = true;
        row.classList.toggle("changed", value !== original);
        if (slider) slider.value = parseFloat(input.value);
        panel.querySelector('[title="Undo"]').disabled = !past.length;
        panel.querySelector('[title="Redo"]').disabled = !future.length;
        panel.querySelector("nav button:last-child").textContent =
          "Changes (" + rows.length + ")";
      }
      function finish() {
        if (dirty) {
          dirty = false;
          session = {};
          render();
        }
      }
      input.oninput = () => update(input.value);
      input.onkeydown = (e) => {
        if (e.key === "Enter") {
          input.blur();
          return;
        }
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          const m = input.value.match(/^(-?[\d.]+)([a-z%]*)$/i);
          if (m && Number.isFinite(+m[1])) {
            e.preventDefault();
            const u = m[2],
              s =
                p === "scale" || ["rem", "em"].includes(u)
                  ? 0.01
                  : p === "font-weight"
                    ? 100
                    : 1;
            const delta =
              (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1) * s;
            update(Number((+m[1] + delta).toFixed(3)) + u);
          }
        }
      };
      input.onblur = () => {
        session = {};
        last = null;
      };
      if (mirror) {
        mirror.value = input.value;
        mirror.oninput = () => update(mirror.value);
        mirror.onchange = finish;
      }
      if (/color/.test(p) || (token && CSS.supports("color", computed))) {
        const c = node(row, "input");
        c.type = "color";
        c.title = "Choose color";
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.fillStyle = computed;
        if (ctx.fillStyle.startsWith("#")) c.value = ctx.fillStyle;
        row.insertBefore(c, input);
        c.oninput = () => update(c.value);
        c.onchange = finish;
      }
      const numeric = input.value.match(/^(-?[\d.]+)([a-z%]*)$/i);
      if (numeric && Number.isFinite(+numeric[1])) {
        const unit = numeric[2],
          step =
            p === "scale" || ["rem", "em"].includes(unit)
              ? 0.01
              : p === "font-weight"
                ? 100
                : 1;
        const fmt = (n) => Number(n.toFixed(3)) + unit;
        let val;
        label.style.cssText = "cursor:ew-resize;touch-action:none";
        label.onclick = (e) => {
          if (e.altKey) {
            e.preventDefault();
            commit(
              rows.filter((r) => r.selector !== selector || r.property !== p),
            );
            render();
          }
        };
        drag(
          label,
          () => (val = parseFloat(input.value)),
          (_x, _y, m, dx) => {
            val += dx * step * (m.shiftKey ? 10 : 1);
            update(fmt(val));
          },
          finish,
        );
        if ((unit && p !== "opacity") || p === "line-height") {
          const units = /deg|turn|rad/.test(unit)
            ? ["deg", "rad", "turn"]
            : ["px", "%", "em", "rem", "vw", "vh", "ch"];
          input.style.width = "72px";
          menu(
            row,
            [...new Set([unit, ...units])].map((u) => [u, u || "—"]),
            unit,
            (u) => {
              update(parseFloat(input.value) + u);
              finish();
            },
            "Unit",
          );
        }
        if (
          !token &&
          [
            "opacity",
            "scale",
            "font-size",
            "font-weight",
            "gap",
            "border-radius",
            "line-height",
            "letter-spacing",
            "rotate",
          ].includes(p)
        ) {
          slider = node(
            node(parent, "div", null, "row"),
            "input",
            null,
            "fill",
          );
          slider.type = "range";
          slider.title = p;
          slider.min = Math.min(
            +numeric[1],
            p === "rotate" ? -180 : p === "letter-spacing" ? -10 : 0,
          );
          slider.max = Math.max(
            +numeric[1],
            { opacity: 100, scale: 3, "font-weight": 1000, rotate: 360 }[p] ||
              (["rem", "em"].includes(unit) ? 8 : 120),
          );
          slider.step = step;
          slider.value = numeric[1];
          slider.oninput = () => update(fmt(+slider.value));
          slider.onchange = finish;
        }
      }
      button(
        row,
        "↺",
        () => {
          commit(
            rows.filter((r) => r.selector !== selector || r.property !== p),
          );
          render();
        },
        "Reset " + p,
      );
      return { row, input, label, update, finish };
    }
    controls({
      el,
      group,
      node,
      button,
      field,
      render,
      opened,
      target,
      hiddenLayers,
      highlight: (region) => {
        activeRegion = region;
      },
    });
    for (const [name, props] of Object.entries(groups))
      group(name, (d) => {
        for (const p of props.split(" ")) {
          if (!["margin", "padding"].includes(p)) {
            field(d, p);
            continue;
          }
          const separate = split.has(p);
          button(
            node(d, "section"),
            p + " · " + (separate ? "Independent" : "Linked"),
            () => {
              if (separate) split.delete(p);
              else split.add(p);
              render();
            },
            "Toggle individual controls",
          );
          if (!separate) field(d, p);
          else {
            const box = node(d, "div", null, "box");
            for (const side of ["top", "right", "bottom", "left"]) {
              const m = node(box, "input");
              m.title = p + "-" + side;
              field(d, m.title, target, m);
            }
            node(box, "span", p);
          }
        }
      });
    group("Design tokens", (d) => {
      menu(
        node(d, "section"),
        [
          ["local", "Local · current target"],
          ["global", "Global · :root"],
        ],
        global ? "global" : "local",
        (v) => {
          global = v === "global";
          render();
        },
        "Variable scope",
      );
      const search = node(node(d, "section"), "input", null, "fill");
      search.placeholder = "Filter CSS variables";
      const list = node(d, "div");
      function populate() {
        list.replaceChildren();
        for (const t of info.tokens.filter((t) => t.includes(search.value)))
          field(list, t, global ? ":root" : target);
      }
      search.oninput = populate;
      populate();
      if (!info.tokens.length) node(d, "p", "No CSS variables detected.");
    });
  }
  function close() {
    controller?.abort();
    controller = null;
    cancelAnimationFrame(frame);
    host?.remove();
    picking = false;
    altDown = false;
    hoveredEl = null;
    activeRegion = null;
    main = null;
    host = root = hover = outline = guides = spacing = panel = null;
  }
  function open() {
    controller = new AbortController();
    host = document.createElement("design-inspector-overlay");
    host.style.cssText =
      "all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important";
    applyTheme();
    root = host.attachShadow({ mode: "open" });
    node(root, "style", theme);
    spacing = node(root, "div", null, "spacing-overlay");
    guides = node(root, "div", null, "guides");
    hover = node(root, "i", null, "hover");
    outline = node(root, "i");
    hover.hidden = outline.hidden = true;
    panel = node(root, "aside");
    panel.style.pointerEvents = "auto";
    document.body.append(host);
    function listen(type, fn) {
      window.addEventListener(type, fn, {
        capture: true,
        signal: controller.signal,
      });
    }
    listen("resize", () => clamp(panel.offsetLeft, panel.offsetTop));
    listen("blur", () => {
      altDown = false;
    });
    listen("keyup", (e) => {
      if (e.key === "Alt") altDown = false;
    });
    listen("keydown", (e) => {
      if (e.key === "Alt") altDown = true;
      if (picking && e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        picking = false;
        hover.hidden = true;
        render();
        return;
      }
      const active = root.activeElement || document.activeElement;
      const editing = active?.matches?.("input,select,textarea");
      if (!picking && !editing && selected?.isConnected && e.key === "Enter") {
        const nextEl = e.shiftKey
          ? selected.parentElement
          : Array.from(selected.children).find((c) => c !== host);
        if (nextEl) {
          e.preventDefault();
          e.stopImmediatePropagation();
          select(nextEl);
        }
      }
    });
    listen("pointermove", (e) => {
      const targetEl = e.target === host ? null : e.target;
      hoveredEl = targetEl;
      if (picking) draw(hover, targetEl);
    });
    for (const event of [
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "click",
      "auxclick",
      "contextmenu",
    ])
      listen(event, (e) => {
        if (!picking || e.target === host) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (event === "click") {
          const picked =
            e.metaKey || e.ctrlKey
              ? document
                  .elementsFromPoint(e.clientX, e.clientY)
                  .find((n) => n !== host) || e.target
              : e.target;
          select(picked);
        }
      });
    for (const event of ["keydown", "keyup", "click", "pointerdown"])
      root.addEventListener(event, (e) => e.stopPropagation());
    render();
    tick();
  }
  function shortcut(e) {
    if (e.ctrlKey && e.shiftKey && e.code === "KeyD") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) controller ? close() : open();
    }
  }
  function route() {
    if (key !== keyFor()) load();
  }
  load();
  window.addEventListener("keydown", shortcut, true);
  window.navigation?.addEventListener("currententrychange", route);
  window.addEventListener("popstate", route);
  window.addEventListener("design-inspector:route", route);
  return () => {
    close();
    window.removeEventListener("keydown", shortcut, true);
    window.navigation?.removeEventListener("currententrychange", route);
    window.removeEventListener("popstate", route);
    window.removeEventListener("design-inspector:route", route);
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (s) => s !== sheet,
    );
  };
}
