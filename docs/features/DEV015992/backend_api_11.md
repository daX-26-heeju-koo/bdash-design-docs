## 1. 処理概要
Push通知(FANSHIP)のコンテンツ名を更新するAPIです。一覧画面から直接コンテンツ名を編集する際に使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `PUT`
- **エンドポイント**: `/push_fanships/contents/:id/update_label`
- **パスパラメータ**
  - `id`: コンテンツID
- **リクエストボディ**
  ```json
  {
    "name": "更新後のコンテンツ名"
  }
  ```

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "id": 123,
    "name": "更新後のコンテンツ名",
    "updated_at": "2024-01-02T10:00:00Z"
  }
  ```
- エラー発生時
  - バリデーションエラーの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "errors": {
        "name": ["は100文字以内で入力してください"]
      }
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（edit以上）の確認
- 処理内容:
  - update_labelアクションでPUTリクエストを処理
  - UpdateLabelUsecaseを呼び出して名前のみ更新
  - 即座に保存して結果を返却

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/push_fanships/contents/update_label_form.rb
- バリデーション:
  - name: 必須、最大100文字
  - 空白のトリミング

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/update_label_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  2. アクセス権限の確認
  3. 名前フィールドのみ更新
  4. 更新履歴の記録（軽量版）
- データベース操作:
  - PushFanships::Content.update!(name: new_name)
  - UserActivity::Log.create!（名前変更ログ）

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - 名前更新時の特別なコールバック（他フィールドを触らない）

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/update_label.json.jbuilder
- 処理内容: 更新後の基本情報をJSON形式で返却

---

## 1. 処理概要（メモ更新）
Push通知(FANSHIP)のコンテンツメモを更新するAPIです。管理用のメモを追加・編集する際に使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `PUT`
- **エンドポイント**: `/push_fanships/contents/:id/update_memo`
- **パスパラメータ**
  - `id`: コンテンツID
- **リクエストボディ**
  ```json
  {
    "memo": "このコンテンツは2024年新年キャンペーン用です。1月1日〜1月7日まで配信予定。"
  }
  ```

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "id": 123,
    "memo": "このコンテンツは2024年新年キャンペーン用です。1月1日〜1月7日まで配信予定。",
    "updated_at": "2024-01-02T10:00:00Z"
  }
  ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（edit以上）の確認
- 処理内容:
  - update_memoアクションでPUTリクエストを処理
  - UpdateMemoUsecaseを呼び出してメモのみ更新

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/push_fanships/contents/update_memo_form.rb
- バリデーション:
  - memo: 任意、最大500文字

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/update_memo_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  2. アクセス権限の確認
  3. メモフィールドのみ更新
  4. 更新履歴は記録しない（管理情報のため）
- データベース操作:
  - PushFanships::Content.update!(memo: new_memo)

### 3-4. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/update_memo.json.jbuilder
- 処理内容: 更新後のメモ情報をJSON形式で返却

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 単一フィールドの更新のため高速
  - 部分更新によりロックを最小限に
  - メモ更新は履歴を記録しない（パフォーマンス優先）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - p_push_notification_operation権限（edit以上）を必須とする
  - 他アカウントのコンテンツは更新不可
  - メモは内部管理情報として扱う