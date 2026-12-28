const ReplayShare = (() => {
  function attach(body, brand, period, title, hero, subtitle, extra, color) {
    const card = body.querySelector(".poster");
    const [back, next] = body.querySelectorAll(".pages button");
    // Mantener el desplazamiento vertical nativo, incluso cuando el dedo se mueve en diagonal.
    let start;
    card.addEventListener(
      "touchstart",
      (e) => {
        start = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    card.addEventListener(
      "touchend",
      (e) => {
        if (!start || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - start.clientX;
        const dy = e.changedTouches[0].clientY - start.clientY;
        start = null;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 2) (dx > 0 ? back : next)?.click();
      },
      { passive: true },
    );
    const share = document.createElement("button"),
      msg = document.createElement("p");
    share.className = "wide share";
    share.textContent = "Guardar o compartir";
    msg.setAttribute("role", "status");
    body.append(share, msg);
    share.onclick = async () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1350;
        const c = canvas.getContext("2d"),
          ink = "#1c1727";
        c.fillStyle = color;
        c.fillRect(0, 0, 1080, 1350);
        c.fillStyle = ink;
        function circle(x, y, r) {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
        circle(890, 90, 350);
        c.fillStyle = color;
        circle(890, 90, 118);
        c.fillStyle = ink;
        circle(890, 90, 21);
        c.font = "900 72px Arial";
        c.fillText("◀◀ REPLAY", 65, 135);
        c.font = "bold 42px Arial";
        c.fillText(brand, 70, 210);
        c.fillText(period === "all" ? "Todos los años" : period, 70, 270);
        function block(text, y, size, lines) {
          c.font = "bold " + size + "px Arial";
          let line = "",
            n = 0;
          for (const ch of Array.from(text || "")) {
            if (c.measureText(line + ch).width > 920) {
              n++;
              if (n === lines) {
                c.fillText(Array.from(line).slice(0, -2).join("") + "…", 70, y);
                return;
              }
              const gap = line.lastIndexOf(" ");
              const cut = gap > line.length / 2 ? gap : line.length;
              c.fillText(line.slice(0, cut), 70, y);
              line = line.slice(cut).trimStart();
              y += size * 1.07;
            }
            line += ch;
          }
          c.fillText(line, 70, y);
        }
        block(title, 523, 52, 2);
        const main = hero || extra;
        block(main, 710, main.length > 28 ? 68 : 100, 3);
        block(subtitle, 1040, 45, 3);
        if (hero) block(extra, 1230, 35, 2);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve));
        if (!blob) throw Error();
        const file = new File([blob], "Replay-" + brand + "-" + period + ".png", {
          type: "image/png",
        });
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file] });
            return;
          } catch (e) {
            if (e.name === "AbortError") return;
          }
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        msg.textContent = "Tarjeta PNG preparada.";
      } catch {
        msg.textContent = "No pude generar la imagen. Puedes guardar una captura de la tarjeta.";
      }
    };
  }
  return { attach };
})();
