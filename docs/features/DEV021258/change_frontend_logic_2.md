## 1. 変更概要
<!-- フロントエンドで行っている処理の変更内容を記載 -->
モバイルSDK（iOS、Android、React Native）のPopup表示処理に`sizeUnit`パラメータを追加し、コンテンツのサイズ指定の単位（`px`、`vw`、`auto`）を選択できるようにする。`auto`の場合、端末がタブレットかを判定し、タブレットの場合は`px`、それ以外の場合は`vw`で表示する。

## 2. 詳細

### 2-1. iOS SDK (mario-mobile-sdk-ios)

**変更対象ファイルや処理の役割**
Popup表示時のサイズ計算処理。バックエンドから受け取った`sizeUnit`、`pxWidth`、`pxHeight`を解析し、サイズ単位に応じてレイアウトを計算する。

**変更箇所（リポジトリ名/ファイルパス）**
mario-mobile-sdk-ios/Release/iOS/本番/Swift5.0/BDashWebReception.swift

**変更前**
`CustomerSettingResponseParam`構造体で`width`（0-100の割合）と`height`（比率値）のみを解析し、vw方式でサイズを計算していた。

**変更後**
`CustomerSettingResponseParam`構造体に`sizeUnit`、`pxWidth`、`pxHeight`プロパティを追加。`sizeUnit`の値に応じて以下のように処理:
- `"px"`: `pxWidth`、`pxHeight`を使用（pointsに変換）
- `"vw"`: 従来通り`width`、`height`を使用
- `"auto"`: `UIDevice.current.userInterfaceIdiom == .pad`でタブレット判定し、タブレットなら`px`、それ以外なら`vw`を使用

### 2-2. Android SDK (mario-mobile-sdk-android)

**変更対象ファイルや処理の役割**
Popup表示時のサイズ計算処理。バックエンドから受け取った`sizeUnit`、`pxWidth`、`pxHeight`を解析し、サイズ単位に応じてレイアウトを計算する。

**変更箇所（リポジトリ名/ファイルパス）**
- mario-mobile-sdk-android/app/src/main/java/com/f_scratch/bdash/mobile/analytics/web_reception/WebReceptionSettings.java
- mario-mobile-sdk-android/app/src/main/java/com/f_scratch/bdash/mobile/analytics/web_reception/BDashWebReception.java

**変更前**
`WebReceptionSettings`クラスで`width`（0-100の割合）と`height`（比率値）のみを解析し、vw方式でサイズを計算していた。

**変更後**
`WebReceptionSettings`クラスに`sizeUnit`、`pxWidth`、`pxHeight`フィールドを追加。`sizeUnit`の値に応じて以下のように処理:
- `"px"`: `pxWidth`、`pxHeight`を使用（dpに変換）
- `"vw"`: 従来通り`width`、`height`を使用
- `"auto"`: `smallestScreenWidthDp >= 600`でタブレット判定し、タブレットなら`px`、それ以外なら`vw`を使用

### 2-3. React Native SDK (dx-mobile4th-sdk-react-native)

**変更対象ファイルや処理の役割**
Popup表示時のサイズ計算処理。バックエンドから受け取った`sizeUnit`、`pxWidth`、`pxHeight`を解析し、サイズ単位に応じてレイアウトを計算する。

**変更箇所（リポジトリ名/ファイルパス）**
- dx-mobile4th-sdk-react-native/src/BdashMobileReceptionInfo.ts
- dx-mobile4th-sdk-react-native/src/MobileWebViewService.ts

**変更前**
`BdashMobileReceptionInfo`インターフェースで`width`と`height`のみを定義し、vw方式でサイズを計算していた。

**変更後**
`BdashMobileReceptionInfo`インターフェースに`sizeUnit`、`pxWidth`、`pxHeight`プロパティを追加。`sizeUnit`の値に応じて以下のように処理:
- `"px"`: `pxWidth`、`pxHeight`を使用（dpに変換）
- `"vw"`: 従来通り`width`、`height`を使用
- `"auto"`: `DeviceInfo.isTablet()`でタブレット判定し、タブレットなら`px`、それ以外なら`vw`を使用

### 2-4. 参考リンク

- [SwiftでiPhone、iPadなどのデバイス判定をする方法 - Qiita](https://qiita.com/takashings/items/a213dd6af9c331c08f60)
- [Android: Smallest Width Qualifier](https://developer.android.com/guide/topics/resources/providing-resources#SmallestScreenWidthQualifier)
- [react-native-device-info](https://github.com/react-native-device-info/react-native-device-info)
