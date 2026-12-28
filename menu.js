const help = document.querySelector(".help");
const guide = document.getElementById("guide");
help.addEventListener("click", () => {
  guide.open = true;
  guide.querySelector("summary").focus();
});
if (location.hash === "#guide") guide.open = true;
