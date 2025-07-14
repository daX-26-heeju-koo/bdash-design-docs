## 1. 処理概要
シナリオ設定画面においてPush通知(FANSHIP)タスクの設定・編集機能を提供します。タスクエディター、モーダル、プレビュー表示などの各コンポーネントを実装します。

## 2. 画面設計
### 2-1. 画面一覧
1. タスクエディター画面 (`/pages/scenarios/setting/TaskEditor/Index.vue`)
2. Push通知設定モーダル (`/pages/scenarios/setting/TaskEditor/modal/action/Push.vue`)
3. タスクプレビュー (`/pages/scenarios/setting/TaskEditor/task/action/Push.vue`)
4. パス設定画面 (`/pages/scenarios/setting/TaskEditor/Path.vue`)

### 2-2. 画面遷移
- シナリオ設定画面からタスクエディターへ
- タスクパレットからPush通知(FANSHIP)を選択
- モーダルでコンテンツ選択・設定
- 設定完了後、タスクがボードに追加

## 3. コンポーネント設計

### 3-1. タスクエディター画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/TaskEditor/Index.vue
- 主な変更点:
  1. FANSHIPタスクタイプの追加
     ```javascript
     case constants.TASK_TYPES.ACTION_PUSH_FANSHIP:
       return 'action/Push';
     ```
  2. FANSHIPタスクのバリデーション
  3. ドラッグ&ドロップ対応
  4. タスクの並び替え処理

### 3-2. Push通知設定モーダルの拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/TaskEditor/modal/action/Push.vue
- 主な変更点:
  1. 配信タイプの判定
     ```javascript
     const isPushFanship = computed(() => 
       props.task.task_type === TASK_TYPES.ACTION_PUSH_FANSHIP
     );
     ```
  2. コンテンツ選択UI
     ```javascript
     const selectContent = () => {
       if (isPushFanship.value) {
         $bvModal.show('select-push-fanship-content-modal');
       } else {
         $bvModal.show('select-push-content-modal');
       }
     };
     ```
  3. 配信設定の保存処理
  4. エラーハンドリング

### 3-3. タスクプレビューコンポーネント
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/TaskEditor/task/action/Push.vue
- 主な変更点:
  1. FANSHIPタスクの表示分岐
     ```pug
     .task-name(v-if="isPushFanship") Push通知(FANSHIP)
     .task-name(v-else) Push通知
     ```
  2. コンテンツ情報の表示
  3. 配信状態のアイコン表示
  4. ツールチップでの詳細情報

### 3-4. パス設定画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/TaskEditor/Path.vue
- 主な変更点:
  1. FANSHIPタスクのパス表示
  2. 分岐条件の設定
  3. パスの視覚的表現

## 4. シナリオ詳細画面の実装

### 4-1. シナリオ詳細画面
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/Detail/index.vue
- 主な変更点:
  1. FANSHIPタスクの実行状況表示
  2. 配信結果の可視化
  3. エラー状態の表示

### 4-2. Push通知詳細モーダル
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/Detail/modal/action/Push.vue
- 主な変更点:
  1. FANSHIP配信結果の表示
     ```javascript
     const deliveryResults = computed(() => {
       if (isPushFanship.value) {
         return state.fanshipDeliveryResults;
       }
       return state.pushDeliveryResults;
     });
     ```
  2. 配信統計情報
  3. エラー詳細の表示

### 4-3. タスク表示コンポーネント
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/Detail/task/action/Push.vue
- 主な変更点:
  1. FANSHIPアイコンの表示
  2. 配信状態のバッジ表示
  3. クリック時の詳細表示

## 5. セグメント・除外設定の拡張

### 5-1. セグメント詳細画面
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/Detail/modal/extraction/SegmentDetail.vue
- 主な変更点:
  1. FANSHIP配信の除外設定
     ```javascript
     const excludePushFanshipDelivery = computed(() => {
       return segment.value.target?.exclude?.push_fanship_delivery || {};
     });
     ```
  2. 期間指定UI
  3. 除外条件の可視化

### 5-2. 除外セグメント詳細
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/Detail/modal/extraction/SegmentExcludedDetail.vue
- 主な変更点:
  1. FANSHIP除外設定の表示
  2. 除外理由の説明
  3. 設定変更へのリンク

### 5-3. データファイル除外設定
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/SelectExcludeDelivery/DataFileDetail.vue
- 主な変更点:
  1. FANSHIP配信履歴の除外オプション
  2. 期間指定インターフェース
  3. プレビュー機能

## 6. 共通モーダルの拡張

### 6-1. 優先順位設定モーダル
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/components/common/modal/PrioritySetting.vue
- 主な変更点:
  - FANSHIPの優先順位設定追加

### 6-2. チュートリアルモーダル
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/components/common/modal/PriorityTutorialModal.vue
- 主な変更点:
  - FANSHIPチュートリアル画像の追加
  - 説明テキストの追加

## 7. アセット管理

### 7-1. 画像アセット
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/assets/images/
- 追加ファイル:
  - priority_push_fanship_tutorial1.svg
  - priority_push_fanship_tutorial2.svg
- 画像登録:
  ```javascript
  // common.js
  import priorityPushFanshipTutorial1 from './pages/common/modal/priority_setting/priority_push_fanship_tutorial1.svg';
  import priorityPushFanshipTutorial2 from './pages/common/modal/priority_setting/priority_push_fanship_tutorial2.svg';
  ```

## 8. ストア連携

### 8-1. シナリオフォームストア
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/store/modules/pages/scenarios/scenario-form.js
- 追加処理:
  - FANSHIPタスクの状態管理
  - バリデーション状態
  - 一時保存データ

### 8-2. シナリオリソースストア
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/store/modules/pages/scenarios/scenario_resources.js
- 追加処理:
  - FANSHIPコンテンツ一覧の取得
  - 選択済みコンテンツの管理
  - 配信結果の保持

## 9. UI/UXの考慮事項

### 9-1. 操作の一貫性
- 既存のPush通知タスクと同じ操作感
- ドラッグ&ドロップの挙動統一
- モーダルのレイアウト統一

### 9-2. 視覚的な区別
- FANSHIPタスクは異なるアイコンで表示
- カラーリングでの区別
- ラベルでの明示的な表記

### 9-3. エラー表示
- 設定エラーの即時フィードバック
- 配信エラーの詳細表示
- リトライ可能な操作の案内