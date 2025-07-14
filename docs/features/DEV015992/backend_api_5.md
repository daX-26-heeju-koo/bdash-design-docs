## 1. 処理概要
Push通知(FANSHIP)のコンテンツを新規作成するAPIです。コンテンツの基本情報、通知設定、配信内容を登録します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `POST`
- **エンドポイント**: `/push_fanships/contents`
- **パスパラメータ**
  なし
- **リクエストボディ**
  ```json
  {
    "content": {
      "name": "新年キャンペーン",
      "message": "あけましておめでとうございます。今年もよろしくお願いします。",
      "notice_title": "新年のご挨拶",
      "notice_message": "アプリを開いて特典を確認",
      "notice_image_url": "https://example.com/newyear.png",
      "notice_redirect_url": "https://example.com/campaign",
      "folder_id": 123
    }
  }
  ```

### 2-2. レスポンス
- 成功時 (201 Created)
  ```json
  {
    "id": 456,
    "name": "新年キャンペーン",
    "message": "あけましておめでとうございます。今年もよろしくお願いします。",
    "notice_title": "新年のご挨拶",
    "notice_message": "アプリを開いて特典を確認",
    "notice_image_url": "https://example.com/newyear.png",
    "notice_redirect_url": "https://example.com/campaign",
    "folder_id": 123,
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z"
  }
  ```
- エラー発生時
  - バリデーションエラーの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "errors": {
        "name": ["を入力してください"],
        "message": ["は240文字以内で入力してください"]
      }
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_fanship権限の確認
- 処理内容:
  - createアクションでPOSTリクエストを処理
  - CreateFormでパラメータをバリデーション
  - CreateUsecaseを呼び出してコンテンツ作成
  - 成功時は201ステータスでJSONレスポンス
  - エラー時は422ステータスでエラー詳細を返却

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/push_fanships/contents/create_form.rb
- バリデーション:
  - name: 必須、最大100文字
  - message: 必須、最大240文字
  - notice_title: 任意、最大50文字
  - notice_message: 任意、最大100文字
  - notice_image_url: 任意、URL形式
  - notice_redirect_url: 任意、URL形式
  - folder_id: 任意、存在するフォルダID
- 追加処理:
  - Strong Parametersの定義
  - URLの正規化（プロトコル補完）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/create_usecase.rb
- ビジネスロジック:
  1. FANSHIPクライアントの存在確認
  2. フォルダの存在確認（指定された場合）
  3. コンテンツレコードの作成
  4. 作成者情報の記録（created_by_user_id）
  5. 操作ログの記録
- データベース操作:
  - PushFanships::Content.create!
  - トランザクション内で実行

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - バリデーションルール（FormとModelで二重チェック）
  - デフォルト値の設定
  - 作成時のコールバック処理

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/create.json.jbuilder
- 処理内容: 作成されたコンテンツ情報をJSON形式で返却

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 単一レコードの作成のため、パフォーマンス上の問題は少ない
  - 画像URLの検証は非同期で行わない（即座にレスポンスを返すため）
  - コンテンツ数の上限は設けない（ビジネス要件による）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - p_push_notification_fanship権限を必須とする
  - FANSHIPクライアントが設定されていない場合はエラー
  - フォルダのアクセス権限も確認（同一アカウント内のみ）
  - 作成者情報を自動記録（改ざん防止）