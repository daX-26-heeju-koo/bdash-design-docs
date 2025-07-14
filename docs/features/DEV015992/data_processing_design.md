# FANSHIP Push通知 データ処理設計書（kirby-superdx4th）

## 1. 処理概要
Push通知(FANSHIP)の配信対象者リストを生成する処理を実装します。シナリオ実行時に呼び出され、セグメント条件に基づいて配信対象者を抽出し、CSV形式でS3にアップロードします。

## 2. コマンドライン設計

### 2.1. 実行コマンド
```bash
./pushfanship [options]
```

### 2.2. オプションパラメータ
| オプション | 説明 | 必須 | デフォルト値 |
|-----------|------|------|--------------|
| -config | 設定ファイルパス | ○ | なし |
| -mode | 実行モード（generate/validate） | × | generate |
| -account-id | アカウントID | ○ | なし |
| -delivery-id | 配信ID | ○ | なし |
| -segment-id | セグメントID | △ | なし |
| -output | 出力先（s3/local） | × | s3 |

## 3. モジュール設計

### 3-1. Main関数
- リポジトリ名/ファイルパス: kirby-superdx4th/cmd/pushfanship/main.go
- 処理内容:
  1. コマンドライン引数の解析
     - flag パッケージを使用してオプションを解析
     - 必須パラメータの検証
  2. 設定ファイルの読み込み
     - TOML形式の設定ファイルをパース
     - DB接続情報、S3設定、API設定を取得
  3. 実行モードに応じた処理の分岐
     - generate: リスト生成処理
     - validate: バリデーション処理
  4. エラーハンドリングとログ出力
     - 標準エラー出力にエラーメッセージ
     - 終了コードの設定（成功:0、エラー:1）

### 3-2. Generator
- リポジトリ名/ファイルパス: kirby-superdx4th/internal/pushfanship/generator/generator.go
- 処理内容:
  1. 配信情報の取得
     - FANSHIP APIクライアントを使用して配信詳細を取得
     - 配信対象のセグメントIDやコンテンツ情報を確認
  2. セグメント条件に基づく顧客抽出
     - データフェッチャーを使用してセグメント条件を解析
     - SQLクエリを生成して対象顧客を抽出
  3. 顧客データの加工
     - 必要なカラム（user_id、push_token等）を選択
     - レコメンド情報がある場合は結合
     - 重複除去とソート処理
  4. CSV生成
     - ヘッダー行の作成
     - データ行の書き込み（ストリーミング処理）
     - 文字エンコーディング：UTF-8
  5. 配信除外処理
     - 配信停止リストとの照合
     - プッシュ通知許可状態の確認
     - 無効なトークンの除外

### 3-3. Option
- リポジトリ名/ファイルパス: kirby-superdx4th/internal/pushfanship/option/option.go
- 処理内容:
  1. オプションパラメータの管理
     - 構造体でオプションを定義
     - バリデーションルールの実装
  2. デフォルト値の設定
     - 未指定オプションへのデフォルト値適用
     - 環境変数からの値取得
  3. パラメータ検証
     - 必須パラメータの存在確認
     - 値の妥当性チェック（数値範囲、形式等）

### 3-4. FSAPIクライアント
- リポジトリ名/ファイルパス: kirby-superdx4th/internal/fsapi/pushfanshipclient.go
- 処理内容:
  1. FANSHIP API との通信
     - HTTPクライアントの初期化
     - 認証ヘッダーの設定
  2. 配信情報の取得
     - GET /api/v1/pushes_fanship/deliveries/:id
     - レスポンスのパースとエラーハンドリング
  3. 配信状態の更新
     - PUT /api/v1/pushes_fanship/deliveries/:id/status
     - tried_count、s3_path の更新
  4. リトライ処理
     - 一時的なエラーに対する自動リトライ
     - 指数バックオフの実装

## 4. データフロー

```mermaid
graph LR
    A[コマンド実行] --> B[パラメータ解析]
    B --> C[設定読み込み]
    C --> D[配信情報取得]
    D --> E[セグメント抽出]
    E --> F[データ加工]
    F --> G[CSV生成]
    G --> H[S3アップロード]
    H --> I[配信情報更新]
```

## 5. 出力ファイル仕様

### 5.1. CSVフォーマット
```csv
user_id,push_token,custom_data_1,custom_data_2
U123456,token_abc123,value1,value2
U789012,token_def456,value3,value4
```

### 5.2. ファイル配置
- S3パス: `s3://bucket-name/push_fanship/deliveries/{account_id}/{delivery_id}/target_list.csv`
- ファイル名: `target_list.csv`
- 文字コード: UTF-8
- 改行コード: LF

## 6. エラーハンドリング

### 6.1. エラー種別と対処
| エラー種別 | 対処方法 | 終了コード |
|-----------|----------|------------|
| パラメータエラー | エラーメッセージ出力して終了 | 1 |
| DB接続エラー | リトライ後、エラー終了 | 2 |
| API通信エラー | リトライ後、エラー終了 | 3 |
| S3アップロードエラー | リトライ後、エラー終了 | 4 |
| データ不整合 | ログ出力して処理継続 | 0 |

### 6.2. ログ出力
- 標準出力: 処理進捗、統計情報
- 標準エラー出力: エラーメッセージ、警告
- ログレベル: INFO, WARN, ERROR

## 7. パフォーマンス考慮

### 7.1. メモリ効率
- ストリーミング処理による省メモリ化
- バッチサイズ: 1000件単位で処理
- 最大メモリ使用量: 512MB以下

### 7.2. 処理速度
- 並列処理: なし（データ整合性を優先）
- 目標処理速度: 10万件/分
- タイムアウト: 30分

## 8. テスト設計

### 8.1. 単体テスト
- generator_test.go: ジェネレーター機能のテスト
- option_test.go: オプション解析のテスト
- モックを使用した外部依存の分離

### 8.2. 統合テスト
- ローカル環境でのEnd-to-Endテスト
- テストデータ: 1000件のサンプルデータ
- 期待値との照合

## 9. 設定ファイル仕様

### 9.1. settings.toml
```toml
[database]
host = "localhost"
port = 3306
name = "bdash_production"
user = "app_user"
password = "encrypted_password"

[s3]
bucket = "bdash-production"
region = "ap-northeast-1"
prefix = "push_fanship/deliveries"

[api]
base_url = "https://api.bdash.com"
timeout = 30

[pushfanship]
max_target_count = 1000000
batch_size = 1000
```

## 10. セキュリティ考慮

### 10.1. 認証・認可
- API通信時の認証トークン使用
- S3アクセスはIAMロールベース

### 10.2. データ保護
- 個人情報のログ出力禁止
- S3アップロード時の暗号化（SSE-S3）
- 一時ファイルの確実な削除