const all=s=>Array.from(document.querySelectorAll(s));
const dates=CUP.dates.map(d=>{
  const day=new Date(d.slice(0,10)+'T00:00:00Z');
  return {date:(day.getUTCMonth()+1)+'/'+day.getUTCDate(),week:'('+'日月火水木金土'[day.getUTCDay()]+')',time:d.slice(11)};
});
dates.forEach(({date,week,time},i)=>{
  const cell=all('.date span')[i];
  cell.replaceChildren(date,el('small',week),i?' 決勝T':' 予選');
  if(dates[0].time!==dates[1].time) cell.append(' '+time+'〜');
  all('.day-tag')[i].textContent='DAY '+(i+1)+' · '+date+week+' '+time+'〜';
});
$('.date .t').textContent=dates[0].time===dates[1].time?dates[0].time+'〜':'';
const prizeNames=['カービィ','ももこ','ハムスケ'];
for(const p of all('.card p,.day p:not(.day-tag),.rules p,.tag strong,.card h3')){
  p.textContent=p.textContent.replace('3試合',CUP.rounds+'試合').replace('20:00',dates[0].time)
    .replace(/カービィ|ももこ|ハムスケ/g,n=>CUP.prizes[prizeNames.indexOf(n)]);
}
all('.points-wrap tbody td:last-child').forEach((cell,i)=>cell.textContent=i===4?'+'+CUP.kill:CUP.points[i]);
if(CUP.points[3]!==CUP.points[4] || CUP.points.length!==5){
  const body=$('.points-wrap tbody'),kill=body.lastElementChild;
  body.replaceChildren(...CUP.points.map((pt,i)=>{
    const tr=el('tr');tr.append(el('td',(i+1)+'位'),el('td',pt));return tr;
  }),kill);
}
if(CUP.directFinals){
  const bracket=$('.bracket');
  const rounds=['決勝','3位決定戦'].map((title,i)=>{
    const col=el('div','','round'),box=el('div','',i?'match':'match final');
    box.append(el('span','予選'+(2*i+1)+'位'),el('em','VS'),el('span','予選'+(2*i+2)+'位'));
    col.append(el('p',title,'round-name'),box);
    return col;
  });
  bracket.replaceChildren(...rounds);
}
const placeholders=all('.match span').map(n=>n.textContent);
function render({players,ranks,quals,matches,podium}){
  $('#players .sub').textContent='ENTRY · '+players.length+'人';
  $('.players').replaceChildren(...players.map(p=>{
    const li=el('li'),av=el('div','','av');
    av.setAttribute('aria-hidden','true');
    av.append(el('span',Array.from(p.name)[0]));
    li.append(av,el('b',p.name));return li;
  }));
  const board=el('div','','board'),table=el('table');
  board.tabIndex=0;
  board.append(table);
  table.style.maxWidth='none';
  function line(tag,cells){
    const tr=el('tr');
    cells.forEach((v,i)=>tr.append(el(tag,v??'—',i===cells.length-3?'total':'')));
    table.append(tr);
  }
  line('th',['順位','名前',...quals.map((_,i)=>'第'+(i+1)+'戦'),'合計','ビクロイ','キル']);
  ranks.forEach((p,i)=>line('td',[i+1,p.name,...p.scores,p.total,p.wins,p.kills]));
  $('#scores').replaceChildren(board,el('p','同点時はビクロイ数 → キル数 → 最高順位 → 登録順で決定。'));
  matches.forEach((m,i)=>{
    const box=all('.match')[i];
    box.querySelector('em').textContent=m.replay?'再戦':m.manual?'判定':'VS';
    box.querySelectorAll('span').forEach((span,j)=>{
      const p=m.pair[j],game=m.games?.[j];
      span.classList.toggle('winner',!!p && m.winner===p);
      span.textContent=(p?.name??placeholders[2*i+j])+(game?' '+Tournament.points(game,CUP)+'pt':'')+(p&&p===m.winner?' 勝':'');
    });
  });
  const panel=el('section');
  panel.append(el('h2','最終順位'),...podium.map((p,i)=>el('p',(i+1)+'位　'+p.name+'　'+(CUP.prizes[i]??''),'panel')));
  $('#podium').replaceChildren(...(podium.length?[panel]:[]));
  message((CUP.directFinals && matches[0].id?'予選確定 ・ 観戦者へのキルは対象外':'承認済みのみ集計')+' ・ 15秒ごとに更新');
}
start(async function poll(){
  try{render(await snapshot())}catch(e){console.error(e);message('更新できませんでした。15秒後に再接続します。')}
  setTimeout(poll,15000);
});
