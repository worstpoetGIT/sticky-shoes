package com.stickyshoes.core

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import org.json.JSONArray
import org.json.JSONObject

class PlannedNotice : Record {
  @Field val id: String = ""
  @Field val page: String = ""
  @Field val title: String = ""
  @Field val body: String = ""
  /** Seconds since 1970 */
  @Field val time: Double = 0.0
}

/** Reminders that the app plans ahead. The phone shows them by itself, see Notices.swift. No server is part of it. */
object Notices {
  const val PAGE = "stickyshoes.page"
  const val SKIP = "skip"
  private const val CHANNEL = "reminders"
  private const val PLAN = "notices.plan"
  private const val SKIPPED = "notices.skipped"
  private const val GYM = "gym"
  private const val WATER = "water"

  private fun alarm(context: Context, id: String): PendingIntent = PendingIntent.getBroadcast(
    context, 0, Intent(context, NoticeTime::class.java).setData(Uri.parse("stickyshoes://notice/${Uri.encode(id)}")),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
  )

  private fun planned(context: Context): List<JSONObject> {
    val all = JSONArray(Store.notes(context).getString(PLAN, "[]"))
    return (0 until all.length()).map { all.getJSONObject(it) }
  }

  /** Takes the place of all that were planned before */
  fun plan(context: Context, list: List<PlannedNotice>) {
    val alarms = context.getSystemService(AlarmManager::class.java)
    for (old in planned(context)) alarms.cancel(alarm(context, old.getString("id")))
    val all = JSONArray()
    for (one in list) all.put(JSONObject().put("id", one.id).put("page", one.page).put("title", one.title).put("body", one.body).put("time", one.time))
    Store.notes(context).edit().putString(PLAN, all.toString()).commit()
    arm(context)
  }

  /** Android forgets them when the phone is turned off, and when the app is new */
  fun arm(context: Context) {
    val alarms = context.getSystemService(AlarmManager::class.java)
    for (one in planned(context)) {
      val time = (one.getDouble("time") * 1000).toLong()
      if (time > System.currentTimeMillis()) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, alarm(context, one.getString("id")))
    }
  }

  /** What is still to come, and whether the phone would show it only silently */
  fun waiting(context: Context): Map<String, Any> {
    val now = System.currentTimeMillis() / 1000.0
    val importance = if (Build.VERSION.SDK_INT >= 26) context.getSystemService(NotificationManager::class.java).getNotificationChannel(CHANNEL)?.importance else null
    return mapOf(
      "list" to planned(context).filter { it.getDouble("time") > now }.map { mapOf("title" to it.getString("title"), "time" to it.getDouble("time")) },
      "quiet" to (importance != null && importance < NotificationManager.IMPORTANCE_DEFAULT),
    )
  }

  /** One right now, to see whether they come */
  fun test(context: Context, title: String, body: String, seconds: Double) {
    val one = JSONObject().put("id", "test").put("page", "test").put("title", title).put("body", body)
    Handler(Looper.getMainLooper()).postDelayed({ show(context, one) }, (seconds * 1000).toLong())
  }

  fun show(context: Context, id: String) = planned(context).find { it.getString("id") == id }?.let { show(context, it) } ?: Unit

  private fun show(context: Context, one: JSONObject) {
    val id = one.getString("id")
    if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return
    val manager = context.getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(NotificationChannel(CHANNEL, "Reminders", NotificationManager.IMPORTANCE_DEFAULT))
    val page = one.getString("page")
    val note = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.sticky_mark)
      .setContentTitle(one.getString("title"))
      .setContentText(one.getString("body"))
      .setStyle(NotificationCompat.BigTextStyle().bigText(one.getString("body")))
      .setAutoCancel(true)
      .setContentIntent(into(context, page, id.hashCode()))
    if (page == GYM) {
      val skip = Intent(context, NoticeTime::class.java).setAction(SKIP).setData(Uri.parse("stickyshoes://skip/${Uri.encode(id)}"))
      note.addAction(0, "Not today", PendingIntent.getBroadcast(context, 0, skip, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
    }
    // Water comes every hour: a new one takes the place of the last
    manager.notify(if (page == WATER) WATER else id, 1, note.build())
  }

  fun skipped(context: Context) = Store.notes(context).getStringSet(SKIPPED, emptySet()).orEmpty().toList()
  fun saved(context: Context, days: List<String>) =
    Store.notes(context).edit().putStringSet(SKIPPED, skipped(context).toSet() - days.toSet()).apply()

  /** "Not today", without opening the app */
  fun skip(context: Context, id: String) {
    Store.notes(context).edit().putStringSet(SKIPPED, skipped(context).toSet() + id.removePrefix("$GYM-")).commit()
    context.getSystemService(NotificationManager::class.java).cancel(id, 1)
  }
}

class NoticeTime : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.data?.lastPathSegment ?: return
    if (intent.action != Notices.SKIP) return Notices.show(context, id)
    Notices.skip(context, id)
    StickyCoreModule.tell("notice")
  }
}

class NoticesAgain : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Notices.arm(context)
}
