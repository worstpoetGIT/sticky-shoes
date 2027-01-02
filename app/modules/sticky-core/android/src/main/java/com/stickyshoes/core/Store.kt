package com.stickyshoes.core

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar
import java.util.Locale

/** What the widgets show, and the drinks that were tapped there. The same files as in WidgetStore.swift. */
object Store {
  fun notes(context: Context) = context.getSharedPreferences("stickyshoes", Context.MODE_PRIVATE)
  private fun folder(context: Context) = File(context.filesDir, "widget").apply { mkdirs() }
  private fun json(context: Context, name: String) = runCatching { JSONObject(File(folder(context), name).readText()) }.getOrNull()

  fun dayId(millis: Long): String {
    val time = Calendar.getInstance().apply { timeInMillis = millis }
    return String.format(Locale.ROOT, "%04d-%02d-%02d", time[Calendar.YEAR], time[Calendar.MONTH] + 1, time[Calendar.DAY_OF_MONTH])
  }

  private fun write(context: Context, name: String, text: String?) {
    val file = File(folder(context), name)
    if (text == null) {
      file.delete()
      return
    }
    // Whole or not at all: a widget may be reading it
    val fresh = File(folder(context), "$name.new")
    fresh.writeText(text)
    fresh.renameTo(file)
  }

  fun save(context: Context, shown: String?, took: List<String>) {
    write(context, "shown.json", shown)
    for (key in took) File(folder(context), File(key).name).delete()
  }

  var drawn: Int? = null

  fun taps(context: Context): List<JSONObject> =
    folder(context).list().orEmpty().filter { it.startsWith("tap-") && it.endsWith(".json") }.sorted().mapNotNull { json(context, it) }

  class Drink(val id: String, val ml: Int, val time: Double)
  class Shown(val steps: Int?, val metres: Double?, val rings: List<Double>, val sleep: JSONObject?, val drinks: List<Drink>, val goal: Int, val bottle: Int) {
    val drunk get() = drinks.sumOf { it.ml }
  }

  private fun drink(from: JSONObject) = Drink(from.getString("id"), from.getInt("ml"), from.getDouble("time"))
  private fun JSONArray.objects() = (0 until length()).map { getJSONObject(it) }

  /** With the taps the app has not seen yet. On another day all of it starts again. */
  fun shown(context: Context): Shown? {
    val all = json(context, "shown.json") ?: return null
    return runCatching {
      val today = dayId(System.currentTimeMillis())
      val same = all.getString("day") == today
      var drinks = if (same) all.getJSONArray("drinks").objects().map(::drink) else emptyList()
      for (tap in taps(context)) {
        val one = drink(tap.getJSONObject("drink"))
        if (dayId((one.time * 1000).toLong()) != today) continue
        drinks = drinks.filter { it.id != one.id } + if (tap.getBoolean("gone")) emptyList() else listOf(one)
      }
      val rings = all.getJSONArray("rings")
      // Without a watch the last ring is the water, also what was tapped a moment ago
      val goal = all.getInt("goal")
      val full = if (all.optBoolean("phone") && goal > 0) drinks.sumOf { it.ml } / goal.toDouble() else null
      val parts = if (same) (0 until rings.length()).map { rings.getDouble(it) } else listOf(0.0, 0.0, 0.0)
      Shown(
        steps = if (same && !all.isNull("steps")) all.getInt("steps") else null,
        metres = if (same && !all.isNull("metres")) all.getDouble("metres") else null,
        rings = if (full != null) parts.take(2) + full else parts,
        sleep = if (same) all.optJSONObject("sleep") else null,
        drinks = drinks, goal = goal, bottle = all.getInt("bottle"),
      )
    }.getOrNull()
  }

  private fun tap(context: Context, drink: Drink, gone: Boolean) {
    val key = "tap-${System.currentTimeMillis()}.json"
    val one = JSONObject().put("id", drink.id).put("ml", drink.ml).put("time", drink.time)
    write(context, key, JSONObject().put("key", key).put("drink", one).put("gone", gone).toString())
  }

  fun drink(context: Context) {
    val bottle = shown(context)?.bottle ?: return
    val now = System.currentTimeMillis()
    if (bottle > 0) tap(context, Drink("widget-$now", bottle, now / 1000.0), false)
  }

  /** Takes back the last drink of today, wherever it was logged */
  fun undo(context: Context) {
    shown(context)?.drinks?.maxByOrNull { it.time }?.let { tap(context, it, true) }
  }
}
