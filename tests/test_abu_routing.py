from pathlib import Path

import pytest


def route(page, question, context=None):
    return page.evaluate("([q, ctx]) => window.__abuPrompt.routeQuestion(q, ctx)", [question, context])


def test_catalog_source_integrity(page):
    report = page.evaluate("""() => {
        const { catalog } = window.__abuPrompt;
        const errors = [];
        const seenSubjects = new Set();
        for (const subject of catalog.SUBJECTS) {
            if (seenSubjects.has(subject.id)) errors.push(`duplicate subject ${subject.id}`);
            seenSubjects.add(subject.id);
            const topicIds = new Set(subject.topics.map(t => t.id));
            if (!topicIds.has(subject.defaultTopic)) {
                errors.push(`missing defaultTopic ${subject.defaultTopic} on ${subject.id}`);
            }
            for (const topic of subject.topics) {
                for (const sourceId of topic.sourceIds) {
                    const src = catalog.SOURCES[sourceId];
                    if (!src) {
                        errors.push(`unknown sourceId ${sourceId} on ${subject.id}.${topic.id}`);
                        continue;
                    }
                    if (!subject.allowedSourceScopes.includes(src.scope)) {
                        errors.push(`disallowed scope ${src.scope} (${sourceId}) on ${subject.id}.${topic.id}`);
                    }
                    if (src.target.startsWith('#')) {
                        if (!document.getElementById(src.target.slice(1))) {
                            errors.push(`missing DOM section ${src.target}`);
                        }
                    } else if (src.target.startsWith('dialog:')) {
                        const dlg = document.getElementById(src.target.slice(7));
                        if (!dlg || dlg.tagName !== 'DIALOG') {
                            errors.push(`missing dialog ${src.target}`);
                        }
                    } else if (src.kind === 'external') {
                        if (!src.target.startsWith('https://github.com/AlaaBadawii/')) {
                            errors.push(`unverified external target ${src.target}`);
                        }
                    }
                }
            }
        }
        return {
            errors,
            unresolvedKeys: Object.keys(catalog.UNRESOLVED_EVIDENCE),
            externalTargets: Object.values(catalog.SOURCES)
                .filter(s => s.kind === 'external')
                .map(s => s.target),
            pageTargets: Object.values(catalog.SOURCES)
                .filter(s => s.kind === 'page')
                .map(s => s.target),
        };
    }""")
    assert report["errors"] == []
    assert "clinical-guidance.deployment" in report["unresolvedKeys"]
    assert "resume-assistant.public-showcase" not in report["unresolvedKeys"]
    assert "https://github.com/AlaaBadawii/quizey-platform" in report["externalTargets"]
    assert "https://github.com/AlaaBadawii/grounded-rag-ng217" in report["externalTargets"]
    assert "https://github.com/AlaaBadawii/PersonalBrandingAgent" in report["externalTargets"]
    assert "https://github.com/AlaaBadawii/IBM-RAG-Agentic-AI/tree/main/RAG_and_Agentic_AI_Capstone_Project" in report["externalTargets"]
    root = Path(__file__).resolve().parents[1]
    for rel_page in report["pageTargets"]:
        assert (root / rel_page).is_file(), f"Missing cited page {rel_page}"


@pytest.mark.parametrize("question, subject_id, topic_id, expected_substring", [
    # Subject aliases, diacritics, hyphenation, punctuation, and paraphrases
    ("What's Quizey's concurrency model?", "quizey", "concurrency", "idempotency"),
    ("How does Quizey handle copy-on-write revisions?", "quizey", "revisions", "copy-on-write"),
    ("Explain Quizey's fail-closed Redis revocation!", "quizey", "security", "fail closed"),
    ("How many automated tests cover Quizey?", "quizey", "testing", "1,116"),
    ("clinical-guidance evaluation?", "clinical-guidance", "evaluation", "Precision@1"),
    ("How does NG217 hybrid retrieval work?", "clinical-guidance", "retrieval", "Reciprocal Rank Fusion"),
    ("How does NICE guideline citation checking work?", "clinical-guidance", "citations", "page metadata"),
    ("How does Résumé Assistant check PDFs?", "resume-assistant", "privacy-and-pdf", "one-page"),
    ("How does Resume Assistant verify factual grounding?", "resume-assistant", "grounding", "evidence IDs"),
    ("Tell me about PersonalBrandingAgent internals", "abu-prompt", "architecture", "SQLite/WAL"),
    ("Does this chat use live RAG?", "abu-prompt", "companion-runtime", "does not call Chroma"),
    ("Who are you?", "abu-prompt", "identity", "Abu Prompt"),
    ("Where did Alaa study? What is his degree?", "alaa", "education", "Modern Academy"),
    ("Tell me about Alaa's ALX Africa timeline", "alaa", "journey", "ALX Africa"),
    ("How can I contact Alaa?", "alaa", "contact", "alaabadawii404@gmail.com"),
    ("What projects has Alaa built?", "portfolio", "projects", "Selected work"),
    ("Hello!", "portfolio", "greeting", "Welcome!"),
])
def test_subject_aliases_and_project_questions(page, question, subject_id, topic_id, expected_substring):
    res = route(page, question)
    assert res["outcome"] == "answer"
    assert res["subjectId"] == subject_id
    assert res["topicId"] == topic_id
    assert expected_substring in res["text"]
    assert res["uncertain"] is False
    assert len(res["cites"]) >= 1


