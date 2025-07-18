# 【詳細設計書】フィルタポップオーバー（FilterPopover.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: フィルタポップオーバー
- 画面項目定義: 配信一覧画面の各カラムのフィルタリング機能

### 1-2. 処理概要
テーブルの各カラムヘッダーに表示されるフィルタアイコンをクリックすると表示されるポップオーバーコンポーネント。カラムのデータ型に応じた適切なフィルタUIを提供する。

## 2. コンポーネント設計

### 2-1. 構成図
```
FilterPopover.vue
├── Trigger部
│   └── フィルタアイコン（適用時は色変更）
└── Popover部
    ├── Header部
    │   ├── タイトル（カラム名 + フィルタ）
    │   └── クリアボタン
    ├── Content部
    │   ├── テキストフィルタ（文字列型）
    │   ├── 数値範囲フィルタ（数値型）
    │   ├── 日付範囲フィルタ（日付型）
    │   ├── 選択フィルタ（選択型）
    │   └── チェックボックスフィルタ（複数選択型）
    └── Footer部
        ├── キャンセルボタン
        └── 適用ボタン
```

### 2-2. 関係図
```mermaid
graph TD
    A[FilterPopover.vue] --> B[f-popover]
    A --> C[f-text-field]
    A --> D[f-date-picker]
    A --> E[f-checkbox]
    A --> F[f-radio-button]
    A --> G[親テーブルコンポーネント]
```

### 2-3. 処理内容

#### 1. ポップオーバー表示処理
- **コンポーネント名**: FilterPopover.vue
- **トリガー**: フィルタアイコンクリック
- **処理内容**:
  1. ポップオーバーの表示位置計算
  2. 現在のフィルタ値の読み込み
  3. 適切なフィルタUIの表示
  4. フォーカス管理
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/FilterPopover.vue

#### 2. フィルタタイプ別UI表示処理
- **コンポーネント名**: FilterPopover.vue
- **トリガー**: columnTypeプロパティ
- **処理内容**:
  1. カラムタイプの判定
  2. 対応するフィルタUIコンポーネントの表示
  3. 初期値の設定
  4. バリデーションルールの適用
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/FilterPopover.vue

#### 3. フィルタ値入力処理
- **コンポーネント名**: FilterPopover.vue
- **トリガー**: 各入力コンポーネントの入力イベント
- **処理内容**:
  1. 入力値のバリデーション
  2. リアルタイムプレビュー（オプション）
  3. 入力値の一時保存
  4. 適用ボタンの活性化制御
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/FilterPopover.vue

#### 4. フィルタ適用処理
- **コンポーネント名**: FilterPopover.vue
- **トリガー**: 適用ボタンクリック
- **処理内容**:
  1. 入力値の最終バリデーション
  2. 親コンポーネントへのフィルタ適用イベント発行
  3. フィルタアイコンの状態更新
  4. ポップオーバーのクローズ
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/FilterPopover.vue

#### 5. フィルタクリア処理
- **コンポーネント名**: FilterPopover.vue
- **トリガー**: クリアボタンクリック
- **処理内容**:
  1. フィルタ値のリセット
  2. 親コンポーネントへのクリアイベント発行
  3. フィルタアイコンの状態更新
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/FilterPopover.vue

## 3. データバインディング

### 3-1. Props
```javascript
props: {
  // カラム情報
  column: {
    type: Object,
    required: true,
    // { label: 'account_name', title: 'アカウント名', type: 'string' }
  },
  
  // 現在のフィルタ値
  currentFilter: {
    type: [String, Number, Array, Object],
    default: null
  },
  
  // フィルタオプション（選択型の場合）
  filterOptions: {
    type: Array,
    default: () => []
  },
  
  // ポップオーバーの配置
  placement: {
    type: String,
    default: 'bottom',
    validator: value => ['top', 'bottom', 'left', 'right'].includes(value)
  }
}
```

### 3-2. Data
```javascript
data() {
  return {
    // ポップオーバー表示状態
    isOpen: false,
    
    // 一時的なフィルタ値
    tempFilter: null,
    
    // フィルタタイプ別の値
    textFilter: '',
    numberFilter: {
      min: null,
      max: null
    },
    dateFilter: {
      from: null,
      to: null
    },
    selectFilter: null,
    checkboxFilter: []
  }
}
```

