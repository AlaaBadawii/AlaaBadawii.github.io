(function () {
  'use strict';

  var boundDialogs = typeof WeakSet === 'function' ? new WeakSet() : null;

  function bindBackdropClose(dialog) {
    if (boundDialogs) {
      if (boundDialogs.has(dialog)) return;
      boundDialogs.add(dialog);
    } else if (dialog.dataset.backdropBound === 'true') {
      return;
    } else {
      dialog.dataset.backdropBound = 'true';
    }

    dialog.addEventListener('click', function (event) {
      if (event.target !== dialog) return;
      if (event.clientX === 0 && event.clientY === 0) return;
      var rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      ) {
        dialog.close();
      }
    });
  }

  document.querySelectorAll('[data-dialog]').forEach(function (button) {
    var id = button.getAttribute('data-dialog');
    var dialog = id ? document.getElementById(id) : null;
    if (!dialog || typeof dialog.showModal !== 'function') return;

    bindBackdropClose(dialog);

    button.addEventListener('click', function () {
      if (!dialog.open) dialog.showModal();
    });
  });
})();
