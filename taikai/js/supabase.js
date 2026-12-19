const $=s=>document.querySelector(s);
const message=t=>$('#msg').textContent=t;
function el(tag,text,cls){
  const node=document.createElement(tag);
  node.textContent=text??'';
  if(cls) node.className=cls;
  return node;
}
const envURL=new URL('env.js',document.currentScript.src);
let db;
function script(src){
  return new Promise((resolve,reject)=>{
    const node=document.createElement('script');
    node.onload=resolve;
    node.onerror=reject;
    node.src=src;
    document.head.append(node);
  });
}
async function start(run,admin=false){
  try{await script(envURL)}catch{return}
  const env=window.CUP_ENV;
  if(!env?.url || !env.anonKey) return;
  try{
    await script('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js');
    db=window.supabase.createClient(env.url,env.anonKey,{auth:{
      persistSession:admin,autoRefreshToken:admin,detectSessionInUrl:false,
      storageKey:admin?'cup-admin':'cup-public'
    }});
    await run();
  }catch(e){console.error(e);message('読み込めません。接続と設定を確認して再読み込みしてください。')}
}
async function data(request){
  const {error,data}=await request;
  if(error) throw error;
  return data;
}
async function snapshot(admin=false){
  const [players,results,overrides]=await Promise.all([
    data(db.from('players').select('*').order('id')),
    data(admin?db.from('submissions').select('*,proofs(path)').order('created_at',{ascending:false})
      :db.from('submissions').select('*').eq('status','approved')),
    data(db.from('bracket_overrides').select('*'))
  ]);
  return {players,results,...Tournament.calculate(players,results,overrides,CUP)};
}
