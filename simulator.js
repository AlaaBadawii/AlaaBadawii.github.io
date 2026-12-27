/*
 * Engineering decision simulator
 * Vanilla JS. No dependencies.
 */
(function () {
  'use strict';

  var SCENARIOS = [
    {
      context: 'Quizey · Exam submission',
      situation: 'A student retries after a timeout. The retry can reach a different API worker while the first request is still grading. How should the API handle it?',
      options: [
        {
          text: 'Lock the attempt row and return its current status on each request.',
          correct: false,
          note: 'A row lock can serialize grading. Attempt status alone leaves the client to reconstruct what happened, and a retry may wait for the first transaction to finish.'
        },
        {
          text: 'Cache completed responses by request key and replay them on a cache hit.',
          correct: false,
          note: 'A response cache makes completed retries cheap. Two workers can still see the same cache miss and both start grading.'
        },
        {
          text: 'Reserve the request key in the database and store the response against it.',
          correct: true,
          note: 'A unique key lets one worker claim the request. The client must reuse that key after a timeout, and the API pays for a durable record and a retention policy.'
        }
      ],
      realWorld: 'Quizey requires an Idempotency-Key header. A database record scoped to the user, key and endpoint rejects an in-flight retry with 409 and replays the saved body and status for 24 hours after completion. The attempt service grades in a transaction.'
    },
    {
      context: 'Quizey · Token revocation',
      situation: 'Redis becomes unreachable. An admin request arrives with a valid signature and an unexpired token. The token or its session could have been revoked. What should the API do?',
      options: [
        {
          text: 'Return a temporary service error while revocation cannot be checked.',
          correct: true,
          note: 'Legitimate traffic pauses during the outage. That cost preserves the revocation policy for privileged requests whose access cannot be confirmed.'
        },
        {
          text: 'Use each worker’s most recent revocation snapshot until Redis recovers.',
          correct: false,
          note: 'A snapshot helps availability, but without a freshness guarantee a worker can miss a revocation made after the snapshot was taken.'
        },
        {
          text: 'Accept tokens issued before the outage if the signature and expiry check out.',
          correct: false,
          note: 'Signature and expiry checks are available locally. A token issued before the outage can still have been revoked since it was issued.'
        }
      ],
      realWorld: 'Quizey checks both token and session revocation in Redis and returns 503 when Redis is unavailable. Revocation records have expiration-aware TTLs, and an outage test covers the failure path.'
    },
    {
      context: 'Clinical Guidance Q&A · Citation checks',
      situation: 'A draft answer cites the NICE guideline. The API has the retrieved passages and page numbers. What check belongs between the draft and the response?',
      options: [
        {
          text: 'Ask a second model to review the draft against the retrieved passages.',
          correct: false,
          note: 'A reviewer can help judge whether the evidence supports a claim. It adds a model call and can miss simple quote or page mismatches.'
        },
        {
          text: 'Check each cited quote and page against the retrieved passages.',
          correct: true,
          note: 'Matching text and pages gives the API a repeatable rejection rule. Whether a verified passage supports the claim still requires separate review.'
        },
        {
          text: 'Attach the retrieved passages and label the draft as provisional.',
          correct: false,
          note: 'The reader gets material to inspect, but still has to discover any mismatches after seeing the draft.'
        }
      ],
      realWorld: 'The prototype links generated claims to source chunks and page metadata. Deterministic checks validate the quoted text and page before accepting the response.'
    },
    {
      context: 'Clinical Guidance Q&A · Passage retrieval',
      situation: 'Dense search retrieves useful passages for paraphrased questions, but a clinician’s exact shorthand gets buried. How would you improve the ranking for both kinds of query?',
      options: [
        {
          text: 'Combine dense and lexical rankings, then rerank the joint candidates.',
          correct: true,
          note: 'Lexical matches recover exact terms while dense search covers paraphrases. Fusion preserves candidates from both, at the cost of an additional index and ranking work.'
        },
        {
          text: 'Expand the query with likely synonyms and widen the dense candidate pool.',
          correct: false,
          note: 'Expansion can recover missed passages, but the added queries still rely on embedding similarity. Ambiguous shorthand can be expanded in the wrong direction.'
        },
        {
          text: 'Use lexical search with a clinical synonym list and tune term weights.',
          correct: false,
          note: 'This is a strong baseline for known terms. It depends on maintaining synonym coverage when people express the same question in unfamiliar ways.'
        }
      ],
      realWorld: 'The prototype retrieves with dense search and BM25, merges their ranks with Reciprocal Rank Fusion, and uses a cross-encoder to rerank the fused candidates.'
    },
    {
      context: 'Clinical Guidance Q&A · Evaluation',
      situation: 'You tune the reranker and spot checks look better. The team wants to decide whether to keep the change. What would you measure?',
      options: [
        {
          text: 'Compare user ratings of generated answers in a live A/B test.',
          correct: false,
          note: 'Live ratings can surface usefulness issues. For this prototype they need traffic, and they mix retrieval quality with generation and writing quality.'
        },
        {
          text: 'Have reviewers rank the passages for the queries used during tuning.',
          correct: false,
          note: 'Reviewing those passages helps diagnose specific errors. Using the same queries to judge the final change leaves its performance on fresh questions unknown.'
        },
        {
          text: 'Compare retrieval rankings on a fixed benchmark and an independent holdout.',
          correct: true,
          note: 'Stable queries give a before-and-after comparison, and the holdout checks transfer. The conclusion depends on the relevance labels and covers retrieval alone.'
        }
      ],
      realWorld: 'On the 20-question benchmark, Precision@1 went from 35% to 85%, with 87.9% mean reciprocal rank in the final run. The separate 27-question holdout reached 81.5% Precision@1. Both measured retrieval against model-judged relevance labels.'
    },
    {
      context: 'PersonalBrandingAgent · Scheduled publishing',
      situation: 'Two scheduled runs prepare identical content. The posting service can accept a request even if its response times out. What should the workflow do before sending?',
      options: [
        {
          text: 'Run jobs one at a time and compare drafts against confirmed publications.',
          correct: false,
          note: 'Serial runs avoid overlap. A post whose response timed out has no confirmed publication record to compare against on the next run.'
        },
        {
          text: 'Lock the workflow and persist a unique publish intent before the request.',
          correct: true,
          note: 'A durable intent stays visible after a crash or timeout. Holding ambiguous intents for review may delay a post that never actually went out.'
        },
        {
          text: 'Take a short lease per content hash and record a publication on success.',
          correct: false,
          note: 'A lease prevents simultaneous sends while it holds. It can expire after a post was accepted but before a success record was saved.'
        }
      ],
      realWorld: 'The scheduled workflow uses a per-workflow lock and SQLite constraints for one non-failed intent per content hash and one publication per intent. It checks exact hashes and 14-day overuse by default. An ambiguous send stays blocked for review.'
    },
    {
      context: 'PersonalBrandingAgent · Evidence checks',
      situation: 'A draft includes a metric from a positioning brief. The workflow has no evidence record for the figure. The scheduled job has time for another model pass. What should it do?',
      options: [
        {
          text: 'Reject the draft and require a supporting evidence record for the metric.',
          correct: true,
          note: 'Rejecting costs a publishing opportunity. A wording pass can repair a claim when adequate evidence is already available. This draft first needs a different source.'
        },
        {
          text: 'Ask the rewriter to turn the figure into a qualitative claim using the brief.',
          correct: false,
          note: 'Removing the number may reduce precision. If the underlying claim still relies on the brief alone, its source remains ineligible as evidence.'
        },
        {
          text: 'Send the brief and draft to a model judge for a publication decision.',
          correct: false,
          note: 'A judge can flag weak language or meanings. Giving it final approval would allow a judgment call to override the source requirement.'
        }
      ],
      realWorld: 'The verifier separates positioning guidance from eligible evidence and rejects insufficient evidence. It allows bounded revision for repairable findings, and the advisory model judge cannot override a deterministic failure.'
    }
  ];

  var SCORE_MESSAGES = [
    { min: 7, text: 'Perfect read. You think in guarantees — that is the bar these systems are held to.' },
    { min: 5, text: 'Strong instincts. These trade-offs are subtle by design; production is where they get paid.' },
    { min: 3, text: 'Review the trade-offs to see how each project handled its constraints.' },
    { min: 0, text: 'These scenarios took real iteration to get right — the engineering log has more context.' }
  ];

  var simRoot = document.getElementById('simulator');

  function freshAnswers() {
    var answers = [];
    for (var i = 0; i < SCENARIOS.length; i++) answers.push(-1);
    return answers;
  }

  var simState = { phase: 'intro', index: 0, answers: freshAnswers(), started: false };

  function optionKey(i) {
    return String.fromCharCode(65 + i);
  }

  function hasProgress() {
    if (!simState.started) return false;
    if (simState.index > 0) return true;
    for (var i = 0; i < simState.answers.length; i++) {
      if (simState.answers[i] >= 0) return true;
    }
    return false;
  }

  function dotsHtml() {
    var html = '';
    for (var i = 0; i < SCENARIOS.length; i++) {
      var cls = 'sim-dot';
      if (i === simState.index && simState.phase === 'scenario') cls += ' current';
      else if (simState.answers[i] >= 0) cls += ' done';
      html += '<span class="' + cls + '"></span>';
    }
    return html;
  }

  function introHtml() {
    var html = '' +
      '<div class="sim-intro-screen">' +
      '<p class="sim-intro-text">Make ' + SCENARIOS.length + ' decisions from real projects and compare your choices with what I built.</p>' +
      '<div class="sim-actions">';
    if (hasProgress()) {
      html += '<button type="button" class="ed-btn" data-action="resume">Resume simulator</button>' +
        '<button type="button" class="ed-btn-outline" data-action="start">Start over</button>';
    } else {
      html += '<button type="button" class="ed-btn" data-action="start">Start simulator</button>';
    }
    html += '</div></div>';
    return html;
  }

  function scenarioHtml() {
    var s = SCENARIOS[simState.index];
    var selected = simState.answers[simState.index];
    var answered = selected >= 0;
    var last = simState.index === SCENARIOS.length - 1;
    var html = '' +
      '<div class="sim-top">' +
      '<div class="sim-progress-label" id="sim-progress">Scenario ' + (simState.index + 1) + ' of ' + SCENARIOS.length + '</div>' +
      '<div class="sim-dots" aria-hidden="true">' + dotsHtml() + '</div>' +
      '</div>' +
      '<div class="sim-context" id="sim-context">' + s.context + '</div>' +
      '<h3 class="sim-situation" tabindex="-1" aria-describedby="sim-progress sim-context">' + s.situation + '</h3>' +
      '<div class="sim-options" role="group" aria-label="Decision options">';

    for (var i = 0; i < s.options.length; i++) {
      var o = s.options[i];
      var cls = 'sim-option';
      if (answered) {
        if (o.correct) cls += ' correct';
        else if (i === selected) cls += ' chosen-wrong';
        else cls += ' dimmed';
      }
      html += '<button type="button" class="' + cls + '" data-action="choose" data-index="' + i + '"' +
        ' aria-pressed="' + (i === selected) + '">' +
        '<span class="sim-option-key" aria-hidden="true">' + optionKey(i) +
        (answered && o.correct ? ' ✓' : answered && i === selected ? ' ×' : '') + '</span>' +
        '<span>' + o.text + '</span>' +
        '</button>';
    }

    html += '</div>';

    if (answered) {
      var chosen = s.options[selected];
      var ok = !!chosen.correct;
      var preferred = s.options.find(function (option) { return option.correct; });
      html += '<section class="sim-feedback" tabindex="-1" aria-labelledby="sim-verdict" aria-describedby="sim-feedback-note">' +
        '<div class="sim-feedback-verdict ' + (ok ? 'ok' : 'no') + '" id="sim-verdict">' +
        (ok ? '✓ Sound decision' : '✗ I’d make a different call') + '</div>' +
        '<p class="sim-feedback-note" id="sim-feedback-note">' + chosen.note +
        (ok ? '' : '<span class="sr-only"> Preferred decision. ' + preferred.text + '</span>') + '</p>' +
        '<p class="sim-feedback-real"><span class="sim-feedback-real-label">In the real system</span>' +
        s.realWorld + '</p>' +
        '</section>';
    }

    html += '<div class="sim-nav">' +
      '<button type="button" class="ed-btn-outline" data-action="prev"' +
      (simState.index === 0 ? ' disabled' : '') + '>← Previous</button>' +
      '<button type="button" class="ed-btn" data-action="next">' +
      (last ? 'See results' : 'Next →') + '</button>' +
      '<button type="button" class="sim-nav-intro" data-action="intro">Back to intro</button>' +
      '</div>';

    return html;
  }

  function tally() {
    var correct = 0;
    var answered = 0;
    for (var i = 0; i < SCENARIOS.length; i++) {
      var a = simState.answers[i];
      if (a >= 0) {
        answered++;
        if (SCENARIOS[i].options[a].correct) correct++;
      }
    }
    return {
      correct: correct,
      incorrect: answered - correct,
      unanswered: SCENARIOS.length - answered
    };
  }

  function summaryHtml() {
    var counts = tally();
    var msg = '';
    for (var i = 0; i < SCORE_MESSAGES.length; i++) {
      if (counts.correct >= SCORE_MESSAGES[i].min) {
        msg = SCORE_MESSAGES[i].text;
        break;
      }
    }
    var html = '' +
      '<div class="sim-summary">' +
      '<div class="sim-summary-score" id="sim-score">' + counts.correct + ' / ' + SCENARIOS.length + '</div>' +
      '<h3 class="sim-summary-title" tabindex="-1" aria-describedby="sim-score sim-summary-metrics">Sound decisions</h3>' +
      '<div class="sim-summary-metrics" id="sim-summary-metrics">' +
      '<span>' + counts.correct + ' correct</span>' +
      '<span>' + counts.incorrect + ' incorrect</span>' +
      (counts.unanswered > 0 ? '<span>' + counts.unanswered + ' unanswered</span>' : '') +
      '</div>' +
      '<p class="sim-summary-text">' + msg + '</p>';

    if (counts.unanswered > 0) {
      html += '<p class="sim-summary-note">' + counts.unanswered +
        (counts.unanswered === 1 ? ' scenario was' : ' scenarios were') +
        ' left unanswered. Review answers takes you to the first skipped scenario.</p>';
    }

    html += '<div class="sim-actions">' +
      '<button type="button" class="ed-btn" data-action="restart">Run again</button>' +
      '<button type="button" class="ed-btn-outline" data-action="review">Review answers</button>' +
      '</div></div>';
    return html;
  }

  function focusSim(selector) {
    var node = simRoot.querySelector(selector);
    if (!node) return;
    try {
      node.focus({ preventScroll: true });
    } catch (err) {
      node.focus();
    }
    var scroller = simRoot.closest('.sim-dialog-body');
    if (scroller) {
      if (selector === '.sim-feedback') {
        node.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else {
        scroller.scrollTop = 0;
      }
    }
  }

  function renderSim() {
    if (!simRoot) return;
    if (simState.phase === 'intro') simRoot.innerHTML = introHtml();
    else if (simState.phase === 'scenario') simRoot.innerHTML = scenarioHtml();
    else simRoot.innerHTML = summaryHtml();
  }

  function firstUnanswered() {
    for (var i = 0; i < simState.answers.length; i++) {
      if (simState.answers[i] < 0) return i;
    }
    return 0;
  }

  function startRun() {
    simState = { phase: 'scenario', index: 0, answers: freshAnswers(), started: true };
    renderSim();
    focusSim('.sim-situation');
  }

  function handleSimAction(action, index) {
    if (action === 'start') {
      startRun();
    } else if (action === 'resume') {
      simState.phase = 'scenario';
      renderSim();
      focusSim('.sim-situation');
    } else if (action === 'choose') {
      simState.answers[simState.index] = index;
      renderSim();
      focusSim('.sim-feedback');
    } else if (action === 'prev') {
      if (simState.index > 0) simState.index--;
      renderSim();
      focusSim('.sim-situation');
    } else if (action === 'next') {
      if (simState.index === SCENARIOS.length - 1) {
        simState.phase = 'summary';
        renderSim();
        focusSim('.sim-summary-title');
      } else {
        simState.index++;
        renderSim();
        focusSim('.sim-situation');
      }
    } else if (action === 'intro') {
      simState.phase = 'intro';
      renderSim();
      focusSim(hasProgress() ? '[data-action="resume"]' : '[data-action="start"]');
    } else if (action === 'review') {
      simState.phase = 'scenario';
      simState.index = firstUnanswered();
      renderSim();
      focusSim('.sim-situation');
    } else if (action === 'restart') {
      startRun();
    }
  }

  if (simRoot) {
    renderSim();
    simRoot.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn || !simRoot.contains(btn)) return;
      handleSimAction(btn.getAttribute('data-action'), parseInt(btn.getAttribute('data-index'), 10));
    });
  }
})();
