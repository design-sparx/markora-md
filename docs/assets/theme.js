/*
 * Theme choice for the landing site: System (default), Light or Dark.
 * The colours live in CSS as light-dark() tokens; this script only sets data-theme on <html>,
 * which switches color-scheme. It runs from <head> so the saved choice is applied before first paint.
 */
(function () {
  var KEY = 'markora-site-theme';
  var ORDER = ['system', 'light', 'dark'];
  var root = document.documentElement;

  function read() {
    try {
      var saved = localStorage.getItem(KEY);
      return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch (e) {
      return 'system';
    }
  }

  function save(mode) {
    try {
      if (mode === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, mode);
    } catch (e) { /* storage blocked: the choice lasts for this page view only */ }
  }

  function apply(mode) {
    if (mode === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', mode);
  }

  // Tabler icons from the shared sprite, see assets/icons.svg.
  var icon = function (name) {
    return '<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#' + name + '"/></svg>';
  };
  var ICONS = { system: icon('device-desktop'), light: icon('sun'), dark: icon('moon') };
  var LABELS = { system: 'System', light: 'Light', dark: 'Dark' };

  var mode = read();
  apply(mode);

  document.addEventListener('DOMContentLoaded', function () {
    var host = document.querySelector('.topnav') || document.querySelector('.topbar .wrap');
    if (!host) return;

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-ghost btn-icon';

    function render() {
      var next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
      button.innerHTML = ICONS[mode];
      button.setAttribute('aria-label', 'Theme: ' + LABELS[mode] + '. Switch to ' + LABELS[next] + '.');
      button.title = 'Theme: ' + LABELS[mode];
    }

    button.addEventListener('click', function () {
      mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
      save(mode);
      apply(mode);
      render();
    });

    render();
    host.appendChild(button);
  });
})();
