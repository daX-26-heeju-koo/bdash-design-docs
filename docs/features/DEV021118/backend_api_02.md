# 【詳細設計書】配信設定詳細取得API

## 1. 処理概要
指定された配信設定の詳細情報を取得するAPI。
配信設定の基本情報、実行履歴、関連するタスク情報、エラー情報などを統合して返却する。
運用中・停止中を問わず、すべての配信設定の詳細を取得可能。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: GET
- **エンドポイント**: /ajax/deliveries/:id
- **パスパラメータ**
  - `id`: シナリオID（scenario_id）

### 2-2. レスポンス

#### 2-2-1. 成功時（200 OK）
```json
{
  "app_name": "mail", // 
  "delivery_type": "メール配信タスク",
  "scenario_name": "新規会員向けウェルカムメール",
  "updated_by": "田中 太郎",
  "delivery_condition": "単発",
  "segment_id": "1234",
  "segment_name": "対象顧客",
  "segment_last_updated_at": "2024-01-01T09:00:00+09:00"
}
```
#### 2-2-2. エラーレスポンス

##### 認証エラー（401 Unauthorized）
```json
{
  "error": "Donkey::OAuth2::OAuthUnauthorizedError",
  "message": "認証の有効期限が切れました"
}
```

##### リソース未検出エラー（404 Not Found）
```json
{}
```

##### サーバーエラー（500 Internal Server Error）
```json
{
  "error": "StandardError",
  "message": "システムエラーが発生しました"
}
```

## 3. モジュール設計

### 3-1. Controller
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/controllers/ajax/deliveries_controller.rb
- **権限制御**: なし（UseCaseレイヤーで権限チェックを実施）
- **処理内容**
  - パスパラメータからシナリオIDを取得
  - UseCaseを呼び出して配信設定の詳細情報を取得
  - 成功時はJSON形式でレスポンスを返却
  - エラー時は適切なHTTPステータスコードとエラーメッセージを返却

### 3-2. Formオブジェクト
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/forms/deliveries/get_detail_form.rb
- **バリデーション内容**
  - scenario_id: 必須、正の整数値であることを確認
- **追加処理**
  - パラメータの型変換（文字列から整数への変換）

### 3-3. UseCase
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/usecases/deliveries/get_detail.rb
- **主な処理内容**
  - Formオブジェクトを使用したパラメータのバリデーション
  - 指定されたシナリオIDに基づいて配信設定情報を取得
  - 配信設定情報からsegment_idとsegment_nameを取得
  - 配信状態の判定とそれに応じた情報の取得
  - エラーハンドリングと適切なエラーメッセージの生成
  - ViewObjectを使用したレスポンスの整形

- **内部処理フロー**
  1. パラメータバリデーション
     - FormオブジェクトでシナリオIDの妥当性を確認
  2. 権限確認
     - 配信一覧機能に対する編集可権限があることを確認
  3. 配信設定情報の取得
     - scenario_schedulesテーブルから運用中・タイミングが決まっている配信を検索
     - unscheduled_scenariosテーブルから運用中・タイミングが決まっていない配信、停止中配信を検索
     - どちらかのテーブルで該当レコードを見つける
  4. アカウント情報の付与
     - AccountEnrichmentServiceを使用してアカウント名を取得
  5. ステータス変更制限の確認
     - account_settingsテーブルでsetting_type='scenario_status_restricted'のレコードを確認
  6. 停止情報の取得（停止中の場合）
     - 停止理由、停止日時、停止実行者の情報を取得
  7. レスポンス生成
     - ViewObjectで必要な形式にデータを整形
- **データベース操作**
  - `common-batch DB`: 
    - scenario_schedulesテーブルから配信設定取得
    - scenario_schedule_bksテーブルからバックアップ情報取得
  - `action DB`: 
    - unscheduled_scenariosテーブルから配信情報取得（status=1:運用中・未設定、status=2:停止中）
    - scenariosテーブルからシナリオ情報取得
  - `auth DB`: accountsテーブルからアカウント情報取得
  - `sysadmin DB`: 
    - account_settingsテーブルから制限情報取得（setting_type='scenario_status_restricted'）
    - sys_administratorsテーブルから作成者・更新者情報取得

### 3-4. Service
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/services/deliveries/account_enrichment_service.rb
- **主な責務**
  - 配信設定のaccount_idからアカウント名を取得
  - 既存のAccountEnrichmentServiceを使用（一覧APIと共通）
- **データベース操作**
  - auth DBのaccountsテーブルからアカウント情報を取得

### 3-5. Model
既存のモデルを使用：
- ScenarioSchedule（zelda-action4th）
- ManagedScenario（zelda-action4th）
- AccountSetting（zelda-sysadmin4th）

### 3-6. Viewオブジェクト
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/views/deliveries/delivery_detail_view.rb
- **主な責務**
  - レスポンスJSONの整形
  - 日付フォーマットの統一（ISO 8601形式）
  - 配信状態に応じた情報の出し分け
  - 不要なフィールドのnull設定

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 単一の配信設定を取得するだけなので、パフォーマンスの問題は少ない
  - 複数のテーブルを検索する必要があるが、scenario_idによる主キー検索なので高速
  - AccountEnrichmentServiceはキャッシュ機能を持つため、アカウント情報の取得も効率的

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 配信一覧機能に対する編集可権限があることを確認
  - ロールベースアクセス制御（RBAC）により、権限のないユーザーはAPIを実行できない
  - 全アカウントの情報を扱うため、SysAdmin権限を持つユーザーのみがアクセス可能
  - 個人情報（メールアドレス、電話番号など）はレスポンスに含めない