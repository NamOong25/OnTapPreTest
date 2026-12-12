import {useEffect, useRef, useState} from 'react';
import bank from './questions.json';
import {categoryCounts, createSession, gradeAnswer, progressKey, readProgress, saveAttempt} from './study.js';

const driveFolder = 'https://drive.google.com/drive/folders/1sDri7X9VX97Chp6vuSS6oSjr16JF4a8N';
const categoryById = new Map(bank.map(category => [category.id, category]));
const totalQuestions = bank.reduce((total, category) => total + category.questions.length, 0);
const navigation = [
  {id: 'tong-quan', label: 'Tổng quan', icon: '⌂'},
  {id: 'bo-de', label: 'Bộ đề', icon: '▤'},
  {id: 'cau-sai', label: 'Câu sai', icon: '↻'},
];

function readRoute() {
  const hash = window.location.hash.slice(1);
  const [mode, categoryId, extra] = hash.split('/');
  const category = categoryById.get(categoryId);
  if ((mode === 'luyen' || mode === 'on') && category && extra === undefined) {
    return {page: mode === 'on' ? 'cau-sai' : 'bo-de', mode, category};
  }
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
            aria-current={category?.id === deck.id ? 'page' : undefined}>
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
            ? `Bạn có ${wrong} câu cần ôn. Khi bạn trả lời đúng, câu đó sẽ tự rời danh sách cần ôn.`
            : 'Bạn chưa có câu nào cần ôn. Khi bạn trả lời sai, câu hỏi sẽ xuất hiện trong bộ đề tương ứng.'}</p>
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

function Feedback({question, result, elementRef}) {
  if (result.correct === null) {
    return <div tabIndex={-1} ref={elementRef} className="feedback neutral"><b>Tự đối chiếu</b><p>{question.note}</p></div>;
  }
  const letters = question.key.map(key => String.fromCharCode(65 + key)).join(', ');
  return (
    <div tabIndex={-1} ref={elementRef} className={result.correct ? 'feedback' : 'feedback error'}>
      <b>{result.correct ? 'Chính xác!' : 'Chưa đúng. Câu này đã được ghi vào sổ câu sai.'}</b>
      <p>Đáp án {letters}.</p>
      {question.note && <p>{question.note}</p>}
    </div>
  );
}

function Quiz({session, onCheck, onNavigate}) {
  const {index, questions, checked} = session;
  const question = questions[index];
  const result = checked.get(question.id);
  const [picks, setPicks] = useState([]);
  const heading = useRef(null);
  const feedback = useRef(null);
  const multi = (question.key?.length ?? 0) > 1;
  const isLast = index === questions.length - 1;
  const hint = question.key === null
    ? 'Câu tự ôn. Xem ghi chú để đối chiếu.'
    : multi ? 'Có thể chọn nhiều đáp án.' : 'Chọn một đáp án.';

  useEffect(() => {
    heading.current?.focus({preventScroll: true});
  }, []);

  useEffect(() => {
    if (result) feedback.current?.focus();
  }, [result]);

  function handleSubmit(event) {
    event.preventDefault();
    if (result || (question.key && picks.length === 0)) return;
    onCheck(question, picks);
  }

  function toggleChoice(index, selected) {
    if (multi) {
      setPicks(values => selected ? [...values, index] : values.filter(value => value !== index));
    } else {
      setPicks([index]);
    }
  }

  return (
    <>
      <div className="study-progress">
        <div className="progress-head"><strong>Câu {index + 1} / {questions.length}</strong><span>Câu {question.number} trong tài liệu</span></div>
        <ProgressBar value={index + 1} maximum={questions.length} label="Vị trí câu hỏi" />
      </div>
      <form className="quiz" onSubmit={handleSubmit}>
        <h2 id="question-title" ref={heading} tabIndex={-1}>{question.prompt}</h2>
        {question.code && <pre><code>{question.code}</code></pre>}
        <p className="hint" id="answer-hint">{hint}</p>
        <fieldset aria-labelledby="question-title" aria-describedby="answer-hint">
          {question.choices.map((choice, optionIndex) => {
            const chosen = (result?.picks ?? picks).includes(optionIndex);
            const expected = result && question.key?.includes(optionIndex);
            const status = expected ? 'is-correct' : result && chosen && question.key ? 'is-incorrect' : '';
            return (
              <label key={optionIndex} className={`answer ${status}`.trim()}>
                <input name="answer" type={multi ? 'checkbox' : 'radio'} value={optionIndex}
                  checked={chosen} disabled={Boolean(result)} onChange={event => toggleChoice(optionIndex, event.target.checked)} />
                <span className="letter" aria-hidden="true">{String.fromCharCode(65 + optionIndex)}</span>
                <span>{choice}{expected && <span className="sr-only"> (đáp án đúng)</span>}</span>
              </label>
            );
          })}
        </fieldset>
        {result && <Feedback question={question} result={result} elementRef={feedback} />}
        <div className="quiz-actions">
          <button type="button" className="button outline" onClick={() => onNavigate(-1)} disabled={index === 0}>Câu trước</button>
          <div className="right">
            {result ? (
              <button type="button" className="button primary" onClick={() => onNavigate(1)}>
                {isLast ? 'Xem kết quả' : 'Câu tiếp theo'}
              </button>
            ) : (
              <>
                <button type="button" className="button outline" onClick={() => onNavigate(1)}>
                  {isLast ? 'Kết thúc lượt' : 'Bỏ qua'}
                </button>
                <button type="submit" className="button primary" disabled={question.key !== null && picks.length === 0}>
                  {question.key === null ? 'Xem ghi chú' : 'Kiểm tra đáp án'}
                </button>
              </>
            )}
          </div>
        </div>
      </form>
    </>
  );
}

