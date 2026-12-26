package com.stickyshoes.core

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.text.Layout
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.text.style.ForegroundColorSpan
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.asin
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/** The widgets of Widgets.swift. Android cannot draw them by itself, so each is one picture. */
object Widgets {
  const val AGAIN = "com.stickyshoes.core.AGAIN"
  const val DRINK = "com.stickyshoes.core.DRINK"
  const val UNDO = "com.stickyshoes.core.UNDO"
  private const val DIM = 0xffb4b4bd.toInt()
  private const val INK = 0xfffcf6ed.toInt()
  private const val PALE = 0x73fcf6ed

  private val kinds = mapOf("today" to TodayWidget::class.java, "water" to WaterWidget::class.java, "weather" to SkyWidget::class.java)

  fun draw(context: Context, kind: String) {
    val type = kinds[kind] ?: return
    val manager = AppWidgetManager.getInstance(context) ?: return
    val ids = manager.getAppWidgetIds(ComponentName(context, type))
    if (ids.isEmpty()) return
    for (id in ids) runCatching { manager.updateAppWidget(id, views(context, kind, manager.getAppWidgetOptions(id))) }
    again(context, kind, type)
  }

  /** The app says when something changed. By itself a widget has to turn at midnight, and the weather at every hour. */
  private fun again(context: Context, kind: String, type: Class<*>) {
    val next = Calendar.getInstance().apply {
      if (kind == "weather") add(Calendar.HOUR_OF_DAY, 1) else {
        add(Calendar.DAY_OF_MONTH, 1)
        set(Calendar.HOUR_OF_DAY, 0)
      }
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 2)
    }
    val tap = PendingIntent.getBroadcast(context, 0, Intent(context, type).setAction(AGAIN), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    runCatching { (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).set(AlarmManager.RTC, next.timeInMillis, tap) }
  }

