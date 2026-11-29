import React, { useEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { FolderInput, LogOut, ChevronDown, Check } from 'lucide-react';

/* Shared UI pieces used across pages. */
export function Button({children,variant='primary',icon:Icon,onClick,type='button',loading=false,disabled=false}) { return <button type={type} onClick={onClick} disabled={loading||disabled} aria-busy={loading} className={`btn ${variant}`}>{loading?<i className="spin" aria-hidden="true"/>:Icon&&<Icon size={16}/>}<span>{children}</span></button>; }

// Stand-in for data fetching: shows skeletons briefly until a real API is connected.
export function usePending(ms=450) { const [p,setP]=useState(true); useEffect(()=>{const t=setTimeout(()=>setP(false),ms);return()=>clearTimeout(t)},[ms]); return p; }

export function Skeleton({width='100%',height=16,radius=10,style={}}) {
  return <span className="skel kn-skeleton" aria-hidden="true" style={{display:'block',width,height,borderRadius:radius,flexShrink:0,...style}}/>;
}
export function PageSkeleton({cards=false}) {
  return <div className="kn-loading-page" role="status" aria-label="Loading page" aria-busy="true">
    <Skeleton width="min(240px,55%)" height={28}/>
    <Skeleton width="min(360px,75%)" height={16} style={{marginTop:12,marginBottom:24}}/>
    <div className={cards?'material-grid':'stats-grid'}>{Array.from({length:cards?6:4}).map((_,i)=><div className="kn-skeleton-surface" key={i}><Skeleton width="42%" height={16}/><Skeleton width="72%" height={12}/><Skeleton width="55%" height={12}/></div>)}</div>
  </div>;
}
export function DashboardSkeleton() {
  return <div className="kn-dashboard-skeleton" role="status" aria-label="Loading dashboard" aria-busy="true">
    <div className="kn-skeleton-hero">
      <div className="kn-skeleton-hero-copy">
        <Skeleton width="min(390px,90%)" height={42} radius={14}/>
        <Skeleton width="min(260px,75%)" height={18}/>
        <div style={{marginTop:24,maxWidth:450,width:'100%'}}><Skeleton width="100%" height={14}/><Skeleton width="100%" height={9} radius={20} style={{marginTop:12}}/></div>
        <div style={{display:'flex',flexWrap:'wrap',gap:12,marginTop:22}}><Skeleton width="min(190px,100%)" height={46}/><Skeleton width="min(145px,100%)" height={46}/></div>
      </div>
      <div className="kn-skeleton-hero-owl"><Skeleton width={240} height={210} radius={35}/></div>
    </div>
    <div className="kn-skeleton-dashboard-grid">
      {[0,1].map(k=><div className="kn-skeleton-surface" key={k}>
        <Skeleton width="45%" height={26}/><Skeleton width="65%" height={15} style={{marginBottom:20}}/>
        {[0,1,2].map(i=><div className="kn-skeleton-list-row" key={i}><Skeleton width={42} height={42} radius={12}/><div style={{flex:1}}><Skeleton width="60%" height={15}/><Skeleton width="42%" height={12} style={{marginTop:10}}/></div></div>)}
      </div>)}
    </div>
  </div>;
}

export function SectionTitle({title,subtitle,action}) { return <div className="section-title"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>; }

export function ConfirmDialog({title,body,confirmLabel,onConfirm,onCancel,icon:Icon=LogOut}) {
  const dialogRef=useRef(null); const titleId=useId(), bodyId=useId(); const cancelRef=useRef(null); const cancelFn=useRef(onCancel); cancelFn.current=onCancel;
  useEffect(()=>{
    const prev=document.activeElement; cancelRef.current&&cancelRef.current.focus();
    const key=e=>{
      if(e.key==='Escape')cancelFn.current();
      if(e.key==='Tab'){ const f=[...(dialogRef.current?.querySelectorAll('button:not(:disabled)')||[])]; if(!f.length)return;
        const first=f[0],last=f[f.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()} }
    };
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('keydown',key); prev&&prev.focus&&prev.focus()};
  },[]);
  return createPortal(<div className="dialog-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel()}}>
    <div ref={dialogRef} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId}>
      <div className="dialog-icon"><Icon size={20}/></div><h3 id={titleId}>{title}</h3><p id={bodyId}>{body}</p>
      <div className="dialog-actions"><button type="button" ref={cancelRef} className="btn outline" onClick={onCancel}>Cancel</button><button type="button" className="btn primary danger" onClick={onConfirm}>{confirmLabel}</button></div>
    </div></div>,document.body);
}

/** A dialog that asks for one line of text (e.g. a folder name). `onSubmit` gets the raw text; the caller cleans it. */
export function PromptDialog({title,body,label,value='',placeholder,maxLength=40,suggestions=[],confirmLabel='Save',allowEmpty=false,icon:Icon=FolderInput,onSubmit,onCancel}) {
  const [v,setV]=useState(value); const inputRef=useRef(null); const cancelFn=useRef(onCancel); cancelFn.current=onCancel;
  useEffect(()=>{
    const prev=document.activeElement; if(inputRef.current){inputRef.current.focus();inputRef.current.select()}
    const key=e=>{
      if(e.key==='Escape')cancelFn.current();
      if(e.key==='Tab'){ const f=[...document.querySelectorAll('.dialog button, .dialog input')].filter(x=>!x.disabled); if(!f.length)return;
        const first=f[0],last=f[f.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()} }
    };
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('keydown',key); prev&&prev.focus&&prev.focus()};
  },[]);
  const ok=allowEmpty||v.trim().length>0;
  const submit=e=>{e.preventDefault(); if(ok)onSubmit(v)};
  return createPortal(<div className="dialog-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onCancel()}}>
    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="pd-title">
      <div className="dialog-icon info"><Icon size={20}/></div><h3 id="pd-title">{title}</h3>{body&&<p>{body}</p>}
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="pd-input">{label}</label>
        <input id="pd-input" ref={inputRef} className="field" maxLength={maxLength} value={v} placeholder={placeholder} onChange={e=>setV(e.target.value)}/>
        {suggestions.length>0&&<div className="lib-tags wrap" style={{marginTop:10}}>{suggestions.map(x=><button type="button" key={x} className={x===v?'on':''} onClick={()=>setV(x)}>{x}</button>)}</div>}
        <div className="dialog-actions" style={{marginTop:20}}><button type="button" className="btn outline" onClick={onCancel}>Cancel</button><button type="submit" className="btn primary" disabled={!ok}>{confirmLabel}</button></div>
      </form>
    </div></div>,document.body);
}

