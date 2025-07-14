## 1. 処理概要
Push通知の既存コンテンツ管理画面をPush通知(FANSHIP)でも利用できるように拡張します。リスト表示、詳細表示、編集機能をFANSHIP用に条件分岐で対応します。

## 2. 画面設計
### 2-1. 画面一覧
1. コンテンツ一覧画面 (`/pages/pushes/contents/List/index.vue`)
2. コンテンツ詳細画面 (`/pages/pushes/contents/Detail/index.vue`)
3. コンテンツ詳細モーダル (`/pages/pushes/contents/List/modal/ContentDetail.vue`)

### 2-2. 画面遷移
- プッシュ通知メニューからコンテンツ一覧へ遷移
- FANSHIPモードの場合、ヘッダーナビゲーションを非表示
- 同じURLパスで契約状態によって表示内容を切り替え

## 3. コンポーネント設計

### 3-1. コンテンツ一覧画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/pushes/contents/List/index.vue
- 主な変更点:
  1. 権限チェックによるFANSHIPモード判定
     ```javascript
     const isPushNotificationFanship = computed(() => {
       return $store.getters['policy/can']('edit', 'p_push_notification_fanship');
     });
     ```
  2. ストアの動的切り替え
     ```javascript
     content: computed(() =>
       isPushNotificationFanship.value
         ? $store.state.resources.push_fanships.content
         : $store.state.resources.pushes.content
     )
     ```
  3. ヘッダーナビゲーションの条件表示
     ```pug
     f-app-header-nav-menu(v-if="!isPushNotificationFanship")
     ```
  4. FANSHIP用のチュートリアル表示
     ```pug
     f-app-header-with-title-tutorial(v-if="isPushNotificationFanship")
     ```

### 3-2. コンテンツ詳細画面の拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/pushes/contents/Detail/index.vue
- 主な変更点:
  1. FANSHIPモードでのヘッダー制御
  2. 画像コンテンツ処理の条件分岐
     ```javascript
     if (!isPushNotificationFanship.value) {
       state.content_title = response.body.content.title;
       state.image_content = { ... };
     }
     ```
  3. FANSHIP用のバリデーション追加
  4. APIエンドポイントの動的切り替え

### 3-3. コンテンツ詳細モーダルの拡張
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/pages/pushes/contents/List/modal/ContentDetail.vue
- 主な変更点:
  1. FANSHIP権限チェック
  2. 表示フィールドの条件制御
  3. FANSHIP固有のフィールド表示（notice_titleなど）

## 4. Vuexストア設計

### 4-1. FANSHIP用コンテンツストア
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/store/modules/resources/push_fanships/content.js
- 状態管理:
  ```javascript
  state: {
    id: null,
    name: '',
    message: '',
    notice_title: '',
    notice_message: '',
    notice_image_url: '',
    notice_redirect_url: '',
    folder_id: null,
    is_archived: false
  }
  ```

### 4-2. FANSHIPクライアントストア
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/store/modules/pages/push_fanships/clients.js
- 処理内容:
  - FANSHIPクライアント情報の管理
  - 接続状態の監視
  - APIキー情報の保持（マスキング済み）

### 4-3. FANSHIPコンテンツリストストア
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/store/modules/pages/push_fanships/content_list.js
- 処理内容:
  - コンテンツ一覧の状態管理
  - ページネーション情報
  - 検索・フィルタ条件

## 5. 共通処理

### 5-1. API Gateway設定
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/lib/api_gateway/resources.js
- 追加エンドポイント:
  ```javascript
  push_fanships: {
    clients: '/ajax/push_fanships/clients',
    contents: '/ajax/push_fanships/contents/:id',
    content_list: '/ajax/push_fanships/contents'
  }
  ```

### 5-2. 定数定義
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/lib/constants/scenario.js
- 追加定数:
  ```javascript
  TASK_TYPES.ACTION_PUSH_FANSHIP = 'action_push_fanship'
  ```

### 5-3. 多言語対応
- リポジトリ名/ファイルパス: zelda-action4th/app/javascript/src/locales/resources/scenario.yml
- 追加テキスト:
  - Push通知(FANSHIP)のラベル
  - エラーメッセージ
  - ヘルプテキスト

## 6. UI/UXの考慮事項

### 6-1. 表示の一貫性
- 既存のPush通知UIを最大限活用
- FANSHIPモードでも操作感を変えない
- 条件分岐は最小限に抑える

### 6-2. パフォーマンス
- ストアの切り替えは computed で実装（リアクティブ）
- 不要なAPI呼び出しを避ける
- コンポーネントの再利用を促進

### 6-3. エラーハンドリング
- FANSHIP未契約時の適切なメッセージ表示
- API接続エラー時のフォールバック
- 権限不足時の画面制御