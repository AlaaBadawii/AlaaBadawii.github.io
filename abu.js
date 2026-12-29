/*
 * Abu Prompt — Subject-Aware Router, Bounded Session Context & Dialog Controller (Mission 07B.4)
 * Vanilla JS. Zero dependencies. Reads authored knowledge from abu-catalog.js.
 *
 * Routing pipeline:
 *   Normalize input
 *   -> Off-topic guardrails (coding requests & general-world queries never inherit context)
 *   -> Resolve explicit subject(s) (always overrides previous session context)
 *   -> Resolve bounded in-memory session context (follow-ups & anaphora)
 *   -> Resolve unscoped topic or request natural clarification / fail closed.
 *
 * Privacy & state boundaries:
 *   - Session context lives strictly in memory and resets on page reload or explicit Reset.
 *   - Visitor questions are never persisted to storage or transmitted externally.
 */
(function (root) {
  'use strict';

  var CATALOG = (typeof module !== 'undefined' && module.exports)
    ? require('./abu-catalog.js')
    : root.__abuCatalog;

  if (!CATALOG) return;

  /* ================= NORMALIZATION, GUARDRAILS & CONTEXT TERMS ================= */

  var STATES = {
    greeting: 'Answers stay grounded in verified portfolio and repository facts.',
    idle: 'Answers stay grounded in verified portfolio and repository facts.',
    reset: 'Conversation cleared. Pick a topic below or ask a new question.',
    thinking: 'Checking verified portfolio facts…',
    explaining: 'Grounded in verified portfolio facts.',
    clarify: 'Quick clarification — pick a topic below.',
    uncertain: 'Outside verified scope — try one of the verified topics below.'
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

  var CONTEXT_REF_TERMS = [
    'it', 'its', 'this', 'that', 'this project', 'that project',
    'this system', 'that system', 'this tool', 'this app',
    'the project', 'the system', 'the backend', 'the api',
    'the prototype', 'the workflow', 'same project'
  ];

  var PERSON_REF_TERMS = ['he', 'his', 'him', 'himself'];

  var FOLLOWUP_CUES = [
    'what about', 'how about', 'and what', 'and how', 'also',
    'more about', 'tell me more', 'more details', 'anything else',
    'what else', 'elaborate', 'go deeper'
  ];

  var CONTINUATION_FILLERS = {
    about: 1, also: 1, anything: 1, deeper: 1, detail: 1, details: 1,
    elaborate: 1, else: 1, go: 1, more: 1, next: 1, project: 1,
    same: 1, something: 1, system: 1, tool: 1, work: 1, works: 1
  };

  var QUESTION_STOP_WORDS = {
    a: 1, an: 1, and: 1, are: 1, as: 1, at: 1, be: 1, by: 1, can: 1, do: 1,
    does: 1, for: 1, from: 1, have: 1, how: 1, i: 1, in: 1, is: 1, it: 1, its: 1,
    me: 1, of: 1, on: 1, or: 1, s: 1, tell: 1, that: 1, the: 1, this: 1,
    to: 1, use: 1, what: 1, where: 1, which: 1, who: 1, why: 1, with: 1, you: 1, your: 1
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
    if (!id) return null;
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

  function isAnchorableSubject(subject) {
    return Boolean(subject && (subject.kind === 'project' || subject.kind === 'system' || subject.kind === 'person'));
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

  function makeAnswer(subject, topic, usedContext) {
    return {
      outcome: 'answer',
      subjectId: subject.id,
      topicId: topic.id,
      text: topic.text,
      cites: resolveSources(subject, topic.sourceIds),
      suggests: (topic.followUps || subject.followUps || []).slice(),
      uncertain: false,
      unresolvedFlag: null,
      usedContext: Boolean(usedContext)
    };
  }

  function makeScopedFallback(subject, topicKey, info, usedContext) {
    var text = info
      ? 'I don\'t have verified ' + info.label + ' details for ' + subject.name + '. ' + info.detail
      : 'I don\'t have verified details on that specific question for ' + subject.name +
        '. Pick a verified topic below or ask about another part of the project.';
    return {
      outcome: 'scoped-fallback',
      subjectId: subject.id,
      topicId: topicKey || null,
      text: text,
      cites: [],
      suggests: (subject.followUps || CATALOG.DEFAULT_FALLBACK.suggests).slice(),
      uncertain: true,
      unresolvedFlag: info && info.unresolvedFlag ? info.unresolvedFlag : null,
      usedContext: Boolean(usedContext)
    };
  }

  function joinNames(names, conjunction) {
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + ' ' + conjunction + ' ' + names[1];
    return names.slice(0, -1).join(', ') + ', ' + conjunction + ' ' + names[names.length - 1];
  }

  function makeClarification(subjects, reasonText, options) {
    var opts = options || {};
    var names = [];
    var suggests = [];
    if (subjects.length === 1 && subjects[0].followUps && subjects[0].followUps.length) {
      suggests = subjects[0].followUps.slice();
    } else {
      for (var i = 0; i < subjects.length; i++) {
        names.push(subjects[i].name);
        if (subjects[i].followUps && subjects[i].followUps.length) {
          var first = subjects[i].followUps[0];
          if (suggests.indexOf(first) === -1) suggests.push(first);
        }
      }
    }
    var text = reasonText || (
      'That could apply to ' + joinNames(names, 'or') + '. Which one would you like to look at?'
    );
    return {
      outcome: 'clarify',
      subjectId: opts.preserveContext && subjects.length === 1 ? subjects[0].id : null,
      topicId: null,
      text: text,
      cites: [],
      suggests: opts.suggests
        ? opts.suggests.slice()
        : (suggests.length ? suggests : CATALOG.DEFAULT_FALLBACK.suggests.slice()),
      uncertain: true,
      unresolvedFlag: null,
      preserveContext: Boolean(opts.preserveContext),
      usedContext: Boolean(opts.usedContext)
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
      unresolvedFlag: unresolvedFlag || null,
      usedContext: false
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

  function detectSelfReferentialAbuIntent(padded) {
    var trimmed = padded.trim();
    if (!trimmed) return null;

    var lead = '(?:(?:can|could|would)\\s+(?:you|u)\\s+(?:tell\\s+me|explain)\\s+|tell\\s+me\\s+|explain\\s+)?';

    // 1. Privacy / persistence questions addressed to this companion.
    if (
      /\b(?:(?:do|did|will|can|would)\s+)?(?:you|u)\s+(?:save|store|log|record|keep|retain|collect|track|send|share|persist|remember)\s+(?:my|our|the|any|visitor|user)?\s*(?:message|messages|chat|chats|conversation|conversations|question|questions|prompt|prompts|input|inputs|data|history|info|me)\b/.test(trimmed) ||
      /\b(?:are|is)\s+(?:my|our|this|the)\s+(?:message|messages|chat|conversation|question|questions|prompt|prompts|data|history)\s+(?:saved|stored|logged|recorded|kept|tracked|sent|shared|private)\b/.test(trimmed) ||
      /\b(?:do\s+)?(?:you|u)\s+track\s+me\b/.test(trimmed) ||
      /\bis\s+this\s+(?:chat|conversation)\s+private\b/.test(trimmed)
    ) {
      return { topicId: 'privacy' };
    }

    // 2. Authorship / identity questions addressed directly to Abu Prompt.
    if (
      new RegExp('^' + lead + 'who\\s+(?:built|made|created|developed|wrote|designed|programmed)\\s+(?:you|u)$').test(trimmed) ||
      new RegExp('^' + lead + '(?:who|what)\\s+(?:are\\s+(?:you|u)|(?:you|u)\\s+are)$').test(trimmed) ||
      /^(?:tell\s+me\s+about\s+yourself|introduce\s+yourself)$/.test(trimmed)
    ) {
      return { topicId: 'identity' };
    }

    // 3. Capability questions addressed directly to Abu Prompt (only without an external subject target).
    if (
      new RegExp('^' + lead + '(?:what\\s+(?:can|do)\\s+(?:you|u)\\s+(?:do|help(?:\\s+me)?\\s+with|answer)|what\\s+(?:you|u)\\s+can\\s+(?:do|help(?:\\s+me)?\\s+with|answer)|how\\s+can\\s+(?:you|u)\\s+(?:help(?:\\s+me)?|assist(?:\\s+me)?)|what\\s+(?:can|should)\\s+i\\s+ask\\s+(?:you|u)|what\\s+are\\s+your\\s+capabilities)$').test(trimmed)
    ) {
      return { topicId: 'capabilities' };
    }

    // 4. How-you-work / runtime / AI-or-LLM / source-of-knowledge questions addressed directly to Abu Prompt.
    if (
      new RegExp('^' + lead + 'how\\s+(?:(?:do|does|did|are|can)\\s+)?(?:you|u)\\s+(?:work|works|working|run|operate|function|respond|answer|route)(?:\\s+here|\\s+locally|\\s+behind\\s+the\\s+scenes|\\s+under\\s+the\\s+hood)?$').test(trimmed) ||
      new RegExp('^' + lead + 'how\\s+(?:does|do)\\s+your\\s+(?:routing|matching|chat|system|engine|companion|logic|answers?)\\s+work$').test(trimmed) ||
      new RegExp('^' + lead + 'how\\s+(?:(?:do|did|can)\\s+)?(?:you|u)\\s+(?:know|get|find)\\s+(?:these\\s+things|all\\s+this|all\\s+of\\s+this|this|that|so\\s+much|your\\s+(?:answers|facts|info|information))$').test(trimmed) ||
      new RegExp('^' + lead + 'where\\s+(?:(?:do|did)\\s+)?(?:you|u)\\s+(?:get|pull|fetch|read)\\s+(?:your|these|the)\\s+(?:answers|facts|info|information|data|knowledge|sources)$').test(trimmed) ||
      new RegExp('^' + lead + 'where\\s+do\\s+your\\s+(?:answers|facts|info|information|knowledge|sources)\\s+come\\s+from$').test(trimmed) ||
      new RegExp('^' + lead + 'what\\s+are\\s+your\\s+(?:sources|knowledge\\s+sources|data\\s+sources)$').test(trimmed) ||
      /^(?:(?:are|r)\s+)?(?:you|u)\s+(?:an?\s+)?(?:real\s+)?(?:ai|artificial\s+intelligence|llm|large\s+language\s+model|bot|chatbot|chatgpt|gpt|gemini|claude|openai)(?:\s+bot|\s+chatbot|\s+model|\s+assistant)?$/.test(trimmed) ||
      /^(?:(?:do|did)\s+)?(?:you|u)\s+(?:use|call|run|have)\s+(?:an?\s+)?(?:ai|llm|language\s+model|remote\s+model|chatgpt|gpt|gemini|claude|openai|rag|api)$/.test(trimmed)
    ) {
      return { topicId: 'companion-runtime' };
    }

    // 5. Self-addressed deployment/hosting questions fail closed via abu-prompt unsupportedTopics.
    if (/^(?:where\s+are\s+(?:you|u)\s+(?:hosted|deployed)|are\s+(?:you|u)\s+(?:hosted|deployed)\b)/.test(trimmed)) {
      return { topicId: null };
    }

    return null;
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

  function findBestSpecificTopic(subject, padded) {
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
    return bestTopic && bestScore > 0 ? bestTopic : null;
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

  function hasResidualFollowUpTokens(padded) {
    var tokens = padded.trim() ? padded.trim().split(/\s+/) : [];
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.length <= 1) continue;
      if (QUESTION_STOP_WORDS[tok] || CONTINUATION_FILLERS[tok]) continue;
      if (OVERVIEW_PHRASES.indexOf(tok) !== -1) continue;
      return true;
    }
    return false;
  }

  function isVagueContinuation(padded) {
    if (hasResidualFollowUpTokens(padded)) return false;
    var trimmed = padded.trim();
    return hasAny(padded, FOLLOWUP_CUES) ||
      hasAny(padded, CONTEXT_REF_TERMS) ||
      trimmed === 'more' ||
      trimmed === 'more details' ||
      trimmed === 'anything else' ||
      trimmed === 'what else';
  }

  function resolveTopicInSubject(subject, padded, usedContext) {
    // 1. Unsupported or unresolved topics always fail closed with a scoped fallback.
    var unsupported = findUnsupportedTopicForSubject(subject, padded);
    if (unsupported) {
      return makeScopedFallback(subject, unsupported.key, unsupported.info, usedContext);
    }

    // 2. Score specific topic matches inside this subject first.
    var bestTopic = findBestSpecificTopic(subject, padded);
    if (bestTopic) {
      return makeAnswer(subject, bestTopic, usedContext);
    }

    // 3. Check overview / general description phrasing or bare subject mention.
    var defaultTopic = topicById(subject, subject.defaultTopic);
    if (defaultTopic) {
      var overviewMatch = hasAny(padded, OVERVIEW_PHRASES);
      if (overviewMatch || !hasResidualUnknownContent(subject, padded)) {
        return makeAnswer(subject, defaultTopic, usedContext);
      }
    }

    // 4. Question named the subject with an unrecognized/unverified topic -> fail closed.
    return makeScopedFallback(subject, null, null, usedContext);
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

  function resolveContextualFollowUp(ctxSubject, padded, context) {
    var hasAnaphora = hasAny(padded, CONTEXT_REF_TERMS);
    var hasFollowUpCue = hasAny(padded, FOLLOWUP_CUES);

    // 1. Unsupported topic on the active subject (e.g. "How is it deployed?", "Does it use Docker?", "What is its Precision@1?").
    var unsupported = findUnsupportedTopicForSubject(ctxSubject, padded);
    if (unsupported &&
      (hasAnaphora || hasFollowUpCue || unsupported.key === 'deployment' || unsupported.key === 'commercial')) {
      return makeScopedFallback(ctxSubject, unsupported.key, unsupported.info, true);
    }

    // 2. Specific topic inside the active subject (e.g. "What about testing?", "How does it handle retries?").
    var bestTopic = findBestSpecificTopic(ctxSubject, padded);
    if (bestTopic) {
      return makeAnswer(ctxSubject, bestTopic, true);
    }

    // 3. Explicit anaphora or vague continuation ("How does it work?", "Tell me more", "Does it support GraphQL?").
    if (hasAnaphora || isVagueContinuation(padded)) {
      var defaultTopic = topicById(ctxSubject, ctxSubject.defaultTopic);
      if (defaultTopic && hasAny(padded, OVERVIEW_PHRASES) && !hasResidualFollowUpTokens(padded)) {
        if (!context || context.topicId !== defaultTopic.id) {
          return makeAnswer(ctxSubject, defaultTopic, true);
        }
        return makeClarification(
          [ctxSubject],
          'What part of ' + ctxSubject.name + ' would you like to explore next? Pick a topic below or ask a specific question.',
          { preserveContext: true, usedContext: true }
        );
      }
      if (isVagueContinuation(padded)) {
        return makeClarification(
          [ctxSubject],
          'What part of ' + ctxSubject.name + ' would you like to explore next? Pick a topic below or ask a specific question.',
          { preserveContext: true, usedContext: true }
        );
      }
      return makeScopedFallback(ctxSubject, null, null, true);
    }

    return null;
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
      // Dangling contextual reference with no prior subject -> ask which project/topic they mean.
      if (isVagueContinuation(padded) || (hasAny(padded, CONTEXT_REF_TERMS) && hasAny(padded, OVERVIEW_PHRASES))) {
        return makeClarification(
          [],
          'Which project or topic would you like to ask about? Pick one below or name it in your question.',
          {
            suggests: [
              'What projects has Alaa built?',
              'What makes Quizey concurrency-safe?',
              'How is Clinical Guidance Q&A evaluated?',
              'How does Resume Assistant work?'
            ]
          }
        );
      }
      return makeOutOfScope(null);
    }

    candidates.sort(function (a, b) {
      return b.score - a.score;
    });

    if (candidates.length === 1) {
      return makeAnswer(candidates[0].subject, candidates[0].topic, false);
    }

    // Require a clear margin over the runner-up; otherwise request clarification.
    if (candidates[0].score >= candidates[1].score * 1.5 && candidates[0].score >= 8) {
      return makeAnswer(candidates[0].subject, candidates[0].topic, false);
    }

    var ambiguousSubjects = [];
    var limit = Math.min(3, candidates.length);
    for (var c = 0; c < limit; c++) {
      ambiguousSubjects.push(candidates[c].subject);
    }
    return makeClarification(ambiguousSubjects);
  }

  function routeQuestion(question, context) {
    var padded = normalize(question);
    if (!padded.trim()) return makeOutOfScope(null);

    var explicit = detectExplicitSubjects(padded);
    if (asksForOffTopicCoding(padded, explicit)) {
      return makeOutOfScope(null);
    }

    // General-world off-topic questions never inherit prior conversational context.
    if (!explicit.length && hasAny(padded, OUT_OF_SCOPE_TERMS)) {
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
        var projNames = projects.map(function (p) { return p.name; });
        return makeClarification(
          projects,
          'You mentioned ' + joinNames(projNames, 'and') +
            '. I can give a clearer, verified answer one project at a time — pick one below to start.'
        );
      }

      // Project + Abu Prompt system both explicitly named -> clarify.
      if (projects.length === 1 && systems.length === 1) {
        return makeClarification(
          [projects[0], systems[0]],
          'You mentioned both ' + projects[0].name + ' and ' + systems[0].name +
            '. Which one would you like to explore first?'
        );
      }

      // Single explicit project always constrains answer selection and overrides context.
      if (projects.length === 1) {
        return resolveTopicInSubject(projects[0], padded, false);
      }

      // Single explicit system (Abu Prompt / PersonalBrandingAgent).
      if (systems.length === 1) {
        return resolveTopicInSubject(systems[0], padded, false);
      }

      // Portfolio + Alaa together (e.g., "What projects has Alaa built?").
      if (portfolio.length === 1 && people.length === 1) {
        var alaaSpecific = resolveTopicInSubject(people[0], padded, false);
        if (alaaSpecific.outcome === 'answer' && alaaSpecific.topicId !== 'about') {
          return alaaSpecific;
        }
        return resolveTopicInSubject(portfolio[0], padded, false);
      }

      if (portfolio.length === 1) {
        return resolveTopicInSubject(portfolio[0], padded, false);
      }

      if (people.length === 1) {
        return resolveTopicInSubject(people[0], padded, false);
      }
    }

    // Direct self-referential questions addressed to Abu Prompt (overrides active project context).
    var selfIntent = detectSelfReferentialAbuIntent(padded);
    if (selfIntent) {
      var abuSubject = subjectById('abu-prompt');
      if (abuSubject) {
        if (selfIntent.topicId) {
          var selfTopic = topicById(abuSubject, selfIntent.topicId);
          if (selfTopic) {
            return makeAnswer(abuSubject, selfTopic, false);
          }
        }
        return resolveTopicInSubject(abuSubject, padded, false);
      }
    }

    // Person pronouns ("he", "his", "him") naturally refer to Alaa Badawii.
    if (hasAny(padded, PERSON_REF_TERMS)) {
      var alaaSubject = subjectById('alaa');
      if (alaaSubject) {
        return resolveTopicInSubject(alaaSubject, padded, Boolean(context && context.subjectId === 'alaa'));
      }
    }

    // Bounded session context: resolve follow-ups against the last concrete subject.
    var ctxSubject = context && context.subjectId ? subjectById(context.subjectId) : null;
    if (isAnchorableSubject(ctxSubject)) {
      var contextual = resolveContextualFollowUp(ctxSubject, padded, context);
      if (contextual) return contextual;
    }

    return resolveUnscopedQuestion(padded);
  }

  /* ================= IN-MEMORY SESSION CONTEXT ================= */

  var sessionContext = {
    subjectId: null,
    topicId: null
  };

  function getContext() {
    return {
      subjectId: sessionContext.subjectId,
      topicId: sessionContext.topicId
    };
  }

  function resetContext() {
    sessionContext.subjectId = null;
    sessionContext.topicId = null;
  }

  function updateSessionContext(res) {
    if (!res) return;
    if (res.outcome === 'answer') {
      if (res.topicId === 'greeting') return;
      var subj = subjectById(res.subjectId);
      if (isAnchorableSubject(subj)) {
        sessionContext.subjectId = subj.id;
        sessionContext.topicId = res.topicId;
      } else {
        resetContext();
      }
      return;
    }
    if (res.outcome === 'scoped-fallback' && res.subjectId) {
      var fallbackSubj = subjectById(res.subjectId);
      if (isAnchorableSubject(fallbackSubj)) {
        sessionContext.subjectId = fallbackSubj.id;
        sessionContext.topicId = null;
      }
      return;
    }
    if (res.outcome === 'clarify') {
      if (!res.preserveContext) resetContext();
      return;
    }
    if (res.outcome === 'out-of-scope') {
      resetContext();
    }
  }

  var PUBLIC_API = {
    catalog: CATALOG,
    normalize: normalize,
    routeQuestion: routeQuestion,
    getContext: getContext,
    resetContext: resetContext,
    answerFor: function (question, context) {
      return routeQuestion(question, context);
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

  var launcher = document.getElementById('abu-launcher');
  var workList = document.querySelector('.hero .project-list');
  var stateMsg = document.getElementById('abu-state-msg');
  var dot = dialog.querySelector('[data-abu-dot]');
  var msgs = document.getElementById('abu-msgs');
  var starter = document.getElementById('abu-starter');
  var resetBtn = dialog.querySelector('[data-abu-reset]');
  var form = document.getElementById('abu-form');
  var input = document.getElementById('abu-input');

  var state = 'idle';
  var lastOpener = null;
  var pending = false;

  function setState(name, customText) {
    state = name;
    if (stateMsg) stateMsg.textContent = customText || STATES[name] || STATES.idle;
    if (dot) dot.setAttribute('data-state', name === 'clarify' ? 'uncertain' : name);
    dialog.setAttribute('aria-busy', name === 'thinking' ? 'true' : 'false');
  }

  function syncConversationChrome() {
    var hasMessages = Boolean(msgs && msgs.children.length > 0);
    if (starter) starter.hidden = hasMessages;
    if (resetBtn) resetBtn.disabled = !hasMessages;
  }

  function hideStaleSuggestions() {
    if (!msgs) return;
    var groups = msgs.querySelectorAll('.abu-suggests');
    for (var i = 0; i < groups.length; i++) {
      groups[i].hidden = true;
    }
  }

  function buildSuggestionGroup(suggests, ariaLabel) {
    if (!suggests || !suggests.length) return null;
    var group = document.createElement('div');
    group.className = 'abu-suggests';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', ariaLabel);
    var limit = Math.min(3, suggests.length);
    for (var i = 0; i < limit; i++) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'abu-chip';
      chip.setAttribute('data-abu-ask', suggests[i]);
      chip.textContent = suggests[i];
      group.appendChild(chip);
    }
    return group;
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
    syncConversationChrome();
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
    var isClarify = Boolean(res && res.outcome === 'clarify');
    setState(isClarify ? 'clarify' : 'uncertain');

    var boundary = document.createElement('div');
    boundary.className = 'abu-boundary';
    boundary.textContent = (res && res.text) ? res.text : CATALOG.DEFAULT_FALLBACK.text;

    var nodes = [boundary];
    var group = buildSuggestionGroup(
      suggests,
      isClarify ? 'Clarification options' : 'Verified questions Abu Prompt can answer'
    );
    if (group) nodes.push(group);
    appendMsgNode('bot uncertain', nodes, true);
  }

  function deliver(question) {
    var res = routeQuestion(question, getContext());
    updateSessionContext(res);
    hideStaleSuggestions();

    if (!res || res.outcome !== 'answer') {
      renderBoundary(res);
      return;
    }

    var activeSubject = sessionContext.subjectId ? subjectById(sessionContext.subjectId) : null;
    if (activeSubject) {
      setState('explaining', 'Topic: ' + activeSubject.name + ' — ask a follow-up or switch subjects anytime.');
    } else {
      setState('explaining');
    }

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

    var followUps = buildSuggestionGroup(res.suggests, 'Suggested follow-up questions');
    if (followUps) nodes.push(followUps);

    appendMsgNode('bot', nodes, true);
  }

  function ask(text) {
    text = String(text || '').trim();
    if (!text || pending) return;
    pending = true;
    try {
      if (input) input.value = '';
      var userText = document.createTextNode(text);
      appendMsgNode('user', [userText], false);
      setState('thinking');
      deliver(text);
    } finally {
      pending = false;
    }
  }

  function resetConversation() {
    resetContext();
    if (msgs) {
      msgs.textContent = '';
      msgs.scrollTop = 0;
    }
    syncConversationChrome();
    setState('reset');
    if (input) {
      input.value = '';
      input.focus({ preventScroll: true });
    }
  }

  function syncLauncherExpanded(expanded) {
    if (launcher) launcher.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  }

  function syncLauncherClearance() {
    if (!launcher) return;
    if (document.documentElement.classList.contains('modal-open')) return;
    if (!workList || window.innerWidth > 820) {
      launcher.style.removeProperty('--abu-launcher-shift');
      return;
    }
    var cs = window.getComputedStyle(launcher);
    var bottomInset = parseFloat(cs.bottom) || 12;
    var rightInset = parseFloat(cs.right) || 12;
    var h = launcher.offsetHeight || 44;
    var w = launcher.offsetWidth || 97;
    var naturalBottom = window.innerHeight - bottomInset;
    var naturalTop = naturalBottom - h;
    var naturalRight = window.innerWidth - rightInset;
    var naturalLeft = naturalRight - w;
    var listRect = workList.getBoundingClientRect();

    var overlapsList =
      naturalLeft < listRect.right &&
      naturalRight > listRect.left &&
      naturalBottom > (listRect.top - 10) &&
      naturalTop < (listRect.bottom + 10);

    if (!overlapsList) {
      launcher.style.removeProperty('--abu-launcher-shift');
      return;
    }

    var targetBottom = listRect.top - 8;
    if (targetBottom - h < 8) {
      var belowTop = listRect.bottom + 10;
      targetBottom = (belowTop + h <= window.innerHeight - 8)
        ? (belowTop + h)
        : Math.max(h + 8, targetBottom);
    }
    var shift = Math.round(targetBottom - naturalBottom);
    launcher.style.setProperty('--abu-launcher-shift', shift + 'px');
  }

  function openDialog(opener) {
    lastOpener = opener || null;
    if (window.__portfolioModal) {
      window.__portfolioModal.open(dialog, opener);
    } else if (!dialog.open && typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
    syncLauncherExpanded(true);
    syncConversationChrome();
    if (pending) {
      setState('thinking');
      return;
    }
    if (!msgs || !msgs.children.length) {
      setState('greeting');
    }
    if (input) input.focus({ preventScroll: true });
  }

  function closeDialog(restoreFocus, onClosed) {
    if (restoreFocus === undefined) restoreFocus = true;
    if (window.__portfolioModal) {
      window.__portfolioModal.close(dialog, !restoreFocus, onClosed);
    } else if (dialog.open) {
      dialog.close();
      syncLauncherExpanded(false);
      if (restoreFocus && lastOpener && typeof lastOpener.focus === 'function') {
        lastOpener.focus({ preventScroll: true });
      }
      if (typeof onClosed === 'function') onClosed();
    }
    lastOpener = null;
  }

  dialog.addEventListener('close', function () {
    syncLauncherExpanded(false);
    lastOpener = null;
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(syncLauncherClearance);
    } else {
      syncLauncherClearance();
    }
  });

  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-abu-open]');
    if (openBtn) {
      openDialog(openBtn);
      return;
    }
    var resetTrigger = e.target.closest('[data-abu-reset]');
    if (resetTrigger) {
      resetConversation();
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
      if (state === 'reset') setState('idle');
    });
  }

  syncConversationChrome();
  syncLauncherClearance();
  window.addEventListener('scroll', syncLauncherClearance, { passive: true });
  window.addEventListener('resize', syncLauncherClearance, { passive: true });
  window.addEventListener('load', syncLauncherClearance);
})(typeof window !== 'undefined' ? window : globalThis);