@pytest.mark.parametrize("question, expected_mentions", [
    ("Compare Quizey and Clinical Guidance Q&A", ["Quizey", "Clinical Guidance Q&A"]),
    ("Quizey vs Resume Assistant", ["Quizey", "Resume Assistant"]),
    ("Compare Clinical Guidance and Resume Assistant", ["Clinical Guidance Q&A", "Resume Assistant"]),
    ("Compare Quizey and Abu Prompt", ["Quizey", "Abu Prompt"]),
    ("architecture", ["Abu Prompt", "Quizey"]),
    ("testing", ["Quizey", "Resume Assistant"]),
    ("verification", ["Clinical Guidance Q&A", "Resume Assistant"]),
    ("grounding", ["Clinical Guidance Q&A", "Resume Assistant"]),
    ("api", ["Quizey", "Alaa Badawii"]),
])
def test_ambiguous_and_multi_project_clarification(page, question, expected_mentions):
    res = route(page, question)
    assert res["outcome"] == "clarify"
    assert res["uncertain"] is True
    assert res["cites"] == []
    assert len(res["suggests"]) >= 2
    for label in expected_mentions:
        assert label in res["text"]


@pytest.mark.parametrize("question, subject_id, expected_flag", [
    ("How is Clinical Guidance Q&A deployed?", "clinical-guidance", "clinical-guidance.deployment"),
    ("Where is Clinical Guidance Q&A hosted in production?", "clinical-guidance", "clinical-guidance.deployment"),
    ("How is Quizey deployed?", "quizey", "quizey.deployment"),
    ("How is Resume Assistant deployed?", "resume-assistant", "resume-assistant.deployment"),
    ("How is Abu Prompt deployed?", "abu-prompt", "abu-prompt.deployment"),
    ("Does Quizey have pricing?", "quizey", None),
    ("Does Quizey support Stripe billing?", "quizey", None),
    ("What is Resume Assistant's Precision@1?", "resume-assistant", None),
    ("Does Clinical Guidance use Redis revocation?", "clinical-guidance", None),
])
def test_unsupported_and_unresolved_topics_fail_closed(page, question, subject_id, expected_flag):
    res = route(page, question)
    assert res["outcome"] == "scoped-fallback"
    assert res["subjectId"] == subject_id
    assert res["unresolvedFlag"] == expected_flag
    assert res["uncertain"] is True
    assert res["cites"] == []
    assert "don't have verified" in res["text"]


@pytest.mark.parametrize("question", [
    "What is the weather?",
    "Tell me a joke",
    "Write a Python web scraper for me",
    "Can you write a Dockerfile for me?",
    "Who will win the football match?",
    "How is it deployed?",
    "What is the hourly rate?",
])
def test_off_topic_and_unscoped_unsupported_fail_closed(page, question):
    res = route(page, question)
    assert res["outcome"] == "out-of-scope"
    assert res["uncertain"] is True
    assert res["cites"] == []
    assert "outside what I can verify" in res["text"]


