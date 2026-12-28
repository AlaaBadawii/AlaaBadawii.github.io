/*
 * Abu Prompt — Structured Knowledge Catalog (Mission 07B.2)
 * Pure authored knowledge data separated from routing and UI logic.
 * Browser-local, deterministic, zero dependencies, GitHub Pages compatible.
 *
 * Evidence policy:
 * - Every answer cites only approved sourceIds from SOURCES.
 * - Claims lacking cross-verified evidence (flagged in Mission 07A) are kept in
 *   UNRESOLVED_EVIDENCE rather than migrated as verified facts, pending Mission 07B.3.
 * - Answers preserve the distinction between implemented capabilities, verified
 *   results, work in progress, and future product vision.
 */
(function (root) {
  'use strict';

  var SOURCES = {
    'about-section': {
      id: 'about-section',
      label: 'A little about me',
      target: '#about',
      kind: 'section',
      scope: 'alaa'
    },
    'projects-section': {
      id: 'projects-section',
      label: 'Selected work',
      target: '#projects',
      kind: 'section',
      scope: 'portfolio'
    },
    'quizey-section': {
      id: 'quizey-section',
      label: 'Quizey',
      target: '#quizey-project',
      kind: 'section',
      scope: 'quizey'
    },
    'quizey-dialog': {
      id: 'quizey-dialog',
      label: 'Read case study',
      target: 'dialog:quizey',
      kind: 'dialog',
      scope: 'quizey'
    },
    'quizey-dialog-named': {
      id: 'quizey-dialog-named',
      label: 'Quizey',
      target: 'dialog:quizey',
      kind: 'dialog',
      scope: 'quizey'
    },
    'clinical-section': {
      id: 'clinical-section',
      label: 'Clinical Guidance Q&A',
      target: '#clinical-project',
      kind: 'section',
      scope: 'clinical-guidance'
    },
    'clinical-dialog': {
      id: 'clinical-dialog',
      label: 'Read case study',
      target: 'dialog:clinical',
      kind: 'dialog',
      scope: 'clinical-guidance'
    },
    'clinical-dialog-named': {
      id: 'clinical-dialog-named',
      label: 'Clinical Guidance Q&A',
      target: 'dialog:clinical',
      kind: 'dialog',
      scope: 'clinical-guidance'
    },
    'resume-section': {
      id: 'resume-section',
      label: 'Resume Assistant',
      target: '#resume-project',
      kind: 'section',
      scope: 'resume-assistant'
    },
    'resume-dialog': {
      id: 'resume-dialog',
      label: 'Read case study',
      target: 'dialog:resume-case',
      kind: 'dialog',
      scope: 'resume-assistant'
    },
    'journey-section': {
      id: 'journey-section',
      label: 'My journey',
      target: '#journey',
      kind: 'section',
      scope: 'alaa'
    },
    'journal-section': {
      id: 'journal-section',
      label: 'Engineering notes',
      target: '#journal',
      kind: 'section',
      scope: 'portfolio'
    },
    'journal-page': {
      id: 'journal-page',
      label: 'Engineering log',
      target: 'journal.html',
      kind: 'page',
      scope: 'portfolio'
    },
    'contact-section': {
      id: 'contact-section',
      label: 'Let\'s talk',
      target: '#contact',
      kind: 'section',
      scope: 'alaa'
    },
    'official-resume-dialog': {
      id: 'official-resume-dialog',
      label: 'Résumé',
      target: 'dialog:resume-dialog',
      kind: 'dialog',
      scope: 'alaa'
    }
  };

  /*
   * Unresolved evidence flagged in Mission 07A and carried forward to Mission 07B.3.
   * These topics are intentionally excluded from verified answers and fail closed.
   */
  var UNRESOLVED_EVIDENCE = {
    'clinical-guidance.deployment': {
      subjectId: 'clinical-guidance',
      topicId: 'deployment',
      reason: 'FastAPI and Docker Compose deployment claims require repository verification in Mission 07B.3 before publication as established facts.',
      deferredTo: 'Mission 07B.3'
    },
    'quizey.deployment': {
      subjectId: 'quizey',
      topicId: 'deployment',
      reason: 'No verified hosting or container deployment details are documented for Quizey.',
      deferredTo: 'Mission 07B.3'
    },
    'resume-assistant.deployment': {
      subjectId: 'resume-assistant',
      topicId: 'deployment',
      reason: 'Resume Assistant runs locally as a private workflow; no external deployment is verified.',
      deferredTo: 'Mission 07B.3'
    },
    'abu-prompt.deployment': {
      subjectId: 'abu-prompt',
      topicId: 'deployment',
      reason: 'No verified production hosting details are documented for PersonalBrandingAgent.',
      deferredTo: 'Mission 07B.3'
    },
    'resume-assistant.showcase-and-skill-wording': {
      subjectId: 'resume-assistant',
      topicId: 'overview',
      reason: 'Full content refresh reconciling legacy showcase wording with the reusable skill transition is reserved for Mission 07B.3.',
      deferredTo: 'Mission 07B.3'
    }
  };

  /*
   * Topics that signal an unsupported or unresolved question when paired with a subject
   * (or asked globally without verified coverage).
   */
  var UNSUPPORTED_TOPIC_ALIASES = {
    deployment: [
      'deployment', 'deployments', 'deploy', 'deployed', 'docker', 'docker compose',
      'container', 'containers', 'containerized', 'containerised', 'containerization',
      'containerisation', 'kubernetes', 'devops', 'hosting', 'hosted', 'cloud',
      'aws', 'ec2', 'production url', 'live url', 'server'
    ],
    commercial: [
      'pricing', 'price', 'cost', 'subscription', 'plan', 'sla', 'uptime',
      'revenue', 'customers', 'paying users', 'license', 'salary', 'rate', 'hourly rate'
    ],
    'rag-metrics': [
      'precision', 'precision 1', 'mrr', 'mean reciprocal rank', 'holdout',
      'ng217', 'nice', 'bm25', 'rrf', 'reciprocal rank fusion', 'cross encoder',
      'rerank', 'reranking', 'rag', 'guideline', 'clinical validation'
    ],
    'vector-store': [
      'chroma', 'chromadb', 'vector', 'vector store', 'vector database',
      'embedding', 'embeddings', 'minilm', 'sqlite', 'wal', 'scheduler', 'cron'
    ],
    'assessment-backend': [
      'idempotency', 'idempotent', 'revocation', 'redis', 'fail closed',
      'copy on write', 'exam', 'exams', 'grading', 'rbac', 'student attempts'
    ]
  };

  var SUBJECTS = [
    {
      id: 'quizey',
      name: 'Quizey',
      kind: 'project',
      aliases: [
        'quizey', 'quizey platform', 'assessment backend', 'assessment api'
      ],
      defaultTopic: 'overview',
      allowedSourceScopes: ['quizey', 'portfolio'],
      unsupportedTopics: {
        deployment: {
          label: 'deployment',
          unresolvedFlag: 'quizey.deployment',
          detail: 'My verified Quizey facts cover its Python assessment API, copy-on-write exam revisions, ' +
            'idempotent grading, Redis fail-closed revocation, and automated test coverage.'
        },
        commercial: {
          label: 'pricing or commercial',
          unresolvedFlag: null,
          detail: 'My verified Quizey facts cover its implemented assessment backend architecture and automated tests.'
        },
        'rag-metrics': {
          label: 'retrieval benchmark or RAG',
          unresolvedFlag: null,
          detail: 'Quizey is an assessment backend in development; retrieval metrics belong to Clinical Guidance Q&A, ' +
            'and educational AI features in Quizey are planned rather than shipped.'
        },
        'vector-store': {
          label: 'vector-store or embedding',
          unresolvedFlag: null,
          detail: 'Quizey is a Python assessment API backed by relational transactions and Redis revocation checks; ' +
            'I do not have verified vector-store details for it.'
        }
      },
      followUps: [
        'What makes Quizey concurrency-safe?',
        'How does Quizey handle retries?'
      ],
      topics: [
        {
          id: 'overview',
          aliases: [
            'what is', 'what does', 'tell me about', 'about', 'overview', 'summary', 'explain', 'purpose', 'vision', 'feature', 'features'
          ],
          status: 'implemented-with-planned-vision',
          text: 'Quizey is a Python REST API for question banks, assessment publishing, immutable exam attempts, ' +
            'grading, and results — backed by 1,100+ automated tests. Published assessments use copy-on-write ' +
            'revisions so a student already taking an exam keeps the original paper. Database-backed idempotency ' +
            'keys, atomic transactions, and frozen attempt papers protect retries from grading twice, and ' +
            'Redis-backed JWT revocation fails closed during cache outages. Independent learning and AI-powered ' +
            'feedback are planned experiences, not shipped features.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How does Quizey handle Redis outages?']
        },
        {
          id: 'concurrency',
          aliases: [
            'concurrency', 'concurrent', 'concurrency safe', 'retry', 'retries', 'retried',
            'idempotency', 'idempotent', 'double', 'twice', 'race', 'race condition',
            'timeout', 'timeouts', 'submission', 'submissions', 'submit', 'atomic',
            'transaction', 'transactions', 'grading', 'lock', 'locks', 'duplicate submission'
          ],
          status: 'implemented-and-verified',
          text: 'Quizey protects exam submissions at the database layer using database-backed idempotency keys, ' +
            'atomic transactions, and frozen attempt papers. If a request times out and retries across workers, ' +
            'Quizey either reports in-progress conflict or returns the saved grading result so an exam is never ' +
            'graded twice. This behavior is verified across its 1,100+ automated test suite.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'journal-section'],
          followUps: ['How does Quizey revise published exams?', 'How does Quizey handle Redis outages?']
        },
        {
          id: 'revisions',
          aliases: [
            'revision', 'revisions', 'revise', 'versioning', 'copy on write', 'cow',
            'draft', 'drafts', 'publish', 'published', 'frozen', 'immutable',
            'snapshot', 'snapshots', 'attempt', 'attempts', 'paper', 'edit live exam'
          ],
          status: 'implemented-and-verified',
          text: 'Published exams in Quizey use copy-on-write revisions with a separate publish step. Editing a ' +
            'live exam creates a draft without mutating active student attempts: in-progress students keep their ' +
            'original questions and order, while new attempts pick up the newly published revision.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How does Quizey handle Redis outages?']
        },
        {
          id: 'security',
          aliases: [
            'redis', 'revocation', 'revoke', 'revoked', 'fail closed', 'outage', 'outages',
            'jwt', 'token', 'tokens', 'session', 'sessions', 'auth', 'authentication',
            'rbac', 'authorization', 'security'
          ],
          status: 'implemented-and-verified',
          text: 'Quizey uses Redis-backed JWT revocation with expiration-aware TTLs and chooses to fail closed ' +
            'during a Redis outage. If revocation status cannot be checked, Quizey returns a temporary service ' +
            'error rather than risking honoring a revoked token, and an automated outage test covers this path.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How does Quizey revise published exams?']
        },
        {
          id: 'testing',
          aliases: [
            'test', 'tests', 'testing', 'automated tests', 'pytest', 'migration', 'migrations',
            'verified', 'verification', 'coverage', 'metrics', 'results'
          ],
          status: 'verified-historical',
          text: 'Quizey\'s automated test suite verifies revision isolation, duplicate-submission idempotency, ' +
            'RBAC/authentication, and Redis outage paths. A historical Stage 2.5 run recorded 1,116 passing tests, ' +
            'including 19 database migration tests.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How does Quizey revise published exams?']
        }
      ]
    },
    {
      id: 'clinical-guidance',
      name: 'Clinical Guidance Q&A',
      kind: 'project',
      aliases: [
        'clinical guidance q a', 'clinical guidance qa', 'clinical guidance',
        'clinical q a', 'clinical qa', 'clinical rag', 'grounded clinical rag',
        'nice ng217', 'ng217', 'nice guideline', 'clinical guideline', 'medical guideline'
      ],
      defaultTopic: 'overview',
      allowedSourceScopes: ['clinical-guidance', 'portfolio'],
      unsupportedTopics: {
        deployment: {
          label: 'deployment or Docker Compose',
          unresolvedFlag: 'clinical-guidance.deployment',
          detail: 'Deployment and containerization details for Clinical Guidance Q&A are currently flagged as ' +
            'unresolved evidence pending verification. My verified facts cover its hybrid retrieval pipeline, ' +
            'deterministic citation checks, and retrieval benchmarks over NICE NG217.'
        },
        commercial: {
          label: 'pricing or clinical deployment',
          unresolvedFlag: null,
          detail: 'Clinical Guidance Q&A is a research and engineering prototype with no clinical validation.'
        },
        'assessment-backend': {
          label: 'exam-grading or session-revocation',
          unresolvedFlag: null,
          detail: 'Those backend patterns belong to Quizey. My verified Clinical Guidance Q&A facts cover hybrid ' +
            'retrieval, citation checks, and retrieval evaluation over NICE NG217.'
        }
      },
      followUps: [
        'How is Clinical Guidance Q&A evaluated?',
        'How does Clinical Guidance Q&A retrieve evidence?'
      ],
      topics: [
        {
          id: 'overview',
          aliases: [
            'what is', 'what does', 'tell me about', 'about', 'overview', 'summary', 'explain', 'work', 'prototype', 'vision'
          ],
          status: 'prototype-with-verified-retrieval',
          text: 'Clinical Guidance Q&A is a research and engineering prototype over the NICE NG217 clinical ' +
            'guideline. Hybrid dense and BM25 retrieval finds candidate evidence and a cross-encoder reranks it; ' +
            'generated claims link to source chunks and page metadata, and deterministic checks validate citations. ' +
            'The benchmark improves from 35% to 85% Precision@1 with 87.9% MRR, and the independent holdout reports ' +
            '81.5% Precision@1. These are retrieval metrics, not clinical outcome or answer-accuracy measures.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'journal-section'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A check citations?']
        },
        {
          id: 'retrieval',
          aliases: [
            'retrieval', 'retrieve', 'hybrid', 'bm25', 'dense', 'semantic', 'rrf',
            'reciprocal rank fusion', 'cross encoder', 'rerank', 'reranking',
            'architecture', 'pipeline', 'search', 'passages', 'evidence'
          ],
          status: 'implemented-prototype',
          text: 'Clinical Guidance Q&A uses hybrid retrieval over the NICE NG217 guideline, fusing dense semantic ' +
            'search with BM25 lexical search via Reciprocal Rank Fusion and re-ranking candidates with a ' +
            'cross-encoder so relevant passages rise to the top before drafting.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'journal-section'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A check citations?']
        },
        {
          id: 'evaluation',
          aliases: [
            'evaluate', 'evaluated', 'evaluation', 'metric', 'metrics', 'benchmark', 'benchmarks',
            'precision', 'precision 1', 'mrr', 'mean reciprocal rank', 'holdout',
            'accuracy', 'results', 'measured', 'validation', 'clinical validation'
          ],
          status: 'verified-retrieval-metrics',
          text: 'Clinical Guidance Q&A is a research and engineering prototype over NICE NG217 evaluated on ' +
            'retrieval relevance: the 20-question benchmark improved from 35% to 85% Precision@1 with 87.9% MRR, ' +
            'and the independent 27-question holdout reached 81.5% Precision@1 using model-judged relevance labels. ' +
            'This prototype has no clinical validation, and answer accuracy requires separate evaluation.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'journal-section'],
          followUps: ['How does Clinical Guidance Q&A retrieve evidence?', 'How does Clinical Guidance Q&A check citations?']
        },
        {
          id: 'citations',
          aliases: [
            'citation', 'citations', 'cite', 'cited', 'grounding', 'grounded',
            'trace', 'traceability', 'source', 'sources', 'claim', 'claims',
            'hallucination', 'verify', 'verification', 'page metadata'
          ],
          status: 'implemented-prototype',
          text: 'In Clinical Guidance Q&A, generated claims link back to retrieved NICE NG217 source chunks and ' +
            'page metadata. Deterministic code checks validate quoted text and page numbers against retrieved ' +
            'passages, while verifying whether a passage fully supports a claim remains a separate evaluation step.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'journal-section'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A retrieve evidence?']
        }
      ]
    },
    {
      id: 'resume-assistant',
      name: 'Resume Assistant',
      kind: 'project',
      aliases: [
        'resume assistant', 'resume tailoring', 'tailoring a resume', 'resume tool',
        'resume workflow', 'cv assistant'
      ],
      defaultTopic: 'overview',
      allowedSourceScopes: ['resume-assistant', 'portfolio'],
      unsupportedTopics: {
        deployment: {
          label: 'deployment',
          unresolvedFlag: 'resume-assistant.deployment',
          detail: 'Its core implementation runs locally as a private Python workflow; I can answer about its ' +
            'evidence grounding, local screening, and PDF validation checks.'
        },
        commercial: {
          label: 'pricing or commercial',
          unresolvedFlag: null,
          detail: 'Resume Assistant runs locally as a private workflow and is not a commercial SaaS product.'
        },
        'rag-metrics': {
          label: 'Precision@1 or retrieval benchmark',
          unresolvedFlag: null,
          detail: 'Those retrieval metrics belong to Clinical Guidance Q&A. Resume Assistant is verified with ' +
            'private automated tests using synthetic résumés and job descriptions.'
        },
        'assessment-backend': {
          label: 'exam-grading or Redis revocation',
          unresolvedFlag: null,
          detail: 'Those backend patterns belong to Quizey. Resume Assistant focuses on evidence-grounded résumé ' +
            'tailoring and local document validation.'
        }
      },
      followUps: [
        'How does Resume Assistant work?',
        'How does Resume Assistant handle privacy and PDF checks?'
      ],
      topics: [
        {
          id: 'overview',
          aliases: [
            'what is', 'what does', 'tell me about', 'how does', 'about', 'overview', 'summary', 'work', 'explain', 'vision', 'skill', 'llm'
          ],
          status: 'private-local-in-transition',
          text: 'Resume Assistant focuses on evidence-grounded, job-specific résumé preparation: it selects relevant ' +
            'experience for a job, checks factual support against the source profile, and uses local document ' +
            'rendering and PDF validation gates to preserve content and layout. The core implementation runs ' +
            'locally and remains private while transitioning toward a reusable skill workflow (cross-model ' +
            'compatibility is still in progress).',
          sourceIds: ['resume-section', 'resume-dialog'],
          followUps: ['How does Resume Assistant verify claims?', 'How does Resume Assistant handle privacy and PDF checks?']
        },
        {
          id: 'grounding',
          aliases: [
            'grounding', 'grounded', 'factual grounding', 'evidence', 'evidence checks',
            'claims', 'claim', 'hallucination', 'verify', 'verification', 'master resume',
            'figures', 'synthetic', 'tests', 'testing'
          ],
          status: 'implemented-private',
          text: 'Resume Assistant selects matching experience from a master résumé before drafting so generated ' +
            'claims must cite selected evidence IDs. Deterministic checks flag unsupported figures, and private ' +
            'automated tests with synthetic résumés and job descriptions verify grounding checks while keeping ' +
            'final interpretation open to human review.',
          sourceIds: ['resume-section', 'resume-dialog'],
          followUps: ['How does Resume Assistant handle privacy and PDF checks?', 'How does Resume Assistant work?']
        },
        {
          id: 'privacy-and-pdf',
          aliases: [
            'privacy', 'private', 'local', 'pdf', 'pdfs', 'pdf checks', 'pdf validation',
            'docx', 'export', 'rendering', 'one page', 'layout', 'contact details',
            'exposure', 'model see', 'context', 'shortlist', 'screen'
          ],
          status: 'implemented-private',
          text: 'Resume Assistant shortlists and screens career records locally so contact details and unselected ' +
            'roles stay out of drafting prompts, sending only selected excerpts under temporary IDs. It renders ' +
            'DOCX and PDF locally and validates PDF page count against the one-page layout constraint.',
          sourceIds: ['resume-section', 'resume-dialog', 'journal-section'],
          followUps: ['How does Resume Assistant verify claims?', 'How does Resume Assistant work?']
        }
      ]
    },
    {
      id: 'abu-prompt',
      name: 'Abu Prompt',
      kind: 'system',
      aliases: [
        'abu prompt', 'abu', 'personalbrandingagent', 'branding agent',
        'your architecture', 'your own architecture', 'your codebase', 'your own codebase',
        'your source code', 'your technical design', 'your tech stack', 'your rag',
        'your retrieval', 'your sqlite', 'your chroma', 'are you architected',
        'how are you built', 'how were you built', 'what powers you',
        'who are you', 'what are you', 'your name', 'yourself',
        'portfolio assistant', 'this assistant', 'this chat', 'browser companion'
      ],
      defaultTopic: 'identity',
      allowedSourceScopes: ['portfolio'],
      unsupportedTopics: {
        deployment: {
          label: 'deployment',
          unresolvedFlag: 'abu-prompt.deployment',
          detail: 'I can explain how this local browser companion works or how the scheduled PersonalBrandingAgent ' +
            'system is architected.'
        },
        commercial: {
          label: 'pricing or commercial',
          unresolvedFlag: null,
          detail: 'Abu Prompt is a personal portfolio companion backed by deterministic local JavaScript.'
        }
      },
      followUps: [
        'How are you (Abu Prompt) architected?',
        'How does this chat work?'
      ],
      topics: [
        {
          id: 'identity',
          aliases: [
            'who are you', 'what are you', 'what is abu prompt', 'who is abu prompt',
            'tell me about abu prompt', 'your name', 'yourself', 'identity'
          ],
          status: 'implemented',
          text: 'I\'m Abu Prompt — born as Alaa\'s autonomous branding agent (PersonalBrandingAgent), now the ' +
            'grounded knowledge companion for this portfolio. This browser companion is a deterministic JavaScript ' +
            'router; I answer only from verified portfolio and repository facts and refuse outside that scope.',
          sourceIds: ['projects-section', 'journal-section'],
          followUps: ['How are you (Abu Prompt) architected?', 'How does this chat work?']
        },
        {
          id: 'architecture',
          aliases: [
            'architecture', 'architected', 'built', 'codebase', 'source code', 'technical design',
            'tech stack', 'rag pipeline', 'rag', 'under the hood', 'internals',
            'chroma', 'sqlite', 'wal', 'retrieval', 'bm25', 'rrf', 'embedding', 'embeddings',
            'migration', 'migrations', 'state', 'workflow', 'powers', 'personalbrandingagent', 'evidence budget'
          ],
          status: 'implemented-and-documented',
          text: 'This portfolio companion is a dependency-free JavaScript intent router over verified answer templates. ' +
            'The original PersonalBrandingAgent behind Abu Prompt is a scheduled Python system: its curated core is ' +
            'version-controlled Markdown, with configurable chunking defaults of 1,000 characters and 200 overlap, ' +
            'local all-MiniLM-L6-v2 embeddings, and persistent Chroma storage. Generic retrieval fuses dense and BM25 ' +
            'ranks with Reciprocal Rank Fusion (k=60); scheduled branding instead builds a category-stratified ' +
            '12-document evidence budget plus guidance. Operational state uses SQLite/WAL, forward-only migrations, ' +
            'and database constraints around workflow, intent, and publication state.',
          sourceIds: ['journal-section', 'journal-page'],
          followUps: ['How does this chat work?', 'How are duplicate scheduled posts prevented?']
        },
        {
          id: 'companion-runtime',
          aliases: [
            'portfolio assistant', 'this assistant', 'this chat', 'browser companion',
            'in page companion', 'this companion', 'live rag', 'client side', 'javascript',
            'route', 'routes', 'routing', 'runtime', 'how does this chat work', 'how does this assistant work',
            'use rag', 'using rag'
          ],
          status: 'implemented',
          text: 'This in-page companion is intentionally local and deterministic: dependency-free JavaScript ' +
            'normalizes each question, resolves subject and topic scope over an authored knowledge catalog, and ' +
            'selects a verified answer template. It does not call Chroma, SQLite, Gemini, or any remote model in ' +
            'the browser. Those systems belong to the original scheduled PersonalBrandingAgent represented by Abu Prompt.',
          sourceIds: ['journal-section'],
          followUps: ['How are you (Abu Prompt) architected?', 'What are the pre-publish guardrails for provenance?']
        },
        {
          id: 'duplicates',
          aliases: [
            'duplicate', 'duplicates', 'repost', 'overuse', 'publish', 'publishing',
            'scheduled', 'scheduler', 'autonomous', 'cron', 'sha 256', '14 day',
            'cosine', 'near duplicate', 'overlapping', 'scheduled posts'
          ],
          status: 'implemented-with-inactive-module',
          text: 'In PersonalBrandingAgent, the active default workflow checks exact SHA-256 duplicates and 14-day ' +
            'topic, project, and evidence overuse. A cosine near-duplicate detector (threshold >= 0.90 over up to ' +
            '50 records from the same 14-day window) exists in the codebase, but is inactive until an embedder is ' +
            'wired into production. SQLite enforces one non-failed intent per content hash and one publication per ' +
            'intent, while a per-workflow lock prevents overlapping runs from colliding.',
          sourceIds: ['journal-section', 'journal-page'],
          followUps: ['What are the pre-publish guardrails for provenance?', 'How are you (Abu Prompt) architected?']
        },
        {
          id: 'guardrails',
          aliases: [
            'ungrounded', 'guardrail', 'guardrails', 'pre publish', 'deterministic',
            'provenance', 'gates', 'guidance as evidence', 'never infer', 'advisory judge'
          ],
          status: 'implemented',
          text: 'Nothing ships until deterministic gates pass: citation exists, cited evidence available, evidence ' +
            'state strong enough, references validated — plus GUIDANCE_AS_EVIDENCE (positioning docs are guidance, ' +
            'not evidence) and the corpus\'s never-infer rules. Wording findings can revise; evidence and provenance ' +
            'failures reject. An advisory judge can request revision but cannot turn a deterministic failure into a ' +
            'pass.',
          sourceIds: ['journal-section', 'journal-page'],
          followUps: ['How are duplicate scheduled posts prevented?', 'How are you (Abu Prompt) architected?']
        }
      ]
    },
    {
      id: 'alaa',
      name: 'Alaa Badawii',
      kind: 'person',
      aliases: [
        'alaa badawii', 'alaa', 'badawii', 'about alaa', 'who is alaa'
      ],
      defaultTopic: 'about',
      allowedSourceScopes: ['alaa', 'portfolio'],
      unsupportedTopics: {
        commercial: {
          label: 'salary or commercial rate',
          unresolvedFlag: null,
          detail: 'Use the Contact section to reach Alaa directly about roles or collaboration.'
        }
      },
      followUps: [
        'What technologies does Alaa use?',
        'Tell me about Alaa\'s journey'
      ],
      topics: [
        {
          id: 'about',
          aliases: [
            'about', 'who is', 'bio', 'values', 'principles', 'hobbies', 'egypt',
            'outside work', 'away from work', 'gym', 'anime', 'playstation'
          ],
          status: 'verified',
          text: 'Alaa Badawii is a software and AI engineer from Egypt focused on solving real problems and building ' +
            'reliable systems that last and earn trust. His guiding principles: build things that last and earn ' +
            'people\'s trust, be realistic about what we can deliver, and deliver on time without cutting corners. ' +
            'Away from work, he enjoys the gym, cooking, football, anime, and PlayStation.',
          sourceIds: ['about-section', 'journey-section'],
          followUps: ['What technologies does Alaa use?', 'Tell me about Alaa\'s journey']
        },
        {
          id: 'skills',
          aliases: [
            'skills', 'skill', 'stack', 'tech stack', 'technologies', 'technology',
            'does alaa know', 'alaa use', 'python', 'fastapi', 'flask', 'sqlalchemy',
            'sqlmodel', 'pydantic', 'mysql', 'postgresql', 'mongodb', 'pytest',
            'linux', 'git', 'github', 'langchain'
          ],
          status: 'verified',
          text: 'Alaa\'s work spans Python backend engineering (REST APIs, FastAPI, Flask, SQLAlchemy, relational ' +
            'databases, Redis, atomic transactions, idempotency, automated testing with pytest) and applied AI ' +
            'engineering (hybrid dense + BM25 retrieval, Reciprocal Rank Fusion, cross-encoder reranking, ' +
            'deterministic citation and factual-grounding checks, and stateful agent workflows).',
          sourceIds: ['projects-section', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How is Clinical Guidance Q&A evaluated?']
        },
        {
          id: 'journey',
          aliases: [
            'experience', 'journey', 'timeline', 'career', 'alx', 'alx africa',
            'military', 'military service', 'worked', 'work history', 'background'
          ],
          status: 'verified',
          text: 'Journey: 2023–2024 ALX Africa (Software Engineering, backend specialization); 2024–2026 Military ' +
            'service completed; 2026–Present independent software and AI engineering projects, including Quizey, ' +
            'Clinical Guidance Q&A over NICE NG217, and Resume Assistant.',
          sourceIds: ['journey-section', 'projects-section'],
          followUps: ['What is Alaa\'s education?', 'What technologies does Alaa use?']
        },
        {
          id: 'education',
          aliases: [
            'education', 'academic', 'academic background', 'degree', 'bachelor', 'bachelors',
            'b s', 'bs', 'management information systems', 'mis', 'modern academy',
            'university', 'college', 'study', 'studied', 'certificate', 'certificates',
            'certification', 'certifications', 'credential', 'credentials', 'course',
            'courses', 'training', 'bootcamp'
          ],
          status: 'verified',
          text: 'Alaa holds a B.S. in Management Information Systems from Modern Academy and completed ALX Africa\'s ' +
            'Software Engineering program with a backend specialization (2023–2024).',
          sourceIds: ['journey-section', 'journal-page'],
          followUps: ['Tell me about Alaa\'s journey', 'What technologies does Alaa use?']
        },
        {
          id: 'contact',
          aliases: [
            'contact', 'hiring', 'hire', 'email', 'reach', 'reach out', 'linkedin', 'talk', 'get in touch'
          ],
          status: 'verified',
          text: 'You can reach Alaa at alaabadawii404@gmail.com, on GitHub (github.com/AlaaBadawii), or on ' +
            'LinkedIn (linkedin.com/in/alaabadawii).',
          sourceIds: ['contact-section'],
          followUps: ['What technologies does Alaa use?', 'What projects has Alaa built?']
        }
      ]
    },
    {
      id: 'portfolio',
      name: 'Selected Work & Evaluation',
      kind: 'portfolio',
      aliases: [
        'selected work', 'portfolio', 'projects', 'flagship', 'flagships', 'case studies'
      ],
      defaultTopic: 'projects',
      allowedSourceScopes: ['portfolio', 'quizey', 'clinical-guidance', 'resume-assistant'],
      unsupportedTopics: {},
      followUps: [
        'What makes Quizey concurrency-safe?',
        'How is Clinical Guidance Q&A evaluated?',
        'How does Resume Assistant work?'
      ],
      topics: [
        {
          id: 'projects',
          aliases: [
            'projects', 'selected work', 'flagship', 'flagships', 'portfolio',
            'case studies', 'what has alaa built', 'overview'
          ],
          status: 'verified',
          text: 'Selected work features three projects: (1) Quizey — Python assessment API with copy-on-write ' +
            'revisions, idempotent grading, and 1,100+ automated tests; (2) Clinical Guidance Q&A — hybrid dense + ' +
            'BM25 retrieval over NICE NG217 reaching 35% to 85% Precision@1 (81.5% independent holdout); and (3) ' +
            'Resume Assistant — evidence-grounded résumé preparation with factual checks and local PDF validation ' +
            'gates (private core, transitioning into a reusable skill). More experiments live on GitHub.',
          sourceIds: ['projects-section', 'quizey-dialog-named', 'clinical-dialog-named'],
          followUps: ['What makes Quizey concurrency-safe?', 'How is Clinical Guidance Q&A evaluated?']
        },
        {
          id: 'evaluation',
          aliases: [
            'evaluation', 'evaluate', 'metrics', 'harness', 'measured',
            'benchmark', 'benchmarks', 'evaluation benchmark', 'judge', 'measuring stick'
          ],
          status: 'verified-retrieval-metrics',
          text: 'Evaluation measures retrieval changes against fixed benchmarks rather than spot checks. For Clinical ' +
            'Guidance Q&A over NICE NG217, the benchmark improves from 35% to 85% Precision@1 with 87.9% MRR, and ' +
            'the independent holdout reports 81.5% Precision@1 — explicitly tracked as retrieval metrics alongside ' +
            'deterministic citation checks, not clinical outcome or answer-accuracy claims.',
          sourceIds: ['clinical-dialog-named', 'journal-section', 'journal-page'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A retrieve evidence?']
        },
        {
          id: 'greeting',
          aliases: [
            'hello', 'hi', 'hey', 'greetings', 'salam', 'thank you', 'thanks'
          ],
          status: 'verified',
          text: 'Welcome! Ask me about Quizey, Clinical Guidance Q&A, Resume Assistant, Alaa\'s journey, or how ' +
            'Abu Prompt is architected — every answer stays within verified portfolio facts.',
          sourceIds: ['projects-section', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How is Clinical Guidance Q&A evaluated?']
        }
      ]
    }
  ];

  /*
   * Unscoped topic hints allow specific questions without an explicit subject name
   * (e.g., "How are duplicate scheduled posts prevented?" or "What technologies does Alaa use?")
   * to resolve deterministically, while broad ambiguous keywords trigger clarification.
   */
  var BROAD_AMBIGUOUS_TERMS = {
    architecture: ['abu-prompt', 'quizey', 'clinical-guidance'],
    testing: ['quizey', 'resume-assistant'],
    verification: ['clinical-guidance', 'resume-assistant', 'abu-prompt'],
    grounding: ['clinical-guidance', 'resume-assistant'],
    api: ['quizey', 'alaa']
  };

  var DEFAULT_FALLBACK = {
    text: 'Out of verified scope — deterministic guardrail active. My knowledge base covers only Alaa\'s ' +
      'verified portfolio and repository facts; I won\'t guess beyond them — that is the same fail-closed ' +
      'philosophy his systems ship with.',
    suggests: [
      'How are you (Abu Prompt) architected?',
      'How is Clinical Guidance Q&A evaluated?',
      'What makes Quizey concurrency-safe?'
    ]
  };

  var CATALOG = {
    version: '07B.2',
    SOURCES: SOURCES,
    UNRESOLVED_EVIDENCE: UNRESOLVED_EVIDENCE,
    UNSUPPORTED_TOPIC_ALIASES: UNSUPPORTED_TOPIC_ALIASES,
    BROAD_AMBIGUOUS_TERMS: BROAD_AMBIGUOUS_TERMS,
    SUBJECTS: SUBJECTS,
    DEFAULT_FALLBACK: DEFAULT_FALLBACK
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CATALOG;
  } else {
    root.__abuCatalog = CATALOG;
  }
})(typeof window !== 'undefined' ? window : globalThis);
