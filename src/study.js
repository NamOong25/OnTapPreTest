export const progressKey = 'pretest-study-progress-v2';
const legacyProgressKey = 'pretest-study-progress-v1';

export function readProgress() {
  try {
    const stored = localStorage.getItem(progressKey);
    const saved = stored === null
      ? {records: JSON.parse(localStorage.getItem(legacyProgressKey) ?? '{}')}
      : JSON.parse(stored);
    return {
      records: saved?.records && typeof saved.records === 'object' && !Array.isArray(saved.records) ? saved.records : {},
      history: Array.isArray(saved?.history) ? saved.history : [],
      canSave: true,
    };
  } catch {
    return {records: {}, history: [], canSave: false};
  }
}

export function saveSubmission(progress, categoryId, mode, {questions, results}) {
  const stored = readProgress();
  const base = progress.canSave && stored.canSave ? stored : progress;
  const category = {...base.records[categoryId]};
  for (const [questionId, {picks, correct}] of results) {
    const previous = category[questionId];
    category[questionId] = {
      attempts: (previous?.attempts ?? 0) + 1,
      wrongAttempts: (previous?.wrongAttempts ?? 0) + Number(correct === false),
      needsReview: correct === false,
      picks,
      correct,
    };
  }
  const submission = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    categoryId,
    mode,
    submittedAt: new Date().toISOString(),
    questionIds: questions.map(question => question.id),
    results: Object.fromEntries(results),
  };
  const saved = {
    records: {...base.records, [categoryId]: category},
    history: [submission, ...base.history],
  };

  try {
    localStorage.setItem(progressKey, JSON.stringify(saved));
    return {...saved, canSave: true};
  } catch {
    return {...saved, canSave: false};
  }
}

export function categoryCounts(category, records) {
  return category.questions.reduce((counts, {id}) => {
    const attempt = records[category.id]?.[id];
    if (attempt?.attempts > 0) counts.seen++;
    if (attempt?.needsReview === true) counts.wrong++;
    return counts;
  }, {seen: 0, wrong: 0});
}

export function createSession(category, mode, records, startOver = false) {
  const history = records[category.id] ?? {};
  const review = mode === 'on';
  const questions = review
    ? category.questions.filter(({id}) => history[id]?.needsReview === true)
    : category.questions;
  const resumeIndex = review || startOver
    ? 0
    : questions.findIndex(({id}) => !history[id]?.attempts);
  const draft = startOver ? null : readDraft(category.id, mode);
  const draftIndex = questions.findIndex(({id}) => id === draft?.questionId);
  const answers = new Map();

  for (const question of questions) {
    const picks = draft?.answers?.[question.id];
    if (Array.isArray(picks)) {
      answers.set(question.id, picks.filter(index => Number.isInteger(index) && index >= 0 && index < question.choices.length));
    }
  }

  return {
    questions,
    index: draftIndex >= 0 ? draftIndex : Math.max(0, resumeIndex),
    answers,
    results: questions.length === 0 ? new Map() : null,
  };
}

function draftKey(categoryId, mode) {
  return `pretest-study-draft-v1/${mode}/${categoryId}`;
}

function readDraft(categoryId, mode) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(categoryId, mode)));
  } catch {
    return null;
  }
}

export function saveDraft(categoryId, mode, session) {
  try {
    const key = draftKey(categoryId, mode);
    if (session.results === null) {
      localStorage.setItem(key, JSON.stringify({
        questionId: session.questions[session.index].id,
        answers: Object.fromEntries(session.answers),
      }));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // The current session can still continue in memory.
  }
}

export function selectAnswer(session, picks, selected) {
  const {questions, index} = session;
  const question = questions[index];
  const answers = new Map(session.answers);
  answers.set(question.id, picks);

  const requiredChoices = question.key?.length ?? 1;
  const advance = selected && picks.length === requiredChoices && index < questions.length - 1;
  return {...session, answers, index: advance ? index + 1 : index};
}

export function gradeSession({questions, answers}) {
  const results = new Map();
  for (const question of questions) {
    const picks = answers.get(question.id);
    if (!picks || (question.key !== null && picks.length === 0)) continue;
    const correct = question.key === null ? null
      : picks.length === question.key.length && question.key.every(index => picks.includes(index));
    results.set(question.id, {picks, correct});
  }
  return results;
}

