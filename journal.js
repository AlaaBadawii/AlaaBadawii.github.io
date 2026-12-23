(function () {
  'use strict';

  var filterButtons = document.querySelectorAll('.log-filter');
  var logEntries = document.querySelectorAll('.log-entry');
  var logCount = document.getElementById('log-count');

  function applyLogFilter(filter) {
    var shown = 0;
    for (var i = 0; i < logEntries.length; i++) {
      var entry = logEntries[i];
      var cats = (entry.getAttribute('data-category') || '').split(/\s+/);
      var match = filter === 'all' || cats.indexOf(filter) !== -1;
      entry.hidden = !match;
      if (match) shown++;
    }
    for (var j = 0; j < filterButtons.length; j++) {
      var b = filterButtons[j];
      var active = b.getAttribute('data-filter') === filter;
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.classList.toggle('active', active);
    }
    if (logCount) {
      logCount.textContent = 'Showing ' + shown + ' of ' + logEntries.length + ' entries';
    }
  }

  for (var f = 0; f < filterButtons.length; f++) {
    filterButtons[f].addEventListener('click', function () {
      applyLogFilter(this.getAttribute('data-filter'));
    });
  }
})();
