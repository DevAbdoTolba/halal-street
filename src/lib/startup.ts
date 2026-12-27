// Runs before React. It must work even if the entry bundle itself never arrives.
// The retry flag travels with the URL, so blocked storage cannot cause a reload loop.
export const startupGuard = String.raw`
(function () {
  var key = "_daftar_retry";
  var url = new URL(location.href);
  var retried = url.searchParams.has(key);
  var timer;
  function loadAgain() {
    var next = new URL(location.href);
    next.searchParams.set(key, String(Date.now()));
    location.replace(next.href);
  }
  function check() {
    if (!document.querySelector("[data-daftar-starting]")) return;
    if (!retried && navigator.onLine !== false) {
      retried = true;
      loadAgain();
    } else {
      document.documentElement.dataset.daftarSlow = "true";
    }
  }
  function failed(event) {
    var script = event.target;
    if (script && script.tagName === "SCRIPT" && script.src.indexOf("/_next/static/") !== -1) {
      clearTimeout(timer);
      timer = setTimeout(check, 350);
    }
  }
  window.addEventListener("error", failed, true);
  timer = setTimeout(check, 12000);
  document.addEventListener("click", function (event) {
    if (event.target.closest && event.target.closest("[data-daftar-reload]")) {
      event.preventDefault();
      loadAgain();
    }
  });
  if (retried) {
    document.documentElement.dataset.daftarSlow = "true";
    url.searchParams.delete(key);
    history.replaceState(history.state, "", url.href);
  }
})();
`;
