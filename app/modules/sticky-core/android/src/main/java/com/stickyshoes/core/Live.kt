package com.stickyshoes.core

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

class LiveCard : Record {
  @Field val paused: Boolean = false
  /** When the clock would have started had there been no pause */
  @Field val clockFrom: Double = 0.0
  @Field val seconds: Double = 0.0
  @Field val metres: Double? = null
  @Field val toGo: Double? = null
  /** What comes next on a planned way */
  @Field val guide: String? = null
}

/** The way into the app. `page` tells it which one to open. */
fun into(context: Context, page: String? = null, code: Int = 0): PendingIntent? {
  val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
  intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
  if (page != null) intent.putExtra(Notices.PAGE, page)
  return PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
}

/** The running session in the notifications and on the lock screen, with Pause and Stop */
object Live {
  private const val CHANNEL = "session"
  const val ID = 2201
  private const val TAPS = "live.commands"
  private const val NAME = "live.name"
  private var last = LiveCard()

  fun start(context: Context, called: String, card: LiveCard) {
    // Android may start the recording again without the app
    Store.notes(context).edit().putString(NAME, called).apply()
    channel(context)
    show(context, card)
  }

  private fun channel(context: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val channel = NotificationChannel(CHANNEL, "Running session", NotificationManager.IMPORTANCE_LOW)
    channel.lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
    channel.setShowBadge(false)
    context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }

  private fun km(metres: Double) = String.format(Locale.ROOT, "%.2f km", metres / 1000)
  private fun clock(seconds: Double): String {
    val all = seconds.toInt()
    return if (all >= 3600) String.format(Locale.ROOT, "%d:%02d:%02d", all / 3600, all / 60 % 60, all % 60) else String.format(Locale.ROOT, "%d:%02d", all / 60, all % 60)
  }

  private fun button(context: Context, what: String, code: Int): PendingIntent = PendingIntent.getBroadcast(
    context, code, Intent(context, SessionTaps::class.java).setAction(what).setData(Uri.parse("stickyshoes://session/$what")),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  fun show(context: Context, card: LiveCard) {
    last = card
    if (NotificationManagerCompat.from(context).areNotificationsEnabled()) context.getSystemService(NotificationManager::class.java).notify(ID, note(context))
  }

  /** The same one for the recording, see Track.kt: Android wants to see that something is running */
  fun note(context: Context): Notification {
    channel(context)
    val card = last
    val parts = listOfNotNull(
      if (card.paused) "Paused at ${clock(card.seconds)}" else null, card.metres?.let(::km), card.toGo?.let { "${km(it)} to go" }, card.guide,
    )
    val clocked = !card.paused && card.clockFrom > 0
    return NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.sticky_mark)
      .setContentTitle(Store.notes(context).getString(NAME, null) ?: "Sticky Shoes")
      .setContentText(parts.joinToString(" · ").ifEmpty { "Your session is running" })
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setShowWhen(clocked)
      .setWhen((card.clockFrom * 1000).toLong())
      .setUsesChronometer(clocked)
      .setContentIntent(into(context))
      .addAction(0, if (card.paused) "Resume" else "Pause", button(context, if (card.paused) "resume" else "pause", if (card.paused) 1 else 2))
      .addAction(0, "Stop", button(context, "stop", 3))
      // At once, not after ten seconds
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  fun end(context: Context) = context.getSystemService(NotificationManager::class.java).cancel(ID)

  /** Written down, because the app may be asleep */
  @Synchronized
  fun tapped(context: Context, what: String) {
    val kept = Store.notes(context)
    val waiting = JSONArray(kept.getString(TAPS, "[]")).put(JSONObject().put("do", what).put("at", System.currentTimeMillis() / 1000.0))
    kept.edit().putString(TAPS, waiting.toString()).commit()
  }

  @Synchronized
  fun take(context: Context): List<Map<String, Any>> {
    val kept = Store.notes(context)
    val waiting = JSONArray(kept.getString(TAPS, "[]"))
    if (waiting.length() > 0) kept.edit().remove(TAPS).commit()
    return (0 until waiting.length()).map { waiting.getJSONObject(it) }.map { mapOf("do" to it.getString("do"), "at" to it.getDouble("at")) }
  }
}

class SessionTaps : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val what = intent.action ?: return
    Live.tapped(context, what)
    if (StickyCoreModule.tell("live") || what != "stop") return
    // The app itself is not running: it saves the session as soon as it is opened
    TrackService.stop(context)
    Live.end(context)
  }
}
