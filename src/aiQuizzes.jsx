import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Sparkles, RotateCcw, CheckCircle2, XCircle, ArrowLeft, Plus, Trash2, Play, BookOpen, Clock3 } from 'lucide-react';
import { SectionTitle, ConfirmDialog, Select } from './ui.jsx';
import { useMaterials, useErrorToast } from './materials.jsx';
import { getFile } from './files.js';
import { useQuizLibrary } from './quizzes.js';
import { getSession } from './session.js';
import { supabase } from './lib/supabase.js';
import { formatDate, formatDateTime } from './dates.js';

const normalize = (s) => String(s ?? '').normalize('NFKC').toLocaleLowerCase().replace(/[.,!?;:]+$/g, '').replace(/\s+/g, ' ').trim();
const correct = (q, response) => q.type === 'identification'
  ? normalize(response) !== '' && normalize(response) === normalize(q.answer)
  : Number.isInteger(response) && response === q.answer;
const titleOf = (quiz) => quiz?.title || 'AI Quiz';
const message = (e) => e?.message || 'Something went wrong. Please try again.';
const api = async (operation) => {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Please sign in again.');
  return operation(user.id);
};
const read = async (query) => {
  const { data, error } = await query;
  if (error) throw error;
  return data;
};
const scoreOf = (qs, answers) => qs.reduce((n, q, i) => n + Number(correct(q, answers[i])), 0);
const kind = (q) => q.type === 'mcq' ? 'Multiple choice' : q.type === 'tf' ? 'True or false' : 'Identification';

const fmtDay = formatDate;
const fmtDateTime = formatDateTime;