/* ---------- Select: a styled dropdown that replaces the browser's default <select> ----------
   Drop-in for <select>: pass <option> children and an onChange that reads e.target.value.
   `className` goes on the wrapper. An empty-valued disabled <option> acts as the placeholder.
   Keyboard: Arrow keys, Home/End, Enter/Space, Escape, Tab, and type-ahead. */
const optionText = (c) => [].concat(c).flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false).join('');

export function Select({ value, onChange, disabled = false, required = false, id, name, className = '', placeholder, children, ...aria }) {
  const uid = useId(); const wrap = useRef(null); const trigger = useRef(null); const list = useRef(null); const typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false); const [active, setActive] = useState(-1); const [up, setUp] = useState(false);

  const all = React.Children.toArray(children).filter((c) => c && c.type === 'option').map((c) => {
    const label = optionText(c.props.children);
    return { value: c.props.value !== undefined ? String(c.props.value) : label, label, disabled: !!c.props.disabled };
  });
  const holder = all.find((o) => o.value === '' && o.disabled);
  const opts = all.filter((o) => o !== holder);
  const current = String(value ?? '');
  const selected = opts.findIndex((o) => o.value === current);
  const shown = selected >= 0 ? opts[selected].label : (holder ? holder.label : placeholder || 'Select\u2026');
  const enabled = (i) => i >= 0 && i < opts.length && !opts[i].disabled;
  const step = (from, dir) => { for (let i = from + dir; i >= 0 && i < opts.length; i += dir) if (enabled(i)) return i; return from; };

  const show = () => {
    if (disabled || !opts.length) return;
    const r = trigger.current.getBoundingClientRect();
    const need = Math.min(260, opts.length * 38 + 14);
    setUp(window.innerHeight - r.bottom < need + 12 && r.top > window.innerHeight - r.bottom);
    setActive(enabled(selected) ? selected : step(-1, 1)); setOpen(true);
  };
  const hide = (refocus = true) => { setOpen(false); if (refocus && trigger.current) trigger.current.focus(); };
  const choose = (i) => {
    if (!enabled(i)) return;
    if (onChange) onChange({ target: { value: opts[i].value, name }, currentTarget: { value: opts[i].value, name } });
    hide();
  };

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('touchstart', away);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away); };
  }, [open]);
  useEffect(() => { if (open && list.current && active >= 0) { const el = list.current.children[active]; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } }, [open, active]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  const onKey = (e) => {
    const k = e.key;
    if (k === 'Tab') { if (open) setOpen(false); return; }
    if (k === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); hide(); } return; }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(k)) e.preventDefault();
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) show(); return; }
    if (k === 'ArrowDown') setActive((a) => step(a, 1));
    else if (k === 'ArrowUp') setActive((a) => step(a, -1));
    else if (k === 'Home') setActive(step(-1, 1));
    else if (k === 'End') setActive(step(opts.length, -1));
    else if (k === 'Enter' || k === ' ') choose(active);
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now(); const t = typed.current; t.text = (now - t.at > 600 ? '' : t.text) + k.toLowerCase(); t.at = now;
      const from = t.text.length > 1 ? active : active + 1;
      const hit = [...opts.keys()].map((n) => (n + Math.max(from, 0)) % opts.length).find((n) => enabled(n) && opts[n].label.toLowerCase().startsWith(t.text));
      if (hit !== undefined) setActive(hit);
    }
  };

  return <div ref={wrap} className={`kn-select${open ? ' open' : ''}${up ? ' up' : ''}${disabled ? ' is-disabled' : ''}${className ? ' ' + className : ''}`}>
    <button type="button" ref={trigger} id={id} className="kn-select-trigger" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${uid}-list`}
      aria-activedescendant={open && active >= 0 ? `${uid}-o${active}` : undefined} aria-required={required || undefined} disabled={disabled}
      onClick={() => (open ? hide(false) : show())} onKeyDown={onKey} {...aria}>
      <span className={`kn-select-value${selected < 0 ? ' placeholder' : ''}`}>{shown}</span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {required && <input className="kn-select-proxy" tabIndex={-1} aria-hidden="true" required value={current} onChange={() => {}} />}
    {open && <ul ref={list} id={`${uid}-list`} className="kn-select-list" role="listbox" aria-label={aria['aria-label']} onMouseDown={(e) => e.preventDefault()}>
      {opts.map((o, i) => <li key={`${o.value}-${i}`} id={`${uid}-o${i}`} role="option" aria-selected={i === selected} aria-disabled={o.disabled || undefined}
        className={`kn-select-option${i === active ? ' active' : ''}`} onMouseEnter={() => enabled(i) && setActive(i)}
        onClick={(e) => { e.preventDefault(); choose(i); }}><span>{o.label}</span>{i === selected && <Check size={15} aria-hidden="true" />}</li>)}
    </ul>}
  </div>;
}