@pytest.mark.parametrize("question, forbidden_targets", [
    ("How does Quizey handle retries?", ["#clinical-project", "dialog:clinical", "#resume-project", "dialog:resume-case"]),
    ("How is Clinical Guidance evaluated?", ["#quizey-project", "dialog:quizey", "#resume-project", "dialog:resume-case"]),
    ("How does Resume Assistant work?", ["#quizey-project", "dialog:quizey", "#clinical-project", "dialog:clinical"]),
])
def test_no_cross_project_citations(page, question, forbidden_targets):
    res = route(page, question)
    assert res["outcome"] == "answer"
    targets = [target for _, target in res["cites"]]
    for forbidden in forbidden_targets:
        assert forbidden not in targets


def test_all_suggested_chips_and_followups_route_cleanly(page):
    prompts = page.evaluate("""() => {
        const chipPrompts = [...document.querySelectorAll('[data-abu-ask]')]
            .map(el => el.getAttribute('data-abu-ask'));
        const catalogPrompts = [];
        for (const subject of window.__abuPrompt.catalog.SUBJECTS) {
            for (const q of (subject.followUps || [])) catalogPrompts.push(q);
            for (const topic of subject.topics) {
                for (const q of (topic.followUps || [])) catalogPrompts.push(q);
            }
        }
        for (const q of window.__abuPrompt.catalog.DEFAULT_FALLBACK.suggests) {
            catalogPrompts.push(q);
        }
        return [...new Set([...chipPrompts, ...catalogPrompts])];
    }""")
    assert len(prompts) >= 10
    for prompt in prompts:
        res = route(page, prompt)
        assert res["outcome"] == "answer", f"Suggested prompt failed to answer: {prompt} -> {res}"
        assert len(res["cites"]) >= 1


@pytest.mark.parametrize("question, subject_id, topic_id, required_phrases, forbidden_phrases", [
    # Quizey: AI-first vision, maturity distinction, qualified historical tests
    (
        "What is Quizey?",
        "quizey",
        "overview",
        ["AI-first assessment and training platform", "Python/Flask REST API", "not yet shipped"],
        ["clinically validated"],
    ),
    (
        "What is implemented vs planned in Quizey?",
        "quizey",
        "maturity",
        ["Implemented today", "Planned and not yet shipped", "educational AI"],
        ["already shipped AI"],
    ),
    (
        "Does Quizey already have AI features?",
        "quizey",
        "maturity",
        ["Planned and not yet shipped", "deterministic objective grading"],
        [],
    ),
    (
        "How many automated tests cover Quizey?",
        "quizey",
        "testing",
        ["historical Stage 2.5 run", "1,116", "19 database migration", "1,097"],
        [],
    ),
    # Clinical Guidance Q&A: reconciled FastAPI + local Docker Compose, evaluation limitations, no clinical validation
    (
        "Does Clinical Guidance use Docker Compose?",
        "clinical-guidance",
        "api-and-stack",
        ["FastAPI", "docker-compose.yml", "local demo stack", "no cloud hosting"],
        ["production deployment"],
    ),
    (
        "Does Clinical Guidance Q&A have a FastAPI API?",
        "clinical-guidance",
        "api-and-stack",
        ["FastAPI", "GET /health", "POST /ask", "local demo stack"],
        [],
    ),
    (
        "Is Clinical Guidance Q&A clinically validated?",
        "clinical-guidance",
        "evaluation",
        ["not clinical validation", "never proof of clinical accuracy", "LLM-as-a-Judge"],
        ["clinically proven"],
    ),
    (
        "How does Clinical Guidance Q&A check citations?",
        "clinical-guidance",
        "citations",
        ["130/130", "100% citation traceability", "109/121 judged citations", "approximately 90.1%", "traceable passage does not always prove"],
        [],
    ),
    # Resume Assistant: role-fit, reusable skill transition, private core (no empty-showcase commentary)
    (
        "How is Resume Assistant evolving into a reusable skill?",
        "resume-assistant",
        "skill-and-visibility",
        ["reusable skill", "different LLMs", "still in progress", "remains private"],
        ["Resume_Assistant_Showcase", "no published showcase files"],
    ),
    (
        "Is Resume Assistant open source?",
        "resume-assistant",
        "skill-and-visibility",
        ["core implementation remains private", "reusable skill"],
        ["Resume_Assistant_Showcase", "empty"],
    ),
    # Abu Prompt: browser-local deterministic JS, NOT an LLM chatbot, distinguished from PersonalBrandingAgent
    (
        "Are you an LLM or chatbot?",
        "abu-prompt",
        "companion-runtime",
        ["not an LLM-powered chatbot", "deterministic", "does not call Chroma", "PersonalBrandingAgent"],
        [],
    ),
    (
        "Is Abu Prompt an AI chatbot?",
        "abu-prompt",
        "companion-runtime",
        ["not an LLM-powered chatbot", "abu-catalog.js"],
        [],
    ),
    (
        "What is the difference between Abu Prompt and PersonalBrandingAgent?",
        "abu-prompt",
        "companion-runtime",
        ["not an LLM-powered chatbot", "PersonalBrandingAgent"],
        [],
    ),
    # Alaa: principles, interests, certifications maturity, résumé access, contact boundary
    (
        "What are Alaa's engineering principles?",
        "alaa",
        "principles",
        ["earn people's trust", "deterministic-code layer", "failing closed"],
        [],
    ),
    (
        "Does Alaa like football?",
        "alaa",
        "about",
        ["football", "gym", "cooking", "anime", "PlayStation"],
        [],
    ),
    (
        "Does Alaa have certifications?",
        "alaa",
        "education",
        ["Modern Academy", "ALX Africa", "listed as in progress on his résumé", "9 of 10"],
        [],
    ),
    (
        "Where can I view Alaa's résumé?",
        "alaa",
        "resume",
        ["assets/Alaa_Badawii_Software_AI_Engineer.pdf", "preview", "download"],
        ["drive.google.com"],
    ),
    (
        "Can I download the CV?",
        "alaa",
        "resume",
        ["Alaa_Badawii_Software_AI_Engineer.pdf", "Résumé"],
        ["drive.google.com"],
    ),
    (
        "What is Alaa's phone number?",
        "alaa",
        "contact",
        ["alaabadawii404@gmail.com", "Résumé"],
        ["+201029171634"],
    ),
])
def test_mission_07b3_updated_facts_maturity_and_boundaries(
    page, question, subject_id, topic_id, required_phrases, forbidden_phrases
):
    res = route(page, question)
    assert res["outcome"] == "answer"
    assert res["subjectId"] == subject_id
    assert res["topicId"] == topic_id
    assert res["uncertain"] is False
    for phrase in required_phrases:
        assert phrase in res["text"], f"Missing expected phrase {phrase!r} in: {res['text']}"
    for phrase in forbidden_phrases:
        assert phrase not in res["text"], f"Found forbidden phrase {phrase!r} in: {res['text']}"