function Summary({session, category, review, wrong, onRestart}) {
  const results = [...session.checked.values()];
  const graded = results.filter(({correct}) => correct !== null).length;
  const correct = results.filter(({correct}) => correct === true).length;
  const title = results.length || !review ? 'Kết quả lượt luyện' : 'Chưa có câu sai trong bộ này';
  const resultHeading = useRef(null);

  useEffect(() => {
    resultHeading.current?.focus({preventScroll: true});
  }, []);

  return (
    <section className="summary">
      <span className="pill">{deckName(category)}</span>
      <h1 ref={resultHeading} tabIndex={-1}>{title}</h1>
      {results.length ? (
        <p>
          Đã xem {results.length} câu trong lượt này.
          {graded > 0 && ` Trả lời đúng ${correct} / ${graded} câu được chấm.`}
          {wrong > 0 ? ` Còn ${wrong} câu cần ôn lại trong bộ đề.` : ' Hiện bộ đề này không còn câu cần ôn.'}
        </p>
      ) : (
        <p>{review ? 'Các câu trả lời sai sẽ xuất hiện ở đây sau khi bạn làm bài.' : 'Bạn chưa nộp đáp án cho câu nào trong lượt này.'}</p>
      )}
      <div className="summary-actions">
        <a className="button primary" href={review ? '#cau-sai' : '#bo-de'}>{review ? 'Về sổ câu sai' : 'Về danh mục'}</a>
        {wrong > 0 && (review
          ? <button className="button warn" onClick={onRestart}>Ôn {wrong} câu sai</button>
          : <ReviewLink category={category} wrong={wrong} />)}
        {review
          ? <a className="button outline" href={`#luyen/${category.id}`}>Luyện cả bộ đề</a>
          : <button className="button outline" onClick={onRestart}>Làm lại bộ đề</button>}
      </div>
    </section>
  );
}

function Study({category, mode, records, wrong, onAttempt}) {
  const review = mode === 'on';
  const [session, setSession] = useState(() => createSession(category, mode, records));

  function check(question, picks) {
    const correct = gradeAnswer(question, picks);
    const checked = new Map(session.checked);
    checked.set(question.id, {picks, correct});
    setSession({...session, checked});
    onAttempt(category.id, question.id, picks, correct);
  }

  function navigate(direction) {
    const index = session.index + direction;
    if (index < 0) return;
    setSession(index === session.questions.length ? {...session, finished: true} : {...session, index});
    window.scrollTo(0, 0);
  }

  function restart() {
    setSession(createSession(category, mode, records, true));
    window.scrollTo(0, 0);
  }

  return (
    <div className="study">
      {session.finished ? (
        <Summary session={session} category={category} review={review} wrong={wrong} onRestart={restart} />
      ) : (
        <>
          <header className="study-head">
            <div>
              <span className={review ? 'pill needs' : 'pill'}>{review ? 'Ôn câu sai' : 'Luyện tập'}</span>
              <h1 tabIndex={-1}>{deckName(category)}</h1><p>{category.name}</p>
            </div>
            <a className="button outline" href={review ? '#cau-sai' : '#bo-de'}>{review ? 'Sổ câu sai' : 'Danh mục'}</a>
          </header>
          <Quiz key={session.questions[session.index].id} session={session} onCheck={check} onNavigate={navigate} />
        </>
      )}
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [progress, setProgress] = useState(readProgress);
  const main = useRef(null);
  const {page, mode, category} = route;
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
    if (!category) main.current?.querySelector('h1')?.focus({preventScroll: true});
  }, [page, category]);

  function record(categoryId, questionId, picks, correct) {
    setProgress(saveAttempt(progress, categoryId, questionId, picks, correct));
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
        {category ? (
          <Study key={`${mode}/${category.id}`} category={category} mode={mode} records={progress.records}
            wrong={counts[category.id].wrong} onAttempt={record} />
        ) : (
          <Catalog page={page} counts={counts} seen={seen} wrong={wrong} />
        )}
      </main>
    </div>
  );
}

