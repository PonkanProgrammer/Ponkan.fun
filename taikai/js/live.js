const all=s=>Array.from(document.querySelectorAll(s));
const dates=CUP.dates.map(d=>{
  const day=new Date(d.slice(0,10)+'T00:00:00Z');
  return {date:(day.getUTCMonth()+1)+'/'+day.getUTCDate(),week:'('+'日月火水木金土'[day.getUTCDay()]+')',time:d.slice(11)};
});
dates.forEach(({date,week,time},i)=>{
  const cell=all('.date span')[i];
  cell.replaceChildren(date,el('small',week),i?' デュオ戦':' 予選');
  if(dates[0].time!==dates[1].time) cell.append(' '+time+'〜');
  all('.day-tag')[i].textContent='DAY '+(i+1)+' · '+date+week+' '+time+'〜';
});
$('.date .t').textContent=dates[0].time===dates[1].time?dates[0].time+'〜':'';
const prizeNames=['カービィ','ももこ','ハムスケ'];
for(const p of all('.card p,.day p:not(.day-tag),.rules p,.tag strong,.card h3')){
  p.textContent=p.textContent.replace(/[45]試合/g,v=>(v==='4試合'?CUP.day2Rounds:1+CUP.day2Rounds)+'試合').replace('20:00',dates[0].time)
    .replace(/カービィ|ももこ|ハムスケ/g,n=>CUP.prizes[prizeNames.indexOf(n)]);
}
all('.points-wrap tbody td:last-child').forEach((cell,i)=>cell.textContent=i===4?'+'+CUP.kill:CUP.points[i]);
if(CUP.points[3]!==CUP.points[4] || CUP.points.length!==5){
  const body=$('.points-wrap tbody'),kill=body.lastElementChild;
  body.replaceChildren(...CUP.points.map((pt,i)=>{
    const tr=el('tr');tr.append(el('td',(i+1)+'位'),el('td',pt));return tr;
  }),kill);
}
function render({teams,ranks,quals,podium}){
  $('#players .sub').textContent='DUOS · '+teams.length+'チーム / '+(2*teams.length)+'人';
  $('.players').replaceChildren(...teams.map(team=>{
    const li=el('li'),av=el('div','','av');
    av.append(el('span','ABC'[team.index]??team.index+1));
    const names=el('b');
    names.append(team.members[0].name,el('br'),team.members[1].name);
    li.append(av,names);
    return li;
  }));
  const board=el('div','','board'),table=el('table');
  board.tabIndex=0;
  board.append(table);
  table.style.maxWidth='none';
  function line(tag,cells){
    const tr=el('tr');
    cells.forEach((v,i)=>tr.append(el(tag,v??'—',i===2?'total':'')));
    table.append(tr);
  }
  line('th',['順位','チーム','合計','予選',...quals.map(m=>m.label.replace('DAY 2 ','')),'ビクロイ','有効キル']);
  ranks.forEach((p,i)=>line('td',[i+1,p.members.map(m=>m.name).join('\n'),p.total,...p.scores,p.wins,p.kills]));
  const previous=$('.board');
  const offset=previous?.scrollLeft??0;
  $('#scores').replaceChildren(board,el('p','2人の予選得点＋DAY 2 の全'+quals.length+'試合を集計。未承認は「—」で表示します。'));
  board.scrollLeft=offset;
  const approved=ranks.reduce((n,p)=>n+p.scores.slice(1).filter(v=>v!==null).length,0);
  message((podium.length?'最終順位確定':'暫定順位')+' ・ DAY 2 承認済み '+approved+' / '+(CUP.teams.length*quals.length)+' 件 ・ 15秒ごとに更新');
  const panel=el('section');
  panel.append(el('h2','最終順位'),...podium.map((p,i)=>el('p',(i+1)+'位　'+p.name+'　'+p.total+' pt　'+(CUP.prizes[i]??''),'panel')));
  $('#podium').replaceChildren(...(podium.length?[panel]:[]));
}
start(async function poll(){
  try{render(await snapshot())}catch(e){console.error(e);message('更新できませんでした。15秒後に再接続します。')}
  setTimeout(poll,15000);
});
