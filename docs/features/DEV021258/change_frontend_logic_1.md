## 1. 変更概要
<!-- フロントエンドで行っている処理の変更内容を記載 -->
アプリ接客バナー編集UIで、vw入力に加えてpx値を併記表示し、保存時にpx値を送信する。

## 2. 詳細

### 2-1. 変更内容
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->
- ResizeContainer.vue: vw入力UIを維持しつつ、下段にpx値を読み取り専用で併記表示
- MobileBase.vue: リサイズUIに必要な値の受け渡しと保存時の送信項目にpx値を追加

**変更箇所（リポジトリ名/ファイルパス）**
<!-- ここにファイルパスを記載 -->
- f-scratch/zelda-clerk4th
  - /app/javascript/src/components/clerk/element/app/ResizeContainer.vue
  - /app/javascript/src/pages/banner/gui/MobileBase.vue

**変更前**
<!-- ここに変更前の内容を記載 -->
pxの併記表示や送信は行っていない

**変更後**
<!-- ここに変更後の内容を記載 -->
pxの併記表示を行い、保存時にpx値を送信する

## 3. 参考リンク
- PR: https://github.com/f-scratch/zelda-clerk4th/pull/4895
