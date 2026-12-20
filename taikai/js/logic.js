const Tournament = (() => {
  function points(r,c) {
    return (c.points[r.placement-1] ?? 0) + r.kills*c.kill;
  }
  function compare(a,b) {
    return b.total-a.total || b.wins-a.wins || b.kills-a.kills ||
      a.best-b.best || a.id-b.id;
  }
  function duel(a,b,c) {
    if (!a || !b) return null;
    const diff=points(a,c)-points(b,c) || b.placement-a.placement;
    return diff===0 ? 'replay' : diff>0 ? a.player_id : b.player_id;
  }
  function calculate(players,results,overrides,c) {
    const rows=new Map(results.filter(r=>r.status==='approved')
      .map(r=>[r.match_id+'/'+r.player_id,r]));
    if(c.teams){
      const active=new Map(players.filter(p=>p.active!==false).map(p=>[p.id,p]));
      const quals=Array.from({length:c.day2Rounds},(_,i)=>({id:'q'+(11+i),label:'DAY 2 第'+(i+1)+'戦'}));
      const teams=c.teams.map((ids,index)=>{
        const members=ids.map(id=>active.get(id));
        if(!members.every(Boolean))return null;
        const id=ids[0];
        const carry=members.filter(p=>!p.day2_only).map(p=>rows.get('q1/'+p.id));
        const games=quals.map(m=>rows.get(m.id+'/'+id));
        const done=[...carry,...games].filter(Boolean);
        const sum=rs=>rs.reduce((n,r)=>n+points(r,c),0);
        const scores=[carry.every(Boolean)?sum(carry):null,...games.map(r=>r?points(r,c):null)];
        return {id,index,members,name:members.map(p=>p.name).join(' ＆ '),scores,
          total:sum(done), wins:done.filter(r=>r.placement===1).length,
          kills:done.reduce((n,r)=>n+r.kills,0),best:Math.min(...done.map(r=>r.placement))};
      }).filter(Boolean);
      const ranks=[...teams].sort(compare);
      const ready=ranks.length===c.teams.length && ranks.length>0 && ranks.every(p=>!p.scores.includes(null));
      return {teams,ranks,quals,ready,matches:[],podium:ready?ranks:[]};
    }
    const pointsMode=Number.isInteger(c.day2Rounds);
    const quals=Array.from({length:pointsMode?1+c.day2Rounds:c.rounds},(_,i)=>({
      id:'q'+(i+1),
      label:pointsMode?(i?'DAY 2 第'+i+'戦':'DAY 1 予選'):'予選 '+(i+1)+'試合目'
    }));
    const ranks=players.filter(p=>p.active!==false).map(p=>{
      const games=quals.map(m=>p.day2_only && m.id==='q1'?null:rows.get(m.id+'/'+p.id));
      const done=games.filter(Boolean);
      return {...p, scores:games.map(r=>r?points(r,c):null),
        total:done.reduce((n,r)=>n+points(r,c),0),
        wins:done.filter(r=>r.placement===1).length,
        kills:done.reduce((n,r)=>n+r.kills,0),
        best:Math.min(...done.map(r=>r.placement))};
    }).sort(compare);
    if(pointsMode){
      const ready=ranks.length>0 && ranks.every(p=>!p.scores.slice(p.day2_only?1:0).includes(null));
      return {ranks,quals,ready,matches:[],podium:ready?ranks:[]};
    }
    const ready=ranks.length>=4 && ranks.every(p=>!p.scores.includes(null));
    const seeds=ready?ranks:[];
    function match(stage,label,a,b) {
      const pair=[a,b];
      if (!a || !b) return {label,pair};
      const id=stage+'_'+a.id+'_'+b.id;
      const games=pair.map(p=>rows.get(id+'/'+p.id));
      const manual=overrides.find(o=>o.match_id===id)?.winner_player_id;
      const result=pair.some(p=>p.id===manual)?manual:duel(...games,c);
      const winner=pair.find(p=>p.id===result);
      return {id,label,pair,games,manual,winner,replay:result==='replay',
        loser:winner && pair.find(p=>p!==winner)};
    }
    const s1=match('semi1','準決勝 A',seeds[0],seeds[3]);
    const s2=match('semi2','準決勝 B',seeds[1],seeds[2]);
    const f=match('final','決勝',...(c.directFinals?[seeds[0],seeds[1]]:[s1.winner,s2.winner]));
    const t=match('third','3位決定戦',...(c.directFinals?[seeds[2],seeds[3]]:[s1.loser,s2.loser]));
    const podium=f.winner && t.winner?[f.winner,f.loser,t.winner,t.loser]:[];
    return {ranks,quals,ready,matches:c.directFinals?[f,t]:[s1,s2,f,t],podium};
  }
  return {points,compare,duel,calculate};
})();
