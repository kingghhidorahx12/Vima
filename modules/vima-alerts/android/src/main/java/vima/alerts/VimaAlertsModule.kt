package vima.alerts

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

private const val channel = "vima_rides"
private const val notice = 741
private val lock = Any()
private fun Context.prefs() = getSharedPreferences("vima_ride_alerts", Context.MODE_PRIVATE)
private fun Context.manager() = requireNotNull(getSystemService(NotificationManager::class.java))
private fun Context.allowed(): Boolean {
  val nm = manager()
  if (Build.VERSION.SDK_INT >= 26) {
    nm.createNotificationChannel(NotificationChannel(channel, "Avisos de viaje", NotificationManager.IMPORTANCE_HIGH))
    if (nm.getNotificationChannel(channel)?.importance == NotificationManager.IMPORTANCE_NONE) return false
  }
  return nm.areNotificationsEnabled()
}

class VimaAlertsModule : Module() {
  private fun context() = requireNotNull(appContext.reactContext).applicationContext

  override fun definition() = ModuleDefinition {
    Name("VimaAlerts")
    Function("enabled") { owner: String -> context().prefs().getString("owner", null) == owner }
    Function("clear") {
      synchronized(lock) {
        context().prefs().edit().clear().apply()
        context().manager().cancel(notice)
      }
    }
    AsyncFunction("register") { owner: String, enable: Boolean, promise: Promise ->
      val ctx = context()
      if (ctx.packageName != "com.kingghhidorahx12.vima" || !ctx.allowed()) {
        promise.resolve(null)
      } else {
        val lease = synchronized(lock) {
          val prefs = ctx.prefs()
          if (enable && prefs.getString("owner", null) != owner) {
            ctx.manager().cancel(notice)
            prefs.edit().clear().putString("owner", owner).putString("lease", UUID.randomUUID().toString()).apply()
          }
          if (prefs.getString("owner", null) == owner) prefs.getString("lease", null) else null
        }
        if (lease == null) promise.resolve(null)
        else FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
          if (task.isSuccessful && ctx.prefs().getString("lease", null) == lease)
            promise.resolve(mapOf("token" to task.result, "lease" to lease))
          else promise.reject("ERR_VIMA_PUSH", "Registro de avisos no disponible", null)
        }
      }
    }
  }
}

class RideMessages : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    val data = message.data
    val lease = data["lease"] ?: return
    val stamp = data["stamp"]?.toLongOrNull() ?: return
    val text = data["body"]?.takeIf { it.length in 1..110 } ?: return
    if (packageName != "com.kingghhidorahx12.vima" || !allowed()) return
    val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return
    val open = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    synchronized(lock) {
      if (prefs().getString("lease", null) != lease || stamp <= prefs().getLong("stamp", 0)) return
      val remaining = message.sentTime + message.ttl * 1000L - System.currentTimeMillis()
      if (remaining <= 0) return
      prefs().edit().putLong("stamp", stamp).apply()
      @Suppress("DEPRECATION")
      val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, channel) else Notification.Builder(this)
      if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(remaining)
      val alert = b.setContentTitle("Vima").setContentText(text).setSmallIcon(R.drawable.vima_trip)
        .setContentIntent(open).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build()
      try { manager().notify(notice, alert) } catch (_: SecurityException) { /* Permission revoked in Settings. */ }
    }
  }
}