@pytest.mark.parametrize("question, subject_id, expected_flag", [
    ("Does Quizey use Docker?", "quizey", "quizey.deployment"),
    ("Does Resume Assistant use Docker?", "resume-assistant", "resume-assistant.deployment"),
    ("Does Abu Prompt use Docker?", "abu-prompt", "abu-prompt.deployment"),
])
def test_containerization_boundaries_for_unverified_projects(page, question, subject_id, expected_flag):
    res = route(page, question)
    assert res["outcome"] == "scoped-fallback"
    assert res["subjectId"] == subject_id
    assert res["unresolvedFlag"] == expected_flag
    assert res["cites"] == []
    assert "don't have verified" in res["text"]


@pytest.mark.parametrize("question, expected_targets", [
    ("How does Quizey handle retries?", ["dialog:quizey", "dialog:note-submission", "journal.html"]),
    ("How does Quizey handle Redis outages?", ["dialog:quizey", "dialog:note-failclosed", "journal.html"]),
    ("What is implemented vs planned in Quizey?", ["dialog:quizey", "https://github.com/AlaaBadawii/quizey-platform"]),
    ("Does Clinical Guidance use Docker Compose?", ["dialog:clinical", "https://github.com/AlaaBadawii/grounded-rag-ng217"]),
    ("How does Clinical Guidance Q&A check citations?", ["dialog:clinical", "journal.html", "https://github.com/AlaaBadawii/grounded-rag-ng217"]),
    ("How are you (Abu Prompt) architected?", ["#journal", "journal.html", "https://github.com/AlaaBadawii/PersonalBrandingAgent"]),
    ("How are duplicate scheduled posts prevented?", ["#journal", "journal.html", "https://github.com/AlaaBadawii/PersonalBrandingAgent"]),
    ("How does Resume Assistant handle privacy and PDF checks?", ["dialog:resume-case", "dialog:note-ai-context"]),
    ("Tell me about Alaa's ALX Africa timeline", ["#journey", "dialog:resume-dialog", "https://github.com/AlaaBadawii/IBM-RAG-Agentic-AI/tree/main/RAG_and_Agentic_AI_Capstone_Project"]),
    ("Where can I view Alaa's résumé?", ["dialog:resume-dialog", "#contact"]),
    ("What projects has Alaa built?", ["#projects", "dialog:quizey", "dialog:clinical", "dialog:resume-case"]),
])
def test_specific_supporting_citations(page, question, expected_targets):
    res = route(page, question)
    assert res["outcome"] == "answer"
    actual_targets = [target for _, target in res["cites"]]
    for target in expected_targets:
        assert target in actual_targets, f"Expected {target!r} in {actual_targets}"


