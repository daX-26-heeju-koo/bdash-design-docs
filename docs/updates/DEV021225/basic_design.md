# 【アップデート対応基本設計書】DEV021225_Snowflakeへのアクセス方法をIPASSアクセスではなく鍵認証に変更する

## 1. 開発対象情報

<details>

<summary>クリックして展開/折りたたみ</summary>

### 1-1. 基本情報

- 開発対象ID
  - DEV021225
- タイトル
  - Snowflakeへのアクセス方法をIPASSアクセスではなく鍵認証に変更する
- 仕様書
  - なし（セキュリティ強化のための技術的改修）
- XD
  - なし

### 1-2. 対応内容

- レコメンドアプリにおけるSnowflakeへのアクセス時に鍵認証を行えるようにする
  - 特に、これまで実績のないkirby-recommend-calc4th(scala)によるEMRからのアクセスについての設計を記載する
- AWS Secrets Managerを使用して秘密鍵を管理
- 既存のパスワード認証からRSAキーペア認証へ移行

### 1-3. 改修概要

- AWS
  - Secrets Managerに秘密鍵とパスフレーズを格納
  - EMRからSecrets Managerへのアクセス権限設定
- アプリケーション（kirby-recommend-calc4th）
  - SnowflakeKeyPairAuthクラスの新規実装
  - Snowflake接続オプションの変更（パスワード → PEM秘密鍵）
  - キャッシュ機構による最適化

### 1-4. アーキテクチャ構成図

```mermaid
graph LR
    EMR[EMR Cluster] --> SM[AWS Secrets Manager]
    SM --> |秘密鍵取得| EMR
    EMR --> |キーペア認証| SF[Snowflake]
```

### 1-5. データモデル図

変更なし（認証方式の変更のみでデータモデルへの影響なし）

</details>

## 2. 改修一覧

<details>
<summary>クリックして展開/折りたたみ</summary>

### 2-1. kirby-recommend-calc4th

| ファイル | 改修内容 | 詳細 |
|---------|---------|------|
| `build.sbt` | 依存ライブラリ追加 | Bouncy Castle、AWS Secrets Manager SDK、Gson |
| `SnowflakeKeyPairAuth.scala` | 新規作成 | キーペア認証処理の実装 |
| `CommonBase.scala` | snowflakeOptions修正 | パスワード認証からキーペア認証へ変更 |
| `application.*.conf` | 設定変更 | privateKeySecretArn追加、パスワード削除 |

### 2-2. AWS設定

| リソース | 設定内容 |
|---------|---------|
| Secrets Manager | 秘密鍵とパスフレーズ格納 |
| IAM Role (EMR用) | Secrets Manager読み取り権限 |

</details>

## 3. 非機能要件確認

<details>
<summary>クリックして展開/折りたたみ</summary>

### 3-1. パフォーマンス

- Snowflakeアクセス前にAWS secrets managerから秘密鍵を取得するようになるが、問題になるようなパフォーマンス劣化が発生するものではない。
  - 同一JVMプロセス内で秘密鍵をキャッシュすることで、プロセスでSecrets Managerへのアクセスは1回だけになるようにする

### 3-2. セキュリティ

- 秘密鍵の保護
  - AWS Secrets Managerで暗号化保存
  - jarやCircleCIには鍵情報は残さない
  - IAMロールベースのアクセス制御

### 3-3. 可用性

- エラーハンドリング
  - Secrets ManagerへのアクセスでAWS SDK標準のリトライ機構（3回、エクスポネンシャルバックオフ）

</details>

## 4. 運用対応一覧

<details>
<summary>クリックして展開/折りたたみ</summary>

- デプロイ前に以下の対応が必要
  - AWS Secrets Managerに秘密鍵・パスフレーズ情報を登録
  - EMR用のIAMにAWS Secrets Managerの参照権限を付与

</details>

## 5. 設計チェック観点

<details>
<summary>クリックして展開/折りたたみ</summary>

### 5-1. データベースのスキーマ変更があるか？

**対応要否** 不要

**対応内容/理由** 認証方式の変更のみでデータベーススキーマへの影響なし

### 5-2. キュー（taskテーブルや、SQS/Redisの値など）の中身や形式の変更は含まれるか？

**対応要否** 不要

**対応内容/理由** EMR内部の認証処理変更のみでキューシステムへの影響なし

### 5-3. APIインターフェースの変更は含まれるか？

**対応要否** 不要

**対応内容/理由** 内部的な認証方式の変更のみで外部APIインターフェースに変更なし

### 5-4. 既存データへの考慮は不要か？

**対応要否** 不要

**対応内容/理由** 認証方式の変更のみで既存データへの影響なし

### 5-5. 類似欠陥は存在しないか？

**対応要否** 要

**対応内容/理由** 他のSnowflake接続箇所もキーペア認証に移行が必要。別開発として順次対応予定。

### 5-6. 不要なファイルや設定を作成する処理はあるか、またその場合残り続けないか？

**対応要否** 不要

**対応内容/理由** メモリ上のキャッシュのみ使用。JVMプロセス終了時に自動クリア

### 5-7. [運用仕様書](https://docs.google.com/spreadsheets/d/1PlQ3RiQf0qeXmt3iz_SOuQno1ag4-QET4Y6fRbjnmKc/edit?gid=257114012#gid=257114012)の確認と反映

**対応要否** 不要

**対応内容/理由** 新規エラーの追加は特になし

### 5-8. 外部サービスのAPIの確認

**対応要否** 要

**対応内容/理由**
- AWS Secrets Manager APIを新規使用
  - GetSecretValueを使用
  - AWS SDKのデフォルトリトライ機構（3回、エクスポネンシャルバックオフ）を利用
  - タイムアウト設定はAWS SDKデフォルト値を使用

### 5-9. 契約利用状況の実績集計の確認

**対応要否** 不要

**対応内容/理由** 認証方式の変更のみで実績集計への影響なし

### 5-10. 個人情報権限の考慮

**対応要否** 不要

**対応内容/理由** 認証方式の変更のみで個人情報アクセス権限への影響なし

### 5-11. 排他制御の確認

**対応要否** 不要

**対応内容/理由** 認証方式の変更のみで排他制御が必要な処理はなし

</details>
