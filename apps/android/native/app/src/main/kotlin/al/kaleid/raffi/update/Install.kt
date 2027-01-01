package al.kaleid.raffi.update

import al.kaleid.raffi.BuildConfig
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import android.os.PersistableBundle
import android.util.Log
import androidx.core.content.IntentCompat
import androidx.core.content.edit

private const val JOB_ID = 1
private const val SESSION_ID = "sessionId"
private const val PREFERENCES = "updates"
private const val CONFIRM_FROM = "confirmFrom"

/** Long enough that switching apps for a moment, or pausing for a snack, doesn't lose your place. */
private const val AWAY_MS = 10 * 60 * 1000L

fun installSession(context: Context, sessionId: Int) {
    val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    val result = PendingIntent.getBroadcast(
        context, sessionId, Intent(context, InstallResult::class.java), PendingIntent.FLAG_UPDATE_CURRENT or mutable,
    )
    context.packageManager.packageInstaller.openSession(sessionId).use { it.commit(result.intentSender) }
}

/** Whether Android or Play Protect refused to update this version of Raffi without asking, so Raffi has to offer the update while it's open. */
fun needsConfirmation(context: Context) =
    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).getString(CONFIRM_FROM, null) == BuildConfig.VERSION_NAME

fun requireConfirmation(context: Context) =
    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit { putString(CONFIRM_FROM, BuildConfig.VERSION_NAME) }

/** Installs a downloaded update once Raffi has been in the background for a while. */
class InstallJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        installSession(this, params.extras.getInt(SESSION_ID))
        return false
    }

    override fun onStopJob(params: JobParameters) = false

    companion object {
        fun schedule(context: Context, sessionId: Int) {
            val job = JobInfo.Builder(JOB_ID, ComponentName(context, InstallJob::class.java))
                .setMinimumLatency(AWAY_MS)
                .setExtras(PersistableBundle().apply { putInt(SESSION_ID, sessionId) })
                .build()
            context.getSystemService(JobScheduler::class.java).schedule(job)
        }

        fun cancel(context: Context) = context.getSystemService(JobScheduler::class.java).cancel(JOB_ID)
    }
}

class InstallResult : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        if (status == PackageInstaller.STATUS_SUCCESS) return
        requireConfirmation(context)
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            // Android drops this when Raffi is in the background.
            context.startActivity(
                IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent::class.java)!!.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            )
        } else {
            Log.w("AppUpdater", "Android didn't install the update: ${intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}")
        }
    }
}
