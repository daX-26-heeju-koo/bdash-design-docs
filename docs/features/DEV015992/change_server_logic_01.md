## 1. 変更概要
kirby-superdx4thにPush通知(FANSHIP)のリスト生成機能を実装します。新規コマンドの追加、データ処理ロジックの実装、既存アーキテクチャへの統合を行います。

## 2. 詳細

### 2-1. 新規コマンドエントリーポイントの追加

**変更対象ファイルや処理の役割**
Push通知(FANSHIP)専用の実行コマンドを提供し、配信リスト生成処理を制御

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/cmd/pushfanship/main.go（新規作成）

**変更前**
該当コマンドなし

**変更後**
- サービス名：`kirby-superdx4th:pushfanship`
- 処理フロー：
  1. AWS セッション初期化
  2. Snowflake接続確立
  3. 配信情報取得（PushFanshipClient使用）
  4. ジェネレーターによるリスト生成
  5. S3へのアップロード（list/triedファイル）
  6. 配信API呼び出し
  7. タスク完了通知
- 特徴：replacer処理を行わない（他のpush系と異なる）

### 2-2. リスト生成ジェネレーターの実装

**変更対象ファイルや処理の役割**
FANSHIP用の配信対象者リストを生成し、バリデーションと重複除去を実行

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/pushfanship/generator/generator.go（新規作成）

**変更前**
該当機能なし

**変更後**
- データソース：`ACTIVITIES_PUSH_FANSHIP`テーブル
- キーカラム：`SUBSCRIBER_NUMBER`（サブスクライバー番号）
- 処理内容：
  1. Producer-Consumer パターンによる並列処理
  2. サブスクライバー番号のバリデーション（空文字チェック、トリム処理）
  3. 重複除去（サブスクライバー番号ベース）
  4. 優先度別のターゲット管理
  5. CSVファイル出力（ID、BDASH_ID、CUSTOMER_ID、SUBSCRIBER_NUMBER、TARGET_PRIORITY）

### 2-3. サービスタイプの拡張

**変更対象ファイルや処理の役割**
kirby-superdx4th全体で使用するサービスタイプ定数の定義

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/servicetypes/servicetypes.go

**変更前**
Push通知(FANSHIP)関連の定数なし

**変更後**
```go
const (
    ChanTypePushFanship = "pushfanship"              // チャンネルタイプ
    PushFanshipActTbl   = "ACTIVITIES_PUSH_FANSHIP"  // アクティビティテーブル名
    PushFanshipActTblCol = "SUBSCRIBER_NUMBER"       // ターゲットカラム名
)
```

### 2-4. API クライアントの実装

**変更対象ファイルや処理の役割**
FANSHIP配信に特化したAPIクライアント実装

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/fsapi/pushfanshipclient.go（新規作成）

**変更前**
該当クライアントなし

**変更後**
- `PushFanshipClient`構造体：
  - FsClientを継承
  - deliveryType: `PUSH_FANSHIP`
- 実装メソッド：
  - `CancelAPI()`: 配信キャンセルAPI
  - `PutDeliverAPI()`: 配信実行API
- 標準的なHTTPクライアント処理を踏襲

### 2-5. 設定ファイルの更新

**変更対象ファイルや処理の役割**
Push通知(FANSHIP)用の設定項目追加

**変更箇所（リポジトリ名/ファイルパス）**
- kirby-superdx4th/configs/settings.toml
- kirby-superdx4th/.ansible/settings.toml.j2

**変更前**
Push通知(FANSHIP)の設定項目なし

**変更後**
```toml
[Develop.PushFanship]
listFileBucket = "bdash4-scenario-delivery"
triedFileBucket = "bdash4-scenario-delivery"

[Test.PushFanship]
listFileBucket = "bdash4-scenario-delivery"
triedFileBucket = "bdash4-scenario-delivery"

# 本番環境も同様に追加
```

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - Producer-Consumerパターンで並列処理実装（goroutine活用）
  - バッファリングによるメモリ効率化（チャンネルサイズ: 1000）
  - 重複チェックはmap使用でO(1)の処理速度
  - 大量データ時はストリーミング処理でメモリ使用量を抑制

---

### 3-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - S3アクセスはIAMロールベースで制御
  - 配信API呼び出し時に認証トークンを使用
  - ログ出力時はサブスクライバー番号をマスキング
  - エラーメッセージに個人情報を含めない