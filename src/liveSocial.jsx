import React,{useEffect,useState,useCallback,useRef} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {supabase} from './lib/supabase.js';
import {useAuth} from './session.js';
import {useFriends} from './friendsStore.js';
import {QuizRunner} from './quizRunner.jsx';
import {ConfirmDialog, PageSkeleton, Select } from './ui.jsx';
import {XCircle, Ban, Search, Plus, Users, UsersRound, LockKeyhole, Send, MessageSquare} from 'lucide-react';
import { formatDate, formatDateTime } from './dates.js';
const Btn=({children,...props})=><button type="button" className="btn primary" {...props}>{children}</button>;
// question_set (it holds the answer key) is not readable by clients; questions come from get_study_challenge_questions().
const CHALLENGE_COLUMNS='id,creator_id,opponent_id,title,creator_score,opponent_score,created_at,difficulty,time_limit_minutes,creator_finished_at,opponent_finished_at,declined_at,question_count';
function useRows(table,query,columns='*'){
 const {user}=useAuth();const [rows,setRows]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 const refresh=useCallback(async()=>{if(!supabase||!user?.id){setBusy(false);return;}const {data,error}=await query(supabase.from(table).select(columns));if(error)setError(error.message);else{setRows(data||[]);setError('');}setBusy(false);},[table,user?.id,query,columns]);
 useEffect(()=>{refresh();const t=setInterval(refresh,5000);return()=>clearInterval(t)},[refresh]);
 return {rows,error,busy,refresh};
}
const time=s=>formatDateTime(s);
function FocusTimer(){
 const [seconds,setSeconds]=useState(25*60),[running,setRunning]=useState(false);
 useEffect(()=>{if(!running)return;const id=setInterval(()=>setSeconds(n=>{if(n<=1){setRunning(false);return 0;}return n-1;}),1000);return()=>clearInterval(id)},[running]);
 return <div className="sr-timer"><h3>Focus timer</h3>
  <p className="sr-timer-clock" role="timer" aria-label="Focus timer">{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</p>
  <div className="sr-timer-actions"><Btn onClick={()=>setRunning(v=>!v)}>{running?'Pause':seconds===0?'Done':'Start'}</Btn><button type="button" className="btn outline" onClick={()=>{setRunning(false);setSeconds(25*60)}}>Reset</button></div>
  <small className="muted">This timer is personal to your browser.</small></div>;
}
const initials=n=>String(n||'S').slice(0,2).toUpperCase();
function RoomCard({room,count,mine,host,onOpen,onJoin}){
 return <article className="panel sr-card">
  <div className="sr-card-top"><div className="sr-icon" aria-hidden="true"><UsersRound size={20}/></div><div className="sr-badges">{host&&<span className="status-pill active">Host</span>}{mine&&!host&&<span className="status-pill info">Joined</span>}</div></div>
  <h3>{room.name}</h3><p className="sr-topic">{room.topic||'Open study discussion'}</p>
  <div className="sr-card-foot"><span className="sr-count"><Users size={14}/>{count} {count===1?'member':'members'}</span>
   {mine?<button type="button" className="btn primary" onClick={onOpen}>Open room</button>:<button type="button" className="btn outline" onClick={onJoin}>Join room</button>}</div>
 </article>;
}
export function LiveStudyRooms(){
 const {user}=useAuth(),nav=useNavigate();const [name,setName]=useState(''),[topic,setTopic]=useState(''),[error,setError]=useState('');
 const [creating,setCreating]=useState(false),[saving,setSaving]=useState(false),[search,setSearch]=useState(''),[view,setView]=useState('all');
 const query=useCallback(q=>q.order('created_at',{ascending:false}),[]);
 const {rows,busy,error:loadError}=useRows('study_rooms_live',query);
 const [members,setMembers]=useState([]);
 useEffect(()=>{if(!supabase||!user)return;const load=()=>supabase.from('study_room_members_live').select('room_id,user_id').then(({data})=>setMembers(data||[]));load();const t=setInterval(load,5000);return()=>clearInterval(t)},[user?.id,rows.length]);
 async function create(e){e.preventDefault();if(saving)return;setSaving(true);setError('');const {data,error}=await supabase.from('study_rooms_live').insert({name:name.trim(),topic:topic.trim(),owner_id:user.id}).select('id').single();setSaving(false);if(error)setError(error.message);else nav('/study-rooms/'+data.id);}
 async function join(id){const {error}=await supabase.from('study_room_members_live').insert({room_id:id,user_id:user.id});if(error&&error.code!=='23505')setError(error.message);else nav('/study-rooms/'+id);}
 const isMine=r=>r.owner_id===user?.id||members.some(m=>m.room_id===r.id&&m.user_id===user?.id);
 const countOf=r=>members.filter(m=>m.room_id===r.id).length;
 const needle=search.trim().toLowerCase();
 const matches=rows.filter(r=>!needle||(r.name||'').toLowerCase().includes(needle)||(r.topic||'').toLowerCase().includes(needle));
 const mine=matches.filter(isMine),others=matches.filter(r=>!isMine(r));
 const myTotal=rows.filter(isMine).length;
 const card=r=><RoomCard key={r.id} room={r} count={countOf(r)} mine={isMine(r)} host={r.owner_id===user?.id} onOpen={()=>nav('/study-rooms/'+r.id)} onJoin={()=>join(r.id)}/>;
 return <>
  <div className="sr-toolbar">
   <label className="search-field"><Search size={16}/><input aria-label="Search rooms" placeholder="Search rooms or topics…" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <div className="segmented" role="group" aria-label="Room filter">{[['all','All rooms',rows.length],['mine','My rooms',myTotal]].map(([id,label,n])=><button type="button" key={id} className={view===id?'selected':''} aria-pressed={view===id} onClick={()=>setView(id)}>{label}<em>{n}</em></button>)}</div>
   <button type="button" className="btn primary" aria-expanded={creating} onClick={()=>setCreating(c=>!c)}><Plus size={16}/>{creating?'Close':'Create room'}</button>
  </div>
  {creating&&<form className="panel sr-create" onSubmit={create}><h3>Create a study room</h3>
   <div className="sr-create-fields"><label className="field-label">Room name<input className="field" placeholder="e.g. Finals prep group" required minLength={3} maxLength={80} value={name} autoFocus onChange={e=>setName(e.target.value)}/></label>
    <label className="field-label">Study topic (optional)<input className="field" placeholder="e.g. Data structures" maxLength={120} value={topic} onChange={e=>setTopic(e.target.value)}/></label></div>
   <div className="form-actions"><button type="button" className="btn outline" onClick={()=>setCreating(false)}>Cancel</button><button className="btn primary" type="submit" disabled={saving}>{saving?'Creating…':'Create room'}</button></div></form>}
  {(error||loadError)&&<p className="notice error" role="alert">{error||loadError}</p>}
  {busy?<PageSkeleton cards/>:rows.length===0?<div className="panel empty-state"><UsersRound size={32}/><b>No rooms yet</b><p>Create the first room and invite classmates to study together.</p>{!creating&&<button type="button" className="btn primary" onClick={()=>setCreating(true)}><Plus size={16}/>Create room</button>}</div>
   :matches.length===0?<div className="panel empty-state"><Search size={32}/><b>No rooms match your search</b><p>Try a different name or topic.</p></div>
   :<>
    {(view==='all'||view==='mine')&&<section className="sr-section" aria-labelledby="sr-mine"><h3 id="sr-mine" className="sr-heading">My rooms<em>{mine.length}</em></h3>{mine.length?<div className="sr-grid">{mine.map(card)}</div>:<p className="muted sr-none">You have not joined any rooms{needle?' that match':''} yet.</p>}</section>}
    {view==='all'&&<section className="sr-section" aria-labelledby="sr-discover"><h3 id="sr-discover" className="sr-heading">Discover rooms<em>{others.length}</em></h3>{others.length?<div className="sr-grid">{others.map(card)}</div>:<p className="muted sr-none">You are in every room{needle?' that matches':''}. Create a new one to start another group.</p>}</section>}
   </>}
 </>;
}
export function LiveRoomDetail(){
 const {id}=useParams(),{user}=useAuth(),nav=useNavigate();const [room,setRoom]=useState(null),[members,setMembers]=useState([]),[messages,setMessages]=useState([]),[text,setText]=useState(''),[error,setError]=useState('');const [names,setNames]=useState({});const [loaded,setLoaded]=useState(false),[sending,setSending]=useState(false);const bottom=useRef(null), messageList=useRef(null), follow=useRef(true);
 const load=useCallback(async()=>{if(!supabase||!user)return;
  const [r,m,c]=await Promise.all([supabase.from('study_rooms_live').select('*').eq('id',id).maybeSingle(),supabase.from('study_room_members_live').select('*').eq('room_id',id),supabase.from('study_room_messages_live').select('*').eq('room_id',id).order('created_at',{ascending:false}).limit(200)]);
  if(r.error)setError(r.error.message);else setRoom(r.data);if(!m.error)setMembers(m.data||[]);if(!c.error)setMessages((c.data||[]).slice().reverse());setLoaded(true);
 },[id,user?.id]);
 useEffect(()=>{load();if(!supabase||!user)return;const channel=supabase.channel('patch52-room:'+id).on('postgres_changes',{event:'*',schema:'public',table:'study_room_messages_live',filter:'room_id=eq.'+id},load).on('postgres_changes',{event:'*',schema:'public',table:'study_room_members_live',filter:'room_id=eq.'+id},load).subscribe();const t=setInterval(load,2500);return()=>{clearInterval(t);supabase.removeChannel(channel)}},[load,id,user?.id]);
 useEffect(()=>{const ids=[...new Set([...members.map(m=>m.user_id),...messages.map(m=>m.author_id)])];if(!ids.length||!supabase)return;
  let active=true;supabase.from('profiles').select('id,display_name,username').in('id',ids).then(({data})=>{if(active&&data)setNames(Object.fromEntries(data.map(p=>[p.id,p.display_name||p.username||'Student'])))});return()=>{active=false}},[members,messages]);
 const member=members.some(m=>m.user_id===user?.id);
 useEffect(()=>{const el=messageList.current;if(el&&follow.current)el.scrollTop=el.scrollHeight},[messages.at(-1)?.id,member]);
 async function send(e){e.preventDefault();if(!text.trim()||sending)return;setSending(true);try{const {error}=await supabase.from('study_room_messages_live').insert({room_id:id,author_id:user.id,body:text.trim()});if(error)setError(error.message);else{follow.current=true;setText('');load();}}catch(e){setError(e.message||'Unable to send message');}finally{setSending(false);}}
 async function join(){const {error}=await supabase.from('study_room_members_live').insert({room_id:id,user_id:user.id});if(error&&error.code!=='23505')setError(error.message);else load();}
 async function leave(){const {error}=await supabase.from('study_room_members_live').delete().eq('room_id',id).eq('user_id',user.id);if(error)setError(error.message);else nav('/study-community?tab=rooms');}
 const [confirmDelete,setConfirmDelete]=useState(false),[deleting,setDeleting]=useState(false);
 async function del(){if(deleting)return;setDeleting(true);setConfirmDelete(false);try{const {error}=await supabase.from('study_rooms_live').delete().eq('id',id).eq('owner_id',user.id);if(error)setError(error.message);else nav('/study-community?tab=rooms');}catch(e){setError(e.message||'Unable to delete room');}finally{setDeleting(false);}}
 if(!room)return error||loaded?<div className="panel empty-state" role="alert"><UsersRound size={32}/><b>{error||"This room is unavailable."}</b><Link className="btn outline" to="/study-community?tab=rooms">Back to rooms</Link></div>:<PageSkeleton cards/>;
 const host=room.owner_id===user.id;
 const action=!member?null:host
  ?<button type="button" className="btn outline danger-text" disabled={deleting} onClick={()=>setConfirmDelete(true)}>{deleting?'Deleting…':'Delete room'}</button>
  :<button type="button" className="btn outline" onClick={leave}>Leave room</button>;
 return <><div className="section-title"><div><h2>{room.name}</h2><p>{room.topic||'Study together'} · {members.length} {members.length===1?'member':'members'}</p></div>{action}</div>
  {error&&<p className="notice error" role="alert">{error}</p>}
  {!member?<div className="panel empty-state sr-gate"><LockKeyhole size={32}/><b>Join to see the conversation</b><p>Join this room to read messages, chat with members and use the shared focus timer.</p><Btn onClick={join}>Join room</Btn></div>:
  <div className="sr-detail">
   <section className="panel sr-chat" aria-label="Room chat">
    <div className="sr-chat-head"><b><MessageSquare size={16}/>Room chat</b><small><i className="live-dot" aria-hidden="true"/>Updates automatically</small></div>
    <div ref={messageList} className="patch52-room-messages sr-messages" onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<80}} role="log" aria-label="Room messages">{messages.length===0?<p className="muted sr-empty">No messages yet. Say hello!</p>:messages.map((m,i)=>{const own=m.author_id===user.id;const name=own?'You':names[m.author_id]||'Student';const date=formatDate(m.created_at);const newDay=i===0||formatDate(messages[i-1].created_at)!==date;const grouped=!newDay&&messages[i-1].author_id===m.author_id;return <React.Fragment key={m.id}>{newDay&&<div className="patch52-chat-date">{date}</div>}<div className={'patch52-message '+(own?'own':'other')}>{!grouped?<span className="avatar sm">{initials(name)}</span>:<span className="avatar-gap" aria-hidden="true"/>}<div className="patch52-message-content">{!grouped&&<small>{name}</small>}<p>{m.body}</p><small>{time(m.created_at)}</small></div></div></React.Fragment>})}<div ref={bottom}/></div>
    <form onSubmit={send} className="sr-compose"><input className="field" placeholder="Message your study group…" aria-label="Message" maxLength={1000} value={text} onChange={e=>setText(e.target.value)}/><button className="btn primary" type="submit" disabled={sending||!text.trim()}><Send size={16}/>{sending?'Sending…':'Send'}</button></form>
   </section>
   <aside className="sr-side">
    <section className="panel" aria-label="Members"><h3 className="sr-heading">Members<em>{members.length}</em></h3>
     <ul className="sr-members">{members.map(m=>{const nm=m.user_id===user.id?'You':names[m.user_id]||'Student';return <li key={m.user_id}><span className="avatar sm">{initials(nm)}</span><span className="sr-member-name">{nm}</span>{m.user_id===room.owner_id&&<span className="status-pill active">Host</span>}</li>})}</ul></section>
    <section className="panel"><FocusTimer/></section>
   </aside>
  </div>}
  {confirmDelete&&<ConfirmDialog title="Delete study room?" body="This permanently removes the room and its messages." confirmLabel="Delete room" onCancel={()=>setConfirmDelete(false)} onConfirm={del}/>}</>;
}
export function LiveChallenges(){
 const {user}=useAuth();const friends=useFriends();const [opponent,setOpponent]=useState(''),[title,setTitle]=useState('Study quiz battle'),[error,setError]=useState(''),[materials,setMaterials]=useState([]),[materialId,setMaterialId]=useState(''),[generating,setGenerating]=useState(false),[difficulty,setDifficulty]=useState('medium'),[count,setCount]=useState(5),[limit,setLimit]=useState(0),[tab,setTab]=useState('active'),[pendingAction,setPendingAction]=useState(null),[actionBusy,setActionBusy]=useState(false);
 const query=useCallback(q=>q.or('creator_id.eq.'+user.id+',opponent_id.eq.'+user.id).order('created_at',{ascending:false}),[user?.id]);
 const {rows,error:loadError,refresh}=useRows('study_challenges_live',query,CHALLENGE_COLUMNS);
 const people=friends.friends.map(x=>x.person).filter(p=>p.id&&p.id!==user?.id&&!String(p.id).startsWith('sample:'));
 useEffect(()=>{if(!supabase||!user?.id)return;let active=true;supabase.from('materials').select('*').eq('owner_id',user.id).then(({data,error})=>{if(!active)return;if(error)setError(error.message);else setMaterials(data||[])});return()=>{active=false}},[user?.id]);
 async function manage(){if(!pendingAction||actionBusy)return;setActionBusy(true);setError('');const {error}=await supabase.rpc('manage_pending_challenge',{p_challenge_id:pendingAction.id,p_action:pendingAction.action});if(error)setError(error.message);else await refresh();setActionBusy(false);setPendingAction(null);}
 async function create(e){e.preventDefault();if(!materialId||!opponent||generating)return;setGenerating(true);setError('');
 try{
  const {data:generated,error:aiError}=await supabase.functions.invoke('generate-challenge',{body:{materialId,difficulty,questionCount:count}});
  if(aiError)throw new Error(generated?.error||aiError.message||'Could not generate questions');
  if(generated?.error)throw new Error(generated.error);
  if(!Array.isArray(generated?.questions)||generated.questions.length!==count)throw new Error('AI returned an invalid quiz.');
  const {error:saveError}=await supabase.from('study_challenges_live').insert({creator_id:user.id,opponent_id:opponent,title:title.trim(),question_set:generated.questions,difficulty,time_limit_minutes:limit});
  if(saveError)throw saveError;refresh();
 }catch(err){setError(err.message||'Challenge creation failed.')}finally{setGenerating(false)}}
 return <><div className="section-title"><div><h1>Challenges</h1><p>Challenge a friend using AI questions generated from your uploaded study material.</p></div></div>
 <form className="panel form-panel" onSubmit={create}><h3>Challenge a friend</h3>
 <input className="field" aria-label="Challenge title" value={title} maxLength={100} minLength={3} onChange={e=>setTitle(e.target.value)} required/>
 <label className="field-label" htmlFor="challenge-material">Study material</label><Select id="challenge-material" value={materialId} onChange={e=>setMaterialId(e.target.value)} required><option value="">Choose an uploaded material</option>{materials.map(m=><option key={m.id} value={m.id}>{m.title||m.name||'Untitled material'}</option>)}</Select>
 {materials.length===0&&<p>No uploaded materials found. <Link to="/materials/upload">Upload a material</Link> first.</p>}
 <div className="form-row"><label>Difficulty <Select value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></Select></label><label>Questions <Select value={count} onChange={e=>setCount(Number(e.target.value))}>{[5,10,15,20].map(n=><option key={n} value={n}>{n}</option>)}</Select></label><label>Time limit <Select value={limit} onChange={e=>setLimit(Number(e.target.value))}>{[0,5,10,15,20,30,45,60].map(n=><option key={n} value={n}>{n?n+' minutes':'No limit'}</option>)}</Select></label></div>
 <label className="field-label" htmlFor="challenge-friend">Opponent</label><Select id="challenge-friend" value={opponent} onChange={e=>setOpponent(e.target.value)} required><option value="">Choose a friend</option>{people.map(p=><option value={p.id} key={p.id}>{p.displayName||p.username}</option>)}</Select>
 {people.length===0&&<p>No connected friends yet. <Link to="/friends">Find friends</Link> first.</p>}
 <button type="submit" className="btn primary" disabled={!opponent||!materialId||generating}>{generating?'Generating questions…':'Generate & send challenge' }</button></form>
 {(error||loadError)&&<p className="notice error" role="alert">{error||loadError}</p>}
 <div className="sr-toolbar"><div className="segmented" role="group" aria-label="Challenge filter">{[['active','Active'],['history','History']].map(([id,label])=><button type="button" key={id} className={tab===id?'selected':''} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div><Link className="btn outline" to="/challenges/leaderboard">Challenge leaderboard</Link></div>
 <div className="panel list-panel">{rows.filter(c=>tab==='history'?(c.declined_at!=null||(c.creator_score!=null&&c.opponent_score!=null)):(!c.declined_at&&(c.creator_score==null||c.opponent_score==null))).length===0?<p style={{padding:20}}>No challenges yet.</p>:rows.filter(c=>tab==='history'?(c.declined_at!=null||(c.creator_score!=null&&c.opponent_score!=null)):(!c.declined_at&&(c.creator_score==null||c.opponent_score==null))).map(c=><div className="generic-row" key={c.id}><div><b>{c.title}</b><small>{c.creator_id===user.id?'You challenged a friend':'A friend challenged you'} · {time(c.created_at)}</small><p><small>{c.difficulty||'medium'} · {c.question_count} questions · {c.time_limit_minutes?c.time_limit_minutes+' min':'Untimed'}</small></p>{c.declined_at&&<p><b>Declined</b></p>}<p>{c.creator_score==null?'Creator pending':'Creator: '+c.creator_score+'/'+c.question_count} · {c.opponent_score==null?'Opponent pending':'Opponent: '+c.opponent_score+'/'+c.question_count}</p></div><div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{!c.declined_at&&<Link className="btn primary" to={'/challenges/'+c.id+'/play'}>{c.creator_score!=null&&c.opponent_score!=null?'Results':'Play'}</Link>}{!c.declined_at&&c.creator_score==null&&c.opponent_score==null&&(c.creator_id===user.id?<button type="button" className="btn outline" onClick={()=>setPendingAction({id:c.id,action:'cancel',title:c.title})}>Cancel</button>:<button type="button" className="btn outline" onClick={()=>setPendingAction({id:c.id,action:'decline',title:c.title})}>Decline</button>)}</div></div>)}</div>
 {pendingAction&&<ConfirmDialog icon={pendingAction.action==='cancel'?XCircle:Ban} title={pendingAction.action==='cancel'?'Cancel this challenge?':'Decline this challenge?'} body={pendingAction.action==='cancel'?'“'+pendingAction.title+'” will be withdrawn and removed from both participants’ challenge lists. This cannot be undone.':'“'+pendingAction.title+'” will be declined. The sender will be notified, and the challenge will move to History.'} confirmLabel={actionBusy?'Processing…':pendingAction.action==='cancel'?'Cancel challenge':'Decline challenge'} onCancel={()=>{if(!actionBusy)setPendingAction(null)}} onConfirm={manage}/>}
 </>;
}
export function LiveChallengePlay(){
 const {id}=useParams(),{user}=useAuth();const [challenge,setChallenge]=useState(null),[error,setError]=useState(''),[result,setResult]=useState(null),[qs,setQs]=useState(null);
 useEffect(()=>{if(!challenge||challenge.declined_at||qs)return;let active=true;supabase.rpc('get_study_challenge_questions',{p_challenge_id:id}).then(({data,error})=>{if(!active)return;if(error)setError(error.message);else setQs(data)});return()=>{active=false}},[id,challenge?.id,challenge?.declined_at,qs]);
 useEffect(()=>{let active=true;const refresh=()=>supabase.from('study_challenges_live').select(CHALLENGE_COLUMNS).eq('id',id).maybeSingle().then(({data,error})=>{if(!active)return;if(error)setError(error.message);else if(data)setChallenge(data);});refresh();const timer=setInterval(refresh,4000);return()=>{active=false;clearInterval(timer)}},[id]);
 if(error)return <p className="notice error">{error}</p>;
 if(!challenge)return <p>Loading challenge…</p>;
 if(challenge.declined_at)return <div className="panel"><h3>Challenge declined</h3><Link to="/challenges">Back to challenges</Link></div>;
 if(!qs)return <p>Loading challenge…</p>;
 const total=qs.questions.length;
 const mine=challenge.creator_id===user.id?'creator_score':'opponent_score';
 async function finish(answers){const {data,error}=await supabase.rpc('submit_study_challenge',{p_challenge_id:id,p_answers:answers});if(error)setError(error.message);else{setResult(data.score);setChallenge(c=>({...c,[mine]:data.score}));}}
 return <><div className="section-title"><div><h2>{challenge.title}</h2><p>{total} questions · {challenge.difficulty||'medium'} · {challenge.time_limit_minutes?challenge.time_limit_minutes+' minute limit':'Untimed'}</p></div><Link to="/challenges">Back to challenges</Link></div>
 {result!==null||challenge[mine]!==null?<div className="panel"><h3>Your score: {result??challenge[mine]} / {total}</h3><p>{challenge.creator_score!=null&&challenge.opponent_score!=null?('Final result: '+challenge.creator_score+'–'+challenge.opponent_score+' · '+(challenge.creator_score===challenge.opponent_score?'Draw':(challenge.creator_score>challenge.opponent_score?challenge.creator_id:challenge.opponent_id)===user.id?'You won!':'Your friend won.')):'Waiting for the other participant. This page updates automatically.'}</p></div>:<ChallengeTimedQuiz key={challenge.id} challenge={challenge} questions={qs.questions} remainingSeconds={qs.remaining_seconds} onFinish={finish}/>}</>;
}

function ChallengeTimedQuiz({challenge,questions,remainingSeconds,onFinish}){
 // The server starts the clock when the questions are first opened and enforces it when the answers are submitted.
 const initial=remainingSeconds??challenge.time_limit_minutes*60;
 const [remaining,setRemaining]=useState(initial);

 useEffect(()=>{if(!challenge.time_limit_minutes)return;const start=Date.now();const timer=setInterval(()=>{const left=Math.max(0,initial-Math.floor((Date.now()-start)/1000));setRemaining(left);if(left===0)clearInterval(timer)},1000);return()=>clearInterval(timer)},[challenge.id,challenge.time_limit_minutes,initial]);
 return <>{challenge.time_limit_minutes>0&&<p role="timer" style={{fontWeight:700}}>Time remaining: {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</p>}<QuizRunner qs={questions} label="FRIEND CHALLENGE" exitTo="/challenges" timeLimitSeconds={challenge.time_limit_minutes*60} onFinish={onFinish}/></>;
}
export function ChallengeLeaderboard(){
 const [rows,setRows]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;supabase.rpc('knoxia_challenge_leaderboard').then(({data,error})=>{if(!active)return;if(error)setError(error.message);else setRows(data||[]);setLoading(false)});return()=>{active=false}},[]);
 return <><div className="section-title"><div><h2>Challenge leaderboard</h2><p>XP from completed challenges, wins and draws. Real accounts only.</p></div><Link to="/challenges">Back to challenges</Link></div>
 {error&&<p className="notice error" role="alert">{error}</p>}
 {loading?<p>Loading rankings…</p>:<div className="panel"><table style={{width:'100%',textAlign:'left'}}><thead><tr><th>Rank</th><th>Student</th><th>Played</th><th>Wins</th><th>Draws</th><th>Accuracy</th><th>Challenge XP</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.user_id}><td>#{i+1}</td><td>{r.display_name}</td><td>{r.played}</td><td>{r.wins}</td><td>{r.draws}</td><td>{r.accuracy??0}%</td><td>{r.challenge_xp}</td></tr>)}</tbody></table>{!rows.length&&<p>No challenge attempts yet.</p>}</div>}</>;
}
