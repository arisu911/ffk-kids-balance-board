// Interactive SVG Renderer for the 3-Circle Ocean Board (Hasobah -> Tijarah -> Jihad Bisnes)
(function (global) {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, textContent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    if (textContent !== undefined) node.textContent = textContent;
    return node;
  }

  function tileFill(tile, circleColor) {
    if (tile.type === "start") return "#ffffff";
    if (tile.type === "mata_amal" || tile.type === "charity") return "#10b981";
    if (tile.type === "skip_or_rescue") return "#ef4444";
    if (tile.type === "letter") return "#8b5cf6";
    if (tile.type === "expense" || tile.type === "card_fitrah") return "#f97316";
    return circleColor;
  }

  function renderBoard(svgEl, state, onTileClick) {
    const data = global.FFK_BOARD_DATA;
    if (!svgEl || !data) return;
    svgEl.innerHTML = "";
    svgEl.setAttribute("viewBox", "0 0 720 720");

    // 1. Deep Ocean Background
    const defs = el("defs");
    const grad = el("radialGradient", { id: "oceanBg", cx: "50%", cy: "50%", r: "65%" });
    grad.appendChild(el("stop", { offset: "0%", "stop-color": "#0f2744" }));
    grad.appendChild(el("stop", { offset: "100%", "stop-color": "#06111f" }));
    defs.appendChild(grad);
    svgEl.appendChild(defs);

    svgEl.appendChild(el("rect", { x: 0, y: 0, width: 720, height: 720, rx: 28, fill: "url(#oceanBg)", stroke: "#1e3a5f", "stroke-width": 4 }));

    // Subtle ocean corner decorations
    const deco = [
      { x: 135, y: 135, txt: "🐠" },
      { x: 585, y: 135, txt: "🐙" },
      { x: 135, y: 585, txt: "🦀" },
      { x: 585, y: 585, txt: "🐳" }
    ];
    deco.forEach(d => {
      svgEl.appendChild(el("text", { x: d.x, y: d.y, "font-size": 28, "text-anchor": "middle", "dominant-baseline": "central", opacity: "0.45" }, d.txt));
    });

    // 2. Track connecting lines for each circle
    const activeId = state ? state.currentCircle : "hasobah";

    // Outer Square track (Jihad Bisnes)
    svgEl.appendChild(el("rect", {
      x: 52, y: 52, width: 616, height: 616, rx: 14,
      fill: "none",
      stroke: activeId === "jihad_bisnes" ? "#60a5fa" : "#1d4ed8",
      "stroke-width": activeId === "jihad_bisnes" ? 10 : 5,
      opacity: activeId === "jihad_bisnes" ? 0.95 : 0.35
    }));

    // Middle Star track (Tijarah)
    const starPts = data.circles.tijarah.tiles.map(t => `${t.x},${t.y}`).join(" ");
    svgEl.appendChild(el("polygon", {
      points: starPts,
      fill: "none",
      stroke: activeId === "tijarah" ? "#fde047" : "#ca8a04",
      "stroke-width": activeId === "tijarah" ? 9 : 4,
      "stroke-linejoin": "round",
      opacity: activeId === "tijarah" ? 0.95 : 0.35
    }));

    // Inner Ring track (Hasobah)
    svgEl.appendChild(el("circle", {
      cx: 360, cy: 360, r: 108,
      fill: "none",
      stroke: activeId === "hasobah" ? "#f472b6" : "#be185d",
      "stroke-width": activeId === "hasobah" ? 9 : 4,
      opacity: activeId === "hasobah" ? 0.95 : 0.35
    }));

    // 3. Center Medallion ("FFK KIDS BALANCE BOARD")
    svgEl.appendChild(el("circle", { cx: 360, cy: 360, r: 58, fill: "#0ea5e9", stroke: "#bae6fd", "stroke-width": 3 }));
    svgEl.appendChild(el("text", { x: 360, y: 344, "font-size": 24, "text-anchor": "middle" }, "⭐"));
    svgEl.appendChild(el("text", { x: 360, y: 366, "font-size": 10, "font-weight": "800", fill: "#ffffff", "text-anchor": "middle" }, "FFK KIDS"));
    svgEl.appendChild(el("text", { x: 360, y: 380, "font-size": 9, "font-weight": "700", fill: "#e0f2fe", "text-anchor": "middle" }, "BALANCE BOARD"));

    // 4. Render tiles for all 3 circles
    for (const cId of data.circleOrder) {
      const circle = data.circles[cId];
      const isActive = cId === activeId;
      const g = el("g", { opacity: isActive ? "1" : "0.42" });

      circle.tiles.forEach((tile) => {
        const fill = tileFill(tile, circle.color);
        const textColor = (fill === "#ffffff" || fill === "#facc15") ? "#0f172a" : "#ffffff";
        const w = cId === "jihad_bisnes" ? 54 : cId === "tijarah" ? 44 : 42;
        const h = cId === "jihad_bisnes" ? 36 : cId === "tijarah" ? 28 : 28;

        const tileGroup = el("g", { class: "board-tile", style: "cursor:pointer;" });
        tileGroup.appendChild(el("rect", {
          x: tile.x - w / 2,
          y: tile.y - h / 2,
          width: w,
          height: h,
          rx: 8,
          fill: fill,
          stroke: isActive ? "#ffffff" : "#334155",
          "stroke-width": tile.type === "start" ? 2.5 : 1.5
        }));

        tileGroup.appendChild(el("text", {
          x: tile.x,
          y: tile.y + 1,
          "font-size": cId === "jihad_bisnes" ? 9 : 8,
          "font-weight": "800",
          fill: textColor,
          "text-anchor": "middle",
          "dominant-baseline": "central"
        }, tile.short));

        tileGroup.addEventListener("click", () => {
          if (onTileClick) onTileClick(circle, tile);
        });
        g.appendChild(tileGroup);
      });

      svgEl.appendChild(g);
    }

    // 5. Render Player Tokens (gundu) on the active circle
    if (state && Array.isArray(state.players)) {
      const activeCircle = data.circles[activeId];
      const byTile = new Map();
      state.players.forEach((p, idx) => {
        const list = byTile.get(p.tileIndex) || [];
        list.push({ p, idx });
        byTile.set(p.tileIndex, list);
      });

      const offsets = [
        { dx: -12, dy: -12 },
        { dx: 12, dy: -12 },
        { dx: -12, dy: 12 },
        { dx: 12, dy: 12 }
      ];

      byTile.forEach((group, tileIdx) => {
        const tile = activeCircle.tiles[tileIdx % activeCircle.tiles.length];
        if (!tile) return;
        group.forEach(({ p, idx }, posInGroup) => {
          const off = group.length === 1 ? { dx: 0, dy: -18 } : offsets[posInGroup % offsets.length];
          const tx = tile.x + off.dx;
          const ty = tile.y + off.dy;
          const isCurrent = idx === state.currentPlayerIndex;

          const tok = el("g", { class: "player-token" });
          if (isCurrent) {
            tok.appendChild(el("circle", {
              cx: tx, cy: ty, r: 16,
              fill: "none", stroke: "#ffffff", "stroke-width": 2.5, "stroke-dasharray": "4 2"
            }));
          }
          tok.appendChild(el("circle", {
            cx: tx, cy: ty, r: 12,
            fill: p.colorHex || "#f43f5e",
            stroke: "#ffffff",
            "stroke-width": 2
          }));
          tok.appendChild(el("text", {
            x: tx, y: ty + 1,
            "font-size": 12,
            "text-anchor": "middle",
            "dominant-baseline": "central"
          }, p.emoji || "🦀"));
          svgEl.appendChild(tok);
        });
      });
    }
  }

  global.FFK_BOARD_SVG = { renderBoard };
})(window);
