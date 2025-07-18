# 【詳細設計書】ユーザー選択モーダル（SelectUserModal.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: ユーザー選択モーダル
- 画面項目定義: 権限管理画面でロールに追加するユーザーの選択

### 1-2. 処理概要
権限管理画面でロールにユーザーを追加する際に表示されるモーダルコンポーネント。システム内のユーザーを検索・選択し、一括でロールに割り当てることができる。

## 2. コンポーネント設計

### 2-1. 構成図
```
SelectUserModal.vue
├── Modal部
│   └── browseback-modal（モーダル基底）
├── Header部
│   ├── タイトル（ユーザー選択）
│   └── 閉じるボタン
├── Content部
│   ├── 検索部
│   │   ├── 検索入力欄
│   │   └── 検索オプション
│   ├── ユーザー一覧部
│   │   ├── チェックボックス付きテーブル
│   │   └── ページネーション
│   └── 選択済みユーザー表示
└── Footer部
    ├── キャンセルボタン
    └── 追加ボタン（選択数表示）
```

### 2-2. 関係図
```mermaid
graph TD
    A[SelectUserModal.vue] --> B[browseback-modal]
    A --> C[f-text-field]
    A --> D[DxCellTable]
    A --> E[f-checkbox]
    A --> F[f-pagination]
    A --> G[親コンポーネント]
```

### 2-3. 処理内容

#### 1. ユーザー一覧取得処理
- **コンポーネント名**: SelectUserModal.vue
- **トリガー**: モーダル表示時
- **処理内容**:
  1. 追加可能なユーザー一覧APIの呼び出し
  2. 既にロールに所属しているユーザーの除外
  3. ユーザー情報の表示
  4. ページネーション設定
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/SelectUserModal.vue

#### 2. ユーザー検索処理
- **コンポーネント名**: SelectUserModal.vue
- **トリガー**: 検索入力、検索ボタンクリック
- **処理内容**:
  1. 検索キーワードのデバウンス処理
  2. 検索条件に基づくAPIリクエスト
  3. 検索結果の表示更新
  4. 検索結果0件時の処理
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/SelectUserModal.vue

#### 3. ユーザー選択処理
- **コンポーネント名**: SelectUserModal.vue
- **トリガー**: チェックボックスクリック
- **処理内容**:
  1. 選択状態の管理
  2. 全選択/全解除機能
  3. 選択数の表示更新
  4. 追加ボタンの活性化制御
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/SelectUserModal.vue

#### 4. ユーザー追加確定処理
- **コンポーネント名**: SelectUserModal.vue
- **トリガー**: 追加ボタンクリック
- **処理内容**:
  1. 選択されたユーザー情報の収集
  2. 親コンポーネントへの選択イベント発行
  3. モーダルのクローズ
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/SelectUserModal.vue

## 3. データバインディング

### 3-1. Props
```javascript
props: {
  // モーダル表示状態
  show: {
    type: Boolean,
    required: true
  },
  
  // 対象ロールID
  roleId: {
    type: [Number, String],
    required: true
  },
  
  // 既存メンバー（除外用）
  existingUserIds: {
    type: Array,
    default: () => []
  },
  
  // 選択モード
  selectionMode: {
    type: String,
    default: 'multiple', // 'single' or 'multiple'
    validator: value => ['single', 'multiple'].includes(value)
  }
}
```

### 3-2. Data
```javascript
data() {
  return {
    // ユーザー一覧
    users: [],
    
    // 選択されたユーザーID
    selectedUserIds: [],
    
    // 検索条件
    searchParams: {
      keyword: '',
      department: '',
      status: 'active' // 'active', 'all'
    },
    
    // ページネーション
    pagination: {
      currentPage: 1,
      limit: 20,
      total: 0
    },
    
    // ローディング状態
    isLoading: false,
    
    // 検索デバウンスタイマー
    searchTimer: null
  }
}
```

### 3-3. Computed
```javascript
computed: {
  // テーブルヘッダー
  tableHeaders() {
    return [
      { title: '氏名', label: 'name', type: 'string', class: 'w-48' },
      { title: 'メールアドレス', label: 'email', type: 'string', class: 'w-64' },
      { title: '部署', label: 'department', type: 'string', class: 'w-48' },
      { title: 'ステータス', label: 'status', type: 'status', class: 'w-32' }
    ]
  },
  
  // 表示用ユーザーデータ
  displayUsers() {
    return this.users.map(user => ({
      ...user,
      status: {
        label: user.is_active ? 'アクティブ' : '無効',
        color: user.is_active ? 'green' : 'gray',
        icon: user.is_active ? 'icon-check-circle' : 'icon-x-circle'
      }
    }))
  },
  
  // 選択可能なユーザーのみ
  selectableUsers() {
    return this.users.filter(user => 
      !this.existingUserIds.includes(user.id) && user.is_active
    )
  },
  
  // 選択されたユーザー情報
  selectedUsers() {
    return this.users.filter(user => 
      this.selectedUserIds.includes(user.id)
    )
  },
  
  // 追加ボタンの活性状態
  canAdd() {
    return this.selectedUserIds.length > 0 && !this.isLoading
  },
  
  // 追加ボタンのラベル
  addButtonLabel() {
    if (this.selectedUserIds.length === 0) {
      return 'ユーザーを追加'
    }
    return `${this.selectedUserIds.length}名を追加`
  },
  
  // 全選択状態
  isAllSelected() {
    const selectableIds = this.selectableUsers.map(u => u.id)
    return selectableIds.length > 0 && 
           selectableIds.every(id => this.selectedUserIds.includes(id))
  },
  
  // 検索中かどうか
  isSearching() {
    return this.searchParams.keyword.length > 0 || 
           this.searchParams.department.length > 0
  }
}
```

