from pathlib import Path

import pytest


def route(page, question):
    return page.evaluate("q => window.__abuPrompt.routeQuestion(q)", question)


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
                    }
                }
            }
        }
        return {
            errors,
            unresolvedKeys: Object.keys(catalog.UNRESOLVED_EVIDENCE),
            pageTargets: Object.values(catalog.SOURCES)
                .filter(s => s.kind === 'page')
                .map(s => s.target),
        };
    }""")
    assert report["errors"] == []
    assert "clinical-guidance.deployment" in report["unresolvedKeys"]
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
    ("Does Clinical Guidance use Docker Compose?", "clinical-guidance", "clinical-guidance.deployment"),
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
    assert "Out of verified scope" in res["text"]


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
    assert "Out of verified scope" in res["text"]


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
