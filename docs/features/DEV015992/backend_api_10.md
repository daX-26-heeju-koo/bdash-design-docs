## 1. 処理概要
Push通知(FANSHIP)のコンテンツ詳細情報を取得するAPIです。編集画面での表示や配信設定時に使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/push_fanships/contents/:id`
- **パスパラメータ**
  - `id`: コンテンツID

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "content": {
      "id": 123,
      "name": "新年キャンペーン",
      "message": "あけましておめでとうございます",
      "notice_title": "新年のお知らせ",
      "notice_message": "アプリからの新年のご挨拶",
      "notice_image_url": "https://example.com/image.png",
      "notice_redirect_url": "https://example.com/newyear",
      "folder_id": 45,
      "folder_name": "2024年キャンペーン",
      "is_archived": false,
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z",
      "created_by": {
        "id": 1,
        "name": "山田太郎"
      },
      "updated_by": {
        "id": 1,
        "name": "山田太郎"
      },
      "delivery_count": 5,
      "last_delivered_at": "2024-01-01T09:00:00Z"
    }
  }
  ```
- エラー発生時
  - コンテンツが見つからない場合
    - エラーコード: 404
    - レスポンスボディ
    ```json
    {
      "error": "指定されたコンテンツが見つかりません"
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - showアクションでGETリクエストを処理
  - ShowUsecaseを呼び出して詳細情報取得
  - 配信履歴情報も含めて返却

### 3-2. Formオブジェクト
なし（単一IDパラメータのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/show_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  2. アクセス権限の確認（同一アカウント内）
  3. 関連情報の取得（フォルダ、作成者、更新者）
  4. 配信統計情報の集計
  5. 最終配信日時の取得
- データベース操作:
  - PushFanships::Content.includes(:folder, :created_by_user, :updated_by_user)
  - PushFanships::Delivery.where(content_id: id).count（配信回数）

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - 関連テーブルとのアソシエーション定義
  - 配信統計の集計メソッド

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/show.json.jbuilder
- 処理内容: コンテンツ詳細情報をJSON形式で返却

---

## 1. 処理概要（更新履歴）
Push通知(FANSHIP)のコンテンツ更新履歴を取得するAPIです。誰がいつどのような変更を行ったかを確認できます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/push_fanships/contents/:id/logs`
- **パスパラメータ**
  - `id`: コンテンツID
- **リクエストパラメータ**
  - `page`: ページ番号 (Integer, optional, default: 1)
  - `per_page`: 1ページあたりの件数 (Integer, optional, default: 20)

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "logs": [
      {
        "id": 789,
        "action": "update",
        "changes": {
          "message": {
            "before": "古いメッセージ",
            "after": "新しいメッセージ"
          },
          "notice_title": {
            "before": "古いタイトル",
            "after": "新しいタイトル"
          }
        },
        "user": {
          "id": 2,
          "name": "田中花子"
        },
        "created_at": "2024-01-02T10:00:00Z"
      },
      {
        "id": 788,
        "action": "create",
        "changes": {},
        "user": {
          "id": 1,
          "name": "山田太郎"
        },
        "created_at": "2024-01-01T00:00:00Z"
      }
    ],
    "meta": {
      "current_page": 1,
      "total_pages": 1,
      "total_count": 2,
      "per_page": 20
    }
  }
  ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - logsアクションでGETリクエストを処理
  - LogsUsecaseを呼び出して履歴取得
  - ページネーション対応

### 3-2. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/logs_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  2. アクセス権限の確認
  3. 更新履歴の取得（新しい順）
  4. 変更内容の整形
  5. ユーザー情報の結合
- データベース操作:
  - UserActivity::Log.where(loggable: content).includes(:user)
  - ページネーション処理

### 3-3. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/logs.json.jbuilder
- 処理内容: 更新履歴をJSON形式で返却

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - includesを使用してN+1問題を回避
  - 履歴は最新100件のみ保持（古いものは定期削除）
  - ページネーション実装で大量データに対応
  - 変更内容は差分のみ記録（容量削減）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - p_push_notification_operation権限（read_only以上）を必須とする
  - 他アカウントのコンテンツ履歴は閲覧不可
  - 個人情報（ユーザー名）の表示は権限に応じて制御