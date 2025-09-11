# 【詳細設計書】ローディングモーダル（LoadingModal.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: ローディングモーダル
- 画面項目定義: 処理中表示（actionのLoadingModalを流用）

### 1-2. 処理概要
時間のかかる処理（エクスポート、一括更新など）の実行中に表示するローディングモーダル。処理の進行状況やメッセージを表示し、ユーザーに待機を促す。

## 2. コンポーネント設計

### 2-1. 構成図
```
LoadingModal.vue
├── Modal部
│   └── モーダルオーバーレイ（背景）
└── Content部
    ├── ローディングアニメーション
    ├── メッセージ表示
    └── プログレスバー（オプション）
```

### 2-2. 関係図
```mermaid
graph TD
    A[LoadingModal.vue] --> B[f-loading-spinner]
    A --> C[f-progress-bar]
    A --> D[親コンポーネント]
```

### 2-3. 処理内容

#### 1. モーダル表示処理
- **コンポーネント名**: LoadingModal.vue
- **トリガー**: showプロパティの変更
- **処理内容**:
  1. モーダルオーバーレイの表示
  2. ローディングアニメーションの開始
  3. メッセージの表示
  4. ESCキーや背景クリックの無効化
- **リポジトリ名/ファイルパス**: app/javascript/src/components/common/modal/LoadingModal.vue

#### 2. プログレス表示処理
- **コンポーネント名**: LoadingModal.vue
- **トリガー**: progressプロパティの変更
- **処理内容**:
  1. プログレスバーの表示/非表示切り替え
  2. 進捗率の更新
  3. 進捗率のテキスト表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/common/modal/LoadingModal.vue

#### 3. メッセージ更新処理
- **コンポーネント名**: LoadingModal.vue
- **トリガー**: messageプロパティの変更
- **処理内容**:
  1. 表示メッセージの更新
  2. 複数行メッセージの対応
  3. メッセージのアニメーション
- **リポジトリ名/ファイルパス**: app/javascript/src/components/common/modal/LoadingModal.vue

## 3. データバインディング

### 3-1. Props
- **show**: Boolean型、必須。モーダルの表示制御
- **message**: String型。表示メッセージ（デフォルト: '処理中です...'）
- **subMessage**: String型。詳細説明メッセージ
- **progress**: Number型。進捗率（0-100、nullでプログレスバー非表示）
- **type**: String型。ローディングアニメーションタイプ（'spinner'、'dots'、'bar'）
- **allowBackdropClick**: Boolean型。背景クリックで閉じるかどうか

### 3-2. Data
- **isVisible**: アニメーション制御用フラグ

### 3-3. Computed
- **progressText**: 進捗率のパーセンテージ表示文字列
- **showProgressBar**: プログレスバーの表示判定
- **loadingIconClass**: ローディングタイプに応じたアイコンクラス
- **modalStyle**: 背景クリック許可に応じたスタイル設定

### 3-4. Methods
- **handleBackdropClick**: 背景クリック処理
- **handleEscKey**: ESCキープレス処理
- **startAnimation**: 表示アニメーション開始
- **endAnimation**: 非表示アニメーション開始

### 3-5. Watch
- **show**: モーダル表示状態を監視し、アニメーションとイベントリスナーを制御

### 3-6. Lifecycle
- **beforeDestroy**: イベントリスナーのクリーンアップとスタイルのリセット

## 4. イベント処理

### 4-1. 受信イベント
なし（propsで制御）

### 4-2. 発行イベント
- `close`: モーダルクローズ要求（allowBackdropClickが有効な場合のみ）

## 5. UI/UX設計
- ローディングアニメーションは常に中央表示
- メッセージは見やすいフォントサイズで表示
- プログレスバーは進捗が分かる場合のみ表示
- 背景は半透明のオーバーレイで他の操作を防ぐ
- Z-indexは最前面（z-index: 9999）

## 6. スタイル設計

### 主要クラス構成
- **loading-modal**: ルートコンテナ
  - 固定位置で画面全体を覆う
  - 中央配置のフレックスレイアウト
  - 最前面表示（z-index: 9999）

- **loading-modal__backdrop**: 背景オーバーレイ
  - 半透明の黒背景
  - 絶対位置で全体を覆う

- **loading-modal__content**: コンテンツエリア
  - 白背景と角丸
  - 内側パディング32px
  - ドロップシャドウで浮き上がり効果
  - 中央寄せのテキスト配置

- **loading-modal__content-spinner**: スピナーエリア
  - ローディングアイコン（48px）
  - 回転アニメーション適用

- **loading-modal__content-message**: メインメッセージ
  - 太字フォント（500）
  - ダークグレー文字色

- **loading-modal__content-progress**: プログレスバーエリア
  - グレー背景のバー
  - 青色の進捗表示
  - パーセンテージテキスト表示

### アニメーション定義
- **spin**: 360度回転（1秒周期）
- **pulse**: 透明度変化（1.5秒周期）

## 7. アクセシビリティ考慮事項
- role="dialog"とaria-modal="true"を設定
- aria-labelでローディング中であることを明示
- キーボードフォーカスをトラップ
- スクリーンリーダー対応のメッセージ読み上げ

## 8. パフォーマンス考慮事項
- CSSアニメーションを使用してGPU処理を活用
- will-changeプロパティでレンダリング最適化
- 不要な再レンダリングを防ぐためのv-show使用