const help = document.querySelector(".help");
const guide = document.getElementById("guide");
help.addEventListener("click", () => {
  guide.open = true;
  guide.querySelector("summary").focus();
});
if (location.hash === "#guide") guide.open = true;
document.getElementById("invite").onclick = async () => {
  const note = document.getElementById("invite-note");
  const url = new URL("./", location.href).href;
  try {
    if (navigator.share) {
      await navigator.share({
        title: "REPLAY",
        text: "¿Qué serie, canción o video marcó tu año? Descubre tu REPLAY.",
        url,
      });
      return;
    }
    await navigator.clipboard.writeText(url);
    note.textContent = "Enlace copiado. Compártelo con tus amigos.";
  } catch (e) {
    if (e.name !== "AbortError") note.textContent = url;
  }
};
