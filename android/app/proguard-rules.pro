# 应用自身入口（MainActivity 由 Manifest 引用，显式保留更稳）
-keep class com.spacetime.imprint.** { *; }

# Capacitor：Bridge 通过反射查找插件、调用 @PluginMethod，JS 通过 @JavascriptInterface 回调。
# 这些类/方法不能被 R8 裁剪或重命名。
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }
-keep public class * extends com.getcapacitor.Plugin { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# 保留行号，线上崩溃栈仍可定位（混淆映射之外多一层兜底）
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
