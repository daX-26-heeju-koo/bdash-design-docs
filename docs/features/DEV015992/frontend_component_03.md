## 1. 処理概要
シナリオ設定におけるセグメント選択、除外配信設定、タスクエディターの各画面でPush通知(FANSHIP)に対応した機能を実装します。

## 2. 画面設計
### 2-1. 画面一覧
1. セグメント選択画面 (`/pages/scenarios/setting/SelectSegment/Index.vue`)
2. セグメント詳細画面 (`/pages/scenarios/setting/SelectSegment/SegmentDetail.vue`)
3. 除外配信選択画面 (`/pages/scenarios/setting/SelectExcludeDelivery/Index.vue`)
4. データファイル詳細画面 (`/pages/scenarios/setting/SelectExcludeDelivery/DataFileDetail.vue`)

## 3. コンポーネント設計

### 3-1. セグメント選択画面
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/SelectSegment/Index.vue
- 主な変更点:
  - FANSHIPの除外配信オプション追加
  - 既存のセグメント選択UIを拡張

### 3-2. セグメント詳細画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/SelectSegment/SegmentDetail.vue
- 主な変更点:
  1. FANSHIP除外設定の追加
     ```javascript
     // 除外配信：Push通知(FANSHIP)の設定
     const excludePushFanshipSetting = computed({
       get() {
         return targetExclude.value.push_fanship_delivery || {};
       },
       set(value) {
         targetExclude.value.push_fanship_delivery = value;
       }
     });
     ```
  2. 期間指定UI
     ```pug
     .exclude-section(v-if="showPushFanshipExclude")
       h4 Push通知(FANSHIP)の除外設定
       f-select(
         v-model="excludePushFanshipSetting.period"
         :options="periodOptions"
       )
     ```
  3. バリデーション処理

### 3-3. 除外配信選択画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/SelectExcludeDelivery/Index.vue
- 主な変更点:
  1. FANSHIP除外オプションの追加
     ```javascript
     const excludeOptions = [
       { value: 'mail', label: 'メール' },
       { value: 'line', label: 'LINE' },
       { value: 'push', label: 'Push通知' },
       { value: 'push_fanship', label: 'Push通知(FANSHIP)' },
       { value: 'sms', label: 'SMS' }
     ];
     ```
  2. 選択状態の管理
  3. プレビュー表示

### 3-4. データファイル詳細画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/SelectExcludeDelivery/DataFileDetail.vue
- 主な変更点:
  1. FANSHIP配信履歴の表示
     ```javascript
     // Push通知(FANSHIP)の配信履歴を表示
     const showPushFanshipHistory = computed(() => {
       return dataFile.value.type === 'push_fanship_delivery_history';
     });
     ```
  2. カラム情報の表示
     ```pug
     .column-list(v-if="showPushFanshipHistory")
       .column-item
         .column-name content_id
         .column-desc 配信したコンテンツID
       .column-item
         .column-name delivered_at
         .column-desc 配信日時
       .column-item
         .column-name status
         .column-desc 配信ステータス
     ```
  3. 除外条件の設定UI

## 4. タスクエディター機能の拡張

### 4-1. タスク一覧表示
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/TaskEditor/task/index.vue
- 主な変更点:
  1. FANSHIPタスクの判定
     ```javascript
     const taskComponent = computed(() => {
       switch (props.task.task_type) {
         case TASK_TYPES.ACTION_PUSH_FANSHIP:
           return 'task-action-push';
         // 他のタスクタイプ...
       }
     });
     ```
  2. アイコン表示の分岐
  3. ドラッグ可能状態の制御

### 4-2. ABテスト分岐での対応
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/scenarios/setting/TaskEditor/Index.vue
- 主な変更点:
  1. FANSHIPタスクの挿入モード対応
     ```javascript
     // ABテスト分岐にPush通知(FANSHIP)タスクを挿入可能に
     const canInsertFanshipTask = (parentTask) => {
       return parentTask.task_type === TASK_TYPES.BRANCH_ABTEST &&
              parentTask.insert_mode === true;
     };
     ```
  2. タスク挿入時のバリデーション
  3. 挿入位置の制御

## 5. フォーム処理の実装

### 5-1. タスクフォーム
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/scenarios/task_form.rb
- JavaScript側の対応:
  1. フォームデータの構築
     ```javascript
     const buildTaskFormData = (task) => {
       if (task.task_type === TASK_TYPES.ACTION_PUSH_FANSHIP) {
         return {
           task_type: task.task_type,
           action_push_fanship_attributes: {
             push_fanship_content_id: task.content_id,
             // その他の属性
           }
         };
       }
     };
     ```
  2. バリデーションエラーの表示
  3. 送信前の確認処理

## 6. 画像アセットの管理

### 6-1. チュートリアル画像
- 追加された画像ファイル:
  - priority_push_fanship_tutorial1.svg: 優先順位設定のチュートリアル画像1
  - priority_push_fanship_tutorial2.svg: 優先順位設定のチュートリアル画像2
- 画像の特徴:
  - SVG形式で軽量
  - レスポンシブ対応
  - アニメーション可能

### 6-2. アイコンの追加
- FANSHIPタスク用のアイコン
- 状態別のアイコンバリエーション
- ダークモード対応

## 7. ローカライゼーション

### 7-1. 日本語リソース
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/locales/resources/scenario.yml
- 追加テキスト:
  ```yaml
  ja:
    scenario:
      task:
        action_push_fanship:
          name: "Push通知(FANSHIP)"
          description: "FANSHIPを使用したプッシュ通知を配信"
      exclude:
        push_fanship:
          label: "Push通知(FANSHIP)の配信履歴"
          period:
            7days: "過去7日間"
            30days: "過去30日間"
            90days: "過去90日間"
  ```

### 7-2. エラーメッセージ
- バリデーションエラー
- API接続エラー
- 権限エラー

## 8. パフォーマンス最適化

### 8-1. 遅延読み込み
- FANSHIPコンテンツ一覧の遅延読み込み
- 大量データ時のページネーション
- 仮想スクロール実装

### 8-2. キャッシュ戦略
- 選択済みコンテンツのキャッシュ
- API応答のメモ化
- ローカルストレージ活用

### 8-3. 最適化されたレンダリング
- v-showとv-ifの使い分け
- computedプロパティの活用
- 不要な再レンダリング防止

## 9. テスト考慮事項

### 9-1. ユニットテスト
- コンポーネント単位のテスト
- ストアのアクションテスト
- バリデーションロジックのテスト

### 9-2. E2Eテスト
- シナリオ作成フローのテスト
- FANSHIPタスク追加のテスト
- 除外設定のテスト

### 9-3. ビジュアルリグレッションテスト
- UIの変更検知
- レスポンシブデザインの確認
- ブラウザ間の表示差異チェック