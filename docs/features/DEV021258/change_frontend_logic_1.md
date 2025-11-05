## 1. 変更概要
<!-- フロントエンドで行っている処理の変更内容を記載 -->
アプリ接客バナー編集画面において、vw指定に加えてpx単位を読み取り専用で表示し、保存時にpx値(px_width/px_height)も保持できるようにする。

## 2. 詳細

### 2-1. 変更内容
<!-- 必要に応じて項目を増やす -->

**変更対象ファイルや処理の役割**
<!-- ここに役割を記載 -->
- **zelda-clerk4th/app/controllers/ajax/mobile_banners_controller.rb**
  - Strong Parameters に px_width, px_height を追加し、保存時にpx値を受け付ける。

- **zelda-clerk4th/app/javascript/src/components/clerk/element/app/ResizeContainer.vue**
  - リサイズ用ツールバーにvw指定の入力UIを保持しつつ、px値を読み取り専用で併記表示する。
  - settingPxWidth/settingPxHeight を追加して丸めたpx値を表示する。

- **zelda-clerk4th/app/javascript/src/pages/banner/gui/MobileBase.vue**
  - ResizeContainer へ pxWidth/pxHeight をプロパティで受け渡し。
  - バナー保存時のリクエストペイロードに px_width/px_height を追加。

- **zelda-clerk4th/app/javascript/src/composables/banner/gui/use_gui_mobile_base.js**
  - state.banner の px_width/px_height を参照する計算プロパティ(pxWidth/pxHeight)を追加。

- **zelda-clerk4th/db/multi_db/account_record/Schemafile**
  - mobile_banners テーブルに px_width(px), px_height(px) のカラムを追加。

**変更箇所（リポジトリ名/ファイルパス）**
<!-- ここにファイルパスを記載 -->
- f-scratch/zelda-clerk4th
  - /app/controllers/ajax/mobile_banners_controller.rb
  - /app/javascript/src/components/clerk/element/app/ResizeContainer.vue
  - /app/javascript/src/pages/banner/gui/MobileBase.vue
  - /app/javascript/src/composables/banner/gui/use_gui_mobile_base.js
  - /db/multi_db/account_record/Schemafile

**変更前**
<!-- ここに変更前の内容を記載 -->
- 編集UIは vw 単位のみ扱い、px の可視化・保存は行っていなかった。
- Strong Parameters に px_width, px_height は存在しない。
- DBに px_width, px_height カラムは存在しない。
- リサイズツールバーはvw値のみを表示していた。

**変更後**
<!-- ここに変更後の内容を記載 -->
- 編集UIで vw 入力の下段に px を読み取り専用で表示する。px値は丸めて表示される（Math.round）。
- バナー保存時 payload に px_width/px_height を追加し、サーバ側で受け付ける。
- Strong Parameters に px_width, px_height を許可。
- DBの mobile_banners に px_width(Integer, NULL許容), px_height(Integer, NULL許容) を追加。
- スタイル調整（リサイズツールバーの配置など）を実施。
- リサイズツールバーは2段構成となり、上段にvw入力、下段にpx表示（読み取り専用、背景グレー）を配置。

## 3. 考慮事項

### 3-1. パフォーマンス
- **検討要否**: 不要
- **理由 / 対応内容**: 表示用の計算と保存時のパラメータ追加のみで、顕著な劣化は想定されない。

### 3-2. 権限
- **検討要否**: 不要
- **理由 / 対応内容**: 既存の編集権限制御を踏襲。px追加に伴う新規の権限は無し。

### 3-3. 互換性/移行
- **検討要否**: 要
- **理由 / 対応内容**: 既存レコードは px_width/px_height が NULL のままでも従来通り動作。編集・保存を行うタイミングで値が保存される。

## 4. 参考リンク
- PR: https://github.com/f-scratch/zelda-clerk4th/pull/4895
- 差分例（ResizeContainer.vue）: https://github.com/f-scratch/zelda-clerk4th/pull/4895/files#diff-8e846c1b20718dfa2c2ab3890416d368e20a08ce2bcf35dd7201c1d6f41de18c
