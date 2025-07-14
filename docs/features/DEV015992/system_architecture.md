# FANSHIP Push通知機能 システムアーキテクチャ設計書

## 1. 機能概要
FANSHIPを利用したPush通知配信機能を提供します。b→dashのシナリオボードから設定し、FANSHIP APIを通じてプッシュ通知を配信します。

## 2. システム構成図

```mermaid
graph TB
    subgraph "Frontend (zelda-action4th)"
        A[シナリオボード画面]
        B[Push通知コンテンツ作成画面]
        C[配信結果確認画面]
    end
    
    subgraph "Backend API (zelda-delivery4th)"
        D[配信作成API]
        E[配信実行API]
        F[配信キャンセルAPI]
        G[結果取得API]
    end
    
    subgraph "Data Processing (kirby-superdx4th)"
        H[配信リスト生成]
        I[CSV作成処理]
    end
    
    subgraph "Batch Processing"
        J[配信実行バッチ]
        K[結果取得バッチ]
    end
    
    subgraph "External Service"
        L[FANSHIP API]
    end
    
    subgraph "Storage"
        M[(PostgreSQL)]
        N[S3]
        O[Redis]
    end
    
    A --> D
    B --> D
    D --> M
    D --> J
    J --> H
    H --> I
    I --> N
    J --> L
    L --> K
    K --> M
    K --> C
    J --> O
```

## 3. データフロー

### 3.1 配信作成フロー

```mermaid
sequenceDiagram
    participant U as ユーザー
    participant F as Frontend
    participant API as Backend API
    participant DB as PostgreSQL
    participant Q as Redis Queue
    
    U->>F: Push通知タスク設定
    F->>API: POST /api/v1/pushes_fanship/deliveries
    API->>DB: 配信レコード作成
    API->>Q: 配信タスクをキューに追加
    API-->>F: 配信ID返却
    F-->>U: 設定完了表示
```

### 3.2 配信実行フロー

```mermaid
sequenceDiagram
    participant B as 配信バッチ
    participant K as kirby-superdx4th
    participant S3 as S3
    participant FANSHIP as FANSHIP API
    participant DB as PostgreSQL
    
    B->>DB: 配信対象取得
    B->>K: リスト生成依頼
    K->>DB: 顧客データ取得
    K->>K: CSV生成
    K->>S3: CSVアップロード
    K-->>B: S3パス返却
    B->>FANSHIP: 配信リクエスト
    FANSHIP-->>B: 配信受付
    B->>DB: ステータス更新
```

### 3.3 結果取得フロー

```mermaid
sequenceDiagram
    participant B as 結果取得バッチ
    participant FANSHIP as FANSHIP API
    participant DB as PostgreSQL
    participant F as Frontend
    
    B->>DB: 結果未取得の配信を取得
    loop 各配信ごと
        B->>FANSHIP: 結果問い合わせ
        FANSHIP-->>B: 配信結果
        B->>DB: 結果保存
    end
    F->>DB: 結果表示用データ取得
    F-->>F: レポート表示
```

## 4. コンポーネント間の責務

### 4.1 Frontend (zelda-action4th)
- Push通知コンテンツの作成・編集UI
- シナリオボードでのタスク設定
- 配信結果のレポート表示
- 権限に基づく表示制御

### 4.2 Backend API (zelda-delivery4th)
- 配信情報の管理（CRUD操作）
- FANSHIP認証情報の管理
- バッチ処理のキューイング
- 配信結果の集計・レポート生成

### 4.3 Data Processing (kirby-superdx4th)
- 配信対象者リストの生成
- セグメント条件に基づくフィルタリング
- CSV形式での出力
- S3へのアップロード

### 4.4 Batch Processing
- 定期的な配信実行
- FANSHIP APIとの通信
- エラーハンドリングとリトライ
- 結果の取得と保存

## 5. セキュリティ設計

### 5.1 認証・認可
```mermaid
graph LR
    A[ユーザー] --> B{認証チェック}
    B -->|成功| C{Push通知権限}
    B -->|失敗| D[401 Unauthorized]
    C -->|あり| E[API実行]
    C -->|なし| F[403 Forbidden]
```

### 5.2 データ保護
- FANSHIP認証情報の暗号化保存
- S3アップロード時の暗号化
- APIレスポンスでの個人情報マスキング
- アカウント間のデータ分離

## 6. パフォーマンス設計

### 6.1 スケーラビリティ
- 並列処理による大量配信対応（最大10スレッド）
- アカウント単位での配信制御
- Redis による分散ロック
- バッチサイズの最適化

### 6.2 レート制限
```yaml
FANSHIP API制限:
  - 配信リクエスト: 100回/分
  - 結果取得: 60回/分
  
内部制限:
  - アカウントごと: 同時1配信
  - 全体: 同時10配信
```

## 7. エラーハンドリング

### 7.1 リトライ戦略
```mermaid
stateDiagram-v2
    [*] --> 配信実行
    配信実行 --> 成功: 正常終了
    配信実行 --> 失敗: エラー発生
    失敗 --> リトライ判定
    リトライ判定 --> 配信実行: リトライ可能（3回まで）
    リトライ判定 --> 配信失敗: リトライ上限
    成功 --> [*]
    配信失敗 --> [*]
```

### 7.2 エラー通知
- Sentryへのエラー送信
- ログへの詳細記録
- 管理者への通知（重大エラー時）

## 8. モニタリング

### 8.1 監視項目
- 配信成功率
- API応答時間
- キューの滞留状況
- エラー発生率

### 8.2 アラート設定
- 配信失敗率が10%を超えた場合
- キューが1000件以上滞留した場合
- FANSHIP API接続エラーが連続した場合