  private fun open(context: Context, kind: String): PendingIntent {
    val intent = if (kind == "weather") Intent(Intent.ACTION_VIEW, Uri.parse("stickyshoes://weather")).setPackage(context.packageName)
    else context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    return PendingIntent.getActivity(context, 40, intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun views(context: Context, kind: String, options: Bundle): RemoteViews {
    val screen = context.resources.displayMetrics
    val flat = context.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
    val across = options.getInt(if (flat) AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH else AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
    val down = options.getInt(if (flat) AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
    val w = (if (across > 0) across else if (kind == "weather") 160 else 330) * screen.density
    val h = (if (down > 0) down else 160) * screen.density
    val letters = Letters(context)
    val picture = Bitmap.createBitmap(max(1, w.toInt()), max(1, h.toInt()), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(picture)
    canvas.clipPath(Path().apply { addRoundRect(RectF(0f, 0f, w, h), 22 * screen.density, 22 * screen.density, Path.Direction.CW) })
    canvas.drawColor(Color.BLACK)

    val views = RemoteViews(context.packageName, if (kind == "water") R.layout.layout_water else R.layout.layout_plain)
    when (kind) {
      "today" -> Store.shown(context)?.let { today(canvas, letters, it, w, h) } ?: nothing(canvas, letters, w, h, screen.density)
      "weather" -> hour(context)?.let { (place, hour) -> sky(context, canvas, letters, place, hour, w, h, screen.density) } ?: nothing(canvas, letters, w, h, screen.density)
      else -> {
        val shown = Store.shown(context)
        Store.drawn = shown?.drunk
        if (shown == null) nothing(canvas, letters, w, h, screen.density) else {
          water(context, canvas, letters, shown, w, h)
          val u = unit(w, h)
          views.setImageViewBitmap(R.id.plus, glass(u, false, true, screen.densityDpi))
          views.setImageViewBitmap(R.id.minus, glass(u, true, shown.drinks.isNotEmpty(), screen.densityDpi))
          views.setOnClickPendingIntent(R.id.plus, tap(context, DRINK, 41))
          views.setOnClickPendingIntent(R.id.minus, tap(context, UNDO, 42))
        }
      }
    }
    views.setImageViewBitmap(R.id.picture, picture)
    views.setOnClickPendingIntent(R.id.all, open(context, kind))
    return views
  }

  private fun tap(context: Context, action: String, code: Int) =
    PendingIntent.getBroadcast(context, code, Intent(context, WaterWidget::class.java).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  /** All sizes are parts of the width of a widget in the shape of the iPhone's. A flatter one gets smaller letters. */
  private fun unit(w: Float, h: Float) = min(w, h * 2.14f)

  // Letters

  private class Letters(private val context: Context) {
    private fun paint(name: String, size: Float, color: Int) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      typeface = faces.getOrPut(name) { runCatching { Typeface.createFromAsset(context.assets, "fonts/OpenSauceOne-$name.ttf") }.getOrDefault(Typeface.DEFAULT) }
      textSize = size * 0.94f
      this.color = color
    }
    fun regular(size: Float, color: Int = Color.WHITE) = paint("Regular", size, color)
    fun semibold(size: Float, color: Int = Color.WHITE) = paint("SemiBold", size, color)
    fun bold(size: Float, color: Int = Color.WHITE) = paint("Bold", size, color)
  }
  private val faces = java.util.concurrent.ConcurrentHashMap<String, Typeface>()

  private fun high(paint: Paint) = paint.fontMetrics.let { it.descent - it.ascent }

  /** With its top at `top`, not wider than `room`. Answers with where it ends on the right. */
  private fun Canvas.words(text: String, paint: TextPaint, x: Float, top: Float, room: Float = Float.MAX_VALUE, right: Boolean = false): Float {
    val base = top - paint.fontMetrics.ascent
    val before = paint.textSize
    val wide = paint.measureText(text)
    if (wide > room) paint.textSize = before * max(0.7f, room / wide)
    val fits = if (paint.measureText(text) > room) TextUtils.ellipsize(text, paint, room, TextUtils.TruncateAt.END).toString() else text
    val real = paint.measureText(fits)
    drawText(fits, if (right) x - real else x, base, paint)
    paint.textSize = before
    return if (right) x else x + real
  }

  private fun nothing(canvas: Canvas, letters: Letters, w: Float, h: Float, density: Float) {
    val text = "Open Sticky Shoes once to fill this widget."
    val block = StaticLayout.Builder.obtain(text, 0, text.length, letters.regular(14 * density, DIM), max(1, (w - 40 * density).toInt())).setAlignment(Layout.Alignment.ALIGN_CENTER).build()
    canvas.save()
    canvas.translate(20 * density, (h - block.height) / 2)
    block.draw(canvas)
    canvas.restore()
  }

  // Today

  private class Ring(val radius: Float, val track: Long, vararg val shades: Long)

  private val rings = listOf(
    Ring(0.2f, 0xff360d0f, 0xffb51319, 0xffcc181d, 0xfff02020, 0xffff2e2e),
    Ring(0.147f, 0xff0c2a0c, 0xff269926, 0xff2aad2a, 0xff2ed62e, 0xff33eb33),
    Ring(0.094f, 0xff0a2142, 0xff007dff, 0xff008cff, 0xff00a8ff, 0xff00b8ff),
  )

  private fun arcs(canvas: Canvas, parts: List<Double>, u: Float, w: Float, h: Float) {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeCap = Paint.Cap.ROUND
      strokeWidth = 0.043f * u
    }
    rings.forEachIndexed { index, ring ->
      val part = parts.getOrElse(index) { 0.0 }
      val open = Math.toDegrees(asin(0.088 / ring.radius)).toFloat()
      val from = 180 - open
      val whole = 180 + 2 * open
      val (x, y, r) = Triple(w - 0.138f * u, h / 2, ring.radius * u)
      fun arc(share: Double, color: Long) {
        paint.color = color.toInt()
        canvas.drawArc(RectF(x - r, y - r, x + r, y + r), from - 90, whole * min(max(share, 0.0), 1.0).toFloat(), false, paint)
      }
      // The same as laps() and Rings.tsx: a goal reached more than once goes round again on top
      val known = min(max(part, 0.0), 9.0)
      val laps = max(1, floor(known + 0.005).toInt())
      val rest = known - laps
      val twice = laps > 2 || (laps == 2 && rest > 0.005)
      arc(1.0, ring.track)
      if (part > 0.005) {
        arc(min(known, 1.0), ring.shades[if (twice) (if (rest > 0.005) 2 else 3) else laps - 1])
        if (rest > 0.005) arc(rest, ring.shades[if (twice) 3 else 1])
      }
    }
  }

  private fun clock(seconds: Double) = SimpleDateFormat("HH:mm", Locale.ROOT).format(Date((seconds * 1000).toLong()))

  private fun today(canvas: Canvas, letters: Letters, shown: Store.Shown, w: Float, h: Float) {
    val u = unit(w, h)
    arcs(canvas, shown.rings, u, w, h)
    val x = 0.05f * u
    val room = w - 0.44f * u
    val now = Date()
    val big = letters.bold(0.055f * u)
    val blocks = mutableListOf<List<Pair<TextPaint, String>>>()
    blocks += listOf(big to SimpleDateFormat("EEEE", Locale.getDefault()).format(now), letters.regular(0.036f * u, DIM) to SimpleDateFormat("d MMMM", Locale.getDefault()).format(now))
    // Only a watch knows it
    shown.sleep?.let { sleep ->
      val minutes = sleep.getInt("minutes")
      val times = "${clock(sleep.getDouble("start"))} – ${clock(sleep.getDouble("end"))}"
      blocks += listOf(
        letters.semibold(0.032f * u, 0xff9a6bff.toInt()) to "Sleep", big to "${minutes / 60} h ${minutes % 60} min",
        letters.regular(0.03f * u, DIM) to if (sleep.isNull("score")) times else "$times · ${sleep.getInt("score")} points",
      )
    }
    val steps = shown.steps?.let { NumberFormat.getIntegerInstance().format(it) } ?: "–"
    blocks += listOf(letters.semibold(0.032f * u, 0xff1fff74.toInt()) to "Steps", big to steps)

    val edge = 0.04f * u
    val filled = blocks.sumOf { block -> block.sumOf { high(it.first).toDouble() } }.toFloat()
    val space = max(0f, h - 2 * edge - filled) / (blocks.size - 1)
    var y = edge
    blocks.forEachIndexed { index, block ->
      block.forEachIndexed { line, (paint, text) ->
        val end = canvas.words(text, paint, x, y, room)
        val metres = shown.metres
        if (index == blocks.size - 1 && line == 1 && metres != null) {
          val small = letters.regular(0.036f * u)
          // On the same line of writing as the steps
          canvas.words("/ ${String.format(Locale.ROOT, "%.2f", metres / 1000)} km", small, end + 0.012f * u, y - paint.fontMetrics.ascent + small.fontMetrics.ascent, room - (end - x))
        }
        y += high(paint)
      }
      y += space
    }
  }

  // Water

  private val pictures = java.util.concurrent.ConcurrentHashMap<String, Bitmap>()
  private fun picture(context: Context, name: String): Bitmap? =
    pictures[name] ?: runCatching { context.assets.open(name).use(BitmapFactory::decodeStream) }.getOrNull()?.also { pictures[name] = it }

  private fun water(context: Context, canvas: Canvas, letters: Letters, shown: Store.Shown, w: Float, h: Float) {
    val u = unit(w, h)
    val deep = RadialGradient(0f, 0f, 1f, intArrayOf(0xff301de2.toInt(), 0xff2416b7.toInt(), 0xff0f0951.toInt(), Color.BLACK), floatArrayOf(0f, 0.35f, 0.68f, 1f), Shader.TileMode.CLAMP)
    deep.setLocalMatrix(Matrix().apply {
      setScale(0.95f * w, 0.95f * h)
      postTranslate(0.72f * w, h)
    })
    canvas.drawRect(0f, 0f, w, h, Paint().apply { shader = deep })

    // Full in the morning, empty when the goal is drunk. In the coordinates of bottle.svg, 256 by 420
    val part = if (shown.goal > 0) shown.drunk.toDouble() / shown.goal else 0.0
    val wide = 0.247f * u
    val tall = wide * 420 / 256
    val spot = RectF(0.4685f * w - wide / 2, (h - tall) / 2, 0.4685f * w + wide / 2, (h + tall) / 2)
    val smooth = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    picture(context, "bottle-inside.png")?.let { inside ->
      val level = ((409 - 329 * min(max(1 - part, 0.0), 1.0)) / 420).toFloat() * tall
      canvas.saveLayer(spot, null)
      canvas.drawRect(spot.left, spot.top + level, spot.right, spot.bottom, Paint().apply { color = 0xff7079f8.toInt() })
      canvas.drawBitmap(inside, null, spot, Paint(smooth).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN) })
      canvas.restore()
    }
    picture(context, "bottle.png")?.let { canvas.drawBitmap(it, null, spot, smooth) }

    // On the left, above the two glasses
    val x = 0.046f * u
    val about = letters.regular(0.029f * u)
    val amount = letters.semibold(0.05f * u)
    val small = letters.semibold(0.033f * u)
    val glasses = h - (0.045f + 2 * 0.093f + 0.014f + 0.026f) * u
    canvas.words("Water intake", about, x, glasses - high(about))
    val top = glasses - high(about) - high(amount)
    val end = canvas.words("${shown.bottle}", amount, x, top)
    canvas.words("ml", small, end, top - amount.fontMetrics.ascent + small.fontMetrics.ascent)

    // On the right
    val right = w - 0.062f * u
    if (shown.goal > 0) {
      val percent = letters.semibold(0.052f * u)
      canvas.words("${floor(part * 100).toInt()}%", percent, right, 0.045f * u, right = true)
      canvas.words("Completed", about, right, 0.045f * u + high(percent), right = true)
    }
    val unit = letters.semibold(0.048f * u)
    val drunk = letters.bold((if (shown.drunk > 999) 0.115f else 0.145f) * u)
    canvas.words("ml", unit, right, h - 0.035f * u - high(unit), right = true)
    canvas.words("${shown.drunk}", drunk, right, h - 0.035f * u - high(unit) - high(drunk), right = true)
  }

  /** A glass with + or -, as on the watch, with the room around it that also takes the tap */
  private fun glass(u: Float, minus: Boolean, on: Boolean, density: Int): Bitmap {
    val (wide, tall) = 0.162f * u to 0.093f * u
    val left = 0.046f * u
    val top = (if (minus) 0.007f else 0.026f) * u
    val bottom = (if (minus) 0.045f else 0.007f) * u
    val picture = Bitmap.createBitmap(max(1, (left + wide + 0.03f * u).toInt()), max(1, (top + tall + bottom).toInt()), Bitmap.Config.ARGB_8888)
    picture.density = density
    val canvas = Canvas(picture)
    if (!on) canvas.saveLayerAlpha(null, 102)
    canvas.translate(left, top)
    canvas.scale(wide / 168, tall / 96)
    val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
    canvas.drawRoundRect(0f, 0f, 168f, 96f, 48f, 48f, Paint(fill).apply { alpha = 31 })
    val line = Paint(fill).apply {
      style = Paint.Style.STROKE
      strokeWidth = 5f
      strokeJoin = Paint.Join.ROUND
    }
    canvas.drawPath(Path().apply {
      moveTo(49f, 27f)
      lineTo(83f, 27f)
      lineTo(79f, 66f)
      quadTo(78f, 70f, 74f, 70f)
      lineTo(58f, 70f)
      quadTo(54f, 70f, 53f, 66f)
      close()
    }, line)
    canvas.drawPath(Path().apply {
      moveTo(51f, 42f)
      quadTo(59f, 37f, 66f, 42f)
      quadTo(73f, 47f, 81f, 42f)
      lineTo(78f, 68f)
      lineTo(55f, 68f)
      close()
    }, fill)
    canvas.drawCircle(114f, 48f, 16f, fill)
    val sign = Paint(line).apply {
      color = 0xff26262b.toInt()
      strokeWidth = 4.5f
      strokeCap = Paint.Cap.ROUND
    }
    if (!minus) canvas.drawLine(114f, 40f, 114f, 56f, sign)
    canvas.drawLine(106f, 48f, 122f, 48f, sign)
    return picture
  }

  // Weather

  /** The app writes a sentence for every hour. After the last one there is nothing to say: old weather is worse than none. */
  private fun hour(context: Context): Pair<String, JSONObject>? {
    val sky = Store.sky(context) ?: return null
    val hours = sky.optJSONArray("hours") ?: return null
    val now = System.currentTimeMillis() / 1000.0
    val hour = (0 until hours.length()).map { hours.getJSONObject(it) }.firstOrNull { it.getDouble("time") + 3600 > now } ?: return null
    return sky.optString("place") to hour
  }

  private class Line(val block: StaticLayout, val icon: Boolean, val high: Float)

  /** What matters is bright, the words around it are pale */
  private fun line(paint: TextPaint, room: Float, icon: Boolean, vararg words: Pair<String, Int>): Line {
    val text = SpannableStringBuilder()
    for ((word, color) in words) {
      val from = text.length
      text.append(word)
      text.setSpan(ForegroundColorSpan(color), from, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
    val size = paint.textSize
    val block = StaticLayout.Builder.obtain(text, 0, text.length, paint, max(1, (room - if (icon) 1.66f * size else 0f).toInt())).setIncludePad(false).build()
    return Line(block, icon, max(block.height.toFloat(), if (icon) 1.17f * size else 0f))
  }

  private fun sky(context: Context, canvas: Canvas, letters: Letters, place: String, hour: JSONObject, w: Float, h: Float, density: Float) {
    fun said(name: String) = if (hour.isNull(name)) null else hour.optString(name)
    val wide = w > 1.45f * h && w > 230 * density
    fun columns(size: Float): List<Pair<Float, List<Line>>> {
      val paint = letters.semibold(size)
      val left = (if (wide) 0.055f else 0.115f) * w
      val room = if (wide) (w - 2 * left - 0.9f * size) / 2 else w - left - 0.07f * w
      val weather = listOfNotNull(
        line(paint, room, false, said("now").orEmpty() to INK, " now" to PALE),
        line(paint, room, false, "in " to PALE, place to INK),
        said("feels")?.let { line(paint, room, false, "feels " to PALE, it to INK) },
        line(paint, room, true, said("what").orEmpty() to INK, " ${said("when").orEmpty()}" to PALE),
      )
      val wear = line(paint, room, false, "wear " to PALE, said("wear").orEmpty() to INK)
      if (!wide) return listOf(left to weather + wear)
      return listOf(left to weather, left + room + 0.9f * size to listOf(wear, line(paint, room, false, "run " to PALE, said("run").orEmpty() to INK), line(paint, room, false, "walk " to PALE, said("walk").orEmpty() to INK)))
    }
    fun tall(lines: List<Line>, size: Float) = lines.sumOf { it.high.toDouble() }.toFloat() + 0.06f * size * (lines.size - 1)

    // As big as all of it still fits
    var size = min((if (wide) 0.062f else 0.122f) * w, 24 * density)
    var all = columns(size)
    while (size > 8 * density && all.any { (_, lines) -> tall(lines, size) > 0.82f * h }) {
      size *= 0.95f
      all = columns(size)
    }
    val top = (h - all.maxOf { (_, lines) -> tall(lines, size) }) / 2
    val icon = picture(context, "sky/${said("sign").orEmpty().replace(' ', '-')}.png")
    for ((left, lines) in all) {
      var y = top
      for (line in lines) {
        val real = 0.94f * size
        if (line.icon && icon != null) {
          val side = 1.34f * real
          val middle = y + line.high / 2
          canvas.drawBitmap(icon, null, RectF(left, middle - side / 2, left + side, middle + side / 2), Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { colorFilter = PorterDuffColorFilter(INK, PorterDuff.Mode.SRC_IN) })
        }
        canvas.save()
        canvas.translate(left + if (line.icon) 1.56f * real else 0f, y + (line.high - line.block.height) / 2)
        line.block.draw(canvas)
        canvas.restore()
        y += line.high + 0.06f * size
      }
    }
  }
}

abstract class StickyWidget(private val kind: String) : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = Widgets.draw(context, kind)
  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) = Widgets.draw(context, kind)
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      Widgets.DRINK -> Store.drink(context)
      Widgets.UNDO -> Store.undo(context)
      Widgets.AGAIN -> {}
      else -> return
    }
    Widgets.draw(context, kind)
    if (intent.action != Widgets.AGAIN) StickyCoreModule.tell("drink")
  }
}

class TodayWidget : StickyWidget("today")
class WaterWidget : StickyWidget("water")
class SkyWidget : StickyWidget("weather")
