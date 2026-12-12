export const progressKey = 'pretest-study-progress-v1';

export function readProgress() {
  try {
    const stored = JSON.parse(localStorage.getItem(progressKey) ?? '{}');
    return {
      records: stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {},
      canSave: true,
    };
  } catch {
    return {records: {}, canSave: false};
  }
}

export function saveAttempt(progress, categoryId, questionId, picks, correct) {
  const stored = readProgress();
  const base = progress.canSave && stored.canSave ? stored.records : progress.records;
  const category = base[categoryId] ?? {};
  const previous = category[questionId];
  const records = {
    ...base,
    [categoryId]: {
      ...category,
      [questionId]: {
        attempts: (previous?.attempts ?? 0) + 1,
        wrongAttempts: (previous?.wrongAttempts ?? 0) + Number(correct === false),
        needsReview: correct === false,
        picks,
        correct,
      },
    },
  };

  try {
    localStorage.setItem(progressKey, JSON.stringify(records));
    return {records, canSave: true};
  } catch {
    return {records, canSave: false};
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

  return {
    questions,
    index: Math.max(0, resumeIndex),
    checked: new Map(),
    finished: questions.length === 0,
  };
}

export function gradeAnswer(question, picks) {
  if (question.key === null) return null;
  return picks.length === question.key.length && question.key.every(index => picks.includes(index));
}

