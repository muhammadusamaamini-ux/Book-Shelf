/* ================= books I've read (by month and year) =================
   A list of its own: a book stays here even after it is removed from the shelf. Each entry: {id, t: name, at: date finished, mt: changed, k: book key, del}. */
const FIN_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const Fin={
  all(){return LS.get('finished',[])},
  live(){return this.all().filter(x=>!x.del).sort((a,b)=>b.at-a.at)},
  save(list){LS.set('finished',list);this.sync();renderShelfSoon()},
  sync(){try{if(Sync.on)Sync.write('d-finished',this.doc())}catch(e){console.warn(e)}},
  doc(){return{items:byIdSort(this.all())}},
  /* from another device: for each entry the newest change wins */
  merge(items){
    const m=new Map(this.all().map(x=>[x.id,x]));
    for(const x of items||[]){if(!x||!x.id||typeof x.t!=='string'||!(x.at>0))continue;const o=m.get(x.id);if(!o||(x.mt||0)>(o.mt||0))m.set(x.id,x)}
    LS.set('finished',byIdSort([...m.values()]));renderShelfSoon();
  },
  add(t,at,k){this.save([...this.all(),{id:uid(),t,at,mt:Date.now(),k:k||null}])},
  change(id,o){this.save(this.all().map(x=>x.id===id?{...x,...o,mt:Date.now()}:x))},
  when(at){const d=new Date(at);return FIN_MONTHS[d.getMonth()]+' '+d.getFullYear()},
  /* the newest entry for this book, whichever copy (PDF or EPUB) was read */
  of(b,live){
    const keys=new Set([b.k,b.srcK,...(b.fileKs||[])]);for(const id of [b.sourceId,b.convertedId]){const x=id&&byId(id);if(x)keys.add(x.k)}
    const t=normT(b.title);return (live||this.live()).find(x=>(x.k&&keys.has(x.k))||(t.length>2&&normT(x.t)===t))||null;
  },
  counts(){const n=new Date(),y=n.getFullYear(),m=n.getMonth();let yr=0,mo=0;for(const x of this.live()){const d=new Date(x.at);if(d.getFullYear()===y){yr++;if(d.getMonth()===m)mo++}}return{yr,mo}},
  finish(b){this.add(b.title,Date.now(),b.k);toast(`Added to your ${this.when(Date.now())} list`,{label:'See list',fn:()=>this.sheet()})},
  /* after a book is closed at its last pages */
  ask(bookId){
    const b=byId(bookId);if(!b||b.sample||isOffice(b)||(b.format==='pdf'&&(b.pages||0)<20))return;
    if((b.progress||0)<0.97){if(b.finNo&&(b.progress||0)<0.9){b.finNo=false;Store.putBook(b)}return}
    if(b.finNo||!$('#modal').hidden||$('#app').hidden||this.of(b))return;
    const s=sheet(`<h2>Did you finish this book?</h2><p class="muted" style="margin:0">“${esc(b.title)}” will be added to your books read in ${this.when(Date.now())}.</p><div class="mact"><button class="btn" data-a="no">Not yet</button><button class="btn primary" data-a="yes">Yes, finished</button></div>`);
    s.onclick=e=>{const a=e.target.closest('[data-a]');if(!a)return;closeSheet();if(a.dataset.a==='yes')this.finish(b);else{b.finNo=true;Store.putBook(b)}};
  },
  sheet(){
    const list=this.live(),years=new Map();
    for(const x of list){const d=new Date(x.at),y=d.getFullYear(),m=d.getMonth();if(!years.has(y))years.set(y,new Map());const ms=years.get(y);if(!ms.has(m))ms.set(m,[]);ms.get(m).push(x)}
    const n=k=>k+' book'+(k===1?'':'s');let first=true;
    const html=[...years].map(([y,ms])=>{const tot=[...ms.values()].reduce((a,l)=>a+l.length,0);const o=first?'open':'';first=false;
      return `<details class="finy" ${o}><summary><b>${y}</b><span class="stat">${n(tot)}</span></summary>${[...ms].map(([m,l])=>`<h3>${FIN_MONTHS[m]}<span class="stat">${l.length}</span></h3>${l.map(x=>`<button data-fin="${esc(x.id)}" dir="auto">${esc(x.t)}</button>`).join('')}`).join('')}</details>`}).join('');
    const b=sheet(`<h2>Books I’ve read</h2><p class="muted stat" style="margin:0">${list.length?n(list.length)+' in all. Tap a book to change it.':'Nothing here yet. When you close a book at its last page, Book Shelf asks if you finished it. You can also add books yourself.'}</p>${html}<div class="mact"><button class="btn" data-a="x">Close</button><button class="btn primary" data-a="add">Add a book</button></div>`);
    b.onclick=e=>{const f=e.target.closest('[data-fin]');if(f){this.edit(list.find(x=>x.id===f.dataset.fin));return}
      const a=e.target.closest('[data-a]');if(!a)return;if(a.dataset.a==='add')this.edit(null);else closeSheet()};
  },
  edit(x){
    const d=new Date(x?x.at:Date.now()),now=new Date().getFullYear();let ys='';for(let y=Math.max(now,d.getFullYear());y>=Math.min(1970,d.getFullYear());y--)ys+=`<option ${y===d.getFullYear()?'selected':''}>${y}</option>`;
    const b=sheet(`<h2>${x?'Change this book':'Add a book you’ve read'}</h2><label class="f" for="finT">Book name<input type="text" id="finT" dir="auto" maxlength="200" value="${esc(x?x.t:'')}" autocomplete="off"></label>
      <div class="finw"><label class="f" for="finM">Finished in<select id="finM">${FIN_MONTHS.map((m,i)=>`<option value="${i}" ${i===d.getMonth()?'selected':''}>${m}</option>`).join('')}</select></label><label class="f" for="finY">Year<select id="finY">${ys}</select></label></div>
      <div class="mact">${x?'<button class="btn danger" data-a="del" style="margin-right:auto">Remove</button>':''}<button class="btn" data-a="x">Cancel</button><button class="btn primary" data-a="ok">Save</button></div>`);
    if(!x)setTimeout(()=>{const i=$('#finT');if(i)i.focus()},60);
    b.onclick=e=>{const a=e.target.closest('[data-a]');if(!a)return;const k=a.dataset.a;
      if(k==='ok'){const t=$('#finT').value.trim().replace(/\s+/g,' ');if(!t){$('#finT').focus();return}
        const m=+$('#finM').value,y=+$('#finY').value;const at=m===d.getMonth()&&y===d.getFullYear()?d.getTime():new Date(y,m,15,12).getTime();
        if(x)this.change(x.id,{t,at});else this.add(t,at)}
      if(k==='del')this.change(x.id,{del:true});
      this.sheet()};
  },
  /* opens the book that was being read last (used by Focus Guard's reading reminder) */
  openLast(){
    if(Tabs.active)return;
    const b=books.filter(x=>!x.sample&&!isOffice(x)&&x.openedAt&&!(x.progress>=0.97&&this.of(x))).sort((p,q)=>q.openedAt-p.openedAt)[0];
    if(b)openBook(b);
  }
};