export default function AIQuizzes() {
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const { id, attemptId } = useParams();
  const { items: materials } = useMaterials();
  const [quizzes, setQuizzes] = useState([]);
  const [quiz, setQuiz] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [attempt, setAttempt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(''); useErrorToast(err,'Unable to complete the quiz action. Please try again.');
  const [mode, setMode] = useState('material');
  const [materialId, setMaterialId] = useState(() => new URLSearchParams(search).get('material') || '');
  useEffect(() => {
    const selected = new URLSearchParams(search).get('material');
    if (selected) { setMode('material'); setMaterialId(selected); }
  }, [search]);
  const [paste, setPaste] = useState('');
  const [title, setTitle] = useState('');
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState('medium');
  const [types, setTypes] = useState(['mcq', 'tf', 'identification']);
  const [generated, setGenerated] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [sourceAttempt, setSourceAttempt] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  // Four views share this component: the list of all quizzes, the generator, a quiz session and its results.
  const isNew = pathname.replace(/\/+$/, '') === '/quizzes/ai/new';
  const isList = !id && !isNew;
  const practice=useQuizLibrary();
  const draftKey='knoxia-ai-draft:'+getSession()?.user?.id+':'+pathname;
  const isResults = !!id && pathname.includes('/results/');
  const isRetake = !!id && pathname.includes('/retake/');
  const isTaking = !!id && !isResults;
  const [exitTarget,setExitTarget]=useState(null);
  const questions = useMemo(() => {
    if (!quiz) return [];
    if (!isRetake || !sourceAttempt) return quiz.questions || [];
    const saved = sourceAttempt.answers || {};
    const snapshot = Array.isArray(saved.questions) ? saved.questions : (quiz.questions || []);
    const responses = Array.isArray(saved.responses) ? saved.responses : [];
    return snapshot.filter((q, i) => !correct(q, responses[i]));
  }, [quiz, isRetake, sourceAttempt]);
  const resultQuestions = Array.isArray(attempt?.answers?.questions) ? attempt.answers.questions : (quiz?.questions || []);
  const resultAnswers = Array.isArray(attempt?.answers?.responses) ? attempt.answers.responses : [];
  const missed = resultQuestions.filter((q, i) => !correct(q, resultAnswers[i])).length;
  const answered = answers.filter((a) => a !== null && a !== '' && a !== undefined).length;

  useEffect(() => {
    let active = true;
    setLoading(!isNew); setErr(''); setQuiz(null); setAttempt(null); setSourceAttempt(null);
    if (isNew) return () => { active = false; };
    api(async (userId) => {
      if (!id) {
        const list = await read(supabase.from('quizzes').select('id,title,questions,created_at').eq('owner_id', userId).order('created_at', { ascending: false }));
        if (active) setQuizzes(list || []);
      } else {
        const row = await read(supabase.from('quizzes').select('id,title,questions,created_at').eq('id', id).eq('owner_id', userId).single());
        if (active) setQuiz(row);
        if (attemptId) {
          const record = await read(supabase.from('quiz_attempts').select('id,quiz_id,score,total,answers,created_at').eq('id', attemptId).eq('quiz_id', id).eq('user_id', userId).single());
          if (active) { if (isResults) setAttempt(record); else setSourceAttempt(record); }
        }
      }
    }).catch((e) => { if (active) setErr(message(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, attemptId, isResults, isNew]);

  useEffect(() => {
    if (isTaking && quiz && (!isRetake || sourceAttempt)) {
      let saved;try{saved=JSON.parse(sessionStorage.getItem(draftKey))}catch{}
      setAnswers(saved?.signature===JSON.stringify(questions)?saved.answers:questions.map(()=>null)); setSubmitted(false);
    }
  }, [id, attemptId, quiz, sourceAttempt, isRetake]); // reset on each new session

  useEffect(()=>{if(isTaking&&questions.length&&answers.length===questions.length&&!submitted)try{sessionStorage.setItem(draftKey,JSON.stringify({signature:JSON.stringify(questions),answers}))}catch{}},[answers,questions,isTaking,submitted,draftKey]);
  useEffect(()=>{
    if(!isTaking||!answered||submitted)return;
    const guard=e=>{const a=e.target.closest?.('a[href]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target==='_blank')return;const u=new URL(a.href,location.href);if(u.origin!==location.origin||u.pathname===pathname)return;e.preventDefault();e.stopPropagation();setExitTarget(u.pathname+u.search+u.hash);};
    document.addEventListener('click',guard,true);return()=>document.removeEventListener('click',guard,true);
  },[isTaking,answered,submitted,pathname]);
  const loadAttempts = async (quizId) => {
    try {
      const data = await api((userId) => read(supabase.from('quiz_attempts').select('id,score,total,created_at').eq('quiz_id', quizId).eq('user_id', userId).order('created_at', { ascending: false }).limit(20)));
      setAttempts(data || []);
    } catch (e) { setErr(message(e)); }
  };
  useEffect(() => { if (quiz && !isRetake && !isResults) loadAttempts(quiz.id); }, [quiz?.id, isRetake, isResults]);

  const generate = async (e) => {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErr(''); setGenerated([]);
    try {
      let source = paste.trim();
      if (mode === 'material') {
        const m = materials.find((x) => x.id === materialId);
        if (!m) throw new Error('Choose an uploaded material.');
        const blob = await getFile(m.id);
        if (!blob) throw new Error('Original file unavailable. Re-upload the material first.');
        const extracted = await (await import('./extract.js')).extractMaterial(blob, m.type);
        source = extracted.text || '';
        if (extracted.pdfDoc?.destroy) await extracted.pdfDoc.destroy();
        if (extracted.scanned || !source.trim()) throw new Error('No readable text found in the document.');
      }
      if (source.length < 100) throw new Error('Provide at least 100 characters of study material.');
      if (!types.length) throw new Error('Choose at least one question type.');
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.functions.invoke('generate-quiz', {
        body: { text: source.slice(0, 28000), materialId: mode === 'material' ? materialId : null, count, difficulty, types },
      });
      if (error) {
        let detail = error.message;
        try { if (error.context?.json) detail = (await error.context.json()).error || detail; } catch { /* network error */ }
        throw new Error(detail);
      }
      if (!Array.isArray(data?.questions) || data.questions.length !== count) throw new Error(data?.error || 'The AI did not return the requested questions.');
      setGenerated(data.questions);
    } catch (e) { setErr(message(e)); } finally { setBusy(false); }
  };
  const save = async () => {
    if (busy || !generated.length) return;
    setBusy(true); setErr('');
    try {
      const name = title.trim() || (mode === 'material' ? (materials.find((m) => m.id === materialId)?.name || 'Material') + ' AI Quiz' : 'My AI Quiz');
      const saved = await api((userId) => read(supabase.from('quizzes').insert({
        owner_id: userId, title: name.slice(0, 120), questions: generated,
      }).select('id').single()));
      nav('/quizzes/ai/' + saved.id);
    } catch (e) { setErr(message(e)); } finally { setBusy(false); }
  };
  const submit = async () => {
    if (busy || submitted || !questions.length) return;
    setBusy(true); setErr('');
    try {
      const score = scoreOf(questions, answers);
      const saved = await api((userId) => read(supabase.from('quiz_attempts').insert({
        quiz_id: id, user_id: userId, score, total: questions.length,
        answers: { responses: answers, questions, kind: isRetake ? 'missed' : 'full', fromAttempt: isRetake ? attemptId : null },
      }).select('id').single()));
      setSubmitted(true);try{sessionStorage.removeItem(draftKey)}catch{}
      nav('/quizzes/ai/' + id + '/results/' + saved.id);
    } catch (e) { setErr('Your attempt was not saved: ' + message(e)); }
    finally { setBusy(false); }
  };
  const removeQuiz = async () => {
    const target = toDelete; setToDelete(null);
    if (!target) return;
    setBusy(true); setErr('');
    try {
      await api((userId) => read(supabase.from('quizzes').delete().eq('id', target.id).eq('owner_id', userId)));
      setQuizzes((prev) => prev.filter((q) => q.id !== target.id));
    } catch (e) { setErr(message(e)); } finally { setBusy(false); }
  };

  const heading = isList ? ['AI Quizzes', 'Every quiz you have generated from your study materials, in one place.']
    : isNew ? ['Generate an AI quiz', 'Turn a material or your own notes into a practice quiz with Gemini.']
    : isResults ? ['AI Quiz Results', quiz ? titleOf(quiz) : 'Your saved score and answer explanations']
    : [isRetake ? 'Retake missed questions' : 'AI Quiz Session', titleOf(quiz)];
  const headerAction = isList
    ? <div className="head-actions"><Link className="btn outline" to="/quizzes/attempts">History</Link><Link className="btn primary" to="/quizzes/ai/new"><Plus size={16} />Generate AI quiz</Link></div>
    : <Link className="btn outline" to="/quizzes/ai"><ArrowLeft size={16} />All AI quizzes</Link>;

  return <div className="aiq" style={{padding:0,margin:0,maxWidth:"none"}}>
    <SectionTitle title={heading[0]} subtitle={heading[1]} action={headerAction} />
    {loading && !isNew && <div className="panel aiq-status" role="status"><i className="spin" aria-hidden="true" /> Loading…</div>}
    

    {/* ===== All AI quizzes ===== */}
    {!loading && isList && (quizzes.length === 0
      ? <div className="panel empty-state aiq-empty"><BookOpen size={32} /><b>No AI quizzes yet</b><p>Generate your first quiz from an uploaded material or pasted notes.</p></div>
      : <div className="aiq-grid">{quizzes.map((q) => <article className="material-card aiq-card" key={q.id}>
        <div className="aiq-card-icon"><Sparkles size={18} /></div>
        <h3>{q.title}</h3>
        <p className="aiq-meta"><span>{q.questions?.length || 0} questions</span><span><Clock3 size={13} />{fmtDay(q.created_at)}</span></p>
        <div className="aiq-card-actions">
          <button type="button" className="btn primary" onClick={() => nav('/quizzes/ai/' + q.id)}><Play size={15} />Study</button>
          <button type="button" className="btn outline" disabled={busy} onClick={() => setToDelete(q)} aria-label={'Delete ' + q.title}><Trash2 size={15} />Delete</button>
        </div>
      </article>)}</div>)}

    {isList&&<section className="panel"><div className="aiq-practice-heading"><h3>Practice quizzes</h3><Link className="btn outline" to="/quizzes/create"><Plus size={16}/>Create practice quiz</Link></div>{practice.items?.map(q=><p key={q.id}><Link to={'/quizzes/'+q.id+'/take'}>{q.title}</Link></p>)}</section>}
    {/* ===== Generator ===== */}
    {isNew && <>
      <form className="panel aiq-form" onSubmit={generate}>
        <h3><Sparkles size={18} />Quiz source</h3>
        <div className="segmented" role="group" aria-label="Quiz source">
          <button type="button" className={mode === 'material' ? 'selected' : ''} aria-pressed={mode === 'material'} onClick={() => { setMode('material'); setGenerated([]); }}>My materials</button>
          <button type="button" className={mode === 'paste' ? 'selected' : ''} aria-pressed={mode === 'paste'} onClick={() => { setMode('paste'); setGenerated([]); }}>Paste notes</button>
        </div>
        {mode === 'material' ? <label className="ufield"><span>Source material</span>
          <Select value={materialId} onChange={(e) => { setMaterialId(e.target.value); setGenerated([]); }}>
            <option value="">Select a material</option>{materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
          {materials.length === 0 && <small className="muted">No materials yet. <Link className="link-btn" to="/materials/upload">Upload one</Link> or paste notes instead.</small>}
        </label> : <label className="ufield"><span>Study notes</span>
          <textarea rows="7" value={paste} maxLength={28000} placeholder="Paste at least 100 characters of notes…" onChange={(e) => { setPaste(e.target.value); setGenerated([]); }} />
          <small className="muted">{paste.trim().length} / 28,000 characters</small>
        </label>}
        <label className="ufield"><span>Quiz title (optional)</span>
          <input maxLength={120} value={title} placeholder="e.g. Software Engineering Finals" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="aiq-row">
          <label className="ufield"><span>Questions</span><Select value={count} onChange={(e) => { setCount(Number(e.target.value)); setGenerated([]); }}>{[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}</Select></label>
          <label className="ufield"><span>Difficulty</span><Select value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setGenerated([]); }}>{['easy', 'medium', 'hard'].map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}</Select></label>
        </div>
        <fieldset className="aiq-types"><legend>Question types</legend>
          <div className="check-list">{['mcq', 'tf', 'identification'].map((t) => <label key={t} className="check-inline">
            <input type="checkbox" checked={types.includes(t)} onChange={(e) => { setTypes((old) => e.target.checked ? [...old, t] : old.filter((x) => x !== t)); setGenerated([]); }} />{kind({ type: t })}
          </label>)}</div>
        </fieldset>
        <div className="form-actions"><button type="submit" disabled={busy} className="btn primary">{busy && !generated.length ? <><i className="spin" aria-hidden="true" />Generating…</> : <><Sparkles size={16} />Generate questions</>}</button></div>
      </form>
      {!!generated.length && <section className="panel aiq-preview">
        <div className="aiq-preview-head"><div><h3>Preview · {generated.length} questions</h3><p className="muted">Review the questions and answer keys before saving.</p></div>
          <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save quiz'}</button></div>
        {generated.map((q, i) => <div key={i} className="aiq-question">
          <small className="aiq-kind">{kind(q)} · {q.difficulty}</small><p className="aiq-q"><b>{i + 1}. {q.q}</b></p>
          {q.options?.map((o, k) => <p key={k} className={'aiq-key' + (k === q.answer ? ' right' : '')}>{String.fromCharCode(65 + k)}. {o}{k === q.answer ? ' ✓' : ''}</p>)}
          {q.type === 'identification' && <p className="aiq-key right"><b>Answer:</b> {q.answer}</p>}
          <p className="muted">{q.explanation}</p>
        </div>)}
      </section>}
    </>}

    {/* ===== Take / retake ===== */}
    {!loading && isTaking && quiz && (!isRetake || sourceAttempt) && <section className="panel aiq-session">
      <div className="aiq-session-top"><p className="muted">{questions.length} questions · {isRetake ? 'Incorrect and unanswered questions only' : 'Your answers are saved when you submit.'}</p>
        {!!questions.length && <span className="status-chip">{answered} of {questions.length} answered</span>}</div>
      {!questions.length ? <p>There are no missed questions to retake. Great work!</p> : <>
        {questions.map((q, i) => <div key={i} className="aiq-question">
          <small className="aiq-kind">{kind(q)} · {q.difficulty || 'medium'}</small><p className="aiq-q"><b>{i + 1}. {q.q}</b></p>
          {q.type === 'identification' ? <input className="field" placeholder="Type your answer" value={answers[i] ?? ''} onChange={(e) => setAnswers((a) => a.map((v, k) => k === i ? e.target.value : v))} /> :
            <div className="aiq-options">{q.options.map((option, k) => <label key={k} className={'aiq-option' + (answers[i] === k ? ' on' : '')}>
              <input type="radio" name={'ai-q-' + i} checked={answers[i] === k} onChange={() => setAnswers((a) => a.map((v, n) => n === i ? k : v))} /><span>{option}</span>
            </label>)}</div>}
        </div>)}
        <div className="form-actions"><button type="button" className="btn primary" disabled={busy || submitted} onClick={submit}>{busy ? 'Saving result…' : 'Submit and see results'}</button></div>
      </>}
    </section>}
    {!loading && isTaking && !isRetake && !!attempts.length && <section className="panel">
      <h3>Previous attempts</h3>
      <div>{attempts.map((a) => <div className="generic-row" key={a.id}>
        <div><b>{a.score} / {a.total}</b><small className="muted">{fmtDateTime(a.created_at)}</small></div>
        <button type="button" className="btn outline" onClick={() => nav('/quizzes/ai/' + id + '/results/' + a.id)}>View results</button>
      </div>)}</div>
    </section>}

    {/* ===== Results ===== */}
    {!loading && isResults && attempt && <>
      <section className="panel aiq-score">
        <div className="aiq-score-ring" aria-hidden="true"><b>{Math.round(attempt.score / Math.max(1, attempt.total) * 100)}%</b></div>
        <div className="aiq-score-copy"><h3>Score: {attempt.score} / {attempt.total}</h3>
          <p className="muted">{missed} incorrect or unanswered · Saved {fmtDateTime(attempt.created_at)}</p>
          <div className="aiq-card-actions">
            <button type="button" className="btn primary" onClick={() => nav('/quizzes/ai/' + id)}>Retake full quiz</button>
            {missed > 0 && <button type="button" className="btn outline" onClick={() => nav('/quizzes/ai/' + id + '/retake/' + attempt.id)}><RotateCcw size={15} />Retake {missed} missed</button>}
          </div></div>
      </section>
      <section className="panel aiq-session">
        {resultQuestions.map((q, i) => { const ok = correct(q, resultAnswers[i]); return <div key={i} className="aiq-question">
          <p className="aiq-q"><b>{i + 1}. {q.q}</b> <span className={'aiq-verdict ' + (ok ? 'ok' : 'bad')}>{ok ? <><CheckCircle2 size={14} />Correct</> : <><XCircle size={14} />Incorrect</>}</span></p>
          <p>Your answer: {q.type === 'identification' ? (resultAnswers[i] || 'Unanswered') : (q.options?.[resultAnswers[i]] || 'Unanswered')}</p>
          <p><b>Correct answer:</b> {q.type === 'identification' ? q.answer : q.options?.[q.answer]}</p>
          <p className="muted"><b>Explanation:</b> {q.explanation}</p>
        </div>; })}
      </section>
    </>}
    {exitTarget&&<ConfirmDialog title="Leave this quiz?" body="Your answers are saved in this tab. You can resume later." confirmLabel="Leave quiz" onCancel={()=>setExitTarget(null)} onConfirm={()=>{const target=exitTarget;setExitTarget(null);nav(target)}}/>}
    {toDelete && <ConfirmDialog icon={Trash2} title={`Delete "${toDelete.title}"?`} body="This removes the quiz and all of its saved attempts. This can't be undone." confirmLabel="Delete" onCancel={() => setToDelete(null)} onConfirm={removeQuiz} />}
  </div>;
}
