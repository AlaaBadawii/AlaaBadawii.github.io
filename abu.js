/*
 * Abu Prompt — Subject-Aware Router & Dialog Controller (Mission 07B.2)
 * Vanilla JS. Zero dependencies. Reads authored knowledge from abu-catalog.js.
 *
 * Routing pipeline:
 *   Normalize input
 *   -> Guardrail checks (off-topic coding / out-of-scope world queries)
 *   -> Resolve explicit subject(s)
 *   -> Resolve topic within subject (or evaluate unscoped ambiguity)
 *   -> Return answer, clarification, scoped fallback, or out-of-scope fallback.
 */
(function (root) {
  'use strict';

  var CATALOG = (typeof module !== 'undefined' && module.exports)
    ? require('./abu-catalog.js')
    : root.__abuCatalog;

  if (!CATALOG) return;

  /* ================= NORMALIZATION & GUARDRAILS ================= */

  var STATES = {
    greeting: 'Welcome! Ask about Alaa\'s projects, architecture decisions, or the PersonalBrandingAgent codebase.',
    idle: 'Ready — pick a prompt chip or type a question.',
    thinking: 'Matching your question against verified portfolio facts...',
    explaining: 'Grounded response matched to verified portfolio facts.',
    uncertain: 'Out of verified scope — deterministic guardrail active.'
  };

  var OUT_OF_SCOPE_TERMS = [
    'weather', 'forecast', 'temperature',
    'joke', 'jokes', 'poem', 'poetry', 'riddle',
    'recipe', 'recipes', 'restaurant', 'restaurants', 'food',
    'translate', 'translation',
    'stock', 'stocks', 'crypto', 'bitcoin',
    'election', 'elections', 'politics', 'political',
    'football', 'soccer', 'basketball', 'tennis', 'cricket',
    'movie', 'movies', 'netflix', 'song', 'songs', 'lyrics',
    'horoscope', 'zodiac', 'celebrity', 'gossip', 'lottery', 'gambling',
    'internet', 'news', 'current events', 'current time', 'time is it', 'time now', 'who will win'
  ];

  var CODING_REQUEST_ACTIONS = [
    'write', 'writing', 'build', 'building', 'create', 'creating', 'make', 'making',
    'implement', 'implementing', 'code', 'coding', 'generate', 'generating',
    'develop', 'developing', 'debug', 'debugging', 'fix', 'fixing', 'solve', 'solving',
    'scrape', 'scraping', 'explain', 'explaining', 'deploy', 'deploying',
    'containerize', 'containerizing', 'containerise', 'containerising',
    'review', 'reviewing', 'refactor', 'refactoring', 'test', 'testing'
  ];

  var CODING_REQUEST_TARGETS = [
    'web scraper', 'scraper', 'scraping', 'calculator', 'script', 'program',
    'programming task', 'programming tasks', 'programming problem', 'programming problems',
    'coding task', 'coding tasks', 'coding problem', 'coding problems',
    'code', 'function', 'class', 'algorithm', 'decorator',
    'app', 'application', 'website', 'api', 'endpoint', 'bot', 'automation',
    'utility', 'tool', 'leetcode', 'homework', 'python', 'javascript', 'typescript',
    'java', 'sql', 'fastapi', 'flask', 'react', 'langchain', 'docker', 'kubernetes', 'dockerfile'
  ];

  var CODING_REQUEST_MARKERS = [
    'can you', 'could you', 'would you', 'please', 'for me', 'help me',
    'write me', 'build me', 'create me', 'make me', 'solve this', 'fix this',
    'debug this', 'implement this', 'generate code'
  ];

  var CODING_IMPERATIVES = [
    'write', 'build', 'create', 'make', 'implement', 'code', 'generate', 'develop',
    'debug', 'fix', 'solve', 'scrape', 'explain', 'deploy', 'containerize',
    'containerise', 'review', 'refactor', 'test'
  ];

  var NON_CODING_WRITING_TERMS = [
    'summary', 'summarize', 'overview', 'description', 'bio', 'resume', 'cover letter'
  ];

  var PORTFOLIO_EXPLANATION_ACTIONS = ['explain', 'explaining', 'review', 'reviewing'];
  var CODE_REVIEW_MARKERS = ['this code', 'my code', 'code snippet', 'pull request'];

  var OVERVIEW_PHRASES = [
    'what is', 'what does', 'tell me about', 'about', 'overview', 'summary',
    'explain', 'how does', 'purpose', 'vision', 'feature', 'features', 'work', 'prototype'
  ];

  var QUESTION_STOP_WORDS = {
    a: 1, an: 1, and: 1, are: 1, as: 1, at: 1, be: 1, by: 1, can: 1, do: 1,
    does: 1, for: 1, from: 1, how: 1, i: 1, in: 1, is: 1, it: 1, its: 1,
    me: 1, of: 1, on: 1, or: 1, s: 1, tell: 1, that: 1, the: 1, this: 1,
    to: 1, what: 1, where: 1, which: 1, who: 1, why: 1, with: 1, you: 1, your: 1
  };

  function normalize(s) {
    var text = String(s || '');
    if (typeof text.normalize === 'function') {
      text = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }
    return ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  }

  function hasTerm(padded, term) {
    var clean = normalize(term).trim();
    return Boolean(clean && padded.indexOf(' ' + clean + ' ') !== -1);
  }

  function hasAny(padded, terms) {
    if (!terms) return false;
    for (var i = 0; i < terms.length; i++) {
      if (hasTerm(padded, terms[i])) return true;
    }
    return false;
  }

  function startsWithAny(padded, terms) {
    var value = padded.trim();
    for (var i = 0; i < terms.length; i++) {
      var clean = normalize(terms[i]).trim();
      if (clean && (value === clean || value.indexOf(clean + ' ') === 0)) return true;
    }
    return false;
  }

  function subjectById(id) {
    for (var i = 0; i < CATALOG.SUBJECTS.length; i++) {
      if (CATALOG.SUBJECTS[i].id === id) return CATALOG.SUBJECTS[i];
    }
    return null;
  }

  function topicById(subject, topicId) {
    if (!subject) return null;
    for (var i = 0; i < subject.topics.length; i++) {
      if (subject.topics[i].id === topicId) return subject.topics[i];
    }
    return null;
  }

  function resolveSources(subject, sourceIds) {
    var cites = [];
    var allowed = subject && subject.allowedSourceScopes ? subject.allowedSourceScopes : [];
    for (var i = 0; i < (sourceIds || []).length; i++) {
      var src = CATALOG.SOURCES[sourceIds[i]];
      if (!src) continue;
      if (allowed.length && allowed.indexOf(src.scope) === -1) continue;
      cites.push([src.label, src.target]);
    }
    return cites;
  }

  function makeAnswer(subject, topic) {
    return {
      outcome: 'answer',
      subjectId: subject.id,
      topicId: topic.id,
      text: topic.text,
      cites: resolveSources(subject, topic.sourceIds),
      suggests: (topic.followUps || subject.followUps || []).slice(),
      uncertain: false,
      unresolvedFlag: null
    };
  }

  function makeScopedFallback(subject, topicKey, info) {
    var text = info
      ? 'Out of verified scope — I don\'t have verified ' + info.label + ' details for ' +
        subject.name + '. ' + info.detail
      : 'Out of verified scope — I don\'t have verified facts on that specific detail for ' +
        subject.name + '. Pick a verified topic below to inspect what is documented.';
    return {
      outcome: 'scoped-fallback',
      subjectId: subject.id,
      topicId: topicKey || null,
      text: text,
      cites: [],
      suggests: (subject.followUps || CATALOG.DEFAULT_FALLBACK.suggests).slice(),
      uncertain: true,
      unresolvedFlag: info && info.unresolvedFlag ? info.unresolvedFlag : null
    };
  }

  function makeClarification(subjects, reasonText) {
    var names = [];
    var suggests = [];
    for (var i = 0; i < subjects.length; i++) {
      names.push(subjects[i].name);
      if (subjects[i].followUps && subjects[i].followUps.length) {
        var first = subjects[i].followUps[0];
        if (suggests.indexOf(first) === -1) suggests.push(first);
      }
    }
    var joined = names.length === 2
      ? names[0] + ' and ' + names[1]
      : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
    var text = reasonText || (
      'Your question could apply to ' + joined + '. ' +
      'Pick one subject below so I can give a scoped, verified answer without mixing projects.'
    );
    return {
      outcome: 'clarify',
      subjectId: null,
      topicId: null,
      text: text,
      cites: [],
      suggests: suggests.length ? suggests : CATALOG.DEFAULT_FALLBACK.suggests.slice(),
      uncertain: true,
      unresolvedFlag: null
    };
  }

  function makeOutOfScope(unresolvedFlag) {
    return {
      outcome: 'out-of-scope',
      subjectId: null,
      topicId: null,
      text: CATALOG.DEFAULT_FALLBACK.text,
      cites: [],
      suggests: CATALOG.DEFAULT_FALLBACK.suggests.slice(),
      uncertain: true,
      unresolvedFlag: unresolvedFlag || null
    };
  }

  /* ================= SUBJECT-AWARE ROUTING PIPELINE ================= */

  function detectExplicitSubjects(padded) {
    var matched = [];
    for (var i = 0; i < CATALOG.SUBJECTS.length; i++) {
      var subject = CATALOG.SUBJECTS[i];
      if (hasAny(padded, subject.aliases)) {
        matched.push(subject);
      }
    }
    return matched;
  }

  function asksForOffTopicCoding(padded, explicitSubjects) {
    if (hasAny(padded, NON_CODING_WRITING_TERMS)) return false;
    if (!hasAny(padded, CODING_REQUEST_ACTIONS) || !hasAny(padded, CODING_REQUEST_TARGETS)) return false;
    var hasPortfolioContext = explicitSubjects.length > 0;
    if (hasPortfolioContext && hasAny(padded, PORTFOLIO_EXPLANATION_ACTIONS) &&
      !hasAny(padded, CODE_REVIEW_MARKERS)) {
      return false;
    }
    return startsWithAny(padded, CODING_IMPERATIVES) ||
      hasAny(padded, CODING_REQUEST_MARKERS) ||
      !hasPortfolioContext;
  }

  function scoreTopic(padded, topic, includeGeneric) {
    var score = 0;
    var specificHits = 0;
    for (var i = 0; i < topic.aliases.length; i++) {
      var alias = normalize(topic.aliases[i]).trim();
      if (!alias || padded.indexOf(' ' + alias + ' ') === -1) continue;
      var isGeneric = OVERVIEW_PHRASES.indexOf(alias) !== -1;
      if (isGeneric && !includeGeneric) continue;
      var words = alias.split(' ').length;
      score += alias.length * (words > 1 ? 2 : 1);
      if (!isGeneric) specificHits += 1;
    }
    return { score: score, specificHits: specificHits };
  }

  function findUnsupportedTopicForSubject(subject, padded) {
    if (!subject || !subject.unsupportedTopics) return null;
    var keys = Object.keys(subject.unsupportedTopics);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var aliases = CATALOG.UNSUPPORTED_TOPIC_ALIASES[key];
      if (hasAny(padded, aliases)) {
        return { key: key, info: subject.unsupportedTopics[key] };
      }
    }
    return null;
  }

  function hasResidualUnknownContent(subject, padded) {
    var stripped = padded;
    for (var i = 0; i < subject.aliases.length; i++) {
      var alias = normalize(subject.aliases[i]).trim();
      if (alias) {
        stripped = stripped.split(' ' + alias + ' ').join(' ');
      }
    }
    var tokens = stripped.trim() ? stripped.trim().split(/\s+/) : [];
    var content = [];
    for (var t = 0; t < tokens.length; t++) {
      if (!QUESTION_STOP_WORDS[tokens[t]] && tokens[t].length > 1) {
        content.push(tokens[t]);
      }
    }
    return content.length > 0;
  }

  function resolveTopicInSubject(subject, padded) {
    // 1. Unsupported or unresolved topics always fail closed with a scoped fallback.
    var unsupported = findUnsupportedTopicForSubject(subject, padded);
    if (unsupported) {
      return makeScopedFallback(subject, unsupported.key, unsupported.info);
    }

    // 2. Score specific topic matches inside this subject first.
    var bestTopic = null;
    var bestScore = 0;
    var bestSpecific = 0;
    for (var i = 0; i < subject.topics.length; i++) {
      var topic = subject.topics[i];
      var result = scoreTopic(padded, topic, false);
      if (result.score > bestScore ||
        (result.score === bestScore && result.specificHits > bestSpecific)) {
        bestTopic = topic;
        bestScore = result.score;
        bestSpecific = result.specificHits;
      }
    }
    if (bestTopic && bestScore > 0) {
      return makeAnswer(subject, bestTopic);
    }

    // 3. Check overview / general description phrasing or bare subject mention.
    var defaultTopic = topicById(subject, subject.defaultTopic);
    if (defaultTopic) {
      var overviewMatch = hasAny(padded, OVERVIEW_PHRASES);
      if (overviewMatch || !hasResidualUnknownContent(subject, padded)) {
        return makeAnswer(subject, defaultTopic);
      }
    }

    // 4. Question named the subject with an unrecognized/unverified topic -> fail closed.
    return makeScopedFallback(subject, null, null);
  }

  function evaluateBroadAmbiguousTerm(padded) {
    var tokens = padded.trim() ? padded.trim().split(/\s+/) : [];
    var content = [];
    for (var i = 0; i < tokens.length; i++) {
      if (!QUESTION_STOP_WORDS[tokens[i]] && OVERVIEW_PHRASES.indexOf(tokens[i]) === -1) {
        content.push(tokens[i]);
      }
    }
    if (content.length !== 1) return null;
    var subjectIds = CATALOG.BROAD_AMBIGUOUS_TERMS[content[0]];
    if (!subjectIds || subjectIds.length < 2) return null;
    var subjects = [];
    for (var s = 0; s < subjectIds.length; s++) {
      var subj = subjectById(subjectIds[s]);
      if (subj) subjects.push(subj);
    }
    return subjects.length >= 2 ? makeClarification(subjects) : null;
  }

  function resolveUnscopedQuestion(padded) {
    // General-world out-of-scope terms fail closed immediately when no subject is named.
    if (hasAny(padded, OUT_OF_SCOPE_TERMS)) {
      return makeOutOfScope(null);
    }

    // Unscoped deployment or commercial queries fail closed (deployment evidence is unresolved).
    if (hasAny(padded, CATALOG.UNSUPPORTED_TOPIC_ALIASES.deployment)) {
      return makeOutOfScope('clinical-guidance.deployment');
    }
    if (hasAny(padded, CATALOG.UNSUPPORTED_TOPIC_ALIASES.commercial)) {
      return makeOutOfScope(null);
    }

    // Broad single-keyword ambiguity triggers clarification rather than arbitrary ordering.
    var broadClarify = evaluateBroadAmbiguousTerm(padded);
    if (broadClarify) return broadClarify;

    // Score specific topics across all subjects (excluding generic overview phrases).
    var candidates = [];
    for (var i = 0; i < CATALOG.SUBJECTS.length; i++) {
      var subject = CATALOG.SUBJECTS[i];
      var bestTopic = null;
      var bestScore = 0;
      for (var t = 0; t < subject.topics.length; t++) {
        var res = scoreTopic(padded, subject.topics[t], false);
        if (res.score > bestScore) {
          bestScore = res.score;
          bestTopic = subject.topics[t];
        }
      }
      if (bestTopic && bestScore > 0) {
        candidates.push({ subject: subject, topic: bestTopic, score: bestScore });
      }
    }

    if (!candidates.length) {
      return makeOutOfScope(null);
    }

    candidates.sort(function (a, b) {
      return b.score - a.score;
    });

    if (candidates.length === 1) {
      return makeAnswer(candidates[0].subject, candidates[0].topic);
    }

    // Require a clear margin over the runner-up; otherwise request clarification.
    if (candidates[0].score >= candidates[1].score * 1.5 && candidates[0].score >= 8) {
      return makeAnswer(candidates[0].subject, candidates[0].topic);
    }

    var ambiguousSubjects = [];
    var limit = Math.min(3, candidates.length);
    for (var c = 0; c < limit; c++) {
      ambiguousSubjects.push(candidates[c].subject);
    }
    return makeClarification(ambiguousSubjects);
  }

  function routeQuestion(question) {
    var padded = normalize(question);
    if (!padded.trim()) return makeOutOfScope(null);

    var explicit = detectExplicitSubjects(padded);
    if (asksForOffTopicCoding(padded, explicit)) {
      return makeOutOfScope(null);
    }

    if (explicit.length) {
      var projects = [];
      var systems = [];
      var portfolio = [];
      var people = [];
      for (var i = 0; i < explicit.length; i++) {
        var s = explicit[i];
        if (s.kind === 'project') projects.push(s);
        else if (s.kind === 'system') systems.push(s);
        else if (s.kind === 'portfolio') portfolio.push(s);
        else people.push(s);
      }

      // Multiple explicit projects -> clarify (no authored side-by-side comparison exists).
      if (projects.length > 1) {
        return makeClarification(
          projects,
          'Your question mentions ' + projects.map(function (p) { return p.name; }).join(' and ') +
            '. I don\'t have an authored side-by-side comparison yet — pick one project below to inspect its verified facts.'
        );
      }

      // Project + Abu Prompt system both explicitly named -> clarify unless addressed as a simple greeting.
      if (projects.length === 1 && systems.length === 1) {
        return makeClarification(
          [projects[0], systems[0]],
          'Your question mentions both ' + projects[0].name + ' and ' + systems[0].name +
            '. Pick one subject below so I can answer within its verified scope.'
        );
      }

      // Single explicit project always constrains answer selection.
      if (projects.length === 1) {
        return resolveTopicInSubject(projects[0], padded);
      }

      // Single explicit system (Abu Prompt / PersonalBrandingAgent).
      if (systems.length === 1) {
        return resolveTopicInSubject(systems[0], padded);
      }

      // Portfolio + Alaa together (e.g., "What projects has Alaa built?").
      if (portfolio.length === 1 && people.length === 1) {
        var alaaSpecific = resolveTopicInSubject(people[0], padded);
        if (alaaSpecific.outcome === 'answer' && alaaSpecific.topicId !== 'about') {
          return alaaSpecific;
        }
        return resolveTopicInSubject(portfolio[0], padded);
      }

      if (portfolio.length === 1) {
        return resolveTopicInSubject(portfolio[0], padded);
      }

      if (people.length === 1) {
        return resolveTopicInSubject(people[0], padded);
      }
    }

    return resolveUnscopedQuestion(padded);
  }

  var PUBLIC_API = {
    catalog: CATALOG,
    normalize: normalize,
    routeQuestion: routeQuestion,
    answerFor: function (question) {
      var res = routeQuestion(question);
      return res.outcome === 'answer' ? res : res;
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PUBLIC_API;
  } else {
    root.__abuPrompt = PUBLIC_API;
  }

  if (typeof document === 'undefined') return;

  /* ================= DIALOG UI ================= */

  var dialog = document.getElementById('abu-dialog');
  if (!dialog) return;

  var stateMsg = document.getElementById('abu-state-msg');
  var dot = dialog.querySelector('[data-abu-dot]');
  var msgs = document.getElementById('abu-msgs');
  var form = document.getElementById('abu-form');
  var input = document.getElementById('abu-input');

  var GREETING_HOLD_MS = 2200;

  var state = 'greeting';
  var greetTimer = null;
  var lastOpener = null;
  var pending = false;

  function setState(name) {
    state = name;
    if (stateMsg) stateMsg.textContent = STATES[name];
    if (dot) dot.setAttribute('data-state', name);
    dialog.setAttribute('aria-busy', name === 'thinking' ? 'true' : 'false');
  }

  function scrollToMessageStart(msgEl) {
    if (!msgs || !msgEl) return;
    var msgTop = msgEl.getBoundingClientRect().top - msgs.getBoundingClientRect().top + msgs.scrollTop;
    var padTop = parseFloat(window.getComputedStyle(msgs).paddingTop) || 0;
    var startScroll = Math.max(0, msgTop - padTop);
    var bottomScroll = Math.max(0, msgs.scrollHeight - msgs.clientHeight);
    msgs.scrollTop = Math.min(bottomScroll, startScroll);
  }

  function appendMsgNode(kind, contentNodes, alignStart) {
    if (!msgs) return null;
    var wrap = document.createElement('div');
    wrap.className = 'abu-msg ' + kind;
    for (var i = 0; i < contentNodes.length; i++) {
      wrap.appendChild(contentNodes[i]);
    }
    msgs.appendChild(wrap);
    if (alignStart) {
      scrollToMessageStart(wrap);
    } else {
      msgs.scrollTop = msgs.scrollHeight;
    }
    return wrap;
  }

  function renderBoundary(res) {
    var suggests = (res && res.suggests && res.suggests.length)
      ? res.suggests
      : CATALOG.DEFAULT_FALLBACK.suggests;
    setState('uncertain');

    var boundary = document.createElement('div');
    boundary.className = 'abu-boundary';
    boundary.textContent = (res && res.text) ? res.text : CATALOG.DEFAULT_FALLBACK.text;

    var group = document.createElement('div');
    group.className = 'abu-suggests';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Verified questions Abu Prompt can answer');
    for (var i = 0; i < suggests.length; i++) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'abu-chip';
      chip.setAttribute('data-abu-ask', suggests[i]);
      chip.textContent = suggests[i];
      group.appendChild(chip);
    }
    appendMsgNode('bot uncertain', [boundary, group], true);
  }

  function deliver(question) {
    var res = routeQuestion(question);
    if (!res || res.outcome !== 'answer') {
      renderBoundary(res);
      return;
    }
    setState('explaining');

    var para = document.createElement('p');
    para.textContent = res.text;

    var nodes = [para];
    if (res.cites && res.cites.length) {
      var cites = document.createElement('div');
      cites.className = 'abu-cites';
      for (var c = 0; c < res.cites.length; c++) {
        var label = res.cites[c][0];
        var target = res.cites[c][1];
        if (target.indexOf('dialog:') === 0) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'abu-cite';
          btn.setAttribute('data-abu-open-dialog', target.slice(7));
          btn.textContent = label + ' ↗';
          cites.appendChild(btn);
        } else {
          var link = document.createElement('a');
          link.className = 'abu-cite';
          link.setAttribute('href', target);
          if (target.charAt(0) === '#') {
            link.setAttribute('data-abu-cite', '');
          } else if (target.indexOf('https://') === 0) {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
          }
          link.textContent = label + ' ↗';
          cites.appendChild(link);
        }
      }
      nodes.push(cites);
    }
    appendMsgNode('bot', nodes, true);
  }

  function ask(text) {
    text = String(text || '').trim();
    if (!text || pending) return;
    pending = true;
    try {
      clearTimeout(greetTimer);
      if (input) input.value = '';
      var userText = document.createTextNode(text);
      appendMsgNode('user', [userText], false);
      setState('thinking');
      deliver(text);
    } finally {
      pending = false;
    }
  }

  function openDialog(opener) {
    lastOpener = opener || null;
    if (window.__portfolioModal) {
      window.__portfolioModal.open(dialog, opener);
    } else if (!dialog.open && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
    clearTimeout(greetTimer);
    if (pending) {
      setState('thinking');
      return;
    }
    setState('greeting');
    if (input) input.focus({ preventScroll: true });
    greetTimer = setTimeout(function () {
      if (state === 'greeting') setState('idle');
    }, GREETING_HOLD_MS);
  }

  function closeDialog(restoreFocus, onClosed) {
    if (restoreFocus === undefined) restoreFocus = true;
    clearTimeout(greetTimer);
    if (window.__portfolioModal) {
      window.__portfolioModal.close(dialog, !restoreFocus, onClosed);
    } else if (dialog.open) {
      dialog.close();
      if (restoreFocus && lastOpener && typeof lastOpener.focus === 'function') {
        lastOpener.focus({ preventScroll: true });
      }
      if (typeof onClosed === 'function') onClosed();
    }
    lastOpener = null;
  }

  dialog.addEventListener('cancel', function () {
    clearTimeout(greetTimer);
  });

  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-abu-open]');
    if (openBtn) {
      openDialog(openBtn);
      return;
    }
    var askBtn = e.target.closest('[data-abu-ask]');
    if (askBtn) {
      var q = askBtn.getAttribute('data-abu-ask');
      if (!dialog.open) openDialog(askBtn);
      ask(q);
      return;
    }
    var dlgCite = e.target.closest('[data-abu-open-dialog]');
    if (dlgCite) {
      var targetId = dlgCite.getAttribute('data-abu-open-dialog');
      var targetDialog = targetId ? document.getElementById(targetId) : null;
      var openerForTarget = lastOpener;
      if (targetDialog && window.__portfolioModal) {
        window.__portfolioModal.open(targetDialog, openerForTarget);
        closeDialog(false);
      } else {
        closeDialog(false);
        if (targetDialog && typeof targetDialog.showModal === 'function') {
          targetDialog.showModal();
        }
      }
      return;
    }
    var cite = e.target.closest('[data-abu-cite]');
    if (cite) {
      e.preventDefault();
      var href = cite.getAttribute('href') || '';
      if (href.charAt(0) === '#') {
        closeDialog(false, function () {
          if (window.__portfolioModal && typeof window.__portfolioModal.scrollToHash === 'function') {
            window.__portfolioModal.scrollToHash(href, true);
          } else {
            var target = document.getElementById(href.slice(1));
            if (target && target.scrollIntoView) {
              var reduce = window.matchMedia &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
              target.setAttribute('tabindex', '-1');
              target.focus({ preventScroll: true });
            }
          }
        });
      }
      return;
    }
    var closeBtn = e.target.closest('[data-abu-close]');
    if (closeBtn) closeDialog(true);
  });

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      ask(input ? input.value : '');
    });
  }

  if (input) {
    input.addEventListener('input', function () {
      if (pending) return;
      clearTimeout(greetTimer);
      if (state !== 'idle') setState('idle');
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
