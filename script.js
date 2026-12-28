(function () {
  'use strict';

  var boundDialogs = typeof WeakSet === 'function' ? new WeakSet() : null;
  var scrollLocked = false;
  var historyPending = false;
  var historyFrame = 0;
  var savedScrollY = 0;
  var CLOSE_DURATION_MS = 220;

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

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
      if (historyPending) {
        settleHistory();
        return;
      }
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

  function clearPendingOpen(dialog) {
    if (dialog._openRaf1) {
      cancelAnimationFrame(dialog._openRaf1);
      dialog._openRaf1 = 0;
    }
    if (dialog._openRaf2) {
      cancelAnimationFrame(dialog._openRaf2);
      dialog._openRaf2 = 0;
    }
  }

  function clearPendingClose(dialog) {
    clearPendingOpen(dialog);
    if (dialog._closeTimer) {
      clearTimeout(dialog._closeTimer);
      dialog._closeTimer = null;
    }
    if (dialog._onTransitionEnd) {
      dialog.removeEventListener('transitionend', dialog._onTransitionEnd);
      dialog._onTransitionEnd = null;
    }
    dialog._closing = false;
  }

  function finishClose(dialog, opener, onClosed) {
    clearPendingClose(dialog);
    dialog.classList.remove('is-open', 'is-closing');
    dialog._skipFocusRestore = true;
    // Native close() can focus the opener even when our own restoration is skipped.
    var trigger = dialog._lastOpener;
    var suppressFocus = historyPending && trigger && !trigger.inert;
    dialog._lastOpener = null;
    if (suppressFocus) trigger.inert = true;
    try {
      if (dialog.open) dialog.close();
    } finally {
      if (suppressFocus) trigger.inert = false;
    }
    // Traversal supersedes even a citation or ordinary dismissal already fading out.
    if (historyPending) onClosed = null;
    unlockScrollIfNoneOpen(opener);
    if (typeof onClosed === 'function') onClosed();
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
        closeModal(dialog, false);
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
      if (dialog.open) return; // A queued close event can outlive a reopen.
      clearPendingClose(dialog);
      dialog.classList.remove('is-open', 'is-closing');
      var opener = dialog._skipFocusRestore ? null : dialog._lastOpener;
      dialog._skipFocusRestore = false;
      dialog._lastOpener = null;
      unlockScrollIfNoneOpen(opener);
    });
  }

  function openModal(dialog, opener) {
    if (!dialog || typeof dialog.showModal !== 'function') return;
    cancelAnimationFrame(historyFrame);
    bindDialog(dialog);
    clearPendingClose(dialog);
    dialog.classList.remove('is-closing', 'is-open');
    dialog._lastOpener = opener || document.activeElement || null;
    dialog._skipFocusRestore = false;
    lockScroll();
    if (!dialog.open) dialog.showModal();
    var body = dialog.querySelector('.sim-dialog-body');
    if (body) body.scrollTop = 0;

    if (prefersReducedMotion()) {
      dialog.classList.add('is-open');
      return;
    }

    // Commit and paint the initial hidden/offset frame first, then activate the opening transition.
    dialog._openRaf1 = requestAnimationFrame(function () {
      dialog._openRaf1 = 0;
      dialog._openRaf2 = requestAnimationFrame(function () {
        dialog._openRaf2 = 0;
        if (dialog.open && !dialog._closing) {
          dialog.classList.add('is-open');
        }
      });
    });
  }

  function closeModal(dialog, skipFocusRestore, onClosed) {
    if (!dialog || !dialog.open || dialog._closing) return;
    var opener = skipFocusRestore ? null : dialog._lastOpener;
    var hadOpened = dialog.classList.contains('is-open');
    clearPendingOpen(dialog);

    if (prefersReducedMotion() || !hadOpened) {
      finishClose(dialog, opener, onClosed);
      return;
    }

    dialog._closing = true;
    dialog.classList.remove('is-open');
    dialog.classList.add('is-closing');

    var done = false;
    function complete() {
      if (done) return;
      done = true;
      finishClose(dialog, opener, onClosed);
    }

    dialog._onTransitionEnd = function (event) {
      if (event.target === dialog && event.propertyName === 'opacity') {
        complete();
      }
    };
    dialog.addEventListener('transitionend', dialog._onTransitionEnd);
    dialog._closeTimer = setTimeout(complete, CLOSE_DURATION_MS + 50);
  }

  function scrollToHash(hash, pushHistory) {
    if (!hash || hash.charAt(0) !== '#') return;
    var id = hash.slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;

    var behavior = prefersReducedMotion() ? 'auto' : 'smooth';

    if (pushHistory && window.history && typeof window.history.pushState === 'function') {
      cancelAnimationFrame(historyFrame);
      if (window.location.hash !== hash) {
        window.history.pushState(null, '', hash);
      }
    }

    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: behavior });
    } else if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: behavior, block: 'start' });
    }

    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
    }
    try {
      target.focus({ preventScroll: true });
    } catch (err) {
      target.focus();
    }
  }

  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-abu-cite')) return;
    var href = link.getAttribute('href');
    if (!href || href.length < 2) return;
    var target = document.getElementById(href.slice(1));
    if (!target) return;

    event.preventDefault();
    var openDialog = link.closest('dialog[open]');
    if (openDialog) {
      closeModal(openDialog, true, function () {
        scrollToHash(href, true);
      });
    } else {
      scrollToHash(href, true);
    }
  });

  function settleHistory() {
    historyPending = false;
    // Let native history scroll restoration finish, then use the latest URL.
    cancelAnimationFrame(historyFrame);
    historyFrame = requestAnimationFrame(function () {
      historyFrame = 0;
      scrollToHash(window.location.hash || '#home', false);
    });
  }

  function followHistory() {
    var dialogs = document.querySelectorAll('dialog[open]');
    if (!dialogs.length) {
      settleHistory();
      return;
    }
    historyPending = true;
    dialogs.forEach(function (dialog) {
      closeModal(dialog, true);
    });
  }

  window.addEventListener('popstate', followHistory);
  window.addEventListener('pageshow', function (event) {
    // A back/forward cache restore can bring back the entire open dialog.
    if (event.persisted && document.querySelector('dialog[open]')) followHistory();
  });

  window.__portfolioModal = {
    bind: bindDialog,
    open: openModal,
    close: closeModal,
    scrollToHash: scrollToHash
  };

  document.querySelectorAll('dialog').forEach(bindDialog);

  document.querySelectorAll('[data-dialog]').forEach(function (trigger) {
    var id = trigger.getAttribute('data-dialog');
    var dialog = id ? document.getElementById(id) : null;
    if (!dialog) return;

    trigger.addEventListener('click', function (event) {
      if (trigger.tagName === 'A') {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        event.preventDefault();
      }
      openModal(dialog, trigger);
    });
  });
})();
