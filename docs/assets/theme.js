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

  var svg = function (body) {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  };
  var ICONS = {
    system: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
    light: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    dark: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  };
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
