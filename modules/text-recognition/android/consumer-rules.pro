# ML Kit instancie ces classes par réflexion : sans cette règle, R8 supprime leur constructeur
# et toute reconnaissance échoue dans l'APK final.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