### 3-4. Methods
```javascript
methods: {
  // ユーザー一覧取得
  async fetchUsers() {
    this.isLoading = true
    
    try {
      const params = {
        ...this.searchParams,
        page: this.pagination.currentPage,
        limit: this.pagination.limit,
        exclude_role_id: this.roleId
      }
      
      const response = await this.$axios.get('/ajax/authority/users/selectable', { params })
      
      this.users = response.data.users
      this.pagination.total = response.data.total
      
      // 選択状態のクリーンアップ
      this.cleanupSelection()
    } catch (error) {
      console.error('ユーザー取得エラー:', error)
      this.$toast.error('ユーザー一覧の取得に失敗しました')
    } finally {
      this.isLoading = false
    }
  },
  
  // 検索実行（デバウンス付き）
  handleSearch() {
    clearTimeout(this.searchTimer)
    
    this.searchTimer = setTimeout(() => {
      this.pagination.currentPage = 1
      this.fetchUsers()
    }, 300)
  },
  
  // ユーザー選択
  selectUser(userId) {
    if (this.selectionMode === 'single') {
      this.selectedUserIds = [userId]
    } else {
      const index = this.selectedUserIds.indexOf(userId)
      if (index > -1) {
        this.selectedUserIds.splice(index, 1)
      } else {
        this.selectedUserIds.push(userId)
      }
    }
  },
  
  // 全選択/全解除
  toggleSelectAll() {
    if (this.isAllSelected) {
      // 全解除
      const selectableIds = this.selectableUsers.map(u => u.id)
      this.selectedUserIds = this.selectedUserIds.filter(id => 
        !selectableIds.includes(id)
      )
    } else {
      // 全選択
      const selectableIds = this.selectableUsers.map(u => u.id)
      const newIds = selectableIds.filter(id => 
        !this.selectedUserIds.includes(id)
      )
      this.selectedUserIds.push(...newIds)
    }
  },
  
  // ページ変更
  handlePageChange(page) {
    this.pagination.currentPage = page
    this.fetchUsers()
  },
  
  // 選択状態のクリーンアップ
  cleanupSelection() {
    const currentUserIds = this.users.map(u => u.id)
    this.selectedUserIds = this.selectedUserIds.filter(id => 
      currentUserIds.includes(id)
    )
  },
  
  // ユーザー追加
  handleAdd() {
    if (!this.canAdd) return
    
    this.$emit('select', this.selectedUsers)
    this.closeModal()
  },
  
  // キャンセル
  handleCancel() {
    this.$emit('cancel')
    this.closeModal()
  },
  
  // モーダルを閉じる
  closeModal() {
    this.$emit('close')
    // 状態をリセット
    this.selectedUserIds = []
    this.searchParams.keyword = ''
    this.pagination.currentPage = 1
  },
  
  // 検索クリア
  clearSearch() {
    this.searchParams = {
      keyword: '',
      department: '',
      status: 'active'
    }
    this.handleSearch()
  }
},

watch: {
  // モーダル表示時にデータ取得
  show(newVal) {
    if (newVal) {
      this.fetchUsers()
    }
  }
},

beforeDestroy() {
  clearTimeout(this.searchTimer)
}
```

## 4. イベント処理

### 4-1. 受信イベント
なし（propsで制御）

### 4-2. 発行イベント
- `select`: ユーザー選択完了（選択されたユーザー情報の配列）
- `cancel`: キャンセル
- `close`: モーダルクローズ

## 5. UI/UX設計
- 検索はリアルタイムで実行（デバウンス付き）
- 選択数を常に表示
- 既存メンバーはグレーアウトして選択不可
- ページ遷移しても選択状態を保持
- 大量選択時は確認メッセージを表示（100名以上）

## 6. パフォーマンス考慮事項
- 検索のデバウンス処理（300ms）
- ページネーションで大量データ対応
- 選択状態は配列ではなくSetで管理（将来的な最適化）