### 3-3. Computed
```javascript
computed: {
  // カラムタイプ
  columnType() {
    return this.column.type || 'string'
  },
  
  // フィルタが適用されているか
  hasFilter() {
    return this.currentFilter !== null && 
           this.currentFilter !== '' && 
           (Array.isArray(this.currentFilter) ? this.currentFilter.length > 0 : true)
  },
  
  // フィルタアイコンのクラス
  filterIconClass() {
    return {
      'filter-icon': true,
      'filter-icon--active': this.hasFilter,
      'filter-icon--open': this.isOpen
    }
  },
  
  // 適用ボタンの活性状態
  canApply() {
    switch (this.columnType) {
      case 'string':
        return this.textFilter !== this.currentFilter
      case 'number':
        return this.numberFilter.min !== null || this.numberFilter.max !== null
      case 'date':
        return this.dateFilter.from !== null || this.dateFilter.to !== null
      case 'select':
        return this.selectFilter !== this.currentFilter
      case 'multiselect':
        return JSON.stringify(this.checkboxFilter) !== JSON.stringify(this.currentFilter)
      default:
        return false
    }
  },
  
  // フィルタ説明文
  filterDescription() {
    if (!this.hasFilter) return ''
    
    switch (this.columnType) {
      case 'string':
        return `"${this.currentFilter}" を含む`
      case 'number':
        const { min, max } = this.currentFilter || {}
        if (min && max) return `${min} 〜 ${max}`
        if (min) return `${min} 以上`
        if (max) return `${max} 以下`
        return ''
      case 'date':
        const { from, to } = this.currentFilter || {}
        if (from && to) return `${this.formatDate(from)} 〜 ${this.formatDate(to)}`
        if (from) return `${this.formatDate(from)} 以降`
        if (to) return `${this.formatDate(to)} 以前`
        return ''
      case 'select':
        const option = this.filterOptions.find(o => o.value === this.currentFilter)
        return option ? option.label : ''
      case 'multiselect':
        return `${this.currentFilter.length}件選択`
      default:
        return ''
    }
  }
}
```

### 3-4. Methods
```javascript
methods: {
  // ポップオーバー表示切り替え
  togglePopover() {
    if (this.isOpen) {
      this.closePopover()
    } else {
      this.openPopover()
    }
  },
  
  // ポップオーバーを開く
  openPopover() {
    this.isOpen = true
    this.initializeTempFilter()
    
    // 外部クリックでクローズ
    this.$nextTick(() => {
      document.addEventListener('click', this.handleOutsideClick)
    })
  },
  
  // ポップオーバーを閉じる
  closePopover() {
    this.isOpen = false
    document.removeEventListener('click', this.handleOutsideClick)
  },
  
  // 一時フィルタ値の初期化
  initializeTempFilter() {
    switch (this.columnType) {
      case 'string':
        this.textFilter = this.currentFilter || ''
        break
      case 'number':
        this.numberFilter = { ...this.currentFilter } || { min: null, max: null }
        break
      case 'date':
        this.dateFilter = { ...this.currentFilter } || { from: null, to: null }
        break
      case 'select':
        this.selectFilter = this.currentFilter
        break
      case 'multiselect':
        this.checkboxFilter = [...(this.currentFilter || [])]
        break
    }
  },
  
  // フィルタ適用
  applyFilter() {
    let filterValue = null
    
    switch (this.columnType) {
      case 'string':
        filterValue = this.textFilter || null
        break
      case 'number':
        if (this.numberFilter.min !== null || this.numberFilter.max !== null) {
          filterValue = { ...this.numberFilter }
        }
        break
      case 'date':
        if (this.dateFilter.from !== null || this.dateFilter.to !== null) {
          filterValue = { ...this.dateFilter }
        }
        break
      case 'select':
        filterValue = this.selectFilter
        break
      case 'multiselect':
        filterValue = this.checkboxFilter.length > 0 ? [...this.checkboxFilter] : null
        break
    }
    
    this.$emit('apply-filter', this.column.label, filterValue)
    this.closePopover()
  },
  
  // フィルタクリア
  clearFilter() {
    this.$emit('clear-filter', this.column.label)
    this.initializeTempFilter()
  },
  
  // キャンセル
  cancel() {
    this.closePopover()
  },
  
  // 外部クリック処理
  handleOutsideClick(event) {
    if (!this.$el.contains(event.target)) {
      this.closePopover()
    }
  },
  
  // 日付フォーマット
  formatDate(dateString) {
    if (!dateString) return ''
    const date = new Date(dateString)
    return date.toLocaleDateString('ja-JP')
  },
  
  // Enterキーでの適用
  handleEnterKey() {
    if (this.canApply) {
      this.applyFilter()
    }
  }
},

beforeDestroy() {
  document.removeEventListener('click', this.handleOutsideClick)
}
```

## 4. イベント処理

### 4-1. 受信イベント
なし（propsで制御）

### 4-2. 発行イベント
- `apply-filter`: フィルタ適用（カラム名とフィルタ値を含む）
- `clear-filter`: フィルタクリア（カラム名を含む）

## 5. UI/UX設計
- フィルタが適用されている場合、アイコンを強調表示
- ポップオーバーは画面端で自動的に位置調整
- Enterキーで適用、ESCキーでキャンセル
- 複数選択時は選択数を表示
- 日付選択はカレンダーUIを提供

## 6. バリデーション
- 数値型：最小値 < 最大値のチェック
- 日付型：開始日 < 終了日のチェック
- 文字列型：最大文字数制限（100文字）