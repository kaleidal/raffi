plugins {
    alias(libs.plugins.android.application)
}

/** The desktop app's version is Raffi's version; every platform is released together. */
val releaseVersion = providers.fileContents(rootProject.layout.projectDirectory.file("../../desktop/package.json")).asText
    .map { Regex(""""version": "([\d.]+)"""").find(it)!!.groupValues[1] }.get()
val releaseKeystore = providers.environmentVariable("ANDROID_KEYSTORE").orNull

android {
    namespace = "al.kaleid.raffi"
    compileSdk = 37

    defaultConfig {
        applicationId = "al.kaleid.raffi"
        minSdk = 28
        targetSdk = 37
        versionCode = releaseVersion.split(".").fold(0) { code, part -> code * 100 + part.toInt() }
        versionName = releaseVersion
        buildConfigField("boolean", "RELEASE_SIGNED", "${releaseKeystore != null}")
    }

    signingConfigs {
        if (releaseKeystore != null) create("release") {
            storeFile = file(releaseKeystore)
            storePassword = providers.environmentVariable("ANDROID_KEYSTORE_PASSWORD").get()
            keyAlias = "raffi"
            keyPassword = storePassword
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            // Builds made outside the release workflow share the debug key, so they can replace a debug build in place.
            signingConfig = signingConfigs.getByName(if (releaseKeystore != null) "release" else "debug")
        }
    }

    buildFeatures {
        buildConfig = true
    }
}

kotlin {
    jvmToolchain(25)
}

dependencies {
    implementation(libs.androidx.activity)
    implementation(libs.androidx.core)
    implementation(libs.androidx.webkit)
    implementation(libs.media3.exoplayer)
    implementation(libs.media3.exoplayer.hls)
    implementation(libs.media3.exoplayer.dash)
    implementation(libs.media3.ui)
    implementation(libs.media3.ffmpeg.decoder)
    implementation(libs.java.websocket)
}
