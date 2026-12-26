(function () {
  try {
    var mode = localStorage.getItem("smart_hotel_user_theme_v1");
    if (mode !== "dark" && mode !== "light") {
      var raw = localStorage.getItem("smart_hotel_platform_state_v1");
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.settings && parsed.settings.themePreset === "royal-black-gold") {
          mode = "dark";
        }
      }
    }
    var isDark = mode === "dark";
    var root = document.documentElement;
    root.dataset.theme = isDark ? "royal-black-gold" : "clean-white-charcoal";
    root.classList.toggle("dark", isDark);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#09090B" : "#F7F7F5");
  } catch (e) {}
})();
