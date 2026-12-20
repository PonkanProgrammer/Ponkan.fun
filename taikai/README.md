# 身内フォトナ大会の公開手順

GitHub Pages で動く静的ファイルです。ビルドや Discord は不要です。Supabase 未設定時は告知を表示し、順位表に「準備中」と表示します。

## 1. Supabase の準備

1. [Supabase](https://supabase.com/dashboard) で無料プランの新規プロジェクトを作ります。DB パスワードは手元で保管します。
2. SQL Editor でリポジトリの `supabase/schema.sql` 全文を一度だけ実行します。新規プロジェクト用です。Table Editor の players に4人、Storage に非公開の screenshots があることを確認します。バケットを Public にせず、広いアクセス権を与える追加ポリシーも作らないでください。
3. Authentication → Users から Ponkan のメールアドレスとパスワードでユーザーを作成し、メール確認を済ませます。一般の新規登録は不要なので無効にできます。ユーザーの UUID をコピーします。
4. SQL Editor で次の UUID を置き換えて実行します。ログインだけでは管理権限は付きません。

```sql
insert into public.admins(user_id) values ('ここにPonkanのUUID');
```

5. プロジェクトの Connect または Settings から Project URL と API Keys の従来の anon（public）キーを取得します。空欄の `taikai/js/env.js` を編集します。ファイルがなければ `env.example.js` をコピーして作成します。

```js
window.CUP_ENV = {
  url: 'https://プロジェクトID.supabase.co',
  anonKey: 'ここにanonキー'
};
```

このファイルは公開されます。service_role、secret、DB パスワード、主催者パスワードは入れません。

## 2. GitHub Pages に配置

ZIP を展開し、既存のリポジトリ直下へ taikai/ と supabase/ を階層を保ってコピーし、同名ファイルを更新します。ルートの index.html や CNAME は変更しません。既存の Pages 公開元にコミット・プッシュし、デプロイ完了後に確認します。更新時に設定済み env.js を空欄で上書きしないでください。

- 大会ページ https://ponkan.fun/taikai/
- 提出 https://ponkan.fun/taikai/submit/
- 管理 https://ponkan.fun/taikai/admin/
- テスト https://ponkan.fun/taikai/js/logic.test.html （ローカルで直接開いても実行可能）

## 3. 動作と権限の確認

1. シークレットウィンドウの提出ページからDAY 2 第1戦をチームで提出します。5MB以下の JPEG・PNG・WebP が必要です。別ウィンドウで Ponkan としてログインし、画像と承認待ちを確認します。公開表は未集計のままです。
2. SQL Editor で次を実行します。管理権限のある SQL Editor でもロールを切り替えてから確認します。1件目のテスト提出がまだ承認待ちの状態で実施してください。

```sql
begin;
set local role anon;
select * from public.submissions where status='pending'; -- 0行
select * from storage.objects where bucket_id='screenshots'; -- 0行
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.cup_admin(); -- false
select * from public.submissions where status='pending'; -- 0行
select * from public.proofs; -- 0行
update public.submissions set status='approved' where status='pending' returning id; -- 0行
update public.players set active=false returning id; -- 0行
rollback;
```

3. 次を単独で実行すると匿名の更新は権限エラーになります。エラー後にトランザクションが残る場合は rollback を実行します。

```sql
begin;
set local role anon;
update public.submissions set status='approved' where status='pending';
rollback;
```

4. 管理ページの「更新」で承認待ちが残っていることを確認します。数値を確認・修正し「修正して承認」を押すと、公開表が約15秒で更新されます。一般ユーザーでも確認する場合は admins に追加していない Auth ユーザーでログインし、管理画面に入れないことを確認します。
5. 同じ人・試合で再提出すると旧結果が消え、承認待ちに戻ります。「ドゥームでノーカン」「却下」も集計から除外されます。再提出し、再度承認してください。古い審査画面で更新に失敗したら「更新」を押します。
6. 2人の予選得点を足し、DAY 2 はチーム順位点と2人の有効キル合計を加算。3チーム×4試合がすべて承認されると最終順位が出ます。

## 運営メモ

- config.js の teams に players.id を2人ずつ設定します。先頭IDがチーム提出の保存先で、どちらのメンバーでも同じチームを選びます。チーム変更時は既存の結果の紐付けに注意してください。
- q1 は個人予選、q11〜q14 は DAY 2 のチーム第1〜4戦です。途中参加の選手は day2_only=true で持ち点0。観戦者へのキルは除外します。
- 同点ならビクロイ数、合計有効キル数、最高順位、登録順で決めます。参加者の削除は非表示化で、復帰すると以前の成績も戻ります。
- config.js で日程（日本時間）、DAY 2 の試合数（day2Rounds、1〜89）、順位点、キル加点、景品名を変更できます。
- 匿名提出には本人確認がありません。URLを知る人が他人の結果を再提出で承認待ちに戻すことも可能です。名前とスクショを照合してください。公開表の読み取りは15秒間隔で、承認待ちの存在を公開しません。
- スクショの署名付きURLは30分間有効です。共有せず、期限が切れたら管理画面を更新します。再提出前や送信失敗時の画像は自動削除されません。Storageの容量を確認し、大会終了後に不要な画像をStorage画面から整理してください。

