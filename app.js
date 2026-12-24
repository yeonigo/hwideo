const root=document.querySelector('#shelves'),search=document.querySelector('#search'),kind=document.querySelector('#kind'),status=document.querySelector('#status'),modal=document.querySelector('#modal'),dateToggle=document.querySelector('#dateToggle'),dateMenu=document.querySelector('#dateMenu'),dateValue=document.querySelector('#dateValue');let active=null,dateMode='';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function formatLongNote(value){
  const source=String(value??'');
  const token=/\uE002HWIDEO_TABLE_START\uE003([\s\S]*?)\uE002HWIDEO_TABLE_END\uE003/g;
  let html='',last=0,match;
  while((match=token.exec(source))){
    html+=esc(source.slice(last,match.index)).replace(/\uE000HWIDEO_DIVIDER\uE001/g,'<hr class="note-divider">').replace(/\n/g,'<br>');
    let table;
    try{table=JSON.parse(match[1])}catch{table=null}
    if(table?.rows?.length){
      html+='<div class="note-table-wrap"><table class="note-table"><tbody>';
      table.rows.forEach((row,rowIndex)=>{
        html+='<tr>'+row.map(cell=>{
          const tag=table.hasColumnHeader&&rowIndex===0?'th':'td';
          return '<'+tag+'>'+esc(cell).replace(/\n/g,'<br>')+'</'+tag+'>';
        }).join('')+'</tr>';
      });
      html+='</tbody></table></div>';
    }
    last=token.lastIndex;
  }
  html+=esc(source.slice(last)).replace(/\uE000HWIDEO_DIVIDER\uE001/g,'<hr class="note-divider">').replace(/\n/g,'<br>');
  return html;
}
function dateKey(item){if(dateMode==='year')return item.year?String(item.year):'';if(dateMode==='watched')return item.dateWatched||'';return ''}
function updateDateValues(){const values=[...new Set((window.VHS_DATA||[]).map(dateKey).filter(Boolean))].sort((a,b)=>b.localeCompare(a,'ko'));const previous=dateValue.value;dateValue.innerHTML='<option value="all">전체 날짜</option>'+values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');dateValue.value=values.includes(previous)?previous:'all';}
function render(){const q=search.value.trim().toLowerCase(),items=(window.VHS_DATA||[]).filter(x=>(!q||x.title.toLowerCase().includes(q))&&(kind.value==='all'||x.kind===kind.value)&&(status.value==='all'||x.status===status.value)&&(!dateMode||dateValue.value==='all'||dateKey(x)===dateValue.value));root.innerHTML='';if(!items.length){root.innerHTML='<div class="empty">이 선반에는 아직 테이프가 없어요.</div>';return}const groups=[...new Set(items.map(x=>x.date||'MY COLLECTION'))];groups.forEach(g=>{const group=items.filter(x=>(x.date||'MY COLLECTION')===g),section=document.createElement('section');section.className='section';section.innerHTML=`<div class="heading"><h3>${esc(g)}</h3><span>${group.length} TAPES · YOUR COLLECTION</span></div><div class="shelf-frame"><button class="shelf-arrow shelf-prev" type="button" aria-label="왼쪽으로 이동">‹</button><div class="shelf"></div><button class="shelf-arrow shelf-next" type="button" aria-label="오른쪽으로 이동">›</button></div>`;const shelf=section.querySelector('.shelf'),prev=section.querySelector('.shelf-prev'),next=section.querySelector('.shelf-next');const updateArrows=()=>{const max=shelf.scrollWidth-shelf.clientWidth;prev.hidden=max<=2||shelf.scrollLeft<=2;next.hidden=max<=2||shelf.scrollLeft>=max-2};prev.onclick=()=>shelf.scrollBy({left:-Math.max(280,shelf.clientWidth*.75),behavior:'smooth'});next.onclick=()=>shelf.scrollBy({left:Math.max(280,shelf.clientWidth*.75),behavior:'smooth'});shelf.addEventListener('scroll',updateArrows,{passive:true});group.forEach((item,i)=>{const tape=document.createElement('button');tape.className='tape';tape.style.setProperty('--tape','#111214');tape.style.height=(164+(i*7%19))+'px';tape.innerHTML=`<span class="tape-title">${esc(item.title)}</span><span class="year">${esc(item.year||'—')}</span>`;tape.setAttribute('aria-label',item.title+' 테이프 꺼내기');tape.onclick=()=>open(item,tape);shelf.append(tape)});root.append(section);updateArrows();requestAnimationFrame(updateArrows)})}
function open(x,tape){if(active)active.classList.remove('pulled');active=tape;tape.classList.add('pulled');setTimeout(()=>{document.querySelector('#title').textContent=x.title;document.querySelector('#meta').textContent=[x.kind,x.year,x.genre,x.status].filter(Boolean).join(' · ');document.querySelector('#credits').innerHTML=[['국가',x.country],['감독',x.director],['극본',x.writer]].filter(([,v])=>v).map(([k,v])=>'<div class="credit-row"><span>'+k+'</span><strong>'+esc(v)+'</strong></div>').join('');const score=Number(x.rating)||0;document.querySelector('#rating').textContent=score>0?'★'.repeat(Math.floor(score))+(score%1?'½':'')+'  '+score.toFixed(1):'별점 미등록';document.querySelector('#note').textContent=x.note||'아직 한 줄 평이 기록되지 않았어요.';document.querySelector('#longnote').innerHTML=x.longNote?formatLongNote(x.longNote):'상세 감상평은 노션 페이지에서 확인할 수 있어요.';document.querySelector('#art').innerHTML=x.poster?`<img src="${esc(x.poster)}" alt="${esc(x.title)} 포스터">`:`<div class="placeholder">${esc(x.title)}<br><small>${esc(x.year||'')}</small></div>`;modal.classList.add('open')},250)}
function close(){modal.classList.remove('open');if(active){active.classList.remove('pulled');active=null}}
document.querySelectorAll('[data-close]').forEach(x=>x.onclick=close);document.addEventListener('keydown',e=>{if(e.key==='Escape'){close();dateMenu.hidden=true;dateToggle.setAttribute('aria-expanded','false')}});[search,kind,status,dateValue].forEach(x=>x.addEventListener('input',render));dateToggle.onclick=()=>{dateMenu.hidden=!dateMenu.hidden;dateToggle.setAttribute('aria-expanded',String(!dateMenu.hidden))};dateMenu.querySelectorAll('[data-date-mode]').forEach(button=>button.onclick=()=>{dateMode=button.dataset.dateMode;dateToggle.innerHTML=(dateMode==='year'?'공개 연도':'감상 날짜')+' <span>⌄</span>';dateValue.hidden=false;updateDateValues();dateMenu.hidden=true;dateToggle.setAttribute('aria-expanded','false');render()});updateDateValues();render();