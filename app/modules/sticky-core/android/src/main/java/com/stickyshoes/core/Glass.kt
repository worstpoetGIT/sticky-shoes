package com.stickyshoes.core

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi

/**
 * A capsule of glass over whatever lies behind a view, like the dock of the iPhone. Android has no such glass: this one draws what is behind
 * it once more, a little blurred and darker, and bends it at the rim. Android 12 cannot bend, and before that it is only dark.
 */
class Glass(private val view: View) {
  private companion object {
    /** In dp */
    const val BLUR = 5f
    const val BEVEL = 15f
    const val BEND = 16f
    /** So much around it is drawn too, for the blur at its edge */
    const val AROUND = 24f

    /** `p` is in the picture of what lies behind, which is `around` bigger on every side */
    const val LENS = """
      uniform shader behind;
      uniform float2 size;
      uniform float around;
      uniform float bevel;
      uniform float bend;
      uniform float line;
      half4 main(float2 p) {
        float2 q = p - around - size * 0.5;
        float r = min(size.x, size.y) * 0.5;
        float2 away = q - float2(clamp(q.x, r - size.x * 0.5, size.x * 0.5 - r), 0.0);
        float far = length(away);
        float inside = r - far;
        if (inside <= -0.5) return half4(0.0);
        float2 out_ = far > 0.001 ? away / far : float2(0.0);
        float rim = clamp(1.0 - inside / bevel, 0.0, 1.0);
        float slope = 1.0 - sqrt(max(0.0, 1.0 - rim * rim));
        half3 seen = behind.eval(p - out_ * slope * bend).rgb;
        seen = mix(seen, half3(0.11, 0.11, 0.12), 0.45);
        float lit = dot(out_, normalize(float2(-0.5, -1.0)));
        float edge = smoothstep(line * 1.6, 0.0, inside);
        seen += half3(edge * (0.10 + 0.34 * lit * lit));
        return half4(seen, 1.0) * clamp(inside + 0.5, 0.0, 1.0);
      }
    """
  }

  private val dp = view.resources.displayMetrics.density
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val behind = if (Build.VERSION.SDK_INT >= 31) RenderNode("glass") else null
  private var effectFor = 0 to 0
  private val here = IntArray(2)
  private val there = IntArray(2)
  // Recorded anew for every picture of the screen. Nothing is asked to be drawn for it, so a page that rests costs nothing.
  private val beforeDraw = ViewTreeObserver.OnPreDrawListener {
    if (Build.VERSION.SDK_INT >= 31 && view.isShown) look()
    true
  }
  private var watched: ViewTreeObserver? = null

  fun attached() {
    if (behind == null) return
    watched = view.viewTreeObserver.also { it.addOnPreDrawListener(beforeDraw) }
  }

  fun detached() {
    watched?.takeIf { it.isAlive }?.removeOnPreDrawListener(beforeDraw)
    watched = null
  }

  @RequiresApi(31)
  private fun look() {
    val node = behind ?: return
    val (wide, high) = view.width to view.height
    if (wide == 0 || high == 0) return
    val around = (AROUND * dp).toInt()
    node.setPosition(-around, -around, wide + around, high + around)
    if (effectFor != wide to high) {
      effectFor = wide to high
      val blur = RenderEffect.createBlurEffect(BLUR * dp, BLUR * dp, Shader.TileMode.CLAMP)
      node.setRenderEffect(if (Build.VERSION.SDK_INT >= 33) RenderEffect.createChainEffect(bent(wide, high, around), blur) else blur)
      view.invalidate()
    }
    val canvas = node.beginRecording()
    try {
      canvas.drawColor(Color.BLACK)
      view.getLocationInWindow(here)
      canvas.translate((around - here[0]).toFloat(), (around - here[1]).toFloat())
      below(view, canvas)
    } finally {
      node.endRecording()
    }
  }

  @RequiresApi(33)
  private fun bent(wide: Int, high: Int, around: Int): RenderEffect {
    val lens = RuntimeShader(LENS).apply {
      setFloatUniform("size", wide.toFloat(), high.toFloat())
      setFloatUniform("around", around.toFloat())
      setFloatUniform("bevel", BEVEL * dp)
      setFloatUniform("bend", BEND * dp)
      setFloatUniform("line", dp)
    }
    return RenderEffect.createRuntimeShaderEffect(lens, "behind")
  }

  /** Everything that was put on the page before this, the lowest first */
  private fun below(above: View, canvas: Canvas) {
    val parent = above.parent as? ViewGroup ?: return
    below(parent, canvas)
    for (index in 0 until parent.indexOfChild(above)) {
      val child = parent.getChildAt(index)
      if (child.visibility != View.VISIBLE || child.alpha == 0f) continue
      child.getLocationInWindow(there)
      canvas.save()
      canvas.translate(there[0].toFloat(), there[1].toFloat())
      canvas.clipRect(0, 0, child.width, child.height)
      // Who draws a view by hand has to scroll it by hand
      canvas.translate(-child.scrollX.toFloat(), -child.scrollY.toFloat())
      child.draw(canvas)
      canvas.restore()
    }
  }

  fun draw(canvas: Canvas) {
    val (wide, high) = view.width.toFloat() to view.height.toFloat()
    val round = minOf(wide, high) / 2
    if (Build.VERSION.SDK_INT >= 31 && canvas.isHardwareAccelerated && behind?.hasDisplayList() == true) {
      if (Build.VERSION.SDK_INT >= 33) return canvas.drawRenderNode(behind)
      canvas.save()
      canvas.clipPath(android.graphics.Path().apply { addRoundRect(0f, 0f, wide, high, round, round, android.graphics.Path.Direction.CW) })
      canvas.drawRenderNode(behind)
      canvas.restore()
      paint.color = Color.argb(115, 28, 28, 31)
    } else {
      paint.color = Color.argb(235, 28, 28, 31)
    }
    paint.style = Paint.Style.FILL
    canvas.drawRoundRect(0f, 0f, wide, high, round, round, paint)
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = dp
    paint.color = Color.argb(56, 255, 255, 255)
    canvas.drawRoundRect(dp / 2, dp / 2, wide - dp / 2, high - dp / 2, round, round, paint)
  }
}
