/*
 * Abu Prompt — Structured Knowledge Catalog (Mission 07B.3)
 * Pure authored knowledge data separated from routing and UI logic.
 * Browser-local, deterministic, zero dependencies, GitHub Pages compatible.
 *
 * Evidence policy:
 * - Every technical claim is cross-verified against primary portfolio sources,
 *   the official locally hosted resume PDF, and public project repositories.
 * - Every answer cites only approved, specific sourceIds within its allowed scopes.
 * - Implemented capabilities, verified historical results, work in progress, and
 *   planned product vision are explicitly distinguished.
 * - Topics lacking verified public evidence remain in UNRESOLVED_EVIDENCE and
 *   fail closed rather than speculating.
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
    'note-submission-dialog': {
      id: 'note-submission-dialog',
      label: 'Note: The submission that arrived twice',
      target: 'dialog:note-submission',
      kind: 'dialog',
      scope: 'quizey'
    },
    'note-failclosed-dialog': {
      id: 'note-failclosed-dialog',
      label: 'Note: Choosing to fail closed',
      target: 'dialog:note-failclosed',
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
    'resume-dialog-named': {
      id: 'resume-dialog-named',
      label: 'Resume Assistant',
      target: 'dialog:resume-case',
      kind: 'dialog',
      scope: 'resume-assistant'
    },
    'note-ai-context-dialog': {
      id: 'note-ai-context-dialog',
      label: 'Note: How much should the model see?',
      target: 'dialog:note-ai-context',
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
    },
    'quizey-repo': {
      id: 'quizey-repo',
      label: 'GitHub: quizey-platform',
      target: 'https://github.com/AlaaBadawii/quizey-platform',
      kind: 'external',
      scope: 'quizey'
    },
    'clinical-repo': {
      id: 'clinical-repo',
      label: 'GitHub: grounded-rag-ng217',
      target: 'https://github.com/AlaaBadawii/grounded-rag-ng217',
      kind: 'external',
      scope: 'clinical-guidance'
    },
    'personal-branding-repo': {
      id: 'personal-branding-repo',
      label: 'GitHub: PersonalBrandingAgent',
      target: 'https://github.com/AlaaBadawii/PersonalBrandingAgent',
      kind: 'external',
      scope: 'abu-prompt'
    },
    'ibm-capstone-repo': {
      id: 'ibm-capstone-repo',
      label: 'GitHub: IBM-RAG-Agentic-AI',
      target: 'https://github.com/AlaaBadawii/IBM-RAG-Agentic-AI/tree/main/RAG_and_Agentic_AI_Capstone_Project',
      kind: 'external',
      scope: 'alaa'
    }
  };

  /*
   * Topics lacking verified public evidence after the Mission 07B.3 source audit.
   * These remain fail-closed until verified supporting evidence is published.
   */
  var UNRESOLVED_EVIDENCE = {
    'clinical-guidance.deployment': {
      subjectId: 'clinical-guidance',
      topicId: 'deployment',
      reason: 'FastAPI endpoints and local Docker Compose execution are verified in AlaaBadawii/grounded-rag-ng217, but no live public URL, cloud hosting, or production clinical deployment is verified.',
      status: 'unresolved-production-hosting'
    },
    'quizey.deployment': {
      subjectId: 'quizey',
      topicId: 'deployment',
      reason: 'No verified cloud hosting, live URL, or container deployment is documented for Quizey.',
      status: 'unresolved'
    },
    'resume-assistant.deployment': {
      subjectId: 'resume-assistant',
      topicId: 'deployment',
      reason: 'Resume Assistant runs locally as a private Python workflow; no external deployment or hosted service is verified.',
      status: 'unresolved'
    },
    'abu-prompt.deployment': {
      subjectId: 'abu-prompt',
      topicId: 'deployment',
      reason: 'The browser companion is static JS on GitHub Pages; PersonalBrandingAgent is documented as a self-hosted cron checkout with no verified cloud hosting or public endpoint.',
      status: 'unresolved-cloud-hosting'
    }
  };

  /*
   * Unsupported or unresolved topic keywords paired with subjects (or unscoped).
   * Containerization is separated from cloud/production deployment because
   * Clinical Guidance Q&A has verified local Docker Compose setup while still
   * having no verified production/cloud deployment.
   */
  var UNSUPPORTED_TOPIC_ALIASES = {
    deployment: [
      'deployment', 'deployments', 'deploy', 'deployed', 'kubernetes', 'k8s',
      'hosting', 'hosted', 'cloud', 'aws', 'ec2', 'production url', 'live url',
      'live site', 'production server', 'server'
    ],
    containerization: [
      'docker', 'docker compose', 'container', 'containers',
      'containerized', 'containerised', 'containerization', 'containerisation'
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
        'quizey', 'quizey v2', 'quizey platform', 'assessment backend', 'assessment api'
      ],
      defaultTopic: 'overview',
      allowedSourceScopes: ['quizey', 'portfolio'],
      unsupportedTopics: {
        deployment: {
          label: 'deployment',
          unresolvedFlag: 'quizey.deployment',
          detail: 'My verified Quizey facts cover its Python/Flask assessment API, copy-on-write exam revisions, ' +
            'idempotent grading, Redis fail-closed revocation, and historical automated test runs.'
        },
        containerization: {
          label: 'Docker or container deployment',
          unresolvedFlag: 'quizey.deployment',
          detail: 'No container or hosting setup is verified for Quizey. My verified facts cover its Flask/SQLAlchemy/MySQL ' +
            'assessment backend, Redis revocation, and automated test suite.'
        },
        commercial: {
          label: 'pricing or commercial',
          unresolvedFlag: null,
          detail: 'Quizey is an assessment and training platform in development; my verified facts cover its backend architecture and roadmap.'
        },
        'rag-metrics': {
          label: 'retrieval benchmark or RAG',
          unresolvedFlag: null,
          detail: 'Retrieval benchmarks belong to Clinical Guidance Q&A. Quizey\'s implemented backend uses deterministic grading ' +
            'and teacher judgment; educational AI is planned and not yet shipped.'
        },
        'vector-store': {
          label: 'vector-store or embedding',
          unresolvedFlag: null,
          detail: 'Quizey is a relational Python/Flask assessment backend (MySQL, SQLAlchemy, Redis); ' +
            'I do not have verified vector-store details for it.'
        }
      },
      followUps: [
        'What makes Quizey concurrency-safe?',
        'How does Quizey revise published exams?',
        'What is implemented vs planned in Quizey?'
      ],
      topics: [
        {
          id: 'overview',
          aliases: [
            'what is', 'what does', 'tell me about', 'about', 'overview', 'summary', 'explain', 'purpose', 'vision', 'feature', 'features'
          ],
          status: 'implemented-with-planned-vision',
          text: 'Quizey is envisioned as an AI-first assessment and training platform for diagnosing skill gaps, ' +
            'guiding personalized learning, and measuring progress. Today, the implemented foundation is a ' +
            'concurrency-safe Python/Flask REST API (SQLAlchemy, MySQL, Redis) with copy-on-write exam revisions, ' +
            'database-backed submission idempotency, RBAC, and fail-closed token revocation. Web interfaces, ' +
            'independent learning workflows, and educational AI are planned next and are not yet shipped.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'quizey-repo'],
          followUps: [
            'What makes Quizey concurrency-safe?',
            'How does Quizey revise published exams?',
            'What is implemented vs planned in Quizey?'
          ]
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
          text: 'Quizey enforces single-grading guarantees at the database layer using database-backed idempotency ' +
            'and atomic transactions so correctness never depends on client behavior. Submission endpoints require ' +
            'an Idempotency-Key header reserved per user, key, and endpoint while answers are locked and graded ' +
            'atomically. If a request times out and retries on another worker, Quizey returns HTTP 409 while ' +
            'grading is still in flight or replays the saved status and body for 24 hours after completion, so an ' +
            'attempt is never graded twice.',
          sourceIds: ['quizey-dialog', 'note-submission-dialog', 'journal-page'],
          followUps: [
            'How does Quizey revise published exams?',
            'How does Quizey handle Redis outages?',
            'How many automated tests cover Quizey?'
          ]
        },
        {
          id: 'revisions',
          aliases: [
            'revision', 'revisions', 'revise', 'versioning', 'copy on write', 'cow',
            'draft', 'drafts', 'publish', 'published', 'frozen', 'immutable',
            'snapshot', 'snapshots', 'attempt', 'attempts', 'paper', 'edit live exam',
            'integrity', 'assessment integrity', 'state machine'
          ],
          status: 'implemented-and-verified',
          text: 'Quizey protects assessment integrity with copy-on-write exam versioning and frozen attempt snapshots. ' +
            'Editing a published assessment creates a separate draft revision rather than mutating the live exam. ' +
            'Students already taking the exam keep their original questions and order and are graded against that exact ' +
            'paper; once the draft is published, eligible new attempts receive the revised version while active attempts ' +
            'resume their frozen snapshot.',
          sourceIds: ['quizey-dialog', 'quizey-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How does Quizey handle Redis outages?']
        },
        {
          id: 'security',
          aliases: [
            'redis', 'revocation', 'revoke', 'revoked', 'fail closed', 'outage', 'outages',
            'jwt', 'token', 'tokens', 'session', 'sessions', 'auth', 'authentication',
            'rbac', 'authorization', 'security', 'audit', 'audit log'
          ],
          status: 'implemented-and-verified',
          text: 'Quizey secures endpoints with JWT authentication, database-backed RBAC (keeping the database as the ' +
            'source of truth for roles), audit logging, and Redis-backed token and session revocation using ' +
            'expiration-aware TTLs. When Redis is unreachable, Quizey chooses to fail closed by returning HTTP 503 ' +
            'rather than trusting an unchecked signature — trading short-term availability to guarantee that revoked ' +
            'sessions cannot slip through. An automated test verifies this outage path.',
          sourceIds: ['quizey-dialog', 'note-failclosed-dialog', 'journal-page'],
          followUps: ['What makes Quizey concurrency-safe?', 'How does Quizey revise published exams?']
        },
        {
          id: 'testing',
          aliases: [
            'test', 'tests', 'testing', 'automated tests', 'pytest', 'migration', 'migrations',
            'verified', 'verification', 'coverage', 'metrics', 'results'
          ],
          status: 'verified-historical',
          text: 'Quizey\'s automated test suite covers assessment delivery, copy-on-write revision isolation, ' +
            'duplicate-submission idempotency, RBAC/authentication, Redis outage handling, and database migrations. ' +
            'A historical Stage 2.5 run recorded 1,116 passing tests (including 19 database migration tests); a ' +
            'separate historical SQLite-backed run excluding migrations recorded 1,097 passing tests. Those figures ' +
            'describe the implemented backend suite rather than unshipped frontend or AI features.',
          sourceIds: ['quizey-dialog', 'journal-page', 'quizey-repo'],
          followUps: ['What is implemented vs planned in Quizey?', 'What makes Quizey concurrency-safe?']
        },
        {
          id: 'maturity',
          aliases: [
            'planned', 'roadmap', 'future', 'status', 'maturity', 'shipped', 'implemented',
            'what works today', 'frontend', 'web interface', 'web ui', 'ui',
            'ai features', 'ai powered', 'ai first', 'educational ai', 'learning cycle',
            'skill gaps', 'personalized learning', 'private', 'private repo', 'repository',
            'repo', 'open source', 'source code', 'codebase', 'github'
          ],
          status: 'implemented-with-planned-vision',
          text: 'Implemented today: the modular Python/Flask assessment backend (question banks, CSV import, exam ' +
            'publishing and copy-on-write revisions, timed/resumable attempts, idempotent submission, deterministic ' +
            'objective grading, manual rubric grading for essay/coding answers, RBAC, and fail-closed Redis revocation). ' +
            'Planned and not yet shipped: teacher and student web interfaces, background processing, independent ' +
            'learning workflows, and educational AI (grounded question generation, personalized feedback, and ' +
            'skill-gap diagnosis). The core repository is private, with a public overview repository on GitHub.',
          sourceIds: ['quizey-section', 'quizey-dialog', 'quizey-repo'],
          followUps: ['What makes Quizey concurrency-safe?', 'How many automated tests cover Quizey?']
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
          label: 'production or cloud deployment',
          unresolvedFlag: 'clinical-guidance.deployment',
          detail: 'No live public URL, cloud hosting, or clinical deployment is verified for Clinical Guidance Q&A. ' +
            'What is verified covers its local FastAPI REST endpoints, local Docker Compose demo stack, hybrid ' +
            'retrieval pipeline, and NICE NG217 evaluation results.'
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
            'retrieval, citation checks, FastAPI/local Docker setup, and retrieval evaluation over NICE NG217.'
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
            'what is', 'what does', 'tell me about', 'about', 'overview', 'summary', 'explain', 'work', 'prototype', 'vision', 'team lead', 'hackathon'
          ],
          status: 'prototype-with-verified-retrieval',
          text: 'Clinical Guidance Q&A is a research and engineering prototype (Alaa as Team Lead) built over the ' +
            '161-page NICE NG217 epilepsy guideline to produce clear, verifiable, cited answers. It pairs hybrid ' +
            'dense + BM25 retrieval and cross-encoder reranking with deterministic citation checks, reaching 85% ' +
            'Precision@1 on its 20-question benchmark (81.5% on a 27-question holdout) using LLM-judged labels. ' +
            'It has no clinical validation and is not proven for clinical use.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'clinical-repo'],
          followUps: [
            'How is Clinical Guidance Q&A evaluated?',
            'How does Clinical Guidance Q&A retrieve evidence?',
            'How does Clinical Guidance Q&A check citations?'
          ]
        },
        {
          id: 'retrieval',
          aliases: [
            'retrieval', 'retrieve', 'hybrid', 'bm25', 'dense', 'semantic', 'rrf',
            'reciprocal rank fusion', 'cross encoder', 'rerank', 'reranking',
            'architecture', 'pipeline', 'search', 'passages', 'evidence', 'chunking', 'chunks', 'embeddings'
          ],
          status: 'implemented-prototype',
          text: 'Clinical Guidance Q&A splits the 161-page NICE NG217 PDF into 800-character chunks (100-character ' +
            'overlap) embedded locally with all-MiniLM-L6-v2 in Chroma. For each query it pulls Dense Top-20 and ' +
            'BM25 Top-20 over the same 444 stored chunks and fuses the candidate union via Reciprocal Rank Fusion ' +
            '(k=60). A cross-encoder (cross-encoder/ms-marco-MiniLM-L-6-v2) then produces the final Top-10 ranking — ' +
            'chosen over RRF for final ordering because RRF capped single-retriever (BM25-only) chunks and buried ' +
            'exact-term matches dense search missed.',
          sourceIds: ['clinical-dialog', 'journal-page', 'clinical-repo'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A check citations?']
        },
        {
          id: 'evaluation',
          aliases: [
            'evaluate', 'evaluated', 'evaluation', 'metric', 'metrics', 'benchmark', 'benchmarks',
            'precision', 'precision 1', 'mrr', 'mean reciprocal rank', 'holdout',
            'accuracy', 'results', 'measured', 'validation', 'clinical validation',
            'limitations', 'limitation', 'generation', 'correctness', 'clinically validated',
            'clinical accuracy', 'clinical use', 'medical advice', 'safety', 'guardrails',
            'planned', 'future', 'roadmap', 'next', 'status', 'maturity'
          ],
          status: 'verified-retrieval-metrics',
          text: 'Clinical Guidance Q&A is a research and engineering prototype over NICE NG217 evaluated with an ' +
            'LLM-as-a-Judge (not clinical validation). On the 20-question benchmark, retrieval improved from 35% to ' +
            '85% Precision@1 with 87.9% MRR, 51.7% Precision@3, and 100% answerable candidate recall (19/19); on the ' +
            'independent 27-question holdout it reached 81.5% Precision@1, 87.0% MRR, and 100% answerable recall ' +
            '(25/25). In frozen Generation V2 testing (LLM-judged over 44 answerable questions + 3 negatives), 33/44 ' +
            '(75%) were judged correct, 44/44 grounded, 40/44 complete, and 3/3 negatives refused. Key limitations: ' +
            'small datasets with wide confidence intervals, ~5–7% judge-label variance, imperfect top-3/top-5 precision ' +
            'density, occasional multi-part omissions or neighbor-recommendation conflation, and zero clinician-reviewed ' +
            'validation — these are engineering metrics, never proof of clinical accuracy. Planned next steps include ' +
            'stronger claim-support verification, broader guideline coverage beyond NG217, and clinician-reviewed ' +
            'assessment before any clinical use could be considered.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'journal-section', 'clinical-repo'],
          followUps: [
            'How does Clinical Guidance Q&A retrieve evidence?',
            'How does Clinical Guidance Q&A check citations?',
            'Does Clinical Guidance Q&A use FastAPI and Docker?'
          ]
        },
        {
          id: 'citations',
          aliases: [
            'citation', 'citations', 'cite', 'cited', 'grounding', 'grounded',
            'trace', 'traceability', 'source', 'sources', 'claim', 'claims',
            'hallucination', 'verify', 'verification', 'page metadata', '130'
          ],
          status: 'implemented-prototype',
          text: 'In Clinical Guidance Q&A, each answer is split into sentence-level claims mapped back to retrieved ' +
            'NICE NG217 chunks, copying chunk ID, page metadata, and exact source text directly from the retrieved ' +
            'record rather than trusting model-generated markers. Deterministic code checks verified 100% claim ' +
            'coverage (88/88 answerable claims) and 100% citation traceability (130/130 citations across 47 questions ' +
            'pointing to genuinely retrieved chunks), failing closed with citations_valid=false on selection failure. ' +
            'Citation traceability is distinct from semantic support: in the separate LLM-judged audit, 109/121 judged ' +
            'citations (approximately 90.1%) were fully supported, 10 partially supported, and 2 unsupported — because ' +
            'a traceable passage does not always prove a specific claim.',
          sourceIds: ['clinical-dialog', 'journal-page', 'clinical-repo'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A retrieve evidence?']
        },
        {
          id: 'api-and-stack',
          aliases: [
            'fastapi', 'docker', 'docker compose', 'container', 'containers', 'containerized', 'containerised',
            'endpoint', 'endpoints', 'rest api', 'api', 'uvicorn', 'local stack', 'run locally', 'frontend', 'react', 'vite', 'gradio'
          ],
          status: 'implemented-local-prototype',
          text: 'Clinical Guidance Q&A implements a thin FastAPI REST backend (GET /health, POST /ask, Pydantic ' +
            'schemas, validation, citation-validity reporting, and MVP auth/conversation/document routes) kept ' +
            'separate from core RAG logic in src/. The repository also includes a Dockerfile and docker-compose.yml ' +
            'for running the prototype locally in one command (FastAPI backend on port 8000 and React/Vite UI on port ' +
            '5173, bind-mounting local data/ and .venv). That container setup is strictly a local demo stack — no ' +
            'cloud hosting, live public URL, or clinical deployment is verified.',
          sourceIds: ['clinical-section', 'clinical-dialog', 'clinical-repo'],
          followUps: [
            'How is Clinical Guidance Q&A evaluated?',
            'How does Clinical Guidance Q&A retrieve evidence?',
            'How does Clinical Guidance Q&A check citations?'
          ]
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
          detail: 'Its core implementation runs locally as a private Python workflow; no hosted service or cloud ' +
            'deployment is verified. I can answer about its role-fit workflow, evidence grounding, local privacy ' +
            'screening, PDF checks, and reusable skill transition.'
        },
        containerization: {
          label: 'Docker or container deployment',
          unresolvedFlag: 'resume-assistant.deployment',
          detail: 'Resume Assistant runs locally as a private Python workflow; no container deployment is verified.'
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
          detail: 'Those backend patterns belong to Quizey. Resume Assistant focuses on role-fit assessment, ' +
            'evidence-grounded résumé tailoring, and local document validation.'
        }
      },
      followUps: [
        'How does Resume Assistant verify claims?',
        'How is Resume Assistant evolving into a reusable skill?'
      ],
      topics: [
        {
          id: 'overview',
          aliases: [
            'what is', 'what does', 'tell me about', 'how does', 'about', 'overview', 'summary', 'work', 'explain', 'vision', 'role fit', 'tailor'
          ],
          status: 'private-local-in-transition',
          text: 'Resume Assistant assesses role fit and drafts tailored one-page résumés grounded strictly in a ' +
            'candidate\'s real experience. Today it runs locally as a private Python workflow that screens records ' +
            'locally, ties generated claims to selected evidence IDs, and validates local DOCX and PDF exports. ' +
            'It is transitioning into a reusable, model-agnostic skill backed by that deterministic Python core — ' +
            'cross-model compatibility is still in progress, and the core implementation remains private.',
          sourceIds: ['resume-section', 'resume-dialog'],
          followUps: [
            'How does Resume Assistant verify claims?',
            'How does Resume Assistant handle privacy and PDF checks?',
            'How is Resume Assistant evolving into a reusable skill?'
          ]
        },
        {
          id: 'grounding',
          aliases: [
            'grounding', 'grounded', 'factual grounding', 'evidence', 'evidence checks',
            'claims', 'claim', 'hallucination', 'verify', 'verification', 'master resume',
            'figures', 'synthetic', 'tests', 'testing', 'validation'
          ],
          status: 'implemented-private',
          text: 'Resume Assistant separates selection from drafting so the model cannot invent experience: matching ' +
            'records are selected locally from a master résumé first, and generated claims must cite selected ' +
            'evidence IDs. Deterministic checks flag unsupported figures, and private automated tests using synthetic ' +
            'résumés and job descriptions verify evidence checks, unsupported-figure detection, and local export ' +
            'validation — keeping final interpretation traceable for human review.',
          sourceIds: ['resume-dialog', 'resume-section'],
          followUps: ['How does Resume Assistant handle privacy and PDF checks?', 'How is Resume Assistant evolving into a reusable skill?']
        },
        {
          id: 'privacy-and-pdf',
          aliases: [
            'privacy', 'local', 'pdf', 'pdfs', 'pdf checks', 'pdf validation',
            'docx', 'export', 'rendering', 'one page', 'layout', 'contact details',
            'exposure', 'model see', 'context', 'shortlist', 'screen', 'screening'
          ],
          status: 'implemented-private',
          text: 'To limit prompt exposure without starving the draft of context, Resume Assistant shortlists and ' +
            'screens career records locally before calling a model: contact details and unselected roles stay local, ' +
            'and the drafting model receives only selected excerpts under temporary IDs alongside parsed job ' +
            'requirements (noting that a distinctive employer or project can still identify someone). DOCX and PDF ' +
            'rendering run locally, with deterministic PDF validation enforcing the one-page layout constraint.',
          sourceIds: ['resume-dialog', 'note-ai-context-dialog'],
          followUps: ['How does Resume Assistant verify claims?', 'How is Resume Assistant evolving into a reusable skill?']
        },
        {
          id: 'skill-and-visibility',
          aliases: [
            'skill', 'reusable', 'reusable skill', 'model agnostic', 'different llms', 'cross model',
            'llm', 'llms', 'transition', 'evolving', 'future', 'roadmap', 'status', 'maturity',
            'private', 'public', 'showcase', 'open source', 'github', 'repo', 'repository', 'code'
          ],
          status: 'private-local-in-transition',
          text: 'Resume Assistant is transitioning from a private local Python workflow into a reusable skill ' +
            'designed to work across different LLMs, while keeping local screening, evidence verification, and ' +
            'DOCX/PDF rendering in its deterministic Python core. Reusable packaging and cross-model compatibility ' +
            'are still in progress and have not yet been proven across all models. The core implementation remains ' +
            'private.',
          sourceIds: ['resume-section', 'resume-dialog'],
          followUps: ['How does Resume Assistant verify claims?', 'How does Resume Assistant handle privacy and PDF checks?']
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
        'are you an llm', 'are you a chatbot', 'are you an ai', 'are you powered by',
        'are you chatgpt', 'do you use an llm', 'do you use gemini', 'do you use chatgpt', 'use an llm',
        'portfolio assistant', 'this assistant', 'this chat', 'this chatbot', 'this bot',
        'browser companion', 'in page companion'
      ],
      defaultTopic: 'identity',
      allowedSourceScopes: ['abu-prompt', 'portfolio'],
      unsupportedTopics: {
        deployment: {
          label: 'cloud deployment',
          unresolvedFlag: 'abu-prompt.deployment',
          detail: 'This browser companion ships as static JavaScript on GitHub Pages, while PersonalBrandingAgent ' +
            'is documented as a self-hosted cron checkout with no verified cloud hosting or public endpoint.'
        },
        containerization: {
          label: 'Docker or container deployment',
          unresolvedFlag: 'abu-prompt.deployment',
          detail: 'Neither this static browser companion nor PersonalBrandingAgent uses a verified Docker deployment ' +
            '(PersonalBrandingAgent explicitly documents a local Python virtualenv and cron setup).'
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
            'tell me about abu prompt', 'your name', 'yourself', 'identity',
            'who built you', 'who made you', 'who created you', 'who developed you',
            'who wrote you', 'who built abu prompt', 'who made abu prompt', 'who created abu prompt'
          ],
          status: 'implemented',
          text: 'I\'m Abu Prompt — built by Alaa Badawii as this portfolio\'s grounded knowledge companion, named ' +
            'after his separate PersonalBrandingAgent project. This in-page companion is not an LLM chatbot: it ' +
            'runs locally as deterministic, zero-dependency JavaScript over a curated catalog of verified portfolio ' +
            'and repository facts, refusing questions outside that scope.',
          sourceIds: ['projects-section', 'journal-section', 'personal-branding-repo'],
          followUps: ['How do you work?', 'What can you do?', 'How are you (Abu Prompt) architected?']
        },
        {
          id: 'capabilities',
          aliases: [
            'what can you do', 'what you can do', 'what can you help with',
            'what can i ask', 'what can i ask you', 'how can you help',
            'your capabilities', 'capabilities'
          ],
          status: 'implemented',
          text: 'I answer verified questions about Alaa Badawii\'s projects (Quizey, Clinical Guidance Q&A, Resume ' +
            'Assistant, and PersonalBrandingAgent), his engineering decisions, tech stack, background, résumé, and ' +
            'contact links — with direct citations to matching sections, dialogs, and repositories. I refuse ' +
            'off-topic coding tasks and unverified claims rather than guessing.',
          sourceIds: ['projects-section', 'journal-section'],
          followUps: ['What projects has Alaa built?', 'How do you work?', 'Do you save my messages?']
        },
        {
          id: 'privacy',
          aliases: [
            'save my messages', 'store my messages', 'log my messages', 'keep my messages',
            'save my chat', 'store my chat', 'save my questions', 'store my questions',
            'track me', 'save my data', 'store my data', 'localstorage', 'sessionstorage',
            'browser storage', 'remember my messages'
          ],
          status: 'implemented',
          text: 'No — your messages are not saved, logged, or sent to any external server. Everything runs locally ' +
            'in your browser, conversation context stays strictly in memory without using localStorage or ' +
            'sessionStorage, and clicking Reset or reloading the page clears the conversation completely.',
          sourceIds: ['journal-section', 'personal-branding-repo'],
          followUps: ['How do you work?', 'What can you do?', 'How are you (Abu Prompt) architected?']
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
          text: 'Two separate systems share the Abu Prompt name. Here on the portfolio, Abu Prompt is a ' +
            'browser-local, deterministic JavaScript router over an authored catalog — not an LLM chatbot. ' +
            'Behind the name, PersonalBrandingAgent is a separate scheduled Python system for grounded LinkedIn ' +
            'publishing (documented v1 codebase across Steps 0–14): version-controlled Markdown in data/ (default ' +
            '1,000-char chunks, 200 overlap), local all-MiniLM-L6-v2 embeddings in Chroma, RRF (k=60) for generic ' +
            'hybrid retrieval and a stratified 12-document evidence budget (kept separate from positioning/style ' +
            'guidance) for scheduled branding, a single bounded reasoning agent over a pinned Gemini model, and ' +
            'SQLite/WAL operational state with forward-only migrations (schema v4). LinkedIn comment reading/replies ' +
            'and automated portfolio/README updates remain unimplemented future work.',
          sourceIds: ['journal-section', 'journal-page', 'personal-branding-repo'],
          followUps: [
            'How does this chat work?',
            'How are duplicate scheduled posts prevented?',
            'What are the pre-publish guardrails for provenance?'
          ]
        },
        {
          id: 'companion-runtime',
          aliases: [
            'portfolio assistant', 'this assistant', 'this chat', 'this chatbot', 'this bot',
            'browser companion', 'in page companion', 'this companion', 'live rag', 'client side', 'javascript',
            'route', 'routes', 'routing', 'runtime', 'how does this chat work', 'how does this assistant work',
            'how do you work', 'how you work', 'how do you know', 'how you know',
            'where do you get your answers', 'where do your answers come from', 'your sources',
            'use rag', 'using rag', 'are you an llm', 'are you a chatbot', 'are you an ai', 'are you ai',
            'you an ai', 'are you powered by', 'are you chatgpt', 'do you use ai',
            'do you use an llm', 'you use an llm', 'do you use gemini', 'do you use chatgpt', 'use an llm',
            'chatbot', 'ai chatbot', 'llm', 'chatgpt', 'gpt',
            'difference between', 'different from', 'distinction', 'vs personalbrandingagent'
          ],
          status: 'implemented',
          text: 'This in-page companion is not an LLM-powered chatbot — it is intentionally local and deterministic. ' +
            'Zero-dependency JavaScript normalizes your input, runs off-topic guardrails, resolves subject and topic ' +
            'scope against an authored knowledge catalog (abu-catalog.js), and returns a verified answer with ' +
            'citations or fails closed. It does not call Chroma, SQLite, Gemini, or any remote model in the browser; ' +
            'those components belong exclusively to the separate scheduled Python PersonalBrandingAgent repository.',
          sourceIds: ['journal-section', 'personal-branding-repo'],
          followUps: ['How are you (Abu Prompt) architected?', 'What are the pre-publish guardrails for provenance?']
        },
        {
          id: 'duplicates',
          aliases: [
            'duplicate', 'duplicates', 'repost', 'overuse', 'publish', 'publishing',
            'scheduled', 'scheduler', 'autonomous', 'cron', 'sha 256', '14 day',
            'cosine', 'near duplicate', 'overlapping', 'scheduled posts', 'lock', 'locks', 'ambiguous'
          ],
          status: 'implemented-with-inactive-module',
          text: 'In PersonalBrandingAgent, duplicate protection is enforced before and during publishing. The active ' +
            'default workflow checks exact SHA-256 content hashes and 14-day topic, project, and evidence overuse ' +
            '(a cosine near-duplicate detector at threshold >= 0.90 over up to 50 records exists in code but stays ' +
            'inactive until an embedder is wired). SQLite enforces write-ahead publish intents, one non-failed intent ' +
            'per content hash, and one publication per intent. A per-workflow lock with PID-liveness stale recovery ' +
            'blocks overlapping cron runs, and any ambiguous publish outcome halts retries for human review.',
          sourceIds: ['journal-section', 'journal-page', 'personal-branding-repo'],
          followUps: ['What are the pre-publish guardrails for provenance?', 'How are you (Abu Prompt) architected?']
        },
        {
          id: 'guardrails',
          aliases: [
            'ungrounded', 'guardrail', 'guardrails', 'pre publish', 'deterministic',
            'provenance', 'gates', 'guidance as evidence', 'never infer', 'advisory judge', 'verification'
          ],
          status: 'implemented',
          text: 'Nothing ships in PersonalBrandingAgent until deterministic gates pass: every sentence-level claim is ' +
            'checked for citation existence, retrieved-context availability, exact number/date string matches, ' +
            'declared evidence-state strength, GUIDANCE_AS_EVIDENCE (positioning and style docs are guidance, never ' +
            'evidence), and five forbidden-inference rules (such as coursework-to-employment or local-to-production). ' +
            'Wording findings trigger bounded revision; evidence or provenance failures reject. An advisory LLM judge ' +
            'can request revision but cannot turn a deterministic failure into a pass.',
          sourceIds: ['journal-section', 'journal-page', 'personal-branding-repo'],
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
        'Where can I view Alaa\'s résumé?'
      ],
      topics: [
        {
          id: 'about',
          aliases: [
            'about', 'who is', 'bio', 'egypt', 'cairo', 'hobbies', 'hobby',
            'interests', 'interest', 'outside work', 'away from work',
            'gym', 'cooking', 'football', 'anime', 'playstation', 'personal', 'languages'
          ],
          status: 'verified',
          text: 'Alaa Badawii is a Software & AI Engineer from Cairo, Egypt, focused on Python backend systems, RAG ' +
            'pipelines, and AI agent workflows with explicit verification and reliability safeguards. He focuses on ' +
            'building trustworthy systems, realistic scoping, and shipping without cutting corners. Outside work, he ' +
            'enjoys the gym, cooking, football, anime, and PlayStation (native Arabic, intermediate B1+ English).',
          sourceIds: ['about-section', 'journey-section'],
          followUps: ['What are Alaa\'s engineering principles?', 'Where can I view Alaa\'s résumé?']
        },
        {
          id: 'principles',
          aliases: [
            'principles', 'principle', 'values', 'philosophy', 'engineering principles',
            'engineering approach', 'approach', 'mindset', 'how does alaa think', 'safeguards', 'trust'
          ],
          status: 'verified',
          text: 'Alaa\'s engineering principles center on reliability and verifiability: build systems that last and ' +
            'earn people\'s trust, be realistic about scope, and deliver on time without cutting corners. In ' +
            'practice, that means enforcing invariants at the database or deterministic-code layer, keeping critical ' +
            'calculations and validations outside the LLM, measuring retrieval and system behavior against fixed ' +
            'benchmarks, and failing closed when evidence or security state cannot be verified.',
          sourceIds: ['about-section', 'journal-section'],
          followUps: ['What makes Quizey concurrency-safe?', 'How is Clinical Guidance Q&A evaluated?']
        },
        {
          id: 'skills',
          aliases: [
            'skills', 'skill', 'stack', 'tech stack', 'technologies', 'technology', 'toolbox',
            'does alaa know', 'alaa use', 'python', 'fastapi', 'flask', 'sqlalchemy',
            'sqlmodel', 'pydantic', 'mysql', 'postgresql', 'mongodb', 'sqlite', 'redis',
            'pytest', 'docker', 'docker compose', 'linux', 'git', 'github', 'aws', 'ec2',
            'langchain', 'langgraph', 'crewai', 'autogen', 'mcp', 'gemini', 'chromadb'
          ],
          status: 'verified',
          text: 'Alaa\'s stack spans Python backend engineering (Flask, FastAPI, SQLAlchemy, Pydantic, REST APIs, ' +
            'MySQL, SQLite, MongoDB, Redis, JWT, RBAC, atomic transactions, idempotency, pytest) and applied AI ' +
            'engineering (hybrid dense + BM25 retrieval, Reciprocal Rank Fusion, cross-encoder reranking, ChromaDB, ' +
            'structured outputs, Gemini API, deterministic verification gates, LLM evaluation, and agent tooling ' +
            'including LangChain, LangGraph, CrewAI, AutoGen, and MCP), alongside Docker, Docker Compose, Linux, ' +
            'Git, and AWS EC2.',
          sourceIds: ['official-resume-dialog', 'projects-section', 'journal-section'],
          followUps: ['Where can I view Alaa\'s résumé?', 'What projects has Alaa built?']
        },
        {
          id: 'journey',
          aliases: [
            'experience', 'journey', 'timeline', 'career', 'alx', 'alx africa',
            'military', 'military service', 'army', 'worked', 'work history', 'background', 'ibm capstone'
          ],
          status: 'verified',
          text: 'Alaa completed ALX Africa\'s 12-month Software Engineering program with a backend specialization ' +
            '(Aug 2023 – Sep 2024), building Python/Flask/SQLAlchemy/MySQL REST APIs with authentication, caching, ' +
            'and automated testing. He then completed military service in the Egyptian Armed Forces (Oct 2024 – Feb ' +
            '2026). From Mar 2026 – Present, he has focused on independent software and AI engineering projects ' +
            'including Quizey, Clinical Guidance Q&A (Team Lead), Resume Assistant, PersonalBrandingAgent, and an ' +
            'IBM multimodal RAG capstone.',
          sourceIds: ['journey-section', 'official-resume-dialog', 'ibm-capstone-repo'],
          followUps: ['What is Alaa\'s education?', 'Where can I view Alaa\'s résumé?']
        },
        {
          id: 'education',
          aliases: [
            'education', 'academic', 'academic background', 'degree', 'bachelor', 'bachelors',
            'b s', 'bs', 'management information systems', 'mis', 'modern academy',
            'university', 'college', 'study', 'studied', 'certificate', 'certificates',
            'certification', 'certifications', 'credential', 'credentials', 'course',
            'courses', 'training', 'bootcamp', 'vanderbilt', 'manara', 'coursera', 'ibm'
          ],
          status: 'verified',
          text: 'Alaa holds a B.S. in Management Information Systems from Modern Academy (2019–2023) and completed ' +
            'ALX Africa\'s Software Engineering program with a backend specialization (Aug 2023 – Sep 2024). Professional ' +
            'development listed on his résumé includes System Design and Architecture (Manara, Mar 2026), ' +
            'AI Agents and Agentic AI Architecture in Python (Vanderbilt/Coursera, Jul 2026), Practical DevOps ' +
            'Bootcamp for All (Packt/Coursera, Sep 2026), and the IBM RAG and Agentic AI Professional Certificate ' +
            '(listed as in progress on his résumé, with 9 of 10 courses completed as of that résumé).',
          sourceIds: ['journey-section', 'official-resume-dialog'],
          followUps: ['Tell me about Alaa\'s journey', 'Where can I view Alaa\'s résumé?']
        },
        {
          id: 'resume',
          aliases: [
            'resume', 'cv', 'curriculum vitae', 'download resume', 'view resume', 'preview resume',
            'official resume', 'resume pdf', 'pdf resume', 'download cv', 'view cv', 'get resume', 'pdf'
          ],
          status: 'verified',
          text: 'Alaa\'s official 1-page Software & AI Engineer résumé PDF is hosted directly on this portfolio ' +
            '(assets/Alaa_Badawii_Software_AI_Engineer.pdf). Open the Résumé citation below — or use the Résumé ' +
            'link in the top navigation or Contact section — to preview the PDF inline in a new tab or download it ' +
            'directly.',
          sourceIds: ['official-resume-dialog', 'contact-section'],
          followUps: ['What technologies does Alaa use?', 'How can I contact Alaa?']
        },
        {
          id: 'contact',
          aliases: [
            'contact', 'hiring', 'hire', 'email', 'reach', 'reach out', 'linkedin', 'talk', 'get in touch',
            'open to work', 'opportunities', 'phone', 'phone number'
          ],
          status: 'verified',
          text: 'Alaa is based in Cairo, Egypt and open to Software, Backend, and AI Engineering opportunities. ' +
            'You can reach him at alaabadawii404@gmail.com, on GitHub (github.com/AlaaBadawii), or on LinkedIn ' +
            '(linkedin.com/in/alaabadawii), and access his official locally hosted résumé PDF via the Résumé dialog.',
          sourceIds: ['contact-section', 'official-resume-dialog'],
          followUps: ['Where can I view Alaa\'s résumé?', 'What projects has Alaa built?']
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
          text: 'Selected work highlights three projects: Quizey (an AI-first assessment platform in development, ' +
            'currently a concurrency-safe Python/Flask API with 1,100+ historical backend tests); Clinical Guidance ' +
            'Q&A (a NICE NG217 hybrid-retrieval RAG prototype reaching 85% benchmark and 81.5% holdout Precision@1, ' +
            'with no clinical validation); and Resume Assistant (a private local Python workflow for role-fit and ' +
            'grounded one-page résumés transitioning into a reusable skill). Additional public work such as ' +
            'PersonalBrandingAgent and an IBM multimodal RAG capstone lives on GitHub.',
          sourceIds: ['projects-section', 'quizey-dialog-named', 'clinical-dialog-named', 'resume-dialog-named'],
          followUps: [
            'What makes Quizey concurrency-safe?',
            'How is Clinical Guidance Q&A evaluated?',
            'How does Resume Assistant work?'
          ]
        },
        {
          id: 'evaluation',
          aliases: [
            'evaluation', 'evaluate', 'metrics', 'harness', 'measured',
            'benchmark', 'benchmarks', 'evaluation benchmark', 'judge', 'measuring stick'
          ],
          status: 'verified-retrieval-metrics',
          text: 'Evaluation measures retrieval and pipeline changes against fixed benchmarks plus an independent ' +
            'holdout rather than spot checks. For Clinical Guidance Q&A over NICE NG217, the 20-question benchmark ' +
            'improved from 35% to 85% Precision@1 (87.9% MRR) and the 27-question holdout reached 81.5% Precision@1 ' +
            '(87.0% MRR), both using LLM-judged relevance labels alongside deterministic citation traceability checks — ' +
            'explicitly tracked as engineering metrics, not clinical validation or proven clinical accuracy.',
          sourceIds: ['clinical-dialog-named', 'journal-section', 'journal-page'],
          followUps: ['How is Clinical Guidance Q&A evaluated?', 'How does Clinical Guidance Q&A retrieve evidence?']
        },
        {
          id: 'greeting',
          aliases: [
            'hello', 'hi', 'hey', 'greetings', 'salam', 'thank you', 'thanks'
          ],
          status: 'verified',
          text: 'Welcome! Ask me about Quizey, Clinical Guidance Q&A, Resume Assistant, Alaa\'s background and résumé, ' +
            'or how Abu Prompt works — every answer stays within verified portfolio and repository facts.',
          sourceIds: ['projects-section', 'journal-section'],
          followUps: [
            'What projects has Alaa built?',
            'What technologies does Alaa use?',
            'Where can I view Alaa\'s résumé?'
          ]
        }
      ]
    }
  ];

  /*
   * Unscoped single-word broad terms trigger clarification rather than arbitrary ordering.
   */
  var BROAD_AMBIGUOUS_TERMS = {
    architecture: ['abu-prompt', 'quizey', 'clinical-guidance'],
    testing: ['quizey', 'resume-assistant'],
    verification: ['clinical-guidance', 'resume-assistant', 'abu-prompt'],
    grounding: ['clinical-guidance', 'resume-assistant'],
    api: ['quizey', 'clinical-guidance', 'alaa']
  };

  var DEFAULT_FALLBACK = {
    text: 'That\'s outside what I can verify here. I only answer questions grounded in Alaa\'s portfolio, ' +
      'résumé, and public repositories — try one of the verified topics below.',
    suggests: [
      'What projects has Alaa built?',
      'What makes Quizey concurrency-safe?',
      'How is Clinical Guidance Q&A evaluated?'
    ]
  };

  var CATALOG = {
    version: '07B.4',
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
