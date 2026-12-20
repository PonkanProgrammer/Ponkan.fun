start(async()=>{
  const form=$('#entry'),player=$('#player'),game=$('#game');
  let state;
  function choices(){
    const id=Number(player.value);
    const available=state.quals;
    game.replaceChildren(new Option('試合を選択',''),...available.map(m=>new Option(m.label,m.id)));
    game.disabled=!id;
  }
  async function load(){
    state=await snapshot();
    player.replaceChildren(new Option('チームを選択',''),...state.teams.map(p=>new Option(p.name,p.id)));
    choices();
  }
  await load();
  form.hidden=false;
  player.onchange=choices;
  message("チームの代表者が提出してください。DAY 2 は全"+CUP.day2Rounds+"試合、1試合ずつ提出してください。");
  form.onsubmit=async e=>{
    e.preventDefault();
    const file=$('#shot').files[0],id=Number(player.value),mid=game.value;
    const place=+form.place.value,kills=+form.kills.value;
    const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
    if(!ext || !file.size || file.size>5242880) return message('5MB以下のJPEG・PNG・WebPを選んでください。');
    form.querySelector('button').disabled=true;
    try{
      message('送信中…');
      const current=await snapshot();
      if(!current.teams.some(p=>p.id===id) || !current.quals.some(m=>m.id===mid))
        return message('試合の受付状況が変更されました。ページを再読み込みしてください。');
      const path=crypto.randomUUID()+'.'+ext;
      await data(db.storage.from('screenshots').upload(path,file,{contentType:file.type}));
      await data(db.rpc('submit_result',{p_player:id,p_match:mid,p_place:place,p_kills:kills,p_path:path}));
      form.reset();state=current;choices();
      message('送信しました。現在は承認待ちです。');
    }catch(e){console.error(e);message('送信できませんでした。画像と通信環境を確認してください。')}
    finally{form.querySelector('button').disabled=false}
  };
});
