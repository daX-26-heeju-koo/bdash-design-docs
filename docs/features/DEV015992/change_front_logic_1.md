## 1. 変更概要
ABテスト分岐タスクに「タスク挿入モード」を追加し、分岐パスを選択してタスクを挿入できる機能を実装します。また、単発配信での自動最適化設定モーダルを追加します。

## 2. 詳細

### 2-1. ABテストコンポーネントへのタスク挿入モード追加

**変更対象ファイルや処理の役割**
ABテスト分岐タスクコンポーネントで、シナリオ作成時に特定の分岐にタスクを挿入する機能を提供

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/components/scenarios/board/task_components/Abtest.vue

**変更前**
- 分岐パスの表示のみ
- タスク挿入機能なし

**変更後**
- `isTaskInsertMode`プロパティを追加し、タスク挿入モードの判定
- `SelectBranchPathModal`を統合し、分岐パス選択UI提供
- 選択された分岐パスID（`selectedBranchIds`）を管理
- モーダル表示制御（`showSelectBranchPathModal`）を実装

### 2-2. 分岐パス選択モーダルの新規追加

**変更対象ファイルや処理の役割**
ABテストや他の分岐タスクで、どの分岐にタスクを挿入するかを選択するモーダルダイアログ

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/components/scenarios/board/task_components/SelectBranchPathModal.vue（新規作成）

**変更前**
- 該当機能なし

**変更後**
- 分岐タイプに応じた選択肢の動的生成
  - ABテスト: A案、B案
  - メール分岐: 開封、クリック、CV
  - セグメント分岐: YES、NO
  - その他の分岐タイプにも対応
- ラジオボタンによる単一選択UI
- 選択結果を親コンポーネントに通知

### 2-3. 自動最適化設定モーダルの追加

**変更対象ファイルや処理の役割**
単発配信でのABテスト自動最適化の詳細設定を行うモーダル

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/components/scenarios/board/task_components/RandomAdjustSettingModal.vue（新規作成）

**変更前**
- 該当機能なし

**変更後**
- 自動最適化の設定項目
  - 最適化タイミング
  - 評価指標（開封率、クリック率など）
  - 最小サンプルサイズ
- 設定値のバリデーション
- 設定内容の保存と適用