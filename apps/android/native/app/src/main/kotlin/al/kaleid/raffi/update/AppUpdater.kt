package al.kaleid.raffi.update

import al.kaleid.raffi.BuildConfig
import android.content.Intent
import android.content.pm.PackageInstaller.SessionParams
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import org.json.JSONObject
import java.io.InputStream
import java.security.MessageDigest
import java.util.concurrent.Executors

private const val CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000L

/**
 * Updates Raffi from Schelf, since it isn't on Google Play. A new version is downloaded in the
 * background into an install session, which is committed once Raffi is out of the way: installing
 * closes the app.
 */
class AppUpdater(private val activity: ComponentActivity, private val send: (JSONObject) -> Unit) {
    private class Ready(val version: String, val sessionId: Int)

    private val installer = activity.packageManager.packageInstaller
    private val executor = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private var ready: Ready? = null
    private var checkedAt = 0L
    private var openedAnotherApp = false

    private val permission = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        ready?.let(::announceReady)
    }

    fun handle(type: String) {
        when (type) {
            "update.check" -> check()
            "update.allow" -> permission.launch(
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}")),
            )
            "update.install" -> ready?.let { installSession(activity, it.sessionId) }
        }
    }

    /** Something Raffi opened itself, like a trailer in YouTube, is about to hand back to it. */
    fun onOpenedAnotherApp() {
        openedAnotherApp = true
    }

    fun onResume() {
        openedAnotherApp = false
        InstallJob.cancel(activity)
        if (checkedAt != 0L && SystemClock.elapsedRealtime() - checkedAt > CHECK_INTERVAL_MS) check()
    }

    fun onStop() {
        val sessionId = ready?.sessionId ?: return
        if (!installsSilently || !allowed) return
        if (activity.isFinishing) installSession(activity, sessionId)
        else if (!openedAnotherApp) InstallJob.schedule(activity, sessionId)
    }

    fun stop() = executor.shutdownNow()

    private val allowed get() = activity.packageManager.canRequestPackageInstalls()
    private val installsSilently get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !needsConfirmation(activity)

    private fun check() {
        // Android only accepts an update signed with the key of the installed app, and only released builds have that one.
        if (!BuildConfig.RELEASE_SIGNED) return
        checkedAt = SystemClock.elapsedRealtime()
        val readyVersion = ready?.version
        executor.execute {
            runCatching {
                val release = Release.latest()
                if (!release.isNewer || release.version == readyVersion) return@execute
                post(
                    JSONObject().put("type", "update.available")
                        .put("version", release.version).put("notes", release.notes).put("releaseDate", release.published),
                )
                val sessionId = download(release)
                main.post { Ready(release.version, sessionId).also { ready = it }.let(::announceReady) }
            }.onFailure { Log.w("AppUpdater", "Couldn't get the update", it) }
        }
    }

    private fun download(release: Release): Int {
        installer.mySessions.forEach {
            // An install that is still waiting got stopped by a Play Protect warning nobody answered.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && it.isCommitted) requireConfirmation(activity)
            installer.abandonSession(it.sessionId)
        }
        val params = SessionParams(SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(activity.packageName)
            setSize(release.size)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) setRequireUserAction(SessionParams.USER_ACTION_NOT_REQUIRED)
        }
        val sessionId = installer.createSession(params)
        try {
            installer.openSession(sessionId).use { session ->
                val digest = MessageDigest.getInstance("SHA-256")
                val connection = release.open()
                try {
                    session.openWrite("raffi.apk", 0, release.size).use { output ->
                        connection.inputStream.use { input -> copy(input, digest, release.size) { buffer, count -> output.write(buffer, 0, count) } }
                        session.fsync(output)
                    }
                } finally {
                    connection.disconnect()
                }
                check(digest.digest().joinToString("") { "%02x".format(it) } == release.sha256) { "The download is damaged" }
            }
        } catch (error: Throwable) {
            installer.abandonSession(sessionId)
            throw error
        }
        return sessionId
    }

    private fun copy(input: InputStream, digest: MessageDigest, size: Long, write: (ByteArray, Int) -> Unit) {
        val buffer = ByteArray(1 shl 16)
        var written = 0L
        var percent = 0L
        while (true) {
            val count = input.read(buffer)
            if (count < 0) return
            write(buffer, count)
            digest.update(buffer, 0, count)
            written += count
            if (written * 100 / size < percent + 5) continue
            percent = written * 100 / size
            post(JSONObject().put("type", "update.progress").put("percent", percent))
        }
    }

    private fun announceReady(update: Ready) = send(
        JSONObject().put("type", "update.ready").put("version", update.version)
            .put("allowed", allowed).put("silent", installsSilently),
    )

    private fun post(message: JSONObject) {
        main.post { send(message) }
    }
}