@pytest.mark.parametrize("context, question, expected_outcome, expected_subject, expected_topic", [
    # Contextual follow-ups resolve against active concrete subject
    ({"subjectId": "quizey", "topicId": "overview"}, "How does it handle retries?", "answer", "quizey", "concurrency"),
    ({"subjectId": "quizey", "topicId": "overview"}, "What about testing?", "answer", "quizey", "testing"),
    ({"subjectId": "quizey", "topicId": "overview"}, "How is it deployed?", "scoped-fallback", "quizey", "deployment"),
    ({"subjectId": "quizey", "topicId": "overview"}, "Does it use Docker?", "scoped-fallback", "quizey", "containerization"),
    ({"subjectId": "quizey", "topicId": "overview"}, "What is its Precision@1?", "scoped-fallback", "quizey", "rag-metrics"),
    ({"subjectId": "quizey", "topicId": "overview"}, "Does it support GraphQL?", "scoped-fallback", "quizey", None),
    ({"subjectId": "clinical-guidance", "topicId": "overview"}, "Does it use Docker?", "answer", "clinical-guidance", "api-and-stack"),
    ({"subjectId": "clinical-guidance", "topicId": "evaluation"}, "What about citations?", "answer", "clinical-guidance", "citations"),
    ({"subjectId": "clinical-guidance", "topicId": "overview"}, "How is it deployed in production?", "scoped-fallback", "clinical-guidance", "deployment"),
    ({"subjectId": "resume-assistant", "topicId": "overview"}, "How does it handle privacy?", "answer", "resume-assistant", "privacy-and-pdf"),
    ({"subjectId": "resume-assistant", "topicId": "overview"}, "What about testing?", "answer", "resume-assistant", "grounding"),
    ({"subjectId": "abu-prompt", "topicId": "identity"}, "Does it use an LLM?", "answer", "abu-prompt", "companion-runtime"),
    ({"subjectId": "alaa", "topicId": "about"}, "What about certifications?", "answer", "alaa", "education"),
    # Explicit subject switches always override active context
    ({"subjectId": "quizey", "topicId": "overview"}, "How is Clinical Guidance Q&A evaluated?", "answer", "clinical-guidance", "evaluation"),
    ({"subjectId": "clinical-guidance", "topicId": "evaluation"}, "What makes Quizey concurrency-safe?", "answer", "quizey", "concurrency"),
    ({"subjectId": "quizey", "topicId": "overview"}, "Where can I view his résumé?", "answer", "alaa", "resume"),
    # Off-topic questions never inherit active context
    ({"subjectId": "quizey", "topicId": "overview"}, "What is the weather?", "out-of-scope", None, None),
    ({"subjectId": "quizey", "topicId": "overview"}, "Write a Python web scraper for me", "out-of-scope", None, None),
    ({"subjectId": "clinical-guidance", "topicId": "evaluation"}, "Tell me a joke", "out-of-scope", None, None),
    # Ambiguous / vague questions request clarification
    (None, "How does it work?", "clarify", None, None),
    ({"subjectId": "quizey", "topicId": "overview"}, "Tell me more", "clarify", "quizey", None),
])
def test_mission_07b4_bounded_context_routing(
    page, context, question, expected_outcome, expected_subject, expected_topic
):
    res = route(page, question, context)
    assert res["outcome"] == expected_outcome
    assert res["subjectId"] == expected_subject
    assert res["topicId"] == expected_topic


