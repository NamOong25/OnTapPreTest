import {useEffect, useRef, useState} from 'react';
import bank from './questions.json';
import translations from './translations.vi.json';
import {categoryCounts, createSession, gradeSession, progressKey, readProgress, saveDraft, saveSubmission, selectAnswer} from './study.js';

const driveFolder = 'https://drive.google.com/drive/folders/1sDri7X9VX97Chp6vuSS6oSjr16JF4a8N';
const categoryById = new Map(bank.map(category => [category.id, category]));
const totalQuestions = bank.reduce((total, category) => total + category.questions.length, 0);
const navigation = [
  {id: 'tong-quan', label: 'Tổng quan', icon: '⌂'},
  {id: 'bo-de', label: 'Bộ đề', icon: '▤'},
  {id: 'cau-sai', label: 'Câu sai', icon: '↻'},
  {id: 'lich-su', label: 'Lịch sử làm bài', icon: '◷'},
  {id: 'dap-an', label: 'Đáp án bộ đề', icon: '✓'},
];

function readRoute() {
  const hash = window.location.hash.slice(1);
  const [mode, id, extra] = hash.split('/');
  const category = categoryById.get(id);
  if ((mode === 'luyen' || mode === 'on') && category && extra === undefined) {
    return {page: mode === 'on' ? 'cau-sai' : 'bo-de', mode, category};
  }
  if (mode === 'dap-an' && category && extra === undefined) return {page: 'dap-an', category};
  if (mode === 'lich-su' && id && extra === undefined) return {page: 'lich-su', submissionId: id};
  return {page: navigation.some(({id}) => id === hash) ? hash : 'tong-quan'};
}

function deckName(category) {
  return `Bộ đề ${String(category.number).padStart(2, '0')}`;
}

function Icon({children}) {
  return <span className="icon" aria-hidden="true">{children}</span>;
}

function ProgressBar({value, maximum, label}) {
  return (
    <div className="progress-line" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={value}>
      <span style={{width: `${Math.round(value / maximum * 100)}%`}} />
    </div>
  );
}

function Sidebar({page, category, wrong}) {
  return (
    <aside className="sidebar">
      <a href="#tong-quan" className="brand">
        <span className="brand-icon" aria-hidden="true">▤</span>
        <span><span className="brand-title">Ôn tập Pretest</span><span className="brand-sub">Không gian luyện tập</span></span>
      </a>
      <nav className="navigation" aria-label="Điều hướng chính">
        {navigation.map(({id, label, icon}) => (
          <a key={id} className="nav-link" aria-current={id === page ? 'page' : undefined}
            href={`#${id}`}>
            <Icon>{icon}</Icon>{label}
            {id === 'cau-sai' && wrong > 0 && <span className="badge">{wrong}</span>}
          </a>
        ))}
      </nav>
      <nav className="side-group" aria-label="Các tài liệu">
        <p className="side-title">Tài liệu</p>
        {bank.map(deck => (
          <a key={deck.id} className="side-category" href={`#luyen/${deck.id}`}
            aria-current={page !== 'dap-an' && category?.id === deck.id ? 'page' : undefined}>
            <Icon>▤</Icon>{deckName(deck)} <span className="muted">{deck.questions.length} câu</span>
          </a>
        ))}
      </nav>
      <p className="side-footer"><Icon>◉</Icon>Tiến độ được lưu trên trình duyệt này.</p>
    </aside>
  );
}

function ReviewLink({category, wrong}) {
  return (
    <a className="button warn" href={`#on/${category.id}`}
      aria-label={`Ôn câu sai bộ đề ${category.number}, ${wrong} câu`}>
      <Icon>↻</Icon> Ôn {wrong} câu sai
    </a>
  );
}

