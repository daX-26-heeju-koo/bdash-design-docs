## **1. 概要**
- **コンポーネント名**: 例) `Modal` / `SelectBox`
- **役割**: 例) モーダルウィンドウを表示する / セレクトボックスで選択可能な項目を表示する
- **主な利用シナリロ**:
  - 例) 削除確認ダイアログとして利用
  - 例) フィルタリングのための選択 UI

## **2. Props / Emits**
### Props
- **isOpen** (`boolean`): モーダルの表示状態を制御（必須）
- **title** (`string`): モーダルのタイトル（省略可、デフォルト: `""`）
- **options** (`Array<{ label: string, value: string }>`): セレクトボックスの選択肢（セレクトボックス用、必須）

### Emits
- **close**: モーダルを閉じるイベント
- **select** (`value: string`): セレクトボックスでの選択イベント

## **3. UI 構成**
```
<Modal>
  ├── <Overlay> （背景のオーバーレイ）
  ├── <Container>
       ├── <Header> （タイトル・閉じるボタン）
       ├── <Body> （コンテンツエリア）
       ├── <Footer> （ボタンエリア）
  </Container>
</Modal>
```

## **4. スタイル**
- **ベーススタイル**: CSS モジュール / Tailwind / SCSS など
- **カスタマイズ可能な項目**:
  - 色 (`primaryColor`, `backgroundColor`)
  - サイズ (`width`, `height`)
  - アニメーション (`fade-in/out`, `slide-in`)

## **5. アクセシビリティ**
- キーボード操作 (`Esc` キーで閉じる / `Tab` でフォーカス制御)
- `aria-labelledby` / `aria-describedby` の適用
- スクリーンリーダー対応 (`role="dialog"` など)

## **6. サンプルコード**
### **Vue (Composition API)**
```vue
<template>
  <Teleport to="body">
    <div v-if="isOpen" class="modal-overlay" @click.self="$emit('close')">
      <div class="modal-container">
        <header>
          <h2>{{ title }}</h2>
          <button @click="$emit('close')">✕</button>
        </header>
        <slot></slot>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
defineProps({
  isOpen: Boolean,
  title: String
});
defineEmits(["close"]);
</script>