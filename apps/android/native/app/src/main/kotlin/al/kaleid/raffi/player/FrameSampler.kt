package al.kaleid.raffi.player

import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.PixelCopy
import android.view.SurfaceView
import org.json.JSONObject
import java.nio.ByteBuffer

private const val WIDTH = 128
private const val HEIGHT = 180

/** Hands the page a small RGBA copy of the frame on screen, which it searches for black bars. */
object FrameSampler {
    private val handler = Handler(Looper.getMainLooper())

    fun sample(surface: SurfaceView, respond: (JSONObject) -> Unit) {
        val frame = JSONObject().put("pixels", JSONObject.NULL).put("width", WIDTH).put("height", HEIGHT)
        if (!surface.holder.surface.isValid) return respond(frame)
        val bitmap = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
        PixelCopy.request(surface, bitmap, { result ->
            if (result == PixelCopy.SUCCESS) frame.put("pixels", encode(bitmap))
            respond(frame)
        }, handler)
    }

    private fun encode(bitmap: Bitmap): String {
        val pixels = ByteBuffer.allocate(bitmap.byteCount)
        bitmap.copyPixelsToBuffer(pixels)
        return Base64.encodeToString(pixels.array(), Base64.NO_WRAP)
    }
}