function DeckCards({counts, reviewOnly = false}) {
  return (
    <div className="cards">
      {bank.map(category => {
        const {seen, wrong} = counts[category.id];
        const isPdf = category.name.toLowerCase().endsWith('.pdf');

        return (
          <article className="card" key={category.id}>
            <div className="card-top">
              <span className={isPdf ? 'tile pdf' : 'tile'}><Icon>▤</Icon></span>
              <div><h3>{deckName(category)}</h3><p>{category.name}</p></div>
              <span className="filetype">{isPdf ? 'PDF' : 'DOCX'}</span>
            </div>
            {reviewOnly ? (
              <div className="progress-head"><span>Cần ôn lại</span><strong>{wrong} câu</strong></div>
            ) : (
              <>
                <div className="progress-head"><span>Đã làm</span><strong>{seen} / {category.questions.length} câu</strong></div>
                <ProgressBar value={seen} maximum={category.questions.length} label={`Tiến độ ${deckName(category)}`} />
              </>
            )}
            <div className="card-bottom">
              {!reviewOnly && (
                <a className="button primary" href={`#luyen/${category.id}`}
                  aria-label={`Làm bài bộ đề ${category.number}`}>Làm bài</a>
              )}
              {wrong > 0 ? <ReviewLink category={category} wrong={wrong} /> : <span className="pill">Chưa có câu sai</span>}
              <a className="source-link" href={category.source} target="_blank" rel="noopener noreferrer"
                title="Mở file gốc" aria-label={`Mở file gốc bộ đề ${category.number}`}>
                <Icon>↗</Icon>
              </a>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Catalog({page, counts, seen, wrong}) {
  if (page === 'cau-sai') {
    return (
      <section aria-labelledby="review-title">
        <header className="review-hero">
          <p className="eyebrow">Ôn tập theo danh mục</p>
          <h1 id="review-title" tabIndex={-1}>Sổ câu sai</h1>
          <p>{wrong
            ? `Bạn có ${wrong} câu cần ôn. Những câu bạn làm đúng sẽ rời danh sách sau khi nộp bài.`
            : 'Bạn chưa có câu nào cần ôn. Câu trả lời sai sẽ xuất hiện theo bộ đề sau khi bạn nộp bài.'}</p>
        </header>
        <DeckCards counts={counts} reviewOnly />
      </section>
    );
  }

  if (page === 'bo-de') {
    return (
      <section aria-labelledby="deck-title">
        <div className="section-head"><div><h1 id="deck-title" tabIndex={-1}>Danh mục bộ đề</h1><p>Chọn tài liệu để làm bài hoặc ôn lại câu sai.</p></div></div>
        <DeckCards counts={counts} />
      </section>
    );
  }

  const percentage = Math.round(seen / totalQuestions * 100);
  const next = bank.find(category => counts[category.id].seen < category.questions.length) ?? bank[0];
  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div>
          <p className="eyebrow">Luyện đề theo tài liệu</p>
          <h1 id="home-title" tabIndex={-1}>Ôn tập Pretest</h1>
          <p className="hero-copy">Làm bài theo từng file và luyện lại những câu bạn từng trả lời sai.</p>
          <a className="button accent" href={`#luyen/${next.id}`}>
            {seen > 0 && seen < totalQuestions ? 'Tiếp tục luyện tập' : 'Bắt đầu luyện tập'}
          </a>
        </div>
        <div className="hero-chart">
          <div className="ring" style={{'--progress': percentage}} role="img" aria-label={`Tiến độ chung ${percentage}%`}>
            <div className="ring-center"><strong>{percentage}%</strong><small>đã luyện</small></div>
          </div>
        </div>
      </section>
      <section className="metrics" aria-label="Thống kê học tập">
        <div className="metric"><span className="tile total"><Icon>▤</Icon></span><div><strong>{totalQuestions}</strong><p>Tổng số câu</p></div></div>
        <div className="metric"><span className="tile seen"><Icon>✓</Icon></span><div><strong>{seen}</strong><p>Câu đã làm</p></div></div>
        <div className="metric"><span className="tile wrong"><Icon>↻</Icon></span><div><strong>{wrong}</strong><p>Câu cần ôn lại</p></div></div>
      </section>
      <section aria-labelledby="deck-title">
        <div className="section-head"><div><h2 id="deck-title">Danh mục bộ đề</h2><p>Mỗi danh mục tương ứng với một file trong Drive.</p></div></div>
        <DeckCards counts={counts} />
      </section>
    </>
  );
}

function choiceLetter(index) {
  return String.fromCharCode(65 + index);
}

function hasAnswer(question, answers) {
  const picks = answers.get(question.id);
  return picks !== undefined && (picks.length > 0 || question.key === null);
}

function QuestionNavigator({session, onJump}) {
  const {questions, index, answers} = session;
  const answeredCount = questions.filter(question => hasAnswer(question, answers)).length;

  return (
    <nav className="question-navigator" aria-labelledby="question-navigator-title">
      <h2 id="question-navigator-title">Danh sách câu hỏi</h2>
      <p>Đã làm {answeredCount} / {questions.length} câu</p>
      <div className="question-grid">
        {questions.map((question, position) => {
          const answered = hasAnswer(question, answers);
          return (
            <button key={question.id} type="button" className={answered ? 'question-number answered' : 'question-number'}
              aria-current={position === index ? 'step' : undefined}
              aria-label={`Câu ${position + 1}, ${answered ? 'đã làm' : 'chưa làm'}`}
              onClick={() => onJump(position)}>
              {position + 1}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function TranslationText({original, translated}) {
  if (typeof translated !== 'string' || translated === original) return null;
  return <span className="translation-text" lang="vi">{translated}</span>;
}

function QuestionHeading({question, as: Heading = 'h2', id, headingRef, showTranslation, onToggle}) {
  return (
    <div className="question-text">
      <div className="question-heading">
        <Heading id={id} ref={headingRef} tabIndex={headingRef ? -1 : undefined} lang="en">{question.prompt}</Heading>
        <button type="button" className="button outline translation-toggle" aria-expanded={showTranslation} onClick={onToggle}>
          {showTranslation ? 'Ẩn bản dịch' : 'Dịch'}
        </button>
      </div>
      {showTranslation && <TranslationText original={question.prompt} translated={translations.prompts[question.prompt]} />}
    </div>
  );
}

function ChoiceText({choice, showTranslation}) {
  return (
    <>
      <span lang="en">{choice}</span>
      {showTranslation && <TranslationText original={choice} translated={translations.choices[choice]} />}
    </>
  );
}

function Quiz({session, onPick, onNavigate}) {
  const {index, questions, answers} = session;
  const question = questions[index];
  const picks = answers.get(question.id) ?? [];
  const [showTranslation, setShowTranslation] = useState(false);
  const heading = useRef(null);
  const multi = (question.key?.length ?? 0) > 1;
  const isLast = index === questions.length - 1;
  const hint = question.key === null
    ? 'Câu tự ôn. Ghi chú sẽ hiện sau khi nộp bài.'
    : multi ? `Chọn ${question.key.length} đáp án.` : 'Chọn một đáp án.';
  const nextLabel = picks.length > 0 || question.key === null ? 'Câu tiếp theo' : 'Bỏ qua';

  useEffect(() => {
    heading.current?.focus({preventScroll: true});
  }, []);

  function toggleChoice(optionIndex, selected) {
    if (!multi) {
      onPick([optionIndex], selected);
      return;
    }
    onPick(selected ? [...picks, optionIndex] : picks.filter(value => value !== optionIndex), selected);
  }

  return (
    <>
      <div className="study-progress">
        <div className="progress-head"><strong>Câu {index + 1} / {questions.length}</strong><span>Câu {question.number} trong tài liệu</span></div>
        <ProgressBar value={index + 1} maximum={questions.length} label="Vị trí câu hỏi" />
      </div>
      <form className="quiz" onSubmit={event => {
        event.preventDefault();
        onNavigate(1);
      }}>
        <QuestionHeading question={question} id="question-title" headingRef={heading}
          showTranslation={showTranslation} onToggle={() => setShowTranslation(visible => !visible)} />
        {question.code && <pre><code>{question.code}</code></pre>}
        <p className="hint" id="answer-hint">{hint}</p>
        <fieldset aria-labelledby="question-title" aria-describedby="answer-hint">
          {question.choices.map((choice, optionIndex) => (
            <label key={optionIndex} className="answer">
              <input name="answer" type={multi ? 'checkbox' : 'radio'} value={optionIndex}
                checked={picks.includes(optionIndex)} onChange={event => toggleChoice(optionIndex, event.target.checked)} />
              <span className="letter" aria-hidden="true">{choiceLetter(optionIndex)}</span>
              <span><ChoiceText choice={choice} showTranslation={showTranslation} /></span>
            </label>
          ))}
        </fieldset>
        <div className="quiz-actions">
          <button type="button" className="button outline" onClick={() => onNavigate(-1)} disabled={index === 0}>Câu trước</button>
          <button type="submit" className="button primary">{isLast ? 'Nộp bài' : nextLabel}</button>
        </div>
      </form>
    </>
  );
}

function AnswerReview({questions, results}) {
  return (
    <section aria-labelledby="answer-review-title" className="answer-review">
      <h2 id="answer-review-title">{results ? 'Xem lại đáp án' : 'Toàn bộ đáp án'}</h2>
      {questions.map(question => (
        <ReviewQuestion key={question.id} question={question} result={results?.get(question.id)} answerKeyOnly={!results} />
      ))}
    </section>
  );
}

function ReviewQuestion({question, result, answerKeyOnly}) {
  const [showTranslation, setShowTranslation] = useState(false);
  const selected = result?.picks ?? [];
  const status = question.key === null ? 'Tự ôn'
    : answerKeyOnly ? `Đáp án ${question.key.map(choiceLetter).join(', ')}`
      : !result ? 'Bỏ trống' : result.correct ? 'Đúng' : 'Sai';

  return (
    <details className="quiz review-question" open={answerKeyOnly}>
      <summary>
        <span>Câu {question.number}</span>
        <span className={result?.correct === false ? 'pill needs' : 'pill'}>{status}</span>
      </summary>
      <QuestionHeading question={question} as="h3" showTranslation={showTranslation}
        onToggle={() => setShowTranslation(visible => !visible)} />
      {question.code && <pre><code>{question.code}</code></pre>}
      <ul className="review-choices">
        {question.choices.map((choice, index) => {
          const expected = question.key?.includes(index);
          const chosen = selected.includes(index);
          const className = expected ? 'is-correct' : chosen && question.key ? 'is-incorrect' : '';
          return (
            <li className={`answer ${className}`.trim()} key={index}>
              <span className="letter">{choiceLetter(index)}</span>
              <span>
                <ChoiceText choice={choice} showTranslation={showTranslation} />
                {expected && <small className="review-choice-label">Đáp án đúng</small>}
                {chosen && <small className="review-choice-label">Bạn đã chọn</small>}
              </span>
            </li>
          );
        })}
      </ul>
      {question.note && <p className="feedback neutral">{question.note}</p>}
    </details>
  );
}

function Summary({session, category, review, wrong, onRestart}) {
  const results = [...session.results.values()];
  const graded = results.filter(({correct}) => correct !== null).length;
  const correct = results.filter(({correct}) => correct === true).length;
  const title = session.questions.length ? 'Kết quả lượt luyện' : 'Chưa có câu sai trong bộ này';
  const resultHeading = useRef(null);

  useEffect(() => {
    resultHeading.current?.focus({preventScroll: true});
  }, []);

  return (
    <>
      <section className="summary">
        <span className="pill">{deckName(category)}</span>
        <h1 ref={resultHeading} tabIndex={-1}>{title}</h1>
        {session.questions.length > 0 ? (
          <p>
            {graded > 0 ? `Bạn trả lời đúng ${correct} / ${graded} câu đã làm.` : 'Bạn chưa trả lời câu nào được chấm trong lượt này.'}
            {wrong > 0 ? ` Còn ${wrong} câu cần ôn lại trong bộ đề.` : ' Hiện bộ đề này không còn câu cần ôn.'}
          </p>
        ) : (
          <p>Các câu trả lời sai sẽ xuất hiện ở đây sau khi bạn nộp bài.</p>
        )}
        <div className="summary-actions">
          <a className="button primary" href={review ? '#cau-sai' : '#bo-de'}>{review ? 'Về sổ câu sai' : 'Về danh mục'}</a>
          {session.questions.length > 0 && <a className="button outline" href="#lich-su">Lịch sử làm bài</a>}
          {wrong > 0 && (review
            ? <button className="button warn" onClick={onRestart}>Ôn {wrong} câu sai</button>
            : <ReviewLink category={category} wrong={wrong} />)}
          {review
            ? <a className="button outline" href={`#luyen/${category.id}`}>Luyện cả bộ đề</a>
            : <button className="button outline" onClick={onRestart}>Làm lại bộ đề</button>}
        </div>
      </section>
      {session.questions.length > 0 && <AnswerReview questions={session.questions} results={session.results} />}
    </>
  );
}

function AnswerKeys({category}) {
  if (category) {
    return (
      <div className="study">
        <header className="study-head">
          <div><h1 tabIndex={-1}>{deckName(category)}</h1><p>{category.name}</p></div>
          <a className="button outline" href="#dap-an">Chọn bộ đề</a>
        </header>
        <AnswerReview questions={category.questions} />
      </div>
    );
  }

  return (
    <section aria-labelledby="answer-keys-title">
      <header className="section-head">
        <div><h1 id="answer-keys-title" tabIndex={-1}>Đáp án bộ đề</h1><p>Chọn bộ đề để xem toàn bộ câu hỏi, lựa chọn và đáp án đúng.</p></div>
      </header>
      <div className="cards">
        {bank.map(deck => (
          <article className="card" key={deck.id}>
            <div className="card-top">
              <span className="tile"><Icon>✓</Icon></span>
              <div><h3>{deckName(deck)}</h3><p>{deck.name} · {deck.questions.length} câu</p></div>
            </div>
            <a className="button primary" href={`#dap-an/${deck.id}`} aria-label={`Xem đáp án bộ đề ${deck.number}`}>Xem toàn bộ đáp án</a>
          </article>
        ))}
      </div>
    </section>
  );
}

const submissionDate = new Intl.DateTimeFormat('vi-VN', {dateStyle: 'short', timeStyle: 'short'});

function SubmissionStats({submission}) {
  const results = Object.values(submission.results);
  const correct = results.filter(result => result.correct === true).length;
  const wrong = results.filter(result => result.correct === false).length;
  const selfReview = results.length - correct - wrong;
  const skipped = submission.questionIds.length - results.length;

  return <p>{correct} đúng · {wrong} sai · {skipped} bỏ trống{selfReview > 0 && ` · ${selfReview} tự ôn`}</p>;
}

function StudyHistory({history, submissionId}) {
  const submission = history.find(item => item.id === submissionId);
  const category = categoryById.get(submission?.categoryId);
  if (submission && category) {
    const included = new Set(submission.questionIds);
    const questions = category.questions.filter(question => included.has(question.id));
    const results = new Map(Object.entries(submission.results));

    return (
      <div className="study">
        <section className="summary">
          <span className="pill">{submission.mode === 'on' ? 'Ôn câu sai' : 'Luyện tập'}</span>
          <h1 tabIndex={-1}>Kết quả {deckName(category).toLowerCase()}</h1>
          <time dateTime={submission.submittedAt}>{submissionDate.format(new Date(submission.submittedAt))}</time>
          <SubmissionStats submission={submission} />
          <a className="button outline" href="#lich-su">Về lịch sử làm bài</a>
        </section>
        <AnswerReview questions={questions} results={results} />
      </div>
    );
  }

  const entries = history.filter(item => categoryById.has(item.categoryId));
  return (
    <section className="study" aria-labelledby="history-title">
      <header className="section-head"><h1 id="history-title" tabIndex={-1}>Lịch sử làm bài</h1></header>
      {submissionId && <p className="card history-notice">Lượt làm bài này không có trên trình duyệt này.</p>}
      {entries.length === 0 ? (
        <p className="card">Các lượt làm bài và ôn câu sai sẽ xuất hiện ở đây sau khi bạn nộp.</p>
      ) : (
        <ol className="history-list">
          {entries.map(entry => {
            const deck = categoryById.get(entry.categoryId);
            const date = submissionDate.format(new Date(entry.submittedAt));
            return (
              <li className="card history-entry" key={entry.id}>
                <div>
                  <h2>{deckName(deck)}</h2>
                  <p>{entry.mode === 'on' ? 'Ôn câu sai' : 'Luyện tập'} · <time dateTime={entry.submittedAt}>{date}</time></p>
                  <SubmissionStats submission={entry} />
                </div>
                <a className="button outline" href={`#lich-su/${entry.id}`}
                  aria-label={`Xem kết quả ${deckName(deck)} lúc ${date}`}>Xem kết quả</a>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Study({category, mode, records, wrong, onSubmit}) {
  const review = mode === 'on';
  const [session, setSession] = useState(() => createSession(category, mode, records));

  function updateSession(next) {
    setSession(next);
    saveDraft(category.id, mode, next);
  }

  function pick(picks, selected) {
    const next = selectAnswer(session, picks, selected);
    updateSession(next);
    if (next.index !== session.index) window.scrollTo(0, 0);
  }

  function jump(index) {
    if (index === session.index) return;
    updateSession({...session, index});
    window.scrollTo(0, 0);
  }

  function navigate(direction) {
    const index = session.index + direction;
    if (index < 0) return;

    const answers = new Map(session.answers);
    const current = session.questions[session.index];
    if (direction > 0 && current.key === null && !answers.has(current.id)) {
      answers.set(current.id, []);
    }

    if (index === session.questions.length) {
      const results = gradeSession({questions: session.questions, answers});
      onSubmit(category.id, mode, {questions: session.questions, results});
      updateSession({...session, answers, results});
    } else {
      updateSession({...session, answers, index});
    }
    window.scrollTo(0, 0);
  }

  function restart() {
    updateSession(createSession(category, mode, records, true));
    window.scrollTo(0, 0);
  }

  return (
    <div className={session.results ? 'study' : 'study active-study'}>
      {session.results ? (
        <Summary session={session} category={category} review={review} wrong={wrong} onRestart={restart} />
      ) : (
        <>
          <header className="study-head">
            <div>
              <span className={review ? 'pill needs' : 'pill'}>{review ? 'Ôn câu sai' : 'Luyện tập'}</span>
              <h1 tabIndex={-1}>{deckName(category)}</h1><p>{category.name}</p>
              <p>Đáp án sẽ hiện sau khi bạn nộp bài.</p>
            </div>
            <a className="button outline" href={review ? '#cau-sai' : '#bo-de'}>{review ? 'Sổ câu sai' : 'Danh mục'}</a>
          </header>
          <div className="study-workspace">
            <div className="study-question">
              <Quiz key={session.questions[session.index].id} session={session} onPick={pick} onNavigate={navigate} />
            </div>
            <QuestionNavigator session={session} onJump={jump} />
          </div>
        </>
      )}
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [progress, setProgress] = useState(readProgress);
  const main = useRef(null);
  const {page, mode, category, submissionId} = route;
  const counts = Object.fromEntries(bank.map(deck => [deck.id, categoryCounts(deck, progress.records)]));
  const seen = Object.values(counts).reduce((total, count) => total + count.seen, 0);
  const wrong = Object.values(counts).reduce((total, count) => total + count.wrong, 0);

  useEffect(() => {
    function handleLocation() {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    }

    function handleStorage(event) {
      if (event.key !== progressKey && event.key !== null) return;
      const restored = readProgress();
      if (restored.canSave) setProgress(restored);
    }

    window.addEventListener('hashchange', handleLocation);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('hashchange', handleLocation);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!mode) main.current?.querySelector('h1')?.focus({preventScroll: true});
  }, [page, mode, category, submissionId]);

  function record(categoryId, studyMode, submission) {
    setProgress(saveSubmission(progress, categoryId, studyMode, submission));
  }

  let content;
  if (mode) {
    content = <Study key={`${mode}/${category.id}`} category={category} mode={mode} records={progress.records}
      wrong={counts[category.id].wrong} onSubmit={record} />;
  } else if (page === 'lich-su') {
    content = <StudyHistory key={submissionId ?? 'list'} history={progress.history} submissionId={submissionId} />;
  } else if (page === 'dap-an') {
    content = <AnswerKeys key={category?.id ?? 'list'} category={category} />;
  } else {
    content = <Catalog page={page} counts={counts} seen={seen} wrong={wrong} />;
  }

  return (
    <div className="layout">
      <Sidebar page={page} category={category} wrong={wrong} />
      <main className="main" ref={main}>
        <header className="topbar">
          <span>Ôn tập / <span className="crumb">{navigation.find(({id}) => id === page).label}</span></span>
          <a className="top-link" href={driveFolder} target="_blank" rel="noopener noreferrer">Thư mục Drive</a>
        </header>
        {!progress.canSave && (
          <p className="storage-alert" role="status">Trình duyệt đang chặn lưu dữ liệu. Tiến độ sẽ chỉ tồn tại khi trang còn mở.</p>
        )}
        {content}
      </main>
    </div>
  );
}

