const login=$('#login'),desk=$('#desk');
const labels={pending:'承認待ち',approved:'承認済み',rejected:'却下',void_doom:'ドゥーム無効'};
function button(title,fn,secondary=false){
  const b=el('button',title,secondary?'alt':'');
  b.type='button';
  b.onclick=fn;
  return b;
}
function clearDesk(){
  $('#change').reset();
  desk.hidden=true;
  for(const id of ['reviews','roster','decisions']) $('#'+id).replaceChildren();
  login.hidden=false;
}
async function action(fn){
  desk.inert=true;
  try{
    await fn();
    await refresh();
    message('更新しました。');
  }catch(e){
    console.error(e);
    message('更新できませんでした。重複や再提出がないか「更新」で確認してください。');
  }finally{desk.inert=false}
}
async function refresh(){
  const {players,results,ranks,quals}=await snapshot(true);
  const roster=$('#roster'),reviews=$('#reviews'),decisions=$('#decisions');
  roster.replaceChildren();reviews.replaceChildren();decisions.replaceChildren();
  for(const p of players){
    const line=el('div',p.name+'　');
    line.append(button(p.active?'削除':'復帰',()=>{
      if(p.active && !confirm(p.name+' を参加者から外しますか？ 総合順位が再計算されます。'))return;
      action(()=>data(db.from('players').update({active:!p.active}).eq('id',p.id).select().single()));
    },true));
    roster.append(line);
  }
  const sorted=results.sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending'));
  if(!sorted.length) reviews.append(el('p','まだ提出はありません。'));
  for(const r of sorted){
    const p=players.find(p=>p.id===r.player_id);
    const team=ranks.find(t=>t.id===p.id);
    const solo=r.match_id==='q1';
    const m=solo?(!p.day2_only && {label:'DAY 1 個人予選'}):team && quals.find(q=>q.id===r.match_id);
    const form=$('#item').content.firstElementChild.cloneNode(true);
    form.querySelector('h3').textContent=labels[r.status]+' ｜ '+(solo?p.name:team?.name??p.name)+' ／ '+(m?.label??r.match_id)+
      (!p.active||!m?'（対象外）':'');
    form.place.value=r.placement;
    form.kills.value=r.kills;
    const anchor=form.querySelector('a');
    const proof=Array.isArray(r.proofs)?r.proofs[0]:r.proofs;
    if(proof) db.storage.from('screenshots').createSignedUrl(proof.path,1800).then(({data,error})=>{
      if(error){anchor.textContent='画像を取得できません。更新してください。';return}
      anchor.href=data.signedUrl;
      anchor.querySelector('img').src=data.signedUrl;
    });
    form.onsubmit=e=>{
      e.preventDefault();
      const status=e.submitter.value;
      if(status==='approved' && (!p.active || !m)) return message('現在の試合ではありません。');
      action(()=>data(db.from('submissions').update({
        placement:+form.place.value,kills:+form.kills.value,status,reviewed_at:new Date().toISOString()
      }).eq('id',r.id).select().single()));
    };
    reviews.append(form);
  }
  for(const p of ranks){
    const count=p.scores.slice(1).filter(v=>v!==null).length;
    decisions.append(el('p',p.name+'　'+p.total+' pt ／ '+count+' / '+quals.length+' 試合承認済み'));
  }

}
async function openDesk(){
  if(!await data(db.rpc('cup_admin'))){
    await db.auth.signOut();
    clearDesk();message('管理者権限がありません。');return;
  }
  await refresh();
  login.reset();login.hidden=true;desk.hidden=false;
  message('承認待ちを先頭に表示しています。画像を押すと拡大できます。');
}
start(async()=>{
  $('#change').onsubmit=async e=>{
    e.preventDefault();
    const form=e.target,password=form.newpass.value;
    if(password!==form.again.value) return message('パスワードが一致しません。');
    if(new TextEncoder().encode(password).length>72) return message('72バイト以内で入力してください。');
    try{
      await data(db.auth.updateUser({password}));
      form.reset();
      message('パスワードを変更しました。');
    }catch{message('変更できませんでした。再ログインしてお試しください。')}
  };
  login.onsubmit=async e=>{
    e.preventDefault();
    try{
      await data(db.auth.signInWithPassword({email:login.email.value.trim(),password:login.password.value}));
      await openDesk();
    }catch(e){console.error(e);message('ログインできません。認証情報と設定を確認してください。')}
  };
  $('#refresh').onclick=()=>action(async()=>{});
  $('#logout').onclick=async()=>{clearDesk();await db.auth.signOut();message('ログアウトしました。')};
  $('#add').onsubmit=e=>{
    e.preventDefault();
    const field=e.target.nickname;
    action(async()=>{
      await data(db.from('players').insert({name:field.value.trim()}));
      field.value='';
    });
  };
  db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT') clearDesk()});
  clearDesk();message('主催者専用');
  if((await data(db.auth.getSession())).session) await openDesk();
},true);
