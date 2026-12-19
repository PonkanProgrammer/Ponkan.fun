start(async()=>{
  const form=$('#entry'),player=$('#player'),game=$('#game');
  let state;
  function choices(){
    const id=Number(player.value);
    const available=state.matches.filter(m=>m.id && m.pair.some(p=>p.id===id));
    game.replaceChildren(new Option('試合を選択',''),...[...(CUP.directFinals && state.ready?[]:state.quals),...available].map(m=>new Option(m.label,m.id)));
    game.disabled=!id;
  }
  async function load(){
    state=await snapshot();
    player.replaceChildren(new Option('名前を選択',''),...state.players.map(p=>new Option(p.name,p.id)));
    choices();
  }
  await load();
  form.hidden=false;
  player.onchange=choices;
  message(CUP.directFinals && state.ready?'予選は終了しました。名前を選ぶと決勝または3位決定戦が選べます。':'トーナメントは対戦相手が決まると選べます。');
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
      if(!current.players.some(p=>p.id===id) || ![...current.quals,...current.matches].some(m=>m.id===mid))
        return message('対戦が変更されました。ページを再読み込みしてください。');
      const path=crypto.randomUUID()+'.'+ext;
      await data(db.storage.from('screenshots').upload(path,file,{contentType:file.type}));
      await data(db.rpc('submit_result',{p_player:id,p_match:mid,p_place:place,p_kills:kills,p_path:path}));
      form.reset();state=current;choices();
      message('送信しました。現在は承認待ちです。');
    }catch(e){console.error(e);message('送信できませんでした。画像と通信環境を確認してください。')}
    finally{form.querySelector('button').disabled=false}
  };
});
