package al.kaleid.raffi.update

import al.kaleid.raffi.BuildConfig
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

private const val FEED = "https://dl.schelf.store/kaleidal/raffi/latest.json"
private const val TIMEOUT_MS = 15_000

/** The newest Raffi published on Schelf. */
class Release(feed: JSONObject) {
    val version: String = feed.getString("version")
    val notes: String = feed.optString("notes")
    val published: String = feed.getString("published")

    private val apk = feed.getJSONArray("files").let { files ->
        (0 until files.length()).map(files::getJSONObject).first { it.getString("kind") == "apk" }
    }
    val size = apk.getLong("size")
    val sha256: String = apk.getString("sha256")

    val isNewer get() = compareVersions(version, BuildConfig.VERSION_NAME) > 0

    fun open() = connect(apk.getString("url"))

    companion object {
        fun latest() = connect(FEED).run {
            try {
                Release(JSONObject(inputStream.bufferedReader().use { it.readText() }))
            } finally {
                disconnect()
            }
        }
    }
}

private fun connect(url: String) = (URL(url).openConnection() as HttpURLConnection).apply {
    connectTimeout = TIMEOUT_MS
    readTimeout = TIMEOUT_MS
}

private fun compareVersions(a: String, b: String) =
    a.split(".").zip(b.split(".")) { left, right -> left.toInt().compareTo(right.toInt()) }.firstOrNull { it != 0 } ?: 0