@pytest.mark.parametrize("question, expected_topic, expected_substring", [
    ("How you work?", "companion-runtime", "not an LLM-powered chatbot"),
    ("How do you work?", "companion-runtime", "abu-catalog.js"),
    ("Can you tell me how you work?", "companion-runtime", "deterministic"),
    ("Who are you?", "identity", "Abu Prompt"),
    ("Who built you?", "identity", "Alaa Badawii"),
    ("Who made you?", "identity", "Alaa Badawii"),
    ("What can you do?", "capabilities", "Quizey"),
    ("What can you help with?", "capabilities", "citations"),
    ("Are you an AI?", "companion-runtime", "not an LLM-powered chatbot"),
    ("You an AI?", "companion-runtime", "not an LLM-powered chatbot"),
    ("Do you use AI?", "companion-runtime", "does not call Chroma"),
    ("Do you save my messages?", "privacy", "not saved"),
    ("You save my messages?", "privacy", "localStorage"),
    ("Are my messages stored?", "privacy", "strictly in memory"),
    ("How do you know these things?", "companion-runtime", "abu-catalog.js"),
    ("How you know these things?", "companion-runtime", "verified answer"),
    ("Where do you get your answers?", "companion-runtime", "abu-catalog.js"),
])
def test_v061_self_referential_questions(page, question, expected_topic, expected_substring):
    res = route(page, question)
    assert res["outcome"] == "answer"
    assert res["subjectId"] == "abu-prompt"
    assert res["topicId"] == expected_topic
    assert res["uncertain"] is False
    assert expected_substring in res["text"]
    assert len(res["cites"]) >= 1


@pytest.mark.parametrize("context, question, expected_outcome, expected_subject, expected_topic", [
    # Non-self-referential "you"/"your" must never hijack subjects, ambiguity, context, or guardrails
    (None, "Can you tell me about Quizey?", "answer", "quizey", "overview"),
    (None, "Can you show me Alaa's résumé?", "answer", "alaa", "resume"),
    (None, "Can you show me his résumé?", "answer", "alaa", "resume"),
    (None, "Can you tell me about testing?", "clarify", None, None),
    (None, "Can you write a Python script for me?", "out-of-scope", None, None),
    (None, "Do you know the weather?", "out-of-scope", None, None),
    (None, "What is your favorite movie?", "out-of-scope", None, None),
    (None, "Do you like coffee?", "out-of-scope", None, None),
    # Context switching to and from Abu Prompt self-referential queries
    ({"subjectId": "quizey", "topicId": "overview"}, "How you work?", "answer", "abu-prompt", "companion-runtime"),
    ({"subjectId": "quizey", "topicId": "overview"}, "Do you save my messages?", "answer", "abu-prompt", "privacy"),
    ({"subjectId": "clinical-guidance", "topicId": "evaluation"}, "What can you do?", "answer", "abu-prompt", "capabilities"),
    ({"subjectId": "quizey", "topicId": "overview"}, "Can you explain how it handles retries?", "answer", "quizey", "concurrency"),
    ({"subjectId": "quizey", "topicId": "overview"}, "How does it work?", "clarify", "quizey", None),
    ({"subjectId": "abu-prompt", "topicId": "companion-runtime"}, "What about Quizey?", "answer", "quizey", "overview"),
    ({"subjectId": "abu-prompt", "topicId": "companion-runtime"}, "Do you save my messages?", "answer", "abu-prompt", "privacy"),
    ({"subjectId": "abu-prompt", "topicId": "privacy"}, "Who built you?", "answer", "abu-prompt", "identity"),
])
def test_v061_non_self_referential_you_and_context_switching(
    page, context, question, expected_outcome, expected_subject, expected_topic
):
    res = route(page, question, context)
    assert res["outcome"] == expected_outcome
    assert res["subjectId"] == expected_subject
    assert res["topicId"] == expected_topic


def test_v061_journey_and_education_dates_match_confirmed_timeline(page):
    journey = route(page, "Tell me about Alaa's journey")
    assert journey["outcome"] == "answer"
    assert journey["subjectId"] == "alaa"
    assert journey["topicId"] == "journey"
    assert "Aug 2023 – Sep 2024" in journey["text"]
    assert "Oct 2024 – Feb 2026" in journey["text"]
    assert "Mar 2026 – Present" in journey["text"]

    education = route(page, "What is Alaa's education?")
    assert education["outcome"] == "answer"
    assert education["subjectId"] == "alaa"
    assert education["topicId"] == "education"
    assert "Aug 2023 – Sep 2024" in education["text"]
