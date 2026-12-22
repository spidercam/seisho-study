import { glyph } from "./icons.js";
// All visual shortcuts use the same draft and undo path as raw CSS fields.
export function controls({
  el,
  group,
  node,
  button,
  field,
  render,
  opened,
  target = "",
  hiddenLayers = new Map(),
  highlight = () => {},
}) {
  const css = getComputedStyle(el);
  const bar = (parent, cls = "pair") => node(parent, "div", null, cls);
  function icon(parent, title, path, fn, on = false) {
    const b = button(parent, "", fn, title, on);
    b.setAttribute("aria-label", title);
    glyph(b, path);
    b.setAttribute("aria-pressed", String(on));
    return b;
  }
  function compact(parent, p, name) {
    const f = field(parent, p);
    f.row.classList.add("compact");
    if (name.length > 3) glyph(f.label, name);
    else f.label.dataset.short = name;
    f.label.title = p + " (drag to scrub · Alt+click to reset)";
    f.input.setAttribute("aria-label", p);
    return f;
  }
  function watchSpacing(f, region) {
    f.row.addEventListener("mouseenter", () => highlight(region));
    f.row.addEventListener("mouseleave", () => highlight(null));
    f.row.addEventListener("focusin", () => highlight(region));
    f.row.addEventListener("focusout", () => highlight(null));
    return f;
  }
  function layerTools(d, key, label, { hide, current, add }) {
    const wrap = node(d, "div", null, "layer-actions");
    const isHidden = hiddenLayers.has(key);
    icon(
      wrap,
      (isHidden ? "Show " : "Hide ") + label,
      isHidden ? "eye-off" : "eye",
      () => {
        if (hiddenLayers.has(key)) {
          const saved = hiddenLayers.get(key);
          hiddenLayers.delete(key);
          set(saved);
        } else {
          hiddenLayers.set(key, current());
          set(hide);
        }
      },
      isHidden,
    );
    if (add) icon(wrap, add.title, "plus", add.fn);
  }
  function set(props) {
    const session = {};
    for (const [p, v] of Object.entries(props))
      field(document.createDocumentFragment(), p).update(v, session);
    render();
  }
  function remember(details, key) {
    details.open = opened.has(key);
    details.ontoggle = () => {
      if (details.isConnected)
        details.open ? opened.add(key) : opened.delete(key);
    };
  }
  function advanced(d, props) {
    const more = node(d, "details", null, "more");
    node(more, "summary", "More options");
    remember(more, props);
    for (const p of props.split(" ")) field(more, p);
  }
  group("Position", (d) => {
    function action(parent, title, name, fn, on) {
      const b = icon(parent, title, name, fn, on);
      b.classList.add("action");
    }
    action(
      d,
      "Ignore auto layout",
      "scan-square",
      () =>
        set({ position: css.position === "absolute" ? "static" : "absolute" }),
      css.position === "absolute",
    );
    const tools = bar(d);
    for (const vertical of [false, true]) {
      const seg = bar(tools, "seg");
      for (const [i, name] of (vertical
        ? ["top", "middle", "bottom"]
        : ["left", "center", "right"]
      ).entries()) {
        const axis = vertical ? "top" : "left",
          size = vertical ? "height" : "width";
        const offset = () => {
          const parent = el.parentElement.getBoundingClientRect(),
            r = el.getBoundingClientRect();
          return parent[axis] - r[axis] + ((parent[size] - r[size]) * i) / 2;
        };
        const b = icon(
          seg,
          "Align " + name + " to parent",
          "align-" +
            ["start", "center", "end"][i] +
            (vertical ? "-horizontal" : "-vertical"),
          () => {
            const delta = offset();
            const current =
              css.position === "static" ? 0 : parseFloat(css[axis]) || 0;
            set({
              ...(css.position === "static" ? { position: "relative" } : {}),
              [axis]: Math.round((current + delta) * 100) / 100 + "px",
            });
          },
          !!el.parentElement && Math.abs(offset()) < 0.5,
        );
        b.disabled = !el.parentElement;
      }
    }
    const pos = bar(d);
    compact(pos, "left", "X");
    compact(pos, "top", "Y");
    const rot = bar(d);
    compact(rot, "rotate", "∠");
    const seg = bar(rot, "seg");
    icon(seg, "Rotate 90°", "rotate-cw", () => {
      const a = css.rotate;
      const degrees =
        (parseFloat(a) || 0) *
        (a.endsWith("turn")
          ? 360
          : a.endsWith("grad")
            ? 0.9
            : a.endsWith("rad")
              ? 180 / Math.PI
              : 1);
      set({ rotate: degrees + 90 + "deg" });
    });
    for (const axis of [0, 1]) {
      icon(
        seg,
        axis ? "Flip vertically" : "Flip horizontally",
        axis ? "flip-vertical" : "flip-horizontal",
        () => {
          const values =
            css.scale === "none" ? [1] : css.scale.split(" ").map(Number);
          if (values.length === 1) values.push(values[0]);
          values[axis] *= -1;
          set({ scale: values.join(" ") });
        },
      );
    }
    advanced(d, "position right bottom z-index translate scale");
  });
  group("Auto layout", (d) => {
    const flex = css.display.includes("flex"),
      grid = css.display.includes("grid");
    const col = flex && css.flexDirection.startsWith("column");
    const seg = bar(d, "seg modes");
    for (const [title, name, display, direction] of [
      ["Block", "layout-freeform", "block"],
      ["Vertical stack", "layout-arrow-down", "flex", "column"],
      ["Horizontal stack", "layout-arrow-right", "flex", "row"],
      ["Grid", "layout-grid", "grid"],
    ])
      icon(
        seg,
        title,
        name,
        () =>
          set({
            display,
            ...(direction ? { "flex-direction": direction } : {}),
          }),
        direction
          ? flex && css.flexDirection.startsWith(direction)
          : display === "grid"
            ? grid
            : css.display === "block",
      );
    icon(
      seg,
      "Wrap children",
      "wrap-text",
      () =>
        set(
          flex
            ? { "flex-wrap": css.flexWrap === "nowrap" ? "wrap" : "nowrap" }
            : { display: "flex", "flex-direction": "row", "flex-wrap": "wrap" },
        ),
      flex && css.flexWrap !== "nowrap",
    );
    const dims = bar(d);
    for (const [p, short] of [
      ["width", "W"],
      ["height", "H"],
    ]) {
      const f = compact(dims, p, short);
      const menu = node(f.row, "select", null, "sizing");
      menu.title = p + " sizing";
      for (const [text, v] of [
        ["Sizing", ""],
        ["Fixed", css[p]],
        ["Hug contents", "fit-content"],
        ["Fill container", "100%"],
        ["Auto", "auto"],
      ]) {
        const option = node(menu, "option", text);
        option.value = v;
      }
      menu.onchange = () => {
        if (menu.value) set({ [p]: menu.value });
      };
      f.row.append(glyph(f.row, "chevron-down"));
    }
    if (flex || grid) {
      const layout = bar(d, "pair auto");
      const matrix = bar(layout, "matrix" + (col ? " column" : ""));
      const main = grid ? "justify-items" : "justify-content";
      const direction = css.direction === "rtl";
      const reverse = flex && css.flexDirection.endsWith("reverse");
      const spaceBetween = flex && css.justifyContent === "space-between";
      const positions = ["start", "center", "end"];
      const normalize = (v, flip) =>
        v.startsWith("flex-") && flip
          ? v === "flex-start"
            ? "end"
            : "start"
          : v.replace("flex-", "").replace("normal", "start");
      const bars = (alignAxis, single = -1) => {
        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("aria-hidden", "true");
        const lengths = [8, 12, 6];
        const offsets = [3, 7, 11];
        const indices = single >= 0 ? [single] : [0, 1, 2];
        for (const i of indices) {
          const len = lengths[i];
          const pos =
            alignAxis === "start"
              ? 2
              : alignAxis === "end"
                ? 14 - len
                : (16 - len) / 2;
          const fixed = single >= 0 ? 7 : offsets[i];
          const r = document.createElementNS(ns, "rect");
          r.setAttribute("x", String(col ? pos : fixed));
          r.setAttribute("y", String(col ? fixed : pos));
          r.setAttribute("width", String(col ? len : 2));
          r.setAttribute("height", String(col ? 2 : len));
          r.setAttribute("rx", "1");
          svg.append(r);
        }
        return svg;
      };
      for (const y of positions)
        for (const x of positions) {
          const horizontal = direction
            ? positions[2 - positions.indexOf(x)]
            : x;
          const align = col ? horizontal : y,
            justify = col ? y : horizontal;
          const crossMatch =
            normalize(
              css.alignItems,
              flex && css.flexWrap === "wrap-reverse",
            ) === align;
          const active = spaceBetween
            ? crossMatch
            : crossMatch &&
              normalize(css.getPropertyValue(main), reverse) === justify;
          const title = x + " / " + y;
          const b = button(
            matrix,
            "",
            () => set({ "align-items": align, [main]: justify }),
            title,
            active,
          );
          if (active) {
            b.append(
              bars(
                col ? x : y,
                spaceBetween ? positions.indexOf(col ? y : x) : -1,
              ),
            );
          }
          b.setAttribute("aria-label", title);
          b.setAttribute("aria-pressed", String(active));
        }
      const space = bar(layout, "gaps");
      watchSpacing(
        compact(
          space,
          "gap",
          col
            ? "align-vertical-space-between"
            : "align-horizontal-space-between",
        ),
        "gap",
      );
      if (flex)
        button(
          space,
          "Space between",
          () =>
            set({
              "justify-content":
                css.justifyContent === "space-between"
                  ? "start"
                  : "space-between",
            }),
          "Distribute children",
          css.justifyContent === "space-between",
        );
      if (grid || css.flexWrap !== "nowrap") {
        const gapProp = col ? "column-gap" : "row-gap";
        watchSpacing(
          compact(
            space,
            gapProp,
            col ? "stretch-vertical" : "stretch-horizontal",
          ),
          gapProp,
        );
      }
    }
    const splitPads = opened.has("auto-padding-split");
    const pads = bar(d, "pads-row");
    if (!splitPads) {
      watchSpacing(
        compact(pads, "padding-inline", "stretch-vertical"),
        "padding-inline",
      );
      watchSpacing(
        compact(pads, "padding-block", "stretch-horizontal"),
        "padding-block",
      );
    } else {
      watchSpacing(compact(pads, "padding-top", "T"), "padding-top");
      watchSpacing(compact(pads, "padding-right", "R"), "padding-right");
    }
    icon(
      pads,
      "Individual padding",
      "maximize",
      () => {
        if (splitPads) opened.delete("auto-padding-split");
        else opened.add("auto-padding-split");
        render();
      },
      splitPads,
    );
    if (splitPads) {
      const pads2 = bar(d, "pads-row");
      watchSpacing(compact(pads2, "padding-bottom", "B"), "padding-bottom");
      watchSpacing(compact(pads2, "padding-left", "L"), "padding-left");
      node(pads2, "span");
    }
    const clip = node(d, "label", null, "clip");
    const check = node(clip, "input");
    check.type = "checkbox";
    check.checked = ["hidden", "clip"].includes(css.overflow);
    check.onchange = () =>
      set({ overflow: check.checked ? "hidden" : "visible" });
    node(clip, "span", "Clip content");
    advanced(
      d,
      "display flex-direction flex-wrap align-items align-self align-content justify-content justify-items " +
        (css.display.includes("flex") || css.display.includes("grid")
          ? ""
          : "gap ") +
        "grid-template-columns grid-template-rows row-gap column-gap min-width max-width min-height max-height overflow",
    );
  });
  group("Appearance", (d) => {
    const pair = bar(d);
    compact(pair, "opacity", "opacity");
    compact(pair, "border-radius", "radius");
    const corners = node(d, "details", null, "more");
    node(corners, "summary", "Individual corners");
    remember(corners, "corners");
    for (const sides of [
      ["top-left", "top-right"],
      ["bottom-left", "bottom-right"],
    ]) {
      const line = bar(corners);
      for (const side of sides)
        compact(
          line,
          "border-" + side + "-radius",
          side
            .split("-")
            .map((s) => s[0].toUpperCase())
            .join(""),
        );
    }
  });
  group("Typography", (d) => {
    compact(bar(d, "single"), "font-family", "Aa");
    const row1 = bar(d);
    compact(row1, "font-weight", "Wt");
    compact(row1, "font-size", "Sz");
    const row2 = bar(d);
    compact(row2, "line-height", "move-vertical");
    compact(row2, "letter-spacing", "move-horizontal");
    const row3 = bar(d);
    compact(row3, "color", "");
    const alignSeg = bar(row3, "seg");
    for (const [title, name, val] of [
      ["Align left", "align-left", "left"],
      ["Align center", "align-center", "center"],
      ["Align right", "align-right", "right"],
      ["Justify text", "align-justify", "justify"],
    ])
      icon(
        alignSeg,
        title,
        name,
        () => set({ "text-align": val }),
        css.textAlign === val || (val === "left" && css.textAlign === "start"),
      );
    advanced(d, "text-align font-style text-transform text-decoration");
  });
  group("Fill", (d) => {
    layerTools(d, target + ":fill", "fill", {
      hide: { "background-color": "transparent", "background-image": "none" },
      current: () => ({
        "background-color": css.backgroundColor,
        "background-image": css.backgroundImage,
      }),
    });
    const gradKey = "fill-grad:" + target;
    const isGrad =
      opened.has(gradKey) ||
      (!opened.has("fill-solid:" + target) &&
        css.backgroundImage.startsWith("linear-gradient"));
    const modeBar = bar(d, "seg fill-mode");
    button(
      modeBar,
      "Solid",
      () => {
        opened.delete(gradKey);
        opened.add("fill-solid:" + target);
        render();
      },
      "Solid fill",
      !isGrad,
    );
    button(
      modeBar,
      "Gradient",
      () => {
        opened.add(gradKey);
        opened.delete("fill-solid:" + target);
        render();
      },
      "Linear gradient fill",
      isGrad,
    );
    if (!isGrad) {
      const f = compact(bar(d, "paint"), "background-color", "");
      const color = f.row.querySelector("[type=color]");
      const alpha = node(f.row, "input");
      alpha.type = "number";
      alpha.min = 0;
      alpha.max = 100;
      alpha.title = "Fill opacity (%)";
      const ctx = document.createElement("canvas").getContext("2d");
      const hex = (n) => n.toString(16).padStart(2, "0");
      function sync() {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = css.backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        const rgba = ctx.getImageData(0, 0, 1, 1).data;
        color.value = "#" + Array.from(rgba.slice(0, 3), hex).join("");
        alpha.value = Math.round(rgba[3] / 2.55);
      }
      sync();
      f.input.addEventListener("input", sync);
      node(f.row, "span", "%");
      const paint = () => {
        if (alpha.value !== "" && alpha.validity.valid)
          f.update(color.value + hex(Math.round((+alpha.value * 255) / 100)));
      };
      color.oninput = () => {
        if (+alpha.value === 0) alpha.value = 100;
        paint();
      };
      alpha.oninput = paint;
      alpha.onchange = f.finish;
    } else {
      const parsed = css.backgroundImage.match(
        /linear-gradient\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/i,
      );
      const ctx = document.createElement("canvas").getContext("2d");
      const toHex = (c, fallback) => {
        ctx.fillStyle = fallback;
        ctx.fillStyle = c || fallback;
        return ctx.fillStyle.startsWith("#") ? ctx.fillStyle : fallback;
      };
      const row = bar(d, "grad-row");
      const angle = node(row, "input");
      angle.value = parsed ? parsed[1].trim() : "135deg";
      angle.title = "Gradient angle";
      angle.setAttribute("aria-label", "Gradient angle");
      const c1 = node(row, "input");
      c1.type = "color";
      c1.title = "Gradient start color";
      c1.value = toHex(parsed?.[2]?.trim(), "#6366f1");
      const c2 = node(row, "input");
      c2.type = "color";
      c2.title = "Gradient end color";
      c2.value = toHex(parsed?.[3]?.trim(), "#ec4899");
      const applyGrad = () =>
        set({
          "background-image": `linear-gradient(${angle.value || "135deg"}, ${c1.value}, ${c2.value})`,
        });
      angle.onchange = applyGrad;
      c1.onchange = applyGrad;
      c2.onchange = applyGrad;
    }
    advanced(d, "background-image");
  });
  group("Stroke", (d) => {
    layerTools(d, target + ":stroke", "stroke", {
      hide: { "border-style": "none" },
      current: () => ({
        "border-style": css.borderTopStyle,
        "border-width": css.borderTopWidth,
        "border-color": css.borderTopColor,
      }),
      add: {
        title: "Add stroke",
        fn: () => set({ "border-style": "solid", "border-width": "1px" }),
      },
    });
    field(d, "border-color");
    field(d, "border-width");
    field(d, "border-style");
  });
  group("Effects", (d) => {
    layerTools(d, target + ":effects", "effects", {
      hide: { "box-shadow": "none", "backdrop-filter": "none" },
      current: () => ({
        "box-shadow": css.boxShadow,
        "backdrop-filter": css.backdropFilter,
      }),
      add: {
        title: "Add shadow",
        fn: () => set({ "box-shadow": "0 4px 16px rgb(0 0 0 / 15%)" }),
      },
    });
    field(d, "box-shadow");
    field(d, "backdrop-filter");
  });
  group("Selection colors", (d) => {
    const palette = new Set();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT);
    let n = el;
    for (let i = 0; n && i < 400; i++, n = walker.nextNode()) {
      const s = getComputedStyle(n);
      for (const c of [
        s.color,
        s.backgroundColor,
        s.borderTopStyle === "none" ? "" : s.borderTopColor,
      ])
        if (c && c !== "rgba(0, 0, 0, 0)") palette.add(c);
    }
    const swatches = bar(d, "swatches");
    for (const c of palette) {
      const b = button(
        swatches,
        "",
        () => set({ "background-color": c }),
        "Use as fill · " + c,
      );
      b.style.background = c;
      b.setAttribute("aria-label", b.title);
    }
  });
}
