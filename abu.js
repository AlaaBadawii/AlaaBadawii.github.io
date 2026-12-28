/*
 * Abu Prompt — grounded knowledge companion (text-only native <dialog>)
 * Vanilla JS. No dependencies.
 *
 * 1. Accessible native <dialog> triggered exclusively from Contact's "Ask Abu Prompt" link
 * 2. 5-state text status indicator (greeting -> idle -> thinking -> explaining / uncertain)
 * 3. Deterministic local intent router over facts synchronized with v0.5.1 content,
 *    clickable citations to verified sections/dialogs/pages, and fail-closed UNCERTAIN guardrail.
 */
(function () {
  'use strict';

  /* ================= GROUNDED KNOWLEDGE ENGINE ================= */

  var STATES = {
    greeting: 'Welcome! Ask about Alaa\'s projects, architecture decisions, or the PersonalBrandingAgent codebase.',
    idle: 'Ready — pick a prompt chip or type a question.',
    thinking: 'Matching your question against verified portfolio facts...',
    explaining: 'Grounded response matched to verified portfolio facts.',
    uncertain: 'Out of verified scope — deterministic guardrail active.'
  };

  var UNCERTAIN = {
    text: 'Out of verified scope — deterministic guardrail active. My knowledge base covers only Alaa\'s ' +
      'verified portfolio and repository facts; I won\'t guess beyond them — that is the same fail-closed ' +
      'philosophy his systems ship with.',
    suggests: [
      'How are you (Abu Prompt) architected?',
      'How is Clinical Guidance Q&A evaluated?',
      'What makes Quizey concurrency-safe?'
    ]
  };

  var ARCHITECTURE_TERMS = [
    'architecture', 'architected', 'built', 'codebase', 'source code', 'technical design',
    'tech stack', 'rag pipeline', 'under the hood', 'internals', 'implementation',
    'chroma', 'sqlite', 'retrieval', 'bm25', 'rrf', 'embedding', 'embeddings',
    'migration', 'migrations', 'scheduler', 'workflow', 'state'
  ];

  var ABU_REFERENCES = ['abu prompt', 'abu', 'personalbrandingagent', 'branding agent'];

  var SELF_ARCHITECTURE_PHRASES = [
    'your architecture', 'your own architecture', 'your codebase', 'your own codebase',
    'your source code', 'your technical design', 'your tech stack', 'your rag pipeline',
    'your rag', 'your retrieval', 'your sqlite', 'your chroma',
    'are you architected', 'how are you built', 'how were you built',
    'how does abu prompt work', 'how does personalbrandingagent work',
    'how do you retrieve', 'how do you store state', 'do you use rag', 'are you using rag',
    'what powers you', 'what powers abu', 'personalbrandingagent'
  ];

  var COMPANION_REFERENCES = ['portfolio assistant', 'this assistant', 'this chat', 'browser companion'];
  var COMPANION_IMPLEMENTATION_TERMS = [
    'work', 'works', 'implemented', 'implementation', 'route', 'routes', 'routing',
    'runtime', 'use rag', 'using rag', 'live rag'
  ];

  var EDUCATION_TERMS = [
    'education', 'academic', 'academic background', 'degree', 'bachelor', 'bachelors',
    'b s', 'management information systems', 'mis', 'modern academy', 'university',
    'college', 'study', 'studied', 'certificate', 'certificates', 'certification',
    'certifications', 'credential', 'credentials', 'course', 'courses', 'training', 'bootcamp'
  ];

  var DEPLOYMENT_TERMS = [
    'deployment', 'deployments', 'deploy', 'deployed', 'docker', 'docker compose',
    'container', 'containers', 'containerized', 'containerised', 'containerization',
    'containerisation', 'kubernetes', 'devops'
  ];

  var CLINICAL_RAG_TERMS = [
    'ng217', 'nice', 'clinical rag', 'grounded clinical rag', 'clinical guideline',
    'clinical guidance', 'clinical q a', 'clinical qa'
  ];

  var QUIZEY_TERMS = ['quizey'];

  var RESUME_ASSISTANT_TERMS = [
    'resume assistant', 'résumé assistant', 'resume tailoring', 'tailoring a resume',
    'pdf checks', 'factual grounding'
  ];

  var JOURNEY_TERMS = ['journey', 'timeline', 'alx', 'military service'];

  var SKILL_CONTEXT_TERMS = ['skills', 'stack', 'technologies', 'technology', 'does alaa know', 'alaa use'];

  var COMPANION_IDENTITY_PHRASES = [
    'who are you', 'what are you', 'what is abu prompt', 'who is abu prompt',
    'tell me about abu prompt', 'your name'
  ];

  var OUT_OF_SCOPE_TERMS = [
    'weather', 'forecast', 'temperature',
    'joke', 'jokes', 'poem', 'poetry', 'riddle',
    'recipe', 'recipes', 'restaurant', 'restaurants', 'cooking', 'food',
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
    'java', 'sql', 'fastapi', 'flask', 'react', 'langchain', 'docker', 'kubernetes'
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

  var PORTFOLIO_CONTEXT_TERMS = [
    'alaa', 'abu prompt', 'abu', 'personalbrandingagent', 'quizey', 'ng217', 'nice',
    'clinical rag', 'clinical guidance', 'resume assistant'
  ];

  var NON_CODING_WRITING_TERMS = [
    'summary', 'summarize', 'overview', 'description', 'bio', 'resume', 'cover letter'
  ];

  var PORTFOLIO_EXPLANATION_ACTIONS = ['explain', 'explaining', 'review', 'reviewing'];
  var CODE_REVIEW_MARKERS = ['this code', 'my code', 'code snippet', 'pull request'];

  var ABU_ARCHITECTURE = {
    intent: 'abu-architecture',
    text: 'This portfolio companion is a dependency-free JavaScript intent router over verified answer templates. ' +
      'The original PersonalBrandingAgent behind Abu Prompt is a scheduled Python system: its curated core is ' +
      'version-controlled Markdown, with configurable chunking defaults of 1,000 characters and 200 overlap, ' +
      'local all-MiniLM-L6-v2 embeddings, and persistent Chroma storage. Generic retrieval fuses dense and BM25 ' +
      'ranks with Reciprocal Rank Fusion (k=60); scheduled branding instead builds a category-stratified ' +
      '12-document evidence budget plus guidance. Operational state uses SQLite/WAL, forward-only migrations, ' +
      'and database constraints around workflow, intent, and publication state.',
    cites: [['Engineering notes', '#journal'], ['Engineering log', 'journal.html']]
  };

  var COMPANION_IMPLEMENTATION = {
    intent: 'companion-implementation',
    text: 'This in-page companion is intentionally local and deterministic: dependency-free JavaScript ' +
      'normalizes each question, applies explicit intent and safety rules, and selects a verified answer ' +
      'template. It does not call Chroma, SQLite, Gemini, or any remote model in the browser. Those systems ' +
      'belong to the original scheduled PersonalBrandingAgent represented by Abu Prompt.',
    cites: [['Engineering notes', '#journal']]
  };

  var DEPLOYMENT = {
    intent: 'deployment',
    keys: DEPLOYMENT_TERMS,
    text: 'Clinical Guidance Q&A over NICE NG217 exposes its FastAPI retrieval and generation workflow via ' +
      'Docker and Docker Compose. It is documented as a containerized research and engineering prototype, not a ' +
      'publicly hosted clinical decision tool.',
    cites: [['Clinical Guidance Q&A', 'dialog:clinical'], ['Engineering log', 'journal.html']]
  };

  var KB = [
    DEPLOYMENT,
    {
      intent: 'resume-assistant',
      keys: RESUME_ASSISTANT_TERMS,
      text: 'Resume Assistant focuses on evidence-grounded, job-specific résumé preparation: it selects relevant ' +
        'experience for a job, checks factual support against the source profile, and uses local document ' +
        'rendering and PDF validation gates to preserve content and layout. The core implementation is private ' +
        'and a public showcase is being prepared.',
      cites: [['Resume Assistant', '#resume-project'], ['Read case study', 'dialog:resume-case']]
    },
    {
      intent: 'abu-duplicates',
      keys: ['duplicate', 'duplicates', 'repost', 'overuse', 'publish', 'publishing', 'scheduled',
        'scheduler', 'autonomous', 'cron', 'double'],
      text: 'In PersonalBrandingAgent, the active default workflow checks exact SHA-256 duplicates and 14-day ' +
        'topic, project, and evidence overuse. A cosine near-duplicate detector (threshold >= 0.90 over up to ' +
        '50 records from the same 14-day window) exists in the codebase, but is inactive until an embedder is ' +
        'wired into production. SQLite enforces one non-failed intent per content hash and one publication per ' +
        'intent, while a per-workflow lock prevents overlapping runs from colliding.',
      cites: [['Engineering notes', '#journal'], ['Engineering log', 'journal.html']]
    },
    {
      intent: 'abu-guardrails',
      keys: ['ungrounded', 'guardrail', 'guardrails', 'verification', 'verify', 'validation', 'evidence',
        'pre-publish', 'deterministic', 'provenance', 'gates'],
      text: 'Nothing ships until deterministic gates pass: citation exists, cited evidence available, evidence ' +
        'state strong enough, references validated — plus GUIDANCE_AS_EVIDENCE (positioning docs are guidance, ' +
        'not evidence) and the corpus\'s never-infer rules. Wording findings can revise; evidence and provenance ' +
        'failures reject. An advisory judge can request revision but cannot turn a deterministic failure into a ' +
        'pass.',
      cites: [['Engineering notes', '#journal'], ['Engineering log', 'journal.html']]
    },
    {
      intent: 'clinical-rag',
      keys: ['precision', 'mrr', 'holdout', 'citations', 'citation', 'ng217', 'nice', 'clinical', 'guideline',
        'grounded rag', 'clinical rag', 'clinical guidance'],
      text: 'Clinical Guidance Q&A is a research and engineering prototype over the NICE NG217 clinical ' +
        'guideline. Hybrid dense and BM25 retrieval finds candidate evidence and a cross-encoder reranks it; ' +
        'generated claims link to source chunks and page metadata, and deterministic checks validate citations. ' +
        'The benchmark improves from 35% to 85% Precision@1 with 87.9% MRR, and the independent holdout reports ' +
        '81.5% Precision@1. These are retrieval metrics, not clinical outcome or answer-accuracy measures.',
      cites: [['Clinical Guidance Q&A', '#clinical-project'], ['Read case study', 'dialog:clinical'], ['Engineering notes', '#journal']]
    },
    {
      intent: 'quizey',
      keys: ['quizey', 'exam', 'submission', 'submissions', 'submit', 'race', 'concurrency', 'concurrent',
        'idempotency', 'rbac', 'grading', 'redis', 'fail closed', 'revocation'],
      text: 'Quizey is a Python REST API for question banks, assessment publishing, immutable exam attempts, ' +
        'grading, and results — backed by 1,100+ automated tests. Published assessments use copy-on-write ' +
        'revisions so a student already taking an exam keeps the original paper. Database-backed idempotency ' +
        'keys, atomic transactions, and frozen attempt papers protect retries from grading twice, and ' +
        'Redis-backed JWT revocation fails closed during cache outages. Independent learning and AI-powered ' +
        'feedback are planned experiences, not shipped features.',
      cites: [['Quizey', '#quizey-project'], ['Read case study', 'dialog:quizey'], ['Engineering notes', '#journal']]
    },
    {
      intent: 'evaluation',
      keys: ['evaluation', 'evaluate', 'metrics', 'harness', 'measured', 'benchmark', 'judge'],
      text: 'Evaluation measures retrieval changes against fixed benchmarks rather than spot checks. For Clinical ' +
        'Guidance Q&A over NICE NG217, the benchmark improves from 35% to 85% Precision@1 with 87.9% MRR, and ' +
        'the independent holdout reports 81.5% Precision@1 — explicitly tracked as retrieval metrics alongside ' +
        'deterministic citation checks, not clinical outcome or answer-accuracy claims.',
      cites: [['Clinical Guidance Q&A', 'dialog:clinical'], ['Engineering notes', '#journal'], ['Engineering log', 'journal.html']]
    },
    {
      intent: 'skills',
      keys: ['skills', 'stack', 'technologies', 'technology', 'fastapi', 'flask', 'langchain', 'python',
        'bm25', 'rrf', 'chroma', 'embedding', 'embeddings', 'reranking', 'sqlalchemy', 'sqlmodel',
        'pydantic', 'mysql', 'postgresql', 'mongodb', 'sqlite', 'pytest', 'linux', 'git', 'github'],
      text: 'Alaa\'s work spans Python backend engineering (REST APIs, FastAPI, Flask, SQLAlchemy, relational ' +
        'databases, Redis, atomic transactions, idempotency, automated testing with pytest) and applied AI ' +
        'engineering (hybrid dense + BM25 retrieval, Reciprocal Rank Fusion, cross-encoder reranking, ' +
        'deterministic citation and factual-grounding checks, and stateful agent workflows).',
      cites: [['Selected work', '#projects'], ['Engineering notes', '#journal']]
    },
    {
      intent: 'experience',
      keys: ['experience', 'journey', 'timeline', 'career', 'alx', 'military', 'worked', 'hackathon'],
      text: 'Journey: 2023–2024 ALX Africa (Software Engineering, backend specialization); 2024–2026 Military ' +
        'service completed; 2026–Present independent software and AI engineering projects, including Quizey, ' +
        'Clinical Guidance Q&A over NICE NG217, and Resume Assistant.',
      cites: [['My journey', '#journey'], ['Selected work', '#projects']]
    },
    {
      intent: 'education',
      keys: EDUCATION_TERMS,
      text: 'Alaa holds a B.S. in Management Information Systems from Modern Academy and completed ALX Africa\'s ' +
        'Software Engineering program with a backend specialization (2023–2024).',
      cites: [['My journey', '#journey'], ['Engineering log', 'journal.html']]
    },
    {
      intent: 'contact',
      keys: ['contact', 'hiring', 'hire', 'email', 'reach', 'linkedin', 'talk'],
      text: 'You can reach Alaa at alaabadawii404@gmail.com, on GitHub (github.com/AlaaBadawii), or on ' +
        'LinkedIn (linkedin.com/in/alaabadawii).',
      cites: [['Let\'s talk', '#contact']]
    },
    {
      intent: 'projects',
      keys: ['projects', 'project', 'selected work', 'work', 'flagship', 'flagships', 'portfolio'],
      text: 'Selected work features three projects: (1) Quizey — Python assessment API with copy-on-write ' +
        'revisions, idempotent grading, and 1,100+ automated tests; (2) Clinical Guidance Q&A — hybrid dense + ' +
        'BM25 retrieval over NICE NG217 reaching 35% to 85% Precision@1 (81.5% independent holdout); and (3) ' +
        'Resume Assistant — evidence-grounded résumé preparation with factual checks and PDF validation gates ' +
        '(private core, public showcase in preparation). More experiments live on GitHub.',
      cites: [['Selected work', '#projects'], ['Quizey', 'dialog:quizey'], ['Clinical Guidance Q&A', 'dialog:clinical']]
    },
    {
      intent: 'about',
      keys: ['alaa', 'badawii', 'who is alaa', 'about alaa', 'values', 'hobbies', 'egypt'],
      text: 'Alaa Badawii is a software and AI engineer from Egypt focused on solving real problems and building ' +
        'reliable systems that last and earn trust. His guiding principles: build things that last, be realistic ' +
        'about what we can deliver, and deliver on time without cutting corners. Away from work, he enjoys the ' +
        'gym, cooking, football, anime, and PlayStation.',
      cites: [['A little about me', '#about'], ['My journey', '#journey']]
    },
    {
      intent: 'abu-identity',
      keys: ['who are you', 'what are you', 'what is abu prompt', 'who is abu prompt', 'your name', 'yourself'],
      text: 'I\'m Abu Prompt — born as Alaa\'s autonomous branding agent (PersonalBrandingAgent), now the ' +
        'grounded knowledge companion for this portfolio. This browser companion is a deterministic JavaScript ' +
        'router; I answer only from verified portfolio and repository facts and refuse outside that scope.',
      cites: [['Selected work', '#projects'], ['Engineering notes', '#journal']]
    },
    {
      intent: 'greeting',
      keys: ['hello', 'hi', 'hey', 'greetings', 'salam', 'thank you', 'thanks'],
      text: 'Welcome! Ask me about Quizey, Clinical Guidance Q&A, Resume Assistant, Alaa\'s journey, or how ' +
        'Abu Prompt is architected — every answer stays within verified portfolio facts.',
      cites: [['Selected work', '#projects'], ['Engineering notes', '#journal']]
    }
  ];

  function normalize(s) {
    return ' ' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  }

  function hasAny(padded, terms) {
    for (var i = 0; i < terms.length; i++) {
      var term = normalize(terms[i]).trim();
      if (term && padded.indexOf(' ' + term + ' ') !== -1) return true;
    }
    return false;
  }

  function startsWithAny(padded, terms) {
    var value = padded.trim();
    for (var i = 0; i < terms.length; i++) {
      var term = normalize(terms[i]).trim();
      if (value === term || value.indexOf(term + ' ') === 0) return true;
    }
    return false;
  }

  function asksForOffTopicCoding(padded) {
    if (hasAny(padded, NON_CODING_WRITING_TERMS)) return false;
    if (!hasAny(padded, CODING_REQUEST_ACTIONS) || !hasAny(padded, CODING_REQUEST_TARGETS)) return false;
    var hasPortfolioContext = hasAny(padded, PORTFOLIO_CONTEXT_TERMS);
    if (hasPortfolioContext && hasAny(padded, PORTFOLIO_EXPLANATION_ACTIONS) &&
      !hasAny(padded, CODE_REVIEW_MARKERS)) return false;
    return startsWithAny(padded, CODING_IMPERATIVES) ||
      hasAny(padded, CODING_REQUEST_MARKERS) ||
      !hasPortfolioContext;
  }

  function asksAboutCompanionImplementation(padded) {
    return hasAny(padded, COMPANION_REFERENCES) &&
      hasAny(padded, COMPANION_IMPLEMENTATION_TERMS);
  }

  function asksAboutAbuArchitecture(padded) {
    return hasAny(padded, SELF_ARCHITECTURE_PHRASES) ||
      (hasAny(padded, ABU_REFERENCES) && hasAny(padded, ARCHITECTURE_TERMS));
  }

  function entryForIntent(intent) {
    for (var i = 0; i < KB.length; i++) {
      if (KB[i].intent === intent) return KB[i];
    }
    return null;
  }

  var CLINICAL_ONLY_TERMS = [
    'precision', 'mrr', 'holdout', 'ng217', 'nice', 'bm25', 'rrf', 'rag', 'guideline',
    'clinical', 'cross encoder', 'rerank', 'reranking'
  ];

  var QUIZEY_ONLY_TERMS = [
    'idempotency', 'revocation', 'redis', 'fail closed', 'copy on write', 'exam', 'grading', 'rbac'
  ];

  var ABU_ONLY_TERMS = [
    'chroma', 'sqlite', 'wal', 'embedding', 'embeddings', 'scheduler', 'scheduled', 'cron', 'overuse'
  ];

  function scopedUnknown(projectName, topicLabel, detail, suggests) {
    return {
      intent: 'scoped-unknown',
      uncertain: true,
      text: 'Out of verified scope — I don\'t have verified ' + topicLabel + ' details for ' + projectName + '. ' +
        detail,
      suggests: suggests
    };
  }

  function detectExplicitProjects(padded) {
    var matched = [];
    if (hasAny(padded, QUIZEY_TERMS)) matched.push('quizey');
    if (hasAny(padded, CLINICAL_RAG_TERMS)) matched.push('clinical-rag');
    if (hasAny(padded, RESUME_ASSISTANT_TERMS)) matched.push('resume-assistant');
    if (hasAny(padded, ABU_REFERENCES) || hasAny(padded, SELF_ARCHITECTURE_PHRASES) ||
      hasAny(padded, COMPANION_IDENTITY_PHRASES)) {
      matched.push('abu');
    }
    return matched;
  }

  function resolveProjectScoped(project, padded) {
    if (project === 'quizey') {
      if (hasAny(padded, DEPLOYMENT_TERMS)) {
        return scopedUnknown(
          'Quizey',
          'deployment',
          'My verified Quizey facts cover its assessment API, copy-on-write exam revisions, idempotent grading, ' +
            'Redis fail-closed revocation, and automated test coverage.',
          ['What makes Quizey concurrency-safe?', 'How does Quizey handle retries?']
        );
      }
      if (hasAny(padded, CLINICAL_ONLY_TERMS) || hasAny(padded, ABU_ONLY_TERMS)) {
        return scopedUnknown(
          'Quizey',
          'RAG or embedding',
          'Quizey is a Python assessment API; I don\'t have verified retrieval-pipeline or vector-store details for it.',
          ['What makes Quizey concurrency-safe?', 'How does Quizey handle retries?']
        );
      }
      return entryForIntent('quizey');
    }

    if (project === 'clinical-rag') {
      if (hasAny(padded, DEPLOYMENT_TERMS)) return DEPLOYMENT;
      if (hasAny(padded, QUIZEY_ONLY_TERMS)) {
        return scopedUnknown(
          'Clinical Guidance Q&A',
          'assessment or session-revocation',
          'My verified Clinical Guidance Q&A facts cover hybrid dense + BM25 retrieval over NICE NG217, ' +
            'citation checks, retrieval benchmarks, and Docker packaging.',
          ['How is Clinical Guidance Q&A evaluated?', 'How is Clinical Guidance Q&A deployed?']
        );
      }
      return entryForIntent('clinical-rag');
    }

    if (project === 'resume-assistant') {
      if (hasAny(padded, DEPLOYMENT_TERMS)) {
        return scopedUnknown(
          'Resume Assistant',
          'deployment',
          'Its core implementation runs locally as a private Python workflow; I can answer about its evidence ' +
            'grounding and local PDF validation checks.',
          ['How does Resume Assistant work?', 'What does Resume Assistant do?']
        );
      }
      if (hasAny(padded, CLINICAL_ONLY_TERMS) || hasAny(padded, QUIZEY_ONLY_TERMS)) {
        return scopedUnknown(
          'Resume Assistant',
          'benchmark or backend',
          'My verified Resume Assistant facts cover evidence-grounded résumé tailoring, local screening, and ' +
            'DOCX/PDF validation gates.',
          ['How does Resume Assistant work?', 'What does Resume Assistant do?']
        );
      }
      return entryForIntent('resume-assistant');
    }

    if (project === 'abu') {
      if (hasAny(padded, DEPLOYMENT_TERMS)) {
        return scopedUnknown(
          'Abu Prompt',
          'deployment',
          'I can explain how this local browser companion works or how the scheduled PersonalBrandingAgent ' +
            'system is architected.',
          ['How are you (Abu Prompt) architected?', 'How does this chat work?']
        );
      }
      if (asksAboutCompanionImplementation(padded)) return COMPANION_IMPLEMENTATION;
      if (asksAboutAbuArchitecture(padded)) return ABU_ARCHITECTURE;
      if (hasAny(padded, COMPANION_IDENTITY_PHRASES)) return entryForIntent('abu-identity');
      return ABU_ARCHITECTURE;
    }

    return null;
  }

  function answerFor(question) {
    var padded = normalize(question);

    if (asksForOffTopicCoding(padded)) return null;

    // Resolve explicit project scope before generic topics to prevent cross-project leakage (QA-02).
    var projects = detectExplicitProjects(padded);
    if (projects.length === 1) {
      return resolveProjectScoped(projects[0], padded);
    }
    if (projects.length > 1) {
      if (hasAny(padded, DEPLOYMENT_TERMS)) return null;
      return entryForIntent('projects');
    }

    if (hasAny(padded, EDUCATION_TERMS)) return entryForIntent('education');
    if (hasAny(padded, DEPLOYMENT_TERMS)) return DEPLOYMENT;
    if (hasAny(padded, JOURNEY_TERMS)) return entryForIntent('experience');
    if (asksAboutCompanionImplementation(padded)) return COMPANION_IMPLEMENTATION;
    if (asksAboutAbuArchitecture(padded)) return ABU_ARCHITECTURE;
    if (hasAny(padded, COMPANION_IDENTITY_PHRASES)) return entryForIntent('abu-identity');
    if (hasAny(padded, OUT_OF_SCOPE_TERMS)) return null;
    if (hasAny(padded, SKILL_CONTEXT_TERMS)) return entryForIntent('skills');

    var best = null;
    var bestScore = 0;
    var tied = false;
    for (var i = 0; i < KB.length; i++) {
      var entry = KB[i];
      if (!entry.keys) continue;
      var score = 0;
      for (var k = 0; k < entry.keys.length; k++) {
        var key = normalize(entry.keys[k]).trim();
        if (key && padded.indexOf(' ' + key + ' ') !== -1) score += key.length;
      }
      if (score > bestScore) {
        best = entry;
        bestScore = score;
        tied = false;
      } else if (score > 0 && score === bestScore) {
        tied = true;
      }
    }
    return tied ? null : best;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      answerFor: answerFor,
      KB: KB,
      ABU_ARCHITECTURE: ABU_ARCHITECTURE,
      COMPANION_IMPLEMENTATION: COMPANION_IMPLEMENTATION,
      UNCERTAIN: UNCERTAIN
    };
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

  function renderUncertain(res) {
    var payload = res || UNCERTAIN;
    var suggests = (payload.suggests && payload.suggests.length) ? payload.suggests : UNCERTAIN.suggests;
    setState('uncertain');
    var boundary = document.createElement('div');
    boundary.className = 'abu-boundary';
    boundary.textContent = payload.text;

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
    var res = answerFor(question);
    if (!res || res.uncertain) {
      renderUncertain(res);
      return;
    }
    setState('explaining');
    var para = document.createElement('p');
    para.textContent = res.text;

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
        if (target.charAt(0) === '#') link.setAttribute('data-abu-cite', '');
        link.textContent = label + ' ↗';
        cites.appendChild(link);
      }
    }
    appendMsgNode('bot', [para, cites], true);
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
})();
