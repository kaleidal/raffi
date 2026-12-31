package al.kaleid.raffi.lan

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.Handler
import android.os.Looper
import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import org.json.JSONObject
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.util.concurrent.atomic.AtomicInteger

private const val SERVICE_TYPE = "_raffi._tcp"

/**
 * The TV's end of direct connections from Raffi on other devices. It only carries messages:
 * the page decides who gets in and what they may do.
 */
class RemoteServer(
    context: Context,
    private val localNetwork: LocalNetworkAccess,
    private val send: (JSONObject) -> Unit,
) {
    private val nsd = context.getSystemService(NsdManager::class.java)
    private val main = Handler(Looper.getMainLooper())
    private var hosting: Hosting? = null

    fun handle(type: String, message: JSONObject) {
        when (type) {
            "tv.host" -> start(message)
            "tv.unhost" -> stop()
            "tv.send" -> hosting?.send(message.getInt("client"), message.getString("data"))
            "tv.close" -> hosting?.close(message.getInt("client"))
        }
    }

    fun stop() {
        hosting?.end()
        hosting = null
    }

    private fun start(message: JSONObject) {
        stop()
        val reply = JSONObject().put("type", "response").put("id", message.getInt("id"))
        val host = localAddress()
        if (host == null || !localNetwork.granted()) return send(reply)
        hosting = Hosting(message.getString("deviceId"), message.getString("name")) { port ->
            send(reply.put("address", "$host:$port"))
        }.also { it.start() }
    }

    private fun localAddress() = NetworkInterface.getNetworkInterfaces().asSequence()
        .filter { it.isUp && !it.isLoopback && !it.isPointToPoint }
        .flatMap { it.inetAddresses.asSequence() }
        .firstOrNull { it is Inet4Address && it.isSiteLocalAddress }
        ?.hostAddress

    private inner class Hosting(
        private val deviceId: String,
        private val name: String,
        private val onListening: (Int) -> Unit,
    ) : WebSocketServer(InetSocketAddress(0)) {
        private val clients = mutableMapOf<Int, WebSocket>()
        private val nextClient = AtomicInteger()
        private val announcement = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(info: NsdServiceInfo) = Unit
            override fun onRegistrationFailed(info: NsdServiceInfo, errorCode: Int) = Unit
            override fun onServiceUnregistered(info: NsdServiceInfo) = Unit
            override fun onUnregistrationFailed(info: NsdServiceInfo, errorCode: Int) = Unit
        }
        private var announced = false

        fun send(client: Int, data: String) {
            clients[client]?.takeIf { it.isOpen }?.send(data)
        }

        fun close(client: Int) {
            clients[client]?.close()
        }

        fun end() {
            if (announced) nsd.unregisterService(announcement)
            Thread { stop(0) }.start()
        }

        override fun onStart() = whileHosting {
            val info = NsdServiceInfo().apply {
                serviceName = name
                serviceType = SERVICE_TYPE
                port = this@Hosting.port
                setAttribute("id", deviceId)
            }
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, announcement)
            announced = true
            onListening(port)
        }

        override fun onOpen(socket: WebSocket, handshake: ClientHandshake) {
            val client = nextClient.incrementAndGet()
            socket.setAttachment(client)
            whileHosting {
                clients[client] = socket
                report(client, "open")
            }
        }

        override fun onMessage(socket: WebSocket, data: String) {
            val client = socket.getAttachment<Int>()
            whileHosting { report(client, "message", data) }
        }

        override fun onClose(socket: WebSocket, code: Int, reason: String, remote: Boolean) {
            val client = socket.getAttachment<Int>() ?: return
            whileHosting {
                clients -= client
                report(client, "close")
            }
        }

        override fun onError(socket: WebSocket?, error: Exception) = Unit

        private fun report(client: Int, event: String, data: String? = null) =
            send(JSONObject().put("type", "tv.client").put("client", client).put("event", event).put("data", data))

        /** The server calls back on its own threads, sometimes after it was told to stop. */
        private fun whileHosting(action: () -> Unit) {
            main.post { if (hosting === this) action() }
        }
    }
}
