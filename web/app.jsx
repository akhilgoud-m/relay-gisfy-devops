import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
const grid='M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',mark='M6 3h12v18l-6-4-6 4z',list='M4 6h16M4 12h16M4 18h16'
const types=['Deployment','Incident','Maintenance','General'],colors=['#dcd8fb','#ffd9ca','#ccece0','#ffecb7'],dots=['#ac9cfa','#ff9974','#72d1af','#ffd36a'],icons=['M3 12l9-9 9 9M12 3v14M4 20h16','M12 3L2 21h20zM12 10v4m0 3v.2','M20 4l-5 5-2-2 5-5Q8 0 9 11l-7 7 4 4 7-7Q23 16 20 4z','M4 3h16v13l-5 5H4zM15 21v-6h5M8 8h8M8 12h4']
const trees=Array.from({length:110},(_,i)=>{let x=450+i*2.35,y=209-(x-450)*.29,h=6+((i*37)%23)*(1+(x-450)/150);return '<path transform="translate('+x+' '+y+') scale('+h/50+')" d="M0-50l-6 21h3l-6 14h4l-6 15h22L5-15h4L3-29h3Z"/>'}).join('')
const landscape=`<svg viewBox="0 0 700 210" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id=grain width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#361c25" opacity=".25"/></pattern><linearGradient id=fade><stop stop-color="#ffe1c4"/><stop offset=".36" stop-color="#ffe1c4" stop-opacity="0"/></linearGradient></defs>
<circle cx="465" cy="108" r="82" fill="#ff7842"/>
<path fill="#fff0d7" d="M280 70h165l-57-4-27-6-34 7zM530 42h145l-46-5-22-4-24 5z"/>
<path fill="#f6ab76" d="M0 170l140-39 91-9 86-34 24 7 24-5 80 38 75-19 100-47 80 31v117H0"/>
<path fill="#d87250" d="M0 180l172-18 119-42 72 19 50 8 92-35 43-6 99-59 53 11v152H0"/>
<path fill="#984a41" d="M0 192l125-10 106-17 103-40 98 43 63-9 95-46 110-36v133H0"/>
<path fill="#55343a" d="M80 210l98-26 40-6 66-27 93 18 58 26 99-32 88-44 78-13v104"/>
<g fill="#26252d">${trees}</g><path fill="#26252d" d="M294 210l82-18 63 10 56-14 74-21 76-21 55-15v79"/>
<path fill="url(#grain)" d="M0 190l280-53 130 43 290-99v129H0"/><path fill="url(#fade)" d="M0 0h700v210H0z"/>
<path d="M250 57q7-2 12 4 5-8 13-8m-49 21q6-1 9 3 3-6 9-6m40-37q6 0 9 4 4-6 10-6" fill="none" stroke="#33282b" stroke-width="2"/></svg>`
const labels=['All notes','Bookmarks',...types]
function icon(d,filled=false){
 return <svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill={filled?'currentColor':'none'}><path d={d}/></svg>
}
async function request(method='GET',id='',data){
 const r=await fetch('/api/notes'+(id?'/'+id:''),{method,cache:'no-store',headers:data?{'Content-Type':'application/json'}:{},body:JSON.stringify(data)})
 if(!r.ok)throw Error(r.status===404?'Note no longer available. Refresh this page.':'Could not save or load notes. Check your connection.')
 return r.json()
}
function App(){
 const [notes,set]=useState([]),[filter,select]=useState(0),[search,query]=useState('')
 const [compact,layout]=useState(false),[old,sort]=useState(false),[menu,toggle]=useState(false)
 const [draft,edit]=useState(null),[busy,wait]=useState(true),[error,warn]=useState('')
 const dialog=useRef(null)
 useEffect(()=>{request().then(set).catch(e=>warn(e.message)).finally(()=>wait(false))},[])
 function open(n){
  warn('');edit(n||{c:Math.max(0,filter-2),text:''});dialog.current.showModal()
  dialog.current.querySelector('textarea').focus()
 }
 function choose(i){select(i);query('');toggle(false)}
 async function change(method,id,data){
  wait(true);warn('')
  try{
   const result=await request(method,id,data)
   if(method==='DELETE')set(ns=>ns.filter(n=>n.id!==id))
   else if(method==='POST')set(ns=>[result,...ns])
   else set(ns=>ns.map(n=>n.id===id?result:n))
   if(draft){dialog.current.close();if(method!=='DELETE')choose(0)}
  }catch(e){warn(e.message)}
  finally{wait(false)}
 }
 const matches=(n,i)=>i===0||(i===1?n.saved:n.c===i-2)
 const visible=notes.filter(n=>matches(n,filter)&&(n.text+' '+types[n.c]).toLowerCase().includes(search.trim().toLowerCase()))
 if(old)visible.reverse()
 return <>
 <aside className={menu?'open':''}>
  <div className="brand">{icon('M2 16L9 4h5L7 16zM9 20L18 4h5l-9 16z',true)}Relay</div>
  <small>Workspace</small>
  {labels.map((label,i)=><React.Fragment key={label}>
   {i===2&&<small>Categories</small>}
   <button className={filter===i?'active':''} onClick={()=>choose(i)}>{i<2?icon(i?mark:grid):<i style={{background:dots[i-2]}}/>}{label}<b>{notes.filter(n=>matches(n,i)).length}</b></button>
  </React.Fragment>)}
  <div className="profile"><strong>AG</strong><div>Akhil Goud<span>Personal workspace</span></div></div>
 </aside>
 <main onClick={e=>{if(!e.target.closest('#menu'))toggle(false)}}>
  <header>
   <button id="menu" aria-label="Open navigation" onClick={()=>toggle(true)}>{icon(list)}</button>
   <label className="search">{icon('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6')}<input type="search" placeholder="Search notes..." aria-label="Search notes" value={search} onChange={e=>query(e.target.value)}/></label>
   <button className="primary" id="add" disabled={busy} onClick={()=>open()}>{icon('M12 4v16M4 12h16')}New note</button>
  </header>
  <div className="hero"><span dangerouslySetInnerHTML={{__html:landscape}} style={{display:'contents'}}/>
   <div><small>{new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</small>
   <h1>Operations log</h1><p>{notes.length} notes · {notes.filter(n=>n.saved).length} bookmarked</p></div>
  </div>
  <div className="row"><h2>{labels[filter]} <span id="count">{visible.length}</span></h2>
   <select aria-label="Sort notes" onChange={e=>sort(e.target.selectedIndex===1)}><option>Newest first</option><option>Oldest first</option></select>
   <div className="switch">{[grid,list].map((d,i)=><button key={d} aria-label={i?'List view':'Grid view'} className={compact===!!i?'active':''} onClick={()=>layout(!!i)}>{icon(d)}</button>)}</div>
  </div>
  {!draft&&error&&<output>{error}</output>}
  <section className={compact?'list':''}>
   {visible.map(n=><article key={n.id} style={{'--bg':colors[n.c]}}>
    <div className="row"><div className="tag">{icon(icons[n.c])}{types[n.c]}</div>
     <button disabled={busy} aria-label="Toggle bookmark" aria-pressed={n.saved} onClick={()=>change('PATCH',n.id,{saved:!n.saved})}>{icon(mark,n.saved)}</button>
    </div>
    <button className="note" disabled={busy} onClick={()=>open(n)}>{n.text}</button>
    <footer>{new Date(n.created_at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}
     <button disabled={busy} aria-label="Edit note" onClick={()=>open(n)}>{icon('M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4')}</button>
    </footer>
   </article>)}
   {!visible.length&&!error&&<div className="empty">{busy?'Loading notes…':filter||search?'No matching notes':'Select New note to write your first update.'}</div>}
  </section>
 </main>
 <dialog ref={dialog} onClose={()=>{edit(null);warn('')}} onCancel={e=>{if(busy)e.preventDefault()}}>
 <form onSubmit={e=>{e.preventDefault();if(!busy&&draft.text.trim())change(draft.id?'PATCH':'POST',draft.id,{text:draft.text.trim(),c:draft.c})}}>
  <div className="row"><h2>{draft?.id?'Edit note':'New note'}</h2><button type="button" disabled={busy} aria-label="Close" onClick={()=>dialog.current.close()}>✕</button></div>
  <label>Category <select value={draft?.c??0} onChange={e=>edit({...draft,c:Number(e.target.value)})}>{types.map((t,i)=><option key={t} value={i}>{t}</option>)}</select></label>
  <textarea required maxLength={4000} rows={7} aria-label="Note text" placeholder="Write an update..." value={draft?.text??''} onChange={e=>edit({...draft,text:e.target.value})}/>
  {error&&<output>{error}</output>}
  <div className="row">{draft?.id&&<button type="button" id="remove" disabled={busy} onClick={()=>{if(confirm('Delete this note?'))change('DELETE',draft.id)}}>Delete note</button>}
   <button disabled={busy||!draft?.text.trim()} className="primary">Save note</button></div>
 </form>
 </dialog></>
}
createRoot(document.getElementById('root')).render(<App/>)
