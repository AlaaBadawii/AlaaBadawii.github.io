(function () {
  'use strict';

  var boundDialogs = typeof WeakSet === 'function' ? new WeakSet() : null;
  var scrollLocked = false;
  var savedScrollY = 0;

  function lockScroll() {
    if (scrollLocked) return;
    savedScrollY = window.scrollY || window.pageYOffset || 0;
    var scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.top = '-' + savedScrollY + 'px';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = scrollbarWidth + 'px';
    }
    document.documentElement.classList.add('modal-open');
    scrollLocked = true;
  }

  function unlockScrollIfNoneOpen(restoreOpener) {
    if (document.querySelector('dialog[open]')) return;
    if (scrollLocked) {
      document.documentElement.classList.remove('modal-open');
      document.body.style.top = '';
      document.body.style.paddingRight = '';
      scrollLocked = false;
      window.scrollTo({ top: savedScrollY, behavior: 'instant' });
    }
    if (restoreOpener && typeof restoreOpener.focus === 'function') {
      try {
        restoreOpener.focus({ preventScroll: true });
      } catch (err) {
        restoreOpener.focus();
      }
    }
  }

  function bindDialog(dialog) {
    if (boundDialogs) {
      if (boundDialogs.has(dialog)) return;
      boundDialogs.add(dialog);
    } else if (dialog.dataset.dialogBound === 'true') {
      return;
    } else {
      dialog.dataset.dialogBound = 'true';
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

    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeModal(dialog, false);
    });

    dialog.addEventListener('submit', function (event) {
      var form = event.target;
      if (form && form.getAttribute && form.getAttribute('method') === 'dialog') {
        event.preventDefault();
        closeModal(dialog, false);
      }
    });

    dialog.addEventListener('close', function () {
      var opener = dialog._skipFocusRestore ? null : dialog._lastOpener;
      dialog._skipFocusRestore = false;
      dialog._lastOpener = null;
      unlockScrollIfNoneOpen(opener);
    });
  }

  function openModal(dialog, opener) {
    if (!dialog || typeof dialog.showModal !== 'function') return;
    bindDialog(dialog);
    dialog._lastOpener = opener || document.activeElement || null;
    dialog._skipFocusRestore = false;
    lockScroll();
    if (!dialog.open) dialog.showModal();
    var body = dialog.querySelector('.sim-dialog-body');
    if (body) body.scrollTop = 0;
  }

  function closeModal(dialog, skipFocusRestore) {
    if (!dialog || !dialog.open) return;
    var opener = skipFocusRestore ? null : dialog._lastOpener;
    dialog._skipFocusRestore = true;
    dialog._lastOpener = null;
    dialog.close();
    unlockScrollIfNoneOpen(opener);
  }

  window.__portfolioModal = {
    bind: bindDialog,
    open: openModal,
    close: closeModal
  };

  document.querySelectorAll('dialog').forEach(bindDialog);

  document.querySelectorAll('[data-dialog]').forEach(function (button) {
    var id = button.getAttribute('data-dialog');
    var dialog = id ? document.getElementById(id) : null;
    if (!dialog) return;

    button.addEventListener('click', function () {
      openModal(dialog, button);
    });
  });
})();
