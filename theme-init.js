(function () {
  var t = "light";
  try { if (localStorage.getItem("theme") === "dark") t = "dark"; } catch (e) {}
  document.documentElement.setAttribute("data-theme", t);
})